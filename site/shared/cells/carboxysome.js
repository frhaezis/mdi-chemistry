import * as T from '../../engine/three.module.min.js';
import {V,tau,ring} from './specimen-art.js';

// Scale, packing and overall shape from Iancu et al., J Mol Biol 2007,
// Synechococcus WH8102. The individual proteins and the trajectories
// below are diagrammatic. Distances are in units of 61 nm.
function coat(a){
 const shell=new T.IcosahedronGeometry(1,0),positions=shell.attributes.position;
 const vertices=[],indices=[],centers=[];
 // Build the dual of the triangular lattice on each facet. Six wedges
 // form a hexamer; at each of the 12 vertices only five meet. The inner
 // rim of each wedge is open, including along the edges of the shell.
 const n=12;
 function tile(p,q,r,normal){
  const u=p.clone().lerp(q,.5),v=p.clone().lerp(r,.5);
  const mid=p.clone().add(q).add(r).multiplyScalar(1/3);
  const first=vertices.length/3;
  for(const [scale,height] of [[.155,-.032],[.155,0],[.35,.009],[.88,.006],[1,-.005],[1,-.032]]){
   for(const tip of [u,mid,v]){
    const f=p.clone().lerp(tip,scale).addScaledVector(normal,height);
    vertices.push(f.x,f.y,f.z)
   }
  }
  for(let i=0;i<6;i++)for(let j=0;j<2;j++){
   const k=first+3*i+j,l=first+3*((i+1)%6)+j;
   indices.push(k,l,k+1,l,l+1,k+1)
  }
 }
 for(let index=0;index<positions.count;index+=3){
  const [p,q,r]=[0,1,2].map(j=>V().fromBufferAttribute(positions,index+j));
  const center=p.clone().add(q).add(r).multiplyScalar(1/3);
  centers.push(center);
  const normal=center.clone().normalize();
  const u=q.sub(p).divideScalar(n),v=r.sub(p).divideScalar(n);
  const point=(i,j)=>p.clone().addScaledVector(u,i).addScaledVector(v,j);
  function face(i,j,d){
   const f=point(i,j),g=point(i+d,j),h=point(i,j+d);
   tile(f,g,h,normal);tile(g,h,f,normal);tile(h,f,g,normal)
  }
  for(let i=0;i<n;i++)for(let j=0;i+j<n;j++){
   face(i,j,1);
   if(i+j<n-1)face(i+1,j+1,-1)
  }
 }
 shell.dispose();
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 a.mesh(geo,0xe7ad61,1,4);
 return centers
}

function rubisco(a,p){
 const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),p.clone().normalize());
 const phi=a.range(0,tau);
 // L8S8. Two rings of large subunits with the small subunits on the caps.
 for(const s of [-1,1])for(let i=0;i<4;i++){
  const t=phi+i*tau/4+s*.39;
  a.bead(ring(t,.041,.023*s).applyQuaternion(q).add(p),V(.036,.035,.038),i%2?0xb45848:0xd27d56,2,q);
  a.bead(ring(t+.46,.031,.061*s).applyQuaternion(q).add(p),.022,s>0?0xffbe72:0xf6a86e,2)
 }
}

export function carboxysome(a){
 const centers=coat(a),targets=[];
 for(const [n,r] of [[8,.149],[30,.321],[74,.493],[138,.665]]){
  const start=a.range(0,tau);
  for(let j=0;j<n;j++){
   const x=(j+.5)/n,z=1-2*x;
   const p=ring(start+j*2.39996323,r*Math.sqrt(1-z*z),z*r).add(a.ball(.005));
   rubisco(a,p);
   if(n===138)targets.push(p)
  }
 }
 const tracks=centers.map((p,i)=>{
  const enzyme=p.clone().multiplyScalar(.92);
  for(let j=0;j<7;j++)a.bead(a.ball(.031).add(enzyme),.023,j%2?0x4ab79d:0x9be1bb,2);
  const nearest=targets.reduce((u,v)=>v.distanceToSquared(enzyme)<u.distanceToSquared(enzyme)?v:u);
  const next=centers.reduce((u,v)=>v!==p&&p.dot(v)>p.dot(u)?v:u,centers[(i+7)%20]);
  return [p.clone().multiplyScalar(1.47),p,enzyme,nearest.clone().lerp(enzyme,.57),next,next.clone().multiplyScalar(1.47)]
 });
 // Track just the carbon marker in HCO₃⁻ → CO₂ → a 3-phosphoglycerate.
 // It reaches the actual shell centres, enzyme and shell exit in turn.
 return (time,dot)=>{
  for(let i=0;i<tracks.length;i++){
   const track=tracks[i],phase=(time/6.4+i*.381966)%1;
   const k=phase<.26?0:phase<.39?1:phase<.58?2:phase<.81?3:4;
   const t=[0,.26,.39,.58,.81,1];
   const p=track[k].clone().lerp(track[k+1],T.MathUtils.smoothstep(phase,t[k],t[k+1]));
   const radius=.024*Math.min(1,phase*18,(1-phase)*18);
   dot(p,radius,k<2?0xacdeff:k===2?0xfef5b5:0xb1ffd5)
  }
  return 'Углерод проходит через оболочку. Из гидрокарбоната возникает CO₂, затем Рубиско фиксирует его.'
 }
}
