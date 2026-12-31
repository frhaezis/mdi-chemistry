import {el,btn} from './study-space.js';
import {sub,head,box,text,row,range,select,switcher,hint} from './study-tools.js';
import {ribosomeAt,ribosomePart,subunitText,svedberg} from '../../shared/cells/ribosomes.js';
import {envelopes} from '../../shared/cells/envelopes.js';
import {cells,parts,geneticParts,defaultPart,siteOf,pathwaysForPart,hasPart,wallOf} from '../../shared/cells/models.js';
import {geneTopics,geneRoute} from './study-index.js';
import {level,levelSwitch,onLevel,sources,conditions,normalized,occupancy} from '../../shared/cells/education.js';
import {learningGoal} from './learning-goals.js';
import {balanceKind} from './path-balance.js';
import {balanceView} from './balance-view.js';
import {selfTest} from './study-questions.js';
import {relevantPath,speed,rates,prediction,mobileParts} from './experiment.js';
import {lessons,phases} from './genetics-study.js';
import {sample,variant,cross} from './genetic-code.js';
import {routeToPath,pathways,region,relatedTo,specimenFor} from './pathways.js';
import {equation} from './reactions.js';
import {molecules} from '../../molecular-registry.js';
import {topics,stories,isMesophyll} from '../../shared/cells/cell-paths.js';
import {bondText,diameterPM,cluster} from './molecular-space.js';

function references(...items){
 const block=el('details','lab-sources');
 block.append(el('summary','','Материалы для чтения'));
 const selected=new Set([level()===0?'oge':level()===1?'ege':null,...items]);
 for(const key of selected){
  if(!sources[key])continue;
  const [name,url]=sources[key],a=el('a','',name);
  a.href=url;a.rel='noopener noreferrer';a.target='_blank';block.append(a)
 }
 return block
}

function guide(host,go){
 const cell=host.id,main=stories[host.main]??[];
 const keys=[...new Set([...main,...host.surface,...host.inside])].filter(k=>topics[k]);
 const panel=el('div','guide-notes'),detail=el('div');
 function describe(key){
  const [,name,body]=topics[key];
  const part=({flag:'flagellum',wall:wallOf[cell],sLayer:wallOf[cell],chitin:'fungalwall',cellulose:'plantwall',
   dna:'nucleoid',rough:'er',smooth:'er',ribo:host.pro?'smallribosome':'ribosome',poly:host.pro?'smallribosome':'ribosome',
   carbon:'carboxysome',perox:'peroxisome',rail:isMesophyll(cell)?'actin':'microtubule',motor:isMesophyll(cell)?'actin':'microtubule',chloro:'chloroplast',lipid:'membrane',cargo:'vesicle'})[key]??key;
  const path=({granum:'light',carbon:'calvin',light:'rhodopsin',chloride:'halorhodopsin',channel:'transport',
   salt:'halorhodopsin',apex:'secretion',glucose:'glycolysis',pump:cell==='ocean'?'light':'rhodopsin',
   motor:'atp',flag:'flagmotor',archaellum:'atp',fold:'atp',poly:'translation',ribo:'translation',rough:'translation',
   perox:'peroxide',cargo:'secretion',golgi:'secretion',lysosome:'hydrolysis',thylakoid:'light',
   chloro:'light',mito:'respiration',starch:'calvin'})[key]??key;
  const step=key==='pump'?(cell==='ocean'?2:1):['channel','cargo','poly'].includes(key)?1:0;
  const gene=({fork:'replication',rna:'transcription',plasmid:'dna',dna:'dna',nucleus:'dna',ribo:'translation'})[key];
  const links=row();
  if(parts[part]&&hasPart(host,part))links.append(go(parts[part][0],{cell,part}));
  const p=pathways.get(path);
  if(p?.rule(host))links.append(go(p.title,routeToPath(cell,path,step,part)));
  if(gene)links.append(go(geneTopics[gene][0],geneRoute(cell,gene,part)));
  if(!links.childElementCount&&['wall','chain','pump','receptor','outer','sLayer','chitin','cellulose'].includes(key))links.append(go('Плазматическая мембрана',{cell,part:'membrane'}));
  detail.replaceChildren(sub(name),text(body),links)
 }
 panel.append(sub('Детали этой клетки'),select(keys.map(k=>[k,topics[k][0]]),keys[0],describe,'Деталь клетки'),detail);
 describe(keys[0]);
 return panel
}

