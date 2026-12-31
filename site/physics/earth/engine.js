const screenCanvas=$('canvas'),out=screenCanvas.getContext('2d',{alpha:true});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let W=0,H=0,dpr=1,now=0,last=0,moving=false,side=0,p=0,goal=0,auto=null,paused=reduced,grab=null,repaint=true,wasMoving=false;
const ticks=Array.from({length:21},()=>$('#ticks').appendChild(document.createElement('i')));
const go=$('#go'),back=$('#back'),left=$('#left'),right=$('#right'),info=$('#about');
function size(){
 const r=screenCanvas.getBoundingClientRect();
 W=r.width;H=r.height;dpr=Math.max(.6,Math.min(devicePixelRatio,2,Math.sqrt(2760000/(W*H))));
 screenCanvas.width=Math.round(W*dpr);screenCanvas.height=Math.round(H*dpr);
 out.setTransform(dpr,0,0,dpr,0,0);out.imageSmoothingEnabled=true;repaint=true;
}
window.addEventListener('resize',size);size();
setupMarkers();
const atFork=()=>shoreRoute()&&p===1&&goal===1;
const explorer=()=>target&&!shoreRoute();
const routeMax=()=>side===1?needle.end:3;
const routeEnd=()=>p===routeMax()&&goal===p;
const treeRoute=()=>side===1&&Math.max(p,goal)>1;
const toTissue=()=>p<needle.tissue||routeEnd();
function choose(dir){
 if(!atFork())return;
 requestScene(dir<0?'ocean':'forest');
 side=dir;fly(side<0?1.477:2)
}
// Linear travel in log scale, with a short, smooth acceleration at both ends.
// This keeps the middle of the journey from turning into a speed ramp.
function dolly(t){
 const ramp=.078;
 if(t<ramp)return .5*t*t/ramp/(1-ramp);
 if(t>1-ramp)return 1-dolly(1-t);
 return (t-.5*ramp)/(1-ramp)
}
// 'p' names a scene. Integrate travel in stops, including the fraction
// left over when one wheel event spans two scenes at different scales.
function scalePath(guided=false){
 const map=mapStops();
 const land=explorer()?landStops(target.id):side>0?stops:oceanStops;
 const near=side<0||explorer()?nearSpan():1;
 const path={
  span:q=>map*Math.min(q,1)+land*clamp(q-1)+(side===1?needle.stopsAt(Math.max(q,2)):near*Math.max(0,q-2)),
  depth:u=>u<=map?u/map:u<=map+land?1+(u-map)/land:side===1?needle.depthAt(u-map-land):2+(u-map-land)/near
 };
 // The automatic flight keeps its original timing even if the group
 // finishes loading in transit. Manual input always means optical stops.
 const rate=guided||!passage()?1:fieldRate();
 if(rate===1)return path;
 const start=path.span(routeMax())-lastSpan();
 return {
  span(q){const u=path.span(q);return u<=start?u:start+(u-start)*rate},
  depth:u=>path.depth(u<=start?u:start+(u-start)/rate)
 }
}
function travel(from,amount){
 const path=scalePath();
 return path.depth(path.span(from)+amount)
}
function duration(from,to){
 const path=scalePath();
 const distance=Math.abs(path.span(to)-path.span(from));
 return .39+distance*(to>from?.92:.64)
}
function fly(dest){
 if(!target||p===dest&&goal===dest)return;
 interrupted=null;
 if(paused&&!reduced)toggle(false);
 // Keep the pace of each scale range when returning to space via the coast.
 const mid=shoreRoute()&&p>1&&dest<1;
 auto={from:p,t:0,duration:duration(p,mid?1:dest),via:mid?dest:null};
 goal=mid?1:dest;repaint=true;
}
function step(amount){
 if(wheatVoyage.active)return wheatVoyage.step(amount);
 if(wheatTrail.active()&&amount>0&&routeEnd())return wheatVoyage.start('co2');
 if(journey&&amount>0&&routeEnd())return journey.enter();
 if(!target){zoomWorld(amount);return}
 if(goal===0&&p===0&&amount<0){deselect();return}
 if(atFork()&&amount>0)return;
 interrupted=null;
 if(auto){auto=null;goal=p;if(p<=1)side=0}
 const min=side&&p>1?1:0,max=side||explorer()?routeMax():1;
 if((goal-p)*amount<0)goal=p;
 goal=clamp(travel(goal,amount),min,max);
 if(Math.abs(goal-Math.round(goal))<.00001)goal=Math.round(goal);
 repaint=true
}
const labels=[
 [0,'Устье Кламата'],[.084,'Прибрежные хребты'],[.244,'Лес секвой'],[.426,'Крона секвойи'],
 [.598,'Ветвь'],[.775,'Побег'],[.923,'Хвоинка'],
 ...needle.sections.map(([depth,name])=>[depth-1,name])
];
function title(){
 if(wheatTrail.active())return wheatTrail.title();
 if(p>2&&side!==1)return [nearTitle(),auto?'Пауза':interrupted?'Продолжить':passage().title+' ↓'];
 if(journey&&routeEnd())return [side===1?'Мезофилл':side===-1?'Фитопланктон':target.land,journey.label()];
 if(!target)return ['Земля','Вращайте и приближайте'];
 let name=target.name,action='Начать спуск';
 if(explorer()){
  if(p>=1.84)name=target.land;
  else if(p>.72)name=target.where;
  if(p>=.03)action=target.action;
  if(p===2)action='К клетке · '+passage().title;
 }else{
  if(p>.857)name='Устье Кламата';
  if(atFork())return [name,'Выберите океан или лес'];
  if(p>.025)action='К побережью';
  if(treeRoute()){
   const v=labels.filter(([k])=>p>=1+k);
   name=v.length?v[v.length-1][1]:labels[0][1];
   action=p<2?'К хвоинке':toTissue()?'К мезофиллу':'К клетке';
  }else if(p>1){
   if(p>1.17)name=p<1.53?'Тихий океан':'Фитопланктон';
   action=p===2?'К цианобактерии':'К завитку'
  }
 }
 if(p===0&&goal===0)action='Прокрутите вниз';
 return [name,auto?'Пауза':interrupted?'Продолжить':action]
}
let level=-1,interrupted=null;
function refresh(){
 wheatVoyage.sync();
 $('#wheat-lab').hidden=!wheatTrail.active()||p<1.6;
 if(wheatVoyage.active)return;
 const shore=atFork(),[label,action]=title(),stop=routeEnd();
 needle.sync();
 journey?.update();
 if($('h1').textContent!==label){$('h1').textContent=label;document.title=label+' · science_sicktion'}
 const driving=!!auto;
 const surveying=!target&&cam.zoom>.92;
 const scaleView=target?routeView(Math.min(p,1),now):worldView(cam.zoom,now);
 const surfaceStops=explorer()&&p>1?(p-1)*landStops(target.id):0;
 const stillSurvey=surfaceStops>0&&surfaceStops<(wheatTrail.active()?wheatTrail.mapEnd:landfall[target?.id]-1.36);
 const onMap=scaleView.zoom>.92&&(p<=1||stillSurvey);
 document.body.classList.toggle('surveying',surveying);
 const scale=$('#scale');
 scale.hidden=!onMap;
 if(onMap){
  const px=viewScale(scaleView)*2**surfaceStops/earthRadius;
  const unit=10**Math.floor(Math.log10(150/px));
  const size=unit*(unit*5*px<150?5:unit*2*px<150?2:1);
  scale.style.width=(size*px)+'px';scale.textContent=size>=1000?(size/1000).toLocaleString('ru')+' км':size+' м'
 }
 let fades=explorer()?[.72,1.84]:[.857];
 if(wheatTrail.active())fades=wheatTrail.fades;
 else if(side===1)fades.push(...labels.slice(1).map(([k])=>k+1));
 else if(shoreRoute())fades.push(1.17,1.53);
 const visible=target?Math.min(...fades.map(x=>S(0,side===1?.017:wheatTrail.active()?.022:.058,Math.abs(p-x)))):1;
 $('h1').style.opacity=.1+.9*visible;
 go.disabled=shore||!target;
 const landmarks=$('#locations span'),placesLabel=inSpace()?'Все места':'Организмы';
 if(landmarks.textContent!==placesLabel)landmarks.textContent=placesLabel;
 const pos=$('#position');
 pos.hidden=!target&&!surveying;
 if(surveying){
  pos.dataset.key='world';pos.textContent=coords(cam)
 }
 if(side===1&&p>=2.185){
   if(pos.dataset.key!=='needle'){
     pos.dataset.key='needle';
     pos.innerHTML='Секвойя вечнозелёная<span>Учебная модель</span>'
   }
 }else if(wheatTrail.active()&&wheatTrail.onBridge()){
   if(pos.dataset.key!=='deir-bridge'){
     pos.dataset.key='deir-bridge';
     pos.innerHTML='Дейр-эз-Зор · до 2013 года<span>Реконструкция</span>'
   }
 }else if(target&&p>1&&(explorer()?!stillSurvey:side<0?p>1.12:p>1.26)){
   const place='reconstruction-'+placeId();
   if(pos.dataset.key!==place){
     pos.dataset.key=place;
     pos.innerHTML=target.where+'<span>Реконструкция</span>'
   }
 }else if(target&&pos.dataset.key!==target.id){
   pos.dataset.key=target.id;
   pos.innerHTML=target.country+'<span>'+coords(target)+'</span>'
 }
 const span=go.querySelector('span');
 if(span.textContent!==action)span.textContent=action;
 const icon=go.querySelector('svg');
 icon.style.transform=stop&&(!journey||wheatTrail.active())?'rotate(180deg)':'';
 const shape=driving?'M9 6v12m6-12v12':interrupted?'M8 5l10 7-10 7z':'m6 10 6 6 6-6';
 const path=icon.querySelector('path');
 if(path.getAttribute('d')!==shape)path.setAttribute('d',shape);
 // A bookmark changes the itinerary, not the current tick of the camera.
 const full=Math.log2(earthRadius*coastWidth()/12000/viewScale(worldView(0,0)));
 const surveyStop=scaleView.zoom/full;
 const progress=p<=1?surveyStop:surveyStop+(2-surveyStop)*(p-1)/(routeMax()-1);
 const index=clamp(Math.round(10*progress),0,20);
 if(level!==index){
  level=index;ticks.forEach((v,j)=>v.className=j===level?'here':j<level?'on':'')
 }
 back.disabled=!target&&cam.zoom===0;
 const caption=wheatTrail.active()&&routeEnd()?'К растению':side!==1&&p>2?'К объекту':side===1&&p>2?'К хвоинке':inSpace()&&target?'Снять выбор':p>1&&shoreRoute()?'К побережью':'К Земле';
 if(back.querySelector('span').textContent!==caption){
   back.querySelector('span').textContent=caption;
   back.setAttribute('aria-label',caption);
 }
 $('#minus').disabled=target?p===0:cam.dest===0;
 $('#plus').disabled=target?(stop&&!journey&&!wheatTrail.active())||shore:cam.dest===maxZoom;
 screenCanvas.style.cursor=shore?'pointer':grab?'grabbing':'grab';
 for(const [b,n] of [[left,-1],[right,1]]){
  b.disabled=!shore;

  if(shoreRoute()&&Math.abs(p-1)<.09){
   const [x,y]=landmark(n);
   b.thread.x=clamp(x*W,Math.min(80,W*.2),W-Math.min(80,W*.2));
   b.thread.y=Math.min(y,.85)*H;
   b.style.left=b.thread.x+'px';b.style.top=b.thread.y+'px'
  }
 }
}
function next(){
 if(wheatVoyage.active)return wheatVoyage.next();
 if(wheatTrail.active()&&routeEnd())return wheatVoyage.start('co2');
 if(journey&&routeEnd())return journey.enter();
 if(!target)return;
 if(auto||interrupted){toggle(!!auto);return}
 if((wheatTrail.active()||p>=2)&&side!==1)fly(routeMax());
 else if(explorer())fly(2);
 else if(side===1&&p>=2)fly(toTissue()?needle.tissue:needle.end);
 else if(!atFork())fly(p<1?1:p<2&&side!==0?2:1)
}
function home(){
 if(wheatVoyage.active)wheatVoyage.leave();
 if(!target){zoomWorld(-maxZoom);return}
 if(inSpace()||p===0){auto=null;goal=p=0;deselect()}
 else fly(0)
}
function prev(){
 if(wheatVoyage.active)return wheatVoyage.leave();
 if(p>2)fly(2);
 else if(p>1&&shoreRoute())fly(1);
 else home()
}
go.onclick=next;back.onclick=prev;
// Some touch browsers omit click on the first tap after a swipe.
// choose() leaves the fork immediately, so a following click is idempotent.
for(const [button,dir] of [[left,-1],[right,1]]){
 let touch;
 button.onclick=()=>choose(dir);
 button.onpointerdown=e=>{
  if(e.pointerType==='touch'&&e.isPrimary)touch=[e.pointerId,e.clientX,e.clientY];
 };
 button.onpointercancel=()=>{touch=null};
 button.onpointerup=e=>{
   if(touch?.[0]===e.pointerId&&Math.hypot(e.clientX-touch[1],e.clientY-touch[2])<12)choose(dir);
   touch=null
 }
}
function increment(dir,large=false){
 return dir*(large?.69:.31)
}
$('#plus').onclick=()=>step(increment(1,true));$('#minus').onclick=()=>step(increment(-1,true));
$('#home').onclick=home;
$('#locations').onclick=()=>{if(!inSpace())return journey.search('places');stopSpin();if(target){cam.lon=target.lon;cam.lat=target.lat}repaint=true;picker.showModal()};
$('#wheat-sun').onclick=()=>journey.visit({cell:'syria',research:'optics'});
$('#wheat-lab').onclick=()=>journey.search('wheat');
$('#info').onclick=async()=>{
 if(wheatVoyage.active){wheatVoyage.explain();return}
 const section=side===1&&p>2?needle.current():null;
 $('#aboutTitle').textContent=section?.[1]||title()[0];
 $('#bio').innerHTML=section?.[2]||(wheatTrail.active()?wheatTrail.fact():target?.fact)||'Выберите место на глобусе и приблизьтесь к организму. У устья Кламата можно уйти в лес секвой или в Тихий океан. На острове Пасхи найдите человека в рыжей куртке.';
 const panel=$('#fieldbook'),levels=$('#field-level');
 panel.textContent='Готовим лабораторию…';levels.replaceChildren();
 info.querySelectorAll('details').forEach(d=>d.open=false);
 info.showModal();info.scrollTop=0;
 try{
  const {fieldbook}=await import('./fieldbook.js');
  if(!info.open)return;
  let map;
  if(p<=1){
   const view=target?routeView(p,now):worldView(cam.zoom,now);
   // WebGL releases its drawing buffer after compositing. Capture
   // globe and registered surveys during the same synchronous paint.
   paint(p,side,now);
   const img=surface(Math.round(W*dpr),Math.round(H*dpr));
   const base=$('#globe');
   if(base&&base.style.visibility!=='hidden')img.drawImage(base,0,0,img.canvas.width,img.canvas.height);
   img.drawImage(screenCanvas,0,0);
   map={view,image:img.canvas,earthRadius,ray:(x,y)=>groundRay(view,x,y),scale:viewScale(view)/earthRadius}
  }
  if(wheatTrail.active()&&p>1&&p<2){panel.textContent='';return}
  fieldbook(panel,levels,{map,cell:passage()?.cell,site:placeId(),go:(dest)=>{
   info.close();
   if(dest==='sites')$('#locations').click();
   else if(dest==='human')journey.search('human');
   else if(dest.withCell)journey.visit({cell:dest.cell}).then(()=>journey.visit({compare:dest.withCell}));
   else journey.visit(dest)
  }})
 }catch(error){panel.textContent='Лаборатория недоступна. Закройте окно и попробуйте ещё раз.';console.error(error)}
};
for(const box of [info,picker])box.addEventListener('click',e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()}});
function toggle(v){
 paused=v;
 const b=$('#pause');b.classList.toggle('off',v);
 b.title=v?'Возобновить движение':'Остановить движение';b.setAttribute('aria-label',b.title);
 if(v&&auto){interrupted=[auto.via??goal,side];auto=null;goal=p;if(p<=1)side=0;repaint=true}
 if(v&&inSpace()&&!cam.tween)stopSpin();
 if(!v&&interrupted){const [dest,way]=interrupted;side=way;fly(dest)}
}
toggle(paused);$('#pause').onclick=()=>wheatVoyage.active?wheatVoyage.pause(!paused):toggle(!paused);
const full=$('#full');
if(!document.fullscreenEnabled)full.hidden=true,full.style.display='none';
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{full.style.display='none'}};
document.addEventListener('fullscreenchange',()=>{full.classList.toggle('on',!!document.fullscreenElement);full.setAttribute('aria-label',document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран')});
window.addEventListener('keydown',e=>{
 if(journey?.active||journey?.modal||e.altKey||e.ctrlKey||e.metaKey||info.open||picker.open)return;
 if(wheatVoyage.active&&(wheatVoyage.key(e)||e.target.matches('select,input')))return;
 switch(e.key){
 case 'i':case 'ш':$('#info').click();break;
 case 'ArrowLeft':if(inSpace())cycle(-1);else choose(-1);break;
 case 'ArrowRight':if(inSpace())cycle(1);else choose(1);break;
 case 'ArrowDown':case '+':case '=':step(increment(1));break;
 case 'ArrowUp':case '-':step(increment(-1));break;
 case 'Home':home();break;
 case 'Escape':
   if(inSpace()&&!target&&!cam.zoom&&window.frameElement)window.frameElement.closest('dialog')?.close();
   else prev();
   break;
 case 'PageUp':prev();break;
 case 'PageDown':next();break;
 case ' ':if(e.target.closest('button'))return;next();break;
 default:return
 }
 e.preventDefault();
});
let wheelSum=0,lastWheel=0;
window.addEventListener('wheel',e=>{
 if(journey?.active||journey?.modal||e.metaKey||grab||info.open||picker.open)return;
 e.preventDefault();
 const m=e.deltaMode===1?17:e.deltaMode===2?H:1;
 let dx=m*(e.shiftKey?e.deltaY||e.deltaX:e.deltaX),dy=m*e.deltaY*(e.ctrlKey?-3:1);
 if(e.shiftKey||Math.abs(dx)>Math.abs(dy)*1.12){
   let t=performance.now();
   if(t-lastWheel>150||dx*wheelSum<0)wheelSum=0;
   lastWheel=t;
   if(inSpace()&&Math.abs(dx)>.01){
    deselect();cam.lon=wrap(cam.lon+dx*49/worldView(cam.zoom,now).r);
   }else if(atFork()){wheelSum+=dx;if(Math.abs(wheelSum)>42){choose(Math.sign(wheelSum));wheelSum=0}}
 }else if(!target){
   zoomWorld(clamp(dy/440,-.44,.44),e.clientX,e.clientY)
 }else step(clamp(dy/440,-.44,.44));
},{passive:false});
const fingers=new Map();
function pair(){
 const [a,b]=fingers.values();
 return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
// Browsers deliver one pointermove per contact. Sampling the two contacts
// together avoids a transient zoom when both fingers travel in parallel.
// Refer to the initial span even while the animated camera catches up.
function applyPinch(){
 const g=grab;
 if(g?.mode!=='pinch'||!g.pending||fingers.size!==2)return;
 g.pending=false;
 const {x,y,d}=pair(),change=Math.log2(d/g.d);
 if(target){
  if(g.end&&change>.08&&routeEnd())return wheatTrail.active()?wheatVoyage.start('co2'):journey?.enter();
  const branch=side&&g.from>1;
  const min=branch?1:0,max=branch||explorer()?routeMax():1;
  goal=clamp(travel(g.from,change),min,max);
  if(Math.abs(goal-Math.round(goal))<.00001)goal=Math.round(goal);
  g.deselect=!goal&&(g.from>0||change<-.08)
 }else{
  cam.dest=cam.zoom=clamp(g.zoom+change,0,maxZoom);
  lockPoint(g.point,worldView(cam.zoom,now),x,y)
 }
 repaint=true
}
function begin(e){
 if(e.button!==0||picker.open||info.open)return;
 if(wheatVoyage.active)return wheatVoyage.drag(e);
 const item=e.target.closest('[data-site]');
 const inspect=e.target.id==='inspect-cell';
 if(!inspect&&!item&&e.target!==screenCanvas)return;
 if(e.pointerType==='touch'&&(inSpace()||target)&&fingers.size<2){
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===2){
   screenCanvas.setPointerCapture(e.pointerId);
   if(!target)stopSpin();
   const {x,y,d}=pair();
   grab={mode:'pinch',d,from:goal,end:routeEnd(),zoom:cam.zoom,point:target?null:groundPoint(worldView(cam.zoom,now),x,y)};
   repaint=true;return
  }
 }
 if(grab||!e.isPrimary||e.pointerType==='touch'&&fingers.size>1)return;
 const site=item&&sites.find(row=>row.id===item.dataset.site);
 const space=inSpace();
 if(space&&!cam.tween)stopSpin();
 interrupted=null;
 screenCanvas.setPointerCapture(e.pointerId);
 grab={id:e.pointerId,x:e.clientX,y:e.clientY,d:p,mode:'',fork:atFork(),site,space,inspect,
       point:space&&cam.zoom>0?groundPoint(worldView(cam.zoom,now),e.clientX,e.clientY):null,
       lon:cam.lon,lat:cam.lat,px:e.clientX,py:e.clientY,time:e.timeStamp,vx:0,vy:0};
 if(auto){auto=null;goal=p;if(p<=1)side=0}
 repaint=true
}
document.querySelector('main').addEventListener('pointerdown',begin);
screenCanvas.onpointermove=e=>{
 const g=grab;
 if(fingers.has(e.pointerId)){
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(g?.mode==='pinch'&&fingers.size===2){
   g.pending=true;return
  }
 }
 if(!g||e.pointerId!==g.id)return;
 const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(!g.mode){
  if(Math.hypot(dx,dy)<6)return;
  if(journey&&Math.abs(dy)>Math.abs(dx)*1.45&&((g.space&&!target&&!cam.zoom&&!groundRay(worldView(0,now),g.x,g.y))||routeEnd()&&!wheatTrail.active()&&dy<0)){
    g.mode='swipe';return
  }
  if(g.space&&(!target||Math.abs(dx)>Math.abs(dy)*.8)){
    g.mode='rotate';deselect();
  }else{
   if(wheatTrail.active()&&routeEnd()&&-dy>Math.abs(dx))return wheatVoyage.start('co2');
   g.mode=Math.abs(dx)>Math.abs(dy)?'x':'z'
  }
 }
 if(g.mode==='swipe')return;
 if(g.mode==='rotate'){
   const view=worldView(cam.zoom,now),speed=57/viewScale(view);
   if(g.point&&groundRay(view,e.clientX,e.clientY))lockPoint(g.point,view,e.clientX,e.clientY);
   else{
    cam.lon=wrap(g.lon-dx*speed/Math.max(.15,Math.cos(g.lat*rad)));cam.lat=clamp(g.lat+dy*speed,-89.95,89.95)
   }
   const elapsed=Math.max(8,e.timeStamp-g.time),k=speed*1000/elapsed;
   g.vx=mix(g.vx,clamp((g.px-e.clientX)*k,-240,240),.48);
   g.vy=mix(g.vy,clamp((e.clientY-g.py)*k,-130,130),.48);
   g.time=e.timeStamp;g.px=e.clientX;g.py=e.clientY;repaint=true
 }else if(g.mode==='z'&&target){
   const branch=g.d>1&&shoreRoute();
   goal=clamp(travel(g.d,-dy*3.4/H),branch?1:0,branch||explorer()?routeMax():1);repaint=true
 }
};
function release(e){
 if(fingers.has(e.pointerId)&&e.type==='pointerup')applyPinch();
 if(fingers.delete(e.pointerId)&&grab?.mode==='pinch'){
  if(grab.deselect&&target&&inSpace())deselect();
  if(!fingers.size)grab=null;
  repaint=true;return
 }
 const g=grab;if(!g||g.id!==e.pointerId)return;grab=null;repaint=true;
 if(e.type!=='pointerup')return;
 const dx=e.clientX-g.x;
 if(g.mode==='swipe'){
   const dy=e.clientY-g.y;
   if(Math.abs(dy)>42)journey.enter(g.space?(dy<0?'sky':'sun'):'bio');
   return
 }
 if(g.mode==='rotate'){
   const damp=clamp(1-(e.timeStamp-g.time)/104);
   if(!paused&&!reduced&&cam.zoom<1){cam.vx=g.vx*damp;cam.vy=g.vy*damp}
 }else if(g.space&&!g.mode){
   if(g.site)openSite(g.site);
   else if(target)deselect()
 }else if(!g.mode&&g.inspect)fly(routeMax());
 else if(g.fork&&g.mode==='x'&&Math.abs(dx)>32)choose(Math.sign(dx));
 else if(!g.mode&&g.fork){
   const east=(g.x-W*.5)*coastSpan/coastWidth();
   const south=(g.y-H*.5)*coastSpan/coastWidth();
   choose(east<shoreEast(south)?-1:1);
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])screenCanvas.addEventListener(type,release);
let lastPaint=0;
function frame(t){
 const dt=last?Math.min(.10,(t-last)*.001):0;last=t;
 if(journey?.active){journey.frame(t,dt);requestAnimationFrame(frame);return}
 if(!info.open&&!picker.open&&!journey?.modal&&!journey?.opening){
  if(wheatVoyage.active){wheatVoyage.frame(dt);requestAnimationFrame(frame);return}
  applyPinch();
  if(!paused)now+=dt;
  const old=p;
  const turning=updateCamera(dt);
  const holidayOrbit=window.earthHolidayOrbit?.(t);
  const limit=Math.min(sceneLimit(),passageLimit());
  if(turning||p>=limit&&goal>p){ /* Preserve pending input until the camera and textures are ready. */ }
  else if(reduced&&!grab){
   if(goal<=limit){p=auto?.via??goal;goal=p;auto=null}
  }
  else if(auto){
   auto.t+=Math.min(.055,dt);
   let time=clamp(auto.t/auto.duration);
   const path=scalePath(true);
   p=path.depth(mix(path.span(auto.from),path.span(goal),dolly(time)));
   if(time===1){const via=auto.via;auto=null;p=goal;if(via!==null)fly(via)}
  }else{
   if(target&&p!==goal){
    const path=scalePath();
    const d=path.span(goal)-path.span(p);
    const inc=d*(1-Math.exp(-dt/(grab?.058:.136)));
    const maxMove=Math.min(.115,dt*(grab?4.8:2.85));
    p=Math.abs(d-inc)<.001&&Math.abs(d)<=maxMove?goal:path.depth(path.span(p)+clamp(inc,-maxMove,maxMove))
   }
  }
  if(p>old)p=Math.min(p,limit);
  moving=p!==old||turning||holidayOrbit||grab?.mode==="rotate"||grab?.mode==="pinch";
  if(old>0&&p===0&&goal===0&&!interrupted&&!(grab?.mode==='pinch'&&fingers.size===2))deselect();
  if(p<=1&&goal<=1)side=0;
  const drift=!paused&&t-lastPaint>65&&p>2&&side!==1&&suspension.sample(placeId());
  if(moving||wasMoving||repaint||atlasAnimating||drift||(!paused&&t-lastPaint>96&&p<.60&&cam.zoom<2)){
   atlasAnimating=false;
   paint(p,side,now);lastPaint=t;
   if(moving||wasMoving||repaint)refresh();
   repaint=false
  }
  traceThreads(t,dt);
  wasMoving=moving;
 }
 requestAnimationFrame(frame)
}
prepare().then(()=>{
 requestAnimationFrame(t=>{
   try{
    frame(t);
    document.body.dataset.ready='true';
    $('#loading').style.opacity=0;
    setTimeout(()=>$('#loading')?.remove(),250)
   }catch(e){console.error(e);loadingFailed()}
 });
}).catch(e=>{console.error(e);loadingFailed()});
