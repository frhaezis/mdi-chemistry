import * as T from './engine/three.module.min.js';
import {membranePatch} from './biology-volume.js';
import {specimenModel} from './shared/cells/mito-studio.js';
import {blenderWorld} from './shared/cells/cell-world.js';
import {cells} from './shared/cells/models.js';
import {clock,immersion,lens} from './shared/cells/optics.js';
import {frameBudget} from './shared/cells/render-budget.js';
import {fitDistance,indexStructures,structurePoints,setDilution} from './shared/cells/cell-frame.js';
import {specimenId} from './biology-study.js';

const vec=(...a)=>new T.Vector3(...a);
const clamp=T.MathUtils.clamp;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

// The teaching overlay marks a location on the actual mesh. Multiple copies
// of one organelle are resolved to a visible instance near the caption.
function landmarks(world){
  indexStructures(world);
  const out=[],surface=world.skin.geometry.getAttribute('position');
  const matrix=new T.Matrix4(),v=vec(),anchors=new Map();
  return {
    project(camera,width,height,clip){
      out.length=0;anchors.clear();
      function add(part,radius,point){
        if(!['mito','chloroplast','nucleus','er','golgi','plasmid','lysosome','nucleoid','vacuole',
          'flagellum','archaellum','membrane','wall'].includes(part))return;
        if(clip&&point.z>clip+radius)return;
        v.copy(point).project(camera);
        if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)return;
        const x=(v.x+1)*width/2,y=(1-v.y)*height/2;
        const key=part==='mito'?'mitochondrion':part;
        const depth=camera.position.z-point.z;
        const r=radius*camera.projectionMatrix.elements[5]*height/(2*depth);
        out.push({key,x,y,r,z:point.z});
      }
      structurePoints(world,add);
      // Sample the rim instead of using guessed screen positions for the
      // membrane. The wall is just outside the membrane on these prokaryotes.
      matrix.copy(world.skin.matrixWorld);
      const n=surface.count,part=world.host.pro?'wall':'membrane';
      for(let k=0;k<n;k+=Math.max(1,Math.floor(n/280))){
        const point=vec().fromBufferAttribute(surface,k).applyMatrix4(matrix);
        if(Math.abs(point.z)<world.width*.25)add(part,.04,point);
      }
    },
    locate(id,u=.5,v=.5){
      const w=world.host.id;
      let best,score=Infinity;
      for(const item of out){
        if(item.key!==id)continue;
        const dx=item.x-world.viewport.x*u,dy=item.y-world.viewport.y*v;
        const value=Math.hypot(dx,dy)-Math.min(item.r,26)-item.z*(w==='animal'?13:5);
        if(value<score){score=value;best=item}
      }
      if(!best)return;
      anchors.set(id,best);return [best.x,best.y];
    },
    pick(x,y){
      let min=Infinity,id;
      const candidates=[...anchors.values(),...out];
      for(const item of candidates){
        const dist=Math.hypot(item.x-x,item.y-y);
        const ratio=dist/Math.max(14,item.r);
        if(dist<8){if(dist<min){min=dist;id=item.key}}
        else if(ratio<1.15&&ratio+8<min){min=ratio+8;id=item.key}
      }
      return id;
    }
  };
}

// A guided diagram shows H+ on the two sides of the selected membrane.
// The cell and its organelles always come from the same model as Earth.
function transport(schematic){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,3,-3,.01,90);
  scene.background=new T.Color(0x051322);
  camera.position.z=20;
  scene.add(new T.HemisphereLight(0xfffaff,0x40527e,1.22));
  for(const [x,y,z,tint,power] of [[3,5,4,0xffefcf,2.1],[-3,1,-1,0x86d6ff,2.6],[1,-3,1,0x84bfee,.73]]){
    const l=new T.DirectionalLight(tint,power);l.position.set(x,y,z);scene.add(l);
  }
  const dots=Array.from({length:16},(_,i)=>{
    const dot=new T.Mesh(new T.SphereGeometry(.067,14,10),new T.MeshBasicMaterial({color:i<12?0xffdc79:0x82faff}));
    scene.add(dot);return dot;
  });
  const {root,parts}=membranePatch(schematic);
  scene.add(root);
  return (renderer,width,height,zoom,spin,tilt,phase,t)=>{
    const a=width/height,h=Math.max(3,3.8/a)/zoom;
    camera.top=h;camera.bottom=-h;camera.left=-h*a;camera.right=h*a;
    camera.updateProjectionMatrix();
    root.rotation.set(tilt+.17,spin,0);
    root.position.y=.23;root.updateMatrixWorld(true);
    parts.get('rotor').rotation.y=phase==='atp'?t*2:0;
    for(let i=0;i<16;i++){
      const dot=dots[i],s=(t*.33+i/12)%1;
      dot.visible=i<12||phase==='pump';
      if(i>=12)dot.position.set(-2.01+2.72*((t*.39+i*.25)%1),-.12,.62);
      else if(phase==='atp')dot.position.set(2.12+.09*Math.sin(s*9)+.72*Math.max(0,3*s-1.9),1.69-s*2.79,.46);
      else dot.position.set(schematic?-.57:[-1.95,-.57,.65][i%3],-1.28+s*2.9,.49);
      dot.position.applyMatrix4(root.matrixWorld);
    }
    renderer.render(scene,camera);
    return id=>{
      const o=parts.get(id);if(!o)return;
      const p=vec().setFromMatrixPosition(o.matrixWorld).project(camera);
      return [(p.x+1)*width/2,(1-p.y)*height/2];
    };
  };
}

