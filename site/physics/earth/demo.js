import * as T from '../../engine/three.module.min.js';
import {membraneWorld} from './demo-life.js';
import {clock,immersion,cut,lens} from './demo-optics.js';

const $=s=>document.querySelector(s),canvas=$('canvas'),range=$('#depth');
const buttons=[...document.querySelectorAll('#cell-controls nav button')];
const crossDepth=.145,stops=[0,crossDepth,1,2,3];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp;
let studio,showStudio=false,studioLive=false;
let target=0,yaw=0,pitch=0,running=!reduced;
function dive(value){
  target=clamp(value,0,3);
  range.value=target;
  const current=!$('#cross').hidden&&target>=.082&&target<=.219?crossDepth:Math.round(target);
  buttons.forEach((b,i)=>b.setAttribute('aria-current',stops[i]===current));
}
buttons.forEach((button,i)=>{
  // Touch browsers can suppress the click immediately after a swipe.
  // Only accept a release that still lands on the original stop.
  button.onpointerup=e=>{
    if(e.isPrimary&&e.pointerType==='touch'&&document.elementFromPoint(e.clientX,e.clientY)===button)dive(stops[i]);
  };
  button.onclick=()=>{if(target!==stops[i])dive(stops[i])};
});
range.oninput=()=>dive(range.valueAsNumber);
function play(){
  const active=showStudio?studioLive:running;
  $('#play').textContent=active?'Ⅱ':'▷';
  $('#play').title=showStudio?(active?'Остановить движение':'Включить движение'):
    running?'Приостановить движение':'Возобновить движение';
  $('#play').setAttribute('aria-label',$('#play').title);
}
function stopStudio(){
  if(studioLive){studioLive=false;play()}
}
function pauseForInspection(event){
  if(event.target.matches('[data-view=slice],#section-plane'))stopStudio();
}
$('#studio').addEventListener('pointerdown',pauseForInspection);
$('#studio').addEventListener('keydown',pauseForInspection);
$('#play').onclick=()=>{if(showStudio)studioLive=!studioLive;else running=!running;play()};
$('#reset').onclick=()=>{if(showStudio){studio?.reset();stopStudio();return}yaw=pitch=0;dive(0)};
play();dive(0);
const points=new Map();
function distance(){
  const [a,b]=points.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId);
canvas.onpointermove=e=>{
  const p=points.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  const old=points.size===2?distance():0;
  p.x=e.clientX;p.y=e.clientY;
  if(showStudio){
    if(!studio)return;
    if(points.size===2&&old>4)studio.zoom(Math.log(Math.max(4,distance())/old));
    else if(e.shiftKey||e.buttons===2)studio.pan(dx,dy);
    else studio.turn(dx,dy);
    return;
  }
  if(points.size===2){
    if(old>4)dive(target+Math.log(Math.max(4,distance())/old));
  }else if(e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx)){
    dive(target-dy/(innerHeight*.59));
  }else{
    yaw+=dx*5/innerWidth;
    pitch=clamp(pitch+dy*3/innerHeight,-1.23,1.23);
  }
};
canvas.oncontextmenu=e=>{if(showStudio)e.preventDefault()};
canvas.ondblclick=e=>{if(showStudio)studio?.focus(e.clientX,e.clientY)};
window.addEventListener('wheel',e=>{
  e.preventDefault();
  if(showStudio){
    studio?.zoom(clamp(-e.deltaY*(e.deltaMode?16:1)*.0015,-.4,.4),e.clientX,e.clientY);
    return;
  }
  const step=clamp(e.deltaY*(e.deltaMode?16:1)*.00115,-.22,.22);
  const next=target+step;
  const atCross=!$('#cross').hidden&&target!==crossDepth&&
    ((target-crossDepth)*(next-crossDepth)<0||Math.abs(next-crossDepth)<.035&&Math.abs(step)>.04);
  dive(atCross?crossDepth:next);
},{passive:false});
window.onkeydown=e=>{
  if(e.target instanceof HTMLInputElement&&e.key!=='Escape')return;
  if(showStudio&&e.key!=='Escape'){
    if(studio?.key(e.key))e.preventDefault();
    return;
  }
  if(e.key==='ArrowRight')yaw+=.27;
  else if(e.key==='ArrowLeft')yaw-=.27;
  else if(e.key==='ArrowUp')dive(target-.12);
  else if(e.key==='ArrowDown')dive(target+.12);
  else if(e.key==='Escape')window.frameElement?.closest('dialog')?.close();
  else return;
  e.preventDefault();
};

