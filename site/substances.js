import {fullereneC60,permanganateCell,permanganateSource} from './substance-geometry.js';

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

const substances=[
  {id:'acid',name:'Серная кислота',formula:'H2SO4',symbols:['H','S','O'],aliases:['кислота серная'],cid:1118},
  {id:'permanganate',name:'Перманганат калия',formula:'KMnO4',symbols:['K','Mn','O'],aliases:['марганцовка','калий марганцовокислый'],cid:516875,
    kind:'Ионное соединение',ion:'K⁺',group:'MnO₄⁻',shape:'Тетраэдрический ион',
    detail:'Вокруг Mn расположены четыре атома O — по вершинам тетраэдра. K⁺ и MnO₄⁻ в соли — отдельные ионы.',
    note:'Показана форма перманганат-иона, а не кристаллическая решётка соли. Линии показывают соседство атомов внутри иона, а не порядок связи.'},
  {id:'methane',name:'Метан',formula:'CH4',symbols:['C','H'],aliases:[],cid:297,
    kind:'Молекула',shape:'Тетраэдрическая молекула',
    detail:'Четыре атома водорода образуют с углеродом четыре одинаковые одинарные связи. Водороды находятся у вершин тетраэдра, а углерод — в центре.',
    note:'Угол H–C–H около 109,5°. Поверни модель, чтобы увидеть, что атомы водорода не лежат в одной плоскости.'},
  {id:'co',name:'Угарный газ',formula:'CO',symbols:['C','O'],aliases:['монооксид углерода','оксид углерода ii','оксид углерода (ii)','окись углерода'],cid:281,
    kind:'Молекула',shape:'Линейная молекула',
    detail:'Молекула состоит из одного атома C и одного атома O. В схеме Льюиса тройная связь C≡O обозначена тремя линиями.',
    note:'Это угарный газ CO, а не углекислый газ CO₂. У двухатомной молекулы нет угла связи.'},
  {id:'fullerene',name:'Фуллерен',formula:'C60',symbols:['C'],aliases:['бакминстерфуллерен','фуллерен с60'],cid:123591,
    kind:'Аллотропная форма углерода',shape:'Углеродная клетка C₆₀',
    detail:'Шестьдесят атомов углерода образуют замкнутую клетку из 12 пятиугольников и 20 шестиугольников. Каждый атом C связан с тремя соседями.',
    note:'Показана геометрическая модель молекулы. Различия в длинах и порядках связей не обозначены.'},
  {id:'carbonate',name:'Карбонат кальция',formula:'CaCO3',symbols:['Ca','C','O'],aliases:['углекислый кальций'],cid:10112,
    kind:'Ионное соединение',ion:'Ca²⁺',group:'CO₃²⁻',shape:'Плоский карбонат-ион',
    detail:'Три атома O окружают C в одной плоскости. В карбонат-ионе все три связи C–O равнозначны, поэтому на рисунке они выглядят одинаково.',
    note:'Ca²⁺ и CO₃²⁻ — ионы. Показан отдельный карбонат-ион, а не кристаллическая решётка карбоната кальция.'}
];

const normalized=text=>text.normalize('NFKC').trim().toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ');
const formulaKey=text=>normalized(text).replaceAll(' ','');
export const prettyFormula=formula=>formula.replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[n]);
export const substancesFor=symbol=>substances.filter(item=>item.symbols.includes(symbol));
function matchesSubstances(query,catalog){
  const q=normalized(query);
  if(!q)return catalog;
  const exact=catalog.find(item=>formulaKey(item.formula)===formulaKey(query)||[item.name,...item.aliases].some(name=>normalized(name)===q));
  if(exact)return [exact];
  return catalog.filter(item=>[item.name,...item.aliases].some(name=>normalized(name).includes(q))||
    formulaKey(item.formula).startsWith(formulaKey(query)));
}
export function findSubstances(query,{exactElementSymbol=false}={}){
  const q=normalized(query);
  if(!q||exactElementSymbol)return [];
  const matches=matchesSubstances(query,substances);
  if(q.length<3&&!matches.some(item=>formulaKey(item.formula)===formulaKey(query)))return [];
  return matches;
}