function information(content,state,go){
 const {cell,part,path,gene,molecule,bond}=state;
 const host=cells.get(cell),process=relevantPath(state);
 if(molecule){
  const m=molecules.get(molecule),n=m.graph[0].length;
  content.append(sub(m.text+' · '+m.group),text(m.note),hint('В этой форме атомов — '+n+', суммарный заряд '+m.charge+'.'));
  if(bond!=null){
   const points=cluster(m.graph).vertices,[a,b]=m.graph[1][bond];
   content.append(box(sub('Выбранная связь'),head(bondText(m,bond)+' · '+diameterPM(points[a],points[b])+' пм'),text('Это расстояние между ядрами в пространственной модели.')))
  }
  if(level()>0)content.append(hint('Выбран один вариант строения и заряда. Для сахаров может быть показана открытая форма. Размер шаров зависит от способа изображения.'));
  content.append(sub('С участием вещества'));
  const related=relatedTo(m.id);
  const specimen=specimenFor(m.id,cell);
  if(specimen)content.append(go(specimen.label,specimen.dest));
  if(!related.length&&!specimen)content.append(go('К молекулам','molecules'));
  for(const item of related){
   const target=routeToPath(cell,item.path,item.index);
   content.append(go(pathways.get(item.path).title+(target.cell===cell?'':' · '+cells.get(target.cell).name),target))
  }
  content.append(references('models'));return
 }
 if(gene){
  content.append(text(lessons[gene][level()]));
  if(gene==='translation')content.append(hint('Рибосома '+subunitText(ribosomeAt(host))));
  if(gene!=='inheritance')content.append(hint('Условный фрагмент ДНК. Геометрия макромолекул, расстояния между ними и время синтеза упрощены.'));
  content.append(row(go('Устройство ДНК',geneRoute(cell,'dna')),go('Сборка белка',geneRoute(cell,'translation'))),references('gene'));return
 }
 if(path){
  const step=process.steps[state.step];
  content.append(sub(region(step,cell,part)[0]),text([process.intro,process.exam,process.advanced][level()]),box(sub(step.enzyme),text(equation(step,level()===2,part)),hint(step.note)));
  if(level()===0)content.append(hint('На базовом уровне проследите, где идёт процесс и какие вещества участвуют. Названия всех ферментов запоминать не требуется.'));
  if(level()===2&&step.times>1)content.append(hint('За один проход по этой схеме реакция повторяется '+step.times+' раз. Коэффициенты в строке относятся к одному превращению.'));
  if(process.key==='translation')content.append(hint('Рибосома '+subunitText(ribosomeAt(host))));
  if(['respiration','light'].includes(process.key)){
   content.append(hint('На схеме комплексы разведены, чтобы проследить перенос. Бирюзовые точки обозначают электроны, розовые — протоны. Размеры и число меток условны.'));
   content.append(references(process.key,isMesophyll(cell)&&process.key==='light'?'grana':''))
  }else content.append(references(process.key,process.key==='calvin'?'regeneration':process.key==='regeneration'?'calvin':host.archaea?cell:'metabolism'));
  return
 }
 if(part){
  if(part==='nucleus'&&cell==='neutrophil'){
   content.append(text('У зрелого нейтрофила одно ядро. Здесь его четыре доли соединены тонкими перемычками. На срезе они могут выглядеть обособленными.'),
    hint('Переключитесь на обзор и поверните ядро. Найдите перемычки, затем сместите срез так, чтобы одна из них исчезла.'));
   if(level()>0)content.append(text('У оболочки виден плотный гетерохроматин. Отчётливое ядрышко в зрелом нейтрофиле обычно не различают.'));
   content.append(go('Сравнить с ядром лимфоцита',{cell:'lymphocyte',part}))
  }else{
   content.append(text(parts[part][1]));
   if(part==='nucleus'&&cell==='lymphocyte')content.append(go('Сравнить с ядром нейтрофила',{cell:'neutrophil',part}))
  }
  const details={
   nucleus:'В интерфазе ДНК распределена в хроматине. Плотные Х-образные хромосомы видны при делении. Ядрышко не окружено мембраной.',
   er:'У разных клеток различаются форма и количество пластин ЭПС. Прилегание к ядру местное, универсального процента покрытия нет. Приблизьте рибосому на стороне цитозоля. В этом примере растущая цепь проходит через белковый канал в просвет ЭПС.',
   ribosome:'Большая и малая субъединицы работают вместе. Если приблизить прикреплённую к ЭПС рибосому, видно, как секретируемый белок проходит через канал Sec61. У свободной рибосомы цепь выходит в цитозоль.',
   mito:'На гребне кристы найдите пары золотистых АТФ-синтаз. Через эти белки протоны возвращаются в матрикс. Энергия потока позволяет синтезировать АТФ.',
   chloroplast:'Приблизьте стопку тилакоидов. Найдите зелёную фотосистему II между дисками и золотистые АТФ-синтазы на открытой поверхности граны.',
   thylakoid:'Розово-сиреневые антенны собирают свет. Приблизьте мембрану под ними, чтобы рассмотреть зелёную фотосистему II. У этой бактерии тилакоиды лежат прямо в цитоплазме.',
   membrane:'Липиды образуют два слоя. Полярные головки обращены к воде, углеводородные хвосты — друг к другу. В этой модели при положительной движущей силе частицы чаще входят через каналы. При равновесии обмен продолжается. Цвета различают группы частиц.'
  };
  if(part==='vacuole'){
   content.append(hint(isMesophyll(cell)?'Крупная центральная вакуоль огибает ядро. Давление сока на содержимое клетки и клеточную стенку участвует в поддержании тургора.':'В гифе несколько вакуолей разного размера. В них накапливаются ионы и расщепляются макромолекулы.'),
    text('Голубые метки проходят в вакуоль, персиковые выходят в цитозоль. Размер меток воды и белков увеличен.'),
    go(isMesophyll(cell)?'Сравнить с вакуолью гриба':'Сравнить с вакуолью листа',{cell:isMesophyll(cell)?'australia':'forest',part}))
  }
  if(part==='lipid'){
   content.append(hint('Розовые липазы работают на поверхности капли. Голубые точки обозначают воду, жёлтые цепи — остатки жирных кислот, бирюзовые точки — основу из глицерина. Для видимости молекулы и ферменты увеличены.'),
    go(cell==='adipocyte'?'Сравнить с каплей гепатоцита':'Сравнить с белым адипоцитом',{cell:cell==='adipocyte'?'hepatocyte':'adipocyte',part}))
  }
  if(part==='carboxysome'){
   content.append(hint('Проследите за светлыми метками углерода. Зелёные комплексы у стенки — карбоангидраза, рыжие внутри — Рубиско. Следующие реакции цикла Кальвина идут уже в цитозоле.'));
   if(level()>0)content.append(text('У морской цианобактерии Synechococcus WH8102 исследователи наблюдали карбоксисомы поперечником 114–137 нм. В модели около 250 комплексов Рубиско в четырёх слоях. Форма белков и траектории условны.'),references('carboxysome'))
  }
  if(part==='hemoglobin'){
   content.append(hint('Наведите на гем и приблизьте его. Цепи глобина побледнеют, чтобы открыть участок связывания. Положение регулятора «Цепи глобина» можно задать вручную.'))
   content.append(hint('Структура связанной формы взята из PDB 1HHO. Ленты проходят через атомы Cα цепей глобина. Золотистый атом железа в геме обратимо связывает O₂. Оба атома кислорода показаны красным. Траектории условны.'),go('Свободная молекула O₂',{cell,part,molecule:'oxygen'}),references('hemoglobin'));
  }
  if(details[part])content.append(hint(details[part]));
  if(part===ribosomePart(host)||part==='er'){
   content.append(sub('Рибосома '+subunitText(ribosomeAt(host))),hint(svedberg));
   if(host.archaea)content.append(text('У архей и бактерий рибосомы относятся к типу 70S. Состав белков и факторы трансляции у архей отличаются. Форма субъединиц в модели условная.'));
   if(part==='er')content.append(text('Рибосома расположена на цитозольной стороне ЭПС. В просвет через канал Sec61 попадает растущая белковая цепь.'));
   if(!host.pro)content.append(row(go('В матриксе митохондрии',{cell,part:'mito'}),
    ...isMesophyll(cell)?[go('70S в хлоропласте',{cell,part:'chloroplast'})]:[]))
  }
  if(part==='mito'||part==='chloroplast'){
   const type=ribosomeAt(host,part);
   content.append(sub(type.where),text(subunitText(type)),hint('Включите подсветку рибосом. Видны пары субъединиц, в том числе за мембраной. Число частиц и траектории условны.'),
    go('Сравнить с 80S в цитозоле',{cell,part:'ribosome'}))
  }
  if(['mito','chloroplast','thylakoid'].includes(part)){
   content.append(text('Приближайте выбранный белок до открытия его этапа на схеме. Форма комплексов и плотность их расположения показаны упрощённо.'));
   if(level()>0&&part==='mito')content.append(hint('Между головками двух АТФ-синтаз одной пары около 28 нм. На пологих участках кристы видны комплексы дыхательной цепи.'));
   if(level()>0&&part==='chloroplast')content.append(hint('В модели расстояние между соседними тилакоидами в стопке около 3,2 нм, шаг повторения слоёв — 15,7 нм. Головка АТФ-синтазы в такой зазор не помещается.'));
   if(level()>0&&part==='thylakoid')content.append(hint('Для наглядности белки разделены между сторонами тилакоида. В природе распределение фотосистем и антенн сложнее.'));
   if(part!=='mito')content.append(go(part==='chloroplast'?'Сравнить с цианобактерией':'Сравнить с хлоропластом листа',part==='chloroplast'?{cell:'ocean',part:'thylakoid'}:{cell:'forest',part:'chloroplast'}))
  }
  const wall=envelopes[cell];
  if(wall&&(part==='membrane'||part===wall.part)){
   content.append(sub('Стенка и мембрана'),text(wall.description),
    hint('Снаружи — верх среза, со стороны цитоплазмы — низ. Толщина слоёв в модели приближённая.'),
    part==='membrane'?go('Фрагмент стенки крупным планом',{cell,part:wall.part}):go('К срезу у мембраны',{cell,part:'membrane'}))
  }
  if(part.endsWith('wall')){
   const links=Object.keys(wallOf).filter(id=>id!==cell);
   if(part==='plantwall'||part==='fungalwall')content.append(go('Сравнить фрагменты цепей',routeToPath(cell,'sugars',part==='plantwall'?0:1)));
   if(part==='glycanwall'||part==='fungalwall')content.append(go('N-ацетилглюкозамин',{cell,part,molecule:'glcnac'}));
   if(part==='proteinwall')content.append(hint('Многие углеводные цепи крепятся к белку через атом азота в боковой группе аспарагина.'),go('Аспарагин',{cell,part,molecule:'asparagine'}));
   content.append(sub('Сравнить стенки'),row(...links.map(id=>go(cells.get(id).name,{cell:id,part:'membrane'}))))
  }
  if(part==='flagellum'||part==='archaellum'){
   content.append(go(part==='flagellum'?'Сравнить с археллумом':'Сравнить со жгутиком',
    part==='flagellum'?{cell:'magadi',part:'archaellum'}:{cell:'taiga',part:'flagellum'}))
  }
  content.append(go('Вся клетка',{cell}));
  if(geneticParts.includes(part))content.append(go('Как устроена ДНК',geneRoute(cell,'dna',part)));
  if(['ribosome','smallribosome','er'].includes(part))content.append(go('Как читается мРНК',geneRoute(cell,'translation',part)));
  if(process&&process.rule(host)&&pathwaysForPart[part])content.append(go(process.title,routeToPath(cell,process.key,part==='plantwall'?1:0,part),true));
  if(host.archaea&&part==='membrane'){
   content.append(go('Археол · липидное ядро',{cell,part,molecule:'archaeol'}));
   const pump=pathways.get(cell==='magadi'?'halorhodopsin':'rhodopsin');
   content.append(go(pump.title,routeToPath(cell,pump.key)))
  }
  if(part==='chloroplast')content.append(references('light','grana','thylakoids'));
  else content.append(references(['er','nucleus'].includes(part)?'er':'',process?.key,cell,['mito','thylakoid'].includes(part)?'':'metabolism'));
  return
 }
 content.append(sub(host.latin+' · '+host.habitat),text(host.story));
 if(host.human&&level()>0)content.append(text(host.advanced));
 if(!host.human)content.append(hint(host.pro?'Прокариот. Основная хромосома лежит в нуклеоиде.':'Эукариот. У этой клетки есть ядро, отделённое двойной мембраной.'));
 if(host.id==='erythrocyte')content.append(hint('Зрелый эритроцит человека лишён ядра, митохондрий и рибосом. Это специализация клетки млекопитающего.'));
 const ribo=ribosomePart(host);
 if(ribo)content.append(go(parts[ribo][0]+' в цитозоле',{cell,part:ribo}));
 if(envelopes[cell])content.append(go('Стенка и мембрана в разрезе',{cell,part:'membrane'}));
 const id=defaultPart(host);
 content.append(row(go(parts[id][0],{cell,part:id}),go(process.title,routeToPath(cell,process.key))));
 if(cell!=='erythrocyte')content.append(go('Генетика',geneRoute(cell,'dna')));
 if(cell==='australia')content.append(go('Свечение гриба · люциферин',{cell,molecule:'fungal-luciferin'}));
 if(host.archaea)content.append(go('Сравнить двух архей',{compare:cell==='magadi'?'salinarum':'magadi'}));
 if(!host.human)content.append(guide(host,go));
 content.append(go(cell==='salinarum'?'К озеру Магади':'Место наблюдения',{organism:siteOf(cell)}),hint('В поле зрения показано несколько модельных клеток одного типа. Первоначальная плотность снижена для обзора. Миниатюрные объекты и детали движения обобщены.'),references(cell,'metabolism','gene'))
}

