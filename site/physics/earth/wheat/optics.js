import {btn,el,row,hint,range,switcher,readout,note,plotId} from './widgets.js';
import {axes,cursor,trace,label,pct,fmt,clamp,mint,peach,muted} from './plot.js';
import {leaf,indexValue,mechanism} from './spectrum.js';
import {sample} from './trials.js';
import {camera} from './camera.js';
import {tissue} from './leaf-section.js';

const wavelengths=[450,531,550,570,670,715,800,900,970];
const keys=Array.from({length:301},(_,i)=>400+i*2);
function spectrum(api,selected,change,grid,other){
 const cfg=api.config;
 return api.graph({
  name:'Спектр отражения. Выберите длину волны от 400 до 1000 нм',
  key:n=>change(clamp(cfg.w+n,400,1000)),
  draw(g,w,h){
   const read=selected(),x=cfg.w;
   const data=grid?.()??keys;
   const full=w>493;
   const {x:X,y:Y,value,top,bottom}=axes(g,w,h,{x0:400,x1:1000,y1:1,yticks:h>120?[0,.25,.5,.75,1]:[0,.5,1],
    yLabel:v=>Math.round(v*100)+'',xticks:full?[400,450,531,570,670,750,800,900,970,1000]:[400,550,670,800,900,1000],
    title:'R, %',legend:(other?'Воздух  ·  ':'')+fmt(x,x%1?1:0)+' нм    '+pct(read(x),1),right:20});
   const gradient=g.createLinearGradient(X(400),0,X(1000),0);
   for(const [wavelength,c] of [[400,'#6952e3'],[450,'#4e8df0'],[500,'#41e9ed'],[545,'#8be57d'],[580,'#fadb5e'],[630,'#fb7245'],[690,'#ed5a66'],[770,'#af6783'],[1000,'#67658c']])
    gradient.addColorStop((wavelength-400)/600,c);
   g.fillStyle=gradient;g.fillRect(X(400),bottom-4,X(1000)-X(400),4);
   const y=f=>v=>Y(f(v));
   if(other)trace(g,data,X,y(other),muted,1.3);
   trace(g,data,X,y(read),mint,h>130?2.45:1.75);
   cursor(g,X(x),top,bottom,Y(read(x)),peach);
   if(full&&h>130){
    for(const [k,name] of [[450,'Пигменты'],[672,'Chl a'],[801,'NIR'],[965,'H₂O']])
     label(g,name,X(k),Y(.84),muted,11,'center')
   }
   return px=>Math.round(value(px))
  },change
 })
}
export function experiment(api){
 const {config:c,panel,session}=api;
 if(c.w==null)Object.assign(c,{w:800,fill:0,dew:0,hydration:1,chlScale:1,b:1,carScale:1,index:14,single:false});
 const {q}=sample(session);
 const params=()=>({...q,water:q.water*c.hydration,chl:q.chl*c.chlScale,car:q.car*c.carScale,...c,zea:session.conditions.zea??q.zea});
 function section(tab){
  c.w=Math.round(c.w);
  const scene=tissue(api,params);
  let stats,location,description,readoutW,sliders=[],caption,compare,graph,current,entry;
  function show(){
   const p=params(),v=leaf(c.w,p),R=n=>leaf(n,p).R;
   current=scene.refresh();
   const [name,explain]=mechanism(c.w);
   location.textContent=name;description.textContent=explain;
   if(c.single)caption.textContent='Луч '+(c.index+1)+' · '+current;
   else caption.textContent='Ансамбль · R + T + A = 100 %';
   stats(pct(v.R,1),pct(v.T,1),pct(v.A,1),fmt(indexValue('NDVI',R),3));
   if(compare){
    const ref=w=>leaf(w,{...p,fill:0}).R;
    compare.textContent='При воздухе в полостях R₈₀₀ = '+pct(ref(800),1)+', NDVI = '+fmt(indexValue('NDVI',ref),3)+'.'
   }
   entry.textContent=c.w<700?'К антенне ФСII':'К камере HSI';
   for(const b of sliders)b.setAttribute('aria-pressed',String(+b.dataset.nm===c.w));
   readoutW(c.w);graph.paint()
  }
  function change(w){c.w=w;show()}
  function antenna(){
   const pigment=c.w<490?'LUT':c.w<600?'XAT':c.w<657?'CHL':'CLA';
   api.go('systems',0,{pigment,fromNm:c.w<700?c.w:null})
  }
  function follow(which){
   if(which==='pigment'){
    if(c.w>=700)change(670);
    return antenna()
   }
   if(which==='wall'){change(800);return}
   if(which==='water'){change(970);return}
   if(typeof which==='number'){c.index=which;c.single=true;api.refresh()}
  }
  function build(){
   sliders=[];
   const nm=row();
   for(const w of wavelengths){
    const step=btn(String(w),()=>change(w));step.dataset.nm=w;
    sliders.push(step);nm.append(step)
   }
   const focus=el('div','lesson-box');
   location=el('div','lesson-sub');description=hint('');
   focus.append(location,description);
   panel.append(switcher(['Ансамбль','Один луч'],+c.single,n=>{c.single=!!n;api.refresh()}));
   caption=el('p','w-muted');panel.append(caption);
   if(c.single)panel.append(row(btn('Другой луч',()=>{c.index=(c.index+1)%36;show()}),api.labelsToggle()));
   stats=readout(panel,[['Отражение R'],['Пропускание T'],['Поглощение A'],['NDVI']]);
   if(tab===1){
    compare=hint('');
    panel.append(range('Вода в полостях',0,100,100*c.fill,1,n=>{c.fill=n*.01;show()},n=>n+' %'),
     range('Влажность стенки',0,200,c.hydration*100,1,n=>{c.hydration=n*.01;show()},n=>n+' %'),
     range('Роса на кутикуле',0,100,c.dew*100,1,n=>{c.dew=n*.01;show()},n=>n+' %'),
     row(btn('Вернуть воздух',()=>{c.fill=0;api.refresh()}),btn('Заполнить водой',()=>{c.fill=1;api.refresh()})),
     compare,hint('Сравните 800 и 970 нм. Влажная стенка и заполненные полости различаются по оптическому контрасту.'))
   }
   panel.append(focus,nm);
   entry=btn('',()=>c.w<700?antenna():api.change(2),'lesson-cta');
   panel.append(entry);
   const ctl=(label,key)=>range(label,0,180,100*c[key],1,n=>{c[key]=n/100;show()},n=>n+' %');
   panel.append(note('Концентрации пигментов',hint('Относительно выбранного образца.'),ctl('Хлорофиллы','chlScale'),ctl('Доля Chl b','b'),ctl('Каротиноиды','carScale')),
    hint('У пшеницы лопастные клетки мезофилла. Касание луча выделяет его, касание хлоропласта открывает антенну. Розовый за 750 нм обозначает невидимый ближний ИК.'));
   api.link('Объёмный хлоропласт',()=>api.open({part:'chloroplast'}));
   api.link('Лист в опыте PAM',()=>api.go('stress',0));
   scene.refresh();scene.annotate();
   readoutW=api.scrub('Длина волны',1000,c.w,change,n=>n+' нм',1,400);
   graph=spectrum(api,()=>w=>leaf(w,params()).R,change,null,tab===1?w=>leaf(w,{...params(),fill:0}).R:null);
   show()
  }
  return {title:tab===0?'Свет в мезофилле':'Воздух и вода',build,tick:scene.tick,
   pick(x,y){follow(scene.hit(x,y))},advance(){c.w<700?antenna():api.change(2)},
   reset(){Object.assign(c,{fill:0,dew:0,b:1,chlScale:1,carScale:1,hydration:1,single:false,w:800})}}
 }
 return {tabs:['Срез','Межклетники','Камера HSI'],
  get subtitle(){return api.chapter===2&&session.cube&&session.useCube!==false?'Свой куб · ENVI':plotId(session)+' · Модель'},
  scene:n=>n===2?camera(api,params,(...args)=>spectrum(api,...args)):section(n),
  note:'Двухпотоковая модель слоя в диапазоне 400–1000 нм. Условные полосы поглощения и геометрия ткани. Лучи иллюстрируют доли энергии. На графике пунктирный курсор можно двигать. Для своего куба используются только доступные каналы. Срез и полевой опыт остаются модельными.',
  sources:[['Gausman и др. · Оптика межклетников','https://opg.optica.org/ao/abstract.cfm?uri=ao-13-1-109'],['Sentinel-2 · Спектральные каналы','https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/UserGuides/Sentinel2BandsComposites.html']]}
}
