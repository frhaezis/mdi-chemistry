const groups=[
  [1,'Щелочные металлы*','#f77d8f'],[2,'Щёлочноземельные металлы','#f6a66f'],
  [3,'Группа скандия','#efb369'],[4,'Группа титана','#f2ca69'],[5,'Группа ванадия','#d8cc78'],
  [6,'Группа хрома','#bcdb80'],[7,'Группа марганца','#91d788'],[8,'Группа железа','#75d7a4'],
  [9,'Группа кобальта','#6bd7bf'],[10,'Группа никеля','#64d1d1'],[11,'Группа меди','#79caed'],[12,'Группа цинка','#8ab7ff'],
  [13,'Группа бора','#a7a4ff'],[14,'Группа углерода','#c29df9'],[15,'Пниктогены','#ea9bdb'],
  [16,'Халькогены','#6de3cf'],[17,'Галогены','#8cf1a1'],[18,'Благородные газы','#f896c2'],
  ['ln','Лантаноиды','#b99bef','La–Lu'],['an','Актиноиды','#e98cad','Ac–Lr'],
];
const blocks=[
  ['s','s-блок','#7ae7ed','s'],['p','p-блок','#ffb77d','p'],
  ['d','d-блок','#c299ff','d'],['f','f-блок','#a9e77f','f'],
];
const classes=[
  ['metal','Металлы','#94c4ff','М'],['semi','Металлоиды','#e7b6ff','Мд'],
  ['nonmetal','Неметаллы','#9cebcf','Нм'],['unknown','Класс не установлен','#c5c7d7','?'],
];
const periods=['#73dce3','#88dfb7','#c5e28c','#ffda7c','#ffa77f','#f596b7','#c6a9ff']
  .map((tone,i)=>[i+1,`Период ${i+1}`,tone]);
const groupKey=e=>e.group??(e.cat==='lanth'?'ln':'an');
const blockKey=e=>e.z===2||e.group===1||e.group===2?'s':e.group>=13?'p':
  (e.cat==='lanth'||e.cat==='act')&&e.s!=='Lu'&&e.s!=='Lr'?'f':'d';
const classKey=e=>e.cat==='unknown'?'unknown':e.cat==='metalloid'?'semi':
  ['nonmetal','noble'].includes(e.cat)?'nonmetal':'metal';
export const atlasModes={
  groups:{label:'Группы', name:'Вертикальные семейства', list:groups, key:groupKey,
    note:'* Водород стоит в группе 1, но не относится к щелочным металлам. Лантаноиды и актиноиды вынесены отдельно.'},
  blocks:{label:'s / p / d / f', name:'Электронные блоки', list:blocks, key:blockKey,
    note:'Блоки названы по типам подуровней. Гелий (1s²) относится к s-блоку. Здесь Lu и Lr показаны в d-блоке под Sc и Y.'},
  classes:{label:'Классы', name:'Металлы и неметаллы', list:classes, key:classKey,
    note:'Классы показаны по набору данных сайта. Граница между металлами и неметаллами условна, особенно для самых тяжёлых элементов.'},
  periods:{label:'Периоды', name:'Семь горизонтальных рядов', list:periods, key:e=>e.period,
    note:'Номер периода — номер строки. Вынесенные лантаноиды и актиноиды относятся к периодам 6 и 7.'},
};
export function atlasLook(mode,element){
  const cfg=atlasModes[mode], key=cfg.key(element);
  const [,label,tone,tag=String(key)]=cfg.list.find(([id])=>id===key);
  return {key,label,tone,tag};
}
