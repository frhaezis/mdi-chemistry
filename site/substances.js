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
  {id:'carbonate',name:'Карбонат кальция',formula:'CaCO3',symbols:['Ca','C','O'],aliases:['углекислый кальций'],cid:10112,
    kind:'Ионное соединение',ion:'Ca²⁺',group:'CO₃²⁻',shape:'Плоский карбонат-ион',
    detail:'Три атома O окружают C в одной плоскости. В карбонат-ионе все три связи C–O равнозначны, поэтому на рисунке они выглядят одинаково.',
    note:'Ca²⁺ и CO₃²⁻ — ионы. Показан отдельный карбонат-ион, а не кристаллическая решётка карбоната кальция.'}
];

const normalized=text=>text.normalize('NFKC').trim().toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ');
const formulaKey=text=>normalized(text).replaceAll(' ','');
export const prettyFormula=formula=>formula.replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[n]);
export const substancesFor=symbol=>substances.filter(item=>item.symbols.includes(symbol));
export function findSubstances(query,{exactElementSymbol=false}={}){
  const q=normalized(query);
  if(!q||exactElementSymbol)return [];
  const exact=substances.find(item=>formulaKey(item.formula)===formulaKey(query)||[item.name,...item.aliases].some(name=>normalized(name)===q));
  if(exact)return [exact];
  if(q.length<3)return [];
  return substances.filter(item=>[item.name,...item.aliases].some(name=>normalized(name).includes(q))||
    formulaKey(item.formula).startsWith(formulaKey(query)));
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


function atomShape(symbol,x,y,r){
  return append(svg('g',{class:'bond-atom','data-atom':symbol,'aria-hidden':'true'}),
    svg('circle',{cx:x,cy:y,r}),svg('text',{x,y},symbol));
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
  const center=item.id==='methane'?'C':'Mn',outer=item.id==='methane'?'H':'O';
  const picture=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing substance-rotating',role:'img',
    'aria-label':item.shape,'aria-describedby':'substance-rotate-help',tabindex:'0'});
  const help=node('p','muted small substance-help','Вращай модель мышью, пальцем или клавишами со стрелками.');
  help.id='substance-rotate-help';
  let yaw=.43,pitch=.31,drag=null;
  const vertices=[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]];
  function render(){
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    const points=vertices.map(([x,y,z])=>{
      const u=x*a+z*b,w=-x*b+z*a,v=y*c-w*d;
      return [221+63*u,144-63*v,y*d+w*c];
    }).sort((a,b)=>a[2]-b[2]);
    function drawSide(list){
      return list.flatMap(([x,y,z])=>[svg('line',{x1:221,y1:144,x2:x,y2:y,class:'bond-line',opacity:z<0 ? .55 : 1}),
        atomShape(outer,x,y,outer==='H'?21:24)]);
    }
    picture.replaceChildren(...drawSide(points.filter(([, ,z])=>z<0)),
      ...drawSide(points.filter(([, ,z])=>z>=0)));
    // Keep the nucleus symbol visible where the front rods originate.
    picture.append(atomShape(center,221,144,27));
  }
  picture.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    drag=[event.clientX,event.clientY];picture.setPointerCapture(event.pointerId);
  });
  picture.addEventListener('pointermove',event=>{
    if(!drag)return;
    yaw+=(event.clientX-drag[0])*.012;pitch+=(event.clientY-drag[1])*.012;drag=[event.clientX,event.clientY];render();
  });
  picture.addEventListener('lostpointercapture',()=>{drag=null});
  picture.addEventListener('keydown',event=>{
    const delta={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[event.key];
    if(delta){event.preventDefault();yaw+=delta[0];pitch+=delta[1];render()}
  });
  render();
  return append(node('div'),picture,help);
}

function standardDialog(item){
  const dialog=node('dialog','bond-dialog compound-dialog');
  dialog.setAttribute('aria-labelledby','bond-dialog-title');
  const formula=prettyFormula(item.formula),title=node('h2','',item.name+' '+formula);title.id='bond-dialog-title';
  const close=button('×',()=>dialog.close(),'icon close');close.setAttribute('aria-label','Закрыть вещество');
  const source=node('a','','Карточка вещества в PubChem');
  source.href='https://pubchem.ncbi.nlm.nih.gov/compound/'+item.cid;source.target='_blank';source.rel='noopener';
  const model=item.id==='methane'||item.id==='permanganate'?tetrahedron(item):simpleDiagram(item);
  const detail=append(node('div','bond-explanation'),node('h3','',item.shape));
  if(item.ion)detail.append(append(node('div','substance-ions'),node('span','',item.ion),node('span','',item.group)));
  detail.append(node('p','muted small',item.detail));
  append(dialog,append(node('div','dialog-body'),close,node('p','eyebrow',item.kind),title,
    append(node('div','bond-result-layout'),model,detail),node('p','muted small',item.note),
    append(node('p','small bond-source'),source)));
  return {dialog,close};
}

export function openSubstance(item,opener=document.activeElement){
  const {dialog,close}=item.id==='acid'?structureDialog():standardDialog(item);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true})},{once:true});
  document.body.append(dialog);dialog.showModal();close.focus();
}
