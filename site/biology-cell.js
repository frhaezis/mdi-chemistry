import {earthShortcut} from './biology-study.js';
import {attachPractice} from './biology-cell-practice.js';
import {dnaFragment} from './biology-dna.js';
import {cellEnergy} from './biology-energy.js';
import {bioHistory} from './biology-history.js';
import {append,node,svg,text,canvas,hot,action,pressed,p,link,readout,controls} from './explorer-ui.js';
import {cellTypes,structures,biologySources} from './data/biology-atlas.js';
import {cellDelivery} from './biology-delivery.js';
import {cutaway,plates,stagePoint} from './biology-cutaways.js';
import {platePaint,detailedOrganelle} from './biology-plates.js';

const palette={wall:'#bbe698',membrane:'#83e1a8',cytoplasm:'#75c8a9',ribosome:'#e9ca83',nucleoid:'#c3aeff',plasmid:'#f0a3b6',flagellum:'#8fe3be',archaellum:'#e0d19a',nucleus:'#d6b7ff',envelope:'#d6b7ff',pore:'#f5d889',nucleolus:'#f2a6d8',chromatin:'#c1d9ff',chromosome:'#d6b7ff',dna:'#a8d7ff',mitochondrion:'#ffb38a',er:'#8fd6f3',golgi:'#ed9dbb',cytoskeleton:'#a3dfc5',vesicle:'#d8eb98',chloroplast:'#c1f180',vacuole:'#9fddc4',lysosome:'#f0ce84'};
const line=(d,attrs={})=>svg('path',{d,fill:'none','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round',...attrs});
const circle=(cx,cy,r,attrs={})=>svg('circle',{cx,cy,r,...attrs});
const ellipse=(cx,cy,rx,ry,attrs={})=>svg('ellipse',{cx,cy,rx,ry,...attrs});
export function organelle(id){
  const tone=palette[id]??palette.nucleus;
  const g=svg('g',{stroke:tone,'stroke-width':2,fill:tone,'fill-opacity':'.19'});
  const fill=(opacity=.24)=>({fill:tone,'fill-opacity':opacity});
  switch(id){
    case 'nucleus':case 'envelope':
      g.append(ellipse(0,0,35,28,fill(.22)),ellipse(0,0,30,23,{fill:'none','stroke-width':1}),
        line('M-16 -2 Q-4 -21 4 -8 T22 2 M-19 10 Q-6 2 11 13',{opacity:.67}),circle(8,3,7,fill(.65)));
      if(id==='envelope')g.append(...[-125,-70,0,67,154].map(a=>circle(33*Math.cos(a*Math.PI/180),27*Math.sin(a*Math.PI/180),2.7,{fill:'#f5d889',stroke:'none'})));
      break;
    case 'pore':
      g.append(line('M-34 -8 H-12 M12 -8 H34 M-34 8 H-12 M12 8 H34',{stroke:'#d6b7ff'}),ellipse(-9,0,5,14),ellipse(9,0,5,14),line('M0 19 V-18 M-4 -13 L0 -18 L4 -13'));break;
    case 'nucleolus':
      g.append(circle(0,0,21),...Array.from({length:11},(_,i)=>circle((i%4-1.5)*7,(Math.floor(i/4)-1)*8,2,{fill:tone,'fill-opacity':.6})));break;
    case 'chromosome':
      g.append(line('M-14 -24 Q18 4 -14 24 M14 -24 Q-18 4 14 24',{'stroke-width':7}),circle(0,0,3,{fill:'#fff','fill-opacity':.9}));break;
    case 'dna':case 'chromatin':
      for(let x=-32;x<=32;x+=8){const y=12*Math.sin(x/11);g.append(line('M'+x+' '+y+' V'+ -y,{stroke:'#f9dbaa','stroke-width':1.4}))}
      g.append(...[-1,1].map(s=>line(Array.from({length:33},(_,i)=>(i?'L':'M')+(i*2-32)+' '+(s*12*Math.sin((i*2-32)/11))).join(' '))));break;
    case 'nucleoid':
      g.append(line('M-43 4 C-29-32 19 24 31-9 C51-34 -37-26 -34 17 C-22 42 21 -27 43 2 C58 33 -39 31 -43 4',{stroke:tone,'stroke-width':3}));break;
    case 'plasmid':g.append(ellipse(0,0,19,12,{transform:'rotate(-28)',fill:'none','stroke-width':3}),circle(10,-10,2.4,fill(.85)));break;
    case 'mitochondrion':
      g.append(ellipse(0,0,32,14,fill(.30)),line('M-25 2 Q-17-12 -12 0 T0 0 T12 0 T24 1'));break;
    case 'chloroplast':
      g.append(ellipse(0,0,31,16,fill(.32)),ellipse(0,0,26,12,{fill:'none',opacity:.6}),
        ...[-15,0,15].flatMap(x=>[-4,0,4].map(y=>line('M'+(x-4)+' '+y+' h8'))));break;
    case 'er':
      g.append(...[-16,-8,0,8,16].map(y=>line('M-35 '+y+' q14 -8 26 1 t39 -1',{'stroke-width':2.8})),
        ...[-28,-15,0,13,22].map((x,i)=>circle(x,i%2?-13:12,1.8,{fill:tone,'fill-opacity':.8})));break;
    case 'golgi':
      g.append(...[0,1,2,3].map(i=>line('M'+(-29+i*3)+' '+(i*6-10)+' q26 16 '+(58-i*5)+' -6',{'stroke-width':3.3})),circle(30,12,4),circle(18,19,3));break;
    case 'ribosome':
      g.append(ellipse(0,-3,14,8,fill(.6)),ellipse(0,5,10,5,fill(.40)));break;
    case 'flagellum':case 'archaellum':
      g.append(line('M-29 -5 C-9-33 2 29 18 2 S41-3 49 9',{'stroke-width':3}),circle(-28,-6,4,fill(.8)));break;
    case 'cytoskeleton':
      g.append(...['M-29 -17 L27 11','M-33 13 L30 -13','M-19 -25 L26 19','M-5 23 L13 -25'].map(d=>line(d,{opacity:.78})));break;
    case 'vacuole':
      g.append(svg('path',{d:'M-40 1 Q-49-32 -6-28 Q39-41 47-6 Q49 34 8 30 Q-33 42-40 1Z',...fill(.32)}),
        line('M-24-11 Q-6-21 25-16',{opacity:.5}));break;
    case 'cytoplasm':
      g.append(ellipse(0,0,47,24,fill(.22)),...Array.from({length:15},(_,i)=>
        circle(33*Math.cos(i*2.35)*(i%4+1)/4,16*Math.sin(i*2.35),1.3,fill(.64))));break;
    case 'membrane':case 'wall':
      g.append(...[-9,9].flatMap(y=>Array.from({length:9},(_,i)=>{
        const x=i*7-28;return id==='membrane'?append(svg('g'),circle(x,y,2.5),line('M'+x+' '+y+' v'+(-y*.7),{'stroke-width':1})):svg('rect',{x:x-3,y:y-3,width:6,height:6,rx:1});
      })));break;
    default:
      g.append(circle(0,0,12,fill(.34)),circle(-3,-3,3,fill(.75)));
      if(id==='lysosome')g.append(circle(4,4,2,fill(.65)),circle(4,-4,2,fill(.65)));
  }
  return g;
}

