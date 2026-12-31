import {isMesophyll} from '../../shared/cells/cell-paths.js';
import {lensRect,updateWindow} from './scope-window.js';
import * as T from '../../engine/three.module.min.js';
import {cells,parts,animal,siteOf,attachPart,hasPart,correspondingPart,defaultPart,geneticParts,cellPaths,pathwaysForPart} from '../../shared/cells/models.js';
import {routeFor} from './route.js';
import {mountScope} from './microscope-ui.js';
import {envelopes} from '../../shared/cells/envelopes.js';
import {gate,entry,sectionDepth,maxDepth} from './surface-flight.js';
import {clock} from '../../shared/cells/optics.js';
import {advanceTransport} from './bilayer.js';
import {measureEnvelope} from './scope-pick.js';
import {normalized} from '../../shared/cells/education.js';
import {observation,scaleBar,openingHeight} from './observation.js';
import {frameBudget} from '../../shared/cells/render-budget.js';

const {clamp,lerp}=T.MathUtils;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const studying=d=>!!(d.path||d.gene||d.molecule||d.research);
const individual=d=>!!d.part&&d.part!=='membrane';
const hostOf=d=>cells.get(d.cell);
const material={hemoglobin:['oxygen','Молекула O₂'],proteinwall:['asparagine','Аспарагин'],glycanwall:['glcnac','Аминосахар']};
const goal=d=>material[d.part]?{...d,molecule:material[d.part][0]}:geneticParts.includes(d.part)?{...d,gene:d.part==='chromosome'?'inheritance':'dna'}:
 {...d,path:pathwaysForPart[d.part]??hostOf(d).path??cellPaths[d.cell]??'atp',step:d.part==='plantwall'?1:0};
