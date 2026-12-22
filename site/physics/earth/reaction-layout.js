import {Quaternion,Vector3,MathUtils} from '../../engine/three.module.min.js';
import {transfers} from './reactions.js';

// Each pair consists of the same atom in two different conformers.
// Find the rigid rotation from the first positions to the second ones
// using Horn's symmetric matrix. Never reflect a stereocentre.
export function bestOrientation(pairs){
 const result=new Quaternion();
 if(pairs.length<2)return result;
 const a=new Vector3(),b=new Vector3();
 for(const [p,q] of pairs){a.add(p);b.add(q)}
 a.divideScalar(pairs.length);b.divideScalar(pairs.length);
 if(pairs.length===2){
  return result.setFromUnitVectors(pairs[0][0].clone().sub(a).normalize(),pairs[0][1].clone().sub(b).normalize())
 }
 const m=new Float64Array(9);
 for(const [p,q] of pairs){
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)
   m[i*3+j]+=(p.getComponent(i)-a.getComponent(i))*(q.getComponent(j)-b.getComponent(j))
 }
 const [xx,xy,xz,yx,yy,yz,zx,zy,zz]=m;
 const k=[
  [xx+yy+zz,yz-zy,zx-xz,xy-yx],
  [yz-zy,xx-yy-zz,xy+yx,xz+zx],
  [zx-xz,xy+yx,yy-zz-xx,yz+zy],
  [xy-yx,xz+zx,yz+zy,zz-xx-yy]
 ];
 // Jacobi rotations avoid the half-turn singularity of power iteration
 // with a fixed starting vector. This runs once per displayed reaction.
 const v=[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
 for(let sweep=0;sweep<10;sweep++){
  let changed=false;
  for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
   if(Math.abs(k[i][j])<1e-10)continue;
   changed=true;
   const phi=.5*Math.atan2(2*k[i][j],k[i][i]-k[j][j]);
   const s=Math.sin(phi),c=Math.cos(phi);
   for(const row of [...v,...k]){
    const x=row[i],y=row[j];row[i]=x*c+y*s;row[j]=y*c-x*s
   }
   for(let h=0;h<4;h++){
    const x=k[i][h],y=k[j][h];k[i][h]=x*c+y*s;k[j][h]=y*c-x*s
   }
  }
  if(!changed)break
 }
 let top=0;
 for(let i=1;i<4;i++)if(k[i][i]>k[top][top])top=i;
 return result.set(v[1][top],v[2][top],v[3][top],v[0][top]).normalize()
}

export function alignProducts(initial,final,reverse){
 for(const group of final.groups){
  if(!group.m.graph||group.m.example)continue;
  const {first,last,center}=group,bySource=new Map();
  for(let i=first;i<last;i++){
   const p=final.nodes[i],q=initial.nodes[reverse[i]];
   if(p.symbol==='H')continue;
   // The molecule instance matters when several copies are present.
   const id=reverse[i]-q.i;
   if(!bySource.has(id))bySource.set(id,[]);
   bySource.get(id).push([p.p,q.p])
  }
  const largest=[...bySource.values()].sort((a,b)=>b.length-a.length)[0];
  if(!largest||largest.length<2)continue;
  const rot=bestOrientation(largest);
  for(let i=first;i<last;i++)final.nodes[i].p.sub(center).applyQuaternion(rot).add(center);
  for(const l of final.lines)if(l.u>=first&&l.u<last)l.normal.applyQuaternion(rot)
 }
}

// Convert a displayed instance back to the coordinate frame of its
// registered molecule. The shorter chain end uses only a subset of the
// same dimer. Its extra terminal hydrogen is absent from that dimer.
export function instanceFrame({vertices,radius},group,nodes){
 const {first,ratio,m}=group;
 const points=Array.from(m.indices??vertices.keys(),(id,i)=>[vertices[id],nodes[first+i].p]);
 const rotation=bestOrientation(points);
 const origin=points[0][1].clone().addScaledVector(points[0][0].clone().applyQuaternion(rotation),-ratio);
 return {origin,rotation,ratio,radius}
}

// In a transport equation "same molecule" does not mean "same place".
// Keep extracellular liquid above the bilayer in the initial camera.
export function transportSlot(step,key,copy,product){
 const sides=transfers[step.key]?.[key];
 if(!sides){
  if(step.key!=='pump')return;
  const x={atp:-2.2,water:1.55,adp:-2.3,phosphate:.48,proton:2.5}[key];
  return [x,-3.35,.96]
 }
 const out=['снаружи','в плазме'].includes(sides[Number(product)]);
 if(step.key==='pump')return [key==='sodium'?-3.2+copy*1.35:1.24+copy*1.58,out?1.55:-1.55,.61];
 if(step.key==='exchange')return [key==='chloride'?2:-2,out?2.16:-2.16,key==='chloride'?.48:1.04];
 // The lone charge marker must pass through the pore. Fitting a single
 // atom to the whole molecule slot would make it wider than the protein.
 const radius=key==='water'?.68:key==='proton'?.26:.44;
 return [0,out?2.18:-2.18,radius]
}

// AE1 and Na⁺/K⁺-ATPase exhibit alternating access. In this schematic
// the early leg exports, the late leg imports through the same carrier.
// The ends are exactly the reagent slots. Changing the phase translates
// a whole bicarbonate ion rigidly, including its traced atoms.
const leg=(out,t)=>out?MathUtils.smoothstep(t,.15,.46):MathUtils.smoothstep(t,.5,.81);
export function carrierPose(step,key,copy,t){
 const [x,y]=transportSlot(step,key,copy,false);
 const phase=leg(y<0,t);
 const seat=key==='sodium'?(copy-1)*.62:key==='potassium'?(copy-.5)*.8:0;
 // Approach the pocket before crossing the plane of the membrane.
 const seated=MathUtils.smoothstep(Math.min(phase,1-phase),0,.29);
 return [MathUtils.lerp(x,seat,seated),y*(1-2*phase)]
}
export function carrierFacing(t){
 // -1 opens into cytosol, 0 is occluded, +1 opens to the outside.
 return 2*(leg(true,t)-leg(false,t))-1
}

// Both sides of an elongation step use the frame of the same capped
// dimer. Orient its chain horizontally and keep the reacting O–C (O–P
// in DNA) in the image plane. The old fragment remains fixed in space.
export function chainFrame(join,m){
 const {product}=join,atoms=product.graph[0];
 const xyz=a=>new Vector3(...a.slice(2,5));
 const average=(positions,acceptor)=>{
  let n=0,v=new Vector3();
  positions.forEach((p,i)=>{
   if(product.keep.has(i)===acceptor&&atoms[i][0]!=='H'){v.add(p);n++}
  });
  return v.divideScalar(n)
 };
 const points=atoms.map(xyz),origin=average(points,true),tip=average(points,false);
 const x=origin.clone().sub(tip).normalize();
 const bond=points[product.acceptor].clone().sub(points[product.donor]);
 const z=x.clone().cross(bond).normalize(),y=z.clone().cross(x);
 const mid=origin.clone().lerp(tip,.5);
 const scale=2.26/(Math.max(...points.map(p=>p.distanceTo(mid)))+.24);
 const project=point=>{
  point.sub(mid);
  return new Vector3(x.dot(point),y.dot(point),z.dot(point)).multiplyScalar(scale).add(new Vector3(1.86,.05,0))
 };
 const positions=m.graph[0].map(a=>project(xyz(a)));
 return {positions,scale,center:product===m?project(mid.clone()):project(origin)}
}
