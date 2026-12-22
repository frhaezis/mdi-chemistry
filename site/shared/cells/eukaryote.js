import * as T from '../../engine/three.module.min.js';
import {bufferFor,cellMitochondria,golgiData} from './mito-studio.js';
import {processFor} from './processes.js';
import {assembleER} from './er.js';
import {ribosomeCloud} from './ribosome-cloud.js';

import {detailsFor,setDetail} from './cell-detail.js';

const templates=new Map();
function layers(){
  return {grain:{value:null},elapsed:{value:0},pixels:{value:1},plane:{value:0},
    section:{value:0},slice:{value:false},shell:{value:1},lining:{value:1}};
}
function populate(body,kind,u){
  const {template,data}=templates.get(kind);
  for(const src of template.children){
    const obj=src.clone();
    obj.material=src.material.clone();
    Object.assign(obj.material.uniforms,u);
    body.add(obj);
  }
  return data;
}
export async function eukaryote(nuclearModel='er',pause){
  const [mitochondrion,[{buildGolgi},stack],reticulum]=await Promise.all([
    cellMitochondria(),golgiData(),bufferFor(nuclearModel)
  ]);
  if(!templates.has(nuclearModel)){
    const template=new T.Group(),u=layers();
    u.envelope={value:.76};
    const {scatter,axes,cycle}=await assembleER(reticulum,template,u,nuclearModel!=='er',pause);
    if(scatter)scatter.userData.bound=true;
    templates.set(nuclearModel,{template,data:{axes,cycle}});
  }
  if(!templates.has('golgi')){
    const template=new T.Group();
    buildGolgi(stack,template,layers());
    templates.set('golgi',{template});
  }
  const items=[],clouds=[];
  const point=new T.Vector3();
  function record(body){
    const phase=items.length*2.39;
    const u=layers();
    const entry={body,phase,u,detail:[]};
    items.push(entry);
    return entry;
  }

  // Keep the outside group's transform available for placement and motion
  // by the host. The inner group retains the micrometre model's local axes.
  function organelle(kind){
    const outer=new T.Group(),body=new T.Group();
    outer.add(body);outer.userData.part=kind;
    const item=record(body),{phase,u}=item;outer.userData.layers=u;
    let spacing;
    if(kind==='mito'){
      body.scale.setScalar(.73);outer.userData.reach=.31;
      u.shell.value=.58;u.lining.value=.61;
      item.move=mitochondrion(body,u,phase);
      item.mito=true;item.reach=1.65;spacing=.059;
    }else if(kind==='nucleus'){
      outer.userData.hasShell=true;
      u.envelope={value:.76};
      u.shell.value=.89;
      const {axes,cycle}=populate(body,nuclearModel,u);
      body.scale.setScalar(axes.unit??(nuclearModel==='nucleus'?1/1.943:.48));
      const scatter=body.children.find(obj=>obj.userData.bound);
      const transport=processFor('er',body,u,axes,cycle);
      item.move=t=>transport(t+phase);
      if(scatter)clouds.push({mesh:scatter,count:scatter.count,bound:true});
      item.chromatin=body.children.filter(obj=>obj.userData.chromatin);
      item.reach=nuclearModel==='er'?3.8:1.96;spacing=.099;
    }else{
      body.scale.setScalar(.94);
      populate(body,kind,u);
      const traffic=processFor('golgi',body,u);
      item.move=t=>traffic(t+phase);
      item.cargo=body.children.filter(obj=>obj.isPoints);
      item.reach=1.31;spacing=.047;
    }
    item.detail=detailsFor(body,spacing);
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
    mesh.userData.part='ribosome';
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
      const pixels=height*camera.projectionMatrix.elements[5]*scale/
        (2*Math.max(distance,.001));
      u.plane.value=distance;
      u.pixels.value=cargo?height*.5:height;
      u.grain.value=grain;
      u.slice.value=cutDepth>0;
      if(item.mito)u.lining.value=u.slice.value?1:.61;
      u.section.value=cutDepth-distance;
      const opened=cutDepth>0&&item.reach&&Math.abs(u.section.value)<item.reach*scale;
      setDetail(detail,pixels*scene.userData.contrast,opened,scene.userData.detail);
      if(chromatin)for(const obj of chromatin)obj.visible=opened||u.envelope.value<.42;
      if(cargo)for(const obj of cargo)obj.visible=opened;
    }
  }
  return {nucleus:()=>organelle('nucleus'),mito:()=>organelle('mito'),golgi:()=>organelle('golgi'),
    free,ribosomes,nuclearOpacity,update};
}