// Coordinates refer to the unlabelled source plate and remain fixed between interactions.
const animalArt='art/animal-cell-cutaway.webp';
const animalSites={
  nucleus:[550,543,118,123,-12],envelope:[414,464,24,64,13],pore:[727,336,19,17,0],
  nucleolus:[623,491,60,61,0],chromatin:[661,593,39,26,0],
  er:[822,190,154,64,13],ribosome:[954,273,38,27,0],
  golgi:[1018,493,103,71,-20],lysosome:[1053,653,69,66,0],vesicle:[1122,571,22,22,0],
  mitochondrion:[332,405,41,97,30],cytoplasm:[955,738,69,32,8],
  membrane:[1152,799,35,74,40],cytoskeleton:[822,823,28,21,0]
};
const platePoint=([x,y])=>[34+x*.478,y*.478];
function animalPlate(select){
  const g=svg('g',{transform:'translate(34 0) scale(.478)'});
  g.append(svg('image',{href:animalArt,width:1448,height:1086,'aria-hidden':'true'}));
  for(const [id,[x,y,rx,ry,r]] of Object.entries(animalSites)){
    // Some below-resolution structures are handled in the related card, not labelled as visible here.
    if(['pore','cytoskeleton'].includes(id))continue;
    const target=hot(svg('g',{'data-structure':id,class:'bio-organelle bio-plate-target',
      transform:'translate('+x+' '+y+') rotate('+r+')'}),structures[id][0],()=>select(id));
    target.append(ellipse(0,0,rx,ry,{class:'bio-plate-hit'}));
    g.append(target);
  }
  return g;
}

