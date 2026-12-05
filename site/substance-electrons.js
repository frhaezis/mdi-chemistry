import {append,button,node} from './substance-ui.js';

const atoms={
  H:{configuration:'1s¹',groups:[['1s',[1]]]},
  C:{configuration:'[He] 2s² 2p²',groups:[['2s',[2]],['2p',[1,1,0]]]},
  O:{configuration:'[He] 2s² 2p⁴',groups:[['2s',[2]],['2p',[2,1,1]]]},
  S:{configuration:'[Ne] 3s² 3p⁴',groups:[['3s',[2]],['3p',[2,1,1]]]},
  K:{configuration:'[Ar] 4s¹',groups:[['4s',[1]]]},
  'K⁺':{configuration:'[Ar]',groups:[['4s',[0]]]},
  Ca:{configuration:'[Ar] 4s²',groups:[['4s',[2]]]},
  'Ca²⁺':{configuration:'[Ar]',groups:[['4s',[0]]]},
  Mn:{configuration:'[Ar] 3d⁵ 4s²',groups:[['3d',[1,1,1,1,1]],['4s',[2]]]}
};

const topics={
  methane:[
    {id:'atoms',label:'Свободные атомы',mark:'C + 4H',rows:['C','H'],summary:'Валентные орбитали свободных атомов',
      detail:'У свободного C четыре валентных электрона, но только два из них неспарены. Конфигурация свободного атома не означает, что в CH₄ у углерода могут быть только две связи.',
      note:'Один атом C даёт 4 электрона, четыре атома H — ещё 4. Всего 8 валентных электронов, или четыре общие пары.'},
    ...Array.from({length:4},(_,i)=>({id:`bond-${i}`,label:`C–H ${i+1}`,mark:'sp³(C) + 1s(H) → σ',hybrid:true,
      summary:`Одна из четырёх равнозначных связей C–H`,
      detail:'В модели гибридизации у C четыре направленные к вершинам тетраэдра sp³-орбитали. Перекрывание каждой из них с 1s-орбиталью H даёт одну σ-связь.',
      note:'Выделенная связь не отличается от остальных трёх. Гибридизация — способ описания связей, а не наблюдаемая последовательность превращений свободного атома.'}))
  ],
  acid:[
    {id:'double',label:'S=O',mark:'S=O',rows:['S','O'],summary:'Две общие пары в записи Льюиса',
      detail:'Конфигурации показывают, что у свободных S и O по шесть валентных электронов. Двойная черта в этой форме Льюиса обозначает две общие пары, а не прямое сопоставление двух конкретных ячеек.',
      note:'Запись Льюиса не требует считать, что сера использует 3d-орбитали для этой двойной черты.'},
    {id:'so',label:'S–O',mark:'S–O–H',rows:['S','O'],summary:'Связь серы с кислородом группы –OH',
      detail:'Одна черта S–O в группах –OH обозначает одну общую пару. В той же группе кислород связан и с H.',
      note:'Показаны конфигурации свободных атомов. Электроны в молекуле нельзя распределить по тем же атомным ячейкам.'},
    {id:'oh',label:'O–H',mark:'O–H',rows:['O','H'],summary:'Связь кислорода с водородом',
      detail:'H вносит один электрон из 1s. В схеме Льюиса связь O–H содержит пару электронов, общую для обоих атомов, со смещением электронной плотности к O.',
      note:'Оба H присоединены к O. Прямых связей H–S нет.'},
    {id:'pairs',label:'Неподелённые пары',mark:'2 ·· на каждом O',rows:['O'],summary:'Восемь пар вне линий связи',
      detail:'В этой форме Льюиса на каждом из четырёх O показаны две неподелённые пары. Всего 16 электронов в неподелённых парах и 16 в связях.',
      note:'Баланс для H₂SO₄: 2 × 1 от H + 6 от S + 4 × 6 от O = 32 валентных электрона.'}
  ],
  permanganate:[
    {id:'ionic',label:'Катион K⁺',mark:'K [Ar] 4s¹ → K⁺ [Ar]',rows:['K','K⁺'],summary:'В катионе 4s уже пуста',
      detail:'У свободного K один электрон на 4s. У K⁺ на один электрон меньше, поэтому конфигурация становится [Ar]. В кристалле K⁺ притягивается к MnO₄⁻.',
      note:'Это сравнение числа электронов у атома и иона, а не описание получения соли.'},
    {id:'covalent',label:'Анион MnO₄⁻',mark:'32 валентных электрона',rows:['Mn','O'],summary:'Связи внутри перманганат-иона',
      detail:'Для подсчёта берём 7 валентных электронов от Mn и по 6 от четырёх O. Заряд −1 добавляет ещё один: 7 + 4 × 6 + 1 = 32.',
      note:'В записи Льюиса двойные черты и заряд на одном O относятся к одной резонансной форме. Четыре связи Mn–O в свободном анионе равнозначны. Степень окисления Mn (+7) не означает, что внутри есть отдельный ион Mn⁷⁺.'}
  ],
  carbonate:[
    {id:'ionic',label:'Катион Ca²⁺',mark:'Ca [Ar] 4s² → Ca²⁺ [Ar]',rows:['Ca','Ca²⁺'],summary:'Два электрона отличают Ca от Ca²⁺',
      detail:'У свободного Ca два электрона на 4s. У Ca²⁺ их нет и остаётся конфигурация [Ar]. В кальците этот катион окружён карбонат-ионами.',
      note:'Сопоставление конфигураций показывает изменение числа электронов, а не путь образования соли.'},
    {id:'covalent',label:'Анион CO₃²⁻',mark:'24 валентных электрона',rows:['C','O'],summary:'Три равнозначные связи C–O',
      detail:'У карбонат-иона 4 электрона от C, 3 × 6 от O и ещё 2 от заряда −2. В одной резонансной записи двойная черта стоит у одного O, но в анионе все три связи равнозначны.',
      note:'Итог 4 + 3 × 6 + 2 = 24 валентных электрона. Конфигурации свободных атомов служат для подсчёта, а не изображают орбитали самого иона.'}
  ],
  fullerene:[
    {id:'sigma',label:'σ-каркас',mark:'3 σ-связи у каждого C',rows:['C'],summary:'Три соседа у каждого атома',
      detail:'У свободного C четыре валентных электрона. В клетке три из них связывают атом с тремя соседями в σ-каркасе. На модели выделен ближайший к наблюдателю C и три его связи.',
      note:'Связи описывают приближённо как sp²-подобные. Из-за кривизны клетки окружение атома не строго плоское.'},
    {id:'pi',label:'π-система',mark:'60 электронов в π-системе',rows:['C'],summary:'Электроны не привязаны к одному ребру',
      detail:'Каждый из 60 атомов C вносит ещё по одному электрону в общую π-систему. Подсветка клетки указывает на всю систему, а не изображает распределение электронной плотности.',
      note:'Всего в C₆₀ 240 валентных электронов. Три σ-связи у каждого атома дают 90 общих пар на всю клетку, а оставшиеся 60 электронов относятся к π-системе.'}
  ]
};

