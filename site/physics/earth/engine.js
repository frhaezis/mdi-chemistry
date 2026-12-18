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
const routeEnd=()=>p===2&&goal===2;
const treeRoute=()=>side===1&&Math.max(p,goal)>1;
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
function duration(from,to){
 if(explorer())return .37+4.4*Math.abs(from-to);
 const near=Math.abs(Math.max(1,from)-Math.max(1,to));
 const far=Math.abs(Math.min(1,from)-Math.min(1,to));
 return .5+near*(side===1?(from<to?20:15):4)+far*4;
}
function fly(dest){
 if(!target||p===dest&&goal===dest)return;
 interrupted=null;
 if(paused&&!reduced)toggle(false);
 // Keep the pace of each scale range when returning to space via the coast.
 const mid=side===1&&p>1&&dest<1;
 auto={from:p,t:0,duration:duration(p,mid?1:dest),via:mid?dest:null,land:side===1&&Math.max(p,dest)>1};
 goal=mid?1:dest;repaint=true;
}
let tipTimer;
function promptPick(){
 if(tipTimer)return;
 go.classList.add('invite');go.firstElementChild.textContent='Сначала выберите точку на Земле';
 tipTimer=setTimeout(()=>{tipTimer=null;go.classList.remove('invite');repaint=true},1650)
}
function step(amount){
 if(!target){if(amount>0)promptPick();return}
 if(goal===0&&p===0&&amount<0){deselect();return}
 if(atFork()&&amount>0)return;
 interrupted=null;
 if(auto){auto=null;goal=p;if(p<=1)side=0}
 const min=side&&p>1?1:0,max=side||explorer()?2:1;
 if((goal-p)*amount<0)goal=p;
 goal=clamp(goal+amount,min,max);
 if(Math.abs(goal-Math.round(goal))<.00001)goal=Math.round(goal);
 repaint=true
}
const labels=[
 [0,'Устье Кламата'],[.084,'Прибрежные хребты'],[.244,'Лес секвой'],[.426,'Крона секвойи'],
 [.598,'Ветвь'],[.775,'Побег'],[.923,'Хвоинка']
];
function title(){
 if(!target)return ['Земля',tipTimer?'Сначала выберите точку на Земле':'Вращайте Землю и выберите точку'];
 let name=target.name,action='Начать спуск';
 if(explorer()){
  if(p>=1.305)name=target.land;
  else if(p>.72)name=target.where;
  if(p>=.03)action=target.action;
  if(routeEnd())action='К Земле';
 }else{
  if(p>.857)name='Устье Кламата';
  if(atFork())return [name,'Выберите океан или лес'];
  if(p>.025)action='К побережью';
  if(treeRoute()){
   const v=labels.filter(([k])=>p>=1+k);
   name=v.length?v[v.length-1][1]:labels[0][1];
   action=p===2?'К побережью':'К хвоинке';
  }else if(p>1){
   if(p>1.17)name=p<1.53?'Тихий океан':'Фитопланктон';
   action=routeEnd()?'К побережью':'К завитку'
  }
 }
 if(p===0&&goal===0)action='Прокрутите вниз';
 return [name,auto?'Пауза':interrupted?'Продолжить':action]
}
let level=-1,interrupted=null;
function refresh(){
 const shore=atFork(),[label,action]=title(),stop=p===2&&goal===2;
 if($('h1').textContent!==label){$('h1').textContent=label;document.title=label+' · science_sicktion'}
 const driving=!!auto;
 if(target&&tipTimer){clearTimeout(tipTimer);tipTimer=null;go.classList.remove('invite')}
 let fades=explorer()?[.72,1.305]:[.857];
 if(side===1)fades.push(...labels.slice(1).map(([k])=>k+1));
 else if(shoreRoute())fades.push(1.17,1.53);
 const visible=target?Math.min(...fades.map(x=>S(0,side===1?.017:.058,Math.abs(p-x)))):1;
 $('h1').style.opacity=.1+.9*visible;
 go.disabled=shore||!target;
 $('#locations').hidden=!inSpace();
 const pos=$('#position');
 pos.hidden=!target;
 if(target&&pos.dataset.key!==target.id){
   pos.dataset.key=target.id;
   pos.innerHTML=target.country+'<span>'+coords(target)+'</span>'
 }
 $('.zoom').classList.toggle('idle',!target);
 const span=go.querySelector('span');
 if(span.textContent!==action)span.textContent=action;
 const icon=go.querySelector('svg');
 icon.style.transform=stop?'rotate(180deg)':'';
 const shape=driving?'M9 6v12m6-12v12':interrupted?'M8 5l10 7-10 7z':'m6 10 6 6 6-6';
 const path=icon.querySelector('path');
 if(path.getAttribute('d')!==shape)path.setAttribute('d',shape);
 if(level!==Math.round(p*10)){
  level=Math.round(p*10);ticks.forEach((v,j)=>v.className=j===level?'here':j<level?'on':'')
 }
 back.disabled=!target||stop;
 const caption=inSpace()?'Снять выбор':p>1&&shoreRoute()?'К побережью':'К Земле';
 if(back.querySelector('span').textContent!==caption){
   back.querySelector('span').textContent=caption;
   back.setAttribute('aria-label',caption);
 }
 $('#minus').disabled=p===0;$('#plus').disabled=stop||shore||!target;
 screenCanvas.style.cursor=shore?'pointer':grab?'grabbing':'grab';
 for(const [b,n] of [[left,-1],[right,1]]){
  b.disabled=!shore;
  b.style.opacity=shoreRoute()?String(1-S(.0008,side===1?.01:.062,Math.abs(p-1))):'0';
  if(shoreRoute()&&Math.abs(p-1)<.09){
   const [x,y]=landmark(n);
   b.style.left=clamp(x*W,Math.min(80,W*.2),W-Math.min(80,W*.2))+'px';b.style.top=y*H+'px'
  }
 }
}
function next(){
 if(!target){promptPick();return}
 if(auto||interrupted){toggle(!!auto);return}
 if(explorer())fly(routeEnd()?0:2);
 else if(!atFork())fly(p<1?1:p<2&&side!==0?2:1)
}
function home(){
 if(!target)return;
 if(inSpace()||p===0){auto=null;goal=p=0;deselect()}
 else fly(0)
}
function prev(){
 if(p>1&&shoreRoute())fly(1);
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
$('#plus').onclick=()=>step(treeRoute()?1/stops:.20);$('#minus').onclick=()=>step(treeRoute()?-1/stops:-.20);
$('#home').onclick=home;
$('#locations').onclick=()=>{stopSpin();if(target){cam.lon=target.lon;cam.lat=target.lat}repaint=true;picker.showModal()};
$('#info').onclick=()=>{
 $('#aboutTitle').textContent=target?.name||'Земля';
 $('#bio').innerHTML=target?.fact||'Пять мест на Земле. На Памире ищите снежного барса, в Австралии — светящийся гриб. Устье Кламата открывает два пути, в лес секвой и к фитопланктону Тихого океана.';
 info.showModal()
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
toggle(paused);$('#pause').onclick=()=>toggle(!paused);
const full=$('#full');
if(!document.fullscreenEnabled)full.hidden=true,full.style.display='none';
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{full.style.display='none'}};
document.addEventListener('fullscreenchange',()=>{full.classList.toggle('on',!!document.fullscreenElement);full.setAttribute('aria-label',document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран')});
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||info.open||picker.open)return;
 switch(e.key){
 case 'ArrowLeft':if(inSpace())cycle(-1);else choose(-1);break;
 case 'ArrowRight':if(inSpace())cycle(1);else choose(1);break;
 case 'ArrowDown':case '+':case '=':step(treeRoute()?.38/stops:.10);break;
 case 'ArrowUp':case '-':step(treeRoute()?-.38/stops:-.10);break;
 case 'Home':home();break;
 case 'Escape':
   if(inSpace()&&!target&&window.frameElement)window.frameElement.closest('dialog')?.close();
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
 if(e.ctrlKey||e.metaKey||grab||info.open||picker.open)return;
 e.preventDefault();
 const m=e.deltaMode===1?17:e.deltaMode===2?H:1;
 let dx=m*(e.shiftKey?e.deltaY||e.deltaX:e.deltaX),dy=m*e.deltaY;
 if(e.shiftKey||Math.abs(dx)>Math.abs(dy)*1.12){
   let t=performance.now();
   if(t-lastWheel>150||dx*wheelSum<0)wheelSum=0;
   lastWheel=t;
   if(inSpace()&&Math.abs(dx)>.01){
    deselect();cam.lon=wrap(cam.lon+dx*49/radius());
   }else if(atFork()){wheelSum+=dx;if(Math.abs(wheelSum)>42){choose(Math.sign(wheelSum));wheelSum=0}}
 }else if(treeRoute()){
   step(clamp(dy/Math.max(5100,H*5.2),-.034,.034))
 }else step(clamp(dy/Math.max(1120,H*1.52),-.19,.19));
},{passive:false});
function begin(e){
 if(grab||!e.isPrimary||e.button!==0||picker.open||info.open)return;
 const item=e.target.closest('[data-site]');
 if(!item&&e.target!==screenCanvas)return;
 const site=item&&sites.find(row=>row.id===item.dataset.site);
 const space=inSpace();
 if(space&&!cam.tween)stopSpin();
 interrupted=null;
 screenCanvas.setPointerCapture(e.pointerId);
 grab={id:e.pointerId,x:e.clientX,y:e.clientY,d:p,mode:'',fork:atFork(),site,space,
       lon:cam.lon,lat:cam.lat,px:e.clientX,py:e.clientY,time:e.timeStamp,vx:0,vy:0};
 if(auto){auto=null;goal=p;if(p<=1)side=0}
 repaint=true
}
document.querySelector('main').addEventListener('pointerdown',begin);
screenCanvas.onpointermove=e=>{
 const g=grab;if(!g||e.pointerId!==g.id)return;
 const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(!g.mode){
  if(Math.hypot(dx,dy)<6)return;
  if(g.space&&(!target||Math.abs(dx)>Math.abs(dy)*.8)){
    g.mode='rotate';deselect();
  }else g.mode=Math.abs(dx)>Math.abs(dy)?'x':'z';
 }
 if(g.mode==='rotate'){
   const speed=57/radius();
   cam.lon=wrap(g.lon-dx*speed);cam.lat=clamp(g.lat+dy*speed,-89.95,89.95);
   const elapsed=Math.max(8,e.timeStamp-g.time),k=speed*1000/elapsed;
   g.vx=mix(g.vx,clamp((g.px-e.clientX)*k,-240,240),.48);
   g.vy=mix(g.vy,clamp((e.clientY-g.py)*k,-130,130),.48);
   g.time=e.timeStamp;g.px=e.clientX;g.py=e.clientY;repaint=true
 }else if(g.mode==='z'&&target){
   const branch=g.d>1&&shoreRoute();
   goal=clamp(g.d-dy/(H*(side===1?3.2:.66)),branch?1:0,branch||explorer()?2:1);repaint=true
 }
};
function release(e){
 const g=grab;if(!g||g.id!==e.pointerId)return;grab=null;repaint=true;
 if(e.type!=='pointerup')return;
 const dx=e.clientX-g.x;
 if(g.mode==='rotate'){
   const damp=clamp(1-(e.timeStamp-g.time)/104);
   if(!paused&&!reduced){cam.vx=g.vx*damp;cam.vy=g.vy*damp}
 }else if(g.space&&!g.mode){
   if(g.site)selectSite(g.site);
   else if(target)deselect()
 }else if(g.fork&&g.mode==='x'&&Math.abs(dx)>32)choose(Math.sign(dx));
 else if(!g.mode&&g.fork){
   const im=images.coast,k=cover(im)*coastFit(),x=(g.x-W*.5)/(k*im.width)+.5,y=(g.y-H*.5)/(k*im.height)+.5;
   choose(x<(.534-.35*(y-.577)**2)?-1:1);
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])screenCanvas.addEventListener(type,release);
let lastPaint=0;
function frame(t){
 const dt=last?Math.min(.10,(t-last)*.001):0;last=t;
 if(!info.open&&!picker.open){
  if(!paused)now+=dt;
  const old=p;
  const turning=updateCamera(dt);
  const limit=sceneLimit();
  if(turning||p>=limit&&goal>p){ /* Preserve pending input until the camera and textures are ready. */ }
  else if(reduced&&!grab){
   if(goal<=limit){p=auto?.via??goal;goal=p;auto=null}
  }
  else if(auto){
   auto.t+=Math.min(auto.land?.045:.10,dt);
   let time=clamp(auto.t/auto.duration);
   p=mix(auto.from,goal,auto.land?dolly(time):ease(time));
   if(time===1){const via=auto.via;auto=null;p=goal;if(via!==null)fly(via)}
  }else{
   const inc=(goal-p)*(1-Math.exp(-dt/(grab?.058:.136)));
   const maxMove=treeRoute()?Math.min(.011,dt*(grab?.355:.205)):1;
   p+=clamp(inc,-maxMove,maxMove);
   if(Math.abs(p-goal)<.0004)p=goal;
  }
  if(p>old)p=Math.min(p,limit);
  moving=p!==old||turning||grab?.mode==='rotate';
  if(old>0&&p===0&&goal===0&&!interrupted)deselect();
  if(p<=1&&goal<=1)side=0;
  if(moving||wasMoving||repaint||(!paused&&t-lastPaint>96&&p<.60)){
   paint(p,side,now);lastPaint=t;
   if(moving||wasMoving||repaint)refresh();
   repaint=false
  }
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
