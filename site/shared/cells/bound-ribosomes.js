import {Group,MathUtils} from '../../engine/three.module.min.js';
import {ribosomeHits,exposedSites} from './ribosome-cloud.js';
import {ribosome} from './ribosome-model.js';
import {atelier} from './specimen-art.js';
import {processFor} from './processes.js';
import {specimens} from './specimens.js';

// Nearby attachments resolve into the working 80S
// model. The same seed, time, normal and area are used on both sides of
// the zoom. Neighbours use shorter triangle strips on the same curves.
export function boundRibosomes(scene,cloud,shell,source){
 const pool=[],u=cloud.material.uniforms;
 function make(i){
  const body=new Group(),compact=i!==0;
  const uniforms={...source,plane:{value:0},section:{value:0},boundTranslation:{value:true},
   shell:{value:.64},lining:{value:1},unitScale:{value:1}};
  const art=atelier(body,uniforms,851,1,compact);
  ribosome(art);art.finish();
  const animate=processFor('ribosome',body,uniforms);
  for(const mesh of body.children)mesh.renderOrder+=5;
  scene.add(body);
  return {body,uniforms,animate}
 }
 return (camera,rect,field,focused)=>{
  const {detailIds:ids,detailMix:mix}=u;
  ids.value.fill(-1);mix.value.fill(0);
  for(const {body} of pool)body.visible=false;
  if(field>rect.height*4||!cloud.visible||!cloud.count)return;
  // The scene has no camera rotation. The world transform of the ER,
  // including its anisotropic stretch, may have changed on this frame.
  camera.updateMatrixWorld();cloud.updateWorldMatrix(true,false);
  const w=rect.width,h=rect.height;
  const x=focused?.x??w*.5,y=focused?.y??h*.46;
  const candidates=ribosomeHits(cloud,camera,rect,x,y,Math.hypot(w,h),48).filter(p=>
   p.radius>5&&p.x>-p.radius&&p.x<w+p.radius&&p.y>-p.radius&&p.y<h+p.radius);
  const near=exposedSites(cloud,shell,camera,candidates,ids.value.length);
  if(focused){
   const [target]=ribosomeHits(cloud,camera,rect,x,y,Math.hypot(w,h),1,focused.index);
   if(target){
    const j=near.findIndex(p=>p.index===target.index);
    if(j>=0)near.splice(j,1);
    near.unshift(target)
   }
  }
  let caption;
  for(const [i,p] of near.slice(0,ids.value.length).entries()){
   const f=MathUtils.smoothstep(p.radius,5.4,12.7);
   if(!f)continue;
   ids.value[i]=p.index;mix.value[i]=f;
   const {body,uniforms,animate}=pool[i]??=make(i);
   const size=specimens.ribosome[4]*u.umToScene.value/1000;
   body.visible=true;
   body.position.copy(p.site).applyMatrix4(camera.matrixWorld);
   body.quaternion.copy(camera.quaternion).multiply(p.rotation);
   body.scale.setScalar(size);
   uniforms.unitScale.value=size;
   uniforms.plane.value=-p.site.z;
   uniforms.section.value=source.plane.value+source.section.value+p.site.z;
   for(const mesh of body.children){
    const control=mesh.material.uniforms;
    control.span.value=size;
    control.opacity.value=f*source.shell.value*source.lining.value
   }
   const text=animate(p.elapsed);
   if(!i&&f>.5)caption=text
  }
  return caption
 }
}
