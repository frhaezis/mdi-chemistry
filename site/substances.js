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
    kind:'Ионное соединение',ion:'K⁺',group:'MnO₄⁻'},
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


function atomShape(symbol,x,y,r,showLabel=true,label=symbol==='K'?'K⁺':symbol){
  return append(svg('g',{class:'bond-atom','data-atom':symbol,'aria-hidden':'true'}),
    svg('circle',{cx:x,cy:y,r}),...(showLabel?[svg('text',{x,y},label)]:[]));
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

function methaneTetrahedron(){
  const atoms=[{symbol:'C',pos:[0,0,0],r:28},
    ...[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(pos=>({symbol:'H',pos,r:21}))];
  return {atoms,edges:[[0,1],[0,2],[0,3],[0,4]]};
}

function rotatingDiagram(){
  const picture=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing substance-rotating',role:'img',
    'aria-describedby':'substance-rotate-help',tabindex:'0'});
  const help=node('p','muted small substance-help','Вращай модель мышью, пальцем или клавишами со стрелками.');
  help.id='substance-rotate-help';
  let yaw=.43,pitch=.31,drag=null,graph,baseScale,zoom=1;
  function project([x,y,z]){
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    const u=x*a+z*b,w=-x*b+z*a,v=y*c-w*d;
    return [221+baseScale*zoom*u,144-baseScale*zoom*v,y*d+w*c];
  }
  function render(){
    const coords=graph.atoms.map(atom=>project(atom.pos));
    const primitives=graph.atoms.map(({symbol,r,showLabel,label},index)=>{
      const [x,y,z]=coords[index];
      return [z,atomShape(symbol,x,y,r*Math.sqrt(zoom),showLabel,label)];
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
    if(graph.outline){
      const pixelsPerÅ=baseScale*zoom;
      const angstroms=[5,2,1,.5].find(length=>length*pixelsPerÅ<=92)??.5;
      const bar=svg('g',{class:'crystal-ruler','data-angstrom':angstroms,'aria-hidden':'true'});
      const x=24,y=265,width=pixelsPerÅ*angstroms;
      bar.append(svg('rect',{x:x-10,y:y-27,width:Math.max(width,34)+20,height:37,rx:5}),
        svg('path',{d:`M ${x} ${y-4} v 8 M ${x} ${y} h ${width} m 0 -4 v 8`}),
        svg('text',{x,y:y-10},angstroms.toLocaleString('ru-RU')+' Å'));
      picture.append(bar);
    }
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
    baseScale=fit/Math.max(...data.atoms.map(atom=>Math.hypot(...atom.pos)),...(data.outline??[]).flat().map(p=>Math.hypot(...p)));
    picture.setAttribute('aria-label',label);
    picture.dataset.view=data.outline?'crystal':data.atoms.length===60?'cage':'tetrahedron';
    render();
  },setZoom(value){zoom=value;render()},reset(){yaw=.43;pitch=.31;zoom=1;render()}};
}

function permanganateFormula(onSelect){
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing ionic-formula',
    role:'group','aria-label':'Формула Льюиса перманганата калия. Катион K⁺ отдельно от аниона MnO₄⁻ в скобках.'});
  function target(label,action){
    const group=svg('g',{class:'formula-target',role:'button',tabindex:'0','aria-label':label});
    group.addEventListener('click',action);
    group.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();action()}
    });
    return group;
  }
  const potassium=target('Катион K⁺',()=>onSelect('ionic'));
  potassium.append(svg('rect',{x:37,y:100,width:87,height:87,rx:14,class:'potassium-box'}),
    svg('text',{x:81,y:144,class:'formula-symbol formula-potassium'},'K⁺'));
  const anion=target('Анион MnO₄⁻',()=>onSelect('covalent'));
  anion.append(svg('rect',{x:153,y:24,width:247,height:237,rx:12,class:'formula-anion-box'}),
    svg('path',{d:'M 179 40 H 164 V 246 H 179 M 371 40 H 386 V 246 H 371',class:'formula-brackets'}),
    svg('text',{x:397,y:45,class:'formula-charge'},'−'),
    svg('text',{x:274,y:144,class:'formula-symbol formula-manganese'},'Mn'));
  for(const [x,y,lines] of [[274,67,2],[274,221,2],[201,144,2],[346,144,1]]){
    const vertical=x===274;
    for(const offset of lines===2?[-4,4]:[0]){
      const dx=vertical?offset:0,dy=vertical?0:offset;
      anion.append(svg('line',{
        x1:274+dx+(vertical?0:Math.sign(x-274)*27),y1:144+dy+(vertical?Math.sign(y-144)*19:0),
        x2:x+dx-(vertical?0:Math.sign(x-274)*16),y2:y+dy-(vertical?Math.sign(y-144)*17:0),class:'bond-line'
      }));
    }
    anion.append(svg('text',{x,y,class:'formula-symbol formula-oxygen'},'O'));
    if(lines===1)anion.append(svg('text',{x:x+14,y:y-13,class:'formula-charge'},'−'));
    const pairs=vertical?[[-18,-4],[-18,4],[18,-4],[18,4]]:[[-4,-18],[4,-18],[-4,18],[4,18],...(lines===1?[[22,4],[22,11]]:[])];
    for(const [dx,dy] of pairs)anion.append(svg('circle',{cx:x+dx,cy:y+dy,r:1.75,class:'bond-pair'}));
  }
  drawing.append(potassium,anion);
  return {drawing,select(type){
    potassium.setAttribute('aria-pressed',String(type==='ionic'));
    anion.setAttribute('aria-pressed',String(type==='covalent'));
  }};
}

