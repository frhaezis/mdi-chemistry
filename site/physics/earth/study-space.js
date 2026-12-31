import * as T from '../../engine/three.module.min.js';
import {hue,radii} from '../../shared/cells/atom-style.js';
export {hue,radii};

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const tau=Math.PI*2;
export const clamp=T.MathUtils.clamp;
export const mix=T.MathUtils.lerp;
export const ease=T.MathUtils.smoothstep;
export const atomNames={C:'Углерод',H:'Водород',S:'Сера',N:'Азот',O:'Кислород',P:'Фосфор',Na:'Натрий',K:'Калий',Cl:'Хлор',Ca:'Кальций'};
export const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
export function el(tag,cls='',text){
 const item=document.createElement(tag);item.className=cls;
 if(text!=null)item.textContent=text;
 return item
}
export function btn(label,fn,cls='',title=''){
 const b=el('button',cls,label);b.type='button';b.onclick=fn;
 if(title){b.title=title;b.setAttribute('aria-label',title)}
 return b
}
export function dispose(group){
 const resources=new Set();
 group.traverse(o=>{
  if(o.geometry)resources.add(o.geometry);
  if(o.material)for(const m of [o.material].flat()){resources.add(m);if(m.map)resources.add(m.map)}
  if(o.isInstancedMesh)resources.add(o)
 });
 for(const resource of resources)resource.dispose();
 group.clear()
}

// One shared sphere and cylinder buffer per view, even for hundreds of
// moving atoms. All coordinates remain in model space during inspection.
export function ink(parent,n=384,detail=2){
 const sphere=new T.SphereGeometry(1,detail===3?40:detail===2?24:12,detail===3?28:detail===2?16:9);
 const tube=new T.CylinderGeometry(1,1,1,detail===1?9:18);
 function batch(geo,max){
  const mat=new T.MeshPhongMaterial({shininess:47,specular:0x666677});
  const o=new T.InstancedMesh(geo,mat,max);
  o.frustumCulled=false;o.count=0;o.instanceMatrix.setUsage(T.DynamicDrawUsage);
  o.setColorAt(0,new T.Color());parent.add(o);return o
 }
 const atoms=batch(sphere,n),rods=batch(tube,n*3);
 const color=new T.Color(),up=V(0,1,0),size=V(),middle=V(),axis=V();
 const matrix=new T.Matrix4(),rotation=new T.Quaternion(),identity=new T.Quaternion();
 function stamp(obj,p,s,q,c,metadata){
  const k=obj.count++;
  if(k>=obj.instanceMatrix.count)throw Error('Insufficient model buffer');
  obj.setMatrixAt(k,matrix.compose(p,q,s));
  obj.setColorAt(k,typeof c==='number'?color.setHex(c):c);
  obj.userData.keys[k]=metadata
 }
 atoms.userData.keys=[];rods.userData.keys=[];
 function ball(p,r,c,meta,orientation){
  if(typeof r==='number'&&r<.0001)return;
  stamp(atoms,p,typeof r==='number'?size.setScalar(r):r,orientation||identity,c,meta)
 }
 function rod(from,to,r,c,meta){
  axis.copy(to).sub(from);
  const height=axis.length();if(height<.0001||r<.0001)return;
  size.set(r,height,r);middle.lerpVectors(from,to,.5);
  rotation.setFromUnitVectors(up,axis.normalize());
  stamp(rods,middle,size,rotation,c,meta)
 }
 function begin(){atoms.count=rods.count=0}
 function end(){
  for(const o of [atoms,rods]){
   o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true;
   o.boundingSphere=null
  }
 }
 return {ball,rod,begin,end,atoms,rods}
}

function background(){
 const dots=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,.99,1.);}',
  fragmentShader:`
    varying vec2 coord;
    float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.545);}
    void main(){
      vec2 p=coord-vec2(.56,.55);
      vec3 c=mix(vec3(.029,.05,.101),vec3(.113,.195,.277),exp(-6.*dot(p,p)));
      c+=vec3(.083,.017,.041)*smoothstep(.2,.98,coord.x)*coord.y;
      vec2 grid=coord*vec2(39.,28.);
      vec2 v=fract(grid)-.5;
      float dust=pow(noise(floor(grid)),8.);
      c+=.106*dust*exp(-dot(v,v)*(530.+1090.*dust));
      c+=.014*(noise(gl_FragCoord.xy)-.5);
      gl_FragColor=vec4(c,1.);
    }`
 }));
 dots.renderOrder=-100;dots.frustumCulled=false;return dots
}

