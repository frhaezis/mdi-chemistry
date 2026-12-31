import {lipidDrop} from './lipid-drop.js';
import {globinParticles} from './globin-cloud.js';
import {assemble,timeSlice} from './assembly.js';
import * as T from '../../engine/three.module.min.js';
import {sequence} from './optics.js';
import {person} from './people.js';
import {eukaryote} from './eukaryote.js';
import {secretion} from './secretory-granules.js';

const {PI,sin,cos,pow,sqrt,abs,min,max}=Math;
const tau=2*PI,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0),identity=new T.Quaternion(),m=new T.Matrix4();
const small=new T.IcosahedronGeometry(1,1);
const sphere=new T.SphereGeometry(1,32,20);
function resin(color,opacity=1){
 return new T.MeshPhongMaterial({color,specular:0x9d8fac,shininess:30,transparent:opacity<1,opacity,depthWrite:opacity>=1})
}
function add(parent,g,mat,pos=V(),scale=V(1,1,1),part=''){
 const mesh=new T.Mesh(g,mat);
 mesh.position.copy(pos);mesh.scale.copy(scale);if(part)mesh.userData.part=part;
 parent.add(mesh);return mesh
}
function copies(parent,geometry,mat,n,set){
 const mesh=new T.InstancedMesh(geometry,mat,n);
 for(let i=0;i<n;i++)mesh.setMatrixAt(i,set(i));
 mesh.frustumCulled=false;parent.add(mesh);return mesh
}
function tube(parent,points,r,mat,end=r){
 const path=new T.CatmullRomCurve3(points);
 const n=points.length*5,g=new T.TubeGeometry(path,n,1,9,false);
 const p=g.attributes.position,q=V();
 for(let i=0;i<=n;i++){
  const center=path.getPointAt(i/n),radius=r+(end-r)*i/n;
  for(let j=0;j<=9;j++){
   const k=i*10+j;
   q.fromBufferAttribute(p,k).sub(center).multiplyScalar(radius).add(center);
   p.setXYZ(k,q.x,q.y,q.z)
  }
 }
 return add(parent,g,mat)
}
function shape(id){
 const power=['enterocyte','ciliated','cardiomyocyte','keratinocyte'].includes(id)?4.9:
  id==='hepatocyte'?3.45:id==='rod'?5:2;
 const taper=id==='smooth-muscle'||id==='fibroblast';
 const irregular=['neuron','macrophage','astrocyte','melanocyte','osteocyte'].includes(id);
 return v=>{
  const {x,y,z}=v;
  if(id==='erythrocyte'){
   const r=x*x+y*y;v.z*=.39+2.87*r-1.66*r*r;
   return v
  }
  if(taper){
   v.y*=1-.69*x*x;v.z*=1-.55*x*x;v.y+=.12*x*sin(3*x)
  }
  if(id==='endothelium')v.z*=.33+.94*Math.exp(-5*(x*x+y*y));
  if(id==='rod'){
   const a=.71+.24*cos(7*y+.43);
   v.x*=a;v.z*=a
  }
  const ridge=.43*sin(x*11+y*2)*cos(8*z+3*y)+.35*cos(9*y+3*x+4*z)+.27*sin(z*17+x+y);
  const relief=irregular?.143:id==='hepatocyte'?.072:id==='adipocyte'?.015:.032;
  return v.multiplyScalar((1+ridge*relief)*pow(abs(x)**power+abs(y)**power+abs(z)**power,-1/power))
 }
}
function skin(axes,map){
 const g=new T.SphereGeometry(1,100,64),p=g.attributes.position,q=V();
 for(let i=0;i<p.count;i++){
  map(q.fromBufferAttribute(p,i)).multiply(axes);
  p.setXYZ(i,q.x,q.y,q.z)
 }
 g.computeVertexNormals();return g
}

