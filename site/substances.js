import {acidPairs,methaneHybridKey,methanePairs,resonanceViews} from './substance-electrons.js';
import {fullereneC60,permanganateCell,permanganateSource,calciteCell,calciteSource} from './substance-geometry.js';

import {node,append,button,svg} from './substance-ui.js';
import {carbonMonoxideViews} from './carbon-monoxide.js';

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

function acidCard(onClose){
  const card=node('article','substance-card');
  const title=node('h2','','Серная кислота H₂SO₄');
  const close=button('×',onClose,'icon close');close.setAttribute('aria-label','Закрыть схему связей');
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing',role:'group','aria-label':'Схема Льюиса. Сера в центре, четыре атома кислорода вокруг. Два водорода соединены с кислородом.'});
  const readout=node('div','bond-readout');readout.setAttribute('aria-live','polite');
  const bondButtons=new Map(), edges=[];
  function select(kind){
    for(const [id,control] of bondButtons)control.setAttribute('aria-pressed',String(kind===id));
    for(const edge of edges)edge.setAttribute('aria-pressed',String(edge.dataset.kind===kind));
    drawing.classList.toggle('show-lone-pairs',kind==='pairs');
    const {title,detail}=kind==='pairs'?{title:'Неподелённые пары на кислороде',
      detail:'У каждого из четырёх O показаны две неподелённые пары. Всего это восемь пар (16 электронов). Остальные 16 валентных электронов входят в связи.'}:bonds.find(bond=>bond.id===kind);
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
  options.setAttribute('role','group');options.setAttribute('aria-label','Разбор схемы Льюиса');
  for(const {id,label} of bonds){
    const option=button(label,()=>select(id));
    bondButtons.set(id,option);options.append(option);
  }
  const pairButton=button('Неподелённые пары',()=>select('pairs'));
  bondButtons.set('pairs',pairButton);options.append(pairButton);
  const source=node('a','','Структура H₂SO₄ в PubChem');
  source.href='https://pubchem.ncbi.nlm.nih.gov/compound/1118';source.target='_blank';source.rel='noopener';
  const note=node('p','small muted','Это плоская схема Льюиса, а не пространственная форма молекулы. Точки у O — неподелённые электронные пары. Всего в схеме 32 валентных электрона.');
  const viewer=rotatingDiagram({initialYaw:.3,initialPitch:.4});
  const oxygen=methaneTetrahedron().atoms.slice(1).map(a=>a.pos);
  const atoms=[{symbol:'S',pos:[0,0,0],r:23},...oxygen.map(pos=>({symbol:'O',pos,r:18})),
    ...[[-1.95,-.8,1.3],[1.95,-.8,-1.3]].map(pos=>({symbol:'H',pos,r:14}))];
  viewer.set('Модель серной кислоты. Четыре O вокруг S, два H связаны с O.',{atoms,edges:[[0,1],[0,2],[0,3],[0,4],[2,5],[4,6]]},103);
  const spatial=append(node('div'),zoomControls(viewer,'модель'),viewer.element);
  const formulaPanel=append(node('div'),drawing);
  const pairs=acidPairs();
  const formulaInfo=append(node('div'),node('p','muted small','Нажми на линию или выбери, что показать на схеме.'),options,readout);
  const caption=append(node('div'),node('h3'),node('p','muted small'));
  const modes=[['structure','Строение',spatial],['pairs','Электронные пары',pairs],['formula','Формула Льюиса',formulaPanel]]
    .map(([id,label,panel])=>[id,button(label,()=>choose(id)),panel]);
  function choose(mode){
    for(const [id,b,panel] of modes){b.setAttribute('aria-pressed',String(id===mode));panel.hidden=id!==mode}
    formulaInfo.hidden=mode!=='formula';caption.hidden=!formulaInfo.hidden;note.hidden=mode!=='formula';
    caption.firstChild.textContent=mode==='pairs'?'32 валентных электрона':'Четыре O вокруг S';
    caption.lastChild.textContent=mode==='pairs'?
      'В записи Льюиса восемь пар находятся между атомами (голубые), ещё восемь — на атомах O (розовые). У O в группах –OH две связи с разными атомами. Между S и каждым из двух остальных O показано по две общие пары.':
      'Четыре атома O расположены вокруг S примерно по вершинам тетраэдра. Оба H связаны с O. Модель передаёт расположение атомов, а не точные углы, размеры или порядок связей.';
  }
  choose('formula');
  append(card,append(node('div','dialog-body'),close,node('p','eyebrow','Молекула'),title,
    append(node('div','bond-result-layout'),append(node('div','substance-views'),
      append(node('div','bond-options'),...modes.map(([,b])=>b)),...modes.map(([, ,p])=>p)),
    append(node('div','bond-explanation'),formulaInfo,caption)),
    note,append(node('p','small bond-source'),source)));
  select('double');
  return {card,title,close};
}


function atomShape(symbol,x,y,r,showLabel=true,label=symbol==='K'?'K⁺':symbol==='Ca'?'Ca²⁺':symbol){
  return append(svg('g',{class:'bond-atom','data-atom':symbol,'data-particle':label===symbol?'atom':'ion','aria-hidden':'true'}),
    svg('circle',{cx:x,cy:y,r}),...(showLabel?[svg('text',{x,y},label)]:[]));
}

function methaneFormula(){
  const picture=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing',role:'img',
    'aria-label':'Плоская структурная формула метана. Четыре одинарные связи C–H.'});
  const ends=[[322,144],[120,144],[221,55],[221,233]];
  for(const [x,y] of ends)picture.append(svg('line',{x1:221,y1:144,x2:x,y2:y,class:'bond-line'}));
  picture.append(atomShape('C',221,144,28),...ends.map(([x,y])=>atomShape('H',x,y,22)));
  return picture;
}

