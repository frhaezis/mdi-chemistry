import {molecules,ionSign} from './molecular-registry.js';
import {alternateNames} from './chemistry-names.js';
import library from './chemistry-library.js';
import {counts,compoundBody,experimentLinks} from './chemistry-catalog.js';
let elements;
export function setElements(records){elements=records}
import {historyButton} from './discovery.js';
import {profile,facts} from './chemistry-profiles.js';
import {acidGeometrySource,etheneGeometrySource,fullereneGeometrySource,sulfuricGeometry,crystalMeasures,distanceControls,projectedDistance} from './substance-distance.js';
import {acidPairs,bondConfigurations,bondConfigHelp,electronMark,methaneLewis,methanePairs,resonanceViews} from './substance-electrons.js';
import {fullereneC60,permanganateCell,permanganateSource,calciteCell,calciteSource} from './substance-geometry.js';

import {node,append,button,svg,pairFrame} from './substance-ui.js';
import {carbonMonoxideViews} from './carbon-monoxide.js';
import {etheneViews,etheneSource} from './ethene.js';
import {sulfuricBondClouds,sulfuricOrbitalScheme} from './sulfuric-orbitals.js';

export const substances=[
  {id:'acid',name:'Серная кислота',formula:'H2SO4',symbols:['H','S','O'],aliases:['кислота серная'],cid:1118},
  {id:'permanganate',name:'Перманганат калия',formula:'KMnO4',symbols:['K','Mn','O'],aliases:['марганцовка','калий марганцовокислый'],cid:516875,
    kind:'Ионное соединение',ion:'K⁺',group:'MnO₄⁻'},
  {id:'methane',name:'Метан',formula:'CH4',symbols:['C','H'],aliases:[],cid:297,
    kind:'Молекула',shape:'Тетраэдрическая молекула',
    detail:'Четыре атома водорода образуют с углеродом четыре одинаковые одинарные связи. Водороды находятся у вершин тетраэдра, а углерод — в центре.',
    note:'Угол H–C–H около 109,5°. Поверни модель, чтобы увидеть, что атомы водорода не лежат в одной плоскости.'},
  {id:'ethene',name:'Этен',formula:'C2H4',symbols:['C','H'],aliases:['этилен','ethene','ethylene'],cid:6325,kind:'Молекула'},
  {id:'co',name:'Угарный газ',formula:'CO',symbols:['C','O'],aliases:['монооксид углерода','оксид углерода ii','оксид углерода (ii)','окись углерода'],cid:281,
    kind:'Молекула',shape:'Линейная молекула',
    detail:'Молекула состоит из одного атома C и одного атома O. В схеме Льюиса тройная связь C≡O обозначена тремя линиями.',
    note:'Это угарный газ CO, а не углекислый газ CO₂. У двухатомной молекулы нет угла связи.'},
  {id:'fullerene',name:'Фуллерен',formula:'C60',symbols:['C'],aliases:['бакминстерфуллерен','фуллерен с60'],cid:123591,
    kind:'Аллотропная форма углерода',shape:'Углеродная клетка C₆₀',
    detail:'Шестьдесят атомов углерода образуют замкнутую клетку из 12 пятиугольников и 20 шестиугольников. Каждый атом C связан с тремя соседями.',
    note:'Длины взяты из газофазной электронографии. В самой модели небольшая разница длин не воспроизводится в масштабе.'},
  {id:'carbonate',name:'Карбонат кальция',formula:'CaCO3',symbols:['Ca','C','O'],aliases:['углекислый кальций'],cid:10112,
    kind:'Ионное соединение',ion:'Ca²⁺',group:'CO₃²⁻',shape:'Плоский карбонат-ион',
    detail:'Три атома O окружают C в одной плоскости. В карбонат-ионе все три связи C–O равнозначны, поэтому на рисунке они выглядят одинаково.',
    note:'Ca²⁺ и CO₃²⁻ — ионы. Показан отдельный карбонат-ион, а не кристаллическая решётка карбоната кальция.'}
];

const modelFormulas=new Set(substances.map(item=>item.formula));
for(const item of library){
  if(modelFormulas.has(item.formula))continue;
  substances.push({...item,id:'compound-'+item.formula,aliases:item.aliases??[],symbols:Object.keys(counts(item.formula))});
}

