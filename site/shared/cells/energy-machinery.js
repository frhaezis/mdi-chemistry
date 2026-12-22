import {Vector3,Quaternion,Color} from '../../engine/three.module.min.js';

// Schematic envelopes of protein domains, in nm. +Y faces the crista
// lumen / thylakoid lumen. The same models are projected on the membrane
// in the microscope and arranged side by side in the teaching diagram.
// The diagram changes distances to leave room for labels and carriers.
const definitions={
 complex1:['Комплекс I',0x6bbebb,.108],complex2:['Комплекс II',0xd18d74,.166],
 complex3:['Комплекс III',0xae8acc,.124],complex4:['Комплекс IV',0x71a1dc,.151],
 synthase:['АТФ-синтаза',0xf5bd71,.175],
 ps2:['Фотосистема II',0x70cc80,.106],b6f:['Комплекс b₆f',0xe09982,.119],
 ps1:['Фотосистема I',0x81d0c8,.128],photosynthase:['АТФ-синтаза',0xfacb86,.175]
};
const cache=new Map();
const {sin,cos,PI}=Math;
const up=new Vector3(0,1,0);
const tau=2*PI;
export function complexShape(id){
 if(cache.has(id))return cache.get(id);
 const [name,color,diagram]=definitions[id];
 const body=[],rotor=[];
 function bead(x,y,z,a,b,c,k=1,lean=0,tilt=0,hue=color,rotates=false){
  const q=new Quaternion().setFromUnitVectors(up,new Vector3(lean,1,tilt).normalize());
  (rotates?rotor:body).push({p:new Vector3(x,y,z),s:new Vector3(a,b,c),q,tint:new Color(hue).multiplyScalar(k)})
 }
 // Short membrane helices around denser core subunits.
 function bundle(x,w,d,n,height=3){
  bead(x,0,0,w*.85,height,d*.87,.68);
  for(let i=0;i<n;i++){
   const a=tau*i/n,phase=cos(i*13.8);
   bead(x+w*cos(a),.3*phase,d*sin(a),.96,height+.42*phase,.89,
    .87+.27*phase,.14*sin(a),-.19*cos(a))
  }
 }
 const synth=id==='synthase'||id==='photosynthase';
 if(synth){
  // The head and the peripheral stalk are stationary. Only the c-ring
  // and its central shaft turn. The head projects into matrix or stroma.
  for(let i=0;i<6;i++){
   const a=i/6*tau;
   bead(3.12*cos(a),-12.1,3.12*sin(a),2.52,3.72,2.38,i%2?1.08:.79,.09*cos(a),.09*sin(a))
  }
  bead(0,-15.74,0,2.46,1.31,2.26,.79);
  bead(3.76,-.22,.19,1.62,3.26,2.3,.88);
  bead(5.48,-6.02,0,.68,5.91,.73,.81,-.17,0,0xbcd3eb);
  bead(4.53,-14.22,0,.63,3.41,.7,.84,.83,0,0xbcd3eb);
  bead(0,-6.74,0,1.05,5.55,1.05,.94,.06,0,0xe29d5b,true);
  const n=id==='photosynthase'?14:8;
  for(let i=0;i<n;i++){
   const a=tau*i/n;
   bead(2.18*cos(a),0,2.18*sin(a),.91,3.32,.81,1,.14*sin(a),-.13*cos(a),i%3?0xe59a50:0xffefb5,true)
  }
  bead(1.05,-6.98,0,1.04,1.61,.62,1,.16,0,0xffe6aa,true)
 }else if(id==='complex1'){
  bundle(1.54,6.53,2.39,18);
  // The matrix arm gives complex I its characteristic L profile.
  for(let i=0;i<5;i++){
   bead(-4.71-i*.48,-2.62-2.27*i,.74*sin(i*1.6),2.84,2.6,2.9,.84+.15*cos(i),.31,.13);
   bead(-5.41-i*.41,-2.26-2.25*i,1.91,1.34,1.82,1.54,1+.16*sin(i),.23)
  }
  bead(-7.3,-12.53,0,2.63,2.49,2.6,1.13,.54)
 }else if(id==='complex2'){
  bundle(0,1.61,1.74,6,2.8);
  bead(.82,-4.18,-.21,2.22,2.79,2.18,.81,-.24);
  bead(-.68,-7.39,0,3.04,2.75,2.48,1.16,.41)
 }else if(id==='complex4'){
  bundle(-.8,3.06,2.91,12);
  bead(2.43,-.23,-.52,1.87,4.27,2.21,.92);
  bead(-.58,3.34,.65,2.45,2.1,2.11,1.2,-.33);
  bead(-1.06,-3.28,-.35,2.64,1.55,2.57,.79)
 }else if(id==='ps1'){
  bundle(0,6.61,5.13,21);
  for(let i=0;i<3;i++)bead((i-1)*2.1,-3.79+.41*cos(i),sin(i),2.15,1.88,2.26,.89+.12*i);
  bead(1,2.83,-.31,2.42,1.46,2.37,1.08)
 }else{
  // Paired cores, including the oxygen-evolving domains of PSII on
  // the lumen side. The pigment detail is symbolic.
  const ps=id==='ps2',b=id==='b6f';
  for(const sign of [-1,1]){
   const x=(ps?4.7:3.34)*sign;
   bundle(x,ps?3.77:2.61,ps?5.31:3.56,ps?14:11);
   bead(x-1.11*sign,4.25,.78*sign,ps?3.06:2.61,ps?2.36:2.54,2.34,1.13,.34*sign);
   bead(x+1.49*sign,3.5,-1.23*sign,1.68,1.85,1.91,.81);
   if(!ps)bead(x*.92,b?-3.31:-5.09,0,2.77,b?1.36:3.32,2.87,.78,-.29*sign);
   else for(let j=0;j<4;j++)bead(x-1.5*sign+.66*cos(j*1.78),6.02+.29*sin(j*2.6),.75*sign+.47*sin(j*1.78),
    .462,.49,.5,1,0,0,0xffdac2)
  }
 }
 const shape={id,name,color,diagram,body,rotor};
 cache.set(id,shape);
 return shape
}
