import {molecules,bondText} from '../../molecular-registry.js';
import {parts,cells,cellSpan} from '../../shared/cells/models.js';
import {cellQuestions,partQuestions,sectionQuestions} from './cell-challenges.js';
import {pathways,region,participants} from './pathways.js';
import {chemical} from './reactions.js';
import {normalized} from '../../shared/cells/education.js';
import {cross,codonTable,codonsFor,original,withCodon} from './genetic-code.js';
import {basicProcesses,rateQuestion} from './process-challenges.js';
import {balanceKind,glucoseBatch,carbonBatch} from './path-balance.js';

// Use quantities from the learner's own batch. The last two candidates
// keep the three choices distinct even when several reagents are absent.
function counted(task,answer,explain,...candidates){
 const choices=[...new Set([answer,...candidates,answer+1,answer+2])];
 return [task,...choices.slice(0,3),explain]
}
export function batchQuestion(state,grade,input){
 const kind=balanceKind(state);
 if(!kind||!input)return;
 if(kind==='carbon'){
  const {water,co2,atp}=input,r=carbonBatch(input);
  const start='В опыте число расщеплённых молекул воды равно '+water+'. ';
  if(grade===0)return counted(start+'Сколько молекул O₂ выделилось? На одну O₂ нужны две молекулы воды.',
   r.oxygen,'Кислород образуется из воды. Делим на два и получаем '+water+' ÷ 2 = '+r.oxygen+'.',water,co2,r.gap);
  const supply=start+'Получено '+r.nadph+' НАДФН. Доступно '+co2+' CO₂ и '+atp+' АТФ. ';
  const cost='На один триозофосфат расходуется 3 CO₂, 9 АТФ и 6 НАДФН. ';
  const limits=[Math.floor(co2/3),Math.floor(atp/9),Math.floor(r.nadph/6)];
  const explain='По запасу CO₂ можно получить до '+limits[0]+', по АТФ до '+limits[1]+', по НАДФН до '+limits[2]+'. Берём наименьшее число целых молекул, то есть '+r.gap+'.';
  return grade===1?counted(supply+cost+'Сколько молекул триозофосфата можно вывести из цикла после регенерации акцептора?',
   r.gap,explain,...limits,co2,r.oxygen):counted(supply+cost+'Сколько НАДФН останется после выхода максимально возможного числа триозофосфатов?',
   r.spareNADPH,explain+' Остаток НАДФН равен '+r.nadph+' − 6 × '+r.gap+' = '+r.spareNADPH+'.',r.nadph,r.spareATP,r.gap,0)
 }
 const {glucose,oxygen}=input,r=glucoseBatch(state.cell,input);
 const start='В опыте число молекул глюкозы равно '+glucose+'. ';
 if(grade===0)return counted(start+'Сколько атомов углерода в этой порции? Формула глюкозы C₆H₁₂O₆.',
  6*glucose,'В каждой молекуле шесть атомов углерода. Проверим их в продуктах. В CO₂ по одному, в лактате по три. Получаем '+r.co2+' + 3 × '+r.lactate+' = '+6*glucose+'.',glucose,r.pyruvate,12*glucose);
 const task=start+'Доступно '+oxygen+' O₂. '+(r.mitochondria?
  'В модели сначала окисляем максимум пирувата, по 3 O₂ на пируват с учётом гликолиза. Остальное превращаем в лактат. ':
  'У зрелого эритроцита нет митохондрий. В модели весь пируват превращается в лактат. ');
 const explanation='Число молекул пирувата после гликолиза равно 2 × '+glucose+' = '+r.pyruvate+'. '+(r.mitochondria?
  'Из них окисляется '+r.oxidized+', лактата образуется '+r.pyruvate+' − '+r.oxidized+' = '+r.lactate+'. ':
  'Весь пируват восстанавливается. ');
 if(grade===1)return counted(task+'Сколько молекул лактата образуется?',
  r.lactate,explanation+'На одну молекулу пирувата приходится одна молекула лактата.',r.pyruvate,r.oxidized,glucose,0);
 return r.mitochondria?counted(task+'Сколько пар электронов принимает кислород на комплексе IV?',
  r.pairs,explanation+'На одну O₂ идут четыре электрона. Число пар равно 2 × '+r.used+' = '+r.pairs+'.',2*oxygen,r.used,2*r.pairs,0):
  counted(task+'Сколько НАД⁺ регенерирует лактатдегидрогеназа?',
   r.restored,explanation+'При образовании каждой молекулы лактата одна молекула НАДН отдаёт электроны и превращается в НАД⁺. Итого '+r.restored+'.',glucose,r.restored*2,0)
}

