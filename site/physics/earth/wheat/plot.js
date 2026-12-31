import {el} from '../study-space.js';

export const peach='#ffcfaa',mint='#84e1ce',blue='#89bfff',gold='#ffd27c',lilac='#c3a9ff',rose='#ff8d97',white='#edf5ff',muted='#a9bfd5';
export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export const fmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d).replace('.',','):'—';
export const pct=(n,d=0)=>Number.isFinite(n)?fmt(n*100,d)+' %':'—';
export function label(g,text,x,y,color=muted,size=11,align='left',bold=false){
 g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
 g.font=(bold?'600 ':'')+size+'px system-ui';g.fillText(text,x,y)
}
export function line(g,x,y,x1,y1,color,width=1,dash=[]){
 g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke();g.setLineDash([])
}
export function dot(g,x,y,r,color=peach){
 g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
}
export function trace(g,array,x,y,color=mint,width=2){
 g.lineJoin='round';g.lineCap='round';g.lineWidth=width;g.strokeStyle=color;g.beginPath();
 let drawing=false;
 for(let i=0;i<array.length;i++){
  const p=array[i],a=x(p,i),b=y(p,i);
  if(!Number.isFinite(a)||!Number.isFinite(b)){drawing=false;continue}
  if(drawing)g.lineTo(a,b);else g.moveTo(a,b);
  drawing=true
 }
 g.stroke()
}
// All plot coordinates are CSS pixels. The backing buffer follows the
// actual display density, also after rotation and collapsing the panel.
export function plot({name,draw,change,key,drag=true}){
 const c=el('canvas','w-plot'),g=c.getContext('2d');
 c.setAttribute('aria-label',name);c.setAttribute('role','img');
 let w=0,h=0,raf=0,convert;
 function paint(){
  raf=0;
  if(!c.isConnected)return;
  w=c.clientWidth;h=c.clientHeight;
  if(!w||!h)return;
  const d=Math.min(2,window.devicePixelRatio||1);
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){
   c.width=Math.round(w*d);c.height=Math.round(h*d)
  }
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
  g.save();convert=draw(g,w,h);g.restore()
 }
 c.paint=()=>{if(!raf)raf=requestAnimationFrame(paint)};
 const observer=new ResizeObserver(c.paint);observer.observe(c);
 c.remove=()=>{observer.disconnect();cancelAnimationFrame(raf);Element.prototype.remove.call(c)};
 if(change){
  const read=e=>{
   const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
   const hit=convert?convert(x,y):[x/w,y/h];
   if(hit!=null)change(hit,e)
  };
  c.classList.add('w-interactive');
  c.onpointerdown=e=>{
   if(e.button!==0)return;
   if(drag)c.setPointerCapture(e.pointerId);
   read(e)
  };
  c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))read(e)}
 }
 if(key){
  c.tabIndex=0;
  c.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
   e.stopPropagation();e.preventDefault();
   key(e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1)
  }
 }
 c.paint();return c
}
export function axes(g,w,h,{x0=0,x1=1,y0=0,y1=1,xticks,yticks,top=23,left=34,right=16,bottom=19,title='',legend='',xLabel,yLabel}={}){
 const x=v=>left+(w-left-right)*(v-x0)/(x1-x0),y=v=>h-bottom-(h-top-bottom)*(v-y0)/(y1-y0);
 const textSize=w<380?10:11;
 if(title)label(g,title,8,10,white,textSize+1,'left',true);
 if(legend)label(g,legend,w-8,10,mint,textSize,'right');
 for(const t of yticks??[y0,(y1+y0)/2,y1]){
  line(g,left,y(t),w-right,y(t),'#6b8eb341');
  label(g,yLabel?yLabel(t):String(t).replace('.',','),left-5,y(t),muted,textSize,'right')
 }
 for(const v of xticks??[x0,x1]){
  line(g,x(v),h-bottom,x(v),h-bottom+3,'#9babc871');
  label(g,xLabel?xLabel(v):String(v),x(v),h-bottom+11,muted,textSize,'center')
 }
 return {x,y,value:px=>x0+(x1-x0)*clamp((px-left)/(w-left-right)),top,bottom:h-bottom}
}
export function cursor(g,X,from,to,Y,color=white){
 line(g,X,from,X,to,'#ffffffaa',1,[3,3]);
 if(Number.isFinite(Y)){dot(g,X,Y,5,'#081225');dot(g,X,Y,3.2,color)}
}