// Formulas are not unique identifiers. Preserve dedicated cards for
// isomers and link the existing chemistry entries to their original graph.
for(const m of molecules.values()){
  const entry=m.existing&&substances.find(item=>item.formula===m.existing);
  const names=[m.label,m.id,m.name,m.formula,m.text,...m.aliases.split(' ')].filter(Boolean);
  if(entry){
    entry.molecule=m;entry.aliases=[...entry.aliases,...names];continue
  }
  if(!m.graph[1].length)continue; // atomic ions already have element pages
  substances.push({id:'molecule-'+m.id,name:m.name,formula:m.formula+ionSign(m.charge),
    symbols:Object.keys(m.counts),kind:m.group,aliases:names,molecule:m,metabolite:true});
}
for(const item of substances){
  item.aliases=[...new Set([...item.aliases,...(item.metabolite?[]:alternateNames[item.formula]??[])])];
}
const normalized=text=>text.normalize('NFKC').trim().toLowerCase().replaceAll('ё','е').replace(/\s+\(/g,'(').replace(/\s+/g,' ');
const formulaKey=text=>normalized(text).replaceAll(' ','').replaceAll('·','.');
export const prettyFormula=formula=>formula.split('.').map(part=>
  part.replace(/^(\d*)(.*)$/,(_,k,f)=>k+f.replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[n]))).join('·');