const structure={
 hemoglobin:'Обратимое связывание кислорода с железом гема в эритроците',
 nucleus:'Хранит основную часть ДНК эукариотической клетки',
 nucleolus:'Сборка предшественников субъединиц рибосом',
 nucleoid:'Область с основной хромосомой прокариота',
 smallribosome:'Сборка белка в цитоплазме прокариота',
 ribosome:'Считывание кодонов мРНК и сборка белка в цитоплазме эукариота',
 thylakoid:'Световые реакции у цианобактерий',
 carboxysome:'Белковая оболочка с ферментами фиксации углерода',
 flagellum:'Крюк и нить, которые вращает мотор в оболочке бактерии',
 archaellum:'Вращение нити археи с затратой АТФ',
 plasmid:'Отдельная от основной хромосомы молекула ДНК',
 proteinwall:'Упорядоченная решётка белков у галоархеи',
 plantwall:'Микрофибриллы целлюлозы в клеточной стенке растения',
 fungalwall:'Хитин и глюканы в клеточной стенке гриба',
 glycanwall:'Цепи сахаров, соединённые короткими пептидами',
 vacuole:'Хранение клеточного сока и поддержание тургора у растений',
 membrane:'Избирательный обмен с внешней средой',
 lamina:'Опорная белковая сеть под внутренней ядерной мембраной',
 pore:'Избирательный обмен макромолекулами между ядром и цитоплазмой',
 chromatin:'ДНК в комплексе с гистонами и другими белками',
 chromosome:'В удвоенном состоянии включает две сестринские хроматиды',
 centrosome:'Клеточный центр с парой центриолей и окружающим матриксом',
 centriole:'Цилиндр из девяти триплетов микротрубочек',
 cytoskeleton:'Сеть микротрубочек, актиновых и промежуточных филаментов',
 filament:'Прочность тканей за счёт волокон, например кератиновых',
 microtubule:'Полая трубка из димеров тубулина',
 actin:'Тонкая нить, по которой движется миозин',
 cilium:'Перемещение жидкости благодаря биению выроста клетки',
 lysosome:'Расщепление поступившего материала в кислой среде',
 peroxisome:'Расщепление пероксида водорода каталазой',
 endosome:'Сортировка поглощённого материала на раннем этапе',
 multivesicular:'Позднее звено эндоцитоза с внутренними пузырьками',
 autophagosome:'Двойная мембрана вокруг участка цитоплазмы для переработки',
 vesicle:'Перенос груза внутри маленького мембранного пузырька',
 lipid:'Запас нейтрального жира под фосфолипидным монослоем',
 proteasome:'Расщепление меченого белка внутри белкового комплекса',
 mito:'Получение АТФ при аэробном дыхании в эукариотической клетке',
 er:'Сеть цистерн и трубочек, непрерывная с наружной мембраной ядра',
 golgi:'Сортировка белков, поступающих из эндоплазматической сети',
 chloroplast:'Фотосинтез в клетке растения'
};
const genetic={
 dna:['Какая пара оснований характерна для ДНК?','A и T','A и C','T и G','A образует две водородные связи с T. G образует три связи с C.'],
 replication:['Какая цепь входит в каждую новую двойную спираль после одного раунда копирования?','Одна из двух исходных','Обе исходные','Лишь цепи РНК','Каждая старая цепь служит матрицей для одной новой.'],
 transcription:['Какой продукт даёт транскрипция?','РНК','Готовый белок','Две молекулы ДНК','Последовательность РНК задаётся матрицей ДНК.'],
 translation:['Где читаются кодоны мРНК?','На рибосоме','В лизосоме','В аппарате Гольджи','В рибосоме кодонам мРНК соответствуют антикодоны тРНК.'],
 mutation:['Обязательно ли замена основания меняет аминокислоту?','Может сохраниться прежняя','Всегда меняет','Всегда останавливает синтез','Одну аминокислоту могут кодировать несколько разных триплетов.'],
 inheritance:['Какие гаметы по этому гену возможны у организма Aa?','A и a','Только Aa','AA и aa','В каждую гамету попадает один из двух аллелей.']
};
const geneticExam={
 dna:['В участке из 10 пар оснований 4 пары G–C. Сколько водородных связей?','24','20','26','Четыре тройных набора и шесть двойных дают 4 × 3 + 6 × 2 = 24.'],
 replication:['Почему отстающая цепь собирается фрагментами?','Обе цепи растут только в направлении 5′ → 3′','Полимераза может работать только в одном ядре','На второй цепи вместо ДНК всегда остаётся РНК','Две матрицы антипараллельны. Для нового участка отстающей цепи нужна новая затравка.'],
 transcription:['Матрица 3′-TAC-5′. Какой участок мРНК получится?','5′-AUG-3′','5′-UAC-3′','5′-GUA-3′','РНК комплементарна матрице и направлена антипараллельно ей.'],
 translation:['Сколько аминокислот даст фрагмент AUG GCU UGG UAA?','3','4','12','AUG задаёт метионин, GCU — аланин, UGG — триптофан. UAA завершает синтез.'],
 mutation:['В заданной рамке UGG заменён на UGA. Каков эффект в стандартном коде?','Преждевременная остановка','Сдвиг рамки','Синонимичная замена','Вместо кодона триптофана получен стоп-кодон.'],
 inheritance:['При Aa × Aa и полном доминировании доминантный фенотип уже известен. Какова вероятность генотипа Aa?','2/3','1/2','1/4','Среди трёх равновероятных сочетаний с доминантным фенотипом два — Aa.']
};
const experiments={
 glycolysis:['Чистый выход АТФ при гликолизе одной глюкозы?','2','4','0','Вложены 2 АТФ. Две триозы суммарно дают 4 АТФ, разность равна 2.'],
 respiration:['Через какой из этих комплексов протоны возвращаются в матрикс для синтеза АТФ?','АТФ-синтаза','Комплекс II','Комплекс IV','Через мембранную часть АТФ-синтазы протоны возвращаются по градиенту. Комплекс IV участвует в его создании.'],
 light:['Откуда берётся молекулярный кислород при фотосинтезе?','Из воды','Из углекислого газа','Из глюкозы','Вода отдаёт электроны фотосистеме II и служит источником O₂.'],
 calvin:['Какой продукт остаётся для синтеза сахаров после фиксации трёх CO₂?','Одна триоза','Три глюкозы','Одна молекула кислорода','Из шести образовавшихся триоз пять идут на регенерацию акцептора.'],
 krebs:['Какое вещество вступает в реакцию с ацетил-КоА и восстанавливается в конце цикла?','Оксалоацетат','Цитрат','Пируват','Оксалоацетат нужен для следующего оборота цикла.'],
 lactate:['Как образование лактата помогает гликолизу?','Восполняет НАД⁺','Создаёт O₂','Образует дополнительную глюкозу','При восстановлении пирувата НАДН окисляется до НАД⁺.'],
 transport:['Что произойдёт при равновесии по обе стороны открытого канала?','Средний суммарный поток равен нулю','Все молекулы неподвижны','На каждый переход расходуется АТФ','Случайные переходы возможны в обе стороны. В среднем они компенсируют друг друга.'],
 pump:['Каков суммарный перенос заряда за один цикл Na⁺/K⁺-насоса?','Один положительный заряд наружу','Один положительный заряд внутрь','Нулевой','Три Na⁺ выходят, два K⁺ входят.'],
 hydrolysis:['Что ожидается при повышении pH лизосомы с 5 до 7?','Снижение активности кислых гидролаз','Начало фотосинтеза','Более быстрое расщепление любого белка','Условный оптимум этой гидролазы лежит в кислой области.']
};
const yesNo={
 erythrocyte:['Почему зрелый эритроцит человека использует гликолиз для получения АТФ?','Нет митохондрий','Нет глюкозы в крови','Гемоглобин синтезирует АТФ','Зрелый эритроцит млекопитающего лишён ядра и митохондрий, ферменты гликолиза остаются в цитозоле.'],
 syria:['Какие продукты световых реакций нужны циклу Кальвина в листе пшеницы?','АТФ и НАДФН','Кислород и крахмал','Вода и углекислый газ','АТФ обеспечивает энергией реакции цикла, а НАДФН служит восстановителем.'],
 forest:['Что помогает клетке мезофилла сохранять тургор?','Заполненная водой вакуоль и клеточная стенка','Центриоли','Хроматин','Вода в вакуоли создаёт давление, а стенка сопротивляется растяжению.'],
 animal:['Что отличает эту животную клетку от клетки мезофилла?','Нет клеточной стенки и хлоропластов','Нет мембраны','Нет митохондрий','В животных клетках есть плазматическая мембрана. У клетки листа снаружи от мембраны есть ещё и стенка.'],
 australia:['Что входит в клеточную стенку грибов?','Хитин','Гемоглобин','Хлорофилл','Стенка гифы содержит хитин и другие полисахариды.'],
 ocean:['Где идут световые реакции у цианобактерии в этой модели?','На тилакоидах','В ядре','В хлоропласте','Цианобактерии — прокариоты. Тилакоиды лежат в цитоплазме.']
};

