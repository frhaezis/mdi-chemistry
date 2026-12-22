import {cepheid} from './cepheid.js';
import {historyButton} from '../../../discovery.js';
import {chapterStory,microStory} from './stories.js';
import * as THREE from '../../../engine/three.module.min.js';
import {routes} from './routes.js';
import {drawCosmos,openWeb} from './universe.js';
import {micro} from './micro.js';
import {markup} from './view.js';

const worlds=['earth','moon','mars','saturn','sun'];
const asset=path=>new URL(path,import.meta.url).href;

// This is an Earth workspace, with the same atlas camera and search as
// the microscope. The extra WebGL scene only models other bodies and magma.
export async function createCosmos(host,owner){
 const root=host.shadowRoot??host.attachShadow({mode:'open'});
 root.innerHTML=markup;
 await Promise.all(['journey.css','../../../discovery.css'].map(file=>new Promise((resolve,reject)=>{
  const style=document.createElement('link');
  style.rel='stylesheet';style.href=asset(file);
  style.onload=resolve;style.onerror=()=>reject(Error(file));
  root.prepend(style)
 })));
const $ = id => root.getElementById(id);
const drawMicro=micro(root);
const stage = $('cosmos-stage');
const canvas = $('object'),earth=$('terrestrial');
const diagram = $('diagram');
const fallback = $('planetFallback');
const base = $('base');
const overlay = $('overlay');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const {space,sky,past,universe}=routes;
const positions={space:0,sky:0,past:0,universe:0};
const objects = {
  'Земля':[0x1762a1,-.23,-.52], 'Луна':[0x88868b,.0,.1],
  'Марс':[0xb76442,.04,.3], 'Сатурн':[0xc5a384,.15,.25], 'Солнце':[0xffc168,0,0]
};
let route='space', body='Земля', infrared=true, showOrbits=false;
let yaw=0, tilt=0, frame=0, lastKey, exposure=false;
const openCepheid=cepheid(root);
const story=historyButton(()=>chapterStory(route,Number($('chapter').value),body));
$('info').before(story);
$('microHeading').before(historyButton(()=>microStory(Number($('micro').value))));
const quiet=$('quiet');quiet.checked=motion.matches;
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};

