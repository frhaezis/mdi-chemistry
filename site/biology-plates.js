import {svg} from './explorer-ui.js';

let serial=0;
const path=(d,attrs={})=>svg('path',{d,...attrs});
const circle=(cx,cy,r,attrs={})=>svg('circle',{cx,cy,r,...attrs});
const ellipse=(cx,cy,rx,ry,attrs={})=>svg('ellipse',{cx,cy,rx,ry,...attrs});
const stroke=(d,color,width=1,opacity=1)=>path(d,{fill:'none',stroke:color,'stroke-width':width,opacity,'stroke-linecap':'round','stroke-linejoin':'round'});
const random=i=>{const n=Math.sin(49.27+i*127.1)*8347.391;return n-Math.floor(n)};
const gradients={
  cyt:['#659b71','#315e49','#132c27'],animal:['#8e5771','#543646','#291e2a'],
  plant:['#7ea96a','#395f32','#1c352a'],fungus:['#aa8055','#635039','#2f2c26'],
  archaeon:['#9b789b','#554562','#292b43'],bacterium:['#5c9d93','#2e6960','#163134'],
  nuc:['#bfade5','#77609c','#352944'],nucleo:['#edb6c4','#ab6989','#673950'],
  mito:['#ffbd91','#c36c53','#603736'],chloro:['#d0ec8d','#648d48','#254733'],
  vac:['#c0d8bc','#6f9483','#345d54'],golgi:['#f3bf98','#b07270','#603f50'],
  er:['#b8e3cc','#589394','#274d58'],ves:['#d5e1a3','#7b9b76','#314943'],
  wall:['#dce4a0','#84965e','#344f32']
};
export function platePaint(layer){
  const prefix='bio-plate-'+ ++serial+'-';
  const defs=svg('defs');
  for(const [key,cols] of Object.entries(gradients)){
    const g=svg('radialGradient',{id:prefix+key,cx:'34%',cy:'21%',r:'80%'});
    cols.forEach((color,i)=>g.append(svg('stop',{offset:[0,.48,1][i],'stop-color':color})));
    defs.append(g);
  }
  layer.append(defs);
  return {ink:key=>'url(#'+prefix+key+')',defs,prefix};
}

export function paintCellTissue(type,d,kit,detail=true){
  const {ink,defs,prefix}=kit;
  const g=svg('g',{'pointer-events':'none','aria-hidden':'true'});
  const color={plant:'#c3cf8b',animal:'#e5a5bd',fungus:'#deb57d',archaeon:'#d1a5cf',bacterium:'#9be2c7'}[type];
  const clip=svg('clipPath',{id:prefix+'shell'});clip.append(path(d));defs.append(clip);
  const texture=svg('g',{'clip-path':'url(#'+prefix+'shell)'});
  if(type!=='animal'){
    g.append(path(d,{fill:'#101d1c',stroke:'#18251e','stroke-width':25,transform:'translate(2 7)'}));
    g.append(path(d,{fill:'none',stroke:ink('wall'),'stroke-width':19,transform:'translate(-8 -4) scale(1.02)'}));
    g.append(path(d,{fill:'none',stroke:color,'stroke-width':1.9,transform:'translate(-7 -4) scale(1.02)',opacity:.80}));
    if(type==='plant'||type==='fungus')g.append(path(d,{fill:'none',stroke:'#ece3a3','stroke-width':3,
      'stroke-dasharray':type==='plant'?'1 5':'4 3',transform:'translate(-10 -5) scale(1.025)',opacity:.42}));
  }else{
    g.append(path(d,{fill:'none',stroke:'#170c19','stroke-width':17,transform:'translate(2 7)',opacity:.72}));
  }
  g.append(path(d,{fill:ink(type),stroke:color,'stroke-width':2,opacity:.95}));
  if(detail){
    for(let i=0;i<60;i++){
      const x=137+random(i+11)*516,y=65+random(i+301)*313,rx=12+random(i+362)*52;
      texture.append(ellipse(x,y,rx,rx*(.19+random(i+782)*.37),{fill:i%3===0?color:'#071712',opacity:.044+random(i+75)*.05,transform:'rotate('+(random(i+98)*110-55)+' '+x+' '+y+')'}));
    }
    for(let i=0;i<325;i++){
      const x=124+random(i+71)*552,y=52+random(i+621)*332;
      texture.append(circle(x,y,.23+random(i+3)*1.12,{fill:i%5===0?'#ecda9e':color,opacity:.13+random(i+761)*.29}));
    }
    if(['plant','animal','fungus'].includes(type)){
      for(let i=0;i<9;i++){
        const y=100+i*25, offset=random(i+53)*50;
        texture.append(stroke('M'+(155+offset)+' '+(y+28)+' Q'+(310-offset)+' '+(y-47)+' '+(410+offset)+' '+(y+8)+' T650 '+(y-11),color,.78,.26));
      }
    }
  }
  g.append(texture,
    path(d,{fill:'none',stroke:color,'stroke-width':2,opacity:.78}),
    path(d,{fill:'none',stroke:color,'stroke-width':1,opacity:.45,transform:'translate(10 5) scale(.972)'}));
  return g;
}

