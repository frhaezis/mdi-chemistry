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
 {id:'klamath',name:'Калифорния',country:'США',subject:'Фитопланктон и секвойя',lat:41.46,lon:-124.09,
  where:'Устье Кламата',action:'К побережью',
  fact:'У устья реки Кламат выберите океан слева или лес справа. Зелёные полосы показывают, как течения распределяют фитопланктон. По цвету воды определить вид микроорганизмов нельзя. В лесу следуйте за освещённой ветвью до плоской хвоинки секвойи вечнозелёной, <i>Sequoia sempervirens</i>.'}
];
const rad=TAU/360, wrap=a=>a-360*Math.floor((a+180)/360);
const cam={lon:89,lat:16,vx:0,vy:0,tween:null};
let target=null,hot=null;
const shoreRoute=()=>target?.id==='klamath';
const inSpace=()=>p===0&&goal===0;
const radius=()=>Math.min(W*.414,H*.336);
const picker=document.querySelector('#picker'),markers=document.querySelector('#markers');
const coords=site=>[Math.abs(site.lat).toFixed(2)+'° '+(site.lat>0?'с. ш.':'ю. ш.'),Math.abs(site.lon).toFixed(2)+'° '+(site.lon>0?'в. д.':'з. д.')].join('  ·  ').replaceAll('.',(dot,i,s)=>/\d/.test(s[i+1])?',':'.');
function setupMarkers(){
 for(const site of sites){
  const pin=document.createElement('button'),legend=document.createElement('button');
  pin.className='pin';pin.id='pin-'+site.id;pin.innerHTML='<i></i>';
  pin.setAttribute('aria-label',site.name+' · '+site.subject);
  legend.className='legend';legend.tabIndex=-1;
  legend.innerHTML='<strong>'+site.name+'</strong><span>'+site.subject+'</span>';
  markers.append(pin,legend);
  for(const el of [pin,legend]){
    el.dataset.site=site.id;
    el.onpointerenter=e=>{if(e.pointerType==='mouse'&&!grab){hot=site;repaint=true}};
    el.onpointerleave=()=>{if(hot===site){hot=null;repaint=true}};
    el.onfocus=()=>{hot=site;repaint=true};
    el.onblur=()=>{hot=null;repaint=true};
    el.onclick=e=>{if(e.detail===0)selectSite(site)};
  }
  site.pin=pin;site.legend=legend;
  const item=document.createElement('button');
  item.id='route-'+site.id;
  item.innerHTML='<div><strong>'+site.name+'</strong><span>'+site.country+'</span></div><em>'+site.subject+'</em><svg viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
  item.onclick=()=>{picker.close();selectSite(site)};
  $('#choices').append(item)
 }
}
function stopSpin(){cam.tween=null;cam.vx=cam.vy=0}
function deselect(){
 stopSpin();target=hot=null;interrupted=null;repaint=true;
}
function selectSite(site){
 if(!site||!inSpace())return;
 stopSpin();target=site;hot=null;
 requestScene(site.id);
 const dx=wrap(site.lon-cam.lon),dy=site.lat-cam.lat;
 if(reduced||Math.abs(dx)+Math.abs(dy)<.1){
  cam.lon=site.lon;cam.lat=site.lat;
 }else cam.tween={x:cam.lon,y:cam.lat,dx,dy,t:0,duration:.42+Math.hypot(dx,dy)/137};
 repaint=true
}
function cycle(dir){
 if(!inSpace())return;
 const n=sites.length,from=target?sites.indexOf(target):(dir>0?1:2);
 selectSite(sites[(from+n+dir)%n]);
}
function updateCamera(dt){
 if(cam.tween){
  const turn=cam.tween;
  turn.t+=dt;
  const u=ease(clamp(turn.t/turn.duration));
  cam.lon=turn.x+turn.dx*u;cam.lat=turn.y+turn.dy*u;
  if(u===1){cam.tween=null;cam.lon=target.lon;cam.lat=target.lat}
  return true
 }
 if(!target&&!grab&&!paused&&!reduced&&(cam.vx||cam.vy)){
  const decay=Math.exp(-dt*6.8);
  cam.lon=wrap(cam.lon+cam.vx*(1-decay)/6.8);
  cam.lat=clamp(cam.lat+cam.vy*(1-decay)/6.8,-89.95,89.95);
  cam.vx*=decay;cam.vy*=decay;
  if(Math.abs(cam.vx)+Math.abs(cam.vy)<.4)stopSpin();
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
 return {x:W*.5+x*mag,y:view.y+y*mag,vis:S(1/D,1/D+.115,z)};
}
function drawMarkers(view){
 const wide=W*.5-view.r>=174&&H>=560;
 const steering=grab?.mode==='rotate'||Math.abs(cam.vx)+Math.abs(cam.vy)>21;
 const fade=1-S(.015,.205,p);
 let rows=[];
 for(const site of sites){
  const {pin,legend}=site,sel=site===target;
  const {x,y,vis}=project(site,view);
  const a=fade*vis*(target&&!sel?0:1);
  pin.hidden=a<=.001;legend.hidden=pin.hidden||sel||steering;
  pin.disabled=legend.disabled=!(inSpace()&&a>.20);
  if(pin.hidden)continue;
  const highlight=hot===site||sel;
  pin.classList.toggle('selected',sel);pin.classList.toggle('highlight',highlight);
  pin.style.opacity=a;pin.style.transform='translate3d('+(x-24)+'px,'+(y-24)+'px,0)';
  if(legend.hidden)continue;
  const dir=x>=W*.5?1:-1;
  const margin=wide?Math.min(view.r+Math.min(W*.042,63),W*.5-154):0;
  let tx=wide?W*.5+dir*margin:x+dir*24;
  let ty=wide?clamp(y+(y-view.y)*.14,H*.185,H*.747):y;
  let align=dir;
  if(!wide&&(tx<130||tx>W-130)){align=-dir;tx=x+align*24}
  rows.push({site,x,y,tx,ty,align,a,highlight})
 }
 markers.classList.toggle('narrow',!wide);
 rows.sort((a,b)=>a.ty-b.ty);
 for(let i=0;i<rows.length;i++){
  const row=rows[i],{x,y,tx,align,a,highlight,site}=row;
  const {legend}=site;
  const dy=wide?60:34;
  for(let j=0;j<i;j++){
   const prev=rows[j];
   if(Math.abs((tx+align*64)-(prev.tx+prev.align*64))<145&&row.ty-prev.ty<dy)row.ty=prev.ty+dy;
  }
  const ty=row.ty;
  legend.style.opacity=a;
  legend.classList.toggle('highlight',highlight);
  legend.style.textAlign=align===1?'left':'right';
  legend.style.transform='translate3d('+tx+'px,'+ty+'px,0) translate('+(align>0?'0':'-100%')+', -50%)';
  if(wide){
   const ex=tx-align*11;
   out.save();out.globalAlpha=a*(highlight?.93:.61);
   out.strokeStyle=highlight?'#ffebbb':'#e0ecf7';out.lineWidth=highlight?1.15:.8;
   out.shadowColor='#030a13';out.shadowBlur=3;
   out.beginPath();out.moveTo(x+align*14,y);
   const elbow=ex-align*Math.min(45,Math.abs(ex-x)*.26);
   out.lineTo(elbow,ty);out.lineTo(ex,ty);out.stroke();out.restore()
  }
 }
}
