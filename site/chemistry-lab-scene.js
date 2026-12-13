import {silverTree} from './chemistry-silver.js';
import {svg} from './substance-ui.js';

function color(a,b,t) {
  const values=[0,2,4].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t));
  return 'rgb('+values.join(',')+')';
}

export function apparatus(r,t,indicatorColor,dose){
  const scene=svg('svg',{viewBox:'0 0 620 310',role:'img','aria-label':r.stages[t===0?0:t===1?2:1],class:'cl-apparatus'});
  const el=(tag,attrs,text)=>{const s=svg(tag,attrs,text);scene.append(s);return s;};
  const line=(d,stroke,w)=>el('path',{d,fill:'none',stroke,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round'});
  const defs=el('defs',{}), gradient=(name,colors,radial=false)=>{
    const g=svg(radial?'radialGradient':'linearGradient',{id:'cl-'+name,...(radial?{cx:'46%',cy:'46%',r:'73%'}:{x1:0,x2:0,y1:0,y2:1,gradientUnits:'objectBoundingBox'})});
    colors.forEach(([offset,value,opacity])=>g.append(svg('stop',{offset,'stop-color':value,'stop-opacity':opacity??1})));defs.append(g);return 'url(#cl-'+name+')';
  };
  const across=(name,colors)=>{
    const fill=gradient(name,colors);
    defs.lastChild.setAttribute('x2','1');
    defs.lastChild.setAttribute('y2','0');
    return fill;
  };
  const backdrop=gradient('back',[[0,'#2c4354'],[.7,'#162737'],[1,'#0c1826']],true);
  const bench=gradient('bench',[[0,'#47606a'],[.22,'#32454f'],[1,'#1c2a34']]);
  const glass=gradient('glass',[[0,'#abdcf1',.04],[.7,'#82c4d2',.09],[1,'#d7e8e5',.25]]);
  const metal=across('metal',[[0,'#c1d9db'],[.35,'#5d798b'],[.48,'#a8bfc7'],[1,'#536878']]);
  const water=indicatorColor??(r.type==='silver'?color('839ea9','238ad4',t):r.type==='metal'?color('468eb9','a0c1a6',t):
    r.type==='indicator'?(t<.96?color('4958bd','516ac0',t):color('516ac0','73be81',(t-.96)/.04)):
    r.type==='fade'?color('a36f38','71919d',t):'#71919d');
  el('rect',{x:0,y:0,width:620,height:310,rx:14,fill:backdrop});
  el('path',{d:'M0 245 L620 226 V310 H0Z',fill:bench});
  line('M0 245 L620 226','#58717c',1);
  el('ellipse',{cx:321,cy:264,rx:143,ry:9,fill:'#101925',opacity:.8});
  const bgLabel=(x,y,text,anchor='start')=>el('text',{x,y,fill:'#d9e8e8','font-size':15,'font-family':'system-ui','text-anchor':anchor},text);
  if(r.type==='heating'){
    el('path',{d:'M177 185 L351 178 421 199 239 209Z',fill:'#8597a0',stroke:'#c1d0d5'});
    el('path',{d:'M177 185 L239 209 421 199 418 240 235 255 180 230Z',fill:'#435764',stroke:'#91a3ad'});
    el('ellipse',{cx:295,cy:180,rx:88,ry:13,fill:t>0&&t<1?'#c88045':'#53636a',stroke:'#879497'});
    el('path',{d:'M213 145 Q224 186 294 188 Q368 187 379 145 Z',fill:'#c9cebf',stroke:'#f1e7d4','stroke-width':2});
    el('ellipse',{cx:296,cy:146,rx:83,ry:14,fill:'#8d9e9c',stroke:'#e9e9d8','stroke-width':2});
    el('path',{d:'M237 149 Q280 '+(110+23*t)+' 315 '+(128+8*t)+' Q345 132 356 148 Q304 159 237 149Z',fill:'#efe9d4'});
    for(let i=0;i<32;i++)el('circle',{cx:253+i*23%88,cy:145-i%7+t*(i%3),r:.8,fill:'#bcb9aa'});
    bgLabel(25,65,'Нагревательная чашка');line('M100 77 H168 L216 139','#91a3ac',1);
    bgLabel(595,94,t===0?'1,68 г':t===1?'1,06 г':'Идёт нагревание','end');
    bgLabel(595,116,t===0||t===1?'масса содержимого':'CO₂ и пар уходят','end');
    return scene;
  }
  if(r.type==='cell'){
    function cup(cx,fill){
      el('path',{d:'M'+(cx-57)+' 128 h114 l-5 105 q-2 10 -16 10 h-72 q-15 -1 -16 -12Z',fill,opacity:.66});
      el('ellipse',{cx,cy:128,rx:57,ry:6,fill,opacity:.83});
      line('M'+(cx-63)+' 100 l6 131 q1 15 18 15 h77 q16 -1 17 -16 l6 -130','#bbd3d9',2.4);
      el('ellipse',{cx,cy:100,rx:63,ry:8,fill:'none',stroke:'#a4bac4','stroke-width':1.4});
    }
    cup(184,'#7896a0');cup(426,color('4888b0','76a3b2',t));
    el('rect',{x:167+t*2,y:69,width:19-4*t,height:131,rx:3,fill:metal,stroke:'#a1b9c1'});
    el('rect',{x:426-t*2,y:69,width:16+4*t,height:131,rx:3,fill:'#be815d',stroke:'#e3ae83'});
    line('M177 69 V39 H275','#cfb886',3);
    line(t===0?'M275 39 l35 -16':'M275 39 h35','#f3d599',3);
    line('M310 39 H433 V69','#cfb886',3);
    if(t>0){bgLabel(310,26,'e⁻ →','middle');}
    line('M214 160 V113 Q214 89 237 89 H372 Q394 89 394 114 V160','#bcd1d5',12);
    line('M214 160 V113 Q214 89 237 89 H372 Q394 89 394 114 V160','#758885',7);
    bgLabel(303,123,'Солевой мостик','middle');
    bgLabel(183,276,'Zn / Zn²⁺','middle');bgLabel(429,276,'Cu²⁺ / Cu','middle');
    if(t>0){bgLabel(172,223,'Zn → Zn²⁺','middle');bgLabel(431,223,'Cu²⁺ → Cu','middle');}
    return scene;
  }
  el('path',{d:'M200 78 Q298 59 402 77 L396 240 Q392 257 376 257 H221 Q206 256 205 240Z',fill:glass});
  const surface=dose!==undefined?121:indicatorColor?210-110*t:r.type==='metal'?121-t:121-9*t;
  const reflection=across('window',[
    [0,'#defaff',.34],[.026,'#052133',.45],[.05,'#b5efff',.09],[.084,'#ecffff',.46],
    [.09,'#c6ebff',.15],[.19,'#ecfaff',.01],[.46,'#041022',.07],[.68,'#ffffff',0],
    [.81,'#efffff',.13],[.846,'#e1fbff',.05],[.915,'#0c172d',.29],[.96,'#dcf7ff',.43],[1,'#183344',.19]
  ]);
  const solution=gradient('solution',[[0,water,.45],[.48,water,.94],[1,'#0c2334',.84]]);
  const caustic=gradient('caustic',[[0,water,.65],[1,water,0]],true);
  el('ellipse',{cx:332,cy:268,rx:184,ry:20,fill:caustic});
  el('ellipse',{cx:300,cy:247,rx:92,ry:11,fill:'#b9eeff',opacity:.31});
  el('ellipse',{cx:300,cy:248,rx:87,ry:8,fill:'#051522',opacity:.56});
  el('path',{d:'M201 '+surface+' Q298 '+(surface+13)+' 399 '+surface+' L393 240 Q392 252 377 253 H223 Q207 252 206 239 Z',fill:solution,opacity:r.type==='fade'?.82-.48*t:.94});
  el('ellipse',{cx:300,cy:surface,rx:99,ry:6,fill:water,opacity:.88});
  if(r.type==='metal'){
    // Hold the lower edge at the meniscus initially. Only wet iron plates out copper.
    const y=20+60*Math.min(1,t*3);
    const edge=x=>278+(x-y)*.2;
    const deposit=across('deposit',[[0,'#77331e'],[.3,'#ec9153'],[.46,'#ffcb94'],[.73,'#bd582e'],[1,'#692a18']]);
    el('path',{d:'M274 '+y+' l17 -3 20 98 -17 3Z',fill:metal,stroke:'#d7e5ea','stroke-width':1});
    const depth=Math.max(0,y+97-surface);
    if(depth>0){
      el('path',{d:'M'+(edge(surface)-3)+' '+surface+' h16 L310 '+(y+97)+' l-16 3Z',fill:deposit,opacity:t**1.4});
      for(let i=0;i<Math.floor(185*t);i++){
        const cy=surface+2+(i*43%191)/191*depth;
        const cx=edge(cy)-2+(i*23%15);
        el('path',{d:'M'+cx+' '+cy+' l1 -1.6 1.4 2 -2 1.5Z',fill:['#ffce99','#974422','#dc7241','#692e20'][i%4],opacity:.78});
      }
      line('M'+(edge(surface)-8)+' '+surface+' q10 3 25 0','#e3ffff',.85);
    }
  }
  if(r.type==='silver')silverTree(t,surface,{el,line,gradient,caption:bgLabel});
  const gassed=r.type==='limewater'||r.type==='carbonate-clear';
  if(r.type==='gas'||gassed){
    const count=Math.floor(55*4*t*(1-t));
    for(let i=0;i<count;i++){
      const cy=227-((i*37+t*90)%Math.max(1,226-surface));
      el('circle',{cx:(gassed?300+Math.sin(i)*17:218+(i*41%158))+Math.sin(i+t*2)*4,cy,r:2+i%4,fill:'none',stroke:'#d6f5f5','stroke-width':1.4,opacity:.72});
    }
  }
  if(['precipitate','dissolve','limewater','carbonate-clear','heat'].includes(r.type)){
    const forming=['precipitate','limewater','heat'].includes(r.type);
    const abundance=forming?t:1-t;
    const settling=dose!==undefined?.16:forming?Math.max(0,2*t-1)*.86:.16;
    for(let i=0;i<Math.floor(170*abundance);i++){
      const cx=212+i*47%177, cy=surface+6+((i*79)%117)*(1-settling)+(236-surface)*settling;
      el('ellipse',{cx,cy:cy+(i%5),rx:1.6+i%3,ry:1+i%2,fill:'#f1eddf',opacity:.45+(i%4)*.1});
    }
  }
  el('path',{d:'M202 76 Q301 88 401 76 L396 240 Q392 257 376 257 H221 Q206 256 205 240Z',fill:reflection});
  line('M189 75 Q203 71 202 86 L206 239 Q207 254 223 256 Q310 264 379 256 Q394 256 396 239 L401 77','#d6effb',1.8);
  line('M201 76 Q279 64 401 76 Q330 88 209 80','#c6dce4',1.3);
  line('M202 '+surface+' Q296 '+(surface+12)+' 399 '+surface,'#e0f9ff',.8);
  line('M216 88 L219 211 M222 245 Q249 256 351 251 M372 80 L395 77','#e6fbff',1.3);
  line('M211 83 L213 156 M389 153 L387 230 Q386 247 365 249','#b3def0',.7);
  for(let i=0;i<6;i++)line('M374 '+(115+i*21)+' h'+(i%2===0?16:9),'#dae5e5',1.6);
  if(r.type==='silver')return scene;
  if(gassed){
    line('M455 38 H333 Q312 38 310 56 L304 220','#bfd1d4',6);
    line('M455 38 H333 Q312 38 310 56 L304 220','#6d8d9c',2);
  }else if(r.type==='heat'){
    el('rect',{x:339,y:49,width:12,height:147,rx:6,fill:'#d8ebef',stroke:'#69889d'});
    el('rect',{x:343,y:151-77*t,width:4,height:41+77*t,rx:2,fill:'#d66851'});
    el('circle',{cx:345,cy:192,r:6,fill:'#d66851'});
  }else if(r.type!=='metal'){
    const tilted=t>0&&t<.85;
    const tube=svg('g',{transform:tilted?'translate(392 86) rotate(25)':'translate(431 78) rotate(18)'});
    tube.append(svg('path',{d:'M-8 -67 Q0 -76 8 -67 V-33 L2 -8 V-1 H-2 V-8 L-8 -33 Z',fill:'#536773',stroke:'#c8d6dd','stroke-width':2}),
      svg('path',{d:'M-6 -41 H6 V-33 L1 -10 H-1 L-6 -33Z',fill:r.type==='indicator'?'#9eb9be':'#d0d5c7',opacity:.7}));
    scene.append(tube);
    if(tilted)for(let i=0;i<3;i++)el('circle',{cx:391,cy:90+i*7,r:2.5,fill:'#d9e3df'});
  }
  if(indicatorColor){
    bgLabel(159,52,'HCl');
    line('M204 49 H386','#8daebe',1);
    return scene;
  }
  if(dose!==undefined){
    const mass=Math.min(dose,200-dose);
    bgLabel(30,147,mass?mass+' мг CaCO₃':dose?'Ca²⁺, HCO₃⁻':'Ca²⁺, OH⁻');
    line('M151 142 H158 L192 156','#738e99',1);
    bgLabel(495,44,'CO₂');
    return scene;
  }
  const main=r.type==='metal'?'Fe':r.substances[0];
  const addition=r.type==='metal'?'CuSO₄':r.substances[1];
  bgLabel(30,147,r.type==='metal'?addition:main);line('M111 142 H158 L192 156','#738e99',1);
  bgLabel(564,61,r.type==='metal'?main:r.type==='heat'?'Датчик T':addition,'end');
  line(r.type==='metal'?'M519 66 H455 L297 '+(37+60*Math.min(1,t*3)):'M516 67 H466','#738e99',1);
  return scene;
}
