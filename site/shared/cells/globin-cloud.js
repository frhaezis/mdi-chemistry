import * as T from '../../engine/three.module.min.js';
import {occupancy} from './education.js';
import {buildHemoglobin,oxygenExchange} from './hemoglobin.js';
import {processFor} from './processes.js';
import {subunits,globinRadius,halfSpan,globinTextureParts,globinFront,measuredSurface} from './globin-surface.js';
import {finish} from './assembly.js';
export {subunits} from './globin-surface.js';

const wrap=x=>x-.48*Math.floor((x+.24)/.48);
const smooth=T.MathUtils.smoothstep;

// Each tetramer is drawn inside a 7.44 nm square facing the camera. In a
// capillary most of those squares lie entirely between two pixel centres.
// In the cytosol most are out of frame. Keep the original population and
// order, compact only the GPU draw, then restore for picking and tracking.
function rasterWindow(mesh,u,capacity){
 const frame=new T.Matrix4(),attribute=mesh.instanceMatrix;
 const packed=new Float32Array(attribute.array.length);
 attribute.setUsage(T.DynamicDrawUsage);
 let saved;
 function restore(){
  if(!saved)return;
  attribute.array=saved.data;mesh.count=saved.count;u.selected.value=saved.selected;
  attribute.clearUpdateRanges();attribute.needsUpdate=true;
  saved=null
 }
 function prepare(camera,target){
  restore();
  if(!mesh.visible||!mesh.count||!target?.width||!target?.height||!camera.isPerspectiveCamera)return;
  const {width:w,height:h}=target;
  const p=camera.projectionMatrix.elements;
  const fx=w*.5*p[0],fy=h*.5*p[5],cx=w*.5*(1-p[8]),cy=h*.5*(1-p[9]);
  const view=frame.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements;
  const data=attribute.array,count=mesh.count,selected=u.selected.value;
  const t=u.time.value,cut=u.cut.value;
  const pixelCentres=!target.samples&&t<5400;
  const margin=.00015,half=halfSpan*.001+margin;
  let kept=0,slot=selected>=capacity?selected:-1;
  for(let i=0;i<count;i++){
   const j=i*16,x=data[j+12],y=data[j+13],z=data[j+14];
   // Bound the 6 nm displacement of each coordinate before evaluating
   // the actual motion. Use the same camera and clock as the shader.
   const X=view[0]*x+view[4]*y+view[8]*z+view[12];
   const Y=view[1]*x+view[5]*y+view[9]*z+view[13];
   const Z=-(view[2]*x+view[6]*y+view[10]*z+view[14]);
   const near=Z-.0105,far=Z+.0105;
   if(far<camera.near||near>camera.far||far+half<cut)continue;
   if((X+.0105+half)*fx+Math.max(cx*near,cx*far)<0||
      (X-.0105-half)*fx+Math.min((cx-w)*near,(cx-w)*far)>0||
      (Y+.0105+half)*fy+Math.max(cy*near,cy*far)<0||
      (Y-.0105-half)*fy+Math.min((cy-h)*near,(cy-h)*far)>0)continue;
   if(pixelCentres&&near*.45>half*Math.min(fx,fy)){
    const a=.006*Math.sin(y*79+x*45+t*1.37),b=.006*Math.sin(z*79+y*45+t*2.1),c=.006*Math.sin(x*79+z*45+t*1.51);
    const d=Z-(view[2]*a+view[6]*b+view[10]*c);
    const px=cx+(X+view[0]*a+view[4]*b+view[8]*c)*fx/d;
    const py=cy+(Y+view[1]*a+view[5]*b+view[9]*c)*fy/d;
    // Include a guard for raster and float rounding, especially when
    // looking through an off-centre sub-window after dragging.
    if(Math.abs(px-Math.floor(px)-.5)>.04+(half*fx+margin*Math.abs(px-cx))/(d-margin)||
       Math.abs(py-Math.floor(py)-.5)>.04+(half*fy+margin*Math.abs(py-cy))/(d-margin))continue
   }
   if(i===selected)slot=kept;
   const k=kept++*16;
   for(let q=0;q<16;q++)packed[k+q]=data[j+q]
  }
  saved={data,count,selected};
  u.selected.value=slot;mesh.count=kept;attribute.array=packed;
  attribute.clearUpdateRanges();
  if(kept){attribute.addUpdateRange(0,kept*16);attribute.needsUpdate=true}
 }
 return {prepare,restore}
}