function tissue(state,grade){
 const host=cells.get(state.cell),span=cellSpan(host);
 const n=Math.floor(100/span);
 const length=span.toLocaleString('ru-RU');
 const field=['Длинная ось тела в модели — '+length+' мкм. Сколько таких объектов целиком поместится в ряду длиной 100 мкм без промежутков и отростков?',n,n+1,n+3,'Разделите 100 на '+length+' и возьмите целую часть. Размер относится к этой модели. У гриба измеряется фрагмент гифы.'];
 const diffusion=['Для модели «'+host.name+'» возьмём расстояние '+length+' мкм. Как изменится характерное время свободной диффузии, если сократить путь до '+(span/2).toLocaleString('ru-RU')+' мкм при прежнем D?','Уменьшится в четыре раза','Уменьшится в два раза','Увеличится в два раза','Квадрат среднего диффузионного смещения по одной оси равен 2Dt. Время пропорционально квадрату длины пути. Направленный перенос здесь не учитывается.'];
 const questions=cellQuestions(state.cell,grade);
 const extra=yesNo[state.cell];
 if(extra)grade===0&&!host.human?questions.unshift(extra):questions.push(extra);
 if(grade===2)questions.unshift(diffusion);
 if(grade>0)questions.push(field);
 return questions
}

function structureTest(part,grade){
 const other=Object.keys(structure).filter(k=>k!==part);
 const a=other[part.length%other.length],b=other[(part.length+7)%other.length];
 const match=['С какой структурой связано описание «'+structure[part]+'»?',parts[part][0],parts[a][0],parts[b][0],parts[part][1]];
 const use=['Какое описание подходит для объекта «'+parts[part][0]+'»?',structure[part],structure[a],structure[b],parts[part][1]];
 const application=partQuestions[part],geometry=sectionQuestions[part];
 if(grade===2)return [geometry,application];
 if(grade===1)return [application,use];
 return [match,application]
}

