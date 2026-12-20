import {gate,surfaceStop,surfaceFlight} from './surface-flight.js';
import {chapters,specimens} from './specimens.js';
import * as T from '../../engine/three.module.min.js';
import {membraneWorld} from './demo-life.js';
import {clock,immersion,cut,lens} from './demo-optics.js';

const $=s=>document.querySelector(s),canvas=$('canvas'),range=$('#depth');
const buttons=[...document.querySelectorAll('#cell-controls nav button')];
const stops=[0,-1,1,2,3];
const catalog=$('#catalog');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp;
let studio,showStudio=false,studioLive=false;
let target=0,yaw=0,pitch=0,running=!reduced;
// v4 has one zoom path along the outside. A chosen section always stays
// optical. The comparison versions retain their original camera controls.
let v4=false,flight;
const scroll={pending:0,x:0,y:0};
let view=0,zoomLog=0;
const center=new T.Vector2();
let redraw=true;
const onSkin=()=>v4&&view===0&&zoomLog>gate;
function dive(value){
  if(view>0){
    target=clamp(value,1,3);
    view=Math.round(target);
  }else{
    zoomLog=clamp(value,0,Number(range.max));
    const bound=.5*(Math.exp(zoomLog*.77)-1);
    center.clampScalar(-bound,bound);
  }
  range.value=view>0?target:zoomLog;
  let active=view;
  if(v4){
    const skin=onSkin();
    if(!skin)flight?.release();
    if(skin){
      active=zoomLog<surfaceStop+.5?1:zoomLog<surfaceStop+1.5?2:3;
      panel(false);
    }
    $('#population').hidden=skin;
    $('#flight-help').hidden=!skin;
    if(skin)$('#flight-help').textContent=zoomLog>=6.35?
      'Вдоль мембраны — в сторону · Наклон — вверх и вниз':
      'Тяните вдоль мембраны · Меняйте масштаб для погружения и возврата';
  }
  buttons.forEach((b,i)=>b.setAttribute('aria-current',stops[i]===active));
  redraw=true;
}
function choose(stop){
  scroll.pending=0;
  const shortcut=v4&&stop>0;
  if(shortcut&&view===-1)center.set(0,0);
  view=shortcut?0:stop;
  $('#population').hidden=!v4||stop>0;
  $('#flight-help').hidden=true;
  $('#cut-label').hidden=stop!==-1;
  if(stop>0)panel(false);
  range.min=view>0?1:0;
  range.max=v4?(stop===-1?6.5:8):3;
  range.setAttribute('aria-label',view>0?'Глубина в мембране':v4&&stop!==-1?'Приближение от клетки до бислоя':'Приближение');
  $('#mouse').textContent=stop>0?'Тяните для обзора · Колесо меняет глубину':'Тяните для обзора · Колесо для приближения';
  $('#touch').textContent=stop>0?'В сторону — обзор · Вверх — погружение':'Тяните для обзора · Разведите пальцы для приближения';
  if(stop<=0)center.set(0,0);
  dive(shortcut?surfaceStop+stop-1:Math.max(0,stop));
}
function magnify(step,x=innerWidth*.5,y=innerHeight*.5){
  if(view>0){
    if(target===1&&step<0)choose(0);
    else dive(target+step);
    return;
  }
  const next=clamp(zoomLog+step,0,Number(range.max));
  const limit=v4&&view===0?gate:Infinity;
  if(next>limit&&zoomLog<=limit)flight.point(x,y);
  const ratio=Math.exp((Math.min(next,limit)-Math.min(zoomLog,limit))*.77);
  center.x+=(center.x+x/innerWidth-.5)*(ratio-1);
  center.y+=(center.y+y/innerHeight-.5)*(ratio-1);
  dive(next);
}
buttons.forEach((button,i)=>{
  button.onpointerup=e=>{
    if(e.isPrimary&&e.pointerType==='touch'&&document.elementFromPoint(e.clientX,e.clientY)===button)choose(stops[i]);
  };
  button.onclick=()=>choose(stops[i]);
});
range.oninput=()=>{scroll.pending=0;dive(range.valueAsNumber)};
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
  if(event.target.matches('[data-view=slice],#section-plane,#phase'))stopStudio();
}
$('#studio').addEventListener('pointerdown',pauseForInspection);
$('#studio').addEventListener('keydown',pauseForInspection);
$('#phase').addEventListener('input',stopStudio);
$('#play').onclick=()=>{if(showStudio)studioLive=!studioLive;else running=!running;play()};
$('#reset').onclick=()=>{if(showStudio){studio?.reset();stopStudio();return}yaw=pitch=0;slicePlane.value=-64;choose(0)};
const mixPanel=$('#composition'),density=$('#density'),slicePlane=$('#cell-plane');
function panel(visible){
  mixPanel.hidden=!visible;
  $('#mix').setAttribute('aria-expanded',visible);
}
$('#mix').onclick=()=>panel(mixPanel.hidden);
$('#hide-mix').onclick=()=>panel(false);
slicePlane.oninput=()=>redraw=true;
play();choose(0);
const points=new Map();
function distance(){
  const [a,b]=points.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
}
canvas.onpointerdown=e=>{
  scroll.pending=0;
  if(showStudio&&studio?.turntable)stopStudio();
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
    if(old>4){
      const [u,v]=points.values();
      magnify(Math.log(Math.max(4,distance())/old)/.77,(u.x+v.x)*.5,(u.y+v.y)*.5);
    }
  }else if(onSkin()){
    if(zoomLog>5.6&&(e.shiftKey||e.buttons===2))flight.rotate(dx);
    else if(zoomLog>=6.35&&Math.abs(dy)>Math.abs(dx))magnify(-dy/(innerHeight*.42));
    else flight.pan(dx,dy);
    redraw=true;
  }else if(view>0&&e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx)){
    magnify(-dy/(innerHeight*.59));
  }else if(view<=0&&zoomLog>0&&(e.pointerType==='touch'||e.shiftKey||e.buttons===2||(v4&&zoomLog>.6))){
    center.x-=dx/innerWidth;center.y-=dy/innerHeight;
    dive(zoomLog);
  }else{
    yaw+=dx*5/innerWidth;
    pitch=clamp(pitch+dy*3/innerHeight,-1.23,1.23);
  }
};
canvas.oncontextmenu=e=>{if(showStudio||view<=0)e.preventDefault()};
canvas.ondblclick=e=>{
  if(showStudio)studio?.focus(e.clientX,e.clientY);
  else if(v4)magnify(1,e.clientX,e.clientY);
};
window.addEventListener('wheel',e=>{
  if(catalog.open||mixPanel.contains(e.target))return;
  e.preventDefault();
  if(showStudio){
    if(studio?.turntable)stopStudio();
    studio?.zoom(clamp(-e.deltaY*(e.deltaMode?16:1)*.0015,-.4,.4),e.clientX,e.clientY);
    return;
  }
  const step=clamp(e.deltaY*(e.deltaMode?16:1)*.00115,-.22,.22);
  if(v4&&!reduced){
    scroll.x=e.clientX;scroll.y=e.clientY;
    scroll.pending=clamp(scroll.pending+step*1.6,-zoomLog,Number(range.max)-zoomLog);
  }else magnify(v4?step*1.6:step,e.clientX,e.clientY);
},{passive:false});
window.onkeydown=e=>{
  if(catalog.open)return;
  if(!mixPanel.hidden&&e.key==='Escape'){panel(false);e.preventDefault();return}
  if(e.target instanceof HTMLInputElement&&e.key!=='Escape')return;
  if(showStudio&&e.key!=='Escape'){
    if(studio?.key(e.key))e.preventDefault();
    return;
  }
  if(onSkin()&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
    flight.pan(e.key==='ArrowLeft'?42:-42,0);
    redraw=true;
  }else if(e.key==='ArrowRight')yaw+=.27;
  else if(e.key==='ArrowLeft')yaw-=.27;
  else if(e.key==='ArrowUp')magnify(-.12);
  else if(e.key==='ArrowDown')magnify(.12);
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
  const choices=[...versions.querySelectorAll('button:not(#library)')],library=$('#library');
  const menu=[];
  const base=choices.filter(b=>b.id!=='nucleus').map(b=>b.id);
  for(const [heading,...ids] of [['',...base],...chapters]){
    const section=document.createElement('section');
    if(heading){
      const h=document.createElement('h3');
      h.textContent=heading;section.append(h);
    }
    for(const id of ids){
      const entry=document.createElement('button');
      const tab=choices.find(b=>b.id===id);
      entry.textContent=specimens[id]?.[0]??tab.textContent;
      entry.dataset.model=id;
      if(!tab){entry.id=id;choices.push(entry)}
      menu.push(entry);
      section.append(entry);
    }
    $('#chapters').append(section);
  }
  library.onclick=()=>catalog.showModal();
  $('#dismiss').onclick=()=>catalog.close();
  catalog.onclick=e=>{
    const item=e.target.closest('[data-model]');
    if(item){
      catalog.close();
      select(choices.find(b=>b.id===item.dataset.model));
    }else if(e.target===catalog)catalog.close();
  };
  let cell,requested;
  const jobs=new Map();
  async function select(button){
    const id=button.id,isStudio=!['v2','v3','v4'].includes(id);
    scroll.pending=0;
    requested=id;
    $('#warning').textContent='';
    if(!jobs.has(id)){
      const job=isStudio
        ?import('./mito-studio.js').then(m=>m.createStudio(renderer,scaleBar,id))
        :import('./demo-blender.js').then(m=>m.blenderWorld(id!=='v2',id==='v4'));
      jobs.set(id,job);
      job.catch(()=>jobs.delete(id));
    }
    button.setAttribute('aria-busy','true');
    $('#notice').textContent=specimens[id]?'Загрузка модели «'+button.textContent+'»…':id==='er'?'Загружаю ЭПС…':id==='golgi'?'Загружаю аппарат Гольджи…':isStudio?'Загружаю митохондрию…':'Загружаю клетку…';
    $('#notice').hidden=false;
    try{
      const model=await jobs.get(id);
      if(id!==requested){
        if(specimens[id]){model.dispose();jobs.delete(id)}
        return;
      }
      if(studio?.specimen&&studio!==model){
        jobs.delete(studio.specimen);
        studio.dispose();studio=null;
      }
      panel(false);
      if(!isStudio){
        const switching=v4!==(id==='v4');
        v4=id==='v4';
        if(switching){
          flight?.release();
          yaw=pitch=0;
          slicePlane.value=-64;
          choose(0);
        }
      }
      showStudio=isStudio;
      if(showStudio){
        studio=model;
        studio.activate();
        studioLive=!reduced&&id!=='nucleus';
      }else{
        cell=model;
        $('#cross').hidden=id==='v2';
        $('#cross').title=v4?'Сечение клетки':'Срез митохондрии';
        if(v4)cell.controls($('#parts'),density,()=>redraw=true,
          key=>select(choices.find(b=>b.id===key)));
        if(view<0&&id==='v2')choose(0);
        if(!v4)mem??=membraneWorld();
        lensPass??=lens(renderer);
        lensPass.size(canvas.width,canvas.height);
        if(v4)flight??=surfaceFlight(renderer,cell,lensPass,scaleBar);
      }
      points.clear();
      document.body.classList.toggle('studio',showStudio);
      canvas.setAttribute('aria-label',specimens[id]?button.textContent+' в 3D':id==='er'?'Эндоплазматическая сеть в 3D':id==='golgi'?'Аппарат Гольджи в 3D':showStudio?'Митохондрия в 3D':'Клетка и плазматическая мембрана');
      for(const b of choices)b.setAttribute('aria-pressed',b===button);
      for(const entry of menu)entry.setAttribute('aria-pressed',entry.dataset.model===id);
      function title(){
        const inMenu=!versions.contains(button)||getComputedStyle(button).display==='none';
        library.setAttribute('aria-pressed',inMenu);
        library.textContent=inMenu?button.textContent:'Все модели';
      }
      title();window.onresize=title;
      if(window.frameElement){
        const route=id!=='v2'?'#physics/demo/'+id:'#physics/demo';
        parent.history.replaceState(null,'',route);
      }
      redraw=true;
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
  for(const button of versions.querySelectorAll('button:not(#library)'))button.onclick=()=>select(button);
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
  const gl=renderer.getContext();
  let frameFence=null,prev=0,d=0,a=0,b=0;
  window.addEventListener('resize',()=>redraw=true);
  function draw(ms){
    if(frameFence){
      if(!showStudio&&v4&&gl.clientWaitSync(frameFence,0,0)===gl.TIMEOUT_EXPIRED)return;
      gl.deleteSync(frameFence);frameFence=null;
    }
    const dt=clamp((ms-prev)*.001,0,v4?.25:.065);prev=ms;
    if(showStudio){
      versions.hidden=false;versions.style.opacity=1;
      ruler.hidden=false;
      studio.draw(dt,studioLive);
      return;
    }
    if(!cell)return;
    if(v4&&scroll.pending){
      const step=Math.abs(scroll.pending)<.005?scroll.pending:scroll.pending*(1-Math.exp(-dt*17));
      scroll.pending-=step;
      magnify(step,scroll.x,scroll.y);
    }
    if(!redraw&&!running&&(view<=0||d===target)&&a===yaw&&b===pitch)return;
    const ease=(x,y,k)=>reduced||Math.abs(x-y)<.00015?y:mix(x,y,1-Math.exp(-dt*k));
    a=ease(a,yaw,11);b=ease(b,pitch,11);
    if(running)clock.value+=dt;
    const t=clock.value;
    const molecular=view>0;
    d=molecular?ease(Math.max(1,d),target,6):0;
    immersion.value=d;
    versions.hidden=molecular||onSkin();
    ruler.hidden=false;
    const focus=view<0?1:0;
    cam.fov=molecular?42:20;
    cam.zoom=molecular?1:Math.exp(zoomLog*.77);
    if(!molecular){
      const rock=v4?1-smooth(zoomLog,.3,1.8):1;
      cell.cell.rotation.set(b+rock*.07*Math.sin(t*.3),a+rock*.04*Math.sin(t*.4),.193,'YXZ');
      cell.cell.updateMatrixWorld();
      cam.setViewOffset(innerWidth,innerHeight,center.x*innerWidth,center.y*innerHeight,innerWidth,innerHeight);
      const fit=Math.max(v4?27.2:24.6,39/cam.aspect);
      if(onSkin()){
        flight.draw(zoomLog,center,fit);
        redraw=false;
        frameFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        return;
      }
      const surface=probe.intersectObject(cell.skin,false)[0]?.point.z??3.92;
      if(cell.anchor)anchor.copy(cell.anchor).applyQuaternion(cell.cell.quaternion);
      const macro=Math.max(2.84,3.8/cam.aspect)/(2*Math.tan(T.MathUtils.degToRad(10)));
      const z=focus&&!v4?anchor.z+macro:fit;
      cam.up.set(0,1,0);cam.position.set(v4?0:anchor.x*focus,v4?0:anchor.y*focus,z);
      cam.quaternion.identity();
      scaleBar(focus&&!v4?macro:z,1000);
      cell.prepare(renderer,cam,focus,focus?(v4?z+slicePlane.valueAsNumber/100:macro):0);
      lensPass.draw(0,cell.scene,cam,z-surface+.27,focus?0:5);
    }else{
      cam.clearViewOffset();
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
      scaleBar(dist,1);
      lensPass.draw(1,mem.scene,cam,dist-2.35,9-5*side+3*inside);
    }
    lensPass.finish(molecular?1:0);redraw=false;
    if(v4&&!molecular)frameFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  }
  const mode=new URLSearchParams(location.search).get('mode');
  select(choices.find(b=>b.id===(mode==='mito'?'mito-v2':mode))||$('#v2'));
  renderer.setAnimationLoop(draw);
}
try{start()}catch(e){
  $('#notice').textContent='Для просмотра нужен браузер с поддержкой WebGL 2 и аппаратным ускорением.';
  console.error(e);
}