// A sparse sample in micrometres. Intersect the viewing ray with the four
// subunit volumes in the fragment shader. No faceted beads or minimum
// pixel diameter. Switch to the measured 1HHO assembly for inspection.
export function globinCloud(axes,outline,inside,random){
 return finish(globinParticles(axes,outline,inside,random));
}
export function* globinParticles(axes,outline,inside,random){
 const n=72000;
 const orientation=new T.Quaternion();
 const focus=new T.Vector3(),detail={value:0};
 const uniforms={focus:{value:focus},detail,time:{value:0},saturation:{value:1},cut:{value:0},selected:{value:-1},reveal:{value:0}};
 uniforms.envelope={value:yield* globinTextureParts()};
 uniforms.pixels={value:0};
 const material=new T.ShaderMaterial({uniforms,vertexShader:`
  uniform float time,detail,reveal,selected,pixels;
  uniform vec3 focus;
  varying vec2 uvEye;
  varying vec3 v1,v2,v3,v4;
  varying vec3 localX,localY,localZ;
  varying float shape;
  varying float z;
  void main(){
   vec3 c=instanceMatrix[3].xyz;
   float blend=1.;
   #ifdef DETAIL
    if(float(gl_InstanceID)+${n}.0 == selected)blend=1.-reveal;
    vec3 dp=mod(c-focus+.24,.48)-.24;
    c=dp+focus;
    float r2=dot(c.xy,c.xy)/(3.85*3.85);
    float h=1.15*(.39+2.87*r2-1.66*r2*r2)*sqrt(max(0.,1.-r2));
    blend*=detail*(1.-smoothstep(.15,.24,length(dp)));
    if(abs(c.z)>h-.014||blend<.035){gl_Position=vec4(3.,3.,3.,1.);return;}
   #else
    if(float(gl_InstanceID)==selected)blend=1.-reveal;
   #endif
   c+=.006*sin(c.yzx*79.+c*45.+time*vec3(1.37,2.1,1.51));
   vec4 p=modelViewMatrix*vec4(c,1.);
   mat3 r=mat3(modelViewMatrix)*mat3(instanceMatrix);
   ${subunits.map((p,i)=>'v'+(i+1)+'=r*vec3('+p+');').join('')}
   z=-p.z;
   localX=vec3(r[0].x,r[1].x,r[2].x);
   localY=vec3(r[0].y,r[1].y,r[2].y);
   localZ=vec3(r[0].z,r[1].z,r[2].z);
   shape=smoothstep(3.,11.,pixels*blend/z);
   uvEye=position.xy;
   p.xy+=uvEye*.001*blend;
   gl_Position=projectionMatrix*p;
  }`,fragmentShader:`
  uniform float saturation,cut;
  uniform mat4 projectionMatrix;
  varying vec2 uvEye;
  varying vec3 v1,v2,v3,v4;
  varying float z;
  ${measuredSurface}
  void lobe(vec3 center,float tint,inout float front,inout vec3 normal,inout float value){
   vec2 xy=uvEye-center.xy;
   float gap=${globinRadius**2}-dot(xy,xy);
   if(gap<0.)return;
   float stepZ=sqrt(gap);
   if(center.z+stepZ<=front)return;
   front=center.z+stepZ;
   normal=normalize(vec3(xy,stepZ));
   value=tint;
  }
  void main(){
   float front=-5.,h=0.,shadow=0.;
   vec3 n=vec3(0.);
   if(shape>0.)front=surface(n,h,shadow);
   else{
    lobe(v1,1.,front,n,h);lobe(v2,.89,front,n,h);
    lobe(v3,.73,front,n,h);lobe(v4,.81,front,n,h);
   }
   float d=z-.001*front;
   if(front< -4.||d<max(.012,cut))discard;
   vec3 tint=mix(vec3(.48,.105,.23),vec3(.99,.33,.31),saturation);
   tint=mix(tint,tint*vec3(.94,1.08,1.19)+vec3(-.05,.02,.08),shape);
   float key=.71+.39*dot(n,normalize(vec3(-.6,.7,.7)));
   vec3 color=h*tint*key+.31*pow(max(0.,dot(n,normalize(vec3(-.3,.44,1.)))),12.);
   color*=1.-.46*shadow;
   gl_FragColor=vec4(color,1.);
   gl_FragDepth=.5+.5*(projectionMatrix[3][2]/d-projectionMatrix[2][2]);
  }`});
 const particles=new T.InstancedMesh(new T.PlaneGeometry(halfSpan*2,halfSpan*2),material,n);
 particles.frustumCulled=false;
 particles.userData.solvent=true;
 const m=new T.Matrix4(),rotation=new T.Euler();
 for(let i=0;i<n;i++){
  if(i%8192===0)yield;
  const phi=random()*Math.PI*2,r=.986*Math.sqrt(random());
  const p=outline(new T.Vector3(r*Math.cos(phi),r*Math.sin(phi),Math.sqrt(1-r*r))).multiply(axes);
  p.z*=random()*1.97-.985;
  m.makeRotationFromEuler(rotation.set(i*47,i*71,i*13));
  particles.setMatrixAt(i,m.setPosition(p))
 }
 // The illuminated volume narrows at high magnification. Repeat a
 // deterministic local 3D sample there instead of storing millions of
 // off-screen molecules. The grid is anchored in cell space while panning.
 const fineMaterial=material.clone();fineMaterial.uniforms=uniforms;fineMaterial.defines={DETAIL:1};
 const local=new T.InstancedMesh(particles.geometry,fineMaterial,8200);
 for(let i=0;i<local.count;i++){
  m.makeRotationFromEuler(rotation.set(i*47,i*71,i*13));
  local.setMatrixAt(i,m.setPosition(random()*.48,random()*.48,random()*.48))
 }
 local.frustumCulled=false;
 inside.add(particles,local);
 const lens=trackedGlobin(inside,uniforms,n,particles,local);
 lens.dispose=()=>uniforms.envelope.value.dispose();
 lens.raster=rasterWindow(particles,uniforms,n);
 inside.userData.globins=lens;
 return {
  set:f=>{particles.count=Math.floor(f*n);local.count=Math.floor(f*8200)},
  condition({oxygen}){uniforms.saturation.value=occupancy(oxygen)},
  update(t){
   lens.hide();
   uniforms.time.value=t;uniforms.cut.value=inside.userData.cutDepth;
   const camera=inside.userData.camera;
   uniforms.pixels.value=camera?(camera.view?.fullHeight??inside.userData.height??0)*camera.projectionMatrix.elements[5]*.0005:0;
   detail.value=camera?.fov>60?T.MathUtils.smoothstep(camera.zoom,3.8,9.3):0;
   local.visible=!!detail.value;
   if(local.visible){
    focus.setScalar(0).project(camera);focus.x=focus.y=0;
    focus.unproject(camera).applyQuaternion(orientation.copy(inside.quaternion).invert())
   }
   particles.position.y=.003*Math.sin(t*1.6);
  }
 }
}