function orbitalGroup(label,occupancies,active=false){
  const boxes=node('div','valence-boxes');
  const populations=occupancies.map(n=>n===2?'два электрона':n===1?'один электрон':'пустая');
  boxes.setAttribute('role','img');boxes.setAttribute('aria-label',label+': '+populations.join(', '));
  for(const n of occupancies)boxes.append(node('span','valence-box',n===2?'↑↓':n===1?'↑':''));
  return append(node('div','valence-group'+(active?' is-active':'')),node('span','valence-shell',label),boxes);
}

function atomRow(symbol,{active=false}={}){
  const {configuration,groups}=atoms[symbol];
  return append(node('div','valence-atom'),
    append(node('div','valence-atom-title'),node('strong','',symbol),node('span','',configuration)),
    append(node('div','valence-groups'),...groups.map(([label,occupancies])=>orbitalGroup(label,occupancies,active))));
}

function methaneOverlap(index){
  const grid=node('div','valence-overlap');
  for(let i=0;i<4;i++){
    const active=i===index;
    const row=append(node('div','valence-overlap-row'+(active?' is-active':'')),
      orbitalGroup('C · sp³',[1],active),node('span','valence-overlap-mark','+'),
      orbitalGroup('H · 1s',[1],active),node('span','valence-overlap-mark','→'),node('strong','','σ'));
    grid.append(row);
  }
  return grid;
}

export function electronConfigurations(id,onSelect){
  const items=topics[id], buttons=new Map();
  const options=node('div','bond-options valence-options');
  options.setAttribute('role','group');options.setAttribute('aria-label','Разбор электронной конфигурации');
  const drawing=node('div','bond-drawing valence-drawing');
  const panel=append(node('div','valence-panel'),options,drawing);
  const readout=node('div','valence-readout');readout.setAttribute('aria-live','polite');
  let active=items[0].id;

  function select(key,{silent=false}={}){
    const topic=items.find(item=>item.id===key);
    if(!topic)return;
    active=topic.id;
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===active));
    drawing.replaceChildren(node('p','valence-key',topic.mark),
      topic.hybrid?methaneOverlap(Number(active.split('-')[1])):
        append(node('div','valence-atoms'),...topic.rows.map(symbol=>atomRow(symbol,{active:active==='ionic'}))));
    readout.replaceChildren(node('h3','',topic.summary),node('p','muted small',topic.detail),node('p','muted small valence-note',topic.note));
    if(!silent)onSelect?.(active);
  }
  for(const topic of items){
    const b=button(topic.label,()=>select(topic.id));buttons.set(topic.id,b);options.append(b);
  }
  select(active,{silent:true});
  return {panel,readout,select,get active(){return active}};
}