function geneticTest({gene,codon},grade,instrument){
 const data=instrument?.data??(codon?withCodon(codon):original);
 const n=data.sequence.length;
 const gc=data.sequence.match(/[GC]/g)?.length??0;
 const index=gene==='mutation'?Math.floor((instrument?.index??8)/3):codon?1:Math.floor((instrument?.index??3)/3);
 const triplet=data.codons[index];
 const aa=codonTable[triplet],codes=codonsFor(aa),k=codes.length;
 const prefs=instrument?.cross??{loci:1,a:'Aa',b:'Aa'};
 const a=prefs.a.slice(0,2*prefs.loci),b=prefs.b.slice(0,2*prefs.loci);
 const {outcomes,n:total}=cross(a,b);
 const recessive='ab'.slice(0,prefs.loci);
 const count=outcomes.traits[recessive]??0;
 const other=[0,total,total/2,total/4].filter(i=>i!==count);
 const percent=i=>String(i/total*100).replace('.',',')+'%';
 const tasks={
  dna:['В выбранном фрагменте ДНК '+n+' пар оснований, из них '+gc+' пар G–C. Оцените длину вдоль оси B-ДНК при 0,34 нм на пару.',''+(n*.34).toFixed(2)+' нм',''+(2*n*.34).toFixed(2)+' нм',''+(gc*.34).toFixed(2)+' нм','Все пары дают вклад в длину. В приближённой оценке '+n+' × 0,34 нм не нужно удваивать за счёт второй цепи.'],
  replication:['Одна исходная двойная спираль полностью мечена. Сколько из восьми молекул после трёх раундов копирования в среде без метки всё ещё несут её?',2,4,8,'Две исходные цепи разделяются в первом раунде. Каждая сохраняется в одной из дочерних спиралей. Рекомбинации и обмена меткой нет.'],
  transcription:['Кодирующая цепь содержит участок 5′-'+data.sequence.slice(0,6)+'-3′. Как записать соответствующую матрицу в направлении 5′ → 3′?',data.template.slice(0,6).split('').reverse().join(''),data.template.slice(0,6),data.message.slice(0,6),'Матрица комплементарна кодирующей цепи и антипараллельна ей. Читаем справа налево показанный отрезок 3′-'+data.template.slice(0,6)+'-5′.'],
  translation:['Сколько разных триплетов, включая '+triplet+', имеют то же значение в стандартном генетическом коде?',k,k+1,k+3,'Для '+(aa==='stop'?'завершения трансляции':'аминокислоты «'+molecules.get(aa).name+'»')+' подходят '+codes.join(', ')+'.'],
  mutation:['В показанном варианте мРНК 5′-'+data.codons.join(' ')+'-3′. Сколько пептидных связей образуется в заданной рамке на этом участке, если старт возможен только с первого AUG на позиции 1?',Math.max(0,data.product.length-1),data.product.length+1,data.product.length+2,!data.start?'На первой позиции нет AUG. Модель не ищет другой старт.':'В показанной части цепи остатков аминокислот — '+data.product.length+'. Между n остатками линейного пептида n − 1 связей. Стоп-сигнал аминокислоту не добавляет.'],
  inheritance:['В выбранном скрещивании '+a+' × '+b+' какова вероятность рецессивного фенотипа '+(prefs.loci===2?'сразу по двум признакам':'по этому гену')+' при полном доминировании и независимом наследовании?',percent(count),percent(other[0]),percent(other[1]),'В решётке подходящих сочетаний '+count+' из '+total+'. Повторяющиеся сочетания гамет учитывайте столько раз, сколько они встречаются.']
 };
 const basic=genetic[gene],exam=geneticExam[gene];
 return grade===0?[basic,exam]:grade===1?[exam,tasks[gene]]:[tasks[gene],exam]
}

