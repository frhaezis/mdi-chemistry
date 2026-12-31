import {V,tau,ink} from './widgets.js';
import {T,random,emit,mesh,ball,along,rotation,pick} from './geometry.js';
import {clip,leaf} from './spectrum.js';

// A cut through the grass leaf, with lobed cells rather than separate
// palisade and spongy strata. Both epidermal layers run along the blade.
function skin(size,lobes){
 const geometry=new T.SphereGeometry(1,36,22),a=geometry.attributes.position;
 const round=x=>Math.sign(x)*Math.abs(x)**(lobes?.78:.49);
 for(let i=0;i<a.count;i++){
  const x=round(a.getX(i)),y=round(a.getY(i)),z=round(a.getZ(i));
  const k=lobes?1+.13*Math.cos(9*x+z*.3):1;
  a.setXYZ(i,x*size.x,(y*k+.036*Math.sin(z*4))*size.y,z*k*size.z)
 }
 geometry.computeVertexNormals();return geometry
}
function film(group,shape,point,tint,alpha,k=1){
 const obj=mesh(group,shape,tint,alpha,{shininess:85,specular:0x9fe5d6,side:T.FrontSide});
 obj.position.copy(point);obj.scale.setScalar(k);
 return obj
}
export function tissue(api,params){
 const s=api.s,container=s.group,randomNumber=random(1002);
 s.bounds(2.62,0);
 const membranes=[],spray=[],volume=[];
 const sheet=skin(V(.46,.20,1),false);
 for(const side of [-1,1])for(let i=-3;i<=3;i++){
  const p=V(.925*i,side*1.516+.027*Math.sin(i*3),-.12);
  film(container,sheet,p,0xa8cf88,.42);
  film(container,sheet,p,0xd3ee9e,.22,1.04)
 }
 for(const side of [-1,1]){
  const m=mesh(container,new T.BoxGeometry(6.48,.045,2.1),0xb3c679,.51);
  m.position.set(0,side*1.741,-.12)
 }
 const membrane=skin(V(.75,.40,.48),true);
 const plastids=ink(container,1650,1);
 plastids.begin();
 for(let depth=0;depth<2;depth++)for(let row=0;row<3;row++)for(let i=0;i<4;i++){
  const x=-2.32+i*1.55+.18*Math.sin(i*53+row*2.7),y=(row-1)*.86+.06*wave(i*3+row),z=.36-depth*.99;
  const p=V(x,y,z);
  const tilt=.095*Math.cos(i*13.4+row*17);
  for(const [color,alpha,k] of [[0x589762,.31,1],[0xadf395,.29,1.035],[0x74d4c9,.2,1.092]]){
   const o=film(container,membrane,p,color,alpha,k);
   o.rotation.z=tilt;
   if(k>1.08)membranes.push(o)
  }
  for(let n=0;n<21;n++){
   const a=tau*n/21,t=Math.sin(a),q=Math.cos(a);
   const v=V(.638*q,.32*t*(1+.11*wave(6*q)),.23*(randomNumber()-.4));
   v.x+=.025*randomNumber();v.applyAxisAngle(V(0,0,1),tilt).add(p);
   const quat=rotation(.2+randomNumber()*.3,.13,a+Math.PI*.5);
   plastids.ball(v,V(.097,.054,.072),randomNumber()<.5?0x5ca04e:0x74c362,'pigment',quat);
   plastids.rod(v.clone().add(V(-.044,0,0).applyQuaternion(quat)),v.clone().add(V(.048,0,0).applyQuaternion(quat)),.018,0xa7dd65)
  }
 }
 plastids.end();
 const liquid=mesh(container,new T.BoxGeometry(6.57,2.7,1.99),0x6abcec,.02);
 liquid.position.set(0,0,-.12);volume.push(liquid);
 for(let i=0;i<12;i++){
  const r=.052+.13*randomNumber();
  spray.push(ball(container,V(-3+randomNumber()*6,1.76,randomNumber()*1.7-.85),V(r,r*.85,r),0x9cf7ff,.72,{shininess:96,specular:0xffffff}))
 }
 const lines=new T.Group();container.add(lines);
 const beam=emit(container,0xffebad,.065);
 const n=36,faint=ink(lines,n*10,1),bright=ink(lines,60,2);
 let paths=[],marker,active=null;
 function wave(x){return Math.sin(x*Math.PI)}
 function refresh(){
  const o=params(),{w,single,index}=o;
  const R=leaf(w,o);
  const color=new T.Color(w<490?0x77bfff:w<579?0xc2ff8a:w<625?0xffcc75:w<750?0xff736b:0xff9fca);
  const v=clip(o.water);
  membranes.forEach(m=>{m.material.opacity=.06+v*.28;m.scale.setScalar(1.038+.055*v)});
  volume.forEach(m=>m.material.opacity=.015+.34*o.fill);
  spray.forEach((m,i)=>m.visible=i<o.dew*12);
  const rnd=random(42);paths=[];
  for(let i=0;i<n;i++){
   const x=(i+.5)/n*5.4-2.7,offset=(rnd()-.5)*.24;
   const route=[V(x-.42+offset,2.6,.94),V(x,1.74,.94)];
   const r=((i*23+7)%n+.5)/n;
   const dest=r<R.R?'К камере':r<R.R+R.T?'Сквозь лист':'Поглощение';
   const length=dest==='Поглощение'?1:rnd()>.5?4:3;
   let t=x;
   for(let j=0;j<length;j++){
    t=clip(t+(rnd()-.47)*(.3+R.contrast)*.78,-3.04,3.04);
    route.push(V(t,1.14-j*(dest==='К камере'?.52:.7)+.21*offset,.97+.045*rnd()))
   }
   if(dest!=='Поглощение'){
    const side=dest==='К камере'?1:-1;
    route.push(V(t+.2*side,side*1.72,.97),V(t+.62*side,side*2.6,.97))
   }else{
    const j=Math.round(clip((t+2.32)/1.55,0,3));
    route.push(V(-2.32+1.55*j+.18*Math.sin(j*53+5.4),1.14,.55))
   }
   paths.push({route,dest,index:i})
  }
  const chosen=paths[index];
  for(const brush of [faint,bright])brush.begin();
  for(const item of paths){
   const focus=item.index===index,ink=focus?bright:faint;
   const pts=item.route;
   for(let j=0;j<pts.length;j++){
    if(j)ink.rod(pts[j-1],pts[j],focus?.021:.008,color,item.index);
    if(j&&j<pts.length-1)ink.ball(pts[j],focus?.048:.014,color,item.index)
   }
  }
  faint.end();bright.end();
  for(const brush of [faint,bright])for(const mesh of [brush.atoms,brush.rods]){
   mesh.material.emissive.copy(color).multiplyScalar(brush===bright?.88:.5);
   if(brush===faint){
    mesh.material.transparent=true;mesh.material.opacity=single?.09:.52;mesh.material.depthWrite=false
   }
  }
  active=chosen;
  if(marker)marker.textContent=chosen.dest;
  beam.position.copy(along(chosen.route,(api.time/5+.33)%1));s.redraw();
  return chosen.dest
 }
 return {
  refresh,
  annotate(){
   marker=api.tag(active.dest,()=>active.route.at(-1).clone().add(V(0,.15,0)),null,'hot');
   const at=(w)=>{api.config.w=w;api.refresh()};
   api.tag('Вода · 970',V(-2.45,1.51,1.08),()=>at(970),'plain');
   api.tag('Стенка · 800',V(2,-.91,1.01),()=>at(800),'plain');
   api.tag('Chl a · 670',V(-2,-.41,1.01),()=>at(670))
  },
  tick(dt,t){
   beam.position.copy(along(active.route,(t/5+.33)%1));return true
  },
  hit(x,y){
   const key=pick(s,x,y,bright,faint,plastids);
   if(key!=null)return key;
   const ray=new T.Raycaster();
   ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},s.camera);
   if(ray.intersectObjects(spray.filter(o=>o.visible),false).length)return 'water';
   if(ray.intersectObjects(membranes,false).length)return 'wall'
  }
 }
}
