import {btn,el} from './study-space.js';
import {box,row,sub,text,hint,select,switcher,head} from './study-tools.js';
import {level} from '../../shared/cells/education.js';
import {cross} from './genetic-code.js';

export const lessons={
 dna:[
  'Две цепи ДНК удерживаются вместе парами оснований. Аденин образует пару с тимином, гуанин — с цитозином.',
  'Цепи направлены противоположно. Между A и T показаны две водородные связи, между G и C — три. Сахар и фосфат образуют остов каждой цепи.',
  'Модель правозакрученной B-ДНК. На виток приходится около 10,5 пары оснований, шаг вдоль оси на одну пару около 0,34 нм. На схеме укрупнены сахар и фосфат.'
 ],
 replication:[
  'Цепи расходятся. Каждая служит образцом для новой цепи. В каждой дочерней молекуле одна старая и одна новая цепь.',
  'ДНК-полимераза удлиняет только 3′-конец. Ведущая цепь растёт по ходу движения вилки, отстающая — фрагментами Оказаки.',
  'Синтез идёт от затравки в направлении 5′ → 3′. После удаления затравок и заполнения промежутков лигаза соединяет фрагменты. Показаны направление вилки и участки копирования.'
 ],
 transcription:[
  'На одной из цепей ДНК собирается РНК. Вместо тимина в ней используется урацил U.',
  'Полимераза считывает матричную цепь от 3′ к 5′. Последовательность РНК совпадает с кодирующей цепью в данном фрагменте с заменой T на U.',
  'Растущий транскрипт удлиняется с 3′-конца. Позади полимеразы ДНК снова образует двойную спираль. Обработка РНК здесь опущена.'
 ],
 translation:[
  'Рибосома считывает мРНК по три буквы. Такие тройки называют кодонами. Для большинства из них тРНК доставляет соответствующую аминокислоту.',
  'Рибосома движется по мРНК от 5′ к 3′. Антикодон тРНК комплементарен кодону. На стоп-кодоне фактор терминации освобождает цепь.',
  'Инициаторная тРНК занимает P-участок. Следующая аминоацил-тРНК связывается в A-участке. После переноса цепи и транслокации свободная тРНК покидает E-участок.'
 ],
 mutation:[
  'Замена одной буквы ДНК может изменить белок. Иногда прежнюю аминокислоту кодирует и новая тройка.',
  'Сравните кодоны двух транскриптов и найдите первую разницу в последовательности аминокислот. Одиночная замена не сдвигает рамку считывания.',
  'Рассматривается один открытый участок в заданной рамке. Для утраты старта другие сайты инициации не рассматриваются. Влияние на сплайсинг и скорость трансляции не моделируется.'
 ],
 inheritance:[
  'Потомок получает по одному аллелю от каждого родителя. Одинаковые буквы — одинаковые варианты гена. Заглавная буква обозначает доминантный аллель.',
  'При полном доминировании гетерозигота и доминантная гомозигота имеют один фенотип. Две пары генов здесь наследуются независимо.',
  'Показано менделевское расщепление. Предполагаются равновероятные гаметы, случайное оплодотворение, полное доминирование и одинаковая жизнеспособность генотипов.'
 ]
};
export const phases={
 same:['Исходный вариант','Буква осталась прежней.'],
 silent:['Синонимичная замена','Новый кодон задаёт ту же аминокислоту.'],
 missense:['Миссенс-замена','Кодон задаёт другую аминокислоту. По этому факту нельзя определить, изменится ли функция белка.'],
 early:['Преждевременный стоп','Появился стоп-кодон. Цепь заканчивается до изменённого кодона.'],
 later:['Утрата стоп-кодона','В этом фрагменте больше нет сигнала завершения. Дальнейшая длина цепи неизвестна.'],
 start:['Утрата старта','В модели синтез начинается только с первого AUG. Теперь старт в этой позиции невозможен.']
};
export function punnett(ui,prefs,rememberExperiment){
 const {panel,labels,tools,foot}=ui;
 const loci=prefs.loci,one=['AA','Aa','aa'],two=['BB','Bb','bb'];
 const combinations=loci===1?one:one.flatMap(x=>two.map(y=>x+y));
 const a=prefs.a.slice(0,2*loci),b=prefs.b.slice(0,2*loci),what=prefs.what;
 const result=cross(a,b),outcomes=result.outcomes[what];
 if(!Object.hasOwn(outcomes,prefs.match))prefs.match=Object.keys(outcomes)[0];
 const title=code=>what==='traits'?[...code].map(c=>(/[AB]/.test(c)?'Доминантный ':'Рецессивный ')+c.toUpperCase()).join(' · '):code;
 const pct=n=>Number((n*100/result.n).toFixed(2)).toLocaleString('ru')+'%';
 function set(key,value){prefs[key]=value;ui.refresh();rememberExperiment()}
 tools.append(switcher(['Один признак','Два признака'],loci-1,i=>set('loci',i+1)));
 panel.append(hint('Учебный пример с условными признаками. Уровень наследования выходит за границы одной клетки.'));
 const parents=el('div','gene-parents');
 for(const [j,key] of ['a','b'].entries()){
  const label=el('label','',j?'Родитель 2':'Родитель 1');
  label.append(select(combinations.map(x=>[x,x]),j?b:a,x=>set(key,loci===1?x+prefs[key].slice(2):x),label.textContent));
  parents.append(label)
 }
 panel.append(parents,switcher(['Генотип','Фенотип'],what==='code'?0:1,i=>set('what',i?'traits':'code')));
 const counts=el('div','probabilities');
 for(const [key,n] of Object.entries(outcomes)){
  const line=btn('',()=>set('match',key),'chance-row');
  line.setAttribute('aria-current',key===prefs.match);
  const bar=el('span','fraction');bar.style.width=(100*n/result.n)+'%';
  line.append(bar,el('span','',title(key)),el('span','',pct(n)));counts.append(line)
 }
 panel.append(counts,text(lessons.inheritance[level()]),hint('Доли — вероятности для каждого потомка. Размер конкретной семьи не задаёт эти доли.'));
 const map=el('div','punnett'),table=el('table'),titleRow=el('tr');
 table.setAttribute('aria-label','Решётка Пеннета');
 titleRow.append(el('th','','×'));
 for(const x of result.horizontal)titleRow.append(el('th','',x));
 table.append(titleRow);
 for(const [i,y] of result.vertical.entries()){
  const line=el('tr');
  line.append(el('th','',y));
  for(const entry of result.table[i]){
   const td=el('td');
   const b=btn(entry.code,()=>set('match',entry[what]));
   b.setAttribute('aria-pressed',String(prefs.match===entry[what]));
   td.append(b);line.append(td)
  }
  table.append(line)
 }
 const n=outcomes[prefs.match];
 map.append(sub('Гаметы родителей'),head(a+' × '+b),table,el('span','gene-odds',n+' из '+result.n+'  ·  '+pct(n)));
 labels.append(map);
 foot.append(el('span','','Выберите сочетание аллелей в решётке'));
 ui.root.classList.add('punnett-on')
}