export function structurePoint(type,id,instance){
  if(type==='animal')return platePoint(animalSites[id]);
  const sites=plates[type].sites;
  const entry=sites[instance]?.[0]===id?sites[instance]:sites.find(([part])=>part===id);
  return stagePoint(type,entry.slice(1,3));
}
export function cellThumbnail(type){
  const animal=type==='animal';
  const s=canvas(animal?'0 0 760 520':'0 0 760 425',cellTypes[type].name,'bio-thumbnail');
  s.append(animal?svg('image',{href:animalArt,x:34,width:692,height:519}):cutaway(type));
  return s;
}
// The map follows the five specific specimens shown here, not all lineages.
const contrasts=[
  ['Где ДНК?',[
    ['nucleoid','ДНК в нуклеоиде без ядерной оболочки.'],
    ['nucleoid','ДНК в нуклеоиде. У многих архей с ней связаны гистоны.'],
    ['nucleus','Основная часть ДНК в ядре. Своя ДНК есть и у митохондрий.'],
    ['nucleus','Основная часть ДНК в ядре. Своя ДНК есть у митохондрий и хлоропластов.'],
    ['nucleus','Основная часть ДНК в ядре. У митохондрий есть свой геном.']
  ]],
  ['Оболочки',[
    ['wall','Снаружи от мембраны видна стенка с пептидогликаном.'],
    ['wall','Показан поверхностный слой из белков. Бактериального пептидогликана нет.'],
    ['membrane','Наружная граница — плазматическая мембрана. Стенки нет.'],
    ['wall','Снаружи от мембраны находится стенка с волокнами целлюлозы.'],
    ['wall','Стенка содержит глюканы и хитин.']
  ]],
  ['Дыхательная цепь',[
    ['membrane','В плазматической мембране. Митохондрий нет.'],
    ['membrane','В мембране этой аэробной археи. Митохондрий нет.'],
    ['mitochondrion','На складках внутренней мембраны митохондрии.'],
    ['mitochondrion','Внутренняя мембрана митохондрии. Хлоропласты выполняют другую работу.'],
    ['mitochondrion','При аэробном дыхании — на внутренней мембране митохондрии.']
  ]],
  ['Синтез белка',[
    ['ribosome','Рибосомы 70S в цитоплазме. Трансляция может начаться ещё во время транскрипции.'],
    ['ribosome','Рибосомы 70S. Некоторые компоненты сходны с эукариотическими.'],
    ['ribosome','Рибосомы 80S в цитозоле, в том числе на шероховатой ЭПР.'],
    ['ribosome','Рибосомы 80S в цитозоле. В хлоропластах и митохондриях есть собственные рибосомы.'],
    ['ribosome','Рибосомы 80S в цитозоле. Как и в других клетках с ядром, мРНК выходит через поры.']
  ]]
];
function compareCells(dialog,visit){
  dialog.open({title:'Сравнение клеток',kicker:'ПЯТЬ ПРИМЕРОВ · МАСШТАБЫ РАЗЛИЧАЮТСЯ',content(){
    const grid=node('div','bio-contrasts');
    const ids=['bacterium','archaeon','animal','plant','fungus'];
    const buttons=contrasts.map(([name],i)=>action(name,()=>paint(i)));
    function paint(index){
      buttons.forEach((b,i)=>pressed(b,i===index));
      grid.replaceChildren(...ids.map((type,i)=>{
        const [part,description]=contrasts[index][1][i];
        const image=cellThumbnail(type);
        const [cx,cy]=structurePoint(type,part);
        image.append(circle(cx,cy,32,{fill:'none',stroke:'#132222','stroke-width':12}),
          circle(cx,cy,32,{fill:'none',stroke:'#ffed93','stroke-width':6}));
        const open=action(cellTypes[type].label,()=>{dialog.close();visit(type,part)});
        image.setAttribute('aria-hidden','true');
        open.prepend(image);
        return append(node('div'),open,node('strong','',structures[part][0]),p(description));
      }));
    }
    paint(0);
    return [controls('Признак сравнения',...buttons),grid,link(...biologySources.cells),link(...biologySources.prok)];
  }});
}