function methaneTetrahedron(){
  const atoms=[{symbol:'C',pos:[0,0,0],r:28},
    ...[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(pos=>({symbol:'H',pos,r:21}))];
  return {atoms,edges:[[0,1],[0,2],[0,3],[0,4]],tetraEdges:[[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]]};
}

let rotatingDiagramCount=0;
function rotatingDiagram({initialYaw=.43,initialPitch=.31}={}){
  const helpId='substance-rotate-help-'+ ++rotatingDiagramCount;
  const picture=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing substance-rotating',role:'img',
    'aria-describedby':helpId,tabindex:'0'});
  const help=node('p','muted small substance-help','Вращай модель мышью, пальцем или клавишами со стрелками.');
  help.id=helpId;
  let yaw=initialYaw,pitch=initialPitch,drag=null,graph,baseScale,zoom=1,faceSides=0,topology=null,tetra=false,edgeKinds=false;
  const measurements={distance:false,angle:false};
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
    const closest=topology==='sigma'?coords.reduce((best,point,i)=>point[2]>coords[best][2]?i:best,0):-1;
    for(const [index,[i,j]] of graph.edges.entries()){
      const a=coords[i],b=coords[j];
      const emphasized=i===closest||j===closest;
      const kind=edgeKinds?graph.edgeKinds?.[index]:null;
      const cls='bond-line'+(emphasized?' is-emphasized':'')+(kind?' cage-'+kind:'');
      if(graph.hybrid){
        const vx=b[0]-a[0],vy=b[1]-a[1],L=Math.max(1,Math.hypot(vx,vy));
        const u=vx/L,v=vy/L,w=23*Math.sqrt(zoom)*Math.min(1,L/28);
        const point=(t,o)=>[a[0]+vx*t-v*o,a[1]+vy*t+u*o].join(' ');
        primitives.push([(a[2]+b[2])*.5,svg('path',{class:'hybrid-lobe',d:`M ${point(0,0)} Q ${point(.44,w)} ${point(.67,w*.72)} Q ${point(.91,w*.5)} ${point(.94,0)} Q ${point(.91,-w*.5)} ${point(.67,-w*.72)} Q ${point(.44,-w)} ${point(0,0)} Z`})]);
      }else primitives.push(rod(a,b,cls,emphasized||a[2]+b[2]>=0?1:.47));
    }
    if(closest>=0)primitives[closest][1].classList.add('is-cage-focus');
    if(faceSides&&graph.faces){
      const depth=face=>face.reduce((sum,id)=>sum+coords[id][2],0)/face.length;
      const front=graph.faces.filter(p=>p.length===faceSides).reduce((a,b)=>depth(a)>depth(b)?a:b);
      const points=front.map(i=>coords[i].slice(0,2).join(',')).join(' ');
      primitives.push([depth(front),svg('polygon',{points,'data-sides':faceSides,class:'cage-face'})]);
    }
    if(tetra)for(const [i,j] of graph.tetraEdges??[]){
      const a=coords[i],b=coords[j];
      primitives.push(rod(a,b,'tetra-guide'));
    }
    for(const [a,b] of graph.outline??[])primitives.push(rod(project(a),project(b),'substance-cell-edge'));
    primitives.sort((a,b)=>a[0]-b[0]);picture.replaceChildren(...primitives.map(([,element])=>element));
    if(graph.measurements&&(measurements.distance||measurements.angle)){
      const marks=svg('g',{class:'methane-measures','aria-hidden':'true'});
      const hydrogens=[1,2,3,4];
      const area=(i,j)=>Math.abs((coords[i][0]-221)*(coords[j][1]-144)-(coords[j][0]-221)*(coords[i][1]-144));
      if(measurements.angle){
        // Use another equivalent H–C–H pair if the preferred plane is edge-on.
        const [i,j]=area(1,3)>300?[1,3]:hydrogens.flatMap((id,k)=>hydrogens.slice(k+1).map(other=>[id,other]))
          .reduce((best,pair)=>area(...pair)>area(...best)?pair:best);
        const a=graph.atoms[i].pos,b=graph.atoms[j].pos;
        const arc=Array.from({length:21},(_,k)=>{
          const mixed=a.map((v,n)=>(v*(20-k)+b[n]*k)/20);
          const point=mixed.map(v=>.64*v/Math.hypot(...mixed));
          return project(point).slice(0,2).join(' ');
        });
        marks.append(svg('polyline',{points:arc.join(' '),class:'methane-angle'}));
      }
      if(measurements.distance){
        const length=i=>Math.hypot(coords[i][0]-221,coords[i][1]-144);
        const index=length(1)>45?1:hydrogens.reduce((best,i)=>length(i)>length(best)?i:best);
        const [x,y]=coords[index],dx=x-221,dy=y-144,L=length(index);
        const u=dx/L,v=dy/L,offset=28*Math.sqrt(zoom),ox=-v*offset,oy=u*offset;
        const axis=(t,d)=>[221+dx*t-v*d,144+dy*t+u*d].join(' ');
        marks.append(svg('path',{class:'methane-distance',d:`M ${axis(0,13)} L ${axis(0,offset+5)} M ${axis(1,13)} L ${axis(1,offset+5)} M ${221+ox} ${144+oy} L ${x+ox} ${y+oy}`}));
      }
      picture.append(marks);
    }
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
    picture.classList.toggle('is-hybrid',Boolean(data.hybrid));
    picture.dataset.view=data.outline?'crystal':data.atoms.length===60?'cage':'tetrahedron';
    render();
  },setZoom(value){zoom=value;render()},
    highlightFace(value){faceSides=value;topology=null;render()},
    showTetra(value){tetra=value;render()},
    showMeasurement(kind,value){measurements[kind]=value;render()},
    showEdgeKinds(value){edgeKinds=value;render()},
    highlightTopology(value){topology=value;faceSides=0;render()},
    reset(){yaw=initialYaw;pitch=initialPitch;zoom=1;render()}};

}

