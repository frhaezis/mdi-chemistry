import {svg} from './substance-ui.js';

const c={ink:'#eaf2ef',muted:'#acc6bc',gold:'#ffd892',carbon:'#a3deb4',charge:'#ffbd88',electron:'#a3deff',mat:'#173333',side:'#152a38'};
const ln=(d,color,width=2,extra={})=>svg('path',{d,fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round',...extra});
const circ=(x,y,r,fill,extra={})=>svg('circle',{cx:x,cy:y,r,fill,...extra});
const txt=(x,y,s,color=c.ink,extra={})=>svg('text',{x,y,fill:color,'font-size':12,'text-anchor':'middle',...extra},s);
const arrow=(x,y)=>ln('M'+x+' '+y+' h26 m-5 -4 5 4 -5 4',c.muted);
function groupAt(x,y){return svg('g',{transform:'translate('+x+' '+y+')'});}
function carbon(x,y,n){
  const g=groupAt(x,y);
  for(let i=0;i<n;i++)g.append(circ((i-(n-1)/2)*10,i%2?3:-3,5.7,c.carbon,{stroke:'#295841','stroke-width':1.3}));
  return g;
}
function proton(x,y){
  const g=groupAt(x,y);g.append(circ(0,0,6,c.charge),txt(0,3.8,'+','#413122',{'font-size':11,'font-weight':700}));return g;
}
function membrane(g){
  g.append(svg('rect',{x:0,y:0,width:400,height:75,fill:c.side}),svg('rect',{x:0,y:75,width:400,height:100,fill:c.mat}));
  for(let x=3;x<400;x+=8){
    g.append(ln('M'+x+' 68 l2 6 -2 6 m0 12 2 -6 -2 -5','#658f8a',1.3),circ(x,67,2.4,'#a5c4ba'),circ(x,93,2.4,'#a5c4ba'));
  }
}
function rotor(g){
  g.append(svg('rect',{x:211,y:59,width:31,height:42,rx:9,fill:'#817143',stroke:c.gold,'stroke-width':2}),
    ln('M226 99 v15',c.gold,6),svg('ellipse',{cx:226,cy:125,rx:26,ry:14,fill:'#4e4c3b',stroke:c.gold,'stroke-width':2}));
}
function stepScene(g,key,phase,context){
  const motion=phase, side=context.prok?'Цитоплазма':'Матрикс',outside=context.prok?'Наружная сторона мембраны':'Межмембранное пространство';
  if(['chain','gradient','synthase'].includes(key)){
    membrane(g);g.append(txt(12,18,outside,c.muted,{'text-anchor':'start'}),txt(12,158,side,c.muted,{'text-anchor':'start'}));
    if(key==='synthase'){
      rotor(g);
      for(const x of [100,125,150,178,204])g.append(proton(x,37));
      g.append(ln('M213 40 Q227 45 226 59 V103 Q223 113 198 127',c.charge,1.3,{'stroke-dasharray':'3 4'}),proton(224,40+78*motion));
      const spoke=groupAt(226,125);spoke.append(ln('M-16 0 H16 M0 -8 V8',c.gold,2.4));
      spoke.setAttribute('transform','translate(226 125) rotate('+(motion*180)+')');g.append(spoke);
      g.append(txt(119,128,'АДФ + Фн'),arrow(150,124),txt(310,130,'АТФ',c.gold,{'font-weight':700,'font-size':17}));
    }else{
      for(const xx of [98,180,261])g.append(svg('rect',{x:xx-13,y:58,width:26,height:43,rx:8,fill:'#284d64',stroke:c.electron,'stroke-width':2}));
      if(key==='chain'){
        g.append(ln('M63 113 Q77 77 98 77 H261 Q282 78 298 110',c.electron,2,{'stroke-dasharray':'4 4'}),
          circ(98+163*motion,77,5,c.electron),txt(55,128,'Донор e⁻',c.electron),txt(324,126,'O₂ → H₂O',c.electron));
        for(const x of [99,261])g.append(proton(x,109-motion*73));
      }else{
        for(let i=0;i<8;i++)g.append(proton(61+i*34,38+(i%2)*7));
        for(const x of [95,259])g.append(proton(x,116-motion*70));
        g.append(proton(177,126),txt(293,153,'Меньше H⁺',c.charge));
      }
    }
    return;
  }
  g.append(svg('rect',{x:0,y:0,width:400,height:175,fill:c.mat}));
  if(key==='krebs'){
    const cx=183,cy=82,rx=58,ry=38;
    g.append(svg('ellipse',{cx,cy,rx,ry,fill:'none',stroke:'#659787','stroke-width':2.5}),ln('M230 58 l9 5 -1 -9',c.carbon));
    g.append(carbon(51,63,2),arrow(77,61),txt(56,96,'Ацетил · 2C'));
    for(const [x,y,n] of [[129,73,4],[178,45,6],[239,78,5],[191,119,4]])g.append(carbon(x,y,n));
    g.append(circ(cx+rx*Math.cos(motion*2*Math.PI),cy+ry*Math.sin(motion*2*Math.PI),4.5,c.gold),
      txt(321,70,'2 CO₂ за оборот',c.carbon),txt(318,92,'Переносчики e⁻',c.electron),
      txt(200,158,'Акцептор с четырьмя атомами C восстанавливается',c.muted));
  }else if(key==='pyruvate'){
    g.append(carbon(65,68,3),txt(65,106,'Пируват · 3C'),arrow(111,68),carbon(208,68,2),
      txt(202,106,'Ацетил-КоА · 2C'),carbon(245+59*motion,68-26*motion,1),
      txt(312,78,'CO₂',c.carbon),txt(201,150,'Электроны принимает переносчик',c.electron));
  }else if(key==='ferment'){
    const yeast=context.alcohol;
    g.append(carbon(82,73,3),txt(82,106,'Пируват'),arrow(135,72),carbon(246,73,yeast?2:3),txt(246,106,yeast?'Этанол':'Лактат'));
    if(yeast)g.append(carbon(300+23*motion,58-14*motion,1),txt(341,68,'CO₂',c.carbon));
    g.append(txt(196,148,'НАДН → НАД⁺',c.electron),circ(155+75*motion,124,3.8,c.electron));
  }else{
    g.append(carbon(61,74,6),txt(61,111,'Глюкоза · 6C'),arrow(105,73),
      ln('M141 73 Q172 73 196 51 M141 73 Q172 73 196 96',c.carbon,2),
      carbon(225,50,3),carbon(225,98,3),txt(321,79,'2 пирувата · 3C'),
      circ(142+57*motion,73-22*motion,3.8,c.gold),
      txt(200,152,context.arch?'Архейный вариант расщепления сахара':'Баланс гликолиза на одну глюкозу: +2 АТФ',c.gold));
  }
}
export function energyFigure(key,context){
  const picture=svg('svg',{viewBox:'0 0 400 175',role:'img','aria-label':'Крупный план: '+context.label});
  const fixed=svg('g');picture.append(fixed);let last=-1;
  function show(phase){
    // Quantization limits SVG rebuilds during playback while keeping manual scrubbing smooth.
    const n=Math.round(phase*32);if(n===last)return;last=n;
    fixed.replaceChildren();stepScene(fixed,key,n/32,context);
  }
  show(.5);
  return {picture,show};
}

export function couplingFigure(prok){
  const pic=svg('svg',{viewBox:'0 -25 400 235',role:'img','aria-label':'Протонные потоки в мембране'});
  const g=svg('g');pic.append(svg('rect',{x:0,y:-25,width:400,height:235,fill:c.mat}),g);
  membrane(g);rotor(g);
  g.append(svg('rect',{x:0,y:-25,width:400,height:25,fill:c.side}),
    txt(200,-6,prok?'Снаружи мембраны':'Межмембранное пространство'),
    txt(200,201,prok?'Цитозоль':'Матрикс митохондрии'));
  for(const x of [49,71,93])g.append(svg('rect',{x:x-11,y:x===71?46:53,width:22,height:x===71?68:54,rx:9,fill:'#204973',stroke:c.electron,'stroke-width':1.6}));
  const flow=svg('g');g.append(txt(71,138,'Дыхательная цепь',c.electron),txt(226,162,'АТФ-синтаза',c.gold),flow);
  return {pic,draw(mode,s){
    flow.replaceChildren();
    for(let i=0;i<20;i++)flow.append(i<Math.round(20*s.g)?proton(18+((i*7)%20)*19,9+i%3*15):proton(278+i%7*17,124+Math.floor(i/7)*14));
    if(mode==='leak')flow.append(svg('rect',{x:321,y:53,width:24,height:54,fill:'#321e28',rx:7,stroke:c.charge,'stroke-width':2}));
    if(mode==='block')flow.append(ln('M214 66 l24 30 m0 -30 l-24 30','#ff867f',5));
    const arm=ln('M210 125 H242 M226 116 V134',c.gold,3);
    arm.setAttribute('transform','rotate('+(s.angles[1]*260)+' 226 125)');
    flow.append(arm,txt(71,158,mode==='anoxia'?'Нет O₂':'O₂ → H₂O',c.electron),
      txt(334,177,mode==='leak'?'Обход → тепло':'',c.charge));
    [s.oxygen,s.atp,mode==='leak'?s.loss:0].forEach((v,i)=>{
      if(v<.008)return;
      const x=[71,226,333][i],d=i===0?-1:1;
      const lane=ln('M'+x+' '+(80-d*32)+' v'+(d*64)+' m-6 '+(-d*7)+' l6 '+(d*7)+' 6 '+(-d*7),'#fff4d8',1.8);
      lane.setAttribute('opacity',Math.min(1,.25+v));flow.append(lane);
      for(let j=0;j<2;j++)flow.append(proton(x,80+d*64*((s.angles[i]*2+j*.5)%1-.5)));
    });
  }};
}
