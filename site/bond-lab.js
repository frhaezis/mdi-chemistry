const svgNS='http://www.w3.org/2000/svg';
function node(tag,cls='',text){
  const element=document.createElement(tag);
  if(cls)element.className=cls;
  if(text!==undefined)element.textContent=text;
  return element;
}
function append(parent,...children){parent.append(...children);return parent}
function button(label,action,cls='tool-btn'){
  const control=node('button',cls,label);
  control.type='button';
  control.addEventListener('click',action);
  return control;
}
function svg(tag,attributes={},text){
  const element=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);
  if(text!==undefined)element.textContent=text;
  return element;
}

const recipe=[
  {symbol:'H',name:'Водород',count:2,valence:1},
  {symbol:'S',name:'Сера',count:1,valence:6},
  {symbol:'O',name:'Кислород',count:4,valence:6}
];
const bonds=[
  {id:'double',label:'S=O',title:'S=O · двойная связь на схеме',
    detail:'В схеме Льюиса двойная черта обозначает две общие электронные пары. У серы две такие связи с атомами кислорода, к которым водород не присоединён.'},
  {id:'so',label:'S–O',title:'S–O · одинарная связь в группе –OH',
    detail:'Здесь сера и кислород разделяют одну электронную пару. Этот же атом кислорода соединён с водородом. В молекуле две такие группы –OH.'},
  {id:'oh',label:'O–H',title:'O–H · связь кислорода с водородом',
    detail:'Кислород и водород разделяют одну электронную пару, но кислород притягивает её сильнее. Связь полярная. Водород в H₂SO₄ связан с кислородом напрямую, а с серой — через кислород.'}
];
const elements=new Map(recipe.map(element=>[element.symbol,element]));

function structureDialog(){
  const dialog=node('dialog','bond-dialog');
  dialog.setAttribute('aria-labelledby','bond-dialog-title');
  const title=node('h2','','Серная кислота H₂SO₄');title.id='bond-dialog-title';
  const close=button('×',()=>dialog.close(),'icon close');close.setAttribute('aria-label','Закрыть схему связей');
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing',role:'group','aria-label':'Схема Льюиса. Сера в центре, четыре атома кислорода вокруг. Два водорода соединены с кислородом.'});
  const readout=node('div','bond-readout');readout.setAttribute('aria-live','polite');
  const bondButtons=new Map(), edges=[];
  function select(kind){
    for(const [id,control] of bondButtons)control.setAttribute('aria-pressed',String(kind===id));
    for(const edge of edges)edge.setAttribute('aria-pressed',String(edge.dataset.kind===kind));
    const {title,detail}=bonds.find(bond=>bond.id===kind);
    readout.replaceChildren(node('h3','',title),node('p','muted small',detail));
  }
  function edge(kind,name,x1,y1,x2,y2,offsets=[0]){
    const group=svg('g',{class:'bond-edge','data-kind':kind,role:'button',tabindex:'0','aria-label':name});
    const vertical=x1===x2;
    for(const offset of offsets){
      const dx=vertical?offset:0,dy=vertical?0:offset;
      group.append(svg('line',{x1:x1+dx,y1:y1+dy,x2:x2+dx,y2:y2+dy,class:'bond-line'}));
    }
    group.append(svg('line',{x1,y1,x2,y2,class:'bond-hit'}));
    group.addEventListener('click',()=>select(kind));
    group.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();select(kind)}
    });
    edges.push(group);drawing.append(group);
  }
  edge('oh','Левая связь O–H',47,144,82,144);
  edge('so','Левая связь S–O',132,144,193,144);
  edge('so','Правая связь S–O',249,144,310,144);
  edge('oh','Правая связь O–H',360,144,395,144);
  edge('double','Верхняя связь S=O',221,69,221,116,[-4,4]);
  edge('double','Нижняя связь S=O',221,172,221,219,[-4,4]);
  const atom=(symbol,x,y,r)=>append(svg('g',{class:'bond-atom','data-atom':symbol,'aria-hidden':'true'}),
    svg('circle',{cx:x,cy:y,r}),svg('text',{x,y},symbol));
  for(const [symbol,x,y,r] of [['H',27,144,20],['O',107,144,24],['S',221,144,27],['O',335,144,24],['H',415,144,20],['O',221,44,24],['O',221,244,24]]){
    drawing.append(atom(symbol,x,y,r));
    if(symbol==='O'){
      const dots=x===221?[[-33,-4],[-33,4],[33,-4],[33,4]]:[[-4,-33],[4,-33],[-4,33],[4,33]];
      for(const [dx,dy] of dots)drawing.append(svg('circle',{cx:x+dx,cy:y+dy,r:2.5,class:'bond-pair','aria-hidden':'true'}));
    }
  }
  const options=node('div','bond-options');
  options.setAttribute('role','group');options.setAttribute('aria-label','Тип связи');
  for(const {id,label} of bonds){
    const option=button(label,()=>select(id));
    bondButtons.set(id,option);options.append(option);
  }
  const source=node('a','','Структура H₂SO₄ в PubChem');
  source.href='https://pubchem.ncbi.nlm.nih.gov/compound/1118';source.target='_blank';source.rel='noopener';
  const note=node('p','small muted','Это плоская схема Льюиса, а не пространственная форма молекулы. Точки у O — неподелённые электронные пары. Всего в схеме 32 валентных электрона.');
  append(dialog,append(node('div','dialog-body'),close,node('p','eyebrow','ХИМИЧЕСКИЕ СВЯЗИ'),title,
    append(node('div','bond-result-layout'),drawing,append(node('div','bond-explanation'),
      node('p','muted small','Нажми на линию на схеме или выбери тип связи ниже.'),options,readout)),
    note,append(node('p','small bond-source'),source)));
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  return {dialog,open(){select('double');dialog.showModal();close.focus()}};
}