function moleculeTest({molecule,bond},grade){
 const m=molecules.get(molecule),[atoms,bonds,aromatic]=m.graph;
 const q=m.charge,n=atoms.length,k=Object.keys(m.counts).length;
 const count=['Сколько атомов в одной частице '+m.text+'?',n,n+2,n+1,'Сложите индексы всех элементов. Пропущенный индекс равен единице. Заряд в эту сумму не входит.'];
 const elements=['Сколько разных химических элементов в формуле '+m.text+'?',k,k+1,k+2,'Сосчитайте разные символы элементов. В этой формуле встречаются '+Object.keys(m.counts).join(', ')+'.'];
 const charge=['Какой суммарный заряд (в единицах e) у показанной формы '+m.text+'?',q,q+1,q-1,'Сложите формальные заряды всех атомов. Электроны и протоны вне этой частицы в сумму не входят.'];
 const numbers={H:1,C:6,N:7,O:8,Na:11,P:15,S:16,Cl:17,K:19,Ca:20};
 const protons=atoms.reduce((v,[s])=>v+numbers[s],0);
 const electrons=['Сколько электронов в частице '+m.text+'?',protons-q,protons-q+1,protons-q+3,'Сумма атомных номеров равна '+protons+'. Вычтите заряд частицы с учётом знака ('+q+').'];
 const cycles=bonds.length-n+1;
 const rings=['В одном связном графе '+m.text+' атомов '+n+', соединённых пар '+bonds.length+'. Сколько независимых циклов? Кратную связь считайте одним ребром.',cycles,cycles+1,cycles+2,'Дерево из N вершин имеет N − 1 ребро. Каждое дополнительное ребро даёт независимый цикл. Здесь '+bonds.length+' − '+n+' + 1 = '+cycles+'.'];
 const questions=grade===0?[count,elements]:grade===1?[charge,count,electrons]:bonds.length?[rings,electrons,charge]:[electrons,charge];
 if(bond==null)return questions;
 const [u,v,order]=bonds[bond];
 const pm=Math.round(100*Math.hypot(...[2,3,4].map(axis=>atoms[u][axis]-atoms[v][axis])));
 const label=bondText(m,bond,true);
 const length=['Длина связи '+label+' в модели равна '+pm+' пм. Сколько это в нанометрах?',pm/1000+' нм',pm/100+' нм',pm/10+' нм','В одном нанометре тысяча пикометров. Значение относится к данному расположению атомов.'];
 const type=aromatic.includes(bond)?
  ['Что означает волнистая линия в обозначении '+label+'?','Часть ароматической системы','Свободная пара электронов','Обычная тройная связь','В ароматической системе π-электроны делокализованы. Один из возможных рисунков с чередованием одинарных и двойных связей не передаёт этого полностью.']:
  ['Какой порядок указан в модели для связи '+label+'?',order,...[1,2,3].filter(o=>o!==order),'Сосчитайте параллельные линии между указанными атомами. В данной записи порядок этой связи равен '+order+'.'];
 const axis=['На сколько процентов относительно '+pm+' пм удлинилась бы связь '+label+', если бы расстояние между ядрами выросло на '+(pm/10)+' пм?','10%','1%','110%','Относительное изменение равно приращению, делённому на исходную длину. Это расчёт по геометрии, он не предсказывает устойчивость связи.'];
 return grade===0?[length,count]:grade===1?[type,length,...questions]:[axis,type,...questions]
}