function permanganateViews(detailTitle,detail,description,note){
  const viewer=rotatingDiagram(),crystal=permanganateCell();
  const positions={outline:crystal.outline,edges:[],
    atoms:crystal.atoms.filter(atom=>atom.symbol!=='O').map(atom=>atom.symbol==='Mn'?{...atom,label:'MnO₄⁻',r:21}:atom)};
  const options=node('div','bond-options crystal-views');
  options.setAttribute('role','group');options.setAttribute('aria-label','Модель перманганата калия');
  const crystalButton=button('Кристалл',()=>choose(true));
  const formulaButton=button('Структурная формула',()=>choose(false));
  options.append(crystalButton,formulaButton);

  let showingPositions=false,zoomIndex=1;
  const levels=[.75,1,1.25,1.5,2,2.5];
  const value=node('span','crystal-zoom-value');value.setAttribute('role','status');
  const smaller=button('−',()=>changeZoom(-1)),larger=button('+',()=>changeZoom(1));
  smaller.setAttribute('aria-label','Уменьшить кристалл');larger.setAttribute('aria-label','Увеличить кристалл');
  const reset=button('Сброс',()=>{zoomIndex=1;viewer.reset();updateZoom()});
  const positionsButton=button('Позиции ионов',()=>{showingPositions=!showingPositions;drawCrystal()});
  const toolbar=append(node('div','bond-options crystal-zoom'),smaller,value,larger,reset,positionsButton);
  toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Масштаб и вид кристалла');
  function updateZoom(){
    value.textContent=`${levels[zoomIndex]*100}%`;
    smaller.disabled=zoomIndex===0;larger.disabled=zoomIndex===levels.length-1;
  }
  function changeZoom(delta){zoomIndex+=delta;viewer.setZoom(levels[zoomIndex]);updateZoom()}
  function drawCrystal(){
    positionsButton.setAttribute('aria-pressed',String(showingPositions));
    viewer.set(showingPositions?'Позиции ионов в ячейке KMnO₄':'Элементарная ячейка кристалла KMnO₄',
      showingPositions?positions:crystal,137);
    description.textContent=showingPositions?
      'Видны позиции четырёх K⁺ и центры четырёх MnO₄⁻. Фиолетовые метки стоят там же, где атомы Mn в подробной модели. Углы пунктирного контура не обозначают ионы.':
      'Золотые шары — K⁺. Каждый Mn с четырьмя O образует ион MnO₄⁻. Чтобы различить центры ионов, включи «Позиции ионов». Пунктир показывает границы повторяющейся ячейки.';
  }
  const formula=permanganateFormula(selectBond);
  const formulaActions=node('div','bond-options');
  formulaActions.setAttribute('role','group');formulaActions.setAttribute('aria-label','Связи на структурной формуле');
  const ionic=button('Между ионами',()=>selectBond('ionic')),covalent=button('Внутри аниона',()=>selectBond('covalent'));
  formulaActions.append(ionic,covalent);
  function selectBond(type){
    const between=type==='ionic';
    ionic.setAttribute('aria-pressed',String(between));covalent.setAttribute('aria-pressed',String(!between));
    formula.select(type);
    description.textContent=between?
      'K⁺ и [MnO₄]⁻ записывают рядом, без черты между ними. Ионная связь — это электростатическое притяжение противоположных зарядов в кристалле, а не связь калия с одним выбранным атомом O.':
      'Черты внутри скобок показывают ковалентные связи Mn–O. Здесь одна из резонансных форм Льюиса. В реальном анионе нельзя закрепить одинарную связь за одним атомом O.';
  }
  const crystalPanel=append(node('div'),toolbar,viewer.element);
  const formulaPanel=append(node('div'),formula.drawing);
  function choose(crystalMode){
    crystalButton.setAttribute('aria-pressed',String(crystalMode));formulaButton.setAttribute('aria-pressed',String(!crystalMode));
    crystalPanel.hidden=!crystalMode;formulaPanel.hidden=crystalMode;formulaActions.hidden=crystalMode;
    detailTitle.textContent=crystalMode?'Фрагмент кристалла':'Структурная формула соли';
    note.textContent=crystalMode?
      'Положения атомов взяты из рентгеновских данных при 120 K. Некоторые атомы O показаны за границей ячейки, чтобы сохранить целыми тетраэдры. Размеры шаров условны.':
      'Показана одна из резонансных форм Льюиса, а не пространственная геометрия. Общий заряд аниона −1 указан за скобкой.';
    if(crystalMode)drawCrystal();else selectBond('ionic');
  }
  detail.append(formulaActions);
  choose(true);updateZoom();
  return append(node('div','permanganate-views'),options,crystalPanel,formulaPanel);
}

