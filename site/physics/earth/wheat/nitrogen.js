import {V,btn,text,readout,hint,sub,box,note,switcher,lineName} from './widgets.js';
import {T,bundle,ball,tube} from './geometry.js';
import {axes,fmt,pct,mint,gold,lilac,clamp,trace,cursor} from './plot.js';
import {record,canopy,panel as genotypes} from './trials.js';
import {mean} from './numerics.js';
import {cluster,blade,bend,stalk} from './botany.js';
import {chromatid} from './inheritance.js';
// Schematic contrast for the published NAM-B1 example. The synthetic
// panel is never assigned this published allele from a reflectance value.
export function nitrogen(api){
 const {s,panel,session,config:c}=api;
 const cfg=c.nitrogen??={day:24,level:0};
 const vegetation=cluster(s.group),locus=cluster(s.group);
 bundle(vegetation,660,b=>{
  for(const x of [-2.7,2.7]){
   const p=V(x,-3.04,0);
   stalk(b,p,1.98,3.98,0,0x899f32,0xc3b151);
   for(const sign of [-1,1])stalk(b,p,1.38,3.21,sign*.205,0x91944e,0xc5ac5c)
  }
 });
 const blades=[-2.7,2.7].map(x=>Array.from({length:5},(_,i)=>{
  const o=blade(vegetation);
  bend(o,V(x,-2.36+.56*i,.27),2.33,V(i%2?-1:1,0,.03),.62,1.38,.29,.198);return o
 }));
 const markers=Array.from({length:16},()=>ball(vegetation,V(),.071,0xf987e6));
 const grains=[-2.7,2.7].map(x=>Array.from({length:12},(_,i)=>{
  const y=1.09+i*.122,side=i%2?1:-1;
  const grain=ball(vegetation,V(x+.08*side+.04*(y-.94),y,.127),.06,0xd18acb);
  grain.rotation.z=-side*.39-.04;
  return grain
 }));
 bundle(locus,272,b=>{
  for(const k of [-1,1])chromatid(b,V(-4.27,.1,0),2.85,k,0xe6a953,'6BS');
  b.ball(V(-4.78,1.63,.32),.318,0x85eecd);
  b.rod(V(-4.46,1.63,.32),V(-1.72,1.25,0),.023,0x92b0bc);
  b.rod(V(-1.72,1.25,0),V(5.47,1.25,0),.057,0x92b0bc);
  b.rod(V(-1.44,.96,0),V(-1.44,1.54,0),.116,0x76adf9);
  for(let i=0;i<3;i++){
   const p=V(1.07+i*1.48,1.25,0);
   b.rod(p,p.clone().add(V(.85,0,0)),.19,0x76dbaa)
  }
 });
 const ribbon=Array.from({length:90},(_,i)=>V(1.84+Math.cos(i*.576)*(.53+.33*Math.cos(i*.27))+.98*Math.cos(i*.071),-1.42+.37*Math.sin(i*.576)+.6*Math.sin(i*.177),.43*Math.sin(i*.22)));
 tube(locus,ribbon,.086,0x62baa7);
 let graph,read,bar;
 function pool(day,k){
  const green=1/(1+Math.exp((day-(k?20:30))*.174));
  return {green,moved:(1-green)*(k?.85:.64)}
 }
 function display(t){
  cfg.day=t;
  vegetation.visible=cfg.level===0;locus.visible=!vegetation.visible;
  for(let k=0;k<2;k++){
   const {green,moved}=pool(t,k);
   blades[k].forEach((o,j)=>o.material.color.setHex(0x639f3e).lerp(new T.Color(0xdc9927),clamp(1-green+.046*(2-j))));
   for(const grain of grains[k]){
    const r=.009+.071*moved;
    grain.scale.set(r,1.72*r,r)
   }
   for(let j=0;j<8;j++){
    const dot=markers[k*8+j];
    dot.visible=j<Math.round(9*moved);
    dot.position.set((k?2.7:-2.7)+.048*Math.sin(j+t),-1.86+3.22*((j*.17+t*.09)%1),.19)
   }
  }
  if(cfg.level===0){
   read(...[0,1].map(k=>pct(pool(t,k).green)));graph.paint();bar(t)
  }
  s.redraw()
 }
 s.frame(12.71,7.99);
 function openStory(){
  const data=genotypes.map(({id})=>{
   const reps=[0,1,2].map(j=>record(id,j,session.irrigated));
   return {id,green:mean(reps.map(r=>canopy(r,r.heading+29).green)),protein:mean(reps.map(r=>r.protein)),y:mean(reps.map(r=>r.yieldT))}
  });
  const greenest=data.slice().sort((a,b)=>b.green-a.green)[0];
  const alternative=data.slice().filter(r=>r.green<greenest.green*.69).sort((a,b)=>(b.protein+.63*b.y)-(a.protein+.63*a.y))[0];
  const answer=note('Кого потеряем, если отбирать только зелёные растения?',text('Пример из учебного поля в сезоне 2. Сравнение на 29-й день после колошения.'));
  for(const r of [greenest,alternative]){
   if(!r)continue;
   answer.append(hint(lineName(r.id)+' · зелёная доля '+pct(r.green)+' · белок '+pct(r.protein/100,1)+' · '+fmt(r.y)+' т/га.'))
  }
  if(alternative)answer.append(btn('Сравнить на поле',()=>{
   session.line=greenest.id;session.day=139;session.phase=true;session.trait='NDVI';
   const field=session.blocks.field??={};field.compare=alternative.id;api.go('field',3)
  },'lesson-link'));
  return answer
 }
 return {
  title:'Почему лист пожелтел',
  build(){
   s.frame(12.71,7.99);
   panel.append(switcher(['Лист и колос','6BS'],cfg.level,k=>{cfg.level=k;api.refresh()}),
    sub('Дикая двузернянка · NAM-B1'));
   if(!cfg.level){
    api.tag('Позднее старение',V(-2.74,-3.48,.24));api.tag('Раннее старение',V(2.74,-3.48,.24));
    panel.append(text('Функциональный аллель NAM-B1 может ускорить старение. Азот уходит из листа к зерновке. В зерне могут увеличиться содержание белка, цинка и железа.'));
    read=readout(panel,[['Зелёная доля слева'],['Справа']]);
    api.legend(['Позднее',mint],['Раннее',gold],['Азот',lilac]);
    panel.append(hint('Два условных хода старения. Измените день налива. Розовые метки показывают ремобилизацию без количественного прогноза.'));
    api.next('От 6BS к белку',()=>{cfg.level=1;api.refresh()});
    const range=Array.from({length:49},(_,i)=>i);
    graph=api.graph({name:'Доля зелёной ткани после колошения',draw(g,w,h){
     const {x,y,value,top,bottom}=axes(g,w,h,{x0:0,x1:48,xticks:[0,12,24,36,48],title:'Зелёная доля',legend:'Дней после колошения'});
     for(let k=0;k<2;k++)trace(g,range,x,a=>y(pool(a,k).green),k?gold:mint);
     cursor(g,x(cfg.day),top,bottom);return px=>value(px)
    },change:u=>{api.stop();display(u)}});
    bar=api.scrub('Налив',48,cfg.day,display,k=>Math.round(k)+' дн.',.1)
   }else{
    api.tag('6BS',V(-4.18,3.04,.34));
    api.tag('Xuhw89',V(-1.25,2.13,0));api.tag('Gpc-B1',V(3.21,2.13,0));
    api.tag('NAM-B1',V(2.13,-2.93,0));
    panel.append(text('На коротком плече 6B находится локус Gpc-B1. Ген NAM-B1 кодирует транскрипционный фактор семейства NAC. Он регулирует старение и перенос питательных веществ.'),
     box(sub('Ген и маркер'),hint('Xuhw89 — сцепленный маркер. Рекомбинация может разделить маркер и полезный аллель. Важна проверка на своём материале.')),
     hint('Схема гена и условная лента белка. Этот опубликованный пример не связан с учебным пиком GWAS или ассоциацией SNP40908 на 7A.'));
    api.caption('Xuhw89 · сцепление с локусом Gpc-B1')
   }
   panel.append(openStory());
   api.link('Метка ¹⁵N в зерновке',()=>{
    const season=session.blocks.season??={};season.label='N';season.fill=.49;api.go('season',4)
   });
   api.link('К двузернянке',()=>api.go('ear',1));
   display(cfg.day)
  },
  tick(dt){if(cfg.level)return false;display((cfg.day+dt*2.39)%48);return true},
  out(){if(cfg.level){cfg.level=0;api.refresh();return true}},
  advance(){cfg.level=1;api.refresh()},
  reset(){cfg.level=0;cfg.day=24}
 }
}