export function microscope(canvas,events){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  const optics=lens(renderer),budget=frameBudget(),patches=new Map();
  const camera=new T.PerspectiveCamera(20,1,.04,110);
  const gl=renderer.getContext();
  let fence,submitted=0,nextMotion=0;
  let isolated,waiting=false,dirty=true;
  const specimens=new Map();
  function activateDetail(kind,stage){
    const id=kind==='mitochondrion'?'mito-v2':'chloroplast';
    if(!specimens.has(id)){
      specimens.set(id,specimenModel(id).catch(error=>{specimens.delete(id);throw error}));
    }
    waiting=true;events.busy(true);
    specimens.get(id).then(model=>{
      if(phase!==stage||kind!==route)return;
      waiting=false;isolated=model;events.busy(false);request();
    }).catch(error=>{if(phase===stage&&kind===route)events.failure(error)});
  }
  function showDetail(){
    const {film,uniforms,group,camera,animate,scene}=isolated;
    const photo=route==='chloroplast',aspect=width/height;
    if(film)film.visible=false;
    uniforms.shell.value=.88;uniforms.lining.value=1;
    uniforms.slice.value=true;uniforms.section.value=0;
    uniforms.elapsed.value=t;animate?.(t);
    const span=photo?Math.max(3,3.8/aspect):Math.max(2.28,3.6/aspect);
    const distance=span/(2*Math.tan(Math.PI/15));
    uniforms.pixels.value=canvas.height*.5;uniforms.plane.value=distance;
    camera.position.z=distance;camera.zoom=zoom;
    camera.setViewOffset(width,height,0,0,width,height);
    group.rotation.set(tilt+(photo ? .91:0),spin,.09,'ZXY');
    renderer.setRenderTarget(null);renderer.render(scene,camera);
    return id=>{
      if(!['start','matrix'].includes(id))return;
      const p=vec(id==='start'?-1.81:-.55,.09,.015).applyMatrix4(group.matrixWorld).project(camera);
      return [(p.x+1)*width/2,(1-p.y)*height/2];
    };
  }
  const jobs=new Map(),bank=new Map();
  let world,phase,route,type,mode='overview',t=0,spin=0,tilt=0,zoom=1,playing=true;
  let visible=false,width=0,height=0,frame=0,last=0,drag,swipe=0;
  let selected=0,depth=0,toDepth=0,oldWidth=0,oldHeight=0,intersecting=true;
  function request(state=true){
    if(state)dirty=true;
    if(!frame&&visible&&intersecting)frame=requestAnimationFrame(draw);
  }
  // Once the last resource arrives, defer unpacking and the CPU-heavy
  // geometry pass if the pupil has already moved to another lesson.
  const pending=new Set();
  // Assembly can yield several times before the first frame. Yielded
  // continuations run ahead of ordinary tasks in Chromium. Give the
  // lesson tab, its controls and the loading indicator a turn as well.
  let nextTurn=0;
  function whenVisible(){
    if(visible&&performance.now()<nextTurn)return;
    return new Promise(resolve=>{
      function check(){
        if(!visible){pending.add(check);return}
        nextTurn=performance.now()+32;
        resolve();
      }
      setTimeout(check,0);
    });
  }
  async function load(kind,token){
    if(!jobs.has(kind)){
      const id=specimenId[kind];
      jobs.set(kind,blenderWorld(id==='animal'?null:id,whenVisible).then(w=>{
        for(const object of w.scene.children)if(object.name==='tissue')object.visible=false;
        w.host=cells.get(id);
        w.viewport=new T.Vector2();
        setDilution(w);
        w.landmarks=landmarks(w);
        return w;
      }).catch(e=>{jobs.delete(kind);throw e}));
    }
    const model=await jobs.get(kind);
    bank.delete(kind);bank.set(kind,model);
    if(token===selected){
      if(world!==model)world?.suspend();
      world=model;
      if(!waiting)events.busy(false);
      if(!reduced.matches)canvas.animate([{opacity:.35},{opacity:1}],{duration:280});
      request();
    }
    for(const [id,m] of bank){
      if(bank.size<3)break;
      if(world===m)continue;
      m.dispose();jobs.delete(id);bank.delete(id);
    }
  }
  function configure(kind,path,stage,inside){
    const changed=type!==kind;
    type=kind;route=path;phase=stage;mode=inside?'inside':path?'process':'overview';
    spin=tilt=swipe=t=0;zoom=1;
    isolated=null;waiting=false;
    if(['entry','cycle','light'].includes(phase))activateDetail(route,phase);
    else events.busy(false);
    toDepth=mode==='overview'?0:1;
    if(changed||reduced.matches)depth=toDepth;
    if(changed||!world){
      selected++;events.busy(true);
      load(type,selected).catch(error=>{if(kind===type)events.failure(error)});
    }
    request();
  }
  function presentCell(detail){
    const aspect=width/height;
    const fit=fitDistance(world,world.host,aspect)*1.12;
    const w=canvas.width,h=canvas.height;
    const front=route==='traffic' ? .82:.40;
    const cut=depth>.03?fit-world.width*(1-depth*(1-front)):0;
    clock.value=t;immersion.value=0;
    world.inside.userData.detail=detail;
    world.cell.rotation.set(tilt,spin+swipe*.002,.193,'YXZ');
    world.cell.updateMatrixWorld(true);
    camera.near=.04;camera.far=Math.max(110,fit*2);camera.position.z=fit;
    camera.zoom=zoom*(1+.2*depth);
    camera.setViewOffset(w,h,-swipe*w*.35/width,0,w,h);
    camera.updateMatrixWorld();
    optics.size(w,h);
    world.prepare(renderer,camera,depth,cut);
    optics.draw(0,world.scene,camera,fit-world.width+.27,3.1*(1-depth));
    optics.finish(0);
    world.viewport.set(width,height);
    world.landmarks.project(camera,width,height,cut?fit-cut:0);
    return world.landmarks.locate;
  }
  function draw(now){
    frame=0;
    if(!visible||!world||!intersecting||world.host.id!==specimenId[type])return;
    if(waiting)return;
    if(fence){
      if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){request(false);return}
      gl.deleteSync(fence);fence=null;
      const cost=performance.now()-submitted;
      budget.sample(cost);
      nextMotion=cost>100?now+Math.min(520,cost*.45):submitted+25;
    }
    if(!dirty&&now<nextMotion){request(false);return}
    dirty=false;
    width=canvas.clientWidth;height=canvas.clientHeight;if(!width||!height)return;
    const dt=last?Math.min(.11,(now-last)/1000):0;
    submitted=performance.now();
    last=now;
    if(playing)t+=dt;
    depth+=Math.sign(toDepth-depth)*Math.min(Math.abs(toDepth-depth),dt*2.85);
    const [factor,detail]=budget.settings(!!drag||depth!==toDepth,playing);
    const ratio=factor*Math.min(1.75,devicePixelRatio,Math.sqrt(1050000/(width*height)));
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if(oldWidth!==w||oldHeight!==h){
      oldWidth=w;oldHeight=h;renderer.setSize(w,h,false);
    }
    let project;
    if(isolated)project=showDetail();
    else if(phase==='pump'||phase==='atp'){
      if(!patches.has(route))patches.set(route,transport(route==='chloroplast'));
      project=patches.get(route)(renderer,width,height,zoom,spin,tilt,phase,t);
    }else project=presentCell(detail);
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    events.place(project,false,t);
    if(playing||depth!==toDepth)request(false);
  }
  new ResizeObserver(()=>request()).observe(canvas);
  new IntersectionObserver(([entry])=>{intersecting=entry.isIntersecting;last=0;request()}).observe(canvas);
  function activate(state){
    visible=state;last=0;
    if(visible){for(const resume of pending)setTimeout(resume,0);pending.clear()}
    if(visible)request();
    else{world?.suspend();optics.size(1,1)}
  }
  function pick(e){
    if(!world||mode==='process')return;
    const r=canvas.getBoundingClientRect();
    return world.landmarks.pick(e.clientX-r.left,e.clientY-r.top);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,a:spin,b:tilt,rotate:mode!=='overview'||e.shiftKey};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(drag.rotate)spin=drag.a+dx*.009;
    else swipe=dx;
    tilt=clamp(drag.b+dy*.007,-1.24,1.24);request();
  });
  canvas.addEventListener('pointercancel',()=>{drag=null;swipe=0;request()});
  canvas.addEventListener('pointerup',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,rotate=drag.rotate;
    drag=null;swipe=0;
    if(Math.hypot(dx,dy)<6){
      const id=pick(e);if(id)events.select(id);
    }else if(!rotate&&Math.abs(dx)>Math.max(44,Math.abs(dy)))events.switch(dx<0?1:-1);
    else if(e.pointerType==='touch'&&Math.abs(dy)>Math.max(65,Math.abs(dx)*2)){
      tilt=0;events.depth(dy<0?1:-1);
    }
    request();
  });
  let elapsed=-Infinity,delta=0;
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
    if((mode==='overview'&&e.deltaY<0)||(mode==='process'&&events.atEnd()&&e.deltaY>0))return;
    e.preventDefault();
    const now=performance.now();
    if(now-elapsed<470)return;
    delta+=e.deltaY*(e.deltaMode===1?20:1);
    if(Math.abs(delta)>36){elapsed=now;events.depth(Math.sign(delta));delta=0;}
  },{passive:false});
  return {activate,configure,seek(time){playing=false;t=time;request()},play(value){playing=value;request()},magnify(n){
    zoom=n?clamp(zoom*n,.75,2.2):1;
    if(!n)spin=tilt=0;request();
  }};
}