function ionicFormula(item,onSelect){
  const carbonate=item.id==='carbonate';
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing ionic-formula',
    role:'group','aria-label':`Формула Льюиса. Катион ${item.ion} отдельно от аниона ${item.group} в скобках.`});
  function target(label,action){
    const group=svg('g',{class:'formula-target',role:'button',tabindex:'0','aria-label':label});
    group.addEventListener('click',action);
    group.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();action()}
    });
    return group;
  }
  const potassium=target('Катион '+item.ion,()=>onSelect('ionic'));
  potassium.append(svg('rect',{x:37,y:100,width:87,height:87,rx:14,class:'potassium-box'}),
    svg('text',{x:81,y:144,class:'formula-symbol formula-potassium'},item.ion));
  const anion=target('Анион '+item.group,()=>onSelect('covalent'));
  anion.append(svg('rect',{x:153,y:24,width:247,height:237,rx:12,class:'formula-anion-box'}),
    svg('path',{d:'M 179 40 H 164 V 246 H 179 M 371 40 H 386 V 246 H 371',class:'formula-brackets'}),
    svg('text',{x:397,y:45,class:'formula-charge'},carbonate?'2−':'−'),
    svg('text',{x:274,y:144,class:'formula-symbol formula-manganese'},carbonate?'C':'Mn'));
  const arms=carbonate?[[274,64,2],[205,184,1],[343,184,1]]:[[274,67,2],[274,221,2],[201,144,2],[346,144,1]];
  for(const [x,y,lines] of arms){
    const length=Math.hypot(x-274,y-144),ux=(x-274)/length,uy=(y-144)/length;
    for(const offset of lines===2?[-4,4]:[0]){
      const dx=-uy*offset,dy=ux*offset;
      anion.append(svg('line',{
        x1:274+dx+ux*(carbonate?19:27),y1:144+dy+uy*19,
        x2:x+dx-ux*17,y2:y+dy-uy*17,class:'bond-line'
      }));
    }
    anion.append(svg('text',{x,y,class:'formula-symbol formula-oxygen'},'O'));
    if(lines===1)anion.append(svg('text',{x:x+14,y:y-13,class:'formula-charge'},'−'));
    const pairs=[[-18,-4],[-18,4],[18,-4],[18,4],...(lines===1?[[4,20],[-4,20]]:[])];
    for(const [tangent,radial] of pairs)anion.append(svg('circle',{
      cx:x-uy*tangent+ux*radial,cy:y+ux*tangent+uy*radial,r:1.75,class:'bond-pair'
    }));
  }
  drawing.append(potassium,anion);
  return {drawing,select(type){
    potassium.setAttribute('aria-pressed',String(type==='ionic'));
    anion.setAttribute('aria-pressed',String(type==='covalent'));
  }};
}