function moleculeLab(access,content,state){
 const m=molecules.get(state.molecule),{vertices}=cluster(m.graph);
 const [atoms,bonds]=m.graph;
 const inst=access.study.instrument();
 if(!bonds.length){
  content.append(sub('Отдельная частица'),text(m.note),hint('У одиночного иона нельзя измерить длину ковалентной связи. Меняйте масштаб и сравнивайте его с молекулой воды.'),
   btn('Сравнить с водой',()=>access.visit({...state,molecule:'water'}),'lesson-cta'));
  return
 }
 const id=state.bond??0;
 const [start,end]=bonds[id];
 const items=atoms.map(([s,q],i)=>[i,s+(i+1)+(q?'  ('+(q>0?'+':'')+q+')':'')]);
 let first=start,last=end;
 const from=select(items,first,v=>{first=+v;measure()},'Первый атом');
 const to=select(items,last,v=>{last=+v;measure()},'Второй атом');
 const output=el('div','measure-result');
 const picks=el('div','measurement');
 picks.append(from,el('span','','—'),to);
 content.append(sub('Расстояние между ядрами'),picks,output,hint('Номера относятся к этой модели. В скобках — ненулевой формальный заряд. В 1 нм содержится 1000 пм.'));
 function measure(){
  const index=bonds.findIndex(([i,j])=>i===first&&j===last||i===last&&j===first);
  if(first===last){
   output.replaceChildren(hint('Выберите два разных атома.'));return
  }
  const pm=diameterPM(vertices[first],vertices[last]);
  const detail=box(head(pm+' пм'),text(index>=0?'В модели есть связь '+bondText(m,index,true)+'.':'Эти ядра не соединены прямой ковалентной связью.'));
  if(index>=0)detail.append(btn('Показать связь',()=>inst.bond(index),'lesson-cta'));
  output.replaceChildren(detail,row(btn('К первому',()=>inst.atom(first)),btn('Ко второму',()=>inst.atom(last))))
 }
 measure()
}