const room=d=>studying(d)?'study':individual(d)?'studio':'living';
const layerOf=({cell,part})=>({cell,part});
function parentOf(d){
 const {cell,part,path,gene,molecule,bond}=d;
 if(bond!=null)return {...d,bond:undefined};
 if(molecule)return {...d,molecule:undefined};
 if(gene||path)return {cell,part};
 if(part==='chromatin')return {cell,part:'nucleus'};
 if(part)return {cell}
}
export function createMicroscope(host,links){
 const root=mountScope(host),$=selector=>root.querySelector(selector);
 const shell=$('.scope'),canvas=$('#living'),snapshot=$('#transition'),range=$('#depth');
 const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',preserveDrawingBuffer:true});
 renderer.localClippingEnabled=true;
 renderer.setClearColor(0x161b30);
 const gl=renderer.getContext();
 const performanceBudget=frameBudget();
 let submitted=0,resolution=1,detail=0,gestureUntil=0,resizePending=true;
 const scene=observation(root,renderer,openPart);
 const buttons=[...root.querySelectorAll('#cell-controls nav button:not(#envelope)')];
 const layers=$('#wall-layers'),wallButton=$('#envelope');
 let wallTags=true;
 const mix=$('#composition'),slice=$('#cell-plane'),type=$('#cell-type'),count=$('#count');
 const returnLight=$('#path-location');
 const center=new T.Vector2(),scroll={pending:0,x:0,y:0};
 const points=new Map();
 let state={cell:animal},visible=false,ready=false,serial=0,loading=false;
 let running=!reduced,stamp=0,dirty=true,frame=0,fence=null,blockedUntil=0;
 let studio,studioID,studioHost,study,lab,tags=false,tour,siteOrigin,position=null,environment=normalized(),processRate=1;
 // A guided flight drives the ordinary depth rail, organelle lens and
 // reaction picker. A manual gesture leaves those tools in the user's hands.
 const specimen=document.querySelector('main');
 const follow=$('#wheat-follow');
 let guide=null;
 // Preserve the microscope pose when following a measurement into a
 // different experiment. The ordinary cell back path stays independent.
 const researchTrail=[];
 let returningStudy;
 function followWheat(autoplay){
  guide={water:specimen.dataset.voyage==='water',labelCarbon:specimen.dataset.isotope==='13C',elapsed:0,auto:autoplay};
  running=autoplay;play();navigation()
 }
 function releaseGuide(){
  guide=null;follow.hidden=true;
  if(specimen)delete specimen.dataset.voyagePhase
 }
 function followLabel(){
  if(!guide||state.cell!=='syria'||scene.partner||tour||view||studying(state))return '';
  if(state.part==='chloroplast')return guide.water?'К фотосистеме II':'К Рубиско';
  if(individual(state))return '';
  if(depth<-.4)return 'К одной клетке';
  if(depth<6.16)return 'К клеточной стенке';
  if(depth<7.38)return guide.water?'Через аквапорин':'Через мембрану';
  return 'К хлоропласту'
 }
 function syncFollow(){
  const label=followLabel();
  follow.hidden=!label;
  if(!label)return;
  const target=(guide.water?'H₂O':guide.labelCarbon?'¹³CO₂':'CO₂')+' · '+label;
  if(follow.textContent!==target)follow.textContent=target;
  $('#closer').hidden=true
 }
 function wheatReaction(light){
  guide.elapsed=0;
  position={optical:true,field:studio.field};
  return links.visit({cell:'syria',part:'chloroplast',path:light?'light':'calvin',step:0,...(light?{}:{trace:27})})
 }
 function enterChloroplast(){
  guide.elapsed=0;
  const chloroplast=scene.labels.list.filter(p=>p.part==='chloroplast').sort((a,b)=>b.radius-a.radius)[0];
  openPart('chloroplast',chloroplast,true)
 }
 follow.onclick=()=>{
  if(loading||!followLabel())return;
  guide.elapsed=0;
  if(state.part==='chloroplast')return wheatReaction(guide.water);
  if(depth>=7.38)return enterChloroplast();
  const dest=depth<-.4?0:depth<6.16?sectionDepth:entry+.31;
  if(guide.auto&&depth>=6.16)guide.elapsed=8;
  if(reduced){magnify(dest-depth);syncFollow()}
  else shift(dest-depth)
 };
 function guideFrame(dt){
  if(!guide?.auto||!running||loading||!visible||scene.partner||tour||lab?.open||!mix.hidden||view||scroll.pending||state.cell!=='syria')return;
  if(studying(state))return;
  if(state.part==='chloroplast'){
   guide.elapsed+=dt;
   if(guide.water&&guide.elapsed>1.3&&studio.field>125)studio.zoom(Math.min(Math.log(studio.field/125),dt*.68));
   if(guide.elapsed>(guide.water?9:4.7))wheatReaction(guide.water);
   return
  }
  if(individual(state))return;
  if(depth<sectionDepth-.001){
   magnify(Math.min(dt*.94,sectionDepth-depth));return
  }
  guide.elapsed+=dt;
  const u=Math.min(1,guide.elapsed/8);
  specimen.dataset.voyagePhase=String(u);
  const k=T.MathUtils.smoothstep(u,.26,.56)*T.MathUtils.smoothstep(1-u,.08,.23);
  const aim=sectionDepth+.48*k+T.MathUtils.smoothstep(guide.elapsed,8,11)*(entry+.31-sectionDepth);
  if(guide.elapsed<=11.1)magnify(aim-depth);
  if(guide.elapsed>=12.6)enterChloroplast()
 }
 function explore(){
  if(guide){guide.auto=false;guide.elapsed=0;delete specimen.dataset.voyagePhase}
 }
 shell.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#wheat-follow,#play'))explore()
 },true);
 shell.addEventListener('wheel',explore,true);
 // A route identifies the specimen. A bookmark also remembers the exact
 // pose of its parent when the user followed it through the lens.
 const parentFrames=new Map();
 const previousView=()=>parentFrames.get(routeFor(state))?.via??parentOf(state);
 let depth=0,view=0,yaw=0,pitch=0,a=0,b=0;
 const mode=()=>room(state);
 const flying=()=>!view&&!scene.partner&&depth>gate;
 const context=()=>tour?.state??{...state};
 const dirtyNow=()=>dirty=true;
 const setPath=()=>{if(visible)links.setPath(routeFor(context()))};
 function pauseIfInspecting(){if(mode()==='studio'){running=false;play()}}
 function play(){
  const btn=$('#play');
  btn.textContent=running?'Ⅱ':'▷';btn.title=running?'Приостановить движение':'Возобновить движение';
  btn.setAttribute('aria-label',btn.title);
  study?.pause(!running);
  const labButton=$("#notebook .lab-play");
  if(labButton)labButton.textContent=running?"Пауза":"Наблюдать"
 }
 function panel(on){
  if(on)lab?.close();
  mix.hidden=!on;$('#mix').setAttribute('aria-expanded',on)
 }
 function depthLimit(){return scene.partner?gate:view<0?6.5:maxDepth(state.cell)}
 const atWall=()=>mode()==='living'&&flying()&&depth>=6.16&&depth<7.38&&!!envelopes[state.cell];
 function drawLayers(){
  if(!atWall()||!wallTags||tour){layers.hidden=true;return}
  if(layers.dataset.host!==state.cell){
   layers.dataset.host=state.cell;
   const layersNM=[...envelopes[state.cell].layers,['Плазмалемма',0,'#a2e8ff']];
   layers.replaceChildren(...layersNM.map(([label,height,color])=>{
    const span=document.createElement('span');
    span.textContent=label;span.dataset.height=height;
    span.style.setProperty('--ink',color);
    return span
   }))
  }
  layers.hidden=false;
  for(const tag of layers.children){
   const y=scene.model.flight.layerY(Number(tag.dataset.height));
   tag.hidden=!(y>.1&&y<.83);
   if(!tag.hidden)tag.style.top=(y*100).toFixed(2)+'%'
  }
 }
 function slider(){
  range.max=depthLimit();
  range.setAttribute('aria-label',view<0?'Увеличение среза':'Погружение в клетку');
  range.value=depth;
  $('#cut-label').hidden=view!==-1;
  const section=atWall();
  buttons.forEach((b,i)=>b.setAttribute('aria-current',!section&&view===-i));
  wallButton.setAttribute('aria-current',section);
  const near=depth>gate&&depth<entry&&!view;
  $('#flight-help').hidden=!near;
  if(near)$('#flight-help').textContent=depth>6.2?'Продолжайте приближать, чтобы войти в цитоплазму':'Тяните для поворота · Для сдвига используйте Shift или два пальца';
  $('#population').hidden=false;
  if(depth<-.4&&!view&&!scene.partner){
   $('#flight-help').hidden=false;
   $('#flight-help').textContent='Выберите клетку в поле или продолжайте приближать'
  }
  if(section)$('#flight-help').textContent=(isMesophyll(state.cell)||state.cell==='australia')?
   'Внутренний участок стенки · Приблизьте канал для входа в клетку':'Приблизьте канал, чтобы войти в цитоплазму';
  $('#tags').disabled=near&&!section;
  $('#tags').setAttribute('aria-pressed',section?wallTags:tags);
  range.setAttribute('aria-valuetext',depth<-.4?'Группа клеток':section?'Стенка и мембрана':near?'Мембрана':flying()?'Цитоплазма':view?'Срез':'Клетка')
 }
 function dive(value){
  const was=depth;
  depth=clamp(value,Number(range.min),Number(range.max));
  const bound=.5*Math.max(0,Math.exp(depth*.77)-1);
  center.clampScalar(-bound,bound);
  if(!flying())scene.model?.flight.release();
  if(mode()==='living'){
   const part=flying()&&depth<entry?'membrane':undefined;
   if(part!==state.part){
    state={cell:state.cell,part};setPath();navigation();lab?.sync()
   }
   if((was<-.4)!==(depth<-.4)||(was>=entry)!==(depth>=entry))navigation()
  }
  slider();if(guide)syncFollow();dirty=true
 }
 function choose(cut,value=0){
  scroll.pending=0;view=cut;center.set(0,0);focused=null;hover.x=hover.y=null;
  range.max=depthLimit();
  dive(value);navigation()
 }
 function defaultPose(field=false){
  const h=hostOf(state);
  scene.model?.field.reset();
  a=yaw=h.id==='erythrocyte'?-.43:h.human?-.11:0;
  b=pitch=h.id==='erythrocyte'?.72:h.human?.17:0;
  slice.value=h.human?0:-64;
  scene.model?.flight.release();
  choose(0,field?-1.85:0)
 }
 function magnify(step,x=lensRect.width*.5,y=lensRect.height*.5){
  const next=clamp(depth+step,Number(range.min),Number(range.max));
  const limit=!view&&!scene.partner?gate:Infinity;
  const flight=scene.model.flight;
  if(next>limit&&depth<=limit)flight.point(x,y);
  if(limit===gate&&Math.max(next,depth)>=entry)flight.magnify(depth,next,x,y);
  const ratio=Math.exp((Math.min(next,limit)-Math.min(depth,limit))*.77);
  if(scene.partner){x=lensRect.width/2;y=lensRect.height/2}
  center.x+=(center.x+x/lensRect.width-.5)*(ratio-1);
  center.y+=(center.y+y/lensRect.height-.5)*(ratio-1);
  dive(next)
 }
 const hover={x:null,y:null};
 let focused;
 const lookingIn=()=>!scene.partner&&mode()==='living'&&(flying()&&depth>=entry||view<0&&depth>.3);
 function probe(x,y){
  const px=x??lensRect.width/2,py=y??lensRect.height/2;
  const hit=scene.labels.trace(px,py);
  if(hit)return hit;
  if(state.cell==='erythrocyte')return;
  const pin=scene.labels.pick(px,py,12);
  if(pin&&pin.part!=='membrane'&&Math.hypot(pin.x-px,pin.y-py)<Math.max(14,.55*pin.radius))return pin
 }
 const cytosol=cell=>({cell,path:cell==='erythrocyte'?'bicarbonate':cells.get(cell).archaea?'atp':'glycolysis'});
 function track(){
  if(!lookingIn()){focused=null;return}
  focused=probe(hover.x,hover.y);
  const title=focused?parts[focused.part][0]:'Цитозоль';
  const btn=$('#closer');
  if(btn.textContent!==title)btn.textContent=title;
  btn.hidden=false
 }
 function advance(x,y,optical=false){
  if(studying(state))return study.advance();
  if(scene.partner)return pair(null);
  if(individual(state)){
   if(state.part==='er'){
    const site=studio.attachment(x,y,optical?.22:.6);
    if(site||!optical){
     position={...site,via:state,optical:true,field:studio.field};
     return links.visit(attachPart(state.cell,'ribosome'))
    }
   }
   const next=state.part==='nucleus'?attachPart(state.cell,'chromatin'):goal(state);
   const complex=studio.energy();
   if(optical||complex){
    const spot=complex&&!complex.clipped?complex:studio.oxygen(x,y)??studio.filament(x,y)??{x,y};
    position={...spot,optical:true,height:lensRect.height,field:spot.field??studio.field};
   }
   return links.visit(next)
  }
  if(depth<-.4){shift(-depth);return}
  if(flying()&&depth<entry){shift(entry+.24-depth);return}
  if(lookingIn()){
   const picked=x==null?focused:probe(x,y);
   if(picked)return openPart(picked.part,picked,optical);
   return links.visit(cytosol(state.cell))
  }
  openPart(defaultPart(hostOf(state)))
 }
 function shift(delta,x=lensRect.width/2,y=lensRect.height/2,instant=false){
  if(loading||!ready||!delta)return;
  gestureUntil=performance.now()+175;
  const inward=delta>0;
  if(instant)scroll.pending=0;
  if(studying(state))return study.zoom(delta,x,y);
  if(individual(state)){
   if(studio.turntable)pauseIfInspecting();
   if(studio.zoomFactor<=studio.minimum+.001&&!inward)return up(true);
   if(studio.zoomFactor>=studio.limit-.001&&inward){
    studio.selectComplex(x,y,true);
    if(studio.zoomFactor>=studio.limit-.001)return advance(x,y,true)
   }
   studio.zoom(delta,x,y);return
  }
  if(depth<=Number(range.min)+.0001&&!inward&&!scene.partner){
   if(view)choose(0,Number(range.min));
   else up(true);
   return
  }
  hover.x=x;hover.y=y;
  if(inward&&depth<-.62&&!scroll.pending&&scene.model.field.canPick(depth))scene.chooseNeighbor(x,y,depth);
  if(inward&&!scene.partner){
   if(depth>=Number(range.max)-.0001)return advance(x,y,true);
   // A clearly framed organelle becomes the next view before its surface
   // fills the frame. Small structures remain selectable at greater depth.
   if((view?depth>1.3:depth>entry+.13)&&focused&&(focused.reach??focused.radius)>.29*Math.min(lensRect.width,lensRect.height)){
    const aimed=probe(x,y);
    if(aimed?.part===focused.part&&(!aimed.globin||aimed.index===focused.index))return openPart(aimed.part,aimed,true)
   }
  }
  if(reduced||instant){magnify(delta,x,y);return}
  scroll.x=x;scroll.y=y;
  scroll.pending=clamp(scroll.pending+delta,Number(range.min)-depth,Number(range.max)-depth)
 }
 function holidayLens(stop){
  if(!ready||loading||!visible||!['forest','ocean','australia','taiga','magadi'].includes(state.cell))return;
  const organelle=state.cell==='forest'?'chloroplast':state.cell==='taiga'?'smallribosome':'carboxysome';
  if(mode()==='living'&&state.cell==='magadi')return {
   zoom:Math.exp(depth*.77),
   limit:Math.exp((state.part==='membrane'?Math.max(depth,entry-.34):entry-1.73)*.77),
   magnify:log=>magnify(log/.77),
   enter:()=>state.part==='membrane'?
    links.visit({cell:'magadi',part:'membrane',molecule:'archaeol'}):openPart('membrane',undefined,true)
  };
  if(mode()==='living'){
   const pin=state.cell==='australia'?undefined:scene.labels.list.find(d=>d.part===organelle);
   return {
    zoom:Math.exp(depth*.77),limit:Math.exp((stop==='channel'?entry-1.73:entry+.38)*.77),
    magnify:log=>magnify(log/.77,depth<gate?pin?.x:undefined,depth<gate?pin?.y:undefined),
    enter:()=>{
     if(state.cell==='australia'){
      position={x:lensRect.width*.5,y:lensRect.height*.5,optical:true,field:Number($('#scale').dataset.nm)};
      return links.visit({cell:'australia',molecule:'fungal-luciferin'});
     }
     return openPart(organelle,pin,true);
    }
   }
  }
  if(mode()==='studio'&&state.cell==='taiga'&&state.part==='smallribosome')return {
   zoom:studio.zoomFactor,limit:Math.max(studio.zoomFactor,1.5),
   magnify:log=>studio.zoom(log)
  };
  if(mode()==='studio'&&state.part==='carboxysome')return {
   zoom:studio.zoomFactor,limit:Math.max(studio.zoomFactor,stop==='shell'?1.65:3.5),
   magnify:log=>studio.zoom(log),
   section:()=>studio.inspect('slice'),
   enter:()=>advance(undefined,undefined,true)
  };
  if(mode()==='studio'&&state.part===organelle)return {
   zoom:studio.zoomFactor,limit:Math.max(studio.zoomFactor,studio.zoomFactor*studio.field/115),
   magnify:log=>studio.zoom(log),
   enter:()=>{if(studio.energy()){advance(undefined,undefined,true);return true}return false}
  }
  if(mode()==='study')return study.holidayLens();
 }
 function up(retreat=false){
  if(lab?.open){lab.close();return}
  if(!mix.hidden){panel(false);return}
  if(state.research&&study?.out())return;
  const last=researchTrail.at(-1);
  if(last&&(state.research||last.child===routeFor(state))){
   returningStudy=researchTrail.pop();
   return links.visit(returningStudy.dest)
  }
  if(state.research)return links.exit(false,retreat);
  if(tour)return tour.return();
  if(siteOrigin&&routeFor(state)===siteOrigin.key)return links.visit(siteOrigin.dest);
  if(scene.partner){pair(null);return}
  const prev=previousView();
  if(prev){
   const frame=parentFrames.get(routeFor(state));
   if(frame&&frame.key===routeFor(prev))position={...frame,returning:true};
   return links.visit(prev)
  }
  if(!retreat&&(view||depth>0)){defaultPose();return}
  links.exit(false,retreat,siteOf(state.cell))
 }
 function openPart(id,anchor,optical=false){
  if(id==='cytosol'&&tour)return tour.return();
  if(!Object.hasOwn(parts,id))return;
  position=anchor??scene.labels.list.find(d=>d.part===id);
  if(position&&optical)position={...measureEnvelope(position,lensRect.width,lensRect.height),optical:true,field:position.field??Number($('#scale').dataset.nm)};
  links.visit(attachPart(state.cell,id))
 }
 function toggleTags(force){
  if(atWall()&&force==null){wallTags=!wallTags;slider();dirty=true;return}
  tags=force??!tags;
  $('#tags').setAttribute('aria-pressed',tags);dirty=true
 }
 function pan(dx,dy){
  hover.x=hover.y=null;
  if(flying())scene.model.flight.pan(dx,dy,depth);
  else{
   center.x-=dx/lensRect.width;center.y-=dy/lensRect.height;
   dive(depth)
  }
  dirty=true
 }
 function rotate(dx,dy){
  hover.x=hover.y=null;
  if(flying())scene.model.flight.rotate(dx,dy,depth);
  else{
   const k=Math.exp(-.44*Math.max(0,depth));
   yaw+=5*dx/lensRect.width*k;pitch=clamp(pitch+3*dy/lensRect.height*k,-Math.PI,Math.PI)
  }
  dirty=true
 }
 function turn(dx,dy,slide=false){
  if(studying(state))return study.turn(dx,dy,slide);
  if(individual(state))return slide?studio.pan(dx,dy):studio.turn(dx,dy);
  if(slide)pan(dx,dy);else rotate(dx,dy)
 }
 function navigation(){
  const h=hostOf(state),part=state.part;
  const selected=part&&parts[part];
  type.value=state.cell;
  $('#trail-cell span').textContent=state.research?'Мягкая пшеница':h.name;
  type.title=h.name;
  const button=$('#part-type'),topic=$('#topic-type');
  button.textContent=state.research?'Исследования':selected?selected[0]:'Структуры';
  button.dataset.short=({er:'ЭПС',golgi:'Аппарат Гольджи',thylakoid:'Тилакоиды',filament:'Филамент',vesicle:'Везикула',membrane:'Мембрана',microtubule:'Микротрубочка'})[part]??button.textContent;
  button.title=state.research?'Исследования пшеницы':selected?selected[0]+' · выбрать другую структуру':'Органеллы и другие структуры';
  topic.textContent=studying(state)?study?.title||'Процессы':'Процессы';
  topic.dataset.short=state.research?'Опыт':state.molecule?'Молекулы':state.gene?'Генетика':'Процессы';
  topic.title=state.research?topic.textContent:'Биохимия, генетика и молекулы';
  for(const [item,current] of [[type,!part&&!studying(state)],[button,!!part&&!studying(state)],[topic,studying(state)]]){
   item.setAttribute('aria-current',current)
  }
  canvas.setAttribute('aria-label',(studying(state)?topic.textContent:selected?selected[0]:h.name)+' в 3D. Тяните для вращения, приближайте колёсиком или разведите два пальца.');
  $('#rail').hidden=studying(state)||!!scene.partner;
  $('#investigate').hidden=state.cell!=='syria'||!!tour||!!part&&part!=='chloroplast';
  $('#investigate').textContent=part?'Исследователь':'Свет в листе';
  wallButton.hidden=!envelopes[state.cell]||mode()!=='living'||!!scene.partner||!!tour;
  if(mode()!=='living')layers.hidden=true;
  $('#organelle-ribosomes').hidden=mode()!=='studio'||!['chloroplast','mito'].includes(part);
  $('#tags').hidden=!!scene.partner;
  $('#true-scale').hidden=!scene.partner;
  $('#pair').hidden=mode()!=='living'||!!part;
  const deeper=$('#closer');
  const main=defaultPart(h);
  deeper.hidden=individual(state)&&!['nucleus','er'].includes(part);
  deeper.textContent=part==='er'?'Рибосома 80S':part==='nucleus'?'Хроматин':depth<-.4?'К одной клетке':part==='membrane'?'В цитоплазму':parts[main][0];
  const target=goal(layerOf(state));
  const processName=({respiration:'Дыхательная цепь',light:'Световые реакции',transport:'Транспорт',hydrolysis:'Гидролиз',
   secretion:'Секреция',translation:'Синтез белка',peroxide:'Каталаза',atp:'Обмен АТФ',lipolysis:'Липолиз'})[target.path];
  $('#process').textContent=tour?'К реакции':material[part]?.[1]??(target.gene?'Генетика':
   ({cellulose:'Синтез целлюлозы',chitin:'Синтез хитина',flagmotor:'Поток протонов'})[target.path]??(part&&processName?processName:'Биохимия'));
  $('#up').title=tour?'К реакции':siteOrigin&&routeFor(state)===siteOrigin.key?'К пути в клетке':scene.partner?'Завершить сравнение':studying(state)||part?'На уровень выше':depth>0||view?'К клетке':'К месту наблюдения';
  $('#up').setAttribute('aria-label',$('#up').title);
  shell.dataset.mode=mode();
  shell.classList.toggle('studio',mode()==='studio');
  shell.classList.toggle('reading',studying(state));
  shell.classList.toggle('comparing',!!scene.partner);
  $('#scale').hidden=studying(state)&&!study?.usesScale;
  $('#film-scale').hidden=true;
  $('#scale-two').hidden=!scene.partner;
  $('#study').hidden=!studying(state);
  syncFollow();
  if(lab?.open)resize(true)
 }
 function resize(reframe=false){
  const changed=updateWindow(shell,$('#notebook'),$('#trail'));
  if(!changed&&reframe===true)return;
  if(changed){
   scroll.pending=0;points.clear();
   hover.x=hover.y=focused=null
  }
  resizePending=true;
  studio?.invalidate();study?.resize();dirty=true
 }
 // Resizing the drawing buffer erases the previous image. Keep it until
 // the GPU is ready for the first frame at the new size, including while
 // a gesture changes the resolution more than once.
 function prepareBuffer(){
  if(!resizePending)return;
  const w=lensRect.width,h=lensRect.height;
  const k=Math.min(devicePixelRatio,1.7,Math.sqrt(2350000/(w*h)))*resolution;
  const width=Math.max(1,Math.floor(w*k)),height=Math.max(1,Math.floor(h*k));
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
  scene.resetViewport();resizePending=false
 }
 function pair(w){
  scene.pair(w);
  if(w){
   clearLocation();
   if(depth>gate)choose(view);
   const main=$('#compare-bar span');
   main.textContent=hostOf(state).name;
   const other=$('#swap');other.textContent=w.host.name;
   other.title='Сменить вторую клетку';
   $('#pair').setAttribute('aria-pressed','true')
  }else $('#pair').setAttribute('aria-pressed','false');
  slider();navigation();dirty=true
 }
 async function compare(id){
  if(!cells.has(id)||id===state.cell)return;
  const request=++serial;
  $('#notice').textContent='Готовим сравнение…';$('#notice').hidden=false;
  try{
   const model=await scene.load(id);
   if(request!==serial)return;
   if(mode()!=='living')await open({cell:state.cell});
   pair(model)
  }finally{$('#notice').hidden=true}
 }
 const reload=()=>{navigation();setPath();lab?.sync()};
 const access={
  wheat:()=>state.cell==='syria'?guide:null,
  context,reframe:()=>resize(true),visit:dest=>links.visit(dest),search:links.search,back:up,
  follow(dest,spot){position={...spot,optical:true};links.visit(dest)},
  setState(d,keepPanel){state=d;if(keepPanel)setPath();else reload()},
  ruler:(...args)=>scaleBar($('#scale'))(...args),
  get active(){return running},get root(){return root},get model(){return scene.model},
  get depth(){return depth},get view(){return view},get count(){return count.valueAsNumber},
  get density(){return $('#density').valueAsNumber},
  setPopulation(n,level){
   if(n!=null){count.value=n;count.oninput()}
   if(level!=null){const density=$('#density');density.value=level;density.oninput()}
   if(n>1&&mode()==='living')choose(0,-1.85)
  },
  condition(c){
   environment=c;
   scene.model?.condition?.(c);study?.condition(c);studio?.invalidate();dirty=true;
   if(studioID&&lab)processRate=lab.speed(studioID)
  },
  get study(){return study},
  followComplex(){if(mode()!=='studio'||!studio.energy())return false;advance();return true},
  openExperiment:()=>details(1),
  inspect(section){
   if(mode()==='studio')studio.inspect(section);
   else if(mode()==='living')choose(section==='slice'?-1:0)
  },
  gotoPart:openPart,shift,redraw:dirtyNow,
  setRunning(on){running=on;play()}
 };
 function clearLocation(){
  tour?.release();tour=null;dirty=true
 }
 function freeze(){
  snapshot.getAnimations().forEach(a=>a.cancel());
  canvas.getAnimations().forEach(a=>a.cancel());
  snapshot.width=canvas.width;snapshot.height=canvas.height;
  snapshot.getContext('2d').drawImage(canvas,0,0);
  snapshot.hidden=false
 }
 function fade(anchor){
  if(snapshot.hidden)return;
  const cx=anchor?.destination?.x??lensRect.width*.5,cy=anchor?.destination?.y??lensRect.height*.46;
  const measured=anchor?.diameter||anchor?.reticulum;
  const px=measured?anchor.cx:anchor?.x,py=measured?anchor.cy:anchor?.y;
  const exact=anchor?.lens||anchor?.diameter||anchor?.complex;
  const x=exact?px:clamp(px??cx,cx*.16,cx*1.84),y=exact?py:clamp(py??cy,cy*.15,cy*1.88);
  const dx=cx-x,dy=cy-y;
  const back=anchor?.returning;
  const k=anchor?.optical?anchor.factor??clamp(anchor.field/Number($('#scale').dataset.nm)||1.18,1,3.8):anchor?1.62:1.03;
  const outward='translate('+dx+'px,'+dy+'px) scale('+k+')';
  const inward='translate('+(-dx)+'px,'+(-dy)+'px) scale('+(1/k)+')';
  snapshot.style.transformOrigin=back?cx+'px '+cy+'px':x+'px '+y+'px';
  const timing={duration:anchor?470:300,easing:'cubic-bezier(.25,.15,.23,1)'};
  if(anchor?.optical){
   canvas.style.transformOrigin=!back?cx+'px '+cy+'px':x+'px '+y+'px';
   canvas.animate([{transform:back?outward:inward},{transform:'none'}],timing)
  }
  const anim=snapshot.animate([{opacity:1,transform:'none'},{opacity:0,transform:back?inward:outward}],{...timing,fill:'forwards'});
  anim.onfinish=()=>{snapshot.hidden=true;anim.cancel();snapshot.width=snapshot.height=1}
 }
 async function open(dest,{field=false,silent=false}={}){
  const restore=returningStudy;returningStudy=null;
  if(dest.cell!=='syria')releaseGuide();
  const request=++serial;
  if(!cells.has(dest.cell))dest={...dest,cell:animal};
  if(dest.part&&(!Object.hasOwn(parts,dest.part)||!hasPart(hostOf(dest),dest.part)))dest={...dest,part:undefined};
  loading=true;
  let anchor=position;position=null;
  const notice=$('#notice');
  if(!silent){
   notice.textContent='Загружаем модель…';
   notice.hidden=true
  }
  const timer=silent?null:setTimeout(()=>{if(request===serial)notice.hidden=false},270);
  let replacement,locate;
  try{
   // Resolve the host *before* fetching geometry. A deep link to an
   // incompatible organelle or process can select a different organism.
   if(studying(dest)){
    const {normalizeStudy}=await import('./study-index.js');
    if(request!==serial)return;
    dest=normalizeStudy(dest,anchor?.returning?undefined:anchor?.complex);
    if(dest.sites){
     const {locationGuide}=await import('./path-location.js');
     if(request!==serial)return;
     const {sites,...origin}=dest;
     locate=()=>locationGuide(returnLight,origin,{
      visit:links.visit,enter:openPart,
      change(){if(flying()||depth<-.4)choose(0);dirty=true;reload()},
      close(){clearLocation();reload()}
     });
     dest={cell:origin.cell}
    }
   }
   const different=scene.model?.host.id!==dest.cell;
   const changing=room(dest)!==mode()||different||dest.part!==state.part||dest.molecule!==state.molecule||dest.research!==state.research;
   // Keep the experiment in place when only its biological context
   // changes. Never transfer an organelle's physical scale to a new host.
   const lateral=different&&visible&&ready&&!silent&&!field&&!anchor&&!locate&&!tour&&!scene.partner&&mode()===room(dest);
   const sameLayer=lateral&&dest.part===state.part;
   const studyKey=d=>routeFor({...d,cell:animal,part:undefined});
   const retainStudy=lateral&&studying(dest)&&studyKey(dest)===studyKey(state);
   const priorStudio=sameLayer&&mode()==='studio'?studio.remember():null;
   const priorCell=sameLayer&&mode()==='living'&&(view<0||state.part==='membrane')?
    {depth,view,a,b,plane:slice.value}:null;
   const smoothChange=ready&&visible&&changing&&!silent&&!reduced;
   const model=await scene.load(dest.cell);
   if(request!==serial)return;
   if(individual(dest)&&!studying(dest)&&(studioID!==dest.part||studioHost!==dest.cell)){
    const {createStudio}=await import('../../shared/cells/mito-studio.js');
    replacement=await createStudio(renderer,access.ruler,dest.part==='mito'?'mito-v2':dest.part,root,
      model.skin.material.uniforms.field.value.image.data,lensRect,model,prepareBuffer)
   }
   if(studying(dest)){
    const {createStudy}=await import('./study.js');
    if(request!==serial)return;
    study??=createStudy(renderer,access);
    await study.prepare(dest);
    if(request!==serial)return;

   }
   if(request!==serial){replacement?.dispose();return}
   if(!restore){
    if(!visible||different||field||silent)researchTrail.length=0;
    else if((dest.research||state.research)&&routeFor(dest)!==routeFor(state)){
     const same=researchTrail.findIndex(x=>routeFor(x.dest)===routeFor(dest));
     if(same>=0)researchTrail.splice(same);
     else{
      researchTrail.push({dest:state,child:routeFor(dest),playing:running,
       study:studying(state)?study.remember():null,studio:mode()==='studio'?studio.remember():null});
      if(researchTrail.length>20)researchTrail.shift()
     }
    }
   }else running=restore.playing;
   if(dest.research){lab?.close();explore()}
   if(smoothChange)freeze();
   if(different||field||silent)parentFrames.clear();
   const prev=previousView();
   const returning=prev&&routeFor(prev)===routeFor(dest);
   if(!anchor&&returning){
    const saved=parentFrames.get(routeFor(state));
    if(saved?.key===routeFor(dest))anchor={...saved,returning:true}
   }
   if(anchor?.optical&&!anchor.returning){
    if(parentFrames.size>=24)parentFrames.delete(parentFrames.keys().next().value);
    anchor={...anchor,key:routeFor(state),prior:mode()==='studio'?studio.remember():undefined,
     studyPose:mode()==='study'?study.remember():undefined};
    parentFrames.set(routeFor(dest),anchor)
   }else if(!returning&&changing)parentFrames.delete(routeFor(dest));
   if(scene.partner)pair(null);
   const priorStudy=retainStudy?study.remember():null;
   if(mode()==='study')study.hide();
   const old=state;
   if(different||locate||!dest.part)siteOrigin=null;
   else if(tour&&!studying(dest))siteOrigin={key:routeFor(dest),dest:tour.state};
   state=dest;scroll.pending=0;points.clear();
   scene.mount(model,dirtyNow);model.condition?.(environment);
   if(priorCell){
    scene.model.field.reset();
    scene.model.flight.release();
    a=yaw=priorCell.a;b=pitch=priorCell.b;slice.value=priorCell.plane;
    choose(priorCell.view,priorCell.depth)
   }else if(different||field){defaultPose(field);state=dest}
   panel(false);clearLocation();
   if(locate){
    lab?.close();choose(0);toggleTags(false);tour=locate()
   }else if(mode()==='study'){
    scene.labels.clear();scene.suspend();
    study.show(anchor,restore?.study??priorStudy);
   }else if(individual(state)){
    scene.labels.clear();scene.suspend();
    if(replacement){
     studio?.dispose();studio=replacement;studioID=state.part;studioHost=state.cell;
     studio.activate();
     $('#plus').onclick=()=>shift(.38);
     $('#minus').onclick=()=>shift(-.38)
    }else if(!studying(old)||different)studio.reset(true);
    else studio.invalidate();
    if(restore?.studio)studio.recall(restore.studio);
    else if(priorStudio)studio.matchView(priorStudio);
    else if(anchor?.returning&&anchor.prior)studio.recall(anchor.prior);
   }else if(state.part==='membrane'){
    if(!flying()||depth>=entry)choose(0,sectionDepth)
   }else if(old.part==='membrane'||!different&&!field&&!studying(old)&&!old.part){
    if(ready&&!silent&&!different)defaultPose(field)
   }
   processRate=studioID&&lab?lab.speed(studioID):1;
   navigation();play();ready=true;dirty=true;
   if(individual(state)&&!studying(state)&&anchor?.optical&&!anchor.returning)studio.enter(anchor,anchor.field);
   if(!silent){
    lab?.sync();setPath();
    if(visible){shell.focus({preventScroll:true});render(performance.now(),true)}
   }
   if(anchor?.optical&&!anchor.returning){
    anchor.destination??=mode()==='study'?{x:study.center.cx,y:study.center.cy}:studio?.center;
    anchor.factor??=anchor.diameter?1.07:clamp(anchor.field/Number($('#scale').dataset.nm)||1.18,1,3.8)
   }
   if(smoothChange)fade(anchor);
   blockedUntil=performance.now()+240
  }finally{
   clearTimeout(timer);
   if(request===serial){loading=false;notice.hidden=true}
  }
 }
 function render(ms,force=false){
  if(!ready||(loading||document.hidden)&&!force)return;
  if(fence){
   if(!force&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return;
   if(!force&&submitted)performanceBudget.sample(performance.now()-submitted);
   gl.deleteSync(fence);fence=null
  }
  const dt=stamp?clamp((ms-stamp)/1000,0,.15):0;stamp=ms;
  if(!force)guideFrame(dt);
  const active=visible&&!force;
  const dragging=points.size>0||ms<gestureUntil||(guide?.auto&&running&&mode()!=='study')||(mode()==='living'?
   !!scroll.pending||a!==yaw||b!==pitch||range.matches(':active'):$('#section-plane').matches(':active'));
  // A static molecule, a reaction diagram or a stopped experiment should
  // always resolve to the original pixel density, even with playback on.
  const live=running&&(mode()!=='study'||study.animated);
  const [ratio,level]=performanceBudget.settings(active&&dragging,active&&live);
  if(resolution!==ratio){resolution=ratio;resize()}
  if(detail!==level){detail=level;dirty=true}
  if(mode()==='studio'){studio.draw(dt*processRate,running&&!!processRate,level,performanceBudget);return}
  prepareBuffer();
  if(mode()==='study'){
   const start=performance.now();
   if(study.draw(dt,running&&!loading)){
    submitted=start;
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   }
   return
  }
  if(scroll.pending){
   const delta=Math.abs(scroll.pending)<.005?scroll.pending:clamp(scroll.pending*(1-Math.exp(-dt*17)),-.43,.43);
   scroll.pending-=delta;magnify(delta,scroll.x,scroll.y)
  }
  if(!force&&!dirty&&!running&&a===yaw&&b===pitch)return;
  const ease=(x,y)=>reduced||Math.abs(x-y)<.00015?y:lerp(x,y,1-Math.exp(-dt*11));
  a=ease(a,yaw);b=ease(b,pitch);
  if(running){clock.value+=dt;advanceTransport(dt,environment.gradient)}
  submitted=performance.now();scene.detail=detail;
  scene.draw({a,b,depth,view,center,tags,highlight:tour?.region});drawLayers();track();
  tour?.draw(scene.labels.sites,running?dt:0,environment,scene.labels.suppressed);
  dirty=false;fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 function tick(ms){
  if(!visible)return;
  frame=requestAnimationFrame(tick);
  applyPinch();
  render(ms);
  if(lab?.open)lab.refresh()
 }
 function sleep(){
  releaseGuide();
  serial++;loading=false;visible=false;
  cancelAnimationFrame(frame);frame=0;stamp=0;scroll.pending=0;submitted=0;
  scene.suspend();panel(false);lab?.close();points.clear();
  snapshot.hidden=true;dirty=true
 }
 function show(){
  scene.arrival=null;
  host.style.opacity=1;canvas.style.transform='';
  shell.classList.remove('arrival');
  visible=true;setPath();
  shell.focus({preventScroll:true});
  if(!frame){render(performance.now(),true);frame=requestAnimationFrame(tick)}
 }
 function transition(f,plate){
  shell.classList.add('arrival');
  scene.arrival=plate;
  if(plate)scene.model.backdrop=plate;
  dirty=true;
  host.style.opacity=f;
  if(depth!==-1.85)dive(-1.85);
  render(performance.now(),!plate)
 }
 function field(){
  if(scene.partner)pair(null);
  clearLocation();siteOrigin=null;state={cell:state.cell};defaultPose(true);lab?.close();
  shell.classList.add('arrival');navigation()
 }
 for(const human of [false,true]){
  const group=document.createElement('optgroup');
  group.label=human?'Клетки человека':'Клетки организмов';
  for(const [id,h] of cells)if(!!h.human===human)group.append(new Option(h.name,id));
  type.append(group)
 }
 type.onchange=()=>{
  const cell=type.value,part=correspondingPart(cells.get(cell),state.part);
  const next=part?{cell,part}:{cell};
  links.visit(tour?tour.move(cell):studying(state)?study.changeCell(next):next)
 };
 $('#home').onclick=()=>links.exit(true);
 $('#up').onclick=()=>up();
 $('#library').onclick=()=>links.search();
 $('#part-type').onclick=()=>links.search(state.research?'wheat':'parts');
 $('#topic-type').onclick=()=>links.search(state.research?'wheat':state.molecule?'molecules':state.gene?'gene':'paths');
 $('#investigate').onclick=()=>links.visit({cell:'syria',research:state.part?'systems':'optics'});
 $('#pair').onclick=$('#swap').onclick=()=>links.search('all',true);
 $('#unpair').onclick=()=>pair(null);
 $('#true-scale').onclick=e=>{
  const b=e.currentTarget;
  b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
  center.set(0,0);dirty=true
 };
 $('#tags').onclick=()=>toggleTags();
 $('#process').onclick=()=>tour?tour.return():mode()==='studio'&&studio.energy()?advance():links.visit(goal(state));
 $('#closer').onclick=()=>{
  if(['membrane','nucleus','er'].includes(state.part)||depth<-.4||lookingIn())advance();
  else openPart(defaultPart(hostOf(state)))
 };
 async function details(tab){
  panel(false);
  if(state.research)return study.details();
  const {notebook}=await import('./notebook.js');
  lab??=notebook(access);
  lab.toggle(tab)
 }
 $('#details').onclick=()=>details();
 $('#reset').onclick=()=>{
  if(studying(state))study.reset();
  else if(individual(state))studio.reset();
  else defaultPose()
 };
 $('#play').onclick=()=>{running=!running;if(guide)guide.auto=running;play()};
 $('#mix').onclick=()=>panel(mix.hidden);
 $('#hide-mix').onclick=()=>panel(false);
 $('#plus-cell').onclick=()=>shift(.73);
 $('#minus-cell').onclick=()=>shift(-.73);
 buttons.forEach((b,i)=>b.onclick=()=>choose(-i));
 wallButton.onclick=()=>{scene.model.flight.release();choose(0,sectionDepth)};
 slice.oninput=dirtyNow;
 range.oninput=()=>{scroll.pending=0;dive(range.valueAsNumber)};
 count.oninput=()=>{
  count.nextElementSibling.textContent=count.value;
  if(depth>-.8)choose(0,-1.85);
  dirty=true
 };
 for(const selector of ['#phase','#section-plane','[data-view=slice]']){
  const input=$(selector);
  for(const event of ['pointerdown','keydown','input'])input.addEventListener(event,pauseIfInspecting)
 }
 let pinch;
 function twoFingers(){
  const [a,b]=points.values();
  return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 function applyPinch(){
  if(!pinch?.pending||points.size!==2)return;
  const old=pinch;
  pinch=twoFingers();
  const dx=pinch.x-old.x,dy=pinch.y-old.y;
  if(dx||dy)turn(dx,dy,true);
  // Subpixel jitter at a boundary must not open another specimen. Accumulate
  // small changes until the distance between fingers really changes.
  if(Math.abs(pinch.d-old.d)<.6)pinch.d=old.d;
  else shift(Math.log(pinch.d/old.d)/.77,pinch.x,pinch.y,true)
 }
 canvas.onpointerdown=e=>{
  if(points.size>=2)return;
  scroll.pending=0;
  if(mode()==='studio'&&studio.turntable)pauseIfInspecting();
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX-lensRect.x,y:e.clientY-lensRect.y,moved:false});
  if(points.size===2){
   for(const p of points.values())p.moved=true;
   pinch=twoFingers()
  }
 };
 canvas.onpointermove=e=>{
  const p=points.get(e.pointerId);if(!p)return;
  const dx=e.clientX-lensRect.x-p.x,dy=e.clientY-lensRect.y-p.y;
  p.path=(p.path||0)+Math.hypot(dx,dy);if(p.path>5)p.moved=true;
  p.x=e.clientX-lensRect.x;p.y=e.clientY-lensRect.y;
  if(points.size===2)pinch.pending=true;
  else turn(dx,dy,e.shiftKey||e.buttons===2)
 };
 canvas.onpointerup=e=>{
  const p=points.get(e.pointerId);
  if(p&&points.size===2)applyPinch();
  if(p&&!p.moved&&e.button===0){
   if(studying(state))study.pick(e.clientX-lensRect.x,e.clientY-lensRect.y);
   else if(mode()==='studio'&&studio.selectComplex(p.x,p.y))advance(p.x,p.y,true);
   else if(mode()==='living'&&depth<-.4&&scene.chooseNeighbor(p.x,p.y,depth))shift(-depth,p.x,p.y);
   else if(mode()==='living'&&tags){
    const hit=probe(p.x,p.y)??scene.labels.pick(p.x,p.y,8);
    if(hit)openPart(hit.part,hit,!!(hit.outline||hit.ribosome))
   }
  }
  points.delete(e.pointerId)
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId);
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.ondblclick=e=>{
  if(mode()==='studio')studio.focus(e.clientX-lensRect.x,e.clientY-lensRect.y);
  else if(mode()==='living'&&!scene.partner){
   const hit=probe(e.clientX-lensRect.x,e.clientY-lensRect.y)??scene.labels.pick(e.clientX-lensRect.x,e.clientY-lensRect.y,4);
   if(hit&&(view||depth>=entry||tags))openPart(hit.part,hit,!!(hit.outline||hit.ribosome));
   else shift(1.15,e.clientX-lensRect.x,e.clientY-lensRect.y)
  }
 };
 root.addEventListener('wheel',e=>{
  if(!visible||!ready||e.metaKey||e.target.closest('select,#notebook,#composition,.scrollable'))return;
  e.preventDefault();
  if(performance.now()<blockedUntil&&!reduced)return;
  if(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY))return turn(-e.deltaX,0,true);
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?lensRect.height:1);
  const step=clamp(delta*(e.ctrlKey?-.0068:.00225),-.46,.46);
  shift(step,e.clientX-lensRect.x,e.clientY-lensRect.y)
 },{passive:false});
 root.addEventListener('keydown',e=>{
  if(!visible||!ready||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();up();return}
  if(e.target.matches('input,select,textarea')||e.target.closest('#notebook,#composition'))return;
  const key=e.key;
  if(key==='+'||key==='='||key==='ArrowDown')shift(.44);
  else if(key==='-'||key==='ArrowUp')shift(-.44);
  else if(key==='ArrowLeft'||key==='ArrowRight')turn(key==='ArrowLeft'?-39:39,0);
  else if(key==='PageUp'||key==='Backspace')up();
  else if(key==='PageDown')advance();
  else if(key===' '&&!e.target.closest('button'))$('#play').click();
  else if(key==='Home')$('#reset').click();
  else if(key.toLowerCase()==='i'||key.toLowerCase()==='ш')$('#details').click();
  else return;
  e.preventDefault();e.stopPropagation()
 });
 window.addEventListener('resize',resize);
 resize();
 return {open,show,sleep,transition,field,context,compare,holidayLens,followWheat,
  fieldHeight:(id,aspect)=>scene.model?.host.id===id?openingHeight(scene.model,aspect,count.valueAsNumber):0}
}