function zoomControls(viewer,kind,extras=[]){
  let index=1;
  const levels=[.75,1,1.25,1.5,2,2.5];
  const value=node('span','crystal-zoom-value');value.setAttribute('role','status');
  const smaller=button('−',()=>change(-1)),larger=button('+',()=>change(1));
  smaller.setAttribute('aria-label','Уменьшить '+kind);
  larger.setAttribute('aria-label','Увеличить '+kind);
  const reset=button('Сброс',()=>{index=1;viewer.reset();update()});
  const toolbar=append(node('div','bond-options crystal-zoom'),smaller,value,larger,reset,...extras);
  toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label',kind==='кристалл'?'Масштаб и вид кристалла':'Масштаб модели');
  function update(){
    value.textContent=`${levels[index]*100}%`;
    smaller.disabled=index===0;larger.disabled=index===levels.length-1;
  }
  function change(delta){index+=delta;viewer.setZoom(levels[index]);update()}
  update();
  return toolbar;
}

function saltViews(item,detailTitle,detail,description,note){
  const carbonate=item.id==='carbonate';
  const viewer=rotatingDiagram(carbonate?{initialYaw:1.08,initialPitch:.5}:undefined);
  const crystal=carbonate?calciteCell():permanganateCell();
  const positions={outline:crystal.outline,edges:[],
    atoms:crystal.atoms.filter(atom=>atom.symbol!=='O').map(atom=>['Mn','C'].includes(atom.symbol)?{...atom,label:item.group,r:21}:atom)};
  const options=node('div','bond-options crystal-views');
  options.setAttribute('role','group');options.setAttribute('aria-label',carbonate?'Модель карбоната кальция':'Модель перманганата калия');
  const viewButtons=[
    ['crystal',button(carbonate?'Кристалл кальцита':'Кристалл',()=>choose('crystal'))],
    ['formula',button('Структурная формула',()=>choose('formula'))],
    ['resonance',button('Резонанс аниона',()=>choose('resonance'))]
  ];
  options.append(...viewButtons.map(([,b])=>b));

  let showingPositions=false;
  const positionsButton=button('Позиции ионов',()=>{showingPositions=!showingPositions;drawCrystal()});
  const toolbar=zoomControls(viewer,'кристалл',[positionsButton]);
  function drawCrystal(){
    positionsButton.setAttribute('aria-pressed',String(showingPositions));
    const salt=prettyFormula(item.formula);
    viewer.set(showingPositions?'Позиции ионов в ячейке '+salt:'Элементарная ячейка кристалла '+salt,
      showingPositions?positions:crystal,137);
    const positionsText=carbonate?
      'Видны позиции шести Ca²⁺ и центры шести CO₃²⁻. Фиолетовые метки стоят там же, где атомы C в подробной модели.':
      'Видны позиции четырёх K⁺ и центры четырёх MnO₄⁻. Фиолетовые метки стоят там же, где атомы Mn в подробной модели.';
    const atomsText=carbonate?
      'Золотые шары — Ca²⁺, а каждый C с тремя O образует плоский ион CO₃²⁻. Пунктир показывает границы повторяющейся ячейки кальцита.':
      'Золотые шары — K⁺. Каждый Mn с четырьмя O образует ион MnO₄⁻. Чтобы различить центры ионов, включи «Позиции ионов». Пунктир показывает границы повторяющейся ячейки.';
    description.textContent=showingPositions?positionsText+' Углы пунктирного контура не обозначают ионы.':atomsText;
  }
  const formula=ionicFormula(item,selectBond);
  const formulaActions=node('div','bond-options');
  formulaActions.setAttribute('role','group');formulaActions.setAttribute('aria-label','Связи на структурной формуле');
  const ionic=button('Между ионами',()=>selectBond('ionic')),covalent=button('Внутри аниона',()=>selectBond('covalent'));
  formulaActions.append(ionic,covalent);
  let selectedBond='ionic';
  function selectBond(type){
    selectedBond=type;
    const between=type==='ionic';
    ionic.setAttribute('aria-pressed',String(between));covalent.setAttribute('aria-pressed',String(!between));
    formula.select(type);
    description.textContent=between?
      carbonate?'Ca²⁺ и [CO₃]²⁻ записывают рядом, без черты. В кристалле противоположно заряженные ионы притягиваются, но эта запись не обозначает отдельную молекулу CaCO₃. У Ca²⁺ на два электрона 4s меньше, чем у свободного атома Ca.':
        'K⁺ и [MnO₄]⁻ записывают рядом, без черты между ними. Ионная связь — это электростатическое притяжение противоположных зарядов в кристалле, а не связь калия с одним выбранным атомом O. У K⁺ нет электрона 4s, который есть у свободного атома K.':
      carbonate?'Черты внутри скобок — ковалентные связи C–O. Показана одна резонансная форма Льюиса. В реальном CO₃²⁻ все три связи C–O равнозначны.':
        'Черты внутри скобок показывают ковалентные связи Mn–O. Здесь одна из резонансных форм Льюиса. В реальном анионе нельзя закрепить одинарную связь за одним атомом O.';
  }
  const resonance=resonanceViews(carbonate);
  const crystalPanel=append(node('div'),toolbar,viewer.element);
  const formulaPanel=append(node('div'),formula.drawing);
  function choose(mode){
    const crystalline=mode==='crystal',showResonance=mode==='resonance';
    for(const [id,b] of viewButtons)b.setAttribute('aria-pressed',String(id===mode));
    crystalPanel.hidden=!crystalline;formulaPanel.hidden=mode!=='formula';formulaActions.hidden=mode!=='formula';
    resonance.hidden=!showResonance;note.hidden=showResonance;
    detailTitle.textContent=showResonance?'Равнозначные связи внутри аниона':crystalline?(carbonate?'Кристалл кальцита':'Фрагмент кристалла'):'Структурная формула соли';
    note.textContent=crystalline?
      carbonate?'Показана одна кристаллическая форма CaCO₃ — кальцит. Некоторые атомы O показаны за границей ячейки, чтобы сохранить целыми карбонат-ионы.':
        'Положения атомов взяты из рентгеновских данных при 120 K. Некоторые атомы O показаны за границей ячейки, чтобы сохранить целыми тетраэдры. Размеры шаров условны.':
      `Показана одна из резонансных форм Льюиса, а не пространственная геометрия. Общий заряд аниона ${carbonate?'−2':'−1'} указан за скобкой.`;
    if(crystalline)drawCrystal();
    else if(showResonance)description.textContent=carbonate?
      'На каждой схеме двойная черта стоит у другого O. Это три записи одного и того же иона, а не три состояния, между которыми он переключается. Все три связи C–O равнозначны. При подсчёте электронов заряд 2− добавляет два электрона.':
      'На каждой схеме одинарная черта стоит у другого O. Это четыре записи одного и того же иона. У свободного MnO₄⁻ все четыре связи Mn–O равнозначны. Заряд −1 добавляет один электрон при подсчёте. Степень окисления Mn (+7) не означает, что внутри аниона есть отдельный Mn⁷⁺.';
    else selectBond(selectedBond);
  }
  detail.append(formulaActions);
  choose('crystal');
  return append(node('div','substance-views'),options,crystalPanel,formulaPanel,resonance);
}