let renderer, scene, camera, sphere, rings, young;
const turns=new Map();
function selectBody(name){
  if(name===body)return;
  turns.set(body,[yaw,tilt]);body=name;
  [yaw,tilt]=turns.get(name)??[0,0];
}
const landmarks=[
  ['Амазонка',-54.7,-2.4],['Анды',-69.6,-21.5],['Атлантика',-27,-28]
].map(([label,lon,lat])=>{
  const tag=document.createElement('span');
  tag.textContent=label;tag.className='geo-label';tag.hidden=true;stage.append(tag);
  return {tag,lon,lat};
});
function locate(points,w,h,p){
  const used=[];
  for(const [i,{x,y,vis}] of points.entries()){
    if(vis<.5||y<75||y>h*.64||x<15||x>w-15||used.some(([u,v])=>Math.abs(x-u)<120&&Math.abs(y-v)<45))continue;
    const {tag}=landmarks[i];
    tag.hidden=false;tag.style.left=x+'px';tag.style.top=y+'px';
    tag.classList.toggle('west',x>w*.56);
    tag.style.opacity=smooth((p-2.67)/.33)*(1-smooth((p-3.24)/.65));
    used.push([x,y]);
  }
}
const textures={};
try {
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(32,1,.1,100);
  camera.position.z=5.9;
  const light=new THREE.DirectionalLight(0xffe6c6,2.4);
  light.position.set(-3,3,5);
  scene.add(light,new THREE.HemisphereLight(0xe4ddff,0x281638,1.35));
  sphere=new THREE.Mesh(new THREE.SphereGeometry(1,72,48),new THREE.MeshStandardMaterial({roughness:1}));
  scene.add(sphere);
  // An illustrative thermal reconstruction on the same rotating surface.
  const heat=new THREE.ShaderMaterial({
    uniforms:{epoch:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec3 surface;
      varying vec3 normalView;
      varying vec3 view;
      void main(){
        surface=position;
        normalView=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        view=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec3 surface;
      varying vec3 normalView;
      varying vec3 view;
      uniform float epoch;
      float hash(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise3(vec3 p){
        vec3 a=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        vec3 x=vec3(1.,0.,0.),y=x.yxz,z=x.yzx;
        return mix(mix(mix(hash(a),hash(a+x),u.x),mix(hash(a+y),hash(a+x+y),u.x),u.y),
                   mix(mix(hash(a+z),hash(a+z+x),u.x),mix(hash(a+z+y),hash(a+z+x+y),u.x),u.y),u.z);
      }
      float fbm(vec3 p){
        float f=0.,a=.54;
        for(int i=0;i<6;i++){f+=a*noise3(p);p=p.yzx*2.08+7.13;a*=.47;}
        return f;
      }
      void main(){
        vec3 p=normalize(surface);
        float terrain=fbm(p*3.1);
        float detail=fbm(p*14.+terrain*7.);
        float rough=noise3(p*125.);
        float fissure=abs(detail-.5);
        float edge=1.-max(0.,dot(normalize(normalView),normalize(view)));
        float front=epoch*1.52-terrain-.1;
        float melt=smoothstep(.02,.41,front);
        float cracks=exp(-fissure*88.)+ .48*exp(-fissure*22.);
        float lava=(cracks+.25)*smoothstep(.29,.64,terrain+.13*rough)*melt;
        vec3 rock=vec3(.085,.056,.075)*(.28+detail+rough*.52);
        vec3 color=rock+vec3(1.42,.37,.045)*lava+vec3(.15,.43,.12)*pow(lava,3.);
        color+=vec3(.7,.19,.09)*pow(edge,3.);
        gl_FragColor=vec4(color,smoothstep(-.19,.25,front+.10*(rough-.5)));
      }`
  });
  young=new THREE.Mesh(new THREE.SphereGeometry(1.002,96,64),heat);
  young.visible=false;sphere.add(young);

  rings=new THREE.Mesh(new THREE.RingGeometry(1.22,1.87,96),new THREE.MeshBasicMaterial({color:0xc0a37a,transparent:true,opacity:.72,side:THREE.DoubleSide}));
  sphere.add(rings);
  rings.rotation.x=1.11;
  textures['Луна']=new THREE.TextureLoader().load(asset('moon.jpg'),requestPaint,undefined,()=>{delete textures['Луна'];requestPaint();});
  textures['Луна'].colorSpace=THREE.SRGBColorSpace;
}catch{canvas.dataset.fallback='true';}
// Illustrative albedo maps for worlds without a photographic plate.
const illustratedMaps = new Map();
function materialMap(name){
  if(illustratedMaps.has(name))return illustratedMaps.get(name);
  const surface=document.createElement('canvas');surface.width=640;surface.height=320;
  const c=surface.getContext('2d'), pixels=c.createImageData(640,320);
  const tones=name==='Марс'?[[108,57,38],[212,135,88]]:
    name==='Сатурн'?[[155,130,108],[225,202,163]]:[[226,118,36],[255,217,117]];
  for(let j=0;j<320;j++){
    const lat=(.5-j/320)*Math.PI;
    for(let i=0;i<640;i++){
      const lon=i/640*Math.PI*2;
      const gx=Math.cos(lon)*Math.cos(lat),gy=Math.sin(lon)*Math.cos(lat),gz=Math.sin(lat);
      const mottling=(Math.sin(7*gx+4*gy-8*gz)+.50*Math.sin(17*gy-12*gz+5*gx)+
        .26*Math.sin(38*gx+15*gy+29*gz)+.12*Math.sin(62*gy-51*gx))/3.76;
      let v=.5+mottling;
      if(name==='Сатурн')v=.5+.22*Math.sin(19*lat+.19*Math.sin(3*lon))+.13*Math.cos(57*lat)+mottling*.12;
      if(name==='Солнце')v=.55+.18*Math.cos(100*gx+3*Math.sin(45*gy))*Math.sin(93*gz+4*Math.cos(37*gx))+mottling*.39;
      const frost=name==='Марс'?clamp((Math.abs(lat)-1.21+mottling*.17)*5):0;
      const n=(j*640+i)*4;
      for(let k=0;k<3;k++){
        const channel=tones[0][k]+(tones[1][k]-tones[0][k])*clamp(v);
        pixels.data[n+k]=channel*(1-frost)+[216,210,191][k]*frost;
      }
      pixels.data[n+3]=255;
    }
  }
  c.putImageData(pixels,0,0);
  const texture=new THREE.CanvasTexture(surface);texture.colorSpace=THREE.SRGBColorSpace;
  const result={texture,url:surface.toDataURL('image/webp',.83)};
  illustratedMaps.set(name,result);return result;
}
let lastView,origin;
function drawGlobe(name,opacity,close=0){
  for(const {tag} of landmarks)tag.hidden=true;
  const w=stage.clientWidth,h=stage.clientHeight;
  const p=route==='space'?positions.space:4;
  const epoch=route==='past'?smooth(positions.past):0;
  const isEarth=name==='Земля';
  const turn=smooth((p-3.08)/.92);
  earth.hidden=!isEarth||!opacity;
  fallback.hidden=canvas.hidden=true;
  if(!opacity)return;
  if(isEarth){
    // Geographical chapters use the real globe, down to exactly the same
    // projection at handoff. No second globe, map or private set of tiles.
    const delta=((origin.lon+60+540)%360)-180;
    lastView={lon:-60+(delta-yaw*180/Math.PI)*turn,
      lat:clamp(-12+(12+origin.lat+tilt*180/Math.PI)*turn,-89,89),
      zoom:Math.max(0,close)*1.6};
    const view=owner.draw(earth,lastView,landmarks);
    if(!view)return;
    earth.style.opacity=opacity;
    earth.style.filter=epoch&&!renderer?'sepia('+epoch+') saturate('+(1+3*epoch)+')':'';
    if(p>2.67&&p<3.89)locate(view.points,w,h,p);
    if(!epoch||!renderer)return;
    // The early surface is a transparent thermal layer registered to the
    // atlas sphere. The day/night photography stays in the atlas renderer.
    camera.fov=360/Math.PI*Math.atan(h/(2*view.f));
    camera.position.z=Math.hypot(1,view.f/view.r);
    camera.setViewOffset(w,h,0,h*.5-view.y,w,h);
    sphere.rotation.set(view.lat,-Math.PI/2-view.lon*Math.PI/180,0);
  }else{
    const radius=Math.min(.39*w,.304*h)*(name==='Сатурн'?.66:1);
    const [color,u,v]=objects[name];
    if(!renderer){
      fallback.hidden=false;
      fallback.style.setProperty('--tone','#'+color.toString(16).padStart(6,'0'));
      fallback.style.backgroundImage='url("'+(name==='Луна'?asset('moon.jpg'):materialMap(name).url)+'")';
      fallback.style.width=(2*radius)+'px';
      fallback.style.backgroundPosition=(50+yaw*20)+'% 50%';
      fallback.style.opacity=opacity;
      fallback.dataset.body=name;
      return;
    }
    camera.fov=32;camera.position.z=Math.hypot(1,h/(2*radius*Math.tan(16*Math.PI/180)));
    camera.setViewOffset(w,h,0,h*.09,w,h);
    sphere.rotation.set(tilt+u,yaw+v,0);
    const oldMap=sphere.material.map;
    sphere.material.map=textures[name]??(name==='Луна'?null:materialMap(name).texture);
    sphere.material.color.setHex(sphere.material.map?0xffffff:color);
    sphere.material.emissive.setHex(name==='Солнце'?0xd98628:0);
    sphere.material.emissiveMap=name==='Солнце'?sphere.material.map:null;
    sphere.material.emissiveIntensity=name==='Солнце'?.7:0;
    if(oldMap!==sphere.material.map)sphere.material.needsUpdate=true;
  }
  canvas.hidden=false;
  canvas.style.opacity=opacity;
  const ratio=renderer.getPixelRatio();
  if(Math.abs(canvas.width-w*ratio)>1 || Math.abs(canvas.height-h*ratio)>1)renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  sphere.material.visible=!isEarth;
  young.visible=epoch>0;
  young.material.uniforms.epoch.value=epoch;
  rings.visible=name==='Сатурн';
  renderer.render(scene,camera);
}
function options(items){
  $('options').replaceChildren(...items.map(([label,active,click])=>{
    const button=document.createElement('button');
    button.textContent=label;
    if(active!==null)button.setAttribute('aria-pressed',active);
    button.onclick=click;
    return button;
  }));
  $('options').hidden=items.length===0;
}
function goto(next,value){
  const previous=route;route=next;
  if(previous!==next){$('chapter').replaceChildren(...routes[next].map((r,i)=>new Option(r[0],i)));}
  if(next==='past' && previous!=='past')selectBody('Земля');
  if(value!==undefined)positions[next]=value;
  requestPaint();
}
function move(amount){
  const n=routes[route].length;
  positions[route]=route==='universe'?((positions[route]+amount)%n+n)%n:clamp(positions[route]+amount,0,n-1);
  requestPaint();
}
function requestPaint(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
}
function panel(index,showGlobe){
  const rewinding=route==='past'&&positions.past>.025&&positions.past<.97;
  const key=[route,index,body,infrared,exposure,showOrbits,showGlobe,rewinding].join('/');
  if(key===lastKey)return;
  const active=root.activeElement,wasInside=$('options').contains(active);
  lastKey=key;
  $('clock').hidden=!(route==='sky' && index===3 && showOrbits);
  const row=routes[route][index];
  $('title').textContent=route==='space' && index===5?body:row[0];
  $('time').textContent=route==='space'&&index===4?'Масштаб · сегодня · поверни глобус':row[1];$('sheetTitle').textContent=$('title').textContent;
  $('sheetTime').textContent=row[1];$('description').textContent=row[2];
  if(rewinding){
    $('title').textContent=$('sheetTitle').textContent='Земля в прошлом';
    $('time').textContent=$('sheetTime').textContent='Отмотка времени · реконструкция';
    $('description').textContent='Положение камеры сохраняется. Меняется эпоха. Переход между современным обликом и моделью молодой Земли условен и не показывает точную историю материков.';
  }
  const refs={space:'https://science.nasa.gov/solar-system/',past:'https://science.nasa.gov/solar-system/facts/',
    sky:'https://science.nasa.gov/universe/galaxies/',universe:'https://science.nasa.gov/universe/overview/'};
  const center=route==='sky' && index===3;
  if(center && showOrbits)$('time').textContent='Условная схема · общий фокус трёх орбит';
  $('source').href=center?'https://www.nobelprize.org/prizes/physics/2020/popular-information/':refs[route];
  $('source').textContent=center?'Нобелевская премия по физике · 2020':'NASA · Подробнее';
  for(const name of ['space','sky','universe'])$(name).setAttribute('aria-pressed',route===name);
  $('past').setAttribute('aria-pressed',route==='past');
  $('chapter').value=index;
  if(route==='space' && index>=4&&showGlobe){
    options(Object.keys(objects).map(name=>[name,body===name,()=>{
      selectBody(name);positions.space=name==='Земля'?4:5;requestPaint();
    }]));
  }else if(route==='sky' && index===1){
    options([['На Андромеду',null,()=>goto('sky',2)],['На Стрелец A*',null,()=>goto('sky',3)]]);
  }else if(route==='sky' && index===2){
    options([['Короткая выдержка',!exposure,()=>{exposure=false;requestPaint();}],['Длинная выдержка',exposure,()=>{exposure=true;requestPaint();}],
      ['Цефеида · расстояние',null,openCepheid],['К центру Млечного Пути',null,()=>goto('sky',3)]]);
  }else if(route==='sky' && index===3){
    options([['Видимый свет',!infrared,()=>{infrared=false;showOrbits=false;requestPaint();}],
      ['Инфракрасный свет',infrared,()=>{infrared=true;requestPaint();}],
      ['Орбиты звёзд',showOrbits,()=>{showOrbits=!showOrbits;infrared=true;requestPaint();}],
      ['К Андромеде',null,()=>goto('sky',2)]]);
  }else if(route==='past' && index===past.length-1){
    options([['Наблюдать Андромеду',null,()=>goto('sky',2)],['Космическая история',null,()=>goto('universe',10)]]);
  }else if(route==='universe'&&index===11){
    options([['Сравнить плотность галактик',null,()=>openWeb(root)]]);
  }else if(route==='universe' && (index===6||index===7)){
    options([['Ранняя шкала',null,()=>{$('microSheet').showModal();drawMicro();}]]);
  }else options([]);
  if(wasInside){const same=[...$('options').children].find(b=>b.textContent===active.textContent);(same??stage).focus({preventScroll:true});}
}
function drawDiagram(index,t){
  const lunar=route==='past' && index===2;
  const galactic=route==='sky' && index===3 && showOrbits;
  const dust=route==='sky' && index===3 && !infrared;
  diagram.hidden=!lunar&&!galactic&&!dust;
  if(diagram.hidden)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(diagram.width!==w||diagram.height!==h){diagram.width=w;diagram.height=h;}
  const c=diagram.getContext('2d');
  if(!c)return;
  c.clearRect(0,0,w,h);
  const x=w*.53,y=h*(galactic ? .315:.38),s=Math.min(w,h)*.15;
  if(dust){
    const haze=c.createLinearGradient(0,h*.25,w,h*.75);
    for(const [at,col] of [[0,'#1c112300'],[.32,'#321b24b8'],[.54,'#17101be8'],[.74,'#261323b0'],[1,'#27192b00']])haze.addColorStop(at,col);
    c.fillStyle=haze;c.fillRect(0,0,w,h);
  }
  if(galactic){
    const time=Number($('phase').value)/1000;
    // Unprojected Kepler ellipses with the same central mass. Equal intervals
    // of mean anomaly sweep equal areas. Other periods scale as a^(3/2).
    for(const [i,angle] of [-1.12,.18,2.52].entries()){
      const major=s*(.75+i*.17), minor=major*(.50+i*.10);
      const e=Math.sqrt(1-(minor/major)**2),focus=e*major;
      const mean=2*Math.PI*time*(s*.75/major)**1.5+i*2.08;
      const point=m=>{
        let E=m;
        for(let j=0;j<12;j++)E-=(E-e*Math.sin(E)-m)/(1-e*Math.cos(E));
        return [major*Math.cos(E)-focus,minor*Math.sin(E)];
      };
      c.save();c.translate(x,y);c.rotate(angle);
      c.strokeStyle=i?'#efc791ad':'#ffe6ae';c.lineWidth=i?1:1.75;
      c.beginPath();c.ellipse(-focus,0,major,minor,0,0,Math.PI*2);c.stroke();
      const [px,py]=point(mean);
      if(!i){
        c.beginPath();c.moveTo(0,0);
        for(let j=0;j<=60;j++)c.lineTo(...point(mean-.08*Math.PI*(1-j/60)));
        c.closePath();c.fillStyle='#ffcb6866';c.fill();
        const ratio=Math.sqrt(2*major/Math.hypot(px,py)-1);
        $('speed').textContent=(time*100).toLocaleString('ru')+' % · v/v₀ = '+ratio.toFixed(2).replace('.',',');
        c.save();c.translate(px,py);c.rotate(-angle);c.font='bold 16px system-ui';
        c.fillStyle='#ffdd98';c.fillText('A',9,-7);c.restore();
      }
      c.fillStyle=i?'#fff':'#ffe187';c.shadowColor='#fed299';c.shadowBlur=10;
      c.beginPath();c.arc(px,py,i?3.5:5,0,7);c.fill();
      c.restore();
    }
    c.beginPath();c.arc(x,y,4.5,0,2*Math.PI);c.fillStyle='#100c19';c.fill();c.strokeStyle='#ffdb95';c.stroke();
  }
  if(lunar){
    c.save();c.translate(x,y);c.rotate(-.27);
    const spread=1-smooth(Math.abs(positions.past-2)/.4);
    for(let i=0;i<110;i++){
      const a=i*2.399963, r=s*(.25+spread*(.7+(i%11)*.082));
      c.fillStyle=i%3?'#ffc38b':'#e9a475';
      const k=.7+i%4*.25;
      c.globalAlpha=spread*.83;c.fillRect(Math.cos(a)*r,Math.sin(a)*r*.43,k,k);
    }
    c.restore();
  }
}
function paint(){
  if(host.hidden||!stage.clientWidth||!stage.clientHeight)return;
  const p=positions[route],current=routes[route],n=Math.floor(p),t=p-n,f=smooth(t);
  const index=route==='universe'?n:Math.min(current.length-1,Math.floor(p+.42));
  if(route==='space'){
    if(index<5)selectBody('Земля');
    else if(body==='Земля')selectBody('Луна');
  }
  let path='cosmos/'+route+'/'+index;
  if(route==='space'&&index===5)path+='/'+worlds[Object.keys(objects).indexOf(body)];
  owner.book(path);
  const next=current[n+1]??current[n];
  base.style.backgroundImage='url("'+asset(current[n][3])+'")';overlay.style.backgroundImage='url("'+asset(next[3])+'")';
  const focus=file=>file==='river.webp'?'62% 18%':file==='impact.webp'?'77% 50%':'center';
  base.style.backgroundPosition=focus(current[n][3]);
  overlay.style.backgroundPosition=focus(next[3]);
  const crossing=route==='space'&&n===2;
  overlay.style.opacity=n===current.length-1?0:crossing?smooth((t-.58)/.42):f;
  const geographic=route==='space' && n<4||route==='past'&&n===0;
  // Hold a full-bleed plate beneath the geographic zoom until the next level fills the frame.
  base.style.transform=quiet.checked?'':`scale(${geographic?1:1+.12*f}) translateY(${route==='sky'&&n===0?12*f:0}%)`;
  overlay.style.transform=quiet.checked?'':`scale(${geographic?1+(n<2?1.25:.25)*(1-f):1.13-.13*f})`;
  const filter=i=>route==='sky' && i===3 && !infrared?'brightness(.43) saturate(.50)':
    route==='sky' && i===2&&!exposure?'brightness(.52) saturate(.70)':'';
  base.style.filter=filter(n);overlay.style.filter=filter(n+1);
  // A change of celestial body is a comparison, not another geographic
  // magnification. Fade through the star field between unrelated objects.
  const composition=route==='space'&&p>4?smooth(Math.abs(p-4.58)/.32):1;
  const globeOpacity=route==='space'?smooth((p-2.25)/.54)*composition:route==='past'?1-smooth((p-1.1)/.84):0;
  drawGlobe(route==='past'?'Земля':body,globeOpacity,route==='space'?clamp(4-p,0,2):0);
  drawDiagram(index,t);
  const cosmic=route==='universe';
  $('cosmos').hidden=!cosmic;
  stage.classList.toggle('pure-light',cosmic&&!quiet.checked&&p>=3.65&&p<6);
  if(cosmic) drawCosmos($('cosmos'),p,quiet.checked,requestPaint);
  panel(index,route!=='space'||p>=3.58);
  $('position').max=(current.length-(cosmic?0:1))*200-(cosmic?1:0);
  $('position').value=Math.round(p*200);$('position').setAttribute('aria-valuetext',$('title').textContent);
  $('prev').disabled=!cosmic&&p===0;$('next').disabled=!cosmic&&p===current.length-1;
}
let drag;
stage.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0)return;
  stage.focus({preventScroll:true});stage.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId};
};
stage.onlostpointercapture=()=>{drag=undefined;};
stage.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<3)return;
  if(((route==='space' && positions.space>=3.8) || (route==='past' && positions.past<1.1)) && Math.abs(dx)>Math.abs(dy)){
    yaw+=dx*.008;tilt=clamp(tilt+dy*.006,-1.45,1.45);requestPaint();
  }else if(route==='space' && positions.space<.35 && dy<0 && Math.abs(dy)>Math.abs(dx)){
    goto('sky',Math.min(1,-dy/180));
  }else move((Math.abs(dx)>Math.abs(dy)?-dx:-dy)/210);
  drag.x=e.clientX;drag.y=e.clientY;
};
stage.addEventListener('wheel',e=>{
  if(e.ctrlKey)return;
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(route!=='universe' && ((delta<0&&positions[route]===0)||(delta>0&&positions[route]===routes[route].length-1)))return;
  e.preventDefault();
  move(delta*(e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1)/620);
},{passive:false});
stage.onkeydown=e=>{
  const direction={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key];
  if(!direction)return;
  e.preventDefault();
  if((e.key==='ArrowLeft'||e.key==='ArrowRight') && ((route==='space' && positions.space>=3.8)||(route==='past' && positions.past<1.1))){
    yaw+=direction*.18;requestPaint();
  }else move(direction*.12);
};
$('space').onclick=()=>{if(route==='space')selectBody('Земля');goto('space',route==='space'?0:undefined);};
$('universe').onclick=()=>goto('universe',route==='universe'?0:undefined);
$('sky').onclick=()=>goto('sky',route==='sky'?0:undefined);
$('past').onclick=()=>goto('past',0);
$('prev').onclick=()=>move(Math.ceil(positions[route])-1-positions[route]);
$('next').onclick=()=>move(Math.floor(positions[route])+1-positions[route]);
$('position').oninput=e=>{positions[route]=Number(e.target.value)/200;requestPaint();};
new ResizeObserver(requestPaint).observe(stage);
$('chapter').replaceChildren(...space.map((r,i)=>new Option(r[0],i)));
$('chapter').onchange=()=>goto(route,Number($('chapter').value));
$('info').onclick=()=>$('sheet').showModal();
$('phase').oninput=requestPaint;
quiet.onchange=requestPaint;
motion.addEventListener('change',e=>{quiet.checked=e.matches;requestPaint();});
function leave(){
  const geographic=route==='space'&&positions.space>=2.8&&body==='Земля'||route==='past'&&positions.past<1.1;
  owner.leave(geographic?lastView:null);
}
$('leave').onclick=leave;
$('find-object').onclick=()=>owner.search();
return {
 start(location){
   origin=owner.origin();
   selectBody('Земля');yaw=tilt=0;
   lastView=null;
   const [,next,number,bodyName]=location.split('/');
   const way=Object.hasOwn(routes,next)?next:'space';
   const index=clamp(Number.parseInt(number,10)||0,0,routes[way].length-1);
   if(way==='space' && index===5)selectBody(Object.keys(objects)[Math.max(1,worlds.indexOf(bodyName))]);
   // Returning to the South America chapter always places the Amazon in view.
   if(way==='space' && index<=3)origin={lat:-12,lon:-60};
   goto(way,index);
   stage.focus({preventScroll:true});
 },
 key(e){
   if(root.querySelector('dialog[open]'))return;
   if(e.key==='Escape'||e.key==='Home'){e.preventDefault();leave()}
   if(e.key==='i'||e.key==='ш')$('info').click();
 },
 sleep(){
   for(const dialog of root.querySelectorAll('dialog[open]'))dialog.close()
 },
 redraw:requestPaint
};
}