export function relatedSubstanceSearch(symbol){
  const catalog=substancesFor(symbol);
  if(!catalog.length)return null;
  const section=node('section','atom-substances');
  const label=node('label','','Вещества с этим элементом');
  const input=node('input','related-search');input.id='atom-substance-input';input.type='text';
  input.autocomplete='off';input.placeholder='Название или формула';label.htmlFor=input.id;
  const list=node('div','related-results');list.id='atom-substance-results';list.hidden=true;
  list.setAttribute('role','listbox');list.setAttribute('aria-label','Вещества с этим элементом');
  const empty=node('p','muted small related-empty','Подходящих веществ пока нет.');empty.hidden=true;
  input.setAttribute('role','combobox');input.setAttribute('aria-controls',list.id);
  input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
  let matches=[],active=-1;
  function hide(){
    list.hidden=true;empty.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
  }
  function choose(item){
    input.value=prettyFormula(item.formula);hide();
    openSubstance(item,input,{restoreFocus:()=>{input.focus({preventScroll:true});hide()}});
  }
  function highlight(index){
    active=index;
    for(const [i,option] of [...list.children].entries())option.setAttribute('aria-selected',String(index===i));
    const option=list.children[index];
    if(option){input.setAttribute('aria-activedescendant',option.id);option.scrollIntoView({block:'nearest'})}
    else input.removeAttribute('aria-activedescendant');
  }
  function render(){
    matches=matchesSubstances(input.value,catalog);active=-1;
    list.replaceChildren(...matches.map((item,i)=>{
      const option=node('div','related-option',item.name+' · '+prettyFormula(item.formula));
      option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.id=`atom-substance-option-${i}`;
      option.addEventListener('pointerdown',event=>event.preventDefault());
      option.addEventListener('click',()=>choose(item));return option;
    }));
    list.hidden=!matches.length;empty.hidden=Boolean(matches.length);
    input.setAttribute('aria-expanded',String(Boolean(matches.length)));input.removeAttribute('aria-activedescendant');
  }
  input.addEventListener('input',render);input.addEventListener('focus',render);
  input.addEventListener('click',()=>{if(list.hidden)render()});
  input.addEventListener('blur',hide);
  input.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&(!list.hidden||!empty.hidden)){event.preventDefault();event.stopPropagation();hide()}
    else if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      if(list.hidden)render();
      if(matches.length){
        const direction=event.key==='ArrowDown'?1:-1;
        highlight(active<0?(direction>0?0:matches.length-1):(active+direction+matches.length)%matches.length);
      }
    }else if(event.key==='Enter'&&!list.hidden&&matches.length){
      event.preventDefault();choose(matches[active<0?0:active]);
    }
  });
  return append(section,label,input,list,empty);
}

const bonds=[
  {id:'double',label:'S=O',title:'S=O · двойная связь на схеме',
    detail:'В схеме Льюиса двойная черта обозначает две общие электронные пары. У серы две такие связи с атомами кислорода, к которым водород не присоединён.'},
  {id:'so',label:'S–O',title:'S–O · одинарная связь в группе –OH',
    detail:'Здесь сера и кислород разделяют одну электронную пару. Этот же атом кислорода соединён с водородом. В молекуле две такие группы –OH.'},
  {id:'oh',label:'O–H',title:'O–H · связь кислорода с водородом',
    detail:'Кислород и водород разделяют одну электронную пару, но кислород притягивает её сильнее. Связь полярная. Водород в H₂SO₄ связан с кислородом напрямую, а с серой — через кислород.'}
];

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
  select('double');
  return {dialog,close};
}


function atomShape(symbol,x,y,r,showLabel=true){
  return append(svg('g',{class:'bond-atom','data-atom':symbol,'aria-hidden':'true'}),
    svg('circle',{cx:x,cy:y,r}),...(showLabel?[svg('text',{x,y},symbol==='K'?'K⁺':symbol)]:[]));
}

function simpleDiagram(item){
  const picture=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing',role:'img','aria-label':item.shape});
  if(item.id==='co'){
    for(const dy of [-7,0,7])picture.append(svg('line',{x1:145,y1:144+dy,x2:297,y2:144+dy,class:'bond-line'}));
    picture.append(atomShape('C',126,144,36),atomShape('O',316,144,36));
  }else{
    const points=Array.from({length:3},(_,i)=>{
      const theta=-Math.PI/2+i*2*Math.PI/3;
      return [221+101*Math.cos(theta),144+101*Math.sin(theta)];
    });
    for(const [x,y] of points)picture.append(svg('line',{x1:221,y1:144,x2:x,y2:y,class:'bond-line'}));
    picture.append(atomShape('C',221,144,31),...points.map(([x,y])=>atomShape('O',x,y,25)));
  }
  return picture;
}

