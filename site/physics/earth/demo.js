import * as T from '../../engine/three.module.min.js';
import {cellWorld,membraneWorld} from './demo-life.js';
import {clock,immersion,cut,lens} from './demo-optics.js';

const $=s=>document.querySelector(s),canvas=$('canvas'),range=$('#depth');
const buttons=[...document.querySelectorAll('nav button')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp;
let target=0,yaw=0,pitch=0,running=!reduced;
function dive(value){
  target=clamp(value,0,3);
  range.value=target;
  buttons.forEach((b,i)=>b.setAttribute('aria-current',Math.round(target)===i));
}
buttons.forEach((button,i)=>{
  // Touch browsers can suppress the click immediately after a swipe.
  // Only accept a release that still lands on the original stop.
  button.onpointerup=e=>{
    if(e.isPrimary&&e.pointerType==='touch'&&document.elementFromPoint(e.clientX,e.clientY)===button)dive(i);
  };
  button.onclick=()=>{if(target!==i)dive(i)};
});
range.oninput=()=>dive(range.valueAsNumber);
function play(){
  $('#play').textContent=running?'Ⅱ':'▷';
  $('#play').title=running?'Приостановить движение':'Возобновить движение';
  $('#play').setAttribute('aria-label',$('#play').title);
}
$('#play').onclick=()=>{running=!running;play()};
$('#reset').onclick=()=>{yaw=pitch=0;dive(0)};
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
  if(points.size===2){
    if(old>4)dive(target+Math.log(Math.max(4,distance())/old));
  }else if(e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx)){
    dive(target-dy/(innerHeight*.59));
  }else{
    yaw+=dx*5/innerWidth;
    pitch=clamp(pitch+dy*3/innerHeight,-1.23,1.23);
  }
};
window.addEventListener('wheel',e=>{
  e.preventDefault();
  dive(target+clamp(e.deltaY*(e.deltaMode?16:1)*.00115,-.22,.22));
},{passive:false});
window.onkeydown=e=>{
  if(e.target===range)return;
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
  const lensPass=lens(renderer);
  const mem=membraneWorld(),cam=new T.PerspectiveCamera(42,1,.04,110);
  const versions=$('#versions'),newButton=$('#blender'),oldButton=$('#current');
  let cell,current,model,pending;
  async function select(next){
    $('#warning').textContent='';
    if(next&&!model){
      newButton.setAttribute('aria-busy','true');
      newButton.textContent='Загрузка…';
      const job=import('./demo-blender.js').then(m=>m.blenderWorld());
      pending=job;
      try{
        const loaded=await job;
        if(pending!==job)return;
        model=loaded;
      }catch(error){
        if(pending!==job)return;
        console.error(error);
        $('#warning').textContent='Модель не загрузилась. Нажмите «Новая», чтобы повторить.';
        next=false;
      }
    }
    pending=null;
    newButton.removeAttribute('aria-busy');
    newButton.textContent='Новая';
    if(!next)current??=cellWorld();
    cell=next?model:current;
    oldButton.setAttribute('aria-pressed',!next);
    newButton.setAttribute('aria-pressed',next);
    dirty=true;
  }
  newButton.onclick=()=>{if(!pending)select(true)};
  oldButton.onclick=()=>select(false);
  function resize(){
    const w=innerWidth,h=innerHeight;
    const k=Math.min(devicePixelRatio,1.65,Math.sqrt(2350000/(w*h)));
    renderer.setSize(w*k,h*k,false);
    lensPass.size(canvas.width,canvas.height);
    cam.aspect=w/h;cam.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);resize();
  const probe=new T.Raycaster(new T.Vector3(0,0,9),new T.Vector3(0,0,-1));
  let prev=0,d=0,a=0,b=0,dirty=true;
  window.addEventListener('resize',()=>dirty=true);
  function draw(ms){
    if(!cell)return;
    const dt=clamp((ms-prev)*.001,0,.065);prev=ms;
    if(!dirty&&!running&&d===target&&a===yaw&&b===pitch)return;
    const ease=(x,y,k)=>reduced||Math.abs(x-y)<.00015?y:mix(x,y,1-Math.exp(-dt*k));
    a=ease(a,yaw,11);b=ease(b,pitch,11);
    // Bound the travel rate even on a direct jump to the cytoplasmic side.
    d=ease(d,d+clamp(target-d,-.19,.19),5.5);
    if(reduced)d=target;
    immersion.value=d;
    if(running)clock.value+=dt;
    const t=clock.value;
    const blend=smooth(d,.229,.442);
    if(versions.hidden!==(blend===1))versions.hidden=blend===1;
    if(+versions.style.opacity!==1-blend)versions.style.opacity=1-blend;
    const useModel=cell===model && blend<1;
    const fov=useModel?mix(20,42,smooth(d,.08,.28)):42;
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    if(blend<1){
      // Whole cell coordinates in micrometres. Approach the facing patch.
      cell.cell.rotation.set(b+.07*Math.sin(t*.3),a+.04*Math.sin(t*.4),.193,'YXZ');
      // The imported shot uses a longer macro lens. Match its scale at the molecular handoff.
      const fit=useModel?Math.max(24.6,39/cam.aspect):Math.max(13.5,16.9/cam.aspect);
      cell.cell.updateMatrixWorld();
      const surface=d===0&&useModel?3.92:probe.intersectObject(cell.skin,false)[0]?.point.z??4.25;
      const travel=Math.pow(.004,smooth(d,0,.55));
      const scale=useModel?Math.tan(T.MathUtils.degToRad(10))/Math.tan(T.MathUtils.degToRad(fov/2)):1;
      const z=surface+.16+(fit-surface-.16)*scale*travel;
      cam.up.set(0,1,0);cam.position.set(0,0,z);cam.lookAt(0,0,0);
      cell.prepare(renderer,cam);
      lensPass.draw(0,cell.scene,cam,z-surface+.27,mix(5,1,smooth(d,.05,.22)));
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
      lensPass.draw(1,mem.scene,cam,dist-2.35,9-5*side+3*inside);
    }
    lensPass.finish(blend);dirty=false;
    $('#notice').hidden=true;
  }
  select(true);
  renderer.setAnimationLoop(draw);
}
try{start()}catch(e){
  $('#notice').textContent='Для просмотра нужен браузер с поддержкой WebGL 2 и аппаратным ускорением.';
  console.error(e);
}