export function createBondLab({onToggle,locate}){
  let active=false,viewer;
  const counts=new Map();
  const panel=node('section','bond-lab');
  panel.id='sulfuric-builder';panel.setAttribute('aria-labelledby','sulfuric-builder-title');panel.hidden=true;
  const heading=node('h2','','Собери серную кислоту H₂SO₄');heading.id='sulfuric-builder-title';heading.tabIndex=-1;
  const form=node('div','bond-counters'), status=node('p','bond-status small');status.setAttribute('role','status');
  const countNodes=new Map();
  const toggle=button('Химические связи',()=>setActive(!active),'tool-btn bond-toggle');
  toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');
  for(const {symbol,name,count,valence} of recipe){
    const find=button(symbol,()=>locate(symbol),'bond-locate');
    find.setAttribute('aria-label',`Найти в таблице: ${name}`);
    const value=node('span','bond-count');
    const remove=button('−',()=>{
      counts.set(symbol,(counts.get(symbol)??0)-1);refresh();
    },'tool-btn bond-remove');
    remove.setAttribute('aria-label',`Убрать атом: ${name}`);
    countNodes.set(symbol,{value,remove});
    form.append(append(node('div','bond-counter'),find,append(node('div','bond-count-info'),value,
      node('span','bond-valence small muted',`Валентных e⁻: ${valence}`)),remove));
    value.setAttribute('aria-label',`${name}, нужно атомов: ${count}`);
  }
  const build=button('Показать связи',()=>{
    if(!viewer){
      viewer=structureDialog();document.body.append(viewer.dialog);
      viewer.dialog.addEventListener('close',()=>build.focus({preventScroll:true}));
    }
    viewer.open();
  },'button primary');
  const clear=button('Очистить',()=>{counts.clear();refresh()});
  panel.append(append(node('div','bond-lab-header'),append(node('div'),node('p','atlas-label','ПРАКТИКУМ · СВЯЗИ'),heading),
    button('Выйти из сборки',()=>{setActive(false);toggle.focus()},'tool-btn')),
    node('p','bond-instruction small muted','Нажимай на ячейки H, S и O в таблице ниже. Одно нажатие добавляет один атом. Буква в счётчике помогает найти ячейку, а «−» убирает лишний атом.'),
    form,append(node('div','bond-actions'),build,clear,status));
  function refresh(message){
    for(const {symbol,count} of recipe){
      const {value,remove}=countNodes.get(symbol),amount=counts.get(symbol)??0;
      value.textContent=`${amount} / ${count}`;value.parentElement.parentElement.classList.toggle('is-ready',amount===count);
      remove.disabled=amount===0;
    }
    const total=[...counts.values()].reduce((a,b)=>a+b,0);
    build.disabled=total!==7;clear.disabled=total===0;
    status.textContent=message??(total===7?'Состав верный. Теперь можно посмотреть, как связаны атомы.':`Выбрано атомов: ${total} из 7.`);
  }
  function setActive(next){
    active=next;panel.hidden=!active;toggle.setAttribute('aria-expanded',String(active));
    onToggle(active);
    if(active)heading.focus();
  }
  function add(element){
    const target=elements.get(element.s);
    if(!target){refresh(`${element.name} не входит в формулу H₂SO₄.`);return}
    const current=counts.get(element.s)??0;
    if(current===target.count){refresh(`Атомов ${element.s} уже достаточно.`);return}
    counts.set(element.s,current+1);refresh();
  }
  refresh();
  return {panel,toggle,add,isIngredient:symbol=>elements.has(symbol),get active(){return active}};
}
