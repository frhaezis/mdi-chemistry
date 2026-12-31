import {isMesophyll} from '../../shared/cells/cell-paths.js';
import * as T from '../../engine/three.module.min.js';
import {V,tau,ink,ease,mix,el,btn} from './study-space.js';
import {placeMarker,mark} from './study-tools.js';
import {fusionFrame,packet,packetRadius,joinIndex,samples,flatHeight} from './fusion.js';

const {sin,cos,PI}=Math;
const outside=0x65b9bf,inside=0xb88ccf,core=0x785885,calcium=0x87e9fc;
const channel=3.45;

// Two swept leaflets with a meridional cut on the viewer's side. The
// luminal leaflet joins the extracellular one, retaining its colour.
function membranes(parent,lipids,motor,signal){
 const slices=36,stride=slices+1,start=joinIndex+1;
 const n=motor?start:samples;
 const wall=[];
 for(const sign of [-1,1]){
  const g=new T.BufferGeometry(),tri=[];
  const attribute=()=>new T.BufferAttribute(new Float32Array(3*n*stride),3).setUsage(T.DynamicDrawUsage);
  const pos=attribute(),normal=attribute();
  for(let i=0;i<n-1;i++)for(let j=0;j<slices;j++){
   if(i===joinIndex)continue;
   const k=i*stride+j;
   tri.push(k,k+1,k+stride,k+stride,k+1,k+stride+1)
  }
  g.setIndex(tri);g.setAttribute('position',pos);g.setAttribute('normal',normal);
  const mat=new T.MeshPhongMaterial({color:sign===1?0x805b94:0x468d9d,shininess:27,
   specular:0x5c6e8b,side:sign===1?T.FrontSide:T.BackSide});
  // The channel is fixed in the cell membrane. Cutting by local
  // position keeps it open as the radial samples redistribute.
  if(signal)mat.onBeforeCompile=shader=>{
   const aperture='varying vec2 aperture;\n';
   shader.vertexShader=aperture+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\naperture=position.xz-vec2('+channel+',0.);');
   shader.fragmentShader=aperture+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
    'if(dot(aperture,aperture)<.2116)discard;')
  };
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;parent.add(mesh);
  wall.push({pos,normal,sign})
 }
 const ring=Array.from({length:stride},(_,j)=>[cos(PI*j/slices),-sin(PI*j/slices)]);
 return ({profile,cx,open})=>{
  lipids.begin();
  for(let i=0;i<n;i++){
   const [r,y]=profile[i],x=i<start?cx:0;
   const join=open>0&&(i===joinIndex||i===start);
   const [a,b]=profile[join?joinIndex-1:i===start?i:Math.max(0,i-1)];
   const [c,d]=profile[join?start+1:i===joinIndex?i:Math.min(n-1,i+1)];
   const length=Math.hypot(d-b,c-a)||1;
   const nx=(d-b)/length,ny=(a-c)/length;
   for(const {pos,normal,sign} of wall){
    const radius=Math.max(0,r+nx*.108*sign);
    for(let j=0;j<stride;j++){
     const [u,v]=ring[j],k=i*stride+j;
     pos.setXYZ(k,x+u*radius,y+ny*.108*sign,v*radius);
     normal.setXYZ(k,nx*u,ny,nx*v)
    }
   }
   if(i===start&&join)continue;
   for(const side of [-1,1]){
    if(side<0&&r<.07)continue;
    if(i>=start&&signal&&Math.abs(side*r-channel)<.53)continue;
    const center=V(x+side*r,y,0);
    for(const sign of [-1,1]){
     const h=center.clone().addScaledVector(V(side*nx,ny,0),sign*.132);
     lipids.ball(h,.081,sign===1?inside:outside);
     lipids.rod(h,center,.047,core)
    }
   }
  }
  for(const {pos,normal} of wall)pos.needsUpdate=normal.needsUpdate=true;
  lipids.end()
 }
}

function track(parent,plant){
 const rail=ink(parent,680,1);
 rail.begin();
 if(plant){
  for(let i=0;i<86;i++)for(const p of [0,PI]){
   const a=p+i*.44;
   rail.ball(V(-7.45+i*.175,-2.14+.128*sin(a),.128*cos(a)),.154,0x7096bf)
  }
 }else{
  for(let i=0;i<13;i++)for(let k=0;k<51;k++){
   const a=tau*i/13;
   const p=V(-7.55+k*.302+.04*sin(a),-2.37+.43*cos(a),.43*sin(a));
   rail.ball(p,V(.17,.135,.135),k%2?0x798dc1:0x5a76a1)
  }
 }
 rail.end()
}

function motorStep(ink,{cx,t}){
 const hub=V(cx,-1.34,.04);
 const tone=0x85d4ab;
 for(const side of [-1,1]){
  const arm=V(cx+side*.17,-.87,0);
  ink.rod(hub,arm,.066,tone);ink.ball(arm,.144,tone);
  // One head holds a fixed site while the partner swings forward.
  const stride=(t*17+(side>0?.5:0))%1;
  const u=stride<.5?.25-stride:ease(stride,.5,1)-stride+.25;
  const lift=stride<.5?0:sin(tau*(stride-.5));
  const foot=V(cx+14/17*u,-1.695+.26*lift,side*(.097+.1*lift));
  const atp={key:'atp'};
  ink.rod(hub,foot,.067,tone);
  ink.ball(foot,V(.203,.149,.143),side<0?0x57b8a5:0x85d4ab,{id:'motor'});
  const bound=.1*(1-ease(stride,.10,.26)+ease(stride,.72,.92));
  ink.ball(foot.clone().add(V(.067,.098,.106)),bound,0xffbb60,atp)
 }
}

