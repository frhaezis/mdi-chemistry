import {isMesophyll} from '../../shared/cells/cell-paths.js';
import {fieldGeometry} from '../../shared/cells/cell-detail.js';
import * as T from '../../engine/three.module.min.js';

// A field of apical compartments belongs to a mycelium. Continue the
// shaft at the basal cut while the whole field is visible. The extension
// fades out at the cut as we isolate one particular apex for inspection.
export function stalk(skin){
 const route=new T.CatmullRomCurve3([
  [-7.12,.11,.07],[-8.2,.15,.1],[-12.8,-.52,-.58],[-23,-.83,-4.9],
  [-31.9,1.9,-8.4],[-44,4.7,-13.1],[-61,3.8,-16.2],
  [-80,-.4,-21],[-111,-1.7,-27],[-140,-2,-34]
 ].map(v=>new T.Vector3(...v)));
 const mesh=new T.Mesh(new T.TubeGeometry(route,140,2.30,32),new T.ShaderMaterial({
  uniforms:{field:skin.material.uniforms.field,visibility:{value:1}},
  transparent:true,depthWrite:true,
  vertexShader:`
   varying vec3 p,n;
   void main(){
    p=position;n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform highp sampler3D field;
   uniform float visibility;
   varying vec3 p,n;
   float grain(vec3 v){return texture(field,v/64.).r-.5;}
   void main(){
    vec3 normal=normalize(n);
    float s=.5+.5*dot(normal,normalize(vec3(-.72,.59,.56)));
    float edge=pow(1.-clamp(normal.z,0.,1.),2.);
    float v=.33*grain(p*5.)+.19*grain(p*29.)+.16*grain(p*1.6);
    // Continue the translucent wall and the septa into the mycelium.
    // Reduce contrast with depth. A black tube end would show through
    // the depth texture even if the sleeve itself had almost faded out.
    float septum=1.-smoothstep(.07,.34,abs(mod(p.x+4.53+v+6.6,13.2)-6.6));
    float glint=smoothstep(.12,.29,grain(p*8.3));
    vec3 c=mix(vec3(.139,.15,.227),vec3(.402,.36,.48),.82*s+v);
    c+=vec3(.43,.39,.33)*(edge+.23*glint+.33*septum);
    c=mix(c,vec3(.126,.142,.23),.88*smoothstep(14.,55.,-p.x));
    float alpha=visibility*smoothstep(-137.,-82.,p.x);
    if(alpha<.025)discard;
    gl_FragColor=vec4(c,alpha*.92);
   }`
 }));
 mesh.renderOrder=-2;
 return mesh
}

// Decimate the triangle grid only. The chromosome's animated points
// and vertex colours, the chloroplast normals and the tonoplast UVs stay
// attached to the original material at every level of magnification.
function sparseSurface({geometry},across,along=across){
 const p=geometry.parameters;
 const w=p.widthSegments??p.radialSegments,h=p.heightSegments??p.tubularSegments;
 const indices=[];
 for(let y=0;y<h;y+=along){
  for(let x=0;x<w;x+=across){
   const a=y*(w+1)+x,b=Math.min(y+along,h)*(w+1)+x,d=Math.min(across,w-x);
   indices.push(a,b,a+d,a+d,b,b+d)
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,attr] of Object.entries(geometry.attributes))g.setAttribute(name,attr);
 g.setIndex(indices);return g
}

