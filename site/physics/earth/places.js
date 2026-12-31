// Geographic bookmarks describe habitats. Points are regional, not sightings.
const sites=[
 {id:'magadi',name:'Озеро Магади',country:'Кения',subject:'Галофильная архея',lat:-1.90,lon:36.27,
  where:'Магади',action:'К солёной воде',land:'Рассол Магади',tint:[223,185,158],
  fact:'В щелочном рассоле озера Магади живёт архея <i>Natrialba magadii</i>. Цвет воды сам по себе не позволяет определить вид микроорганизма.'},
 {id:'pamir',name:'Памир',country:'Таджикистан',subject:'Снежный барс',lat:38.57,lon:73.33,
  where:'Восточный Памир',action:'К снежному барсу',land:'Снежный барс',tint:[193,209,221],
  fact:'Снежный барс <i>Panthera uncia</i> населяет высокогорья Центральной Азии. Пятна и розетки на его шерсти разбивают силуэт среди скал.'},
 {id:'taiga',name:'Сибирская тайга',country:'Россия',subject:'Почвенная бактерия',lat:58.56,lon:103.28,
  where:'Восточная Сибирь',action:'К лесной подстилке',land:'Лесная подстилка',tint:[200,207,188],
  fact:'Под мхом накапливаются хвоя и фрагменты коры. В лесной почве встречаются спорообразующие бактерии, в том числе сенная палочка <i>Bacillus subtilis</i>.'},
 {id:'australia',name:'Эвкалиптовый лес',country:'Австралия',subject:'Светящийся гриб',lat:-37.56,lon:145.67,
  where:'Штат Виктория',action:'К светящемуся грибу',land:'Светящийся гриб',tint:[97,124,145],
  fact:'В лесах юго-востока Австралии на древесине растёт <i>Omphalotus nidiformis</i>. У этого гриба особенно хорошо заметно свечение пластинок под шляпкой.'},
 {id:'rapa',name:'Остров Пасхи',country:'Чили',subject:'Человек',lat:-27.1259,lon:-109.276,
  where:'Рапа-Нуи',action:'К путешественнику',land:'Человек',
  fact:'На берегу у Аху Тонгарики видны каменные фигуры моаи. Следуйте за человеком в рыжей куртке. В коже кисти проходят мелкие сосуды. В их просвете можно рассмотреть эритроциты, а из каталога перейти к другим клеткам человека.'},
 {id:'syria',name:'Дейр-эз-Зор',country:'Сирия',subject:'Мягкая пшеница',lat:35.345,lon:40.15111,
  where:'Долина Евфрата',action:'Вдоль Евфрата',land:'Мягкая пшеница',
  fact:'От подвесного моста в Дейр-эз-Зоре проследим путь воды вниз по Евфрату. У Букраса оросительные каналы отводят часть речной воды к полям мягкой пшеницы (<i>Triticum aestivum</i>).'},
 {id:'klamath',name:'Калифорния',country:'США',subject:'Фитопланктон и секвойя',lat:41.53,lon:-124.084,
  where:'Устье Кламата',action:'К побережью',
  fact:'У устья реки Кламат выберите океан слева или лес справа. Зелёные полосы показывают, как течения распределяют фитопланктон. По цвету воды определить вид микроорганизмов нельзя. В лесу следуйте за освещённой ветвью до плоской хвоинки секвойи вечнозелёной, <i>Sequoia sempervirens</i>. Продолжайте спуск под кожицу хвоинки к мезофиллу и одной из его клеток.'}
];
const rad=TAU/360, wrap=a=>a-360*Math.floor((a+180)/360);
const cam={lon:89,lat:16,vx:0,vy:0,tween:null,zoom:0,dest:0,anchor:null};
let target=null;
const shoreRoute=()=>target?.id==='klamath';
const inSpace=()=>p===0&&goal===0;
const radius=()=>Math.min(W*.414,H*.336);
const picker=$('#picker'),markers=$('#markers');
const coords=site=>[Math.abs(site.lat).toFixed(2)+'° '+(site.lat>0?'с. ш.':'ю. ш.'),Math.abs(site.lon).toFixed(2)+'° '+(site.lon>0?'в. д.':'з. д.')].join('  ·  ').replaceAll('.',(dot,i,s)=>/\d/.test(s[i+1])?',':'.');
function setupMarkers(){
 for(const site of sites){
  const pin=document.createElement('button');
  pin.className='pin';pin.id='pin-'+site.id;pin.innerHTML='<i></i>';
  pin.setAttribute('aria-label',site.name+' · '+site.subject);
  pin.dataset.site=site.id;pin.onclick=e=>{if(e.detail===0)openSite(site)};
  markers.append(pin);
  site.pin=pin;
  addThread(pin);
  const item=document.createElement('button');
  item.id='route-'+site.id;
  item.innerHTML='<div><strong>'+site.name+'</strong><span>'+site.country+'</span></div><em>'+site.subject+'</em><svg viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
  item.onclick=()=>{
   picker.close();openSite(site,true)
  };
  $('#choices').append(item)
 }
 addThread(left);addThread(right)
}
function stopSpin(){cam.tween=null;cam.vx=cam.vy=0;cam.dest=cam.zoom;cam.anchor=null}
function deselect(){
 stopSpin();target=null;interrupted=null;repaint=true
}
function openSite(site,fromList=false){
 selectSite(site,fromList);
 if(site.id==='syria'&&target===site)fly(routeMax())
}
function selectSite(site,fromList=false){
 if(!site||!inSpace())return;
 releaseProbe();
 stopSpin();target=site;
 pruneScenes();
 requestScene(site.id);
 const dx=wrap(site.lon-cam.lon),dy=site.lat-cam.lat;
 // Selecting a visible bookmark must preserve the current ground scale,
 // including when it was selected from the list on a small screen.
 const pin=project(site,worldView(cam.zoom,0));
 const wide=fromList&&cam.zoom>0&&(!pin.vis||pin.x<0||pin.x>W||pin.y<0||pin.y>H);
 if(reduced||!wide&&Math.abs(dx)+Math.abs(dy)<.001){
  cam.lon=site.lon;cam.lat=site.lat;
  if(wide)cam.dest=cam.zoom=0
 }else cam.tween={x:cam.lon,y:cam.lat,dx,dy,start:cam.zoom,wide,t:0,duration:.42+Math.hypot(dx,dy)/137+(wide?cam.zoom*.18:0)};
 repaint=true
}
function cycle(dir){
 if(!inSpace())return;
 const n=sites.length,from=target?sites.indexOf(target):(dir>0?1:2);
 selectSite(sites[(from+n+dir)%n],true)
}
const maxZoom=8.5;
function zoomWorld(amount,x,y){
 const view=worldView(cam.zoom,now);
 cam.vx=cam.vy=0;
 if((cam.dest-cam.zoom)*amount<0)cam.dest=cam.zoom;
 cam.dest=clamp(cam.dest+amount,0,maxZoom);
 // A wheel gesture keeps the same geographical point under the cursor.
 // An off-globe gesture and the +/- buttons zoom about the centre.
 const point=x!==undefined?groundPoint(view,x,y):null;
 cam.anchor=point?{point,x,y}:null;
 repaint=true
}
function updateCamera(dt){
 if(cam.tween){
  const turn=cam.tween;
  turn.t+=dt;
  const u=clamp(turn.t/turn.duration),pan=turn.wide?S(.38,1,u):ease(u);
  if(turn.wide)cam.dest=cam.zoom=turn.start*(1-S(0,.64,u));
  cam.lon=turn.x+turn.dx*pan;cam.lat=turn.y+turn.dy*pan;
  if(u===1){cam.tween=null;cam.lon=target.lon;cam.lat=target.lat}
  return true
 }
 if(!target&&cam.zoom!==cam.dest){
  const diff=cam.dest-cam.zoom;
  cam.zoom=reduced||Math.abs(diff)<.001?cam.dest:cam.zoom+clamp(diff*(1-Math.exp(-dt/.125)),-dt*2.85,dt*2.85);
  const anchor=cam.anchor;
  if(anchor)lockPoint(anchor.point,worldView(cam.zoom,now),anchor.x,anchor.y);
  return true
 }
 if(!target&&!grab&&!paused&&!reduced&&(cam.vx||cam.vy)){
  const decay=Math.exp(-dt*6.8);
  cam.lon=wrap(cam.lon+cam.vx*(1-decay)/6.8);
  cam.lat=clamp(cam.lat+cam.vy*(1-decay)/6.8,-89.95,89.95);
  cam.vx*=decay;cam.vy*=decay;
  if((Math.abs(cam.vx)+Math.abs(cam.vy))*2**cam.zoom<.4)stopSpin();
  return true
 }
 return false
}
function project(site,view){
 // Inverse of the ray/sphere intersection in globe.js. Visibility ends at the tangent cone.
 const a=view.lat,b=site.lat*rad,L=wrap(site.lon-view.lon)*rad;
 const x=Math.cos(b)*Math.sin(L),z0=Math.cos(b)*Math.cos(L);
 const y=Math.sin(a)*z0-Math.cos(a)*Math.sin(b),z=Math.cos(a)*z0+Math.sin(a)*Math.sin(b);
 const D=Math.hypot(1,view.f/view.r),mag=view.f/(D-z);
 return {x:(view.x??W*.5)+x*mag,y:view.y+y*mag,vis:S(1/D,1/D+.115,z)}
}
function drawMarkers(view){
 // Keep a small destination visible while the island, valley or
 // shoreline is smaller than the locator ring, including on phones.
 const gained=p?(viewScale(view)-viewScale(worldView(cam.zoom,0)))*25000/earthRadius:0;
 const locator=1-S(3,40,gained);
 for(const site of sites){
  const {pin}=site,sel=site===target;
  const {x,y,vis}=project(site,view);
  pin.hidden=vis<.18||x<0||x>W||y<0||y>H||!!target&&!sel;
  pin.disabled=!inSpace();
  if(pin.hidden)continue;
  pin.classList.toggle('selected',sel);
  pin.style.transform='translate3d('+(x-24)+'px,'+(y-24)+'px,0)';
  pin.thread.x=x;pin.thread.y=y;
  pin.thread.vis=vis*locator
 }
}


