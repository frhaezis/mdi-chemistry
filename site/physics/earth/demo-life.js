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
function protein(){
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
  const m=pigment(0xf0906a,5,1,{PROTEIN:1});
  for(let i=0;i<5;i++){
    const sub=add(group,g,m);
    sub.scale.z=1+.036*sin(i*7);sub.rotation.z=tau*i/5;
  }
  return group;
}

export function membraneWorld(){
  // Preserve the approved molecular arrangement independently of the wider shot.
  const rand=sequence(1891255945);
  const scene=new T.Scene();
  scene.add(protein());
  const near=[],far=[],chains=[],tails=[];
  for(let j=-38;j<=38;j++){
    for(let i=-36;i<=36;i++){
      const x=(i+.5*(j&1))*.824+rand()*.13,y=j*.72+rand()*.13;
      const r=Math.hypot(x,y);
      if(r<3.19||r>28)continue;
      for(const sign of [1,-1]){
        const a=tau*rand();
        const p=v(x+rand()*.09,y+rand()*.09,sign*(2+.16*rand()));
        const item=[p,.374+.056*rand(),a,sign<0?PI:0];
        (r<12?near:far).push(item);
        if(r<12){
          tails.push([p,1,a,item[3]]);
          if(sign>0&&rand()<.034&&r>4.65)chains.push([p,.6+rand()*.55,a]);
        }
      }
    }
  }
  const head=pigment(0xa092ba,5,1,{LIPID:1});
  const pearl=new T.IcosahedronGeometry(1,1),p=pearl.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=1+.096*sin(5*x+3*z)*cos(y*5);
    p.setXYZ(i,x*r,y*r,z*r*.95);
  }
  scatter(scene,pearl,head,near);
  scatter(scene,new T.IcosahedronGeometry(1,0),head,far);
  const tailMat=pigment(0x7787b5,6,1,{LIPID:1,TAIL:1});
  const strands=[];
  for(const s of [-1,1]){
    const path=[v(0,0,0),v(.18*s,.02,-.46),v(.19*s,-.06,-.88),v(.175*s,.11*s,-1.46),v(.16*s,.06,-1.99)];
    strands.push(scatter(scene,tube(path,.135,9,6),tailMat,tails));
  }
  // Branched oligosaccharides on the extracellular face only.
  const sugar=pigment(0xe8a38e,6,1,{LIPID:1});
  const buds=[];
  for(const arm of [
    [v(0,0,.24),v(.12,0,.87),v(.45,.16,1.34),v(.19,.35,1.96),v(.43,.5,2.44)],
    [v(.45,.16,1.34),v(.96,0,1.63),v(1.15,.1,2.03)],
    [v(.19,.35,1.96),v(-.22,.55,2.21)]
  ]){
    scatter(scene,tube(arm,.059,10,5),sugar,chains);
    for(const [p,s,a] of chains)for(const pt of arm.slice(1)){
      buds.push([pt.clone().applyAxisAngle(v(0,0,1),a).multiplyScalar(s).add(p),s*.139,a]);
    }
  }
  scatter(scene,tiny,sugar,buds);
  return {scene,strands};
}
