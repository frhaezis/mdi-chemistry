import * as T from '../../engine/three.module.min.js';
import {complexShape} from './energy-machinery.js';
import {cristaSites,granumSites,cyanobacterialSites} from './energy-sites.js';
import {bend} from './mito-motion.js';
import {normalized,activity} from './education.js';
import {leaflet} from './leaflet.js';
import {thylakoids} from './mesophyll.js';

const v=(...p)=>new T.Vector3(...p);
const tau=Math.PI*2;
const up=v(0,1,0),zAxis=v(0,0,1);
const {smoothstep}=T.MathUtils;

// Each domain projects onto two triangles. Solve the surface normal
// and depth on the actual ellipsoid so that a section, a neighbouring
// protein or the membrane can obscure only part of the assembly.
function ellipsoids(scene,u){
 const geo=new T.PlaneGeometry(2,2);
 const material=new T.ShaderMaterial({
  uniforms:{...u,visibility:{value:1},probing:{value:false}},transparent:true,depthWrite:true,
  vertexShader:`
   varying vec3 center,pos,color;
   flat varying int domain;
   varying mat3 local;
   void main(){
    mat4 m=modelViewMatrix*instanceMatrix;
    center=m[3].xyz;
    mat3 axes=mat3(m);
    local=inverse(axes);
    mat3 rows=transpose(axes);
    vec2 radii=vec2(length(rows[0]),length(rows[1]));
    pos=center+vec3(1.035*position.xy*radii,0.);
    gl_Position=projectionMatrix*vec4(pos,1.);
    color=instanceColor;
    domain=gl_InstanceID+1;
   }`,
  fragmentShader:`
   varying vec3 center,pos,color;
   flat varying int domain;
   uniform bool probing;
   varying mat3 local;
   uniform bool slice;
   uniform float section,plane,visibility;
   uniform mat4 projectionMatrix;
   void main(){
    vec3 ray=pos/pos.z;
    vec3 d=local*ray,p=local*(pos-center);
    float a=dot(d,d),b=dot(d,p);
    float disc=b*b-a*(dot(p,p)-1.);
    if(disc<0.)discard;
    float u=(-b+sqrt(disc))/a;
    float depth=-pos.z-u;
    if(slice&&depth-plane<section)discard;
    vec3 n=normalize(transpose(local)*(p+u*d));
    float lit=dot(n,normalize(vec3(-.57,.72,.48)));
    float shine=pow(max(0.,dot(n,normalize(vec3(-.25,.4,.91)))),18.);
    float edge=pow(1.-clamp(n.z,0.,1.),2.);
    gl_FragColor=vec4(color*(.53+.47*lit)+vec3(.29*shine+.1*edge),visibility);
    if(probing)gl_FragColor=vec4(float(domain%256),float(domain/256),0.,255.)/255.;
    gl_FragDepth=.5+.5*(projectionMatrix[3][2]/depth-projectionMatrix[2][2]);
   }`
 });
 const mesh=new T.InstancedMesh(geo,material,5200);
 mesh.setColorAt(0,new T.Color());
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.instanceColor.setUsage(T.DynamicDrawUsage);
 mesh.renderOrder=1.5;mesh.frustumCulled=false;mesh.visible=false;
 scene.add(mesh);
 return mesh
}

// Group scale describes the host organelle, not the protein. Transform
// the insertion and its two tangents, then rebuild an orthonormal frame
// for a complex with a fixed physical size in any of the host cells.
export function siteFrame(site,world,motion,unit){
 const point=p=>(motion?bend(p,motion):p).applyMatrix4(world);
 const p=point(site.p.clone());
 const x=Math.abs(site.n.x)<.8?v(1,0,0):v(0,0,1);
 x.addScaledVector(site.n,-x.dot(site.n)).normalize();
 const z=v().crossVectors(x,site.n);
 const tangent=d=>point(d.multiplyScalar(.0004).add(site.p)).sub(p).normalize();
 tangent(x);tangent(z);
 const n=v().crossVectors(z,x).normalize();
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,n,z.crossVectors(x,n)));
 if(site.side){
  p.addScaledVector(x,site.side*6.37/unit).addScaledVector(n,1.1/unit);
  q.multiply(new T.Quaternion().setFromAxisAngle(zAxis,site.side*.66))
 }else q.multiply(new T.Quaternion().setFromAxisAngle(up,site.angle));
 return {p,q}
}