function methaneViews(item,detailTitle,detail,description,note){
  const graph=methaneTetrahedron();
  const viewer=rotatingDiagram({initialYaw:.2,initialPitch:.36});
  viewer.set(item.shape,{...graph,measurements:true},105);
  let frame=true;
  const toggle=button('Рёбра тетраэдра',()=>{frame=!frame;viewer.showTetra(frame);toggle.setAttribute('aria-pressed',String(frame))});
  toggle.setAttribute('aria-pressed','true');viewer.showTetra(true);
  const dimensions=node('div','bond-options methane-measure-controls');
  dimensions.setAttribute('role','group');dimensions.setAttribute('aria-label','Измерения на модели метана');
  for(const [kind,label] of [['distance','C–H ≈ 108,7 пм'],['angle','H–C–H ≈ 109,5°']]){
    const control=button(label,()=>{
      const active=control.getAttribute('aria-pressed')!=='true';
      control.setAttribute('aria-pressed',String(active));viewer.showMeasurement(kind,active);
    });
    control.dataset.measurement=kind;
    control.setAttribute('aria-pressed','false');
    dimensions.append(control);
  }
  const spatial=append(node('div'),zoomControls(viewer,'модель',[toggle]),viewer.element,dimensions);
  const formula=methaneFormula(),flat=append(node('div'),formula);
  const pairs=append(node('div'),methanePairs(),append(node('div','molecule-metrics'),
    node('span','electron-key-c','● от C'),node('span','electron-key-h','× от H')));
  const hybridViewer=rotatingDiagram({initialYaw:.2,initialPitch:.36});
  hybridViewer.set('Четыре большие доли sp³-орбиталей C направлены к четырём 1s-орбиталям H.',{...graph,hybrid:true},104);
  const hybrid=append(node('div'),methaneHybridKey(),hybridViewer.element,
    append(node('div','molecule-metrics'),node('span','electron-key-c','Бирюзовый · sp³ углерода'),node('span','electron-key-h','Голубой · 1s водорода')));
  const modes=[['spatial','Строение',spatial],['pairs','Электронные пары',pairs],['formula','Формула Льюиса',flat],
    ['hybrid','Гибридизация sp³',hybrid]].map(([id,label,panel])=>[id,button(label,()=>choose(id)),panel]);
  const content={
    spatial:[item.shape,item.detail,'Нажми на длину C–H или угол H–C–H, чтобы показать отметку на модели. Повторное нажатие её скрывает. Пунктир между H обозначает рёбра тетраэдра, а не связи.'],
    pairs:['Четыре общие пары','В каждой паре точка обозначает вклад C, а крестик — вклад H. Все четыре пары показаны одновременно.','Точки и крестики — условные обозначения, а не положение электронов в пространстве.'],
    formula:['Четыре одинарные связи','Каждая черта C–H заменяет одну общую пару. У C и H в этой записи нет неподелённых пар.','Прямые углы на плоской формуле не показывают реальные углы в молекуле.'],
    hybrid:['Почему все четыре связи одинаковы','В модели гибридизации из одной 2s- и трёх 2p-орбиталей C получаются четыре равноценные sp³-орбитали. Видны их большие доли. Каждая направлена к одному H и перекрывается с его 1s-орбиталью, образуя σ-связь.','Клетки сопоставляют две модели. Они не показывают, как свободный атом последовательно меняется во времени.']
  };
  function choose(mode){
    for(const [id,b,panel] of modes){b.setAttribute('aria-pressed',String(id===mode));panel.hidden=id!==mode}
    [detailTitle.textContent,description.textContent,note.textContent]=content[mode];
  }
  choose('spatial');
  return append(node('div','substance-views'),append(node('div','bond-options methane-views'),...modes.map(([,b])=>b)),...modes.map(([, ,p])=>p));
}