function start(){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  renderer.setClearColor(0x161b30);
  let lensPass,mem;
  const cam=new T.PerspectiveCamera(42,1,.04,110);
  const versions=$('#versions'),ruler=$('#scale');
  const choices=[...versions.querySelectorAll('button')];
  let cell,requested;
  const jobs=new Map();
  async function select(button){
    const id=button.id,isStudio=id==='mito-v2'||id==='golgi';
    requested=id;
    $('#warning').textContent='';
    if(!jobs.has(id)){
      const job=isStudio
        ?import('./mito-studio.js').then(m=>m.createStudio(renderer,scaleBar,id))
        :import('./demo-blender.js').then(m=>m.blenderWorld(id==='v3'));
      jobs.set(id,job);
      job.catch(()=>jobs.delete(id));
    }
    button.setAttribute('aria-busy','true');
    $('#notice').textContent=id==='golgi'?'Загружаю аппарат Гольджи…':isStudio?'Загружаю митохондрию…':'Загружаю клетку…';
    $('#notice').hidden=false;
    try{
      const model=await jobs.get(id);
      if(id!==requested)return;
      showStudio=isStudio;
      if(showStudio){
        studio=model;
        studio.activate();
        studioLive=!reduced;
      }else{
        cell=model;
        $('#cross').hidden=id!=='v3';
        dive(target);
        mem??=membraneWorld();
        lensPass??=lens(renderer);
        lensPass.size(canvas.width,canvas.height);
      }
      points.clear();
      document.body.classList.toggle('studio',showStudio);
      canvas.setAttribute('aria-label',id==='golgi'?'Аппарат Гольджи в 3D':showStudio?'Митохондрия в 3D':'Клетка и плазматическая мембрана');
      for(const b of choices)b.setAttribute('aria-pressed',b===button);
      if(window.frameElement){
        const route=id!=='v2'?'#physics/demo/'+id:'#physics/demo';
        parent.history.replaceState(null,'',route);
      }
      dirty=true;
      play();
    }catch(error){
      if(id!==requested)return;
      console.error(error);
      $('#warning').textContent='Модель не загрузилась. Нажмите «'+button.textContent+'», чтобы повторить.';
    }finally{
      button.removeAttribute('aria-busy');
      if(requested===id)$('#notice').hidden=true;
    }
  }
  for(const button of choices)button.onclick=()=>select(button);
  // Screen length at the plane through the subject, perpendicular to the
  // viewing direction. The two scenes have different physical units.
  function scaleBar(distance,unit,projection=cam.projectionMatrix.elements[5]){
    const pixels=innerHeight*projection/(2*distance*unit);
    const limit=Math.min(innerWidth*.19,145)/pixels;
    const power=10**Math.floor(Math.log10(limit));
    const nm=power*(limit>=5*power?5:limit>=2*power?2:1);
    const text=nm>=1000?nm/1000+' мкм':nm+' нм';
    if(ruler.textContent!==text)ruler.textContent=text;
    ruler.style.width=(nm*pixels)+'px';
  }
  function resize(){
    const w=innerWidth,h=innerHeight;
    const k=Math.min(devicePixelRatio,1.65,Math.sqrt(2350000/(w*h)));
    renderer.setSize(w*k,h*k,false);
    lensPass?.size(canvas.width,canvas.height);
    studio?.invalidate();
    cam.aspect=w/h;cam.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);resize();
  const probe=new T.Raycaster(new T.Vector3(0,0,9),new T.Vector3(0,0,-1));
  const anchor=new T.Vector3();
  let prev=0,d=0,a=0,b=0,dirty=true;
  window.addEventListener('resize',()=>dirty=true);
  function draw(ms){
    const dt=clamp((ms-prev)*.001,0,.065);prev=ms;
    if(showStudio){
      versions.hidden=false;versions.style.opacity=1;
      ruler.hidden=false;
      studio.draw(dt,studioLive);
      return;
    }
    if(!cell)return;
    if(!dirty&&!running&&d===target&&a===yaw&&b===pitch)return;
    const ease=(x,y,k)=>reduced||Math.abs(x-y)<.00015?y:mix(x,y,1-Math.exp(-dt*k));
    a=ease(a,yaw,11);b=ease(b,pitch,11);
    // Bound the travel rate even on a direct jump to the cytoplasmic side.
    const pace=cell.anchor&&d<.23 ? .07 : .19;
    d=ease(d,d+clamp(target-d,-pace,pace),5.5);
    if(reduced)d=target;
    immersion.value=d;
    if(running)clock.value+=dt;
    const t=clock.value;
    const blend=smooth(d,.229,.442);
    if(versions.hidden!==(blend===1))versions.hidden=blend===1;
    if(+versions.style.opacity!==1-blend)versions.style.opacity=1-blend;
    const useModel=blend<1;
    // No single scale is valid during the optical crossfade.
    ruler.hidden=blend>0&&blend<1;
    // A short macro stop before the existing molecular descent. Track the
    // same organelle during orbit and return to the membrane on either side.
    const focus=cell.anchor?smooth(d,0,crossDepth)*(1-smooth(d,crossDepth,.229)):0;
    const fov=useModel?mix(20,42,smooth(d,.08,.28)):42;
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    if(blend<1){
      // Whole cell coordinates in micrometres. Approach the facing patch.
      cell.cell.rotation.set(b+.07*Math.sin(t*.3),a+.04*Math.sin(t*.4),.193,'YXZ');
      // The imported shot uses a longer macro lens. Match its scale at the molecular handoff.
      const fit=Math.max(24.6,39/cam.aspect);
      cell.cell.updateMatrixWorld();
      const surface=d===0?3.92:probe.intersectObject(cell.skin,false)[0]?.point.z??4.25;
      const travel=Math.pow(.004,smooth(d,0,.55));
      const scale=Math.tan(T.MathUtils.degToRad(10))/Math.tan(T.MathUtils.degToRad(fov/2));
      if(cell.anchor)anchor.copy(cell.anchor).applyQuaternion(cell.cell.quaternion);
      const macro=Math.max(2.84,3.8/cam.aspect)/(2*Math.tan(T.MathUtils.degToRad(fov/2)));
      const z=mix(surface+.16+(fit-surface-.16)*scale*travel,anchor.z+macro,focus);
      cam.up.set(0,1,0);cam.position.set(anchor.x*focus,anchor.y*focus,z);
      cam.quaternion.identity();
      const cutDepth=focus>.68?Math.max(0,z-anchor.z-8*(1-smooth(focus,.68,1))):0;
      if(!blend)scaleBar(z-mix(surface*smooth(d,0,.229),anchor.z,focus),1000);
      cell.prepare(renderer,cam,focus,cutDepth);
      lensPass.draw(0,cell.scene,cam,z-surface+.27,mix(5,1,smooth(d,.05,.22))*(1-focus));
    }
    if(blend>0){
      // Molecular coordinates in nanometres. Orbit the same pentamer through the dive.
      const surface=smooth(d,.26,1),side=smooth(d,1,2),inside=smooth(d,2,3);
      const focus=2.23-.39*surface-1.04*side-2.66*inside;
      const theta=clamp(.05+.92*surface+.601*side+.89*inside+.38*b*surface,.04,3.06);
      const radius=mix(31,15.9,surface)+2.25*side-1.6*inside;
      const dist=radius*Math.max(1,.75/cam.aspect);
      const az=a+.21+.028*Math.sin(t*.34);
      cam.up.set(0,0,1);
      cam.position.set(Math.sin(az)*dist*Math.sin(theta),-Math.cos(az)*dist*Math.sin(theta),focus+dist*Math.cos(theta));
      cam.lookAt(0,0,focus);
      // Move the near edge out of the sight line before the eye reaches the head groups.
      cut.value=mix(1.3,29,Math.pow(smooth(Math.abs(theta-Math.PI/2),.08,.61),2));
      for(const strand of mem.strands)strand.visible=d>.68;
      if(blend===1)scaleBar(dist,1);
      lensPass.draw(1,mem.scene,cam,dist-2.35,9-5*side+3*inside);
    }
    lensPass.finish(blend);dirty=false;
  }
  const mode=new URLSearchParams(location.search).get('mode');
  select(choices.find(b=>b.id===(mode==='mito'?'mito-v2':mode))||$('#v2'));
  renderer.setAnimationLoop(draw);
}
try{start()}catch(e){
  $('#notice').textContent='Для просмотра нужен браузер с поддержкой WebGL 2 и аппаратным ускорением.';
  console.error(e);
}