function channelStep(ink,t){
 const gate=ease(t,.04,.119)*(1-ease(t,.314,.396));
 for(const side of [-1,1]){
  const x=channel+side*(.19+.19*gate);
  for(let i=0;i<4;i++){
   const p=V(x+.021*sin(i),flatHeight+.041*cos(i*4),-.167*i);
   ink.ball(p,V(.204,.46-.032*i,.17),0x5796cb,{id:'calcium'})
  }
 }
 for(let i=0;i<6;i++){
  const u=ease(t,.018+i*.022,.278+i*.019);
  const released=ease(u,.65,.99);
  const x=channel-(1.85-.24*(i%3))*released;
  const y=mix(3.61+.28*i,.21,Math.min(1,u*1.52))-.25*released*(i<3?0:1);
  ink.ball(V(x+.018*cos(i),y,-.09*i),.106*ease(t,.00,.04)*(1-ease(t,.39,.56)),calcium,{key:'calcium'})
 }
}

function dock(ink,f){
 const {t,gap,expand,open,flat}=f;
 const scale=(1-flat)*(1-ease(t,.5,.61));
 if(!scale)return;
 for(const side of [-1,1]){
  // Two bundles of SNARE helices bring the cytosolic leaflets together.
  const x=side*(.82+.31*open+.5*expand);
  const a=V(x+.175*side,flatHeight-.13,-.1);
  const b=V(x,flatHeight-gap-.27-.27*open,-.02);
  const joined=ease(t,.11,.32);
  for(let k=0;k<3;k++){
   let prev;
   for(let j=0;j<=9;j++){
    const u=j/9;
    const ang=k*tau/3+u*3.71;
    const p=a.clone().lerp(b,u);
    if(k===0)p.lerp(b,(1-joined)*.53*(1-u));
    else p.lerp(a,(1-joined)*.66*u);
    p.x+=.057*cos(ang);p.z+=.057*sin(ang);
    if(prev)ink.rod(p,prev,.041*scale,[0xf1a378,0xd46679,0xe29fb7][k]);
    prev=p
   }
  }
  if(side<0){
   b.x-=.33;
   ink.ball(b,.216*scale,0x62be9e,{id:'fusion'});
   ink.ball(b.clone().add(V(-.103,.09,.13)),.102*scale,0xffbc53,{key:'gtp'})
  }
 }
}

export function exocytosis(ui,parent,path,step,jump){
 const {glass}=ui,motor=step.key==='motor',signal=step.key==='calcium',plant=isMesophyll(ui.state.cell);
 const lipids=ink(parent,300,1),moving=ink(parent,120,2);
 const form=membranes(parent,lipids,motor,signal);
 if(motor)track(parent,plant);
 glass.bounds(4.84,0);
 parent.rotation.set(.16,-.043,-.021);
 const labels=[];
 const index=id=>path.steps.findIndex(s=>s.key===id);
 function annotate(){
  labels.length=0;
  function label(name,x,y,id){
   const node=id?mark(btn(name,()=>jump(index(id)),'enzyme-pin'),id===step.key):el('span','reservoir',name);
   ui.labels.append(node);labels.push([node,V(x,y,.23).applyQuaternion(parent.quaternion)])
  }
  if(motor){
   label('Везикула',0,2.77);label(plant?'Миозин':'Кинезин',2.99,-3.76,'motor');
   label(plant?'Актиновая нить':'Микротрубочка',-2.62,-3.76)
  }else{
   label('Внешняя среда',-2.76,2.75);
   label('Цитоплазма',2.92,-2.65);
   label('Rab и SNARE',-3.3,-.67,'fusion');
   if(signal)label('Канал Ca²⁺',3.31,-.67,'calcium')
  }
 }
 function paint(t){
  const frame=fusionFrame(t,motor);
  form(frame);
  moving.begin();
  for(let j=0;j<42;j++){
   const [x,y,z,f]=packet(frame,j);
   moving.ball(V(x,y,z),packetRadius(j)*f,j%3?0xffbe55:0xffe198)
  }
  if(motor){
   motorStep(moving,frame);
   if(labels[0])labels[0][1].set(frame.cx,2.77,.23).applyQuaternion(parent.quaternion)
  }
  else{dock(moving,frame);if(signal)channelStep(moving,t)}
  moving.end()
 }
 function status(t){
  if(motor)return 'Доставка груза';
  return t<.24?signal?'Вход Ca²⁺':'Подход к мембране':t<.32?'Стыковка':
   t<.5?'Открытие поры':t<.78?'Выход белков':'Общая мембрана'
 }
 function hit(x,y){return glass.hit(x,y,[moving.atoms,moving.rods])}
 return {paint,annotate,status,
  label(){for(const [node,p] of labels)placeMarker(glass,p,node)},
  pick(x,y){
   const pick=hit(x,y);
   if(pick?.key){ui.openMolecule(pick.key);return true}
   if(pick?.id){jump(index(pick.id));return true}
   return false
  },
  target(x,y){
   if(x==null)return;
   const id=hit(x,y)?.id;
   if(id)return index(id)
  },
  legend:motor?'Золотистые частицы внутри — белковый груз':'Бирюзовый слой обращён в просвет пузырька и во внешнюю среду'
 }
}
