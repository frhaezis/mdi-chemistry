import * as T from '../../engine/three.module.min.js';
import {bufferFor,cellMitochondria,golgiData} from './mito-studio.js';
import {processFor} from './processes.js';
import {buildER} from './er.js';
import {largeRadius,offset,ribosomeCloud} from './ribosome-cloud.js';

// Reuse the studio geometry across the mesophyll and the hypha. Small
// projected organelles use a clustered copy, preserving opposite faces of
// each thin cisterna. The original, closed surfaces are used for sections.
const reduced=new WeakMap();
function overview(geometry,spacing){
  if(reduced.has(geometry))return reduced.get(geometry);
  const {position,normal}=geometry.attributes;
  const cells=new Map(),vertex=new Uint32Array(position.count),counts=[];
  for(let i=0;i<position.count;i++){
    const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i);
    const d=Math.max(Math.abs(x),Math.abs(y),Math.abs(z));
    const side=Math.abs(x)===d?(x>0?0:1):Math.abs(y)===d?(y>0?2:3):(z>0?4:5);
    const key=Math.round(position.getX(i)/spacing)+256*(Math.round(position.getY(i)/spacing)+
      256*(Math.round(position.getZ(i)/spacing)+256*side));
    if(!cells.has(key)){cells.set(key,cells.size);counts.push(0)}
    vertex[i]=cells.get(key);
    counts[vertex[i]]++;
  }
  const proxy=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes)){
    const size=attribute.itemSize,values=new Float32Array(size*cells.size);
    for(let i=0;i<vertex.length;i++){
      const target=vertex[i];
      for(let k=0;k<size;k++)values[size*target+k]+=attribute.getComponent(i,k)/counts[target];
    }
    proxy.setAttribute(name,new T.BufferAttribute(values,size));
  }
  const triangles=geometry.index.array,indices=[];
  for(let i=0;i<triangles.length;i+=3){
    const a=vertex[triangles[i]],b=vertex[triangles[i+1]],c=vertex[triangles[i+2]];
    if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);
  }
  proxy.setIndex(indices);
  reduced.set(geometry,proxy);
  return proxy;
}

// bindRibosomes placed each ribosome using the original micrometre mesh.
// Both hosts apply a uniform scale after placement. Correct only the
// centre-to-ER distance, since the shader already preserves physical size.
function fitAttachments(mesh,scale){
  const shift=(offset+largeRadius)*(1-1/scale);
  const a=mesh.instanceMatrix.array;
  for(let i=0;i<a.length;i+=16){
    for(let k=0;k<3;k++)a[i+12+k]+=shift*a[i+4+k];
  }
  mesh.instanceMatrix.needsUpdate=true;
}

