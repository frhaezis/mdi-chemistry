import {lensRect} from './scope-window.js';
import {fieldCopies,stalk} from './field-appearance.js';
import {fieldLayout,fixedPreparation} from './field-layout.js';
import * as T from '../../engine/three.module.min.js';
import {sequence} from '../../shared/cells/optics.js';
import {bloodPosition,capillary} from './capillary.js';

// Adjacent cells share the selected cell's measured surface. Far neighbours
// only need a few of the internal landmarks. They are drawn into the same
// depth texture as the detailed centre, never as flat background sprites.
export function cellField(world,h){
 const shells=new T.Group(),contents=new T.Group(),neighbours=[];
 world.scene.add(shells);world.inside.add(contents);
 const random=sequence(489);
 const box=new T.Box3().setFromBufferAttribute(world.skin.geometry.attributes.position);
 const [x,y,z]=box.getSize(new T.Vector3()).multiplyScalar(.5).toArray();
 const tissue=world.scene.children.filter(c=>c.name==='tissue');
 const blood=h.id==='erythrocyte'?capillary(world):null;
 const slots=Array.from({length:5},(_,i)=>({phase:i?random()*6.28:0,position:new T.Vector3(),q:new T.Quaternion(),scale:1}));
 const base=h.id==='australia'?stalk(world.skin):null;
 if(base)world.cell.add(base);
 let selected=0,from=-1.85;
 const ray=new T.Raycaster(),ndc=new T.Vector2(),shift=new T.Vector3(),origin=new T.Vector3();
 const inherited=new T.Vector3();
 const pullAt=d=>1+3.1*T.MathUtils.smoothstep(d,-1.25,-.06);
 function reset(){
  selected=0;from=-1.85;inherited.setScalar(0)
 }
 let synchronize;
 function populate(){
  if(neighbours.length)return;
  for(let i=0;i<4;i++){
   const shell=new T.Mesh(world.skin.geometry,world.skin.material);
   const own=new T.Group();
   shell.userData.neighbour=true;shells.add(shell);contents.add(own);
   if(base)shell.add(base.clone());
   neighbours.push({shell,own})
  }
  synchronize=fieldCopies(world,h,neighbours)
 }
 function pick(camera,px,py,depth){
  if(!shells.visible)return false;
  ndc.set(px*2/lensRect.width-1,1-py*2/lensRect.height);ray.setFromCamera(ndc,camera);
  const targets=neighbours.filter(({shell})=>shell.visible).map(({shell})=>shell);
  const hit=ray.intersectObjects([world.skin,...targets],false)[0];
  if(!hit)return false;
  if(hit.object!==world.skin){
   selected=hit.object.userData.slot;from=depth;
   // The field may already be partly magnified when another object is
   // selected. Preserve the on-screen position at that precise instant.
   inherited.copy(hit.object.position).addScaledVector(slots[selected].position,-pullAt(depth))
  }
  return true
 }
 const rotation=new T.Quaternion(),offset=new T.Quaternion();
 const fixed=fixedPreparation(h.id),axis=new T.Vector3(0,0,1),turn=new T.Quaternion();
 const r=Math.max(x,y);
 const branching=['neuron','astrocyte','melanocyte','osteocyte'].includes(h.id);
 const column=['ciliated','enterocyte','rod'].includes(h.id);
 const radial=[[-2.17,-.69,-.55],[2.16,.65,.31],[.67,-2.06,-.55],[-.70,2.05,-.33]];
 function offsetAt(i,aspect){
  let [u,v,w]=radial[i];
  const portrait=aspect<.82;
  const row=fieldLayout(h.id,portrait)?.[i];
  if(row)return [x*row[0],y*row[1],z*row[2]];
  if(portrait)[u,v]=[v,u];
  if(branching){
   // Processes can interdigitate. The somas should not form a tight ball.
   u*=portrait?2.36:2.9;v*=portrait?3.46:2.23;w*=1.6
  }
  if(column){
   if(portrait)[u,v]=[[-2.65,.18],[2.65,-.18],[-.81,2.4],[.88,-2.36]][i];
   else [u,v]=[[2.6,.03],[-2.6,-.06],[5.16,.11],[-5.16,.1]][i];
   return [u*x,v*y,z*w]
  }
  if(x>y*2.35||y>x*2.35){
   const row=(i%2?-1:1)*(i<2?1:2);
   if(x>y)[u,v]=[.29*Math.sin(i+3),row*2.4];
   else [u,v]=[row*2.4,.19*Math.sin(i+3)]
  }
  return [u*Math.max(x,y*.35),v*Math.max(y,x*.42),r*w]
 }
 function bounds(aspect,number){
  let dx=x,dy=y,dz=z;
  for(let i=blood?-1:0;i<number-1;i++){
   const [u,v,w]=blood?bloodPosition(i+1,number,aspect):offsetAt(i,aspect);
   const row=fieldLayout(h.id,aspect<.82)?.[i];
   const angle=row?.[3]+.193,scale=row?.[4];
   const rx=row?scale*(y+(x-y)*Math.abs(Math.cos(angle))):x;
   const ry=row?scale*(y+(x-y)*Math.abs(Math.sin(angle))):y;
   dx=Math.max(dx,Math.abs(u)+rx);
   dy=Math.max(dy,Math.abs(v)+ry+(h.id==='ciliated'?5:0));
   dz=Math.max(dz,w+z)
  }
  return fixed&&aspect<.82?[dy,dx,dz]:[dx,dy,dz]
 }
 function update(depth,number,aspect,t){
  blood?.(depth,aspect,t);
  // The older baked tissue is only a close-up frame. Withdraw it as
  // soon as the field opens so that the population remains countable.
  const background=T.MathUtils.smoothstep(depth,-.42,0);
  for(const mesh of tissue){
   mesh.visible=background>0;
   mesh.position.z=-22*(1-background)
  }
  const visible=depth<-.04;
  if(base){
   base.visible=visible;
   base.material.uniforms.visibility.value=1-T.MathUtils.smoothstep(depth,-1.34,-.14)
  }
  world.inside.userData.inField=shells.visible=contents.visible=visible;
  world.cell.position.setScalar(0);world.inside.position.setScalar(0);
  world.cell.scale.setScalar(1);world.inside.scale.setScalar(1);
  if(!visible)return;
  populate();
  if(selected>=number)reset();
  const smooth=T.MathUtils.smoothstep;
  const pull=pullAt(depth);
  const layout=fieldLayout(h.id,aspect<.82);
  if(fixed&&aspect<.82){
   turn.setFromAxisAngle(axis,-Math.PI/2*(1-smooth(depth,-1.4,-.08)));
   world.cell.quaternion.premultiply(turn)
  }
  for(let i=0;i<number;i++){
   const slot=slots[i],{phase,position,q}=slot;
   if(blood)position.fromArray(bloodPosition(i,number,aspect));
   if(!i){
    if(!blood)position.setScalar(0);
    q.copy(world.cell.quaternion);continue
   }
   if(!blood)position.fromArray(offsetAt(i-1,aspect));
   if(fixed&&aspect<.82)position.applyQuaternion(turn);
   const drift=layout&&!h.pro?0:r;
   position.y+=drift*.035*Math.sin(t*.51+phase);
   position.z+=drift*.048*Math.sin(t*.34+phase);
   if(blood){
    q.setFromEuler(new T.Euler(.67+.24*Math.sin(t*.48+phase),.32*Math.cos(phase),.41+phase*.14))
   }else{
    if(layout){
     const [,,,roll,scale,pitch,yaw]=layout[i-1];
     slot.scale=scale;
     offset.setFromEuler(new T.Euler(pitch,yaw,roll+(h.pro?.048*Math.sin(t*.47+phase):0),'ZYX'))
    }else{
     offset.setFromEuler(new T.Euler(.16*Math.sin(phase),.24*Math.cos(phase),(column?.025:.32)*Math.sin(phase+t*.075)))
    }
    q.copy(world.cell.quaternion).multiply(offset)
   }
  }
  const picked=slots[selected],amount=smooth(depth,from,-.09);
  origin.copy(picked.position).multiplyScalar(pullAt(Math.min(from,depth)));
  if(from> -1.85)origin.addScaledVector(inherited,smooth(depth,-1.85,from));
  origin.multiplyScalar(1-amount);
  world.cell.position.copy(origin);world.inside.position.copy(origin);
  world.cell.quaternion.slerp(picked.q,1-amount);
  const scale=T.MathUtils.lerp(picked.scale,1,amount);
  world.cell.scale.setScalar(scale);world.inside.scale.setScalar(scale);
  rotation.copy(world.cell.quaternion).invert();
  contents.quaternion.copy(rotation);contents.scale.setScalar(1/scale);
  shift.copy(picked.position).multiplyScalar(-pull);
  neighbours.forEach(({shell,own},i)=>{
   const j=i+(i>=selected?1:0);
   shell.visible=own.visible=j<number;
   if(!shell.visible)return;
   shell.userData.slot=j;
   own.position.copy(slots[j].position).multiplyScalar(pull).add(shift);
   shell.position.copy(own.position).add(origin);
   shell.scale.setScalar(slots[j].scale);own.scale.setScalar(slots[j].scale);
   shell.quaternion.copy(slots[j].q);own.quaternion.copy(slots[j].q)
  })
 }
 return {update,sync(){if(contents.visible)synchronize?.()},fixed,neighbours,bounds,pick,reset,canPick:depth=>!selected||depth<=from+.01,get selected(){return selected}}
}