// Pick actual visible lobes, including their time-dependent displacements.
// The broad phase rejects the off-axis sample before trigonometry or
// allocation. A locked-on molecule only needs one matrix lookup.
function trackedGlobin(inside,u,n,particles,local){
 const view=new T.Matrix4(),instance=new T.Matrix4(),pose=new T.Matrix4(),v=new T.Vector3();
 let focusModel;
 function pick(camera,rect,x,y,margin=0,only=null){
  const projection=camera.projectionMatrix.elements;
  const focal=rect.height*projection[5]*.5;
  const left=rect.width*(1-projection[8])*.5,top=rect.height*(1+projection[9])*.5;
  const dx=(x-left)/focal,dy=(top-y)/focal;
  const t=u.time.value,origin=u.focus.value;
  let chosen,score=Infinity;
  for(const cloud of [particles,local]){
   const fine=cloud===local;
   if(!cloud.count||!cloud.visible||only!=null&&fine!==(only>=n))continue;
   cloud.updateWorldMatrix(true,false);
   view.multiplyMatrices(camera.matrixWorldInverse,cloud.matrixWorld);
   const e=view.elements,data=cloud.instanceMatrix.array;
   const first=only==null?0:only-(fine?n:0);
   const end=only==null?cloud.count:Math.min(cloud.count,first+1);
   for(let i=first;i<end;i++){
    const j=i*16+12;
    let a=data[j],b=data[j+1],c=data[j+2],blend=1;
    if(fine){
     const px=wrap(a-origin.x),py=wrap(b-origin.y),pz=wrap(c-origin.z);
     const length=px*px+py*py+pz*pz;
     if(length>=.24*.24)continue;
     a=px+origin.x;b=py+origin.y;c=pz+origin.z;
     const r=(a*a+b*b)/(3.85*3.85);
     const h=1.15*(.39+2.87*r-1.66*r*r)*Math.sqrt(Math.max(0,1-r));
     blend=u.detail.value*(1-smooth(Math.sqrt(length),.15,.24));
     if(Math.abs(c)>h-.014||blend<.035)continue
    }
    if(only==null){
     const distance=-(e[2]*a+e[6]*b+e[10]*c+e[14]);
     if(distance<.001)continue;
     // Maximum motion is 6 nm per coordinate, independent of rotation.
     const bound=.0142+.0104*Math.max(Math.abs(dx),Math.abs(dy))+(distance+.0104)*margin/focal;
     if(Math.abs(e[0]*a+e[4]*b+e[8]*c+e[12]-distance*dx)>bound||
       Math.abs(e[1]*a+e[5]*b+e[9]*c+e[13]-distance*dy)>bound)continue
    }
    const site=v.set(a+.006*Math.sin(b*79+a*45+t*1.37),b+.006*Math.sin(c*79+b*45+t*2.1),
       c+.006*Math.sin(a*79+c*45+t*1.51)).applyMatrix4(view);
    const depth=-site.z;
    if(depth<camera.near||depth>camera.far)continue;
    const unit=focal*.001/depth;
    const cx=left+site.x*focal/depth,cy=top-site.y*focal/depth;
    const scale=unit*blend;
    if(only==null&&Math.hypot(cx-x,cy-y)>halfSpan*scale+margin)continue;
    cloud.getMatrixAt(i,instance);pose.multiplyMatrices(view,instance);
    const r=pose.elements;
    let front=-Infinity,gap=Infinity;
    for(const [a,b,c] of subunits){
     const sx=r[0]*a+r[4]*b+r[8]*c,sy=r[1]*a+r[5]*b+r[9]*c,sz=r[2]*a+r[6]*b+r[10]*c;
     const d=Math.hypot((x-cx)/scale-sx,(cy-y)/scale-sy);
     gap=Math.min(gap,(d-globinRadius)*scale);
     if(d<globinRadius)front=Math.max(front,sz+Math.sqrt(globinRadius**2-d*d))
    }
    const shape=smooth(u.pixels.value*blend/depth,3,11);
    if(shape>0){
     front=globinFront((x-cx)/scale,(cy-y)/scale,r,shape);
     gap=front===-Infinity?Infinity:Math.min(gap,-.001)
    }
    if(only==null&&gap>margin)continue;
    const distance=depth-(front===-Infinity?0:.001*front);
    if(distance<Math.max(.012,u.cut.value))continue;
    // While tracking a known index the molecule can move clear of the
    // previous pointer between frames. Return its new projected centre.
    // A fresh hit still has to intersect the visible surface above.
    const rank=only!=null||gap<=0?distance:camera.far+gap;
    if(rank>=score)continue;
    score=rank;
    chosen={part:'hemoglobin',globin:true,index:i+(fine?n:0),x:cx,y:cy,site:site.clone(),
     distance,gap,radius:scale*3.2,field:rect.height/unit,elapsed:t,rotation:new T.Quaternion().setFromRotationMatrix(pose).normalize()}
   }
  }
  return chosen
 }
 function hide(){
  if(focusModel)focusModel.body.visible=false;
  u.selected.value=-1;u.reveal.value=0
 }
 function show(hit,camera,amount){
  if(!(amount>0))return;
  const unit=.0032;
  if(!focusModel){
   const body=new T.Group();
   const controls={elapsed:u.time,grain:{value:inside.userData.grain},plane:{value:0},section:{value:0},
    slice:{value:false},unitScale:{value:unit},shell:{value:1},lining:{value:1}};
   const {axes}=buildHemoglobin(body,controls);
   const animate=processFor('hemoglobin',body,controls,axes,oxygenExchange);
   inside.add(body);
   body.scale.setScalar(unit);
   focusModel={body,controls,animate}
  }
  const {body,controls,animate}=focusModel;
  body.visible=true;
  inside.updateWorldMatrix(true,false);
  body.position.copy(hit.site).applyMatrix4(camera.matrixWorld);
  inside.worldToLocal(body.position);
  body.quaternion.copy(inside.quaternion).invert().multiply(camera.quaternion).multiply(hit.rotation);
  u.selected.value=hit.index;u.reveal.value=amount;
  controls.plane.value=-hit.site.z;
  for(const o of body.children){
   const p=o.material.uniforms;
   p.span.value=unit;p.opacity.value=amount
  }
  animate(hit.elapsed)
 }
 return {pick,hide,show}
}
