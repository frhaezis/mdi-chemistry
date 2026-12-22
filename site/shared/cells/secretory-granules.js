import * as T from '../../engine/three.module.min.js';

const smooth=T.MathUtils.smoothstep;
const fusion=.90, lifetime=1.2, particles=7;

// Each lane represents successive granules arriving from the Golgi. The
// signal controls their frequency. Diffusion outside uses elapsed time,
// independently of the current stimulus or a later change in glucose.
export function secretion(id,paths,grains,granules,inside,exterior){
 const beta=id==='beta',n=Math.min(paths.length,grains.length);
 const material=new T.MeshPhongMaterial({color:beta?0xffc073:0x9fe0dd,shininess:27});
 const cargo=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material,n*particles);
 cargo.frustumCulled=false;cargo.count=0;
 cargo.name=beta?'insulin':'antibodies';
 exterior.add(cargo);
 const p=new T.Vector3(),m=new T.Matrix4(),unit=new T.Vector3(0,0,1);
 const mouths=paths.slice(0,n).map((path,i)=>{
  const end=path.getPointAt(1),normal=end.clone().normalize();
  const rotate=new T.Quaternion().setFromUnitVectors(unit,normal);
  return {end,rotate,path,offset:i/n,when:-Infinity}
 });
 let last,progress=0,rate=.071,record;
 const meter={
  get current(){return record},
  start(){
   record={seconds:0,total:0,count:granules.count};
   return record
  }
 };
 if(beta)inside.userData.secretion=meter;
 function condition({glucose}){
  if(!beta||!Number.isFinite(glucose))return;
  const next=.071*(.15+1.5*glucose);
  if(rate!==next&&record&&record.seconds<10)record.cancelled=true;
  rate=next
 }
 function update(t){
  if(last!=null&&t<last){
   progress=0;
   for(const mouth of mouths)mouth.when=-Infinity;
   if(record)record.cancelled=true
  }
  const dt=last==null?0:Math.max(0,t-last);
  last=t;
  const before=progress;
  progress+=dt*rate;
  if(record&&record.count!==granules.count&&record.seconds<10)record.cancelled=true;
  const sampling=record&&!record.cancelled&&record.seconds<10;
  cargo.count=0;
  for(const [i,mouth] of mouths.entries()){
   if(i>=granules.count){mouth.when=-Infinity;continue}
   const {path,end,rotate,offset}=mouth;
   const cycle=progress+offset,u=cycle%1;
   // Count a passage even if a slow frame straddled the instant of fusion.
   const completed=x=>Math.floor(x+offset-fusion);
   if(completed(progress)>completed(before)){
    mouth.when=t-(progress+offset-fusion-completed(progress))/rate
   }
   if(sampling)record.total+=completed(before+Math.min(dt,10-record.seconds)*rate)-completed(before);
   const r=grains[i].r;
   const size=r*smooth(u,0,.048)*(1-smooth(u,fusion-.045,fusion));
   path.getPointAt(Math.min(1,u/fusion),p);
   p.z+=(size+.02)*(1-smooth(u,fusion-.15,fusion));
   granules.setMatrixAt(i,m.makeScale(size,size,size).setPosition(p));
   for(let j=0;j<particles;j++){
    const age=(t-mouth.when-.039*j)/lifetime;
    if(age<0||age>=1)continue;
    const a=2.4*j+1.5*age+1.7*i;
    const w=Math.sqrt(age)*(.17+.05*j);
    p.set(w*Math.cos(a),w*Math.sin(a),.04+age*(1.1-.08*j)).applyQuaternion(rotate).add(end);
    const s=Math.min(.063,r*.35)*smooth(age,0,.08)*(1-smooth(age,.62,1));
    cargo.setMatrixAt(cargo.count++,m.makeScale(s,s,s).setPosition(p))
   }
  }
  if(sampling)record.seconds=Math.min(10,record.seconds+dt);
  if(cargo.count)cargo.instanceMatrix.needsUpdate=true
 }
 return {update,condition}
}
