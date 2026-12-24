import * as T from '../../engine/three.module.min.js';
import {V,tau,ink,mix,ease,el,btn} from './study-space.js';
import {placeMarker,mark} from './study-tools.js';
import {activity,crossingDirection} from '../../shared/cells/education.js';
import {complexShape} from '../../shared/cells/energy-machinery.js';

const systems={
 respiration:[
  ['complex1','I',-4.1],['complex2','II',-2.27],
  ['complex3','III',-.28],['complex4','IV',1.83],
  ['synthase','АТФ-синтаза',4.24]
 ],
 light:[
  ['ps2','ФС II',-4],['b6f','b₆f',-1.29],
  ['ps1','ФС I',1.27],['photosynthase','АТФ-синтаза',4.2]
 ],
 rhodopsin:[['br','Бактериородопсин',-2.56,0xca80b2],['archaea','АТФ-синтаза',2.54,0xf6c482]],
 halorhodopsin:[['hr','Галородопсин',0,0xbe8098]],
 transport:[['osmosis','Аквапорин',-2.38,0x6cbfc0],['channel','Канал K⁺',2.38,0xae95db]],
 pump:[['pump','Na⁺/K⁺-АТФаза',0,0x7daece]]
};
const synth=id=>['synthase','photosynthase','archaea'].includes(id);
export const integrated=key=>Object.hasOwn(systems,key);
const wrap=x=>x-Math.floor(x);
const {cos,sin,abs}=Math;
const proton=0xffa690,electron=0x6afceb,photon=0xffde6d,atp=0xffca79;
const sodium=0x6cb5ff,potassium=0xd7a0ff,chloride=0x76ebc3;
const up=V(0,1,0);