function fullereneView(item,detailTitle,detail,description,note){
  const viewer=rotatingDiagram();
  viewer.set(item.shape,fullereneC60(),108);
  const buttons=new Map();
  function pick(sides){
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===sides));
    viewer.highlightFace(sides);
    description.textContent=sides?
      `Выделено одно из ближайших колец. ${sides===5?'Пятиугольников в клетке 12.':'Шестиугольников в клетке 20.'} Поверни модель, чтобы рассмотреть другое кольцо.`:item.detail;
  }
  const controls=node('div','bond-options');
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Кольца фуллерена');
  for(const [id,label] of [[0,'Вся клетка'],[5,'Пятиугольник'],[6,'Шестиугольник']]){
    const b=button(label,()=>pick(id));b.setAttribute('aria-pressed',String(id===0));controls.append(b);buttons.set(id,b);
  }
  const legend=append(node('div','molecule-metrics'),node('span','cage-key-short','Сплошная · 6–6 · 30'),
    node('span','cage-key-long','Пунктир · 5–6 · 60'));
  const cage=button('Клетка',()=>choose(false));
  const links=button('Связи в клетке',()=>choose(true));
  function choose(showBonds){
    cage.setAttribute('aria-pressed',String(!showBonds));
    links.setAttribute('aria-pressed',String(showBonds));
    controls.hidden=showBonds;legend.hidden=!showBonds;
    detailTitle.textContent=showBonds?'Два типа рёбер':item.shape;
    note.textContent=showBonds?'Цвет и штрих различают типы связей. Модель не передаёт разницу длин в масштабе и не показывает электронную плотность.':item.note;
    viewer.showEdgeKinds(showBonds);
    if(showBonds){
      viewer.highlightTopology('sigma');
      description.textContent='У каждого C три σ-связи. На модели выделен ближайший C. Более короткие рёбра 6–6 лежат между двумя шестиугольниками, более длинные 5–6 — между пяти- и шестиугольником. У каждого C есть один электрон, который вносит вклад в общую π-систему. Она не распределена одинаково по всем рёбрам.';
    }else pick(0);
  }
  detail.append(controls);choose(false);
  return append(node('div','substance-views'),append(node('div','bond-options'),cage,links),
    zoomControls(viewer,'модель'),viewer.element,legend);
}