function geneticsLab(access,content,{gene,cell},go){
 const inst=access.study.instrument();
 if(gene==='inheritance'){
  const output=el('div');
  const compare=(a,b)=>{
   inst.parents(a,b);
   const answer=cross(a,b);
   const dominant=(answer.outcomes.traits.A??0)*100/answer.n;
   output.replaceChildren(box(sub(a+' × '+b),head(dominant+'%'),text('Вероятность доминантного фенотипа при полном доминировании.'+
     (dominant?'':' У всех потомков рецессивный фенотип, в решётке выделен он.'))))
  };
  content.append(sub('Как меняются вероятности?'),row(...[['Aa','Aa'],['AA','aa'],['Aa','aa'],['aa','aa']].map(([a,b])=>btn(a+' × '+b,()=>compare(a,b)))),output,hint('Сверьте число выделенных сочетаний с расчётом. Выбор изменит решётку.'));return
 }
 if(gene==='mutation'){
  const output=el('div');
  function demo(pos,letter){
   inst.example(pos,letter);
   const v=variant(pos,letter);
   output.replaceChildren(box(sub(v.from+' → '+v.to),head(phases[v.change][0]),text(phases[v.change][1])))
  }
  content.append(sub('Что изменится в цепи?'),text('Проверьте три замены в кодирующей цепи.'),row(btn('6 · T → C',()=>demo(5,'C')),btn('9 · G → T',()=>demo(8,'T')),btn('9 · G → A',()=>demo(8,'A'))),output);
  return
 }
 const length=gene==='translation'?7:sample.length;
 const result=el('div','read-gene');
 const show=i=>{
  const data=inst.data;
  if(gene==='translation'){
   const k=i-1,letter=data.product[k];
   result.replaceChildren(sub('Кодон '+data.codons[k]),text(letter?molecules.get(letter).name:k===data.stop?'Стоп-кодон. Цепь освобождается.':'Рибосома не считывает эту позицию в данном примере.'))
  }else{
   const base=sample[i-1];
   result.replaceChildren(sub('Позиция '+i),head(base+' · '+data.template[i-1]),text(gene==='transcription'?'В РНК записывается '+data.message[i-1]+'.':'В этой паре '+('CG'.includes(base)?'три':'две')+' водородные связи.'))
  }
 };
 const at=gene==='translation'?Math.floor(inst.index/3)+1:inst.index+1;
 const slider=range(gene==='translation'?'Кодон':'Пара оснований',1,length,at,1,n=>{
  inst.selectPosition((n-1)*(gene==='translation'?3:1));show(n)
 });
 show(at);content.append(slider,result,hint('Сдвиньте ползунок, чтобы остановиться в выбранном месте.'),go('Проверить эффект замены',{...geneRoute(cell,'mutation'),change:access.context().change}))
}

