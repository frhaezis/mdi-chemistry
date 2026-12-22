import {bend} from '../../shared/cells/mito-motion.js';
import {surfaceBlocks} from '../../shared/cells/visible-surfaces.js';
import {ribosomeHits} from '../../shared/cells/ribosome-cloud.js';
import {lensRect} from './scope-window.js';
export {measureEnvelope} from '../../shared/cells/nuclear-view.js';
import * as T from '../../engine/three.module.min.js';

// Labels need one point per structure. A zoom needs the part under the
// cursor even if its centre has left the screen. Test in local space so
// rotated, strongly flattened and elongated specimens retain their outline.
// Do not raycast a million triangles or read back a GPU frame per wheel tick.
export function structureProbe(){
 const probe=new T.Raycaster(),ndc=new T.Vector2(),ray=new T.Ray();
 const inverse=new T.Matrix4(),instance=new T.Matrix4(),model=new T.Matrix4();
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 const point=new T.Vector3(),hit=new T.Vector3(),sphere=new T.Sphere();
 const isVisible=obj=>{
  for(let o=obj;o;o=o.parent)if(!o.visible)return false;
  return true
 };
 const radii={mito:.385,golgi:.64,nucleus:1.04,centrosome:.52,chloroplast:1.31,vesicle:.066,
  lipid:.97,ribosome:.013,smallribosome:.012,actin:.13,vacuole:.38};
 let camera,clip,targets,globins;
 function use(world,cam,cut){
  camera=cam;clip=cut;
  targets=world.tagged;
  globins=world.inside?.userData.globins
 }
 function pick(x,y){
  if(!camera)return;
  if(globins)return globins.pick(camera,lensRect,x,y);
  ndc.set(2*x/lensRect.width-1,1-2*y/lensRect.height);
  probe.setFromCamera(ndc,camera);
  const px=lensRect.height*camera.projectionMatrix.elements[5]/2;
  let best=Infinity,chosen;
  function record(part,matrix,whole,reticulum=false,surface,u){
   hit.applyMatrix4(matrix).applyMatrix4(camera.matrixWorldInverse);
   const distance=-hit.z;
   if(!(distance>=camera.near&&distance<=camera.far&&distance<best)||clip&&distance<clip)return;
   const projected=px*whole*matrix.getMaxScaleOnAxis()/distance;
   if(!(projected>=2.4))return;
   const frame=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,matrix);
   const origin=new T.Vector3(),rotation=new T.Quaternion(),stretch=new T.Vector3();
   frame.decompose(origin,rotation,stretch);
   const unit=Math.cbrt(Math.abs(frame.determinant()));
   const section=clip>0?clip+origin.z:null;
   const reach=px*whole*unit/Math.max(camera.near,-origin.z);
   origin.applyMatrix4(camera.projectionMatrix);
   const outline=surface||reticulum&&part==='nucleus'?new T.Matrix4().multiplyMatrices(camera.projectionMatrix,frame):null;
   chosen={x,y,distance,part,radius:projected,reach,reticulum,unit,outline,surface,stretch,section,
    elapsed:u?.elapsed?.value,variant:u?.variant?.value,
    rotation:rotation.normalize(),cx:(origin.x+1)*lensRect.width/2,cy:(1-origin.y)*lensRect.height/2};
   best=distance
  }
  function check(part,matrix,r,whole=r,cx=0,cy=0,cz=0){
   sphere.center.set(cx,cy,cz);sphere.radius=r;
   if(ray.intersectSphere(sphere,hit))record(part,matrix,whole)
  }
  function intersect(part,matrix,g,r,u){
   if(!g.boundingSphere)g.computeBoundingSphere();
   const moving=part==='mito'&&u?.variant;
   sphere.copy(g.boundingSphere);sphere.radius+=moving?.25:u?.envelope?.021:0;
   if(!ray.intersectsSphere(sphere))return;
   const idx=g.index.array,pos=g.attributes.position;
   const vertex=(p,i)=>{
    p.fromBufferAttribute(pos,idx[i]);
    if(moving)return bend(p,u);
    if(u?.envelope){
     const t=.47*u.elapsed?.value||0;
     const f=.011*T.MathUtils.smoothstep(p.length(),2,3.2);
     const {x,y,z}=p;
     p.x+=f*Math.sin(y*4.2+t);p.y+=f*Math.sin(z*4.2-t*.86);p.z+=f*Math.sin(x*4.2+t*.55)
    }
   };
   for(const {bounds,faces} of surfaceBlocks(g)){
    if(!ray.intersectsBox(bounds))continue;
    for(const i of faces){
     vertex(a,i);vertex(b,i+1);vertex(c,i+2);
     if(!ray.intersectTriangle(a,b,c,false,hit))continue;
     if(u?.envelope){
      const nuclear=part==='nucleus'||hit.lengthSq()<4;
      if((nuclear?u.envelope:u.shell).value>.05)record(nuclear?'nucleus':'er',matrix,nuclear?1.943:1.55,true,nuclear&&part!=='nucleus'?undefined:pos,u)
     }else record(part,matrix,r,false,pos,u)
    }
   }
  }
  function membranes(o,part){
   const seen=new Set();
   o.traverseVisible(obj=>{
    const g=obj.geometry;
    if(!g||seen.has(g)||!['stack','mitoOuter','mitoInner'].includes(g.name))return;
    seen.add(g);
    const u=obj.material.uniforms;
    if((g.name==='mitoInner'?u.lining:u.shell)?.value<.01)return;
    local(obj.matrixWorld);
    intersect(part,obj.matrixWorld,g,part==='mito'?1.24:1,u)
   })
  }
  function local(matrix){
   ray.copy(probe.ray).applyMatrix4(inverse.copy(matrix).invert())
  }
  function sample(o,part){
   const matrix=o.matrixWorld,pos=o.geometry.attributes.position;
   const stride=Math.max(1,Math.floor(pos.count/1200));
   const range=part==='thylakoid'?.035:.024;
   for(let j=0;j<pos.count;j+=stride){
    point.fromBufferAttribute(pos,j);
    if(ray.distanceSqToPoint(point)>range*range)continue;
    check(part,matrix,range,part==='thylakoid'?.24:.21,point.x,point.y,point.z)
   }
  }
  for(const o of targets){
   const part=o.userData.part;
   if(!isVisible(o)||o.material?.opacity<.04||part==='membrane')continue;
   if(o.userData.anchors){
    local(o.matrixWorld);
    for(const p of o.userData.anchors){
     if(ray.distanceSqToPoint(p)<.026**2)check(part,o.matrixWorld,.026,.13,p.x,p.y,p.z)
    }
    continue
   }
   const r=o.userData.reach??radii[part]??.22;
   if(o.isInstancedMesh){
    if(part==='ribosome'&&o.material.uniforms?.umToScene){
     const [hit]=ribosomeHits(o,camera,lensRect,x,y);
     if(hit&&hit.distance<best){best=hit.distance;chosen=hit}
     continue
    }
    const small=part==='ribosome'||part==='smallribosome';
    const stride=Math.max(1,Math.floor(o.count/(small?1250:320)));
    for(let i=0;i<o.count;i+=stride){
     o.getMatrixAt(i,instance);model.multiplyMatrices(o.matrixWorld,instance);
     const scale=model.getMaxScaleOnAxis();
     if(!scale)continue;
     // 80S clouds have a rotation matrix, 70S use a unit sphere
     // transformed by the size of that individual subunit.
     const reach=small?r/scale:part==='chloroplast'?2:1;
     point.setFromMatrixPosition(model);
     if(probe.ray.distanceSqToPoint(point)>(reach*scale)**2)continue;
     local(model);
     if(o.userData.envelope)intersect(part,model,o.userData.envelope,1.61);
     else check(part,model,reach)
    }
    continue
   }
   const m=o.matrixWorld;
   // Budding vesicles shrink to zero at fusion. Their singular matrix
   // cannot be inverted and must never mask a real intersection.
   if(!m.determinant())continue;
   local(m);
   if(o.userData.reticulum){
    intersect(part,m,o.geometry,1.943,o.material.uniforms)
   }else if(part==='thylakoid'||part==='nucleoid')sample(o,part);
   else if(part==='mito'||part==='golgi')membranes(o,part);
   else if(part==='vacuole'||part==='lipid'&&o.geometry?.type==='SphereGeometry'){
    const mesh=o.isMesh?o:o.children[0];
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
    local(mesh.matrixWorld);
    intersect(part,mesh.matrixWorld,mesh.geometry,mesh.geometry.boundingSphere.radius)
   }else if(part!=='nucleus'||!o.userData.hasShell)check(part,m,r)
  }
  return chosen
 }
 return {use,pick,clear(){camera=null;targets=null;globins=null}}
}