export const substancesFor=symbol=>substances.filter(item=>item.symbols.includes(symbol));
function matchesSubstances(query,catalog){
  const q=normalized(query);
  if(!q)return catalog;
  const exact=catalog.filter(item=>formulaKey(item.formula)===formulaKey(query)||[item.name,...item.aliases].some(name=>normalized(name)===q));
  if(exact.length)return exact;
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
  let matches=[],active=-1,viewing=false;
  function hide(){
    list.hidden=true;empty.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
  }
  function choose(item){
    const selectedFormula=prettyFormula(item.formula);
    input.value=selectedFormula;hide();
    // Native dialog focus restoration precedes the asynchronous close event.
    // Keep suggestions closed so a second Escape reaches the element card.
    viewing=true;
    openSubstance(item,input,{restoreFocus:()=>{
      if(!input.closest('dialog:not([open])'))input.focus({preventScroll:true});
      viewing=false;
      if(input.value!==selectedFormula&&document.activeElement===input)render();
      else hide();
    }});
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
  input.addEventListener('input',render);input.addEventListener('focus',()=>{if(!viewing)render()});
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
  const bondButtons=new Map(),edges=[];
  function select(kind){
    for(const [id,control] of bondButtons)control.setAttribute('aria-pressed',String(kind===id));
    for(const pair of pairs.querySelectorAll('.acid-shared-pair'))pair.classList.toggle('is-highlighted',kind===pair.dataset.kind);
    for(const edge of edges)edge.setAttribute('aria-pressed',String(edge.dataset.kind===kind));
    drawing.classList.toggle('show-lone-pairs',kind==='pairs');
    const {title,detail}=kind==='pairs'?{title:'Неподелённые пары на кислороде',
      detail:'У каждого из четырёх O показаны две неподелённые пары. Всего это восемь пар (16 электронов). Остальные 16 валентных электронов входят в связи.'}:bonds.find(bond=>bond.id===kind);
    readout.replaceChildren(node('h3','',title),node('p','muted small',detail));
  }
  function edge(kind,name,x1,y1,x2,y2,offsets=[0]){
    const group=svg('g',{class:'bond-edge','data-kind':kind,role:'button',tabindex:'0','aria-label':name});
    const vertical=x1===x2;
    const length=Math.hypot(x2-x1,y2-y1);

    for(const offset of offsets){
      const dx=vertical?offset*2.35:0,dy=vertical?0:offset*2.35;
      group.append(pairFrame((x1+x2)/2+dx,(y1+y2)/2+dy,vertical?15:length+5,vertical?length+5:23));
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
  for(const [symbol,x,y] of [['H',27,144],['O',107,144],['S',221,144],['O',335,144],['H',415,144],['O',221,44],['O',221,244]]){
    drawing.append(append(svg('g',{class:'bond-atom','data-atom':symbol,'aria-hidden':'true'}),
      svg('text',{x,y,class:'electron-symbol element-letter-'+symbol},symbol)));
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
  const geometry=externalSource('Геометрия · NIST',acidGeometrySource);
  const note=node('p','small muted');
  const viewer=rotatingDiagram({initialYaw:.47,initialPitch:.4}),graph=sulfuricGeometry();
  viewer.set('Модель серной кислоты. Четыре O вокруг S, два H связаны с O.',graph,117);
  const length=distanceControls(viewer,[
    {label:'S=O',pm:142.2,edges:graph.edges.slice(0,2)},
    {label:'S–O (в –OH)',pm:157.4,edges:graph.edges.slice(2,4)},
    {label:'O–H',pm:97,edges:graph.edges.slice(4,6)}
  ]);
  const spatial=append(node('div'),zoomControls(viewer,'модель'),viewer.element,length.group);
  const formulaPanel=append(node('div'),drawing);
  const pairs=append(node('div'),acidPairs());
  const formulaInfo=append(node('div'),node('p','muted small','8 общих пар · 8 неподелённых'),options,readout);
  const caption=append(node('div'),node('h3'),node('p','muted small'));
  const pairLegend=append(node('div','co-legend small muted'),
    node('span','bond-sulfur-key','+ — вклад S'),node('span','bond-oxygen-key','● розовая — вклад O'),
    node('span','bond-hydrogen-key','● голубая — вклад H'));
  const cloudViewer=rotatingDiagram({initialYaw:.16,initialPitch:-.15});
  cloudViewer.set('Вращаемая пространственная схема H₂SO₄ с электронными облаками всех шести связей.',sulfuricBondClouds(graph),110);
  const orbitals=sulfuricOrbitalScheme(graph,(key,kind)=>{
    cloudViewer.highlightRegion(key);
    if(kind)select(kind);
  });
  const configPanel=append(node('div','co-orbitals-panel'),orbitals.drawing,
    append(node('div','co-bond-model'),node('h4','','Пространственная схема связей'),cloudViewer.element));
  const cloudLegend=append(node('div','co-pairs-info'),
    append(node('div','co-legend small'),node('span','bond-sigma-key','σ · вдоль оси связи'),
      node('span','bond-pi1-key','Боковые облака · p-вклад концевых O')),
    node('p','muted small','Поверхности условны, это не расчётная карта электронной плотности.'));
  const modes=[['structure','Строение',spatial],['pairs','Электронные пары',pairs],['formula','Формула Льюиса',formulaPanel],
    ['config','Электронные конфигурации',configPanel]].map(([id,label,panel])=>[id,button(label,()=>choose(id)),panel]);
  const content={
    structure:['Четыре O вокруг S','Оба H присоединены к O. Связь S–O в группе –OH длиннее, чем S–O у концевого кислорода.',
      'Расстояния между ядрами взяты из газофазной структуры NIST. Нажми на размер, чтобы показать его на модели.'],
    pairs:['32 валентных электрона','В рамках — 8 общих пар с обозначениями вклада атомов. Ещё 8 неподелённых пар находятся у O, по две у каждого.',
      'Метки показывают условный вклад свободных атомов в записи Льюиса, а не принадлежность электронов в молекуле.'],
    config:['Как связаны S, O и H','В ячейках — валентные орбитали свободных атомов. Линии показывают пары в молекуле, а не соединяют отдельные ячейки свободных атомов.',
      '32 валентных электрона: 6 от S + 4 × 6 от O + 2 от H. Восемь общих пар показаны линиями, ещё восемь неподелённых остаются у O.'],
    formula:['','','Это плоская схема Льюиса. Точки у O — неподелённые пары. Всего 32 валентных электрона.']
  };
  function choose(mode){
    for(const [id,b,panel] of modes){b.setAttribute('aria-pressed',String(id===mode));panel.hidden=id!==mode}
    formulaInfo.hidden=mode!=='formula';caption.hidden=!formulaInfo.hidden;pairLegend.hidden=mode!=='pairs';
    orbitals.status.hidden=cloudLegend.hidden=mode!=='config';
    [caption.firstChild.textContent,caption.lastChild.textContent,note.textContent]=content[mode];
  }
  choose('formula');
  append(card,append(node('div','dialog-body'),close,node('p','eyebrow','Молекула'),title,
    append(node('div','bond-result-layout'),append(node('div','substance-views'),
      append(node('div','bond-options substance-mode-tabs'),...modes.map(([,b])=>b)),...modes.map(([, ,p])=>p)),
    append(node('div','bond-explanation'),formulaInfo,caption,pairLegend,orbitals.status,cloudLegend)),
    note,append(node('p','small bond-source'),source,document.createTextNode(' · '),geometry)));
  select('double');
  return {card,title,close};
}


function atomShape(symbol,x,y,r,showLabel=true,label=symbol==='K'?'K⁺':symbol==='Ca'?'Ca²⁺':symbol){
  return append(svg('g',{class:'bond-atom','data-atom':symbol,'data-particle':label===symbol?'atom':'ion','aria-hidden':'true'}),
    svg('circle',{cx:x,cy:y,r}),...(showLabel?[svg('text',{x,y},label)]:[]));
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
  let lengthHighlight=null,regionHighlight=null;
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
      }else{
        const opacity=emphasized||a[2]+b[2]>=0?1:.47;
        if(graph.bondOrders?.[index]===2){
          const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
          const ux=length>1e-6?-dy/length:0,uy=length>1e-6?dx/length:1;
          const gap=3.7*Math.sqrt(zoom);
          for(const sign of [-1,1]){
            const move=([x,y,z])=>[x+ux*gap*sign,y+uy*gap*sign,z];
            primitives.push(rod(move(a),move(b),cls+' bond-double',opacity));
          }
        }else primitives.push(rod(a,b,cls,opacity));
      }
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
    for(const {pos,radii,kind,rotationX=0,opacity=1,axes,key} of graph.regions??[]){
      const [x,y,z]=project(pos);
      // The covariance of a projected ellipsoid gives its 2D silhouette.
      const basis=radii.map((r,i)=>{
        if(axes){
          const offset=pos.map((value,k)=>value+r*axes[i][k]);
          const projected=project(offset);
          return [projected[0]-x,projected[1]-y];
        }
        const u=i===0?r:0,v=i===1?r:0,w=i===2?r:0;
        const c=Math.cos(rotationX),s=Math.sin(rotationX);
        const projected=project([pos[0]+u,pos[1]+v*c-w*s,pos[2]+v*s+w*c]);
        return [projected[0]-x,projected[1]-y];
      });
      const xx=basis.reduce((sum,[u])=>sum+u*u,0),yy=basis.reduce((sum,[,v])=>sum+v*v,0);
      const xy=basis.reduce((sum,[u,v])=>sum+u*v,0),d=Math.hypot(xx-yy,2*xy);
      const angle=Math.atan2(2*xy,xx-yy)*90/Math.PI;
      const active=key!==undefined&&key===regionHighlight;
      const region=svg('ellipse',{cx:x,cy:y,rx:Math.sqrt((xx+yy+d)/2),ry:Math.sqrt(Math.max(0,xx+yy-d)/2),
        transform:`rotate(${angle} ${x} ${y})`,opacity:regionHighlight&&!active?opacity*.29:opacity,
        class:'co-bond-region'+(active?' is-cloud-selected':''),'data-orbital':kind,'aria-hidden':'true'});
      if(key!==undefined)region.setAttribute('data-cloud',key);
      primitives.push([z,region]);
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
    if(lengthHighlight)picture.append(projectedDistance(coords,lengthHighlight,zoom));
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
    picture.classList.toggle('has-bond-regions',Boolean(data.regions));
    picture.dataset.view=data.outline?'crystal':data.atoms.length===60?'cage':'tetrahedron';
    render();
  },setZoom(value){zoom=value;render()},
    highlightFace(value){faceSides=value;topology=null;render()},
    showTetra(value){tetra=value;render()},
    showMeasurement(kind,value){measurements[kind]=value;render()},
    showLength(spec){lengthHighlight=spec;render()},
    showEdgeKinds(value){edgeKinds=value;render()},
    highlightTopology(value){topology=value;faceSides=0;render()},
    highlightRegion(value){regionHighlight=value;render()},
    reset(){yaw=initialYaw;pitch=initialPitch;zoom=1;render()}};

}

function carbonMonoxideBondModel(){
  const viewer=rotatingDiagram({initialYaw:.58,initialPitch:.42});
  const regions=[
    {pos:[0,0,0],radii:[.98,.20,.20],kind:'sigma'},
    ...[-1,1].flatMap(sign=>[
      {pos:[0,sign*.49,0],radii:[.94,.27,.15],kind:'pi1'},
      {pos:[0,0,sign*.49],radii:[.94,.15,.27],kind:'pi2'}
    ])
  ];
  viewer.set('Вращаемая схема CO. Одна σ-связь вдоль оси C–O и две взаимно перпендикулярные π-связи.',{
    atoms:[{symbol:'C',pos:[-1,0,0],r:23},{symbol:'O',pos:[1,0,0],r:23}],edges:[[0,1]],regions
  },102);
  return append(node('div','co-bond-model'),node('h4','','Пространственная схема связей'),viewer.element);
}

function ionicFormula(item,onSelect,asPairs=false){
  const carbonate=item.id==='carbonate';
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing '+(asPairs?'ionic-electrons':'ionic-formula'),
    role:asPairs?'img':'group','aria-label':`${asPairs?'Электронные пары.':'Формула Льюиса.'} Катион ${item.ion} отдельно от аниона ${item.group} в скобках.`});
  function target(label,action){
    if(asPairs)return svg('g',{'aria-hidden':'true'});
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
    if(asPairs){
      for(const off of lines===2?[-8,8]:[0]){
        const mx=(x+274)/2-uy*off,my=(y+144)/2+ux*off;
        anion.append(pairFrame(mx,my,uy===0?29:15,uy===0?18:30),
          electronMark(mx-ux*5,my-uy*5,carbonate?'C':'Mn'),
          electronMark(mx+ux*5,my+uy*5,'O'));
      }
    }else for(const offset of lines===2?[-4,4]:[0]){
      const dx=-uy*offset,dy=ux*offset;
      anion.append(svg('line',{
        x1:274+dx+ux*(carbonate?19:27),y1:144+dy+uy*19,
        x2:x+dx-ux*17,y2:y+dy-uy*17,class:'bond-line'
      }));
    }
    anion.append(svg('text',{x,y,class:'formula-symbol formula-oxygen'},'O'));
    if(lines===1)anion.append(svg('text',{x:x+14,y:y-13,class:'formula-charge'},'−'));
    const pairs=[[-18,-4],[-18,4],[18,-4],[18,4],...(lines===1?[[4,20],[-4,20]]:[])];
    for(const [i,[tangent,radial]] of pairs.entries()){
      const cx=x-uy*tangent+ux*radial,cy=y+ux*tangent+uy*radial;
      anion.append(asPairs?electronMark(cx,cy,i===5?'anion':'O'):
        svg('circle',{cx,cy,r:1.75,class:'bond-pair'}));
    }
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
  const lengths=distanceControls(viewer,crystalMeasures(crystal,carbonate));
  const positions={outline:crystal.outline,edges:[],
    atoms:crystal.atoms.filter(atom=>atom.symbol!=='O').map(atom=>['Mn','C'].includes(atom.symbol)?{...atom,label:item.group,r:21}:atom)};
  const options=node('div','bond-options crystal-views substance-mode-tabs');
  options.setAttribute('role','group');options.setAttribute('aria-label',carbonate?'Модель карбоната кальция':'Модель перманганата калия');
  const viewButtons=[
    ['crystal',button(carbonate?'Кристалл кальцита':'Кристалл',()=>choose('crystal'))],
    ['pairs',button('Электронные пары',()=>choose('pairs'))],
    ['formula',button('Формула Льюиса',()=>choose('formula'))],
    ['config',button('Электронные конфигурации',()=>choose('config'))],
    ['resonance',button('Резонанс аниона',()=>choose('resonance'))]
  ];
  options.append(...viewButtons.map(([,b])=>b));

  let showingPositions=false;
  const positionsButton=button('Позиции ионов',()=>{showingPositions=!showingPositions;drawCrystal()});
  const toolbar=zoomControls(viewer,'кристалл',[positionsButton]);
  function drawCrystal(){
    positionsButton.setAttribute('aria-pressed',String(showingPositions));
    const salt=prettyFormula(item.formula);
    if(showingPositions)lengths.clear();
    lengths.group.hidden=showingPositions;
    viewer.set(showingPositions?'Позиции ионов в ячейке '+salt:'Элементарная ячейка кристалла '+salt,
      showingPositions?positions:crystal,137);
    const positionsText=carbonate?
      'Видны позиции шести Ca²⁺ и центры шести CO₃²⁻. Фиолетовые метки стоят там же, где атомы C в подробной модели.':
      'Видны позиции четырёх K⁺ и центры четырёх MnO₄⁻. Фиолетовые метки стоят там же, где атомы Mn в подробной модели.';
    const atomsText=carbonate?
      'Золотые шары — Ca²⁺, а каждый C с тремя O образует плоский ион CO₃²⁻. Пунктир показывает границы повторяющейся ячейки кальцита.':
      'Золотые шары — K⁺. Каждый Mn с четырьмя O образует ион MnO₄⁻. Чтобы различить центры ионов, включи «Позиции ионов». Пунктир — граница ячейки.';
    description.textContent=showingPositions?positionsText+' Углы пунктирного контура не обозначают ионы.':atomsText;
  }
  const formula=ionicFormula(item,selectBond);
  const pairs=ionicFormula(item,()=>{},true);
  const pairsPanel=append(node('div'),pairs.drawing);
  const configuration=bondConfigurations(item.id,{
    extra:append(node('div','hybrid-key electron-budget'),node('strong','','Откуда берётся заряд катиона'),
      node('p','muted small',carbonate?'У Ca²⁺ на два 4s-электрона меньше, чем у свободного атома Ca.':'У K⁺ на один 4s-электрон меньше, чем у свободного атома K.'),
      node('p','muted small',carbonate?'Анион: 4 (C) + 3 × 6 (O) + 2 за заряд = 24 валентных электрона.':'Анион: 7 (Mn) + 4 × 6 (O) + 1 за заряд = 32 валентных электрона.'))
  });
  const configPanel=configuration.panel;
  const pairLegend=append(node('div','co-legend small muted'),
    node('span',carbonate?'bond-sigma-key':'bond-sulfur-key',carbonate?'× — вклад C':'+ — вклад Mn'),
    node('span','bond-oxygen-key','● розовая — вклад O'),node('span','bond-pi2-key','● сиреневая — учёт заряда'));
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
      carbonate?'Ca²⁺ и [CO₃]²⁻ записывают рядом, без черты. В кристалле противоположно заряженные ионы притягиваются, но эта запись не обозначает отдельную молекулу CaCO₃.':
        'K⁺ и [MnO₄]⁻ записывают рядом, без черты между ними. Ионная связь — это электростатическое притяжение противоположных зарядов в кристалле, а не связь калия с одним выбранным атомом O.':
      carbonate?'Черты внутри скобок — ковалентные связи C–O. Показана одна резонансная форма Льюиса. В реальном CO₃²⁻ все три связи C–O равнозначны.':
        'Черты внутри скобок показывают ковалентные связи Mn–O. Здесь одна из резонансных форм Льюиса. В реальном анионе нельзя закрепить одинарную связь за одним атомом O.';
  }
  const resonance=resonanceViews(carbonate);
  const crystalPanel=append(node('div'),toolbar,viewer.element,lengths.group);
  const formulaPanel=append(node('div'),formula.drawing);
  function choose(mode){
    const crystalline=mode==='crystal',showResonance=mode==='resonance';
    for(const [id,b] of viewButtons)b.setAttribute('aria-pressed',String(id===mode));
    crystalPanel.hidden=!crystalline;formulaPanel.hidden=mode!=='formula';formulaActions.hidden=mode!=='formula';
    resonance.hidden=!showResonance;note.hidden=showResonance;
    pairsPanel.hidden=mode!=='pairs';pairLegend.hidden=mode!=='pairs';configPanel.hidden=mode!=='config';configuration.readout.hidden=mode!=='config';
    detailTitle.textContent=showResonance?'Равнозначные связи внутри аниона':crystalline?(carbonate?'Кристалл кальцита':'Фрагмент кристалла'):'Формула Льюиса соли';
    note.textContent=crystalline?
      carbonate?'Показана одна кристаллическая форма CaCO₃ — кальцит. Некоторые атомы O показаны за границей ячейки, чтобы сохранить целыми карбонат-ионы.':
        'Положения атомов взяты из рентгеновских данных при 120 K. Некоторые атомы O показаны за границей ячейки, чтобы сохранить целыми тетраэдры. Размеры шаров условны.':
      `Показана одна из резонансных форм Льюиса, а не пространственная геометрия. Общий заряд аниона ${carbonate?'−2':'−1'} указан за скобкой.`;
    if(crystalline)drawCrystal();
    else if(showResonance)description.textContent=carbonate?
      'На каждой схеме двойная черта стоит у другого O. Это три записи одного и того же иона, а не три состояния, между которыми он переключается. Все три связи C–O равнозначны. При подсчёте электронов заряд 2− добавляет два электрона.':
      'На каждой схеме одинарная черта стоит у другого O. Это четыре записи одного и того же иона. У свободного MnO₄⁻ все четыре связи Mn–O равнозначны. Заряд −1 добавляет один электрон при подсчёте. Степень окисления Mn (+7) не означает, что внутри аниона есть отдельный Mn⁷⁺.';
    else if(mode==='pairs'){
      detailTitle.textContent='Общие пары внутри аниона';
      description.textContent='Между катионом и анионом общей пары нет. Внутри скобок показаны общие и неподелённые пары в одной резонансной записи.';
      note.textContent='Цвета показывают условный вклад при подсчёте электронов. Сиреневыми точками отмечены электроны, добавленные при учёте заряда, а не физически выделенные электроны.';
    }else if(mode==='config'){
      [detailTitle.textContent,description.textContent]=bondConfigHelp;
      note.textContent=`Орбитали ${carbonate?'C и O':'Mn и O'} приводятся для свободных атомов, чтобы посчитать вклад. Это не схема орбиталей многоатомного аниона.`;
    }else selectBond(selectedBond);
  }
  detail.append(description,formulaActions,pairLegend,configuration.readout);
  choose('crystal');
  return append(node('div','substance-views'),options,crystalPanel,pairsPanel,formulaPanel,configPanel,resonance);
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
  const flat=append(node('div'),methaneLewis());
  const pairs=append(node('div'),methanePairs());
  const pairLegend=append(node('div','co-legend co-pairs-info small muted'),
    node('span','bond-sigma-key','× — вклад C'),node('span','bond-hydrogen-key','● — вклад H'));
  const hybridViewer=rotatingDiagram({initialYaw:.2,initialPitch:.36});
  hybridViewer.set('Четыре большие доли sp³-орбиталей C направлены к четырём 1s-орбиталям H.',{...graph,hybrid:true},104);
  const hybridModel=append(node('div','co-bond-model'),node('h4','','Пространственная схема связей'),hybridViewer.element);
  const hybridLegend=append(node('div','co-legend co-pairs-info small muted'),
    node('span','bond-sigma-key','Бирюзовый · sp³ углерода'),node('span','bond-hydrogen-key','Голубой · 1s водорода'));
  const config=bondConfigurations('methane',{extra:hybridModel}),hybrid=config.panel;
  detail.append(description,pairLegend,config.readout,hybridLegend);
  const modes=[['spatial','Строение',spatial],['pairs','Электронные пары',pairs],['formula','Формула Льюиса',flat],
    ['hybrid','Электронные конфигурации',hybrid]].map(([id,label,panel])=>[id,button(label,()=>choose(id)),panel]);
  const content={
    spatial:[item.shape,item.detail,'Нажми на длину C–H или угол H–C–H, чтобы показать отметку на модели. Повторное нажатие её скрывает. Пунктир между H обозначает рёбра тетраэдра, а не связи.'],
    pairs:['Четыре общие пары','Каждый H даёт один электрон, C — по одному на каждую связь. Все 8 валентных электронов входят в общие пары.','Точки и крестики — условные обозначения, а не положение электронов в пространстве.'],
    formula:['Четыре одинарные связи','Каждая черта C–H — одна общая пара. Вокруг C восемь электронов, вокруг каждого H — два. Неподелённых пар нет.','Прямые углы на плоской формуле не показывают реальные углы в молекуле.'],
    hybrid:[...bondConfigHelp,'На модели видны большие доли sp³. Схема сопоставляет орбитали, а не показывает ход реакции.']
  };
  function choose(mode){
    for(const [id,b,panel] of modes){b.setAttribute('aria-pressed',String(id===mode));panel.hidden=id!==mode}
    pairLegend.hidden=mode!=='pairs';config.readout.hidden=mode!=='hybrid';hybridLegend.hidden=mode!=='hybrid';
    [detailTitle.textContent,description.textContent,note.textContent]=content[mode];
  }
  choose('spatial');
  return append(node('div','substance-views'),append(node('div','bond-options substance-mode-tabs'),...modes.map(([,b])=>b)),...modes.map(([, ,p])=>p));
}