// Live views of the selected cell. A host often computes poses only during
// the first update, then changes instance counts as the pupil edits its
// composition. Keep just one copy of each vertex and instance buffer. The
// neighbours have independent world transforms but share local motion,
// pigments, populations and the low-resolution surfaces with their host.
export function fieldCopies(world,h,neighbours){
 const mirrors=[];
 const dot=new T.IcosahedronGeometry(1,0);
 const round=new T.IcosahedronGeometry(1,1);
 const inside=neighbours.map(n=>n.own);
 const outside=neighbours.map(n=>n.shell);
 function mirror(src,root,targets,geometry,tag){
  const local=new T.Matrix4(),chain=[];
  for(let parent=src;parent!==root;parent=parent.parent)chain.push(parent);
  const copies=targets.map(parent=>{
   let view;
   if(src.isInstancedMesh){
    view=new T.InstancedMesh(geometry,src.material,0);
    view.instanceMatrix=src.instanceMatrix;
    view.instanceColor=src.instanceColor;
    // The positions may not be populated yet. Never cache bounds from
    // identity matrices or a previously empty population.
    view.frustumCulled=false
   }else view=new T.Mesh(geometry,src.material);
   view.matrix=local;view.matrixAutoUpdate=false;
   view.userData.fieldKind=tag;
   view.renderOrder=src.renderOrder;
   parent.add(view);
   return view
  });
  mirrors.push({src,copies,chain,local})
 }
 const organelles=new Set(['mitoOuter','mitoInner','stack','reticulum']);
 function sample(o,kind){
  const g=o.geometry;
  if(organelles.has(g.name))return fieldGeometry(o);
  if(o.userData.chromatin)return;
  if(o.userData.fieldGeometry)return o.userData.fieldGeometry;
  if(o.userData.plastid)return sparseSurface(o,2);
  if(kind==='thylakoid'||kind==='vacuole'&&isMesophyll(h.id))return sparseSurface(o,4);
  if(kind==='nucleoid'||kind==='plasmid')return sparseSurface(o,2,4);
  if(kind==='lipid'&&h.id==='adipocyte')return o.userData.part?sparseSurface(o,3):null;
  if(kind==='mito'||kind==='golgi'||kind==='centrosome'){
   if(o.material.defines?.BUBBLE)return fieldGeometry(o);
   if(kind==='centrosome'&&!o.isInstancedMesh)return fieldGeometry(o);
   return
  }
  if(kind==='nucleus'||kind==='er'){
   if(!o.isInstancedMesh)return fieldGeometry(o);
   return
  }
  if(o.isInstancedMesh){
   if(kind==='ribosome'||o.userData.solvent)return;
   if(g.parameters?.radius===1||g.type==='IcosahedronGeometry'){
    if(g.parameters?.radius!==1||o.instanceMatrix.count>4000)return;
    return o.instanceMatrix.count>140?dot:round
   }
   if(g.type==='CylinderGeometry'||g.type==='LatheGeometry')return g;
   return
  }
  if(kind==='vacuole'||kind==='actin'&&h.human||kind==='vesicle')return g;
  if(kind&&o===o.parent.children[0]&&g.parameters?.radius===1)return g;
  if(o.userData.fieldSurface)return g
 }
 function collect(o,parentKind){
  const kind=o.userData.part||parentKind;
  if(o.isMesh){
   const g=sample(o,kind);
   if(g)mirror(o,world.inside,inside,g,kind||'inclusion')
  }
  for(const c of o.children)collect(c,kind)
 }
 for(const o of world.inside.children)if(o!==inside[0].parent)collect(o);
 if(world.exterior){
  const batches=new Map();
  world.exterior.traverse(o=>{
   if(!o.isMesh)return;
   const g=o.geometry;
   // Batch the many static neurites. Flagella, cilia, villi and walls
   // use their own transformations, live counts and visibility.
   if(o.isInstancedMesh||o.userData.part||g.attributes.position.count>4100||o.material.map){
    mirror(o,world.exterior,outside,g,o.userData.part||'exterior');
    return
   }
   const mat=o.material;
   if(!batches.has(mat))batches.set(mat,[]);
   batches.get(mat).push(o)
  });
  for(const [mat,meshes] of batches){
   const g=batchBranches(world.exterior,meshes);
   for(const parent of outside)parent.add(new T.Mesh(g,mat))
  }
 }
 return ()=>{
  for(const {src,chain,local,copies} of mirrors){
   local.identity();
   let visible=true;
   for(const o of chain){
    if(!o.visible){visible=false;break}
    if(o.matrixAutoUpdate)o.updateMatrix();
    local.premultiply(o.matrix)
   }
   for(const view of copies){
    view.visible=visible;
    if(src.isInstancedMesh)view.count=src.count
   }
  }
 }
}

function batchBranches(root,meshes){
 root.updateWorldMatrix(true,true);
 const inverse=root.matrixWorld.clone().invert();
 const pose=new T.Matrix4(),v=new T.Vector3(),n=new T.Matrix3();
 const points=[],normals=[],faces=[];
 for(const o of meshes){
  pose.multiplyMatrices(inverse,o.matrixWorld);
  const g=o.geometry,a=g.attributes.position,b=g.attributes.normal;
  const start=points.length/3;
  n.getNormalMatrix(pose);
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(pose);points.push(v.x,v.y,v.z);
   if(b)v.fromBufferAttribute(b,i).applyNormalMatrix(n);else v.set(0,0,1);
   normals.push(v.x,v.y,v.z)
  }
  if(g.index)for(const j of g.index.array)faces.push(j+start);
  else for(let j=0;j<a.count;j++)faces.push(j+start)
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 g.setIndex(faces);return g
}