// At cell scale each individual pore subunit is under a pixel.
function beadGeometry(radius,name,n){
  const g=new T.IcosahedronGeometry(radius,0);
  g.setAttribute(name,new T.BufferAttribute(new Float32Array(g.attributes.position.count*n),n));
  return g;
}
const pore=beadGeometry(.021,'occlusion',1),bud=beadGeometry(1,'detail',2);
const templates=new Map();
function populate(body,kind,u,build){
  if(!templates.has(kind)){
    const template=new T.Group();
    const data=build(template,T.UniformsUtils.clone(u));
    templates.set(kind,{template,data});
  }
  const {template,data}=templates.get(kind);
  for(const src of template.children){
    const obj=src.clone();
    obj.material=src.material.clone();
    Object.assign(obj.material.uniforms,u);
    body.add(obj);
  }
  return data;
}
export async function eukaryote(){
  const [mitochondrion,[{buildGolgi},stack],reticulum]=await Promise.all([
    cellMitochondria(),golgiData(),bufferFor('er')
  ]);
  const items=[],clouds=[];
  const point=new T.Vector3();
  function record(body){
    const phase=items.length*2.39;
    const u={grain:{value:null},elapsed:{value:0},pixels:{value:1},plane:{value:0},
      section:{value:0},slice:{value:false},shell:{value:1},lining:{value:1}};
    const entry={body,phase,u,detail:[]};
    items.push(entry);
    return entry;
  }

  // Keep the outside group's transform available for placement and motion
  // by the host. The inner group retains the micrometre model's local axes.
  function organelle(kind){
    const outer=new T.Group(),body=new T.Group();
    outer.add(body);
    const item=record(body),{phase,u}=item;
    let spacing;
    if(kind==='mito'){
      body.scale.setScalar(.73);
      u.shell.value=.58;u.lining.value=.61;
      item.move=mitochondrion(body,u,phase);
      item.mito=true;item.reach=1.65;spacing=.059;
    }else if(kind==='nucleus'){
      body.scale.setScalar(.48);
      u.envelope={value:.76};
      u.shell.value=.89;
      const axes=populate(body,kind,u,(template,uniforms)=>{
        const er=buildER(reticulum,template,uniforms);
        er.scatter.userData.bound=true;
        return er.axes;
      });
      const scatter=body.children.find(obj=>obj.userData.bound);
      item.bound=scatter;
      const transport=processFor('er',body,u,axes);
      item.move=t=>transport(t+phase);
      clouds.push({mesh:scatter,count:scatter.count,bound:true});
      item.chromatin=body.children.filter(obj=>obj.userData.chromatin);
      item.reach=3.8;spacing=.099;
    }else{
      body.scale.setScalar(.94);
      populate(body,kind,u,(template,uniforms)=>buildGolgi(stack,template,uniforms));
      const traffic=processFor('golgi',body,u);
      item.move=t=>traffic(t+phase);
      item.cargo=body.children.filter(obj=>obj.isPoints);
      item.reach=1.31;spacing=.047;
    }
    for(const obj of body.children){
      const full=obj.geometry,defines=obj.material.defines;
      if(defines?.PORE)item.detail.push({obj,full,small:pore});
      else if(defines?.BUBBLE)item.detail.push({obj,full,small:bud});
      else if(obj.isMesh&&!obj.isInstancedMesh&&full.index?.count>200000){
        item.detail.push({obj,full,small:overview(full,spacing)});
      }
    }
    return outer;
  }
  function free(group,positions){
    const body=new T.Group(),{u}=record(body);
    group.add(body);
    const mesh=ribosomeCloud(body,u,positions.length/3,'FREE');
    const matrix=new T.Matrix4(),euler=new T.Euler();
    for(let i=0;i<mesh.count;i++){
      matrix.makeRotationFromEuler(euler.set(i*87,i*35,i*52));
      mesh.setMatrixAt(i,matrix.setPosition(positions[3*i],positions[3*i+1],positions[3*i+2]));
    }
    clouds.push({mesh,count:mesh.count,bound:false});
    return mesh;
  }
  function ribosomes(f){
    for(const {mesh,count,bound} of clouds)mesh.count=Math.round(count*(bound?Math.sqrt(f):f));
  }
  function nuclearOpacity(f){
    for(const {body,u} of items)if(u.envelope){
      u.envelope.value=.76*f;
      u.shell.value=.89*f;
      body.visible=f>0;
    }
  }
  function update(t){
    for(const item of items){
      const {body,phase,u,move,detail,chromatin,cargo}=item;
      u.elapsed.value=t+phase;
      if(!body.visible||!body.parent?.visible)continue;
      move?.(t);
      let scene=body;
      while(scene.parent&&!scene.isScene)scene=scene.parent;
      const {camera,height,cutDepth=0,grain}=scene.userData;
      if(!camera)continue;
      body.updateWorldMatrix(true,false);
      const distance=-point.setFromMatrixPosition(body.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
      const scale=body.matrixWorld.getMaxScaleOnAxis();
      if(item.bound){
        fitAttachments(item.bound,scale);
        item.bound=null;
      }
      const pixels=height*camera.projectionMatrix.elements[5]*scale/
        (2*Math.max(distance,.001));
      u.plane.value=distance;
      u.pixels.value=cargo?height*.5:height;
      u.grain.value=grain;
      u.slice.value=cutDepth>0;
      if(item.mito)u.lining.value=u.slice.value?1:.61;
      u.section.value=cutDepth-distance;
      const opened=cutDepth>0&&item.reach&&Math.abs(u.section.value)<item.reach*scale;
      for(const {obj,small,full} of detail)obj.geometry=opened||pixels>74?full:small;
      if(chromatin)for(const obj of chromatin)obj.visible=opened||u.envelope.value<.42;
      if(cargo)for(const obj of cargo)obj.visible=opened;
    }
  }
  return {nucleus:()=>organelle('nucleus'),mito:()=>organelle('mito'),golgi:()=>organelle('golgi'),
    free,ribosomes,nuclearOpacity,update};
}
