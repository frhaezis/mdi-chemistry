import * as T from '../../engine/three.module.min.js';
import {pigment,sequence} from './demo-optics.js';
import folded from './channel-mesh.js';

const {sin,cos,PI}=Math, tau=2*PI;
const v=(...a)=>new T.Vector3(...a);
const tiny=new T.IcosahedronGeometry(1,1);
function add(parent,geo,mat,center=v(),size=v(1,1,1)){
  const obj=new T.Mesh(geo,mat);
  obj.position.copy(center);obj.scale.copy(size);parent.add(obj);
  return obj;
}
function scatter(parent,geo,mat,points){
  const cloud=new T.InstancedMesh(geo,mat,points.length);
  const x=new T.Object3D();
  points.forEach(([p,s,angle=0,flip=0],i)=>{
    x.position.copy(p);x.scale.setScalar(s);x.rotation.set(flip,0,angle,'ZXY');
    x.updateMatrix();cloud.setMatrixAt(i,x.matrix);
  });
  parent.add(cloud);
  return cloud;
}
function tube(points,r,steps=24,sides=7){
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,r,sides,false);
}
function protein(tile){
  const bytes=Uint8Array.from(atob(folded),c=>c.charCodeAt(0));
  const data=new DataView(bytes.buffer),count=data.getUint32(0,true);
  const pos=[],ao=[];
  for(let i=0;i<count;i++){
    const j=i*8+8;
    for(let k=0;k<6;k+=2)pos.push(data.getInt16(j+k,true)/4096);
    ao.push(bytes[j+6]/255);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,8+count*8),1));
  g.computeVertexNormals();
  const group=new T.Group();
  const m=pigment(0xf0906a,5,1,tile?{PROTEIN:1,PATCH:1}:{PROTEIN:1});
  for(let i=0;i<5;i++){
    const sub=add(group,g,m);
    sub.scale.z=1+.036*sin(i*7);sub.rotation.z=tau*i/5;
  }
  return group;
}

// An even number of rows lets the staggered leaflets join at both edges.
const colsPerTile=80,rowsPerTile=92;
export const period=new T.Vector2(colsPerTile*.824,rowsPerTile*.72);
export const channels=[[0,0],[-13,11],[19,6],[9,-19],[-21,-9],[24,-25],[-7,-23],[5,26],[-23,23]];
export function membraneWorld(tile=false){
  const rand=sequence(1891255945);
  const scene=new T.Scene();
  const sheet=tile?new T.Group():scene;
  const channel=protein(tile);
  sheet.add(channel);
  const lipids=tile?{LIPID:1,PATCH:1}:{LIPID:1};
  if(tile){
    for(const [x,y] of channels.slice(1)){
      const neighbour=channel.clone();
      neighbour.rotation.z=x*.31+y*.14;
      neighbour.position.set(x,y,0);
      sheet.add(neighbour);
    }
  }
  const near=[],far=[],chains=[],tails=[];
  const rows=tile?rowsPerTile/2:38,cols=tile?colsPerTile/2:36;
  for(let j=-rows;j<(tile?rows:rows+1);j++){
    for(let i=-cols;i<(tile?cols:cols+1);i++){
      const x=(i+.5*(j&1))*.824+rand()*.13,y=j*.72+rand()*.13;
      let r=Math.hypot(x,y);
      if(tile)for(const [u,w] of channels)r=Math.min(r,Math.hypot(x-u,y-w));
      if(r<3.19||(!tile&&r>28))continue;
      for(const sign of [1,-1]){
        const a=tau*rand();
        const p=v(x+rand()*.09,y+rand()*.09,sign*(2+.16*rand()));
        const item=[p,.374+.056*rand(),a,sign<0?PI:0];
        (tile||r<12?near:far).push(item);
        if(tile||r<12){
          tails.push([p,1,a,item[3]]);
          if(sign>0&&rand()<.034&&r>4.65)chains.push([p,.6+rand()*.55,a]);
        }
      }
    }
  }
  const head=pigment(0xa092ba,5,1,lipids);
  const pearl=new T.IcosahedronGeometry(1,1),p=pearl.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=1+.096*sin(5*x+3*z)*cos(y*5);
    p.setXYZ(i,x*r,y*r,z*r*.95);
  }
  // Cull independent patches instead of drawing several full copies of
  // both leaflets. Periodic wrapping moves a chunk only outside the view.
  function batch(geometry,material,items){
    if(!tile)return scatter(sheet,geometry,material,items);
    const bins=new Map();
    for(const item of items){
      const [{x,y}]=item;
      const key=Math.floor(x/8)+32*Math.floor(y/8);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(item);
    }
    for(const bin of bins.values())scatter(sheet,geometry,material,bin);
  }
  batch(pearl,head,near);
  if(!tile)scatter(sheet,new T.IcosahedronGeometry(1,0),head,far);
  const tailMat=pigment(0x7787b5,6,1,{...lipids,TAIL:1});
  const strands=[];
  for(const s of [-1,1]){
    const path=[v(0,0,0),v(.18*s,.02,-.46),v(.19*s,-.06,-.88),v(.175*s,.11*s,-1.46),v(.16*s,.06,-1.99)];
    const strand=batch(tube(path,.135,9,6),tailMat,tails);
    if(strand)strands.push(strand);
  }
  // Branched oligosaccharides on the extracellular face only.
  const sugar=pigment(0xe8a38e,6,1,lipids);
  const buds=[];
  for(const arm of [
    [v(0,0,.24),v(.12,0,.87),v(.45,.16,1.34),v(.19,.35,1.96),v(.43,.5,2.44)],
    [v(.45,.16,1.34),v(.96,0,1.63),v(1.15,.1,2.03)],
    [v(.19,.35,1.96),v(-.22,.55,2.21)]
  ]){
    batch(tube(arm,.059,10,5),sugar,chains);
    for(const [p,s,a] of chains)for(const pt of arm.slice(1)){
      buds.push([pt.clone().applyAxisAngle(v(0,0,1),a).multiplyScalar(s).add(p),s*.139,a]);
    }
  }
  batch(tiny,sugar,buds);
  if(!tile)return {scene,strands};

  const chunks=[],border=new T.Group();
  scene.add(sheet,border);
  for(const item of sheet.children){
    const base=item.position.clone();
    if(item.isInstancedMesh){
      item.computeBoundingSphere();
      if(item.material.defines.TAIL)strands.push(item);
    }
    const sphere=item.boundingSphere;
    const c=sphere?.center??base;
    chunks.push({item,base,c});
    // Only the overhead texture needs duplicate fragments at its four edges.
    if(!sphere||item.material.defines.TAIL)continue;
    const dx=Math.abs(c.x)+sphere.radius>=period.x*.5?[-Math.sign(c.x),0]:[0];
    const dy=Math.abs(c.y)+sphere.radius>=period.y*.5?[-Math.sign(c.y),0]:[0];
    for(const i of dx)for(const j of dy)if(i||j){
      const copy=item.clone();
      copy.position.set(i*period.x,j*period.y,0);
      border.add(copy);
    }
  }
  return {scene,strands,centerOn(x,y){
    border.visible=false;
    for(const {item,base,c} of chunks){
      item.position.x=base.x+period.x*Math.round((x-c.x)/period.x);
      item.position.y=base.y+period.y*Math.round((y-c.y)/period.y);
    }
  }};
}