// A disc with two dimples, an inner spectrin lattice and soluble
// haemoglobin. No nucleus, mitochondria or translating particles.
async function redCell(axes,outline,inside,rng,pause){
 const coat=new T.WireframeGeometry(new T.IcosahedronGeometry(1,10));
 const p=coat.attributes.position,q=V();
 for(let i=0;i<p.count;i++){
  outline(q.fromBufferAttribute(p,i)).multiply(axes).multiplyScalar(.983);
  p.setXYZ(i,q.x,q.y,q.z)
 }
 const net=new T.LineSegments(coat,new T.LineBasicMaterial({color:0xfbb0a1,opacity:.37,transparent:true}));
 inside.add(net);
 const globins=await assemble(globinParticles(axes,outline,inside,rng),pause);
 const parts=[
  {label:'Гемоглобин',part:'hemoglobin',set:globins.set},
  {label:'Сетка спектрина',fixed:.55,set:f=>net.material.opacity=f*.69}
 ];
 return {parts,condition:globins.condition,update:globins.update}
}

function branches(id,axes,exterior,rng,parts,color){
 // Neurites, lacunar canaliculi, dendritic processes and short pseudopods
 // have deliberately different widths, lengths and branching patterns.
 const [n,reach,girth,depth]={
  neuron:[6,1.77,.172,3],astrocyte:[9,1.54,.18,3],osteocyte:[15,1.56,.055,2],
  macrophage:[19,.48,.16,1],melanocyte:[6,1.99,.124,3],fibroblast:[2,1.32,.19,1]
 }[id];
 const root=new T.Group();exterior.add(root);
 const mat=resin(color,.91),tip=resin(id==='melanocyte'?0x5f3d37:color,.84);
 mat.emissive.setHex(color).multiplyScalar(.16);
 const r=axes.x;
 function sprout(p,a,length,radius,level,bias=0){
  const step=(p,a,k)=>p.clone().add(V(cos(a),sin(a),bias).multiplyScalar(k));
  const b=step(p,a+(rng()-.5)*.51,length*.45),q=step(b,a-.23+rng()*.46,length*.55);
  const end=radius*(level?.63:.22);
  tube(root,[p,b,q],radius,mat,end);
  if(id==='melanocyte'){
   for(let j=1;j<5;j++)add(root,small,tip,b.clone().lerp(q,j/5),V(.08,.091,.11))
  }
  if(level>0){
   const turn=.24+.39*rng();
   sprout(q,a-turn,length*(.55+.18*rng()),end,level-1,bias+.1);
   sprout(q,a+turn,length*(.47+.28*rng()),end,level-1,bias-.11)
  }else if(['astrocyte','macrophage','neuron'].includes(id)){
   add(root,sphere,mat,q,V(end*1.6,end*2,end*1.5))
  }
 }
 for(let i=0;i<n;i++){
  const a=(i+(n<3?.01:(rng()-.5)*.5))*tau/n;
  const p=V(.72*cos(a)*r,.72*sin(a)*axes.y,.26*(rng()-.5)*axes.z);
  if(!i&&id==='neuron'){
   const track=[p,V(r*1.46,0,.7),V(r*2.7,.3*r,.04),V(r*3.86,.13*r,.4)];
   tube(root,track,.85,mat,.34);
   const sleeve=resin(0xe4d8c0,.83);
   const curve=new T.CatmullRomCurve3(track);
   for(let j=0;j<4;j++){
    const u=.29+.18*j;
    tube(root,[curve.getPointAt(u),curve.getPointAt(u+.075),curve.getPointAt(u+.158)],.89,sleeve,.88)
   }
  }else sprout(p,a,r*reach*(.62+.51*rng()),min(axes.y,axes.z)*girth,depth,(rng()-.5)*.65)
 }
 parts.push({label:id==='neuron'?'Дендриты и аксон':'Отростки',fixed:1,set:f=>{
  root.traverse(o=>{if(o.material)o.material.opacity=.86*f});root.visible=f>0
 }});
 return r*(1+reach*(depth>1?1.77:.92))
}
function coat(id,axes,exterior,parts,rng){
 const cilia=id==='ciliated',immune=id==='lymphocyte',count=cilia?150:immune?250:820;
 const height=cilia?5:immune?.37:1.04,radius=cilia?.105:immune?.051:.057;
 const material=resin(immune?0xc6c7f5:cilia?0x9ed9de:0xffdba6,.9);
 const geometry=new T.CylinderGeometry(radius*.81,radius,1,6,cilia?12:1,true).translate(0,.5,0);
 const d=shape(id),proto=geometry.attributes.position.clone();
 const waves=[];
 for(let j=0;j<(cilia?8:1);j++){
  const buf=geometry.clone();
  const mesh=copies(exterior,buf,material,Math.ceil(count/(cilia?8:1)),i=>{
   const a=2.39996323*(i+(cilia?j*19:0)),r=sqrt(rng())*.83;
   const dir=immune?V(cos(a),2*rng()-1,sin(a)).normalize():V(r*cos(a),1,r*sin(a)).normalize();
   if(immune){
    dir.y=2*rng()-1;dir.x=cos(a)*sqrt(1-dir.y**2);dir.z=sin(a)*sqrt(1-dir.y**2)
   }
   const q=d(dir.clone()).multiply(axes).multiplyScalar(.999);
   return m.compose(q,new T.Quaternion().setFromUnitVectors(up,immune?dir:V(.15*dir.x,1,.15*dir.z).normalize()),
    V(1,height*(.8+.28*rng()),1))
  });
  waves.push(mesh)
 }
 if(cilia)waves[0].userData.part='cilium';
 parts.push({label:cilia?'Реснички':immune?'Поверхностные выросты':'Микроворсинки',part:cilia?'cilium':null,fixed:1,set:f=>{
  for(const o of waves)o.count=Math.round(o.instanceMatrix.count*f)
 }});
 return t=>{
  if(!cilia)return;
  waves.forEach((g,j)=>{
   const p=g.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    const y=proto.getY(i),bend=sin(5.1*t-j*.36-1.8*y);
    p.setX(i,proto.getX(i)+1.85*y*y*bend);
    p.setY(i,y*(1-.12*y*bend*bend))
   }
   p.needsUpdate=true
  })
 }
}
function muscle(id,axes,inside,parts){
 const cardiac=id==='cardiomyocyte';
 const fibers=new T.Group();inside.add(fibers);
 const filament=resin(cardiac?0xd67f7f:0xe9a1a1,.68),band=resin(0x7d3649,.91);
 const length=axes.x*(cardiac?1.82:1.20),n=cardiac?17:14;
 const bars=[];
 const g=new T.CylinderGeometry(1,1,1,8,1,true).rotateZ(Math.PI/2);
 for(let i=0;i<n;i++){
  const a=i*tau/n,y=axes.y*.65*cos(a),z=axes.z*.65*sin(a),rad=cardiac?.46:.25;
  const center=V(0,y,z);
  const item=add(fibers,g,filament,center,V(length,rad,rad),'actin');
  if(!cardiac)item.rotation.z=.061*cos(a)
  if(cardiac)for(let k=-11;k<=11;k++)bars.push([k*2.11,y,z,rad])
 }
 if(cardiac)copies(fibers,g,band,bars.length,i=>{
  const [x,y,z,r]=bars[i];return m.makeScale(.23,r*1.04,r*1.04).setPosition(x,y,z)
 });
 parts.push({label:cardiac?'Миофибриллы':'Сократительные нити',part:'actin',fixed:1,set:f=>{filament.opacity=f*.8;band.opacity=f*.91}});
 return t=>{fibers.scale.x=1-(cardiac?.055:.023)*max(0,sin(t*(cardiac?4.7:1.2)))**4}
}
function photoreceptor(axes,inside,exterior,parts){
 const discs=copies(inside,new T.CylinderGeometry(1,1,.047,28),resin(0x9587b6),66,i=>{
  return m.makeScale(.97,1,.86).setPosition(0,axes.y*(.357+i*.008),0)
 });
 const terminal=add(exterior,sphere,resin(0x9286a7,.8),V(0,-axes.y-.19,0),V(1.33,.79,.92));
 parts.push({label:'Фоточувствительные диски',fixed:1,set:f=>discs.count=Math.round(66*f)});
 return t=>{terminal.material.opacity=.79+.08*sin(.9*t)}
}
export async function humanCell(id,inside,exterior,pause=timeSlice()){
 const profile=person.get(id),axes=V(...profile.axes),color=profile.color;
 let radius=max(...profile.axes);
 const rng=sequence(5081+id.length*179),outline=shape(id);
 const surface=skin(axes,outline);
 await pause();
 if(id==='erythrocyte')return {skin:surface,radius,width:1.13,...await redCell(axes,outline,inside,rng,pause)};
 const [x,y,z]=profile.axes,short=min(x,y,z),parts=[],moves=[];
 if(['macrophage','neuron','melanocyte','astrocyte','osteocyte','fibroblast'].includes(id)){
  radius=branches(id,axes,exterior,rng,parts,color)
 }
 if(['enterocyte','ciliated','lymphocyte'].includes(id)){
  moves.push(coat(id,axes,exterior,parts,rng));radius+=id==='ciliated'?4:1
 }
 if(id==='cardiomyocyte'||id==='smooth-muscle')moves.push(muscle(id,axes,inside,parts));
 if(id==='rod')moves.push(photoreceptor(axes,inside,exterior,parts));
 const nuclearModel=id==='neutrophil'?'segmented':id==='lymphocyte'?'nucleus':'er';
 const kit=await eukaryote(nuclearModel,pause);
 await pause();
 const center=V(...({
  plasma:[-1,3.8,0],adipocyte:[-21.75,0,.4],enterocyte:[-.5,-4.9,.2],ciliated:[-.4,-4.85,.3],
  cardiomyocyte:[-1.6,.47,0],rod:[0,-3.18,0],hepatocyte:[-1.22,.72,.3],macrophage:[-2.2,-.33,0]
 }[id]||[-.12*x,.06*y,.02*z]));
 const base=min(4.5,short*.535);
 const nuclearScale=V(...({
  lymphocyte:[3.18,3.17,3.08],neutrophil:[1,1,1],
  adipocyte:[1.57,4.27,3.39],endothelium:[3.37,2.4,1.37],
  enterocyte:[2.78,3.27,2.46],ciliated:[2.46,3.1,2.36],
  fibroblast:[3.52,1.85,1.56],'smooth-muscle':[5.4,1.44,1.4],
  cardiomyocyte:[4.38,2.87,2.65],rod:[.86,1.75,.71],plasma:[2.67,2.45,2.61]
 }[id]||[base,base*.97,base*.96]));
 const nucleus=kit.nucleus();
 nucleus.position.copy(center);nucleus.scale.copy(nuclearScale);
 nucleus.rotation.z=id==='plasma'?-.52:nuclearModel==='er'?.16:0;
 inside.add(nucleus);
 parts.push({label:nuclearModel==='er'?'Ядро и ЭПС':'Ядро',fixed:1,part:'nucleus',
  set:f=>{kit.nuclearOpacity(f);nucleus.visible=f>0}
 });
 const reserved=[];
 if(id==='adipocyte'){
  const drop=lipidDrop(inside);
  parts.push(drop.part);moves.push(drop.update)
 }
 function allowed(p,r){
  const v=p.clone().divide(axes),d=v.length(),a=outline(v.clone().normalize());
  if(d+r/short+.03>a.length()*(id==='adipocyte'?.999:.96))return false;
  const delta=p.clone().sub(center);
  if(id==='neutrophil'?delta.length()<3.54+r:delta.divide(nuclearScale.clone().addScalar(r)).length()<1.03)return false;
  if(id==='adipocyte'&&p.distanceTo(V(2.33,0,0))<22.6+r)return false;
  if(id==='rod'&&(p.y>3.1||abs(p.x)>1.05||abs(p.z)>.94))return false;
  if(id==='endothelium'&&abs(p.z)>.42)return false;
  return true
 }
 function site(r,avoid=false){
  for(let i=0;i<165;i++){
   const p=V(2*rng()-1,2*rng()-1,2*rng()-1).multiply(axes);
   if(!allowed(p,r)||avoid&&reserved.some(([q,s])=>p.distanceToSquared(q)<(r+s)**2))continue;
   if(avoid)reserved.push([p,r]);
   return p
  }
  return null
 }
 const golgi=kit.golgi(),s=id==='rod'?.36:id==='lymphocyte'?.45:min(1.36,short*.31);
 // Position the cis face on the cytoplasmic side of the nucleus.
 const offset={plasma:[.1,-.65,0],lymphocyte:[2.92,-.65,.42],rod:[0,-.52,0],
   adipocyte:[-19.85,7.23,1.22],endothelium:[3.53,-1.31,0],enterocyte:[-.8,1.14,0],
   ciliated:[-.3,.65,0],neutrophil:[-.77,-.32,-1.73]};
 golgi.position.set(...(offset[id]||[center.x+1.32*nuclearScale.x+1.35*s,-s*.59,.54*s]));
 golgi.rotation.set(.38,-.2,1.23);golgi.scale.setScalar(s);
 reserved.push([golgi.position,1.34*s]);
 inside.add(golgi);parts.push({label:'Аппарат Гольджи',part:'golgi',fixed:1,set:f=>{golgi.visible=f>0;golgi.userData.layers.shell.value=golgi.userData.layers.lining.value=f}});
 const mitos=[];
 const maximum=({cardiomyocyte:32,hepatocyte:25,lymphocyte:6,neutrophil:6,rod:7,ciliated:21,enterocyte:22})[id]??13;
 for(let i=0;i<maximum;i++){
  const scale=(id==='rod'||id==='lymphocyte'?.44:id==='endothelium'?.56:min(short*.23,1.10))*(.71+.28*rng());
  let p=site(scale*(short<3?.69:1.01),true);
  if(id==='rod')p=V(.53*cos(i*2.399),.71+i*.29,.52*sin(i*2.399));
  if(!p)continue;
  const g=kit.mito(),angle=rng()*tau;
  g.position.copy(p);g.scale.setScalar(scale);
  g.rotation.set(.18+angle,short<3?.03:.43*sin(i),id==='rod'?1.56:x>y*2?.06:y>x*1.8?1.46:angle);
  inside.add(g);mitos.push({g,p})
 }
 parts.push({label:'Митохондрии',part:'mito',set:f=>mitos.forEach(({g},i)=>g.visible=i<Math.round(mitos.length*f))});
 const grainSpec={
  melanocyte:['Меланосомы',0x56352e,.235,270],neutrophil:['Гранулы',0xc887b8,.226,780],
  macrophage:['Лизосомы',0xea9357,.53,120,'lysosome'],hepatocyte:['Гликоген',0xf3cb72,.148,1240],
  beta:['Гранулы инсулина',0xc6879c,.266,600,'vesicle'],plasma:['Секреторные пузырьки',0xf4bf8e,.176,390,'vesicle'],
  astrocyte:['Гликоген',0xf1c77f,.103,675]
 }[id]||['Везикулы',0xe8a772,.134,167,'vesicle'];
 const [label,tone,radiusG,total,part]=grainSpec;
 const grains=[];
 for(let i=0;i<total;i++){
  const r=min(short*.079,radiusG)*(.68+.55*rng()),p=site(r);
  if(p)grains.push({p,r})
 }
 const granules=copies(inside,small,resin(tone),grains.length,i=>{
  const {p,r}=grains[i];return m.makeScale(r,r*.9,r*.92).setPosition(p)
 });
 if(part)granules.userData.part=part;
 parts.push({label,part,set:f=>granules.count=Math.round(grains.length*f)});
 const ribo=[];
 for(let i=0;i<4900;i++){
  const p=site(.032);if(p)ribo.push(p.x,p.y,p.z)
 }
 if(ribo.length){
  const cluster=kit.free(inside,ribo);cluster.userData.part='ribosome'
 }
 parts.push({label:'Рибосомы 80S',part:'ribosome',set:kit.ribosomes});
 if(id==='keratinocyte'||id==='fibroblast'||id==='neuron'){
  const cables=new T.Group();inside.add(cables);
  const protein=resin(id==='keratinocyte'?0xe6b8a7:0x82c4c6,.49);
  for(let i=0;i<56;i++){
   const a=rng()*tau,b=.69+.13*rng();
   const path=Array.from({length:9},(_,j)=>{
    const u=j/4-1,s=b*sqrt(1-.8*u*u),v=a+.25*sin(2*u+i);
    return V(u*.84*x,s*cos(v)*y,s*sin(v)*z)
   });
   tube(cables,path,.027,protein)
  }
  parts.push({label:id==='keratinocyte'?'Кератин':'Цитоскелет',part:id==='keratinocyte'?'filament':'cytoskeleton',fixed:.76,set:f=>protein.opacity=f*.72})
 }
 // Rare compartments use the same free-volume test as mitochondria.
 // Keep the large lipid drop and the macrophage's lysosomes unique.
 for(const [key,title,tint,r,n] of [
  ['lysosome','Лизосомы',0xda8291,.264,id==='neutrophil'?16:6],
  ['peroxisome','Пероксисомы',0x73c7b9,.206,id==='hepatocyte'?38:6],
  ['lipid','Липидные капли',0xe8b765,.282,id==='hepatocyte'?12:3]
 ]){
  if(parts.some(p=>p.part===key))continue;
  const sites=[];
  for(let i=0;i<n;i++){
   const size=min(r,short*.084)*(.7+.54*rng());
   const pos=site(size+.032,true);
   if(pos)sites.push(m.makeScale(size,size,size).setPosition(pos).clone())
  }
  if(!sites.length)continue;
  const beads=copies(inside,small,resin(tint),sites.length,i=>sites[i]);
  beads.userData.part=key;
  parts.push({label:title,part:key,set:f=>beads.count=f?max(1,Math.round(f*sites.length)):0})
 }
 // Tubules follow the available rim around the nucleus and lipid store.
 // A motor and its vesicle use the same curve as the visible track.
 const rail=new T.Group(),paths=[],anchors=[],track=resin(0x7bc2c7,.6);
 const exported=['beta','plasma'].includes(id);
 const need=exported?12:5;
 for(let i=0;i<130&&paths.length<need;i++){
  const start=i<58?golgi.position:site(.052);
  const dest=site(.09);
  if(!start||!dest||start.distanceTo(dest)<min(.9,short*.3))continue;
  const end=outline(dest.clone().divide(axes).normalize()).multiply(axes);
  if(!exported)end.copy(dest);
  const mid=start.clone().lerp(end,.51);
  mid.z+=short*.08*(rng()-.5);
  const route=new T.CatmullRomCurve3([start.clone(),mid,end]);
  const samples=route.getPoints(20);
  if(samples.slice(1,exported?-2:undefined).some(p=>!allowed(p,.02)))continue;
  add(rail,new T.TubeGeometry(route,24,.013,5),track);
  paths.push(route);anchors.push(samples[7],samples[12],samples[16])
 }
 if(paths.length){
  rail.userData.part='microtubule';rail.userData.anchors=anchors;
  inside.add(rail);
  parts.push({label:'Микротрубочки',part:'microtubule',fixed:.76,set:f=>{rail.visible=f>0;track.opacity=f*.69}});
  if(!exported){
   const packets=copies(rail,small,resin(0xf8c77e),paths.length,()=>m.identity());
   packets.userData.part='vesicle';
   moves.push(t=>{
    for(let i=0;i<paths.length;i++){
     const a=(.135*t+i*.381)%1,p=paths[i].getPointAt(a);
     const r=.068*min(1,a*9,(1-a)*9);
     p.z+=r+.02;
     packets.setMatrixAt(i,m.makeScale(r,r,r).setPosition(p))
    }
    packets.instanceMatrix.needsUpdate=true
   })
  }
 }
 const release=exported?secretion(id,paths,grains,granules,inside,exterior):null;
 return {skin:surface,radius,width:z,parts,condition:release?.condition,
  update(t){
   for(const fn of moves)fn(t);
   for(const [i,{g,p}] of mitos.entries()){
    if(g.visible){
     g.position.copy(p);g.position.y+=.057*sin(i*2.47+t*.34);
     g.rotation.x=.59*sin(t*.17+i*.99)
    }
   }
   release?.update(t);
   for(let i=release?paths.length:0;i<min(60,granules.count);i++){
    const {p,r}=grains[i],a=t*.45+2.42*i;
    granules.setMatrixAt(i,m.makeScale(r,r*.9,r).setPosition(p.x+.034*sin(a),p.y+.04*cos(a),p.z))
   }
   granules.instanceMatrix.needsUpdate=true;
   kit.update(t)
  }}
}