function fullereneView(item,detailTitle,detail,description,note){
  const viewer=rotatingDiagram();
  const graph=fullereneC60();
  viewer.set(item.shape,graph,108);
  const lengths=distanceControls(viewer,[
    {label:'C–C (6–6)',pm:140.1,edges:graph.edges.filter((_,i)=>graph.edgeKinds[i]==='short')},
    {label:'C–C (5–6)',pm:145.8,edges:graph.edges.filter((_,i)=>graph.edgeKinds[i]==='long')}
  ]);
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
  const cage=button('Клетка',()=>choose('cage'));
  const links=button('Связи в клетке',()=>choose('links'));
  const config=button('Электронные конфигурации',()=>choose('config'));
  const configuration=bondConfigurations('fullerene',{
    extra:append(node('div','hybrid-key electron-budget'),node('strong','','240 валентных электронов в C₆₀'),
      node('p','muted small','90 σ-связей × 2 = 180 электронов в каркасе. Каждый из 60 атомов C даёт ещё один электрон в общую π-систему.'))
  });
  const spatial=append(node('div'),zoomControls(viewer,'модель'),viewer.element,lengths.group,legend);
  function choose(mode){
    const showBonds=mode==='links',showConfig=mode==='config';
    spatial.hidden=showConfig;configuration.panel.hidden=!showConfig;configuration.readout.hidden=!showConfig;
    config.setAttribute('aria-pressed',String(showConfig));
    cage.setAttribute('aria-pressed',String(mode==='cage'));
    links.setAttribute('aria-pressed',String(showBonds));
    controls.hidden=mode!=='cage';legend.hidden=!showBonds;
    detailTitle.textContent=showBonds?'Два типа рёбер':item.shape;
    note.textContent=showBonds?'Размеры взяты из газофазной электронографии. Цвет и штрих различают типы связей, а модель не передаёт разницу длин в масштабе.':item.note;
    viewer.showEdgeKinds(showBonds);
    if(showBonds){
      viewer.highlightTopology('sigma');
      description.textContent='У каждого C три σ-связи; выделены связи ближайшего к тебе атома. Рёбра 6–6 между двумя шестиугольниками короче, чем рёбра 5–6. Каждый C даёт один электрон в общую π-систему.';
    }else if(showConfig){
      [detailTitle.textContent,description.textContent]=bondConfigHelp;
      note.textContent='В клетке нельзя раздать π-электроны по выбранным рёбрам как отдельные пары. Конфигурация показана для свободного атома C.';
    }else pick(0);
  }
  detail.append(controls,configuration.readout);choose('cage');
  return append(node('div','substance-views'),append(node('div','bond-options substance-mode-tabs'),cage,links,config),spatial,configuration.panel);
}