function standardCard(item,onClose){
  const card=node('article','substance-card compound-dialog');
  const formula=prettyFormula(item.formula),title=node('h2','',item.name+' '+formula);
  const close=button('×',onClose,'icon close');close.setAttribute('aria-label','Закрыть вещество');
  const source=node('a','','Карточка вещества в PubChem');
  source.href='https://pubchem.ncbi.nlm.nih.gov/compound/'+item.cid;source.target='_blank';source.rel='noopener';
  const detailTitle=node('h3','',item.shape), description=node('p','muted small',item.detail);
  const detail=append(node('div','bond-explanation'),detailTitle);
  const note=node('p','muted small',item.note);
  const footer=append(node('p','small bond-source'),source);
  let model;
  if(item.ion){
    model=saltViews(item,detailTitle,detail,description,note);
    const diffraction=node('a','','Данные кристалла');
    diffraction.href=item.id==='carbonate'?calciteSource:permanganateSource;
    diffraction.target='_blank';diffraction.rel='noopener';
    footer.append(document.createTextNode(' · '),diffraction);
  }else if(item.id==='methane'){
    model=methaneViews(item,detailTitle,detail,description,note);
    const hybrid=node('a','','Модель sp³ · OpenStax');
    hybrid.href='https://openstax.org/books/organic-chemistry/pages/1-6-sp3-hybrid-orbitals-and-the-structure-of-methane';
    hybrid.target='_blank';hybrid.rel='noopener';footer.append(document.createTextNode(' · '),hybrid);
  }else if(item.id==='fullerene')model=fullereneView(item,detailTitle,detail,description,note);
  else{
    detail.append(description);
    model=carbonMonoxideViews(detailTitle,detail,description,note,footer);
  }
  if(item.ion)detail.append(append(node('div','substance-ions'),node('span','',item.ion),node('span','',item.group)));
  if(!description.parentElement)detail.append(description);
  append(card,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,
    append(node('div','bond-result-layout'),model,detail),note,footer));
  return {card,title,close};
}

const substanceName=item=>item.name+' '+prettyFormula(item.formula);
let substanceDialogCount=0;

export function openSubstance(item,opener=document.activeElement,{restoreFocus,compare=false}={}){
  const dialog=node('dialog','bond-dialog');
  const dialogId='substances-'+ ++substanceDialogCount;
  const comparisonTitle=node('h2','','Сравнение веществ');
  comparisonTitle.id=dialogId+'-compare';
  const exit=button('Закрыть сравнение',()=>dialog.close(),'tool-btn');
  const header=append(node('header','substance-compare-header'),comparisonTitle,exit);
  const picker=node('section','substance-compare-picker');
  const pickerTitle=node('h3');
  pickerTitle.id=dialogId+'-picker';
  picker.setAttribute('aria-labelledby',pickerTitle.id);
  const choices=node('div','substance-compare-choices');
  const cancel=button('Отмена',()=>dismissPicker(),'tool-btn');
  append(picker,append(node('div','substance-picker-heading'),pickerTitle,cancel),choices);
  const panels=node('div','substance-compare-panels');
  append(dialog,header,picker,panels);
  let entries=[],nextCard=0,pickedFrom=null;

  function addCard(selected){
    const built=selected.id==='acid'?acidCard(()=>removeCard(entry)):standardCard(selected,()=>removeCard(entry));
    const entry={...built,item:selected};
    const compareButton=button('Сравнить',()=>showPicker(entry),'tool-btn');
    compareButton.setAttribute('aria-expanded','false');
    compareButton.setAttribute('aria-controls',dialogId+'-picker-panel');
    entry.compare=compareButton;
    entry.title.id=dialogId+'-card-'+ ++nextCard;
    entry.card.setAttribute('aria-labelledby',entry.title.id);
    entry.card.setAttribute('role','region');
    entry.card.firstElementChild.append(append(node('div','substance-card-actions'),compareButton));
    return entry;
  }
  picker.id=dialogId+'-picker-panel';

  function update(){
    const comparing=entries.length===2;
    dialog.classList.toggle('is-comparing',comparing);
    header.hidden=!comparing;
    dialog.setAttribute('aria-labelledby',comparing?comparisonTitle.id:entries[0].title.id);
    for(const entry of entries){
      entry.compare.textContent=comparing?'Сравнить с другим веществом':'Сравнить';
      const original=entry.item.id==='acid'?'Закрыть схему связей':'Закрыть вещество';
      entry.close.setAttribute('aria-label',comparing?'Закрыть: '+substanceName(entry.item):original);
    }
  }
  function showPicker(entry){
    if(pickedFrom===entry){dismissPicker();return}
    dismissPicker(false);
    pickedFrom=entry;
    pickerTitle.textContent='С чем сравнить «'+substanceName(entry.item)+'»?';
    entry.compare.setAttribute('aria-expanded','true');
    const other=entries.find(candidate=>candidate!==entry);
    choices.replaceChildren(...substances.filter(candidate=>candidate!==entry.item&&candidate!==other?.item)
      .map(candidate=>button(substanceName(candidate),()=>choosePeer(entry,candidate))));
    picker.hidden=false;
    choices.firstElementChild.focus({preventScroll:true});
    picker.scrollIntoView({block:'nearest'});
  }
  function dismissPicker(focus=true){
    picker.hidden=true;
    if(!pickedFrom)return;
    const previous=pickedFrom;
    previous.compare.setAttribute('aria-expanded','false');pickedFrom=null;
    if(focus)previous.compare.focus({preventScroll:true});
  }
  function choosePeer(entry,selected){
    dismissPicker(false);
    const peer=addCard(selected),index=entries.indexOf(entry);
    if(entries.length===1){entries.push(peer);panels.append(peer.card)}
    else{
      entries[1-index].card.replaceWith(peer.card);
      entries[1-index]=peer;
    }
    update();dialog.scrollTop=0;peer.close.focus({preventScroll:true});
  }
  function removeCard(entry){
    if(entries.length===1){dialog.close();return}
    dismissPicker(false);
    entry.card.remove();entries=entries.filter(other=>other!==entry);
    update();entries[0].close.focus({preventScroll:true});
  }

  const initial=addCard(item);
  entries.push(initial);panels.append(initial.card);
  dismissPicker(false);update();
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('cancel',event=>{
    if(pickedFrom){event.preventDefault();dismissPicker()}
  });
  dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected){if(restoreFocus)restoreFocus();else opener.focus({preventScroll:true})}},{once:true});
  document.body.append(dialog);dialog.showModal();
  if(compare)showPicker(initial);else initial.close.focus();
}