export function createCellLab(modelHost,dialog,jump,course){
  let type='animal',selected=null,zoom=1,selectedTool,scene,stageSVG;
  const delivery=cellDelivery(),energy=cellEnergy();
  if(course)attachPractice(dialog,course,delivery,energy);
  let requestedProcess=null,process;
  let focusLayer=null, engaged=null, opener=null;
  let selectedInstance;
  const visibleIDs=()=>type==='animal'?['membrane','cytoplasm',...Object.keys(animalSites).filter(id=>!['membrane','cytoplasm'].includes(id))]:
    [...new Set(plates[type].sites.map(([id])=>id))];
  function openStructure(which){
    const [title,structure,job,limit]=structures[which];
    dialog.open({title,kicker:'КЛЕТКА · '+cellTypes[type].name,content(){
      const isNucleus=which==='nucleus',isChromatin=which==='chromatin',box=canvas(isNucleus||isChromatin?'0 0 620 285':'0 0 360 155','Модель '+title,'bio-org-detail'+(isNucleus||isChromatin?' bio-nuclear-plate':''));
      const kit=platePaint(box);
      const drawing=detailedOrganelle(which,kit.ink)??organelle(which);
      drawing.setAttribute('transform',isNucleus?'translate(303 142) scale(3.12)':'translate(180 79) scale(2.4)');if(!isChromatin)box.append(drawing);
      if(isNucleus){
        box.setAttribute('viewBox','0 -53 620 392');
        for(const [part,x,y,tx,ty] of [['envelope',192,88,24,-6],['pore',316,54,430,-6],['nucleolus',338,156,461,311],['chromatin',263,153,24,311]]){
          const item=hot(svg('g',{'data-nuclear-structure':part}),structures[part][0],()=>openStructure(part));
          const left=tx<303,end=left?tx+(part==='envelope'?214:134):tx-10,anchor=text(tx,ty,structures[part][0],'bio-cut-label');
          item.append(line('M'+x+' '+y+' L'+(left?x-23:x+23)+' '+(ty-5)+' H'+end,{stroke:'#dbb9e8','stroke-width':1}),
            circle(x,y,13,{fill:'transparent'}),circle(x,y,4,{fill:palette[part],stroke:'#f7edff','stroke-width':1.2}),
            svg('rect',{x:tx-6,y:ty-39,width:left?213:157,height:61,rx:4,fill:'transparent'}),anchor);
          box.append(item);
        }
      }
      if(isChromatin){
        box.setAttribute('viewBox','0 0 430 262');
        box.classList.add('bio-thread');
        const strand='#acdffa';
        box.append(text(18,26,'ДНК вокруг гистонов','bio-cut-label'));
        const centers=[[55,80],[156,68],[262,87],[365,68]];
        let last=[12,94];
        for(const [x,y] of centers){
          box.append(line('M'+last.join(' ')+' Q'+(x-43)+' '+(y-12)+' '+(x-27)+' '+y,{stroke:strand,'stroke-width':3}));
          const core=svg('g',{transform:'translate('+x+' '+y+') rotate(-17)'});
          for(const d of [-5,5])core.append(ellipse(0,d,28,13,{stroke:strand,fill:'none','stroke-width':3}));
          for(const [i,[a,b]] of [[-13,-8],[0,-11],[13,-8],[-14,6],[0,9],[14,6],[-6,-1],[7,1]].entries()){
            core.append(circle(a,b,10,{fill:kit.ink('nucleo'),stroke:i<6?'#c986ac':'#f1bbcf','stroke-width':1}));
          }
          for(const d of [-5,5])core.append(line('M-28 '+d+' C-28 '+(d+18)+' 28 '+(d+18)+' 28 '+d,{stroke:strand,'stroke-width':3}));
          box.append(core);last=[x+26,y-7];
        }
        box.append(line('M391 61 Q418 46 414 103 Q411 127 351 127 H286 V149',{stroke:strand,'stroke-width':3}),
          line('M55 108 V126 H66',{stroke:'#ffe4ad','stroke-width':1.4}),text(73,132,'Нуклеосома','bio-cut-label'));
        const target=hot(svg('g',{'data-chromatin-dna':''}),'Развернуть участок ДНК',()=>openStructure('dna'));
        const dna=organelle('dna');dna.setAttribute('transform','translate(288 192) scale(2.6)');
        target.append(svg('rect',{x:174,y:151,width:228,height:82,rx:14,fill:'#132927',stroke:'#c7c893'}),dna);
        box.append(target,text(18,183,'Участок ДНК','bio-cut-label'),text(18,211,'Развернуть →','bio-cut-label'));
      }
      const content=[box,readout('СТРОЕНИЕ','Из чего состоит',structure),readout('ФУНКЦИЯ','Что делает',job),p(limit),bioHistory(()=>which==='wall'&&type!=='plant'?[type,which]:which)];
      if(which==='wall'&&cellTypes[type].wall)content.splice(2,0,p('В выбранном примере: '+cellTypes[type].wall+'.'));
      const related={
        nucleus:['chromatin','chromosome','dna','envelope','pore','nucleolus'],
        envelope:['pore','nucleus'],pore:['envelope'],nucleolus:['ribosome'],chromatin:['chromosome','dna'],
        chromosome:['dna','chromatin'],nucleoid:['dna'],plasmid:['dna']
      }[which]??[];
      const buttons=related.map(id=>action(structures[id][0],()=>openStructure(id)));
      if(['nucleus','chromatin','chromosome','dna','nucleoid'].includes(which))buttons.push(action('К ДНК и репликации →',()=>{jump('molecule','replication',dialog.suspend())}));
      if(which==='ribosome')buttons.push(action('К трансляции →',()=>{jump('molecule','translation',dialog.suspend())}));
      const study=earthShortcut(action('Исследовать в «Земле»',null),type,which);
      if(study)buttons.push(study);
      if(which==='dna')content.splice(1,0,...dnaFragment(box));
      if(buttons.length)content.push(controls('Связанные структуры и процессы',...buttons));
      content.push(link(...biologySources[which==='dna'?'dna':['nucleoid','plasmid','archaellum','flagellum'].includes(which)?'prok':'cells']));
      return content;
    }});
  }
  function closeReadout(restore=false){
    engaged=null;
    select(null,false);
    if(restore&&opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
  }
  modelHost.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&selectedTool&&!selectedTool.hidden){
      event.preventDefault();event.stopPropagation();closeReadout(true);
    }
  });
  function select(id,open=true,instance){
    if(open||!id)selectedInstance=instance;
    if(open&&id!==selected)opener=document.activeElement;
    selected=id;
    for(const n of modelHost.querySelectorAll('[data-structure]')){
      const active=n.dataset.structure===id&&(selectedInstance==null||!n.hasAttribute("data-instance")||Number(n.dataset.instance)===selectedInstance);n.classList.toggle('is-chosen',active);pressed(n,active);
    }
    if(selectedTool){
      selectedTool.hidden=!id;
      if(id){
        const close=action('×',()=>closeReadout(true));close.classList.add('bio-card-close');
        close.setAttribute('aria-label','Закрыть подсказку о структуре');
        selectedTool.replaceChildren(append(node('div','bio-card-heading'),node('h3','',structures[id][0]),close),
          p(structures[id][2]),action('Открыть карточку →',()=>openStructure(id)));
      }else selectedTool.replaceChildren();
    }
    if(id&&focusLayer&&!(type==='animal'&&['pore','cytoskeleton'].includes(id))){
      const animal=type==='animal',center=animal?260:212;
      const [sx,sy]=structurePoint(type,id,selectedInstance);
      const x=380+(sx-380)*zoom,y=center+(sy-center)*zoom;
      const left=x<385,tx=left?16:744,tip=left?75:685,knee=left?124:639,ty=Math.max(68,Math.min(animal?454:354,y+25));
      const mark=text(tx,ty-6,structures[id][0],'bio-cut-label');mark.setAttribute('text-anchor',left?'start':'end');
      focusLayer.replaceChildren(line('M'+x+' '+y+' L'+knee+' '+ty+' H'+tip,{stroke:'#fae4a4','stroke-width':1,'stroke-dasharray':'3 2'}),
        circle(x,y,4,{fill:'#f8eab6',stroke:'#273424','stroke-width':1}),mark);
    }else if(focusLayer)focusLayer.replaceChildren();
    if(open&&engaged===id)openStructure(id);
    if(open)engaged=id;
  }
  function draw(){
    const config=cellTypes[type],animal=type==='animal',center=animal?260:212;
    const svgModel=canvas(animal?'0 0 760 520':'0 0 760 425',config.name,'bio-full-cell'+(animal?' bio-mammal-plate':''));
    stageSVG=svgModel;
    const transform=()=> 'translate(380 '+center+') scale('+zoom+') translate(-380 '+(-center)+')';
    scene=svg('g',{transform:transform()});
    if(animal){
      const plate=animalPlate(select);
      plate.append(delivery.layer);
      scene.append(plate);
    }
    else{
      svgModel.classList.add('bio-atlas-plate');
      scene.append(cutaway(type,select));
    }
    scene.append(energy.layer);
    focusLayer=svg('g',{'aria-hidden':'true','pointer-events':'none'});

    const plateTitle=text(23,29,config.name.toUpperCase(),'bio-plate-caption');
    const plateHint=text(737,animal?503:403,'УЧЕБНЫЙ РАЗРЕЗ · НЕ В МАСШТАБЕ','bio-plate-caption');
    plateHint.setAttribute('text-anchor','end');
    svgModel.append(scene,focusLayer,plateTitle,plateHint);
    const types=Object.entries(cellTypes).map(([id,t])=>{
      const b=action(t.label,()=>{choose(id);modelHost.querySelector('[data-cell-type="'+id+'"]')?.focus()});
      b.dataset.cellType=id;pressed(b,id===type);return b;
    });
    const setZoom=step=>{
      zoom=Math.max(1,Math.min(1.65,zoom+step));
      scene.setAttribute('transform',transform());
      zoomStatus.textContent=Math.round(zoom*100)+'%';select(selected,false);
    };
    const zoomStatus=node('output','ex-scale',Math.round(zoom*100)+'%');
    const strip=controls('Структуры клетки',...visibleIDs().map(id=>{
      const b=action(structures[id][0],()=>select(id));b.dataset.structure=id;return b;
    }));
    selectedTool=node('aside','ex-readout bio-cell-overlay');selectedTool.setAttribute('aria-label','Выбранная структура');
    const stage=append(node('div','bio-cell-stage'),svgModel,selectedTool);
    const compare=action('Сравнить клетки',()=>{
      energy.pause();delivery.pause();
      compareCells(dialog,(next,part)=>{
        choose(next);selectedInstance=undefined;select(part);
      });
    });
    const toolbar=append(node('div','bio-cell-toolbar'),controls('Тип клетки',...types),compare,
      controls('Масштаб разреза',action('− Отдалить',()=>setZoom(-.2)),zoomStatus,action('+ Приблизить',()=>setZoom(.2)),
        action('Сброс масштаба',()=>setZoom(1-zoom))));
    const alternative=node('section','bio-process-alternative');alternative.hidden=true;
    const deliveryButton=action('Синтез и доставка фермента',()=>setProcess(requestedProcess==='delivery'?null:'delivery'));
    const energyButton=action('Энергетический обмен',()=>setProcess(requestedProcess==='energy'?null:'energy'));
    function setProcess(next){
      modelHost.classList.toggle('bio-route-active',animal&&next==='delivery');
      delivery.close();energy.close();alternative.hidden=true;closeReadout();requestedProcess=next;
      if(next==='energy')energy.open(type);
      if(next==='delivery'){
        if(animal){
          delivery.open();
          requestAnimationFrame(()=>{if(!delivery.panel.hidden)modelHost.scrollIntoView({block:'start'});});
        }
        else{
          const euk=type==='fungus'||type==='plant';
          const explanation=euk?'У этой клетки есть ядро, ЭПР и аппарат Гольджи. Многие расщепляющие ферменты доставляются в вакуоль. У таких грузов иные сигналы сортировки; показанный для животной клетки маршрут с маннозо-6-фосфатом сюда переносить нельзя.':'У этой клетки нет ядра, аппарата Гольджи и лизосом. Синтез белков идёт на рибосомах в цитоплазме. Здесь можно рассмотреть рибосому, а полный маршрут фермента проследить в животной клетке.';
          alternative.replaceChildren(node('h3','',euk?'Литическая вакуоль':'Белок без лизосомного маршрута'),p(explanation),
            controls('Сравнить маршруты',action(euk?'Рассмотреть вакуоль':'Рассмотреть рибосому',()=>openStructure(euk?'vacuole':'ribosome')),
              action('Проследить путь в животной клетке',()=>{requestedProcess='delivery';choose('animal')})));
          alternative.hidden=false;
        }
      }
      pressed(energyButton,next==='energy');pressed(deliveryButton,next==='delivery');
    }
    process=next=>{
      setProcess(next);
      if(next==='energy')requestAnimationFrame(()=>energy.panel.scrollIntoView({block:'start'}));
    };
    delivery.panel.querySelector('.bio-delivery-footer .bio-route-exit')?.remove();
    const exitRoute=action('Закрыть маршрут',()=>{setProcess(null);deliveryButton.focus()});
    exitRoute.classList.add('bio-route-exit');delivery.panel.querySelector('.bio-delivery-footer').append(exitRoute);
    toolbar.append(controls('Процессы клетки',energyButton,deliveryButton));
    const index=append(node('details','bio-cell-index'),node('summary','','Указатель структур'),strip);
    const history=bioHistory(()=>selected?[selected,type]:type);
    const hint=p((plates[type]?.caption??'')+' Нажми на структуру, чтобы рассмотреть её. Размеры условны.');
    modelHost.classList.remove("bio-route-active");
    modelHost.replaceChildren(stage,toolbar,energy.panel,...(animal?[delivery.panel]:[alternative]),append(node('div','bio-cell-footnote'),hint,history,index));
    if(requestedProcess)setProcess(requestedProcess);
    else{pressed(energyButton,false);pressed(deliveryButton,false);}
    select(selected,false);
  }
  function choose(id){
    if(type!==id||!stageSVG){delivery.close();energy.close();type=id;zoom=1;engaged=null;selected=null;opener=null;draw()}
  }
  return {choose,draw,openStructure,process:id=>process(id),thumbnail:cellThumbnail,pause(){delivery.pause();energy.pause()}};
}