function externalSource(label,href){
  const link=node('a','',label);link.href=href;link.target='_blank';link.rel='noopener';return link;
}

function standardCard(item,onClose){
  const card=node('article','substance-card compound-dialog');
  const formula=prettyFormula(item.formula),title=node('h2','',item.name+' '+formula);
  const close=button('×',onClose,'icon close');close.setAttribute('aria-label','Закрыть вещество');
  if(item.metabolite){
    const m=item.molecule;
    const desc=node('p','muted small',m.note);
    const charge=m.charge?'Формальный заряд выбранной частицы '+(m.charge>0?'+':'')+m.charge+'. ':'';
    const note=node('p','muted small',charge+'Условия среды могут менять протонирование и пространственную форму.');
    append(card,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,desc,compoundBody(item,elements,formula),note));
    return {card,title,close};
  }
  if(item.history){
    append(card,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,
      compoundBody(item,elements,formula),facts(item)));
    return {card,title,close};
  }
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
  }else if(item.id==='ethene'){
    model=etheneViews(detailTitle,detail,description,note,{rotatingDiagram,zoomControls});
    footer.append(document.createTextNode(' · '),externalSource('Геометрия · NIST',etheneGeometrySource));
    const hybrid=node('a','','C=C и орбитали sp² · OpenStax');
    hybrid.href=etheneSource;hybrid.target='_blank';hybrid.rel='noopener';
    footer.append(document.createTextNode(' · '),hybrid);
  }else if(item.id==='fullerene'){
    model=fullereneView(item,detailTitle,detail,description,note);
    footer.append(document.createTextNode(' · '),externalSource('Длины связей · Hedberg и др.',fullereneGeometrySource));
  }
  else{
    detail.append(description);
    model=carbonMonoxideViews(detailTitle,detail,description,note,footer,carbonMonoxideBondModel());
  }
  if(item.ion)detail.append(append(node('div','substance-ions'),node('span','',item.ion),node('span','',item.group)));
  if(!description.parentElement)detail.append(description);
  append(card,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,
    append(node('div','bond-result-layout'),model,detail),note,footer));
  return {card,title,close};
}

