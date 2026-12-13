import {conduction} from './chemistry-conduction.js';
import {append, node, svg} from './substance-ui.js';

let saltInstance = 0;
const clamp = t => Math.max(0, Math.min(1, t));
const blend = (a, b, t) => a + (b - a) * t;
function ease(t, from, to) {
  const x = clamp((t - from) / (to - from));
  return x * x * (3 - 2 * x);
}

const stops = [
  {at: 0, name: 'Стакан', title: 'Кристалл на дне стакана',
    text: 'В прозрачной воде видны зёрна поваренной соли. Приблизь отмеченное зерно, чтобы рассмотреть его поверхность.'},
  {at: 38, name: 'Решётка', title: 'У поверхности кристалла',
    text: 'В кристалле NaCl чередуются ионы Na⁺ и Cl⁻. Внутри идеальной решётки каждый ион окружён шестью ближайшими ионами противоположного знака. У поверхности соседей меньше.'},
  {at: 67, name: 'Отделение', title: 'Вода окружает поверхностные ионы',
    text: 'Полярные молекулы воды ориентируются в электрическом поле поверхностных ионов. На схеме два соседних иона покидают решётку. В настоящем растворе отдельные события происходят в разное время.'},
  {at: 100, name: 'Раствор', title: 'Гидратированные ионы в растворе',
    text: 'К Na⁺ обращён кислород воды с частичным отрицательным зарядом, к Cl⁻ — водород с частичным положительным зарядом. Соседи в гидратной оболочке постоянно меняются. Видно несколько молекул из трёхмерного окружения.'}
];

function radial(defs, id, colors, cx='32%', cy='25%') {
  const g = svg('radialGradient', {id, cx, cy, r:'78%'});
  colors.forEach(([offset,color]) => g.append(svg('stop', {offset, 'stop-color':color})));
  defs.append(g);
}
function linear(defs, id, colors, x2='0%', y2='100%') {
  const g = svg('linearGradient', {id,x1:'0%',y1:'0%',x2,y2});
  colors.forEach(([offset,color,opacity=1]) => g.append(svg('stop', {offset,'stop-color':color,'stop-opacity':opacity})));
  defs.append(g);
}
const path = (d, attrs={}) => svg('path', {d,...attrs});
const circ = (cx,cy,r,fill,attrs={}) => svg('circle',{cx,cy,r,fill,...attrs});
const stroke = (color,width=1) => ({fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});
function line(parent, x1,y1,x2,y2,color,width=1) {
  parent.append(svg('line',{x1,y1,x2,y2,stroke:color,'stroke-width':width,'stroke-linecap':'round'}));
}
function crystal(parent,x,y,s,tilt) {
  const g=svg('g',{transform:'translate('+x+' '+y+') rotate('+tilt+') scale('+s+')'});
  g.append(path('M-16 -6 L2 -15 20 -7 2 3Z',{fill:'#d7edf0',stroke:'#e9f4ed','stroke-width':.8}),
    path('M-16 -6 L2 3 2 22 -15 12Z',{fill:'#a4c5c6',stroke:'#b9d1cf','stroke-width':.8}),
    path('M2 3 L20 -7 20 12 2 22Z',{fill:'#628d99',stroke:'#b9d1cf','stroke-width':.8}),
    path('M-11 -5 L2 -11 14 -6 M-10 -2 L1 3 M6 4 L16 -2 M5 10 L17 4',stroke('#f3f5e6',.7)));
  parent.append(g);
}
function makeBeaker(uid, defs) {
  const group=svg('g'), vessel='M217 79 Q220 220 234 351 Q236 372 355 376 Q472 375 481 356 Q500 182 503 79';
  const inner='M222 79 Q227 242 240 350 Q243 365 354 369 Q465 368 475 351 Q489 203 497 79Z';
  const clip=svg('clipPath',{id:uid+'glass-clip'});
  clip.append(path(inner));defs.append(clip);
  const clipped=svg('g',{'clip-path':'url(#'+uid+'glass-clip)'});
  group.append(svg('ellipse',{cx:360,cy:377,rx:184,ry:12,fill:'#07101b',opacity:.68}),
    path(vessel+'Z',{fill:'url(#'+uid+'glass)'}));
  clipped.append(path('M191 148 Q248 133 353 139 T526 145 L518 390 199 390Z',{fill:'url(#'+uid+'water)'}),
    svg('ellipse',{cx:360,cy:146,rx:154,ry:13,fill:'#91dedc',opacity:.24}),
    path('M217 147 C265 161 449 160 500 145',stroke('#ceece2',2)));
  const grains=[[288,342,.6,-5],[317,351,.76,12],[349,344,1.05,-6],[389,346,.56,19],[410,338,.43,4],[365,356,.55,13],[332,359,.4,-14]];
  grains.forEach(args=>crystal(clipped,...args));
  group.append(clipped,path(vessel,stroke('#bad4d7',2)),
    path('M226 112 Q232 207 241 289 M488 116 Q482 244 472 328',stroke('#e5f7ea',3)),
    path('M238 355 Q276 376 366 375 Q452 373 474 358',stroke('#dae6dd',2)),
    svg('ellipse',{cx:360,cy:79,rx:143,ry:15,fill:'none',stroke:'#b9d4d8','stroke-width':2}),
    path('M219 79 Q260 96 361 94 Q452 94 485 86',stroke('#e4ede3',1)));
  for(let i=0;i<5;i++)line(group,451,181+i*27,469-(i%2)*6,181+i*27,'#badfdc',1.8);
  const target=svg('g');
  target.append(circ(351,344,31,'none',{stroke:'#f9d99d','stroke-width':1.4,'stroke-dasharray':'4 5'}),
    path('M379 330 L405 309 433 309',stroke('#f9d99d',1.4)));
  group.append(target);
  return {group,target};
}

