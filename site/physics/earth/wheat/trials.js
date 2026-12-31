// Entirely synthetic trial, with separate genotype & measurement streams.
// Trial year 3 is held out. No genotype is recovered from a reflectance value.
import {clip,leaf,indexValue} from './spectrum.js';
export const traits=['NDVI','NDRE','PRI','WBI','PSRI','SIPI'];
export const chromosomes=Array.from({length:21},(_,i)=>(1+Math.floor(i/3))+'ABD'[i%3]);
export const perChr=19;
export const markers=chromosomes.flatMap((chr,j)=>Array.from({length:perChr},(_,i)=>({
 id:j*perChr+i,chr,cm:4+i*5,mb:12+i*29+(j*13%18),name:'М'+chr+'–'+String(i+1).padStart(2,'0')
})));
export const focusMarker=markers.find(m=>m.chr==='3B'&&m.cm===49).id;
const earlyMarker=markers.find(m=>m.chr==='2D'&&m.cm===34).id;
export const width=24,height=12,dx=5.2,dy=8.4,nLines=96;
export function seed(initial){
 let x=initial|0;
 return ()=>{
  x=(Math.imul(x,1664525)+1013904223)|0;
  let v=x;v=Math.imul(v^v>>>16,0x21f0aaad);v=Math.imul(v^v>>>15,0x735a2d97);
  return ((v^v>>>15)>>>0)/4294967296
 }
}
function normal(rng){return Math.sqrt(-2*Math.log(Math.max(1e-8,rng())))*Math.cos(6.283185*rng())}
function makeLines(n,family){
 const random=seed(family?77371:373796);
 const frequencies=markers.map(()=>Array.from({length:4},()=>.18+.64*random()));
 return Array.from({length:n},(_,id)=>{
  // Doubled haploids from an F1, or mostly inbred lines of four populations.
  const ancestry=id%4;
  const row=new Uint8Array(markers.length);
  for(let j=0;j<row.length;j++){
   if(j%perChr===0)row[j]=+(random()<(family?.5:frequencies[j][ancestry]));
   else if(family)row[j]=row[j-1]^+(random()<.5*(1-Math.exp(-.1)));
   else row[j]=random()<((j%perChr)%4===0?.12:.78)?row[j-1]:+(random()<frequencies[j][ancestry])
  }
  return {id,row,ancestry:family?0:ancestry}
 })
}
export const panel=makeLines(nLines,false),family=makeLines(128,true);
const effect=seed(116),weights=Array.from({length:5},()=>markers.map(()=>normal(effect)/Math.sqrt(markers.length)));
function biology({id,row,ancestry},cross){
 const [mass,colour,tolerance,nitrogen,stature]=weights.map(w=>w.reduce((s,v,j)=>s+v*(row[j]-.5)*2,0));
 return {id,mass,colour,tolerance,nitrogen,stature,ancestry,
  late:row[earlyMarker],stay:row[focusMarker],validated:row[117],
  line:row[203],cross}
}
const parameters=panel.map(g=>biology(g,false)),parents=family.map(g=>biology(g,true));
export const trials=['Сезон 1','Сезон 2','Сезон 3'];
export function record(line,rep=0,wet=false,year=1,cross=false){
 const v=(cross?parents:parameters)[line];
 const r=seed(927194+line*515+rep*30126+year*9100033+Number(wet)*981+Number(cross)*17365);
 const moisture=wet?.91:[.5,.38,.28][year],dry=1-moisture;
 const heading=Math.round(105+v.late*7+v.ancestry*1.35+v.colour*.96+normal(r)*1.25+(wet?2:0)+[0,-2,-1][year]);
 const strength=v.tolerance*.43+.34*v.validated;
 const longevity=4.8*v.stay+.91*v.colour+2.35*dry*strength;
 const rate=clip(.106-.011*v.stay-.008*v.colour+dry*.032,.064,.17);
 const leafWater=clip(moisture+dry*(strength*.24+.09)+normal(r)*.05,.12,1.15);
 const height=clip(.94+.068*v.stature+.08*v.line-.19*dry+.025*normal(r),.57,1.28);
 const lodged=clip((height-.86)*2.4+(wet?.06:-.14)+normal(r)*.06);
 const maturity=heading+47+longevity-8*dry;
 const yieldT=clip(4.5+2.2*moisture+.35*v.mass+dry*(1.12*strength+.35*v.validated-.31*v.late)
   +.28*v.stay+.22*v.line-.9*lodged+.18*normal(r)+[.11,-.16,-.25][year],1.2,9);
 const protein=clip(14.55-1.6*moisture+v.nitrogen*.65-.56*v.stay+.54*v.validated-.14*(yieldT-5)+.19*normal(r),8,19);
 return {line,rep,wet,year,heading,height,lodged,maturity,yieldT,protein,leafWater,rate,dry,longevity,
  area:clip(4.6-.99*dry+.48*v.mass+.14*normal(r),2.1,7.4),color:v.colour+.28*normal(r),obs:normal(r),
  id:'DZ-'+(year+1)+(wet?'W':'D')+'-'+(line+1)+'-'+(rep+1)}
}
export function canopy(rec,day=126,density=1){
 const age=day-rec.heading;
 const green=1/(1+Math.exp((age-27-rec.longevity+7.5*rec.dry)*rec.rate));
 const growth=1/(1+Math.exp((56-day)/11));
 const lai=rec.area*growth*(.08+.92*green)*density;
 const water=clip(rec.leafWater*(.34+.66*green)+.04*Math.sin(day*.5+rec.obs),.07,1.1);
 const chl=clip((.16+green*.96+.078*rec.color)*(.26+.74*growth),.06,1.36);
 const structure=.73+.34*water+.052*rec.obs;
 const car=.39+.56*green;
 const zea=clip(.19+.85*(1-water)+.08*Math.sin(rec.line+day));
 const cover=1-Math.exp(-.72*lai);
 const plantHeight=rec.height/(1+Math.exp((74-day)/10))*(1-rec.lodged*.32*clip((age-8)/28));
 return {green,growth,lai,water,chl,structure,car,zea,cover,plantHeight,age}
}
export function cropSpectrum(rec,day,options={}){
 const q=canopy(rec,day,options.density??1);
 const heads=clip(q.age/14)*.17;
 const shadow=clip((options.sun??35)/90,0,.92);
 const tilt=(options.tilt??0)*Math.PI/180;
 const shade=clip(.13*shadow+.05*Math.sin(tilt)+rec.lodged*.21);
 const apparent=1-Math.exp(-.72*q.lai/Math.max(.25,Math.cos(tilt)));
 const light=.99-.36*shade;
 const read=w=>{
  const soil=.091+(w-400)*.00031+.035*rec.dry;
  const ear=.14+(w-400)*.00034;
  const R=leaf(w,q).R;
  return light*(apparent*((1-heads)*R+heads*ear)+(1-apparent)*soil)
 };
 return {...q,shade,read,at:name=>indexValue(name,read)}
}
export function measure(rec,day,name='NDVI'){
 const spectrum=cropSpectrum(rec,day);
 const k=name==='PRI'?.0009:.0025;
 return spectrum.at(name)+k*Math.cos(rec.obs*5+day*2)
}
function observationDay(session,rec){
 return session.phase?rec.heading+session.day-110:session.day
}
export function specimenId(session){
 const {line,rep,irrigated}=session;
 return [line,rep,irrigated,observationDay(session,record(line,rep,irrigated))].join('/')
}
export function sample(session){
 const rec=record(session.line,session.rep,session.irrigated);
 const day=observationDay(session,rec);
 return {rec,day,q:canopy(rec,day)}
}
// Pivot the time axis around the selected replicate. The other lines
// move along the calendar, the active sampling date stays fixed.
export function alignTime(session,phase){
 if(session.phase===phase)return;
 const {day,rec}=sample(session);
 const value=phase?110+day-rec.heading:day;
 session.phase=phase;
 session.day=value
}
// The stored day is relative to a common origin when aligned. Keep the
// calendar date of the current plot available even outside the grain-fill window.
export function samplingWindow(s,wide){
 if(!wide&&s.day>=110&&s.day<=162)return [110,162];
 const offset=s.phase?110-record(s.line,s.rep,s.irrigated).heading:0;
 return [Math.min(s.day,2+offset),Math.max(s.day,171+offset)]
}
export function dateName(day){
 const d=new Date(Date.UTC(2025,0,Math.round(day)));
 return String(d.getUTCDate()).padStart(2,'0')+'.'+String(d.getUTCMonth()+1).padStart(2,'0')
}
export const stages=['Всходы','Кущение','Выход в трубку','Флаговый лист','Колошение','Цветение','Налив','Созревание'];
export function stageName(rec,day){
 return stages[[16,47,78,rec.heading,rec.heading+5,rec.heading+10,rec.maturity-5].filter(x=>day>=x).length]
}
export const plots=Array.from({length:3},(_,rep)=>{
 const layout=Array.from({length:nLines},(_,i)=>i);
 const r=seed(704+rep);
 for(let i=layout.length-1;i>0;i--){
  const j=Math.floor(r()*(i+1));[layout[i],layout[j]]=[layout[j],layout[i]]
 }
 return layout.map((line,i)=>({line,rep,x:i%width,y:rep*4+Math.floor(i/width),slot:i+rep*nLines}))
}).flat();
export const plotFor=({line,rep})=>plots.find(p=>p.line===line&&p.rep===rep);
export function timeSeries(line,wet,phase=false,name='NDVI',cross=false,year=1,window=[110,162]){
 const reps=[0,1,2].map(n=>record(line,n,wet,year,cross));
 const series=[];
 // Anchor the four-day grid to day 0 so changing the view cannot change
 // which observations enter the post-heading slope in days 12 through 36.
 const start=window[0]-110,end=window[1]-110;
 const days=new Set([start]);
 for(let d=4*Math.ceil(start/4);d<=end;d+=4)days.add(d);
 days.add(end);
 for(const d of days){
  const values=reps.map(r=>measure(r,d+(phase?r.heading:110),name));
  const mean=values.reduce((s,v)=>s+v,0)/3;
  series.push({day:d,value:mean,sd:Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/2)})
 }
 return series
}
export function decline(series){
 const rows=series.filter(p=>p.day>=12&&p.day<=36);
 const sum=rows.reduce((s,p)=>s+(p.day-24)*p.value,0);
 return -1000*sum/rows.reduce((s,p)=>s+(p.day-24)**2,0)
}