const substanceName=item=>item.name+' '+prettyFormula(item.formula);
let substanceDialogCount=0;

export function openSubstance(item,opener=document.activeElement,{restoreFocus}={}){
  const dialog=node('dialog','bond-dialog');
  const dialogId='substances-'+ ++substanceDialogCount;
  const comparisonTitle=node('h2','','Сравнение веществ');
  comparisonTitle.id=dialogId+'-compare';
  const exit=button('Закрыть сравнение',()=>dialog.close(),'tool-btn');
  const jumps=node('div','substance-jumps');
  const header=append(node('header','substance-compare-header'),comparisonTitle,jumps,exit);
  // Only the outer dialog moves. Both scroll containers keep their own reading position.
  function reveal(entry){
    if(!jumps.offsetWidth)return;
    const top=header.getBoundingClientRect().bottom+8;
    dialog.scrollTop+=entry.card.getBoundingClientRect().top-top;
    entry.card.focus({preventScroll:true});
  }
  function markNearest(){
    if(!jumps.offsetWidth||entries.length!==2)return;
    const middle=(header.getBoundingClientRect().bottom+dialog.getBoundingClientRect().bottom)/2;
    const nearest=entries[1].card.getBoundingClientRect().top<=middle?1:0;
    Array.from(jumps.children).forEach((b,i)=>b.setAttribute('aria-current',String(i===nearest)));
  }
  dialog.addEventListener('scroll',markNearest);
  const picker=node('section','substance-compare-picker');
  const pickerTitle=node('h3');
  pickerTitle.id=dialogId+'-picker';
  picker.setAttribute('aria-labelledby',pickerTitle.id);
  const search=node('input');search.placeholder='Название или формула';
  search.setAttribute('aria-label','Поиск вещества для сравнения');
  const choices=node('div','substance-compare-choices');
  const cancel=button('Отмена',()=>dismissPicker(),'tool-btn');
  append(picker,append(node('div','substance-picker-heading'),pickerTitle,cancel),search,choices);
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
    const actions=node('div','substance-card-actions');
    if(!selected.metabolite){
      const data=selected.history?selected:profile(selected);
      if(!selected.history){
        const more=append(node('details','cc-more'),node('summary','','Получение, реакции и применение'),facts(data));
        entry.card.firstElementChild.append(more,experimentLinks(prettyFormula(selected.formula)));
      }
      actions.append(historyButton(()=>data.history));
    }
    const earth=document.getElementById('earth-open');
    if(selected.molecule&&earth)actions.append(button('В клетке',()=>{
      earth.dispatchEvent(new CustomEvent('earth-molecule',{detail:selected.molecule.id}));
    },'tool-btn'));
    actions.append(compareButton);
    entry.card.firstElementChild.append(actions);
    return entry;
  }
  picker.id=dialogId+'-picker-panel';

  function update(){
    const comparing=entries.length===2;
    dialog.classList.toggle('is-comparing',comparing);
    header.hidden=!comparing;
    jumps.replaceChildren(...(comparing?entries.map(e=>{
      const b=button(prettyFormula(e.item.formula),()=>{dismissPicker(false);reveal(e);},'tool-btn');
      b.setAttribute('aria-label','Перейти к карточке · '+substanceName(e.item));
      e.card.tabIndex=-1;
      return b;
    }):[]));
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
    const candidates=substances.filter(candidate=>candidate!==entry.item&&candidate!==other?.item);
    search.value='';
    function renderChoices(){
      choices.replaceChildren(...matchesSubstances(search.value,candidates)
        .map(candidate=>button(substanceName(candidate),()=>choosePeer(entry,candidate))));
      if(!choices.childElementCount)choices.textContent='Подходящих веществ пока нет.';
      choices.scrollTop=0;
    }
    search.oninput=renderChoices;
    renderChoices();
    picker.hidden=false;
    search.focus({preventScroll:true});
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
    update();dialog.scrollTop=0;
    if(jumps.offsetWidth){reveal(peer);markNearest();}
    else peer.close.focus({preventScroll:true});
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
  dialog.addEventListener('close',()=>{
    if(dialog.dataset.suspended||dialog.open)return;
    dialog.remove();
    if(opener?.isConnected){if(restoreFocus)restoreFocus();else opener.focus({preventScroll:true})}
  });
  document.body.append(dialog);dialog.showModal();
  initial.close.focus();
}
