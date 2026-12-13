import {svg} from './substance-ui.js';

export const gold='#ffd087',ice='#89e2fa',lilac='#c2abff',paper='#eef1ff',mint='#99e4c4',dim='#7382a8';
export const f=n=>Math.abs(n)>0&&(Math.abs(n)<.001||Math.abs(n)>=1e5)?n.toExponential(2).replace('.',','):n.toLocaleString('ru',{maximumSignificantDigits:4});
let serial=0;
export function apparatus(m,x,y){
  const root=svg('svg',{viewBox:'0 0 480 242',role:'img','aria-label':m.title+' '+m.variable+' '+f(x)+' '+m.unit+'. '+m.result+' '+f(y)+' '+m.resultUnit});
  const el=(tag,attrs,text)=>{const a=svg(tag,attrs,text);root.append(a);return a};
  const paint=(colors,radial=false)=>{
    const id='instrument-'+ ++serial;
    const g=el(radial?'radialGradient':'linearGradient',{id,...(radial?{cx:'.33',cy:'.27',r:'.78'}:{x2:0,y2:1})});
    colors.forEach((c,i)=>g.append(svg('stop',{offset:i/(colors.length-1),'stop-color':c})));
    return 'url(#'+id+')';
  };
  const path=(d,stroke=dim,w=2,fill='none',attr={})=>el('path',{d,stroke,'stroke-width':w,fill,'stroke-linecap':'round','stroke-linejoin':'round',...attr});
  const line=(a,b,c,d,col,w,attr)=>path('M'+a+' '+b+'L'+c+' '+d,col,w,'none',attr);
  const rect=(x,y,width,height,fill,stroke='none',rx=4)=>el('rect',{x,y,width,height,fill,stroke,rx});
  const dot=(cx,cy,r,fill,stroke='none')=>el('circle',{cx,cy,r,fill,stroke});
  const label=(x,y,t,fill=paper,anchor='middle')=>el('text',{x,y,fill,'font-size':15,'text-anchor':anchor},t);
  const arrow=(x,y,u,v,col=gold,w=2.6)=>{
    const len=Math.hypot(u-x,v-y);
    if(len<.1)return;
    const a=Math.atan2(v-y,u-x),h=Math.min(9,len*.72);
    line(x,y,u,v,col,w);
    for(const d of [-.49,.49])line(u,v,u-h*Math.cos(a+d),v-h*Math.sin(a+d),col,w);
  };
  const coil=(x,y,end,n=12,h=10,col=ice)=>{
    const d=['M',x,y];
    for(let i=0;i<2*n;i++)d.push('L',x+(end-x)*(i+.5)/(2*n),y+(i%2?1:-1)*h);
    path(d.join(' ')+'L'+end+' '+y,col,2.4);
  };
  const steel=paint(['#e4f2ff','#627090','#27385d','#93aec9']);
  const block=paint(['#a78fdb','#65519a','#382c62']);
  const water=paint(['#2583a3','#194d77','#132547']);
  const orb=paint(['#fff9ce','#efa353','#683337'],true);
  rect(0,0,480,242,paint(['#1c233b','#0e1426']),dim,12);
  return {root,el,paint,path,line,rect,dot,label,arrow,coil,steel,block,water,orb};
}
