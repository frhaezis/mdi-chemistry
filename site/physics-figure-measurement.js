import {svg} from './substance-ui.js';

const ice='#a4dff5', gold='#ffd18d', ink='#e6e3f7', grey='#78869f';
const txt=(x,y,t,fill=ink,anchor='start')=>svg('text',{x,y,fill,'text-anchor':anchor,'font-size':15},t);
const line=(x1,y1,x2,y2,c,w=1)=>svg('line',{x1,y1,x2,y2,stroke:c,'stroke-width':w});
const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
export function draw(m,x,y){
  const pic=svg('svg',{viewBox:'0 0 480 210',role:'img','aria-label':m.title+' · '+fmt(y)+' '+m.resultUnit});
  pic.append(svg('rect',{width:480,height:210,fill:'#131b2b',rx:8}));
  if(m.id==='measure-scale'){
    pic.append(txt(23,30,'Градуированная шкала'),txt(453,30,'Цена деления '+fmt(y)+' мл',gold,'end'),line(43,124,437,124,grey,2));
    for(let i=0;i<=x;i++){const pos=43+394*i/x;pic.append(line(pos,i===0||i===x?81:98,pos,124,ice,2));}
    pic.append(txt(43,153,'20 мл',ink,'middle'),txt(437,153,'40 мл',ink,'middle'));
    return pic;
  }
  if(m.id==='measure-density'){
    function vessel(cx,level,object){
      const h=level*.97, bottom=165;
      pic.append(svg('rect',{x:cx-28,y:bottom-h,width:56,height:h,fill:'#28566d'}));
      if(object){const side=Math.cbrt(x-50)*9;pic.append(svg('rect',{x:cx-side/2,y:bottom-2-side,width:side,height:side,fill:'#9882ac',stroke:'#d3c3e6'}));}
      pic.append(svg('path',{d:'M'+(cx-30)+' 58 v105 q0 3 3 3 h54 q3 0 3 -3 V58',fill:'none',stroke:'#c0d8ee','stroke-width':3}),line(cx-28,bottom-h,cx+28,bottom-h,ice,2));
      for(let v=20;v<=100;v+=10)pic.append(line(cx-28,bottom-.97*v,cx-18,bottom-.97*v,grey));
      pic.append(txt(cx,189,fmt(level)+' мл',ice,'middle'));
    }
    pic.append(txt(18,28,'До и после погружения'),txt(462,28,'ρ = '+fmt(y)+' г/см³',gold,'end'));
    vessel(137,50,false);vessel(340,x,true);return pic;
  }
  if(m.id==='measure-parallax'){
    const left=65,bar=50,len=x;
    pic.append(txt(20,29,'Микрофотография'),txt(460,29,'L = '+fmt(y)+' мкм',gold,'end'));
    pic.append(svg('ellipse',{cx:left+len/2,cy:95,rx:len/2,ry:Math.min(24,len*.26),fill:'#5a466f',stroke:'#c2a2eb','stroke-width':2}),
      line(left,138,left+len,138,ice,2),line(left,131,left,145,ice),line(left+len,131,left+len,145,ice),txt(left,164,fmt(x)+' пикс.',ice),
      line(330,138,330+bar,138,gold,3),txt(330,164,'10 мкм',gold));
    return pic;
  }
  if(m.id==='measure-error'){
    const left=44,scale=3.9,pos=left+x*scale;
    pic.append(txt(20,30,'Линейка · неопределённость ±1 мм'),line(left,105,434,105,grey,2));
    for(let k=0;k<=100;k++){const a=left+k*scale;pic.append(line(a,k%10===0?78:k%5===0?85:93,a,105,ice));if(k%20===0)pic.append(txt(a,130,k,ink,'middle'));}
    pic.append(line(left,147,pos,147,gold,3),line(pos-scale,141,pos-scale,154,gold),line(pos+scale,141,pos+scale,154,gold),txt(20,185,'Длина '+fmt(x)+' мм · относительная погрешность '+fmt(y)+' %',gold));
    return pic;
  }
  if(m.id==='measure-oscillations'){
    pic.append(txt(20,30,'Одно измерение времени серии'),txt(460,30,'ΔT = '+fmt(y)+' с',gold,'end'));
    const left=33,right=447,width=(right-left)/x;
    pic.append(line(left,120,right,120,grey));
    const wave=Array.from({length:Math.max(120,x*16)+1},(_,i,arr)=>{
      const u=i/(Math.max(120,x*16));return (left+u*(right-left))+','+(116-22*Math.cos(2*Math.PI*x*u));
    }).join(' ');
    pic.append(svg('polyline',{points:wave,stroke:ice,'stroke-width':1.8,fill:'none'}));
    for(let k=0;k<=x;k++)pic.append(line(left+k*width,151,left+k*width,157,grey));
    pic.append(txt(22,186,'Полных периодов '+x+'. Погрешность секундомера ±0,2 с.',ink));
    return pic;
  }
  return null;
}
