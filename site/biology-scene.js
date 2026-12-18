import * as T from './engine/three.module.min.js';
import {makeCell,membranePatch} from './biology-volume.js';

const vec=(...a)=>new T.Vector3(...a);
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function microscope(canvas,events){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  const camera=new T.OrthographicCamera(-4,4,3,-3,.01,90);
  camera.position.z=20;
  const scene=new T.Scene(),ray=new T.Raycaster();
  scene.add(new T.HemisphereLight(0xfffaff,0x40527e,1.22));
  for(const [x,y,z,tint,power] of [[3,5,4,0xffefcf,2.1],[-3,1,-1,0x86d6ff,2.6],[1,-3,1,0x84bfee,.73]]){
    const l=new T.DirectionalLight(tint,power);l.position.set(x,y,z);scene.add(l);
  }
  // Far-field specks are outside the specimen. Their parallax gives a stable
  // visual reference while moving through the cytosol.
  const mist=new T.Group();
  scene.add(mist);
  const scatter=new T.BufferGeometry().setFromPoints(Array.from({length:1100},(_,i)=>
    vec(9*Math.sin(i*107.279),5*Math.sin(i*37.927),-6-Math.cos(i)*2)));
  const dust=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying float alpha;
      void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float focus=abs(position.z+6.);
        gl_PointSize=3.+focus*focus*5.;
        alpha=.45/(1.+focus*focus*4.);
      }`,
    fragmentShader:`varying float alpha;
      void main(){float r=distance(gl_PointCoord,vec2(.5));gl_FragColor=vec4(.55,.88,.96,alpha*(1.-smoothstep(.0,.5,r)));}`
  });
  mist.add(new T.Points(scatter,dust));
  const bank=new Map();
  let specimen,shown,phase,route,type,mode='overview',t=0,spin=0,tilt=0,zoom=1,playing=true;
  let visible=false,width=0,height=0,frame=0,last=0,move,drag,swipe=0;
  let extent=3,focus=vec(),scale=1,offset=0;
  const anchor=vec();
  const cargo=[];
  const vesicle=new T.Mesh(new T.SphereGeometry(.19,24,16),new T.MeshPhongMaterial({
    transparent:true,opacity:.38,color:0xff9c88,specular:0xffffff,shininess:30,depthWrite:false
  }));
  vesicle.renderOrder=6;scene.add(vesicle);
  function marker(color,r){
    const dot=new T.Mesh(new T.SphereGeometry(r,14,10),new T.MeshBasicMaterial({color,transparent:true}));dot.renderOrder=4;
    const glow=new T.Mesh(new T.SphereGeometry(r*1.72,14,10),new T.MeshBasicMaterial({color,transparent:true,opacity:.26,depthWrite:false}));
    glow.renderOrder=5;dot.add(glow);scene.add(dot);cargo.push(dot);
  }
  for(let i=0;i<16;i++)marker(i<12?0xffdc79:0x82faff,.067);
  const local=(id)=>shown.parts.get(id);
  const vignette=new T.Mesh(new T.PlaneGeometry(8,6.35),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.01,.04,.06,.94*(1.-smoothstep(.26,.51,distance(v,vec2(.5)))));}`
  }));
  vignette.position.z=3.51;vignette.renderOrder=3;scene.add(vignette);
  function point(id){
    const g=local(id);
    return g.localToWorld(anchor.set(...(g.userData.anchor||[0,0,0]))).clone();
  }
  function display(next){
    if(next===shown)return;
    if(shown)scene.remove(shown.root);
    shown=next;scene.add(next.root);
  }
  // All five envelopes share a spherical parameterisation. Blend corresponding
  // vertices, never the projected pixels or the individual cell contents.
  function changeShape(a,b,dir){
    const from=a.parts.get('membrane'),to=b.parts.get('membrane');
    const layers=from.children.map((o,i)=>{
      const p=to.children[i].geometry.attributes.position;
      return {p,src:o.geometry.attributes.position.array,dest:p.array.slice()};
    });
    const children=b.root.children.filter(o=>o!==to).map(o=>[o,o.scale.clone()]);
    return s=>{
      for(const {p,src,dest} of layers){
        for(let i=0;i<dest.length;i++)p.array[i]=src[i]+s*(dest[i]-src[i]);
        p.needsUpdate=true;
      }
      for(const [obj,size] of children)obj.scale.copy(size).multiplyScalar(.62+.38*s);
      offset=dir*.42*Math.sin(Math.PI*s);
    };
  }
  function configure(kind,path,stage,inside,dir=0){
    // Complete a pending interpolation before reusing its cached mesh.
    if(move)move(Infinity);
    const prev=type,prior=mode;
    type=kind;route=path;phase=stage;mode=inside?'inside':path?'process':'overview';
    if(!bank.has(type))bank.set(type,makeCell(type));
    specimen=bank.get(type);
    const patch=phase==='pump'||phase==='atp';
    if(patch&&!bank.has(route+'-patch'))bank.set(route+'-patch',membranePatch(route==='chloroplast'));
    const next=patch?bank.get(route+'-patch'):specimen;
    const target=next.parts.get(route);
    const single=target&&mode==='process';
    spin=tilt=0;zoom=1;swipe=0;t=0;
    const start=performance.now();
    const destination=single?(phase==='cycle'?5:2.75)/target.scale.x:mode==='inside'?1.53:1;
    const center=single?target.position.clone():vec();
    const previous=shown;
    const fromScale=scale,from=focus.clone();
    const transition=prev&&!reduced.matches;
    const morph=dir&&prior==='overview'&&transition?changeShape(previous,next,dir):null;
    move=now=>{
      const u=transition?clamp((now-start)/(dir?500:680),0,1):1;
      const s=u*u*(3-2*u);
      const split=!morph&&previous!==next;
      const enter=split&&s<.5;
      display(enter?previous:next);
      offset=0;morph?.(s);
      if(split)canvas.style.opacity=String(Math.abs(2*s-1));
      else canvas.style.opacity='1';
      scale=split?(enter?fromScale:destination):T.MathUtils.lerp(fromScale,destination,s);
      focus.lerpVectors(from,center,split?(enter?0:1):s);
      const isolate=single&&(s>.6||previous!==next);
      for(const obj of shown.root.children){
        const outside=['wall','membrane'].includes(obj.userData.id);
        obj.visible=enter||(!isolate||obj===target)&&!(mode==='inside'&&s>.61&&outside);
      }
      if(u===1){move=null;offset=0;}
    };
    if(!transition||prior!==mode)move(start);
    request();
  }
  function layout(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return false;
    if(width!==w||height!==h){
      width=w;height=h;
      renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio));
      renderer.setSize(w,h,false);
    }
    const a=width/height;
    const fitting=type==='bacterium'?4.68:type==='plant'?4.65:4.29;
    extent=Math.max(3.08,(phase?3.96:fitting)/a);
    camera.top=extent;camera.bottom=-extent;camera.left=-extent*a;camera.right=extent*a;
    camera.updateProjectionMatrix();return true;
  }
  function particles(){
    cargo.forEach(m=>m.visible=false);
    vesicle.visible=false;
    vignette.visible=route==='sugar'&&!move;
    if(!phase||move)return;
    const at=(i,v)=>{const dot=cargo[i];dot.visible=true;dot.scale.setScalar(route==='traffic'?1.83:1);dot.position.copy(v)};
    const pos=(...args)=>shown.root.localToWorld(vec(...args));
    const organ=local(route);
    if(phase==='atp'||phase==='pump'){
      const photo=route==='chloroplast';
      local('rotor').rotation.y=phase==='atp'?t*2:0;
      for(let i=0;i<12;i++){
        const s=(t*.33+i/12)%1;
        if(phase==='atp')at(i,pos(2.12+.09*Math.sin(s*9)+.72*Math.max(0,3*s-1.9),1.69-s*2.79,.46));
        else at(i,pos(photo?-.57:[-1.95,-.57,.65][i%3],-1.28+s*2.9,.49));
      }
      if(phase==='pump')for(let i=12;i<16;i++)at(i,pos(-2.01+2.72*((t*.39+i*.25)%1),-.12,.62));
    }else if(organ&&phase==='cycle'){
      // Reaction diagram is projected in front of the matrix or stroma.
      return;
    }else if(organ){
      for(let i=0;i<4;i++){
        const s=(t*.32+i*.25)%1;
        const p=phase==='entry'?vec(-1.28+1.23*s,.26-.25*s,.17):vec(1-s*1.36,1.3*(1-s),.2);
        at(phase==='light'?i:12+i,organ.localToWorld(p));
      }
    }else if(route==='traffic'){
      const start=point('er'),end=point('golgi'),outer=pos(type==='plant'?3.09:type==='fungus'?1.96:2.82,-.67,0);
      if(phase==='toGolgi')at(0,start.lerp(end,t*.31%1).add(vec(0,-(type==='plant'?1.43:.41)*Math.sin(t*.31%1*Math.PI),.69)));
      if(phase==='sorting')at(0,end.add(vec((t*.4%1-.5)*.8,0,.62)));
      if(phase==='release')at(0,end.lerp(outer,1.32*(t*.32%1)).add(vec(0,0,.46)));
      vesicle.visible=phase==='toGolgi'||phase==='release'&&t*.32%1<1/1.32;
      vesicle.position.copy(cargo[0].position);
    }else{
      // Count carbons, without suggesting that glucose traverses the nucleus.
      const k=t*.33%1;
      for(let j=0;j<6;j++){
        const side=j<3?-1:1;
        const split=phase==='split'?k:phase==='single'?0:1;
        const x=(j-2.5)*.165+side*split*.35;
        const y=(j%2?1:-1)*.053+side*split*.23+.12*Math.sin(k*6.28);
        at(6+j,vec(x,y,3.8));
      }
    }
  }
  function draw(now){
    frame=0;if(!visible||!layout())return;
    if(playing)t+=Math.min(.09,(now-last)/1000);
    last=now;move?.(now);
    const g=shown.root;
    mist.rotation.y=spin*.05+swipe*.0001;mist.rotation.x=tilt*.06;mist.scale.setScalar(1+Math.min(1,scale-1)*.14);
    const sub=shown!==specimen,selected=local(route);
    g.rotation.set(tilt+(sub?.17:selected?-.24:-.055),spin+swipe*.002,selected?-selected.rotation.z:0,'ZYX');
    g.scale.setScalar(scale*zoom);
    g.position.copy(focus).multiplyScalar(-scale*zoom).applyEuler(g.rotation).add(vec(offset+swipe*.003,sub?.23:0,0));
    g.updateMatrixWorld(true);
    particles();renderer.render(scene,camera);
    events.place(id=>{
      if(!local(id))return null;
      const p=point(id).project(camera);return [(p.x+1)*width/2,(1-p.y)*height/2];
    },!!move,t);
    if(move||phase&&playing)request();
  }
  function request(){if(!frame&&visible)frame=requestAnimationFrame(draw)}
  new ResizeObserver(request).observe(canvas);
  function activate(state){
    visible=state;last=performance.now();
    if(visible)request();
  }
  function pick(e){
    if(move||shown!==specimen||mode==='process')return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
    const hits=ray.intersectObject(specimen.root).filter(hit=>hit.object.isMesh&&hit.object.parent.visible);
    for(const hit of hits){
      let g=hit.object;while(g.parent!==specimen.root)g=g.parent;
      if(g.visible&&g.userData.id&&!['membrane','wall'].includes(g.userData.id))return g.userData.id;
    }
    if(mode==='overview'&&hits.length)return 'membrane';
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