function shellWater(uid,x,y,angle,size) {
  const g=svg('g',{transform:'translate('+x+' '+y+') rotate('+angle+') scale('+size+')'});
  // The symmetry axis points from oxygen towards the two hydrogen atoms; H–O–H ≈ 104.5°.
  const hx=7.65, hy=9.9;
  for(const direction of [-1,1]) {
    line(g,0,0,hx,hy*direction,'#e1aaa5',3);
    g.append(circ(hx,hy*direction,4.2,'url(#'+uid+'h)',{stroke:'#e9eff1','stroke-width':.65}));
  }
  g.append(circ(0,0,7,'url(#'+uid+'o)',{stroke:'#f9af9f','stroke-width':.75}));
  return g;
}

function ion(uid,sodium,x,y,r,marked=false) {
  const g=svg('g',{transform:'translate('+x+' '+y+')'});
  g.append(circ(0,0,r,'url(#'+uid+(sodium?'na':'cl')+')',{stroke:sodium?'#beb3f4':'#9ae6cc','stroke-width':marked?1.7:1}));
  if(marked)g.append(svg('text',{x:0,y:0,'dominant-baseline':'central','text-anchor':'middle',
    fill:'#0c1530',stroke:'#ffffff90','stroke-width':2,'paint-order':'stroke','font-size':r*.93,'font-weight':750},sodium?'Na⁺':'Cl⁻'));
  return g;
}