export function energyCloud(id,scene,group,u,camera,rect){
 const lipid=leaflet(group);
 const mito=id==='mito-v2',chloroplast=id==='chloroplast';
 const source=group.children.find(o=>mito?o.geometry?.name==='mitoInner':o.geometry?.userData.grana);
 const whole=source?.geometry;
 let close;
 const sites=mito?cristaSites(source.geometry):chloroplast?granumSites(source.geometry.userData.grana):cyanobacterialSites();
 const surface=ellipsoids(scene,u),motion=mito?u:null;
 const owners=new Uint16Array(surface.instanceMatrix.count),pixel=new Uint8Array(4);
 let sample;
 const p=v(),point=v(),size=v(),rotate=new T.Quaternion(),m=new T.Matrix4(),color=new T.Color();
 const visible=()=>id==='thylakoid'?u.shell.value:u.lining.value;
 const parameters={control:mito?'oxygen':'light'};
 const frame=i=>siteFrame(sites[i],group.matrixWorld,motion,unit);
 let unit=1;
 function sync(nm){
  camera.updateMatrixWorld();group.updateWorldMatrix(true,false);unit=nm
 }
 function project(i,whole){
  const {p,q}=whole??frame(i);
  const d=camera.position.z-p.z,field=2*d*unit/camera.projectionMatrix.elements[5];
  point.copy(p).project(camera);
  const section=u.slice.value?u.plane.value+u.section.value:0;
  return {x:(1+point.x)*.5*rect.width,y:(1-point.y)*.5*rect.height,field,depth:d,
   rotation:q,index:i,complex:sites[i].id,clipped:d<section,elapsed:u.elapsed.value}
 }
 function nearby(x,y,range,limit=1){
  if(visible()<.012)return [];
  const {width:w,height:h}=rect;
  const section=u.slice.value?u.plane.value+u.section.value:0;
  const e=camera.projectionMatrix.elements;
  const clip=Math.max(section,camera.near);
  const result=[];
  for(let i=0;i<sites.length;i++){
   const site=sites[i];
   p.copy(site.p);
   if(motion)bend(p,motion);
   p.applyMatrix4(group.matrixWorld);
   const d=camera.position.z-p.z;
   if(d<clip||d>camera.far)continue;
   const dx=(1+p.x*e[0]/d-e[8])*.5*w-x;
   const dy=(1-p.y*e[5]/d+e[9])*.5*h-y;
   if(Math.abs(dx)>range||Math.abs(dy)>range)continue;
   const dist=dx*dx+dy*dy;
   if(dist>range*range)continue;
   const px=h*.5*e[5]/(d*unit),r=px*18;
   if(x+dx<-r||y+dy<-r||x+dx>w+r||y+dy>h+r)continue;
   // Prefer the first ridge in front of the lens when successive folds
   // project to nearly the same pixel. Test the final dimer centres below.
   const rank=dist/(px*px)+d*unit*9;
   result.push({i,rank,d,px})
  }
  result.sort((a,b)=>a.rank-b.rank);
  if(limit===1){
   let best,score=Infinity;
   for(const {i,px} of result.slice(0,24)){
    const obj=project(i);
    const dist=Math.hypot(obj.x-x,obj.y-y);
    const s=(dist/px)**2+obj.depth*unit*9;
    if(!obj.clipped&&dist<=range&&s<score){best=obj;score=s}
   }
   return best?[best]:[]
  }
  return result.slice(0,limit)
 }
 const rgba=new T.Color(),spin=new T.Quaternion();
 // Only on a tap or an explicit change of target. Render a single pixel
 // with the normal depth and section tests. The active domain identifies
 // the entire complex, even at the tip of a rotating, tilted ATP synthase.
 function pick(renderer,x,y){
  if(!surface.visible||surface.material.uniforms.visibility.value<.28)return;
  const {width:w,height:h}=rect;
  if(x<0||y<0||x>w||y>h)return;
  const probe=camera.clone(),view=camera.view;
  probe.setViewOffset(w,h,view.offsetX+x-.5,view.offsetY+y-.5,1,1);
  const target=renderer.getRenderTarget(),order=surface.renderOrder,materials=new Map();
  sample??=new T.WebGLRenderTarget(1,1);
  try{
   surface.material.uniforms.probing.value=true;
   surface.renderOrder=999;
   scene.traverseVisible(o=>{
    if(!o.isMesh||o===surface||materials.has(o.material))return;
    const mat=o.material,layer=mat.uniforms?.layer?.value;
    materials.set(mat,[mat.colorWrite,mat.depthWrite]);
    mat.colorWrite=false;
    if(layer===1&&u.shell.value<.5||layer===2&&u.lining.value<.5)mat.depthWrite=false
   });
   renderer.setRenderTarget(sample);renderer.render(scene,probe);
   renderer.readRenderTargetPixels(sample,0,0,1,1,pixel)
  }finally{
   renderer.setRenderTarget(target);surface.renderOrder=order;
   surface.material.uniforms.probing.value=false;
   for(const [mat,[color,depth]] of materials){mat.colorWrite=color;mat.depthWrite=depth}
  }
  const key=pixel[0]+256*pixel[1]-1;
  if(pixel[2]||key<0||key>=surface.count)return;
  const site=project(owners[key]);
  if(!site.clipped)return site
 }
 function draw(field,focus,plane){
  lipid.draw(field,unit);
  if(chloroplast){
   if(field<1280&&!close)close=thylakoids(false,true).scale(.5,.5,.5);
   source.geometry=field<1280?close:whole
  }
  const mix=1-smoothstep(field,410,850),time=u.elapsed.value;
  surface.visible=false;
  const alpha=visible()*mix;
  if(alpha<.005)return;
  surface.material.uniforms.visibility.value=Math.min(1,alpha*1.35);
  const {width:w,height:h}=rect;
  const x=plane?.x??w*.5,y=plane?.y??h*.46;
  const items=nearby(x,y,Math.hypot(w,h),490);
  if(focus)items.unshift({i:focus.index,d:focus.depth,px:h/focus.field});
  const active=activity(parameters,normalized())>0;
  const resolved=smoothstep(435-field,0,210);
  let k=0;
  for(const [j,{i,d,px}] of items.entries()){
   if(j&&i===focus?.index)continue;
   if(plane&&d-plane.depth>(field*.33+15)/unit&&i!==focus?.index)continue;
   const shape=complexShape(sites[i].id),{p,q}=frame(i);
   const selected=i===focus?.index;
   const gain=selected?1.27:.95;
   function bead(pos,scale,tint,angle,light=1){
    if(k>=surface.instanceMatrix.count)return;
    point.copy(pos).multiplyScalar(1/unit).applyQuaternion(q).add(p);
    rotate.copy(q);if(angle)rotate.multiply(angle);
    size.copy(scale).multiplyScalar(1/unit);
    owners[k]=i;
    surface.setMatrixAt(k,m.compose(point,rotate,size));
    surface.setColorAt(k++,color.copy(tint).multiplyScalar(gain*light).convertLinearToSRGB())
   }
   if(!selected&&(px<1.6||k>4670||j>96||!resolved)){
    bead(v(0,-.55,0),v(4.4,3.8,4.2),rgba.setHex(shape.color));
    if(shape.rotor.length)bead(v(0,-12.1,0),v(5.42,3.91,5.42),rgba);
    continue
   }
   for(const {p,s,tint,q} of shape.body)bead(p,s,tint,q);
   if(shape.rotor.length){
    spin.setFromAxisAngle(up,tau*time*4/7);
    for(const a of shape.rotor)bead(a.p.clone().applyQuaternion(spin),a.s,a.tint,spin.clone().multiply(a.q))
   }
   if(active){
    const t=(time*4/7+i*.618)%1;
    if(shape.rotor.length||['complex1','complex3','complex4','b6f','ps2'].includes(shape.id)){
     const y=shape.rotor.length?6-12*t:shape.id==='ps2'?4+5*t:-7+14*t;
     bead(v(.61*Math.sin(t*tau),y,3.41),v(.94,.94,.94),rgba.setHex(0xffa690),null,1.54)
    }
    if(!shape.rotor.length){
     const y=['complex3','b6f'].includes(shape.id)?7*t:shape.id==='complex4'?6-12*t:
       shape.id==='ps2'?6-6*t:shape.id==='ps1'?-6*t:-7+7*t;
     bead(v(shape.id==='complex1'?y*.71:0,y,3.89),v(.72,.72,.72),rgba.setHex(0x74ffeb),null,1.42)
    }
   }
  }
  surface.visible=k>0;surface.count=k;
  surface.instanceMatrix.needsUpdate=surface.instanceColor.needsUpdate=true;
  if(focus&&field<410){
   const name=complexShape(focus.complex).name;
   return name+' · '+(!active?'Поток остановлен':'Нажмите на белок или продолжайте приближение')
  }
 }
 return {
  draw,sites,sync,pick,
  dispose(){
   if(chloroplast){source.geometry=whole;close?.dispose()}
   sample?.dispose();
   lipid.dispose()
  },
  at(index){return visible()>.01?project(index):null},
  closest(x,y,range){return nearby(x,y,range)[0]}
 }
}