// The viewport is a measured rectangle, not a series of guessed camera
// offsets. The same projection drives picking, labels and the scale bar.
export function stage(renderer,viewport,access){
 const scene=new T.Scene(),group=new T.Group();
 scene.add(background(),group);
 scene.add(new T.HemisphereLight(0xfffaf5,0xaab8cf,1.11));
 const sun=new T.DirectionalLight(0xfff0df,2.38);sun.position.set(-5,7,5);scene.add(sun);
 const rim=new T.DirectionalLight(0x9de6ff,2.34);rim.position.set(1,2,-3);scene.add(rim);
 const blush=new T.DirectionalLight(0xefb3a5,.54);blush.position.set(4,-2,3);scene.add(blush);
 const camera=new T.PerspectiveCamera(33,1,.04,600);
 const pick=new T.Raycaster(),ndc=new T.Vector2(),point=V(),vector=V(),rotation=new T.Quaternion();
 const offset=new T.Vector2(),target=V(),to=V();
 let zoom=1,goal=1,radius=1,nm=.1,rect,dirty=true,heading,arrival,approach,frame;
 function fit(){
  if(frame)radius=Math.max(frame.w/rect.w,frame.h/rect.h)*Math.min(rect.w,rect.h)/2.28
 }
 const layout=()=>{
  const {left,top,width,height}=viewport.getBoundingClientRect();
  const w=Math.max(width,40),h=Math.max(height,40);
  rect={left,top,w,h,cx:left+w/2,cy:top+h/2};fit();
  dirty=true
 };
 layout();
 const observer=new ResizeObserver(layout);observer.observe(viewport);
 function reset(){
  heading=arrival=approach=null;group.quaternion.identity();zoom=goal=1;offset.set(0,0);target.setScalar(0);to.setScalar(0);dirty=true
 }
 function turn(dx,dy,slide=false){
  approach=null;
  if(slide){
   offset.x=clamp(offset.x+dx,-rect.w*zoom*.6,rect.w*zoom*.6);
   offset.y=clamp(offset.y+dy,-rect.h*zoom*.6,rect.h*zoom*.6)
  }else{
   heading=null;vector.set(dy,dx,0);
   if(vector.lengthSq()>0){
    const phi=3.68*vector.length()/Math.min(rect.w,rect.h)/Math.sqrt(Math.max(1,zoom));
    group.quaternion.premultiply(rotation.setFromAxisAngle(vector.normalize(),phi)).normalize()
   }
  }
  dirty=true
 }
 function adjust(z,x,y){
  if(approach)heading=approach.end;
  approach=null;
  const next=clamp(z,.44,48),ratio=next/goal;
  if(x!=null&&y!=null&&Math.abs(x-rect.cx)<.5*rect.w&&Math.abs(y-rect.cy)<.5*rect.h){
   offset.x+=(offset.x+rect.cx-x)*(ratio-1);
   offset.y+=(offset.y+rect.cy-y)*(ratio-1)
  }
  goal=next;dirty=true
 }
 function focus(p,z=1,instant=false){
  to.copy(p??V());offset.set(0,0);adjust(z);
  if(instant||reduced){zoom=goal;target.copy(to)}
 }
 function draw(dt){
  const k=reduced?1:1-Math.exp(-Math.max(.016,dt)*12);
  zoom=mix(zoom,goal,k);target.lerp(to,k);
  if(approach){
   // Start with the same complex at the same angle and pixel size.
   // Then unfold the other stages of the pathway around that point.
   const w=ease(approach.time,.16,.96);
   group.quaternion.slerpQuaternions(approach.start,approach.end,w);
   target.copy(approach.origin).multiplyScalar(1-w);
   zoom=Math.exp((1-w)*approach.logZoom);
   approach.time+=dt;
   if(w===1)approach=null
  }else if(heading){
   group.quaternion.slerp(heading,k);
   if(group.quaternion.angleTo(heading)<.001)heading=null
  }
  group.position.copy(target).applyQuaternion(group.quaternion).negate();
  const fov=T.MathUtils.degToRad(camera.fov);
  const normalDistance=radius*1.14/Math.tan(fov*.5)*innerHeight/Math.min(rect.w,rect.h);
  let distance=normalDistance,dx=0,dy=0;
  if(arrival){
   // The molecule need not have been on the centre ray of the original
   // camera. Preserve its off-axis perspective at the hand-off, then
   // gently recentre the lens without changing the pixels per ångström.
   const k=1-ease(arrival.elapsed,0,.47);
   distance=mix(normalDistance,arrival.depth,k);
   group.position.x+=arrival.sx*distance*k;
   group.position.y+=arrival.sy*distance*k;
   const f=zoom*innerHeight/(2*Math.tan(fov*.5))*distance/normalDistance;
   dx=f*arrival.sx*k;dy=-f*arrival.sy*k;
   arrival.elapsed+=dt;
   if(k===0)arrival=null
  }
  camera.position.set(0,0,distance);
  camera.far=distance+radius*5;camera.near=Math.max(distance*.002,.002);camera.zoom=zoom*distance/normalDistance;
  camera.setViewOffset(innerWidth,innerHeight,innerWidth/2-rect.cx-offset.x+dx,innerHeight/2-rect.cy-offset.y+dy,innerWidth,innerHeight);
  camera.updateMatrixWorld();
  renderer.setRenderTarget(null);renderer.render(scene,camera);
  if(nm)access.ruler(distance,nm,camera.projectionMatrix.elements[5]);
  dirty=!!arrival||!!heading||!!approach||Math.abs(goal-zoom)>.0001||target.distanceToSquared(to)>.000001
 }
 function project(pos){
  point.copy(pos).applyMatrix4(group.matrixWorld).project(camera);
  return {x:(1+point.x)*innerWidth/2-rect.left,y:(1-point.y)*innerHeight/2-rect.top,z:point.z}
 }
 function hit(x,y,objects){
  ndc.set(2*x/innerWidth-1,1-2*y/innerHeight);pick.setFromCamera(ndc,camera);
  const [match]=pick.intersectObjects(objects,false);
  if(match)return match.object.userData.keys?.[match.instanceId]
 }
 return {group,camera,scene,turn,reset,resize:layout,draw,focus,adjust,project,hit,
  instance({origin,ratio,rotation,radius}){
   const p=project(origin),q=origin.clone().applyMatrix4(group.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
   const px=innerHeight*camera.projectionMatrix.elements[5]*ratio/(-2*q.z);
   return {x:p.x+rect.left,y:p.y+rect.top,reach:radius*px,field:.1*innerHeight/px,
    rotation:group.quaternion.clone().multiply(rotation),lens:{depth:-q.z/ratio,sx:-q.x/q.z,sy:-q.y/q.z}}
  },
  arrive({rotation,lens}){
   group.quaternion.copy(rotation);
   if(!reduced)arrival={...lens,elapsed:0};
   dirty=true
  },
  approach(spot,origin,orientation,scale){
   spot.factor=1;
   if(reduced)return;
   const start=spot.rotation.clone().multiply(orientation.clone().invert());
   const px=spot.height/spot.field;
   const logZoom=Math.log(px*2.28*radius/(Math.min(rect.w,rect.h)*scale));
   approach={time:0,start,end:new T.Quaternion(),origin,logZoom};
   dirty=true
  },
  remember(){
   return {rotation:group.quaternion.clone(),offset:offset.clone(),zoom:goal,focus:to.clone()}
  },
  recall(pose){
   approach=heading=null;group.quaternion.copy(pose.rotation);offset.copy(pose.offset);
   goal=zoom=pose.zoom;target.copy(pose.focus);to.copy(pose.focus);dirty=true
  },
  orient(q,instant=false){
   heading=q;
   if(instant||reduced){group.quaternion.copy(q);heading=null}
   dirty=true
  },
  bounds(r,unit=.1){frame=null;radius=Math.max(r,.01);nm=unit;dirty=true},
  frame(w,h,unit=0){frame={w,h};nm=unit;fit();dirty=true},
  get rect(){return rect},get dirty(){return dirty},get zoom(){return goal},
  get field(){return 2.28*radius*nm*innerHeight/Math.min(rect.w,rect.h)/goal},
  get radius(){return radius},redraw(){dirty=true},
  destroy(){observer.disconnect();dispose(scene)}
 }
}