function tetrahedron(item){
  const methane=item.id==='methane',center=methane?'C':'Mn',outer=methane?'H':'O';
  const atoms=[{symbol:center,pos:[0,0,0],r:28},
    ...[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(pos=>({symbol:outer,pos,r:methane?21:24}))];
  return {atoms,edges:[[0,1],[0,2],[0,3],[0,4]]};
}

function rotatingDiagram(){
  const picture=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing substance-rotating',role:'img',
    'aria-describedby':'substance-rotate-help',tabindex:'0'});
  const help=node('p','muted small substance-help','Вращай модель мышью, пальцем или клавишами со стрелками.');
  help.id='substance-rotate-help';
  let yaw=.43,pitch=.31,drag=null,graph,scale;
  function project([x,y,z]){
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    const u=x*a+z*b,w=-x*b+z*a,v=y*c-w*d;
    return [221+scale*u,144-scale*v,y*d+w*c];
  }
  function render(){
    const coords=graph.atoms.map(atom=>project(atom.pos));
    const primitives=graph.atoms.map(({symbol,r,showLabel},index)=>{
      const [x,y,z]=coords[index];
      return [z,atomShape(symbol,x,y,r,showLabel)];
    });
    function rod(a,b,cls,opacity=1){
      return [(.5*a[2]+.5*b[2]),svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:cls,opacity})];
    }
    for(const [i,j] of graph.edges){
      const a=coords[i],b=coords[j];
      primitives.push(rod(a,b,'bond-line',a[2]+b[2]<0 ? .63 : 1));
    }
    for(const [a,b] of graph.outline??[])primitives.push(rod(project(a),project(b),'substance-cell-edge'));
    primitives.sort((a,b)=>a[0]-b[0]);picture.replaceChildren(...primitives.map(([,element])=>element));
  }
  picture.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    event.preventDefault();picture.focus({preventScroll:true});
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    picture.setPointerCapture(event.pointerId);
  });
  picture.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    yaw+=(event.clientX-drag.x)*.012;pitch+=(event.clientY-drag.y)*.012;
    drag.x=event.clientX;drag.y=event.clientY;render();
  });
  picture.addEventListener('lostpointercapture',()=>{drag=null});
  picture.addEventListener('dragstart',event=>event.preventDefault());
  picture.addEventListener('keydown',event=>{
    const delta={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[event.key];
    if(delta){event.preventDefault();yaw+=delta[0];pitch+=delta[1];render()}
  });
  return {element:append(node('div'),picture,help),set(label,data,fit){
    graph=data;
    scale=fit/Math.max(...data.atoms.map(atom=>Math.hypot(...atom.pos)),...(data.outline??[]).flat().map(p=>Math.hypot(...p)));
    picture.setAttribute('aria-label',label);
    picture.dataset.view=data.outline?'crystal':data.atoms.length===60?'cage':'tetrahedron';
    render();
  }};
}

function standardDialog(item){
  const dialog=node('dialog','bond-dialog compound-dialog');
  dialog.setAttribute('aria-labelledby','bond-dialog-title');
  const formula=prettyFormula(item.formula),title=node('h2','',item.name+' '+formula);title.id='bond-dialog-title';
  const close=button('×',()=>dialog.close(),'icon close');close.setAttribute('aria-label','Закрыть вещество');
  const source=node('a','','Карточка вещества в PubChem');
  source.href='https://pubchem.ncbi.nlm.nih.gov/compound/'+item.cid;source.target='_blank';source.rel='noopener';
  const hasRotation=['methane','permanganate','fullerene'].includes(item.id);
  const viewer=hasRotation?rotatingDiagram():null;
  const detailTitle=node('h3','',item.shape), description=node('p','muted small',item.detail);
  const detail=append(node('div','bond-explanation'),detailTitle);
  const note=node('p','muted small',item.note);
  const footer=append(node('p','small bond-source'),source);
  if(item.id==='permanganate'){
    const variants=node('div','bond-options');
    variants.setAttribute('role','group');variants.setAttribute('aria-label','Модель перманганата калия');
    const crystal=permanganateCell(),ion=tetrahedron(item);
    const crystalBtn=button('Кристалл',()=>choose(true));
    const ionBtn=button('Ион MnO₄⁻',()=>choose(false));
    function choose(crystalMode){
      crystalBtn.setAttribute('aria-pressed',String(crystalMode));ionBtn.setAttribute('aria-pressed',String(!crystalMode));
      viewer.set(crystalMode?'Элементарная ячейка кристалла KMnO₄':item.shape,crystalMode?crystal:ion,crystalMode?122:108);
      detailTitle.textContent=crystalMode?'Фрагмент кристалла':item.shape;
      description.textContent=crystalMode?'Золотые шары — четыре иона K⁺. Каждый фиолетовый Mn с четырьмя розовыми O образует отдельный ион MnO₄⁻. Пунктир показывает границы повторяющейся ячейки.':item.detail;
      note.textContent=crystalMode?'Положения атомов взяты из рентгеновских данных при 120 K. Некоторые атомы O показаны за границей ячейки, чтобы сохранить целыми тетраэдры.':item.note;
    }
    variants.append(crystalBtn,ionBtn);detail.append(variants);
    const diffraction=node('a','','Данные кристалла');
    diffraction.href=permanganateSource;diffraction.target='_blank';diffraction.rel='noopener';
    footer.append(document.createTextNode(' · '),diffraction);
    choose(true);
  }else if(viewer){
    viewer.set(item.shape,item.id==='fullerene'?fullereneC60():tetrahedron(item),108);
  }
  if(item.ion)detail.append(append(node('div','substance-ions'),node('span','',item.ion),node('span','',item.group)));
  detail.append(description);
  append(dialog,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,
    append(node('div','bond-result-layout'),viewer?.element??simpleDiagram(item),detail),note,footer));
  return {dialog,close};
}

export function openSubstance(item,opener=document.activeElement,{restoreFocus}={}){
  const {dialog,close}=item.id==='acid'?structureDialog():standardDialog(item);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected){if(restoreFocus)restoreFocus();else opener.focus({preventScroll:true})}},{once:true});
  document.body.append(dialog);dialog.showModal();close.focus();
}