export function membraneSystem(ui,parent,path,step,jump){
 const {glass:s}=ui,system=path.key,sites=systems[system],green=system==='light';
 const redox=system==='respiration',passive=system==='transport',pump=system==='pump',retinal=system==='rhodopsin';
 const halide=system==='halorhodopsin';
 const energy=!pump&&!passive&&!halide;
 const stat=ink(parent,1950,1),moving=ink(parent,480,2),signal=ink(parent,150,2);
 signal.atoms.material.emissive=new T.Color(0x443335);
 const width=pump||halide?3.7:5.76;
 const factor=pump?1.24:!energy||retinal?1.22:1;
 const buttons=[],spinners=[];
 let plastoquinol;
 const xOf=key=>sites.find(row=>row[0]===key)?.[2];
 const scratch=new T.Color();
 function palette(hex,k){return scratch.setHex(hex).multiplyScalar(k)}
 function lobe(p,axis,r,tone,m){
  const q=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
  stat.ball(p,r,tone,m,q)
 }
 stat.begin();
 // Far and near leaflets share one undulating hydrophobic core. The front
 // edge is a cutaway, so the passage through each protein stays visible.
 const mid=(x,z)=>.16*sin(x*.93+z*.49);
 function domains(id,buffer,parts,x,midY,spin){
  const scale=complexShape(id).diagram;
  for(const domain of parts){
   const p=domain.p.clone().multiplyScalar(scale);
   const size=domain.s.clone().multiplyScalar(scale);
   if(spin)p.applyQuaternion(spin);
   const q=spin?spin.clone().multiply(domain.q):domain.q;
   p.x+=x;p.y+=midY;
   buffer.ball(p,size,scratch.copy(domain.tint).multiplyScalar(id===step.key?1.32:.84),{id},q)
  }
 }
 for(let i=0;i<Math.floor(2*width/.27);i++){
  for(let j=0;j<6;j++){
   const x=-width+i*.27+.035*cos(j*32+i),z=-1.05+j*.25+.03*sin(i*1.63+j);
   if(sites.some(([key,,a])=>Math.hypot((x-a)/factor,z)<(key==='complex2'?.51:.79)))continue;
   for(const sign of [-1,1]){
    const y=mid(x,z)+sign*(.62+.04*sin(i*3.67+j*14.1));
    const head=V(x,y,z),k=.93+.13*cos(i*2.35+j*8.01);
    stat.ball(head,.131,palette(green?0x4e807d:0x546a99,k));
    for(const dir of [-1,1]){
     const bend=V(x+.052*dir,y-sign*.31,z+.03*dir);
     const tip=V(x+.075*dir+.064*cos(x*8),mid(x,z)+sign*.046,z-.035);
     stat.rod(head,bend,.032,0x756b93);
     stat.rod(bend,tip,.037,0x6c6186)
    }
   }
  }
 }
 for(const [id,,x,color] of sites){
  const selected=id===step.key,tag={id};
  const isATP=synth(id),count=id==='br'||id==='hr'?7:isATP?10:id==='channel'?8:12;
  const radius=factor*(id==='channel'?.79:isATP?.54:.64);
  const midY=mid(x,0);
  const light=selected?1.2:.81;
  const shade=k=>palette(color,k*light);
  if(isATP)spinners.push({x,midY,id});
  if(redox||green){
   domains(id,stat,complexShape(id).body,x,midY);
   continue
  }
  for(let i=0;i<count;i++){
   const angle=tau*i/count+.17,shift=sin(i*4.9);
   const length=1.04+.18*shift;
   const center=V(x+radius*cos(angle),midY,radius*sin(angle)-.14);
   const axis=V(.18*sin(angle)+.035*shift,1,-.16*cos(angle)).normalize();
   if(!isATP){
    const w=factor*(count>9?.22:.265);
    lobe(center,axis,V(w,length,w),shade(.94+.19*shift),tag);
    for(let d=-1;d<=1;d+=2){
     const end=center.clone().addScaledVector(axis,d*length*.82);
     stat.ball(end,V(w*1.09,w*1.31,w),shade(.95+.22*shift),tag)
    }
   }
  }
  if(isATP){
   stat.rod(V(x,midY-.65,0),V(x,midY-1.98,0),.145,0xe29d5b,tag);
   stat.rod(V(x+.68,midY,0),V(x+.83,midY-2.2,0),.093,0x9ca5c5,tag);
   for(let i=0;i<6;i++){
    const a=i/6*tau;
    lobe(V(x+.51*cos(a),midY-2.18,.51*sin(a)),V(.11*cos(a),1,.11*sin(a)),
         V(.455,.731,.427),shade(i%2?.87:1.19),tag)
   }
  }else if(id==='pump'){
   const n=17;
   for(let j=0;j<n;j++){
    const q=j/(n-1),k=q*10;
    const px=x+.293*cos(k)+.19*sin(q*9);
    const py=midY-.53-q*1.35;
    lobe(V(px,py,.235*sin(k)),V(.61*cos(k),1,.1),V(.42,.52,.39),shade(.93+.19*cos(k)),tag)
   }
  }else if(id==='br'||id==='hr'){
   for(let i=0;i<8;i++){
    const point=V(x-.35+.091*i,.018*i,.53+.044*cos(i*3));
    stat.ball(point,.083,0xffb95c,tag)
   }
  }
 }
 stat.end();
 const electronTracks=[];
 function trail(raw){
  electronTracks.push(new T.CatmullRomCurve3(raw.map(([x,y,z=.74])=>V(x,y,z))))
 }
 if(redox){
  trail([[-4.83,-2.36],[-4.31,-1.34],[-4.14,.11],[-3.4,.15],[-1.28,.15],[-.46,.03]]);
  trail([[-2.2,-1.85],[-2.32,-.64],[-2.16,.09],[-1.23,.12],[-.42,.09]]);
  trail([[-.4,0],[-.34,1.31],[.67,1.6],[1.84,1.39],[1.85,.19],[1.95,-.69]])
 }else if(green){
  trail([[-4,1.7],[-4,.23],[-3,-.08],[-2,-.12],[-1.35,.03],[-1.27,1.11],[0,1.44],[1.3,1.05],[1.25,0],[1.28,-1.28],[2,-1.93]])
 }
 function charged(point,r,c,key){signal.ball(point,r,c,{key})}
 function vector(start,end,x,z,phase,k,sign=1){
  const v=wrap(phase*sign),arc=sin(v*tau);
  const q=V(x+(.5-v)*.58*arc,mix(start,end,v),z+.11*arc);
  const r=ease(v,0,.09)*(1-ease(v,.88,1))*.13;
  if(k==='water'){
   charged(q,r*1.32,0xdd706b,k);
   charged(q.clone().add(V(r,-r*.51,0)),r*.78,0xe2e7fb,k);
   charged(q.clone().add(V(-r*.91,-r*.33,.018)),r*.78,0xe2e7fb,k)
  }else charged(q,r*(k==='proton'?1:1.36),k==='proton'?proton:k==='sodium'?sodium:k==='chloride'?chloride:potassium,k)
 }
 function photonBeam(x,t){
  const x0=x-.99,dx=1.1;
  for(let i=0;i<14;i++){
   const v=wrap(t)-i*.026;
   if(v<=0)continue;
   const q=V(x0+v*dx+.078*sin(v*51),3.64-2.94*v,.62);
   moving.ball(q,.017+.058*(1-i/14),photon)
  }
 }
 let last=0,lap=0;
 function paint(t){
  const flux=activity(path);
  const p=t*4;
  moving.begin();signal.begin();
  for(const {x,midY,id} of spinners){
   if(redox||green){
    domains(id,moving,complexShape(id).rotor,x,midY,new T.Quaternion().setFromAxisAngle(up,tau*p))
   }else{
    for(let i=0;i<10;i++){
     const a=tau*(p+i/10),y=midY+.062*sin(a);
     const center=V(x+.51*cos(a),y,.51*sin(a));
     const q=new T.Quaternion().setFromUnitVectors(up,V(.13*sin(a),1,.15*cos(a)).normalize());
     moving.ball(center,V(.217,.894,.215),i%3===0?0xfcf1bd:0xe5a05c,{id},q)
    }
    for(let i=0;i<3;i++){
     const angle=tau*(p+i/3);
     moving.ball(V(x+.44*cos(angle),midY-1.18,.44*sin(angle)),.15,0xf9cd7e,{id})
    }
   }
   if(flux!==0){
    const f=wrap(p);
    for(let i=0;i<3;i++){
     vector(2.84,-1.21,x,.87,p+i/3,'proton');
     charged(V(x-.36-f*.86+.13*i,midY-2.35-f*.65,.83-.056*i),
         .108*sin(Math.PI*f),atp,'atp')
    }
   }
  }
  if(green||redox){
   const q=green?'pq':'q',v=wrap(t*2),reduced=v<.5;
   const x=mix(green?-3.36:-2.06,green?-1.98:-1.12,.5-.5*cos(v*tau));
   const point=V(x,mid(x,0)-.26*sin(v*tau),.91);
   const r=step.key==='plastoq'?.22:.159;
   if(green&&reduced)plastoquinol=point;
   charged(point,r,0xfde5aa,reduced?q+'h2':q);
   if(reduced)for(const d of [-1,1])charged(point.clone().add(V(d*r*.75,.013,.104)),.071,electron,q+'h2')
  }
  if(energy&&flux!==0){
   for(const [id,,x] of sites){
    if(['complex1','complex3','complex4','b6f','br'].includes(id)){
     const n=id==='complex4'?2:4;
     for(let i=0;i<n;i++)vector(-2.01,2.83,x,.89,p+i/n+x,'proton')
    }
    if(id==='ps2'){
     for(let i=0;i<3;i++)vector(1,2.87,x,.94,p+i/3,'proton');
     for(let i=-1;i<=1;i+=2){
      const f=wrap(p);
      charged(V(x+.4+.61*f+.102*i,1.31+1.23*f,.98),.129*sin(f*Math.PI),0xec8787,'oxygen')
     }
    }
    if(id==='br'||id==='ps2'||id==='ps1')photonBeam(x,p*2+.36*x)
   }
   for(const [i,curve] of electronTracks.entries()){
    const n=green?6:i===0?3:2;
    for(let j=0;j<n;j++){
     const v=wrap(p*.5+j/n+i*.7),point=curve.getPointAt(v);
     charged(point,.111,electron);
     for(let k=1;k<5;k++)if(v>.009*k)charged(curve.getPointAt(v-k*.009),.063-.01*k,electron)
    }
   }
  }else if(halide&&flux!==0){
   photonBeam(0,p*2);
   for(let i=0;i<2;i++)vector(2.94,-2.9,0,1.08,p+i/2+.065,'chloride')
  }else if(passive){
   if(t<last-.5)lap++;
   last=t;
   const event=8*(lap+t),sign=crossingDirection(Math.floor(event),flux);
   vector(2.75,-2.75,xOf(step.key),1.04,event,step.key==='osmosis'?'water':'potassium',sign)
  }else if(pump&&flux!==0){
   const f=wrap(p);
   if(f<.5)for(let i=-1;i<=1;i++)vector(-2.91,2.91,i*.38,1.15,f*2,'sodium');
   else for(let i=-1;i<=1;i+=2)vector(2.91,-2.91,i*.22,1.15,(f-.5)*2,'potassium');
  }
  if(energy)for(let j=0;j<(flux?23:9);j++){
   const sign=j%6===0?-1:1;
   moving.ball(V(width*.92*sin(j*19.22+.055*sin(t*tau)),sign*(2.03+.71*cos(j*16+t*tau)),.62*sin(j)),
    .072,0xe19a8c,{key:'proton'})
  }
  moving.end();signal.end()
 }
 function index(id){return path.steps.findIndex(r=>r.key===id)}
 function annotate(){
  buttons.length=0;
  function label(name,point,current){
   const i=index(current);
   const node=i>=0?mark(btn(name,()=>jump(i),'enzyme-pin'),step.key===current):el('span','reservoir',name);
   ui.labels.append(node);buttons.push({node,point})
  }
  for(const [id,name,x] of sites)label(name,V(x,(synth(id)?-3.31:1.53)+mid(x,0),.74),id);
  if(green)label('PQ',V(-2.77,-1.47,.56),'plastoq');
  const sides=redox?['Межмембранное пространство','Матрикс']:green?['Просвет тилакоида',ui.state.cell==='forest'?'Строма':'Цитозоль']:ui.state.part==='vacuole'?['Цитозоль','Просвет вакуоли']:['Внешняя среда','Цитоплазма'];
  label(sides[0],V(0,3.8,0));label(sides[1],V(0,-3.76,0));
 }
 function label(){
  for(const {node,point} of buttons)placeMarker(s,point,node,{bleed:12})
 }
 function pick(x,y){
  const hit=s.hit(x,y,[stat.atoms,moving.atoms,signal.atoms]);
  if(hit?.key){ui.openMolecule(hit.key);return true}
  if(hit?.id&&index(hit.id)>=0){jump(index(hit.id));return true}
  return false
 }
 s.bounds(pump||halide?4.8:5.61,0);
 parent.rotation.set(.195,.08,-.06);
 function land(spot){
  const x=xOf(spot.complex);
  if(x==null||step.key!==spot.complex)return false;
  const origin=V(x,mid(x,0),0).applyQuaternion(parent.quaternion);
  s.approach(spot,origin,parent.quaternion,complexShape(spot.complex).diagram);
  return true
 }
 function target(x,y){
  if(x==null)return;
  const hit=s.hit(x,y,[stat.atoms,moving.atoms]);
  if(hit?.id&&index(hit.id)>=0)return index(hit.id)
 }
 function frameComplex(key,zoom){
  const x=xOf(key);
  if(x==null)return;
  s.focus(V(x,mid(x,0),0).applyQuaternion(parent.quaternion),zoom);
 }
 function oxygenAnchor(){
  const origin=V(xOf('ps2')+.68,1.85,.98).applyQuaternion(parent.quaternion);
  const {x,y,field}=s.instance({origin,ratio:.018,rotation:parent.quaternion,radius:1.55});
  return {x,y,field};
 }
 function plastoquinolAnchor(){
  const origin=(plastoquinol??V(-2.01,-.14,.91)).clone().applyQuaternion(parent.quaternion);
  return s.instance({origin,ratio:.018,rotation:parent.quaternion,radius:8});
 }
 return {paint,label,annotate,pick,target,land,frameComplex,oxygenAnchor,plastoquinolAnchor,legend:halide?'Зелёный — Cl⁻  ·  Жёлтый — свет':energy?retinal?'Розовый — H⁺  ·  Жёлтый — свет':'Бирюзовый — e⁻  ·  Розовый — H⁺':pump?'3 Na⁺ наружу  ·  2 K⁺ внутрь':'Сравните число проходов в обе стороны. Градиент меняется в опыте.'}
}