function standardDialog(item){
  const dialog=node('dialog','bond-dialog compound-dialog');
  dialog.setAttribute('aria-labelledby','bond-dialog-title');
  const formula=prettyFormula(item.formula),title=node('h2','',item.name+' '+formula);title.id='bond-dialog-title';
  const close=button('×',()=>dialog.close(),'icon close');close.setAttribute('aria-label','Закрыть вещество');
  const source=node('a','','Карточка вещества в PubChem');
  source.href='https://pubchem.ncbi.nlm.nih.gov/compound/'+item.cid;source.target='_blank';source.rel='noopener';
  const detailTitle=node('h3','',item.shape), description=node('p','muted small',item.detail);
  const detail=append(node('div','bond-explanation'),detailTitle);
  const note=node('p','muted small',item.note);
  const footer=append(node('p','small bond-source'),source);
  let model;
  if(item.id==='permanganate'){
    model=permanganateViews(detailTitle,detail,description,note);
    const diffraction=node('a','','Данные кристалла');
    diffraction.href=permanganateSource;diffraction.target='_blank';diffraction.rel='noopener';
    footer.append(document.createTextNode(' · '),diffraction);
  }else if(['methane','fullerene'].includes(item.id)){
    const viewer=rotatingDiagram();
    viewer.set(item.shape,item.id==='fullerene'?fullereneC60():methaneTetrahedron(),108);
    model=viewer.element;
  }else model=simpleDiagram(item);
  if(item.ion)detail.append(append(node('div','substance-ions'),node('span','',item.ion),node('span','',item.group)));
  detail.append(description);
  append(dialog,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,
    append(node('div','bond-result-layout'),model,detail),note,footer));
  return {dialog,close};
}

export function openSubstance(item,opener=document.activeElement,{restoreFocus}={}){
  const {dialog,close}=item.id==='acid'?structureDialog():standardDialog(item);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected){if(restoreFocus)restoreFocus();else opener.focus({preventScroll:true})}},{once:true});
  document.body.append(dialog);dialog.showModal();close.focus();
}
