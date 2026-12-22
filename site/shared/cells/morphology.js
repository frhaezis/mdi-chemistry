import {Vector3,Matrix4} from '../../engine/three.module.min.js';
import {nuclearProfile} from './nuclear-view.js';

// Convert the registered host surface to the working units of the studio.
// Its shape and physical size are separate. A unit sphere used for a
// vacuole in a hypha is never a 20 µm vacuole in a leaf.
export function hostProfile(model,id){
 if(!model)return;
 if(id==='nucleus')return nuclearProfile(model);
 if(id==='chloroplast')return {sourceUnit:2000,stretch:new Vector3(1,1,1)};
 const name={'mito-v2':'mitoOuter',er:'reticulum',golgi:'stack'}[id];
 const droplet=id==='lipid'&&model.host?.id==='adipocyte';
 if(!name&&id!=='vacuole'&&!droplet)return;
 let first;
 model.inside.traverse(o=>{
  if(first||o.userData.fieldKind)return;
  if(name?o.geometry?.name===name:o.userData.part===id)first=o
 });
 if(!first)return;
 const mesh=first.isMesh?first:first.children[0];
 const relative=new Matrix4();
 for(let o=mesh;o!==model.inside;o=o.parent){
  if(o.matrixAutoUpdate)o.updateMatrix();
  relative.premultiply(o.matrix)
 }
 const stretch=new Vector3().setFromMatrixScale(relative);
 if(droplet)return {stretch,sourceUnit:1000/.95};
 if(id!=='vacuole')return {stretch,sourceUnit:1000};
 const shape=mesh.geometry;
 if(!shape.boundingBox)shape.computeBoundingBox();
 const range=shape.boundingBox.getSize(new Vector3());
 const radius=Math.max(...range.toArray())/2;
 return {shape,radius,stretch,sourceUnit:1000*radius}
}

// Axial support of the same surface the pupil is turning. A mitochondrion
// tilted onto its end needs a longer cutting range than one lying flat.
export function surfaceDepth(axis,positions,id){
 let depth=0;
 const stride=Math.max(1,Math.floor(positions.count/3200));
 for(let i=0;i<positions.count;i+=stride){
  depth=Math.max(depth,Math.abs(positions.getX(i)*axis.x+positions.getY(i)*axis.y+positions.getZ(i)*axis.z))
 }
 if(id==='mito-v2')depth+=.029*Math.abs(axis.x)+.22*Math.abs(axis.y)+.102*Math.abs(axis.z);
 if(id==='golgi')depth+=.15*axis.length();
 return depth+.009*axis.length()
}
