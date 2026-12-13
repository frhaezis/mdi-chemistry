import {cosmos} from './physics-apparatus-cosmos.js';
import {svg} from './substance-ui.js';

const gold='#f5cb79', blue='#98d9ef', ink='#e1e9fa', dim='#a4b4ce', grid='#425570';
const number=(n,digits=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:digits});
const line=(x1,y1,x2,y2,stroke=grid,attrs={})=>svg('line',{x1,y1,x2,y2,stroke,...attrs});
const label=(x,y,text,attrs={})=>svg('text',{x,y,fill:dim,'font-size':13,'font-family':'system-ui, sans-serif',...attrs},text);
const centered={'text-anchor':'middle'};
function clockDial(group,x,years,color,caption){
  group.append(label(x,30,caption,{...centered,fill:ink}),svg('circle',{cx:x,cy:100,r:43,fill:'#162339',stroke:color,'stroke-width':2}));
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12;
    group.append(line(x+36*Math.sin(a),100-36*Math.cos(a),x+41*Math.sin(a),100-41*Math.cos(a),dim));
  }
  const a=2*Math.PI*years;
  group.append(line(x,100,x+31*Math.sin(a),100-31*Math.cos(a),color,{'stroke-width':4,'stroke-linecap':'round'}),
    svg('circle',{cx:x,cy:100,r:4,fill:ink}),label(x,170,years.toLocaleString('ru-RU',{style:'unit',unit:'year',unitDisplay:'long',maximumFractionDigits:2}),{...centered,fill:color,'font-size':16}));
}
function clocks(group,x,y){
  clockDial(group,108,1,blue,'Система корабля');
  clockDial(group,332,y,gold,'Земная система');
  group.append(line(220,48,220,155),label(220,198,'Один оборот стрелки соответствует году',centered));
}
function ship(centerX,centerY,width,outline,fill){
  const g=svg('g',{transform:'translate('+centerX+' '+centerY+') scale('+(width/100)+' 1)'});
  g.append(svg('path',{d:'M -50 -7 L -36 -7 L -31 -12 L 20 -12 Q 37 -10 50 0 Q 37 10 20 12 L -31 12 L -36 7 L -50 7 Z',
    fill,stroke:outline,'stroke-width':2,'vector-effect':'non-scaling-stroke'}),
    svg('path',{d:'M 12 -7 L 21 -7 Q 31 -6 38 0 L 12 0 Z',fill:outline}));
  return g;
}
function lengths(group,x,y){
  const left=65, length=3.1*y;
  group.append(label(14,24,'Корабль в собственной системе · 100 м',{fill:blue}),
    ship(left+155,53,310,blue,'#16364b'),label(14,99,'Тот же корабль в земной системе · '+number(y,1)+' м',{fill:gold}),
    ship(left+length/2,126,length,gold,'#59462f'),line(left,164,left+310,164));
  for(let i=0;i<=100;i+=10){
    const px=left+i*3.1;
    group.append(line(px,159,px,i%20===0?173:169));
    if(i%20===0)group.append(label(px,190,String(i),centered));
  }
  group.append(label(395,190,'м'),line(left,38,left,157,dim,{'stroke-dasharray':'3 4'}),
    line(left+length,132,left+length,163,gold,{'stroke-dasharray':'3 3'}));
}
// Normalized Airy intensity. For a circular pupil, J1(u) has this integral
// representation; midpoint quadrature is sufficient for the plotted field.
function airy(u){
  if(Math.abs(u)<0.0001)return 1;
  let sum=0;
  for(let i=0;i<64;i++){
    const t=(i+0.5)*Math.PI/64;
    sum+=Math.cos(t-u*Math.sin(t));
  }
  return (2*sum/(64*u))**2;
}
function telescope(group,diameter,limit){
  const x0=46,x1=417,y0=159,h=103,angleToPx=a=>x0+(a+1.5)*(x1-x0)/3;
  const scale=Math.PI*(diameter/100)/(550e-9)*Math.PI/(180*3600);
  const pts=[];
  for(let i=0;i<=240;i++){
    const a=-1.5+3*i/240;
    pts.push([angleToPx(a),airy(scale*(a+0.5))+airy(scale*(a-0.5))]);
  }
  const peak=Math.max(...pts.map(pt=>pt[1]));
  const path=pts.map(([px,val],i)=>(i?'L':'M')+px.toFixed(2)+' '+(y0-h*val/peak).toFixed(2)).join(' ');
  group.append(label(14,23,'Две равные звезды · угловой промежуток 1″',{fill:ink}),line(x0,y0,x1,y0));
  for(const a of [-1,0,1]){
    const px=angleToPx(a);group.append(line(px,y0,px,y0+5),label(px,y0+20,String(a)+'″',centered));
  }
  for(const a of [-0.5,0.5]){
    const px=angleToPx(a);
    group.append(line(px,41,px,y0,blue,{'stroke-dasharray':'3 4','stroke-opacity':0.55}),svg('circle',{cx:px,cy:40,r:3,fill:blue}));
  }
  group.append(svg('path',{d:path,stroke:gold,fill:'none','stroke-width':2.5}),label(14,203,'Профиль яркости · предел Рэлея '+number(limit)+'″',{fill:gold}));
}
const scenes={'cosmos-clock':clocks,'cosmos-length':lengths,'cosmos-telescope':telescope};
export function draw(m,x,y){
  const render=scenes[m.id];
  if(!render)return cosmos(m,x,y);
  const group=svg('svg',{viewBox:'0 0 440 210',width:'100%',role:'img','aria-label':m.title+' · '+m.result+' '+number(y)+' '+m.resultUnit});
  render(group,x,y);
  return group;
}
