import * as T from '../../engine/three.module.min.js';
import {V,hue,radii} from './study-space.js';

export function cluster(graph){
 const [atoms,bonds]=graph;
 const vertices=atoms.map(a=>V(...a.slice(2,5)));
 const box=new T.Box3().setFromPoints(vertices),middle=box.getCenter(V());
 const edges=vertices.map(()=>[]);
 bonds.forEach(([a,b],i)=>{edges[a].push(i);edges[b].push(i)});
 vertices.forEach(p=>p.sub(middle));
 const radius=Math.max(...vertices.map((p,i)=>p.length()+radii[atoms[i][0]]));
 return {vertices,edges,radius}
}

// Maltose and cellobiose share the atom order of the donor ring. Look
// along its mean plane with the C5–C6 substituent above it. Keep C1 at
// the pivot and exactly the same physical ruler when switching isomers.
export function donorFrame(p){
 const ring=[2,3,4,17,19,21],y=V();
 for(const [i,id] of ring.entries())y.add(V().crossVectors(p[id],p[ring[(i+1)%6]]));
 y.normalize();
 if(y.dot(V().subVectors(p[1],p[2]))<0)y.negate();
 const x=V().subVectors(p[4],p[21]);
 x.addScaledVector(y,-x.dot(y)).normalize();
 const z=V().crossVectors(x,y);
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z).transpose());
 q.premultiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),.29));
 return {q,focus:p[4],side:y.dot(V().subVectors(p[5],p[4]))}
}

// Rods of a multiple bond flank its axis. In an unsaturated ring, choose
// the bond plane from an adjacent atom so the lines rotate with the ring.
export function transverse(graph,shape,index){
 const [a,b]=graph[1][index],p=shape.vertices;
 const axis=V().subVectors(p[b],p[a]).normalize();
 let perpendicular=V();
 for(const t of [a,b]){
  const other=shape.edges[t].find(i=>i!==index);
  if(other==null)continue;
  const [u,v]=graph[1][other];
  perpendicular.subVectors(p[u===t?v:u],p[t]);
  perpendicular.addScaledVector(axis,-perpendicular.dot(axis));
  if(perpendicular.lengthSq()>.1)return perpendicular.normalize()
 }
 if(Math.abs(axis.y)<.8)perpendicular.set(0,1,0);else perpendicular.set(1,0,0);
 return perpendicular.addScaledVector(axis,-perpendicular.dot(axis)).normalize()
}
export {bondText} from '../../molecular-registry.js';
export const colorCSS=n=>'#'+n.toString(16).padStart(6,'0');
export const pretty=n=>String(Number(n.toFixed(2))).replace('.',',');
export const diameterPM=(p,q)=>Math.round(p.distanceTo(q)*100);
export function colorDot(symbol){
 const a=document.createElement('span');
 a.className='element-dot';a.style.background=colorCSS(hue[symbol]);return a
}