// Project the route anchors each time the camera moves, but simulate the
// translucent wake independently, even when the underlying map is static.
const threads=[],probe={x:0,y:0,until:0,touch:false,present:false,clearing:0,scale:1};
const drawSilk=createSilkLayer();
const reticle=$('#reticle'),stage=$('main');
function addThread(button){
 button.thread={button,x:0,y:0,vis:1,strength:0};
 threads.push(button.thread)
}
function releaseProbe(){
 probe.present=false;probe.until=0;
 stage.classList.remove('probing')
}
function sense(e){
 if(!e.isPrimary)return;
 if(e.target.closest('header,footer,.center,dialog,#waiting')){releaseProbe();return}
 probe.x=e.clientX;probe.y=e.clientY;probe.touch=e.pointerType==='touch';
 probe.present=true;
 probe.until=performance.now()+(probe.touch?2000:3600)
}
stage.addEventListener('pointermove',sense);
stage.addEventListener('pointerdown',sense);
stage.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')releaseProbe()});
stage.addEventListener('pointercancel',releaseProbe);
window.addEventListener('blur',releaseProbe);
function traceThreads(t,dt){
 const coast=atFork();
 const view=coast?{}:inSpace()&&!target?worldView(cam.zoom,now):null;
 const inside=view&&(coast||Math.hypot(probe.x-W/2,probe.y-view.y)<view.r);
 const available=inside&&probe.present&&!grab?.mode&&!info.open&&!picker.open;
 const active=available&&t<probe.until;
 const scale=clamp(Math.min(W,H)/(coast?935:1150),.55,1.14);
 // Keep the ground fixed. Only the cloud layer is displaced below the cursor.
 probe.scale=scale;
 probe.clearing=paused||reduced||!view||coast||grab?.mode?0:
   mix(probe.clearing,active?1:0,1-Math.exp(-dt*(active?12:5)));
 const staticView=reduced||!$('#globe');
 const points=[];
 stage.classList.toggle('probing',!!(available&&!probe.touch));
 if(available&&!probe.touch)reticle.style.transform='translate3d('+probe.x+'px,'+probe.y+'px,0)';
 for(const [i,strand] of threads.entries()){
  const {button,x,y,vis}=strand;
  const fork=button===left||button===right;
  const selected=button.classList.contains('selected');
  const enabled=fork?coast:!button.hidden&&inSpace()&&!target;
  const dx=(x-probe.x)/scale,dy=(y-probe.y)/scale,d=Math.hypot(dx,dy);
  const near=enabled&&active?1-S(113,369,d):0;
  const focus=enabled&&(button.matches(':focus-visible')||available&&!probe.touch&&button.matches(':hover'));
  const a=near-strand.strength;
  const instant=staticView||!enabled||!!grab?.mode||Math.abs(a)<.004;
  strand.strength=instant?near:mix(strand.strength,near,1-Math.exp(-dt*(a>0?13:8)));
  const strength=strand.strength*vis*(1-S(375,445,d));
  const opacity=selected?vis:focus?1:Math.max(strength,fork&&enabled?.32:0);
  if(+button.style.opacity!==opacity)button.style.opacity=opacity;
  if(strength>.003)points.push([512+dx,512+dy,strength,i])
 }
 if(points.length>3){points.sort((a,b)=>b[2]-a[2]);points.length=3}
 drawSilk(t,dt,scale,grab?.mode?null:view,active,points)
}
