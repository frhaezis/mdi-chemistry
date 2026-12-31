import {plots,width,height,dx,dy,panel,record,cropSpectrum} from './trials.js';
import {clip} from './spectrum.js';

// Each trial unit is 4 × 7.2 m with an aisle on both axes. Coordinates are
// in metres, not screen units. The grid origin is shared by the three platforms.
export const extent=[width*dx,height*dy];
export const spacing=[.6,.6];
export const bands={
 B04:{center:665,width:30,gsd:10},
 B08:{center:842,width:115,gsd:10},
 B05:{center:705,width:15,gsd:20},
 NDVI:{gsd:10}
};
export const xy=p=>[(p.x+.5)*dx,(p.y+.5)*dy];
export function plotAt(x,y){
 if(x<0||y<0||x>=extent[0]||y>=extent[1])return;
 return plots[Math.floor(x/dx)+Math.floor(y/dy)*width]
}
export function cameraGeometry(altitude,pitch,fov=54,samples=2048){
 // Across the central scan line of a pinhole camera on flat ground.
 const half=Math.tan(Math.PI*fov/360),a=Math.PI/180*pitch;
 const swath=2*altitude*half/Math.cos(a);
 const edge=Math.atan(half*.73);
 return {across:swath/samples,along:swath/samples/Math.cos(a),swath,center:altitude*Math.tan(a),
  near:altitude*Math.tan(a-edge),far:altitude*Math.tan(a+edge)}
}
export function footprints(x0,y0,m){
 const x1=x0+m,y1=y0+m;
 const items=[];
 for(const p of plots){
  const x=p.x*dx,y=p.y*dy;
  const w=Math.min(x1,x+dx-spacing[0])-Math.max(x0,x+spacing[0]);
  const h=Math.min(y1,y+dy-spacing[1])-Math.max(y0,y+spacing[1]);
  if(w>0&&h>0)items.push({p,f:w*h/(m*m)})
 }
 const path=1-items.reduce((s,v)=>s+v.f,0);
 return {items,path:clip(path)}
}
export function integrated({center,width},read){
 // Uniform wavelength response within a nominal MSI passband.
 let sum=0;
 for(let i=0;i<13;i++)sum+=read(center+width*((i+.5)/13-.5));
 return sum/13
}
export function sceneData(session,settings={}){
 const {day,phase,irrigated}=session;
 return plots.map(p=>{
  const rec=record(p.line,p.rep,irrigated),date=phase?day-110+rec.heading:day;
  const crop=cropSpectrum(rec,date,settings);
  const ag=clip(crop.age/29);
  const visible=(crop.read(559)+crop.read(578))*.5;
  const red=crop.read(665),cyan=crop.read(487);
  const geometry=.95-.29*crop.shade+.062*Math.cos(rec.obs*13);
  const rgb=[red*5+.155*ag,visible*4+.085*ag,cyan*3.1].map(x=>clip(x*geometry)**.61);
  return {p,rec,date,crop,rgb}
 })
}
export function mosaic(data,band){
 const m=bands[band].gsd;
 const measure=part=>data.map(e=>integrated(bands[part],e.crop.read));
 const red=measure(band==='NDVI'?'B04':band),nir=band==='NDVI'?measure('B08'):null;
 function average(fractions,array,name){
  const ground=.113+.000305*(bands[name].center-400);
  return fractions.path*ground+fractions.items.reduce((s,it)=>s+it.f*array[it.p.slot],0)
 }
 const cols=Math.ceil(extent[0]/m),rows=Math.ceil(extent[1]/m);
 const cells=Array.from({length:cols*rows},(_,j)=>{
  const x=j%cols*m,y=Math.floor(j/cols)*m,f=footprints(x,y,m);
  const v=average(f,red,nir?'B04':band);
  const u=nir?average(f,nir,'B08'):null;
  const soil=f.items.reduce((s,z)=>s+z.f*(1-data[z.p.slot].crop.cover),0);
  return {x,y,...f,soil,cover:clip(1-f.path-soil),value:nir?(u-v)/(u+v):v}
 });
 return {gsd:m,cells,cols,rows,at:(x,y)=>cells[Math.floor(x/m)+Math.floor(y/m)*cols]}
}
export function highlighted(s,i){
 if(s.group)return s.group.includes(i);
 if(s.allele!=null)return panel[i].row[s.allele.marker]===s.allele.value;
 return s.line===i
}
export function assign(session,p){
 if(!p)return;
 if(session.line!==p.line||session.rep!==p.rep){
  session.line=p.line;session.rep=p.rep;
  session.conditions={};
  if(session.blocks?.stress)session.blocks.stress.t=45
 }
}