function countFusions(access,content,mirrors,records){
 const meter=access.model?.inside.userData.secretion;
 if(!meter)return;
 const samples=records.get('beta-release')??{};
 records.set('beta-release',samples);
 if(samples.now&&samples.now.seconds<10&&meter.current!==samples.now)samples.now.cancelled=true;
 const display=el('div','fusion-record'),total=el('strong','experiment-value');
 const before=el('span','experiment-before'),time=el('span','experiment-before');
 const start=btn('Начать замер',()=>{
  if(samples.now?.seconds===10)samples.previous=samples.now;
  samples.now=Object.assign(meter.start(),{glucose:conditions.glucose});
  if(!access.active)access.setRunning(true);
  sync()
 },'lesson-cta');
 function write(node,value){if(node.textContent!==value)node.textContent=value}
 function sync(){
  const {now,previous}=samples;
  if(!now)return;
  const sec=now.seconds.toFixed(1).replace('.',',');
  const active=!now.cancelled&&now.seconds<10;
  write(total,now.cancelled?'Условия изменились':'Слияний гранул · '+now.total);
  write(time,now.cancelled?'Повторите замер с новыми условиями.':
   'Глюкоза '+now.glucose+'% · '+sec+' из 10 с'+(active&&!access.active?' · пауза':''));
  write(start,active?'Начать заново':'Новый замер');
  if(previous)write(before,'Предыдущий замер при '+previous.glucose+'% · '+previous.total+' за 10 с')
 }
 total.textContent='Слияние с мембраной';
 time.textContent='Сравните два замера при 10% и 90% глюкозы.';
 display.append(total,time,before);
 content.append(box(display,start,hint('Считаем слияния в одной клетке за 10 секунд модельного времени. Золотистые точки снаружи обозначают порции инсулина.')),
  hint('Глюкоза задана по условной шкале. В модели сохраняется базальная секреция.'));
 mirrors.push(sync);sync()
}

