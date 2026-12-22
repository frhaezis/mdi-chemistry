import * as T from '../../engine/three.module.min.js';
import {chains,center} from './oxyhemoglobin.js';
import {V,tau,atelier} from './specimen-art.js';
import {normalized,occupancy} from './education.js';
import {hue,radii} from './atom-style.js';

// BIOMT 2 of 1HHO maps (x,y,z) onto (y,x,-z). Render 32 Å per scene
// unit. Only the backbone and heme are shown, not every side chain.
function position(x,y,z,other){
 return V((other?y:x)-center,(other?x:y)-center,other?-z:z).multiplyScalar(1/32000)
}

function ribbon(points,helices){
 const path=new T.CatmullRomCurve3(points);
 const segments=(points.length-1)*6,sides=10;
 const axis=V(),normal=V(),wide=V(),radial=V();
 const geometry=new T.BufferGeometry(),vertices=[],indices=[];
 const frame=[];
 for(let i=0;i<points.length;i++){
  const p=points[i],left=points[Math.max(0,i-1)],right=points[Math.min(i+1,points.length-1)];
  const n=V().addVectors(left,right).multiplyScalar(.5).sub(p);
  axis.subVectors(right,left).normalize();
  n.addScaledVector(axis,-n.dot(axis));
  if(n.lengthSq()<1e-8)n.copy(frame.at(-1)??V(1,0,0));
  if(i&&n.dot(frame.at(-1))<0)n.negate();
  frame.push(n.normalize())
 }
 for(let i=0;i<=segments;i++){
  const u=i/segments,j=Math.min(points.length-2,Math.floor(i/6));
  const p=path.getPoint(u);path.getTangent(u,axis);
  normal.lerpVectors(frame[j],frame[j+1],i/6-j);
  wide.crossVectors(axis,normal).normalize();
  normal.crossVectors(wide,axis).normalize();
  const index=i/6+1;
  let amount=0;
  for(const [a,b] of helices)amount=Math.max(amount,T.MathUtils.smoothstep(Math.min(index-a,b-index),-1,.37));
  for(let k=0;k<sides;k++){
   const angle=tau*k/sides;
   radial.copy(p).addScaledVector(normal,(.0145-.004*amount)*Math.cos(angle)).addScaledVector(wide,(.015+.044*amount)*Math.sin(angle));
   vertices.push(radial.x,radial.y,radial.z);
   const from=i*sides+k,to=i*sides+(k+1)%sides;
   if(i<segments)indices.push(from,to,to+sides,from,to+sides,from+sides)
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 return geometry
}

export function buildHemoglobin(group,u){
 const a=atelier(group,u),targets=[],colors=[0xe28992,0xb45378,0xe68c7c,0xa868ad];
 for(let i=0;i<4;i++){
  const {backbone,helices,heme,ligand}=chains[i%2];
  const coord=p=>position(...p,i>=2);
  a.mesh(ribbon(backbone.map(coord),helices),colors[i],1,2);
  const atoms=heme.map(([symbol,...xyz])=>({symbol,p:coord(xyz)}));
  for(let j=0;j<atoms.length;j++){
   const {symbol,p}=atoms[j];
   const element=symbol==='FE'?'Fe':symbol;
   a.bead(p,radii[element]/32,hue[element],2,null,0,0,symbol==='FE'?6:4);
   for(const node of atoms.slice(0,j)){
    const max=symbol==='FE'||node.symbol==='FE'?2.21:1.75;
    if(p.distanceTo(node.p)*32<max)a.tube([p,node.p],.0052,max>2?0xefaa58:0xbfc6df,2,14)
   }
  }
  const [o1,o2]=ligand.map(coord);
  const iron=atoms.find(a=>a.symbol==='FE').p;
  const outward=o1.clone().sub(iron).normalize();
  const rod=(a1,a2,color,radius)=>{
   const mesh=a.mesh(new T.CylinderGeometry(radius,radius,a1.distanceTo(a2),18),color,2);
   mesh.quaternion.setFromUnitVectors(V(0,1,0),V().subVectors(a2,a1).normalize());
   mesh.position.lerpVectors(a1,a2,.5);
   return mesh
  };
  const link=rod(iron,o1,hue.Fe,.0041),bond=rod(o1,o2,0xf3a4a2,.0052);
  const midpoint=bond.position.clone();
  targets.push({o1,o2,outward,iron,link,bond,midpoint})
 }
 a.finish();
 return {axes:targets}
}

// Keep measured bound positions. Approach/withdrawal and the distribution
// of guests between four illustrated sites are schematic.
export function oxygenExchange(time,dot,sites,u){
 const bound=occupancy(normalized().oxygen);
 for(const [i,{o1,o2,outward}] of sites.entries()){
  const phase=(time/7+i*.25)%1,edge=Math.min(.09,bound*.5,(1-bound)*.5);
  const gap=bound===0?1:T.MathUtils.smoothstep(Math.abs(phase-.5),bound*.5-edge,bound*.5+edge);
  const site=sites[i];
  site.occupied=gap<.025;
  const move=outward.clone().multiplyScalar(gap*(.76+.18*Math.cos(phase*tau)));
  const visible=1-gap**7;
  const zoom=T.MathUtils.smoothstep(u?.enlarge?.value??1,1,4);
  const size=T.MathUtils.lerp(.03,radii.O/32,zoom)*visible;
  site.link.visible=site.occupied;
  site.bond.visible=visible>.06;
  site.bond.position.copy(site.midpoint).add(move);
  site.bond.scale.set(visible,1,visible);
  dot(o1.clone().add(move),size,hue.O);
  dot(o2.clone().add(move),size,hue.O)
 }
 return 'Четыре гема связывают до четырёх молекул O₂ · Насыщение в модели '+Math.round(bound*100)+'%'
}