function makeMolecular(uid) {
  const group=svg('g');
  const lattice=svg('g');
  const point=(i,j,k)=>[87+i*48+k*20.5,340-j*48-k*13];
  const detached=(i,j,k)=>i===3&&k===0&&(j===2||j===3);
  // Three planes of a cubic alternating-ion lattice, drawn from back to front.
  for(let k=2;k>=0;k--){
    const layer=svg('g',{opacity:1-k*.19});
    for(let i=0;i<=3;i++)for(let j=0;j<=3;j++){
      if(detached(i,j,k))continue;
      const [x,y]=point(i,j,k);
      for(const [a,b,c] of [[i+1,j,k],[i,j+1,k],[i,j,k+1]]){
        if(a>3||b>3||c>2||detached(a,b,c))continue;
        const [u,v]=point(a,b,c);
        line(layer,x,y,u,v,'#5e7d89',1.1);
      }
    }
    for(let j=3;j>=0;j--)for(let i=0;i<=3;i++){
      if(detached(i,j,k))continue;
      const sodium=(i+j+k)%2===0;
      const [x,y]=point(i,j,k);
      layer.append(ion(uid,sodium,x,y,sodium?11:15,i===1&&j===1&&k===0||i===2&&j===1&&k===0));
    }
    lattice.append(layer);
  }
  const movingEdges=svg('g');
  const points=[point(3,3,0),point(3,2,0)];
  for(const [r,j] of [[0,3],[1,2]]){
    const [x,y]=points[r];
    for(const [u,v] of [point(2,j,0),point(3,j,1)])line(movingEdges,x,y,u,v,'#7595a2',1.25);
  }
  line(movingEdges,...points[0],...points[1],'#7595a2',1.25);
  line(movingEdges,...points[1],...point(3,1,0),'#7595a2',1.25);
  group.append(lattice,movingEdges);

  // The deep solvent layer moves less than the focal plane during magnification.
  const background=svg('g',{'pointer-events':'none'}),layers=[];
  let seed=79;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  for(let plane=0;plane<3;plane++){
    const layer=svg('g',{opacity:[.18,.32,.6][plane]});
    for(let i=0;i<180/(plane+1);i++){
      const x=random()*800-40,y=random()*470-30;
      if(plane>0&&(Math.hypot(x-464,y-158)<78||Math.hypot(x-554,y-287)<85||
         (x>30&&x<320&&y>125&&y<370)))continue;
      layer.append(shellWater(uid,x,y,360*random(),(.22+plane*.19)*(.65+.7*random())));
    }
    layers.push(layer);background.append(layer);
  }
  group.prepend(background);
  const bodies=points.map(([x,y],index)=>{
    const sodium=index===0;
    const g=svg('g'),waters=svg('g'),rings=svg('g');
    const radius=sodium?39:45;
    const angles=sodium?[-97,-20,51,127,194]:[-134,-56,11,82,157];
    const placements=angles.map((degrees,n)=>{
      const theta=degrees*Math.PI/180;
      // Sodium attracts the oxygen side. One O–H bond points at chloride.
      const orientation=degrees+(sodium?0:180-52.25);
      const ox=Math.cos(theta)*radius,oy=Math.sin(theta)*radius;
      const hx=ox+(sodium?-7:12)*Math.cos(theta), hy=oy+(sodium?-7:12)*Math.sin(theta);
      const edge=sodium?13:18;
      const guide=linePoints(Math.cos(theta)*edge,Math.sin(theta)*edge,
        sodium?hx:ox-12*Math.cos(theta),sodium?hy:oy-12*Math.sin(theta));
      rings.append(path(guide,{...stroke('#b5c5ce',.9),'stroke-dasharray':'2 4'}));
      const water=shellWater(uid,0,0,orientation,.94);
      waters.append(water);
      return {water,ox,oy,orientation,n};
    });
    const particle=ion(uid,sodium,0,0,sodium?15:20,true);
    g.append(rings,waters,particle);group.append(g);
    return {g,rings,placements,x,y};
  });
  return {group,bodies,movingEdges,layers};
}
function linePoints(x,y,u,v){return 'M'+x+' '+y+' L'+u+' '+v;}

