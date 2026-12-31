import {T,bundle,ball,rod,mesh,emit,rotation} from './geometry.js';
import {V} from './widgets.js';
import {cluster} from './botany.js';
import {plots,plotFor,seed} from './trials.js';
import {highlighted,xy,extent,cameraGeometry} from './spatial.js';
import {clamp} from './plot.js';

const perM=.085;
const toWorld=(x,y,h=0)=>V((x-extent[0]/2)*perM,(extent[1]/2-y)*perM,h*perM);
function box(parent,p,dims,tint){
 const m=mesh(parent,new T.BoxGeometry(...dims),tint);m.position.copy(p);return m
}
function drone(parent){
 const air=cluster(parent);
 ball(air,V(),V(.41,.19,.148),0xc7d7e8);
 const gimbal=cluster(air,0,0,-.17),legs=[];
 ball(air,V(.19,0,-.015),V(.31,.179,.124),0x466384);
 const camera=mesh(gimbal,new T.CylinderGeometry(.112,.119,.162,24),0x1e364c);
 camera.rotation.x=Math.PI/2;
 ball(gimbal,V(0,0,-.082),V(.079,.079,.024),0x649fc3);
 for(const sign of [-1,1])for(const side of [-1,1]){
  const p=V(.51*sign,.41*side,.06);
  rod(air,V(.143*sign,0,0),p,.051,0x263e58);
  rod(air,p,p.clone().add(V(0,0,.117)),.075,0x6a8297);
  const blade=ball(air,p.clone().add(V(0,0,.135)),V(.322,.05,.014),0x426585);
  blade.rotation.z=.92*sign*side;legs.push(blade);
  ball(air,p.clone().add(V(0,0,.157)),.037,sign>0?0xeb7057:0x5ae2d4);
  mesh(air,new T.CircleGeometry(.33,32),0x86bbdb,.17).position.copy(p).z+=.147
 }
 return {air,gimbal,legs}
}
function rover(parent){
 const cart=cluster(parent),platform=cluster(cart,0,0,1.02);
 box(platform,V(0,0,.36),[1.16,.52,.085],0xd0e1e3);
 box(platform,V(.27,0,.48),[.47,.37,.22],0xe8a056);
 box(platform,V(-.18,0,.21),[.33,.27,.25],0x526e92);
 const legs=[];
 for(const sign of [-1,1]){
  box(cart,V(sign*.56,0,.76),[.075,.079,1.26],0x9caec2);
  box(cart,V(sign*.56,0,.17),[.074,.96,.08],0xaebed1);
  for(const s of [-1,1]){
   const p=V(sign*.561,s*.414,.161);
   const wheel=mesh(cart,new T.CylinderGeometry(.159,.159,.112,22),0x263542);
   wheel.rotation.z=Math.PI/2;wheel.position.copy(p);
   ball(cart,p,V(.069,.09,.09),0xb6c4df);legs.push(wheel)
  }
 }
 return {air:cart,gimbal:platform,legs}
}
export function tint(item,view){
 if(view==='RGB')return item.rgb;
 const v=view==='Высота'?clamp((item.crop.plantHeight-.25)/.89):
  view==='NDVI'?clamp((item.crop.at('NDVI')-.32)/.5):
  view==='NDRE'?clamp((item.crop.at('NDRE')+.03)/.57):
  view==='Полегание'?clamp(item.rec.lodged):
  clamp((item.crop.at('PRI')+.12)/.12);
 const low=[.7,.32,.205],middle=[.87,.78,.39],high=[.05,.48,.41];
 return low.map((x,j)=>v<.5?x*(1-2*v)+middle[j]*2*v:middle[j]*(2-2*v)+high[j]*(2*v-1))
}
export function rgb(item,view,k=1){
 return 'rgb('+tint(item,view).map(x=>Math.round(255*clamp(x*k))).join(',')+')'
}
function plotTexture(){
 const canvas=document.createElement('canvas');
 canvas.width=104;canvas.height=148;
 const g=canvas.getContext('2d'),rng=seed(71112);
 g.fillStyle='#dededb';g.fillRect(0,0,104,148);
 for(let i=0;i<11;i++){
  const start=i*9.5+4;
  g.fillStyle='#868478';g.fillRect(start-3,0,2.1,148);
  for(let n=0;n<230;n++){
   const a=start+8*(rng()-.5),b=148*rng(),v=151+104*rng();
   g.strokeStyle='rgb('+v+','+v+','+v+')';g.lineWidth=.5+rng()*1.7;
   g.beginPath();g.moveTo(a,b);g.lineTo(a+rng()*5-2,b+rng()*8);g.stroke()
  }
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex
}
export function flight(api,ground=false){
 const {s,session,config:c}=api;
 const cfg=c.platform;
 const root=cluster(s.group,0,-.76,0);root.rotation.x=-.98;root.rotation.z=-.42;
 const {air,gimbal,legs}=ground?rover(root):drone(root);
 if(ground)air.scale.setScalar(.397);
 s.frame(14.86,9.81);
 const geometry=new T.BoxGeometry(1,1,1);
 const land=box(root,V(0,0,-.1),[10.81,8.75,.194],0x8c6b41);
 const plotsMesh=new T.InstancedMesh(geometry,new T.MeshPhongMaterial({map:plotTexture(),shininess:3}),plots.length);
 root.add(plotsMesh);
 const outline=bundle(root,36,()=>{});
 const area=mesh(root,new T.PlaneGeometry(1,1),0x65cff1,.16);
 const shadow=mesh(root,new T.CircleGeometry(.56,16),0x151840,.42);
 const point=emit(root,0xffd061,.065);
 const bars=bundle(root,200,()=>{});
 const stalks=ground?bundle(root,4100,()=>{}):null;
 const tmp=new T.Object3D();
 const color=new T.Color();
 let focus,items,target;
 const inDetail=()=>ground?cfg.near!==false:cfg.nearAir;
 const world=p=>toWorld(...xy(p)).add(V(0,0,.081+items[p.slot].crop.plantHeight*.206));
 function stand(){
  if(!stalks)return;
  stalks.begin();
  if(inDetail())for(const item of items){
   const {p,rec,crop}=item;
   if(Math.abs(p.x-focus.x)>2||Math.abs(p.y-focus.y)>2)continue;
   const rng=seed(116+p.slot),base=world(p);
   const lodged=rec.lodged*clamp((crop.age-8)/28);
   for(let i=0;i<78;i++){
    const side=i%2?1:-1;
    const x=(i%6-2.5)*.056+.014*(rng()-.5),y=(Math.floor(i/6)-6)*.045+.02*(rng()-.5);
    if(rng()>crop.growth)continue;
    const z=.012+.063*crop.growth*rng();
    const start=base.clone().add(V(x,y,-.021)),end=start.clone().add(V(.078*lodged,.01,z));
    stalks.rod(start,end,.0029,0x829040);
    const leaf=start.clone().lerp(end,.58);
    stalks.ball(leaf,V(.004,.006,.034),crop.green>.55?0x9cb748:0xc2a242,null,rotation(.41,side*.93));
    if(crop.age>=0){
     const q=rotation(.21,.91*lodged+.15*side);
     stalks.ball(end,V(.007,.007,.016),crop.green>.76?0xc0c365:0xe9be60,null,q);
     stalks.rod(end,end.clone().add(V(0,0,.032).applyQuaternion(q)),.001,0xf2da90)
    }
   }
  }
  stalks.end()
 }
 function repaint(data){
  items=data;
  focus=plotFor(session);
  land.material.color.setHex(ground&&inDetail()?0x463628:0x8c6b41);
  for(const item of data){
   const {p,crop}=item;
   const h=.058+crop.plantHeight*.206;
   tmp.position.copy(toWorld(...xy(p)));tmp.position.z=h*.5;
   tmp.scale.set(.34,.61,h);tmp.updateMatrix();
   plotsMesh.setMatrixAt(p.slot,tmp.matrix);
   const shade=highlighted(session,p.line)?1.21:session.allele||session.group?.length?.52:1;
   color.setRGB(...tint(item,cfg.view)).convertSRGBToLinear().multiplyScalar(shade);
   if(ground&&inDetail()){
    const r=Math.hypot((p.x-focus.x)*.77,p.y-focus.y);
    color.multiplyScalar(.127+.52*Math.exp(-.6*r*r))
   }
   plotsMesh.setColorAt(p.slot,color);
  }
  plotsMesh.instanceColor.needsUpdate=true;plotsMesh.instanceMatrix.needsUpdate=true;plotsMesh.boundingSphere=null;
  stand();
  bars.begin();
  for(const p of plots){
   if(!highlighted(session,p.line)&&p!==focus)continue;
   const pos=toWorld(...xy(p));pos.z=.078+items[p.slot].crop.plantHeight*.206;
   if(p===focus||!session.group&&!session.allele){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>pos.clone().add(V(.19*x,.331*y,0)));
    for(let i=0;i<4;i++)bars.rod(corners[i],corners[(i+1)%4],.018,p===focus?0xffdb79:0x63efd0)
   }else bars.ball(pos,.066,0x7af8e3)
  }
  bars.end();update(null,0,true)
 }
 function update(next,u=0,frame=false){
  const center=world(focus);
  point.position.copy(center);point.visible=!ground||!inDetail();
  if(next)center.lerp(world(next),u);
  const geo=cameraGeometry(cfg.h,cfg.tilt),heading=cfg.azimuth*Math.PI/180;
  const offset=V(Math.cos(heading),Math.sin(heading),0);
  const sensor=ground?center.clone():center.clone().addScaledVector(offset,-geo.center*perM);
  if(ground)sensor.z=.006;
  if(!ground)sensor.z+=cfg.h*perM;
  air.position.copy(sensor);
  if(!ground){
   air.rotation.z=heading;
   gimbal.rotation.y=-cfg.tilt*Math.PI/180;
   shadow.position.copy(sensor);shadow.position.z=.29;
   shadow.position.addScaledVector(V(.52,-.72,0),.035*cfg.h*Math.tan(cfg.sun*Math.PI/180))
  }else shadow.visible=false;
  const footprint=ground?[.28,.49]:[(geo.far-geo.near)*perM,geo.swath*perM];
  area.position.copy(center);
  if(!ground)area.position.addScaledVector(offset,((geo.near+geo.far)/2-geo.center)*perM);
  area.position.z=ground?center.z+.078:.37;
  area.scale.set(...footprint,1);
  area.rotation.z=ground?0:heading;
  const lens=air.position.clone();lens.z+=ground?.47:-.198;
  outline.begin();
  for(const sign of [-1,1])for(const side of [-1,1]){
   const corner=V(sign*area.scale.x/2,side*area.scale.y/2,0).applyAxisAngle(V(0,0,1),area.rotation.z).add(area.position);
   outline.rod(lens,corner,.008,0x80e5eb)
  }
  root.updateMatrix();
  if(inDetail()){
   target=air.position.clone().lerp(center,.46).applyMatrix4(root.matrix);
   if(ground)target.y+=.23;
   const zoom=ground?5.08:Math.min(3.9,6.42/Math.max(1.69,center.distanceTo(sensor)));
   s.focus(target,zoom)
  }else if(target||frame){
   // Keep the aircraft in view even with a steep oblique camera and
   // the outermost plot selected. The crop footprint stays in metres.
   const view=air.position.clone().applyMatrix4(root.matrix);
   const excess=Math.max(0,Math.abs(view.x)-5.9,Math.abs(view.y)-3.36);
   target=excess?view.multiplyScalar(Math.min(.51,excess*.132)):null;
   s.focus(target,1/(1+excess*.087))
  }
  outline.end();s.redraw()
 }
 return {repaint,update,
  spin(t){
   if(!ground)for(const [i,b] of legs.entries())b.rotation.z=(i%2?1:-1)*t*23
  },
  pick(x,y){
   const ray=new T.Raycaster();
   ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),s.camera);
   const [hit]=ray.intersectObject(plotsMesh);
   return hit?plots[hit.instanceId]:null
  },
  center(){return point.position.clone().applyMatrix4(root.matrix).add(V(0,ground&&inDetail()?-.63:-.6,0))},
  instrument(){return air.position.clone().applyMatrix4(root.matrix).add(V(0,ground&&inDetail()?.92:.78,0))},
  inDetail,
  toggle(){if(ground)cfg.near=!inDetail();else cfg.nearAir=!inDetail();repaint(items)}
 }
}