function practical(access,content,state,go,mirrors,records){
 // Cut limits depend on orientation. Read back the live control, including
 // any clamping imposed by the new geometry, without remounting a focused
 // notebook or dispatching a synthetic input back to the model.
 function mirror(source,label,show,format=v=>v+'%'){
  const node=range(label,+source.min,+source.max,source.valueAsNumber,+source.step||1,show,format);
  const slider=node.querySelector('input'),out=node.querySelector('output');
  mirrors.push(()=>{
   if(slider.min!==source.min)slider.min=source.min;
   if(slider.max!==source.max)slider.max=source.max;
   if(slider.value!==source.value)slider.value=source.value;
   const value=String(format(source.valueAsNumber));
   if(out.value!==value)out.value=value
  });
  return node
 }
 const {cell,part,gene,molecule,path}=state;
 if(molecule)return moleculeLab(access,content,state);
 if(gene)return geneticsLab(access,content,state,go);
 if(!path&&!part){
  const number=mirror(access.root.querySelector('#count'),'Клеток в поле',v=>access.setPopulation(v),v=>v);
  const density=mirror(access.root.querySelector('#density'),'Плотность цитоплазмы',v=>access.setPopulation(undefined,v));
  content.append(sub('Поле наблюдения'),number,density,row(btn('Группа',()=>access.setPopulation(access.count)),btn('Одна клетка',()=>access.inspect('whole')),btn('Срез',()=>access.inspect('slice'))));
  const plane=access.root.querySelector('#cell-plane');
  content.append(mirror(plane,'Положение среза',v=>{
   if(access.view!==-1)access.inspect('slice');
   plane.value=v;plane.oninput()
  },x=>Math.round(x/3.5)+'%'));
  content.append(hint('Плотность задаёт число видимых объектов по шкале модели. Это не доля объёма клетки, занятого белками.'));
  if(cell==='erythrocyte'||cell==='beta'){
   const rbc=cell==='erythrocyte',k=rbc?'oxygen':'glucose';
   content.append(sub(rbc?'Связывание кислорода':'Секреция гранул'),
    range(rbc?'Доступность O₂':'Глюкоза',0,100,conditions[k],1,v=>{conditions[k]=v;access.condition(normalized())},v=>v+'%'),
    hint(rbc?'Сравните окраску гемоглобина в цитоплазме на срезе.':'Сравните перемещение секреторных гранул при низкой и высокой глюкозе.'))
   if(!rbc){
    countFusions(access,content,mirrors,records);
    content.append(go('Как сливаются мембраны',routeToPath(cell,'secretion',2)))
   }
  }
  const p=relevantPath(state);
  content.append(go('Опыт · '+p.title,routeToPath(cell,p.key)));return
 }
 const p=relevantPath(state);
 function layers(){
  const controls=el('details','lab-sources');
  controls.append(el('summary','','Видимость слоёв'));
  for(const id of ['outer','inner']){
   const input=access.root.querySelector('#'+id);
   if(input.closest('label').hidden)continue;
   controls.append(mirror(input,input.closest('label').firstChild.textContent.trim(),
    v=>{input.value=v;input.dispatchEvent(new Event('input'))}))
  }
  if(controls.childElementCount>1)content.append(controls)
 }
 if(!path&&part==='hemoglobin'){
  const output=el('strong','experiment-value');
  const value=()=>{
   const fraction=occupancy(normalized().oxygen);
   output.textContent=Math.round(100*fraction)+'% · '+(fraction*4).toFixed(1).replace('.',',')+' из 4';
   access.condition(normalized())
  };
  const measure=range('Доступность O₂',0,100,conditions.oxygen,1,x=>{conditions.oxygen=x;value()},v=>v+'%');
  content.append(sub('Насыщение гемоглобина'),measure,box(output,text('Среднее число занятых мест на молекулу. У каждого гема одно место для O₂.')),
   text('Снизьте доступность кислорода до 30%, затем увеличьте до 80%. Уберите цепи глобина в разделе «Видимость слоёв», чтобы видеть все четыре гема.'));
  if(level()>0)content.append(hint('Связывание кислорода кооперативно. Заполнение одного центра повышает сродство других к кислороду.'));
  if(level()===2)content.append(hint('Приближение Хилла, Y = xⁿ / (0,3ⁿ + xⁿ), n = 2,8. Здесь x — относительная доступность O₂ от 0 до 1. Половинное насыщение при x = 0,3 задано для опыта.'));
  content.append(hint('Учебная шкала. Проценты не являются показаниями пульсоксиметра.'),go('Рассмотреть O₂',{cell,part,molecule:'oxygen'}));
  layers();value();return
 }
 if(!path&&part!=='membrane'){
  const plane=access.root.querySelector('#section-plane');
  const show=x=>{if(plane.hidden)access.inspect('slice');plane.value=x;plane.oninput()};
  content.append(sub('Послойное изучение'),row(btn('Целый объект',()=>access.inspect('whole')),btn('По центру',()=>show(0))),
   mirror(plane,'Положение среза',show,x=>x+' нм'));
  layers();
  if(!mobileParts.has(part)){
   content.append(text(parts[part][1]));
   if(geneticParts.includes(part))content.append(go('Опыт с ДНК',geneRoute(cell,'dna',part)));
   return
  }
 }
 if(p){
  const water=part==='vacuole'&&!path;
  const task=water?'Сравните скорости голубых и персиковых меток. При 0% посмотрите, движется ли вода. Смените знак, чтобы развернуть суммарный поток.':prediction(p);
  content.append(sub(water?'Осмос через тонопласт':p.title),text(task),rates(access,p,records));
  if(!path)content.append(go('Открыть процесс',routeToPath(cell,p.key,0,part),true))
 }
}