export function saltModel() {
  const uid='salt-cut-'+(++saltInstance)+'-';
  const root=node('section','salt-scene');
  const head=node('h3','','Как растворяется соль');
  const canvas=svg('svg',{viewBox:'0 0 720 410',class:'salt-canvas',role:'img','aria-labelledby':uid+'accessible'});
  canvas.append(svg('title',{id:uid+'accessible'},'Растворение кристалла хлорида натрия в воде'));
  const defs=svg('defs');
  radial(defs,uid+'na',[['0%','#f0e2ff'],['29%','#ba9fe7'],['77%','#563985'],['94%','#392852'],['100%','#ccacff']]);
  radial(defs,uid+'cl',[['0%','#d9ffee'],['34%','#88d3b9'],['83%','#185859'],['100%','#76d5ae']]);
  radial(defs,uid+'o',[['0%','#ffe3cc'],['43%','#ea9b8c'],['100%','#ab605d']]);
  radial(defs,uid+'h',[['0%','#fffcef'],['100%','#bad2e2']]);
  radial(defs,uid+'back',[['0%','#243f4b'],['63%','#172d3a'],['100%','#101d2c']],'52%','48%');
  linear(defs,uid+'water',[['0%','#619caa',.32],['72%','#2e677b',.62],['100%','#334e61',.85]]);
  linear(defs,uid+'glass',[['0%','#aacecf',.19],['14%','#b7d7e2',.07],['55%','#afd0d6',.02],['100%','#cfe2df',.19]],'100%','0%');
  const macro=makeBeaker(uid,defs),micro=makeMolecular(uid);
  canvas.append(defs,svg('rect',{x:0,y:0,width:720,height:410,fill:'url(#'+uid+'back)'}),macro.group,micro.group);
  const controls=node('div','salt-controls');
  const input=node('input','salt-range');input.type='range';input.min='0';input.max='100';input.step='.1';input.value='0';
  input.setAttribute('aria-label','Переход от стакана к раствору');
  const jumps=node('div','salt-stops');
  const buttons=stops.map((stop,index)=>{
    const b=node('button','salt-stop',stop.name);b.type='button';
    b.onclick=()=>jump(index);jumps.append(b);return b;
  });
  const title=node('strong','salt-caption-title');
  const text=node('p','salt-explanation');
  const legend=node('div','salt-legend');
  [['na','Na⁺'],['cl','Cl⁻'],['o','O · δ−'],['h','H · δ+']].forEach(([cls,name])=>{
    const dot=node('i','salt-key salt-key-'+cls);dot.setAttribute('aria-hidden','true');
    legend.append(append(node('span'),dot,node('span','',name)));
  });
  let active=-1,current=0,frame=null;
  function paint(value) {
    current=value;
    const t=value/100;
    const zoom=ease(t,.04,.39);
    const dissolve=ease(t,.20,.40);
    macro.group.setAttribute('opacity',1-dissolve);
    macro.group.setAttribute('transform','translate('+blend(351,347,zoom)+' '+blend(344,219,zoom)+') scale('+Math.exp(zoom*1.65)+') translate(-351 -344)');
    macro.target.setAttribute('opacity',1-ease(t,0,.15));
    micro.group.setAttribute('opacity',dissolve);
    const scale=blend(.63,1,ease(t,.17,.42));
    micro.group.setAttribute('transform','translate('+blend(347,231,zoom)+' '+blend(219,196,zoom)+') scale('+scale+') translate(-231 -196)');
    micro.layers.forEach((g,i)=>g.setAttribute('transform','translate('+((i+1)*9*(t-.6))+' '+((i+1)*-13*(t-.5))+')'));
    const hydration=ease(t,.39,.78);
    micro.movingEdges.setAttribute('opacity',1-ease(t,.45,.54));
    const destinations=[[464,158],[554,287]];
    micro.bodies.forEach((body,index)=>{
      const split=ease(t,.47+index*.045,.84+index*.045);
      const bx=blend(body.x,destinations[index][0],split);
      const by=blend(body.y,destinations[index][1],split)-(index===0?37:11)*Math.sin(split*Math.PI);
      body.g.setAttribute('transform','translate('+bx+' '+by+')');
      body.rings.setAttribute('opacity',ease(t,.71,.88)*.85);
      body.placements.forEach(({water,ox,oy,orientation,n})=>{
        // Before detachment water can reach the solvent side, while sites inside the crystal are occluded.
        const h=ox<0?ease(t,.56+index*.03,.83):hydration;
        const spread=1+(1-h)*.75;
        water.setAttribute('opacity',h);
        water.setAttribute('transform','translate('+(ox*spread)+' '+(oy*spread)+') rotate('+
          (orientation+(1-h)*(n%2?70:-55))+') scale(.94)');
      });
    });
    legend.style.visibility=dissolve>.45?'visible':'hidden';
    const stage=t<.26?0:t<.50?1:t<.81?2:3;
    if(active!==stage){
      active=stage;title.textContent=stops[stage].title;text.textContent=stops[stage].text;
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===stage)));
    }
    input.value=String(value);input.setAttribute('aria-valuetext',Math.round(value)+' %, '+stops[stage].name);
  }
  function stopMotion(){if(frame!==null){cancelAnimationFrame(frame);frame=null;}}
  function jump(index){
    stopMotion();
    const target=stops[index].at, initial=current;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(target-initial)<1){paint(target);return;}
    const begin=performance.now(),duration=180+Math.abs(target-initial)*5;
    const tick=now=>{
      if(!root.isConnected||root.closest('[hidden]')||document.querySelector('.discovery-sheet[open]')){frame=null;return;}
      const t=clamp((now-begin)/duration);
      paint(blend(initial,target,t*t*(3-2*t)));
      if(t<1)frame=requestAnimationFrame(tick);else frame=null;
    };
    frame=requestAnimationFrame(tick);
  }
  input.addEventListener('input',()=>{stopMotion();paint(Number(input.value));});
  controls.append(input,jumps);
  root.append(head,canvas,controls,title,text,legend,conduction());paint(0);
  return root;
}