const catalogViews=[
  ['structure','Строение'],['pairs','Электронные пары'],['formula','Структурная формула / Льюис'],
  ['orbitals','Электронные конфигурации'],['hybrid','Гибридизация sp³'],['crystal','Кристалл'],
  ['ion-sites','Позиции ионов'],['resonance','Резонанс аниона'],['cage-bonds','Связи в клетке']
];
const availableViews={
  acid:['structure','pairs','formula'],
  permanganate:['crystal','ion-sites','formula','resonance'],
  methane:['structure','pairs','formula','hybrid'],
  co:['structure','pairs','formula','orbitals'],
  fullerene:['structure','cage-bonds'],
  carbonate:['crystal','ion-sites','formula','resonance']
};

export function substanceCatalog(){
  const title=node('h2','','Карточки веществ');
  title.id='substance-catalog-title';title.tabIndex=-1;
  const section=append(node('section','substance-catalog'),title,
    node('p','muted small','Галочка означает, что визуализация есть в карточке. Нажми на название, чтобы открыть карточку, или выбери «Сравнить».'));
  section.setAttribute('aria-labelledby',title.id);
  function heading(label,scope){const cell=node('th','',label);cell.scope=scope;return cell}
  const matrix=append(node('table','substance-matrix'),
    append(node('thead'),append(node('tr'),heading('Вещество','col'),
      ...catalogViews.map(([,label])=>heading(label,'col')))));
  matrix.setAttribute('aria-labelledby',title.id);
  const rows=node('tbody');
  for(const item of substances){
    const name=button(substanceName(item),()=>openSubstance(item,name),'substance-catalog-name');
    const compare=button('Сравнить',()=>openSubstance(item,compare,{compare:true}),'tool-btn substance-catalog-compare');
    compare.setAttribute('aria-label','Сравнить: '+substanceName(item));
    const label=heading('','row');label.append(name,compare);
    const row=append(node('tr'),label);
    for(const [key] of catalogViews){
      const available=availableViews[item.id].includes(key);
      const mark=node('span',available?'matrix-yes':'matrix-no',available?'✓':'—');
      mark.setAttribute('aria-hidden','true');
      row.append(append(node('td'),mark,node('span','substance-sr',available?'Есть':'Нет')));
    }
    rows.append(row);
  }
  matrix.append(rows);
  const scrolling=append(node('div','substance-catalog-scroll'),matrix);
  scrolling.tabIndex=0;
  scrolling.setAttribute('role','region');scrolling.setAttribute('aria-label','Таблица визуализаций');
  section.append(scrolling);
  return section;
}