export function notebook(access){
 const root=access.root,frame=root.querySelector('#notebook'),button=root.querySelector('#details');
 const mirrors=[],records=new Map();
 let tab=1,open=false;
 function close(){
  if(!open)return;
  open=false;frame.hidden=true;mirrors.length=0;
  access.reframe();
  root.querySelector('.scope').classList.remove('noting');
  button.setAttribute('aria-expanded','false');
  if(frame.contains(root.activeElement))button.focus({preventScroll:true})
 }
 function go(title,dest,atFocus=false){
  return btn(title,()=>{
   close();
   if(atFocus&&access.followComplex())return;
   if(typeof dest==='string')access.search(dest);
   else access.visit(dest)
  },'lesson-link')
 }
 function sync(){
  if(!open)return;
  mirrors.length=0;
  const state=access.context(),{cell,part,path,gene,molecule}=state;
  const title=molecule?molecules.get(molecule).name:gene?geneTopics[gene][0]:path?pathways.get(path).title:part?parts[part][0]:cells.get(cell).name;
  const top=el('div','lab-head'),x=btn('×',close,'close-lab','Закрыть сведения');
  top.append(levelSwitch(),x);
  const kind=balanceKind(state);
  const ids=kind?[0,1,3,2]:[0,1,2],labels=['Объект','Опыт','Проверка','Баланс'];
  if(!ids.includes(tab))tab=1;
  const tabs=switcher(ids.map(i=>labels[i]),ids.indexOf(tab),i=>{tab=ids[i];sync()},'lab-tabs');
  const content=el('div','lab-content');
  const {theme,task,extra}=learningGoal(state,level());
  if(tab===0){
   const goal=el('div','learning-goal');
   goal.append(sub(theme),text(task));
   if(extra)goal.append(hint('Для расширения кругозора. Знать все эти детали для экзамена не требуется.'));
   content.append(goal);
   information(content,state,go)
  }
  if(tab===1)practical(access,content,state,go,mirrors,records);
  if(tab===3)content.append(balanceView(kind,state,records,access.visit));
  if(tab===2){
   const batch=kind&&records.get('batch/'+kind);
   content.append(selfTest(state,gene?access.study.instrument():undefined,()=>toggle(1),
    batch&&{input:batch.input,review:()=>toggle(3)}));
   if(extra)content.append(hint('Дополнительное задание к теме «'+theme+'».'))
  }
  frame.replaceChildren(top,head(title),tabs,content);
  frame.scrollTop=0;access.reframe()
 }
 function toggle(request){
  if(open&&request==null)return close();
  if(request!=null)tab=request;
  open=true;
  root.querySelector('.scope').classList.add('noting');
  frame.hidden=false;button.setAttribute('aria-expanded','true');
  sync()
 }
 onLevel(sync);
 function refresh(){for(const sync of mirrors)sync()}
 return {toggle,close,sync,speed,refresh,get open(){return open}}
}