function reactionTest({cell,path,step,part},grade,env){
 const p=pathways.get(path),r=p.steps[step??0];
 const [place]=region(r,cell,part);
 const sites=['Плазматическая мембрана','Ядро','Строма хлоропласта','Матрикс митохондрии','Аппарат Гольджи','Лизосома'];
 const pool=sites.filter(v=>v!==place);
 const where=['Где в модели показан этап «'+r.title+'»?',place,pool[0],pool[2],'Место в модели — '+place.toLowerCase()+'. '+r.note];
 const key=r.right[0].key,others=[...molecules.keys()].filter(k=>!participants(r).includes(k));
 const product=['Найдите участника правой части уравнения на этапе «'+r.title+'».',chemical(key).label,chemical(others[3]).label,chemical(others[7]).label,r.note];
 const sum=r.left.reduce((n,a)=>n+chemical(a.key).charge*a.n,0);
 const balance=['Чему равен суммарный заряд слева в выбранной записи одного превращения?',sum,sum+1,sum-2,'Сумма зарядов с учётом коэффициентов равна заряду продуктов. Проверьте таблицу баланса. Противоионы раствора не показаны.'];
 const exam=experiments[path];
 if(grade===2)return [rateQuestion(p,env,part),balance,exam??product];
 if(grade===1)return exam?[exam,where,product]:r.place==='solution'?[product,balance]:[where,product,balance];
 return [basicProcesses[path],r.place==='solution'?product:where]
}

// Use the active experiment as input, but keep the bank independent of
// the viewer so every question can be verified without a GPU.
export function questionsFor(state,grade,env=normalized(),instrument){
 if(state.molecule)return moleculeTest(state,grade);
 if(state.gene)return geneticTest(state,grade,instrument);
 if(state.path)return reactionTest(state,grade,env);
 if(state.part)return structureTest(state.part,grade);
 return tissue(state,grade)
}