export function detailedOrganelle(id,ink){
  const a=svg('g',{'aria-hidden':'true'});
  const solid=(d,fill,color,width=1.2)=>path(d,{fill:ink(fill),stroke:color,'stroke-width':width,'stroke-linejoin':'round'});
  switch(id){
    case 'nucleus':case 'envelope': {
      const outer='M-39-5 C-39-24 -20-32 3-32 C26-33 42-19 42 0 C41 18 24 31 1 32 C-22 33-38 23-39-5Z';
      a.append(path(outer,{fill:'#1b172b',transform:'translate(2 4)',opacity:.72}),solid(outer,'nuc','#ddc9ec',1.9),
        ellipse(1,0,36,26,{fill:'none',stroke:'#bca5d2','stroke-width':1}));
      for(let k=0;k<8;k++){
        const r=k*3.4-14;
        a.append(stroke('M-28 '+r+' q11 -14 23 -4 t31 -4','#ead0ea',.9,.4+random(k)*.35));
      }
      for(let i=0;i<17;i++){
        const angle=i*2*Math.PI/17;
        a.append(ellipse(36*Math.cos(angle),28*Math.sin(angle),1.85,1.3,{fill:'#38294a',stroke:'#e1cadc','stroke-width':.45}));
      }
      a.append(circle(12,5,10,{fill:ink('nucleo'),stroke:'#ebbed4','stroke-width':1.1}),ellipse(9,2,4.2,2.2,{fill:'#ffd7db',opacity:.44}));
      return a;
    }
    case 'mitochondrion':{
      const bd='M-34-4 C-29-17 -12-18 3-12 C19-7 32-19 37-6 C43 8 22 17 7 15 C-11 13-38 19-34-4Z';
      a.append(path(bd,{fill:'#271821',transform:'translate(1 3)',opacity:.64}),solid(bd,'mito','#ffbe98',1.5),
        stroke('M-31-5 C-24-14 -12-14 3-9 C21-5 29-14 33-6','#fff0bd',1,.75),
        stroke('M-28 1 C-21-9 -16-7 -16-2 V4 Q-14 10-10 6 V-3 Q-7-8-4-3 V7 Q0 13 3 6 V0 Q7-5 10 0 V8 Q13 13 16 6 V-3 Q18-7 21-2 V4 Q23 8 27 3', '#793d43',3.3),
        stroke('M-28 0 C-21-10 -16-8 -16-3 V3 Q-14 9-10 5 V-4 Q-7-9-4-4 V6 Q0 12 3 5 V-1 Q7-6 10-1 V7 Q13 12 16 5 V-4 Q18-8 21-3 V3 Q23 7 27 2','#f4be9c',.85,.86));
      return a;
    }
    case 'chloroplast':{
      const d='M-36 3 C-32-14 -7-20 13-17 C35-13 42-3 33 8 C21 22-25 23-36 3Z';
      a.append(path(d,{fill:'#0e251c',transform:'translate(2 3)',opacity:.73}),solid(d,'chloro','#d6e998',1.3),
        ellipse(1,1,29,12,{fill:'none',stroke:'#d6e698','stroke-width':.8,opacity:.65}));
      for(const [i,x] of [-18,-6,7,20].entries()){
        const z=4+i*.7;
        for(let j=0;j<4;j++)a.append(ellipse(x,6-j*2.9-(i%2)*2,z,1.65,{fill:'#455928',stroke:'#d6e989','stroke-width':.62}));
        if(i<3)a.append(stroke('M'+x+' 2 h11','#e0e9a1',.58,.65));
      }
      return a;
    }
    case 'vacuole':{
      const d='M-42-10 C-42-34 -11-36 11-30 C35-37 47-19 48 2 C48 24 29 36 7 31 C-8 37-40 29-44 13 C-48 5-44-4-42-10Z';
      a.append(path(d,{fill:'#17293a',opacity:.51,transform:'translate(2 4)'}),solid(d,'vac','#d4e5b3',1.45),
        stroke('M-38-11 Q-24-29 1-27 T36-23','#e9efcb',1,.83),
        stroke('M-31 21 Q-4 32 25 25','#9fc3b0',.7,.58));
      for(let i=0;i<25;i++){
        const ang=i*2.399,r=random(i+20)*24;a.append(circle(Math.cos(ang)*r,Math.sin(ang)*r*.77,.45+random(i+4),{fill:'#f1e4ae',opacity:.28}));
      }
      return a;
    }
    case 'er':case 'golgi':{
      const isER=id==='er',col=isER?'#acd8cb':'#f0bb9d';
      for(let j=0;j<(isER?6:5);j++){
        const y=j*6-18,x=j*1.6;
        const d='M'+(-37+x)+' '+y+' C -26 '+(y-12)+' -12 '+(y+7)+' -2 '+(y+3)+' S '+(24-x)+' '+(y-6)+' '+(36-x)+' '+(y+2)+' C '+(17-x)+' '+(y+1)+' 7 '+(y+10)+' -3 '+(y+6)+' S -23 '+(y+3)+' '+(-37+x)+' '+y+' Z';
        a.append(solid(d,id,col,.8));
      }
      for(let i=0;i<(isER?30:6);i++){
        const x=isER?random(i+12)*63-32:22+random(i+59)*23,y=isER?random(i+49)*28-14:5+random(i+51)*16;
        a.append(circle(x,y,isER?.9:1.55,{fill:isER?'#e4d7a4':ink('golgi'),stroke:col,'stroke-width':.35}));
      }
      return a;
    }
    case 'vesicle':case 'lysosome':
      a.append(circle(0,0,14,{fill:ink('ves'),stroke:'#dfe4a9','stroke-width':1.1}),circle(0,0,11,{fill:'none',stroke:'#c5d0ac','stroke-width':.6}));
      for(let i=0;i<11;i++){const o=i*2.4,r=random(i+2)*8;a.append(circle(Math.cos(o)*r,Math.sin(o)*r,.6+random(i+11),{fill:'#e5cf93',opacity:.74}))}return a;
    case 'ribosome':
      a.append(ellipse(0,-2,11,7,{fill:ink('golgi'),stroke:'#efdaaa','stroke-width':.9}),
        ellipse(1,4,8,4,{fill:ink('ves'),stroke:'#e0d0a2','stroke-width':.7}),stroke('M-8 2 Q-2-2 8 2','#f8eaca',.75));
      return a;
    case 'nucleoid':case 'chromatin':{
      const c=id==='nucleoid'?'#dcaeea':'#d4c3e8';
      for(let i=0;i<5;i++){
        const y=(i-2)*5;
        a.append(stroke('M-41 '+y+' C-39 '+(y-25)+' 9 '+(y-17)+' 24 '+(y+4)+' S35 '+(y+21)+' 7 '+(y+10)+' S-17 '+(y-26)+' -24 '+(y+1)+' S-5 '+(y+20)+' 38 '+(y-8),c,1.5,.63));
      }
      return a;
    }
    default:return null;
  }
}
