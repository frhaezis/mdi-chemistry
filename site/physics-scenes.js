import {append,canvas,hot,svg,text} from './explorer-ui.js';
const circle=(cx,cy,r,fill,opacity=1)=>svg('circle',{cx,cy,r,fill,opacity});
const stroke=(d,color,width=2,opacity=1,other={})=>svg('path',{d,fill:'none',stroke:color,'stroke-width':width,opacity,'stroke-linecap':'round','stroke-linejoin':'round',...other});
const teal='#9adfcf',pink='#eeade4',gold='#ffd686',blue='#9acaff';
const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const stars=(w,h,count,seed=1)=>Array.from({length:count},(_,i)=>circle((rand(i+seed)-.5)*w,(rand(i+318+seed)-.5)*h,rand(i+97)*1.25+.32,i%7?blue:gold,.25+rand(i+80)*.58));
function spiral(color=blue){
  return Array.from({length:102},(_,i)=>{
    const arm=i%3, a=arm*2.094+i*.065, r=6+i*.67;
    const x=Math.cos(a)*r+(rand(i)-.5)*19,y=Math.sin(a)*r*.63+(rand(i+44)-.5)*16;
    return circle(x,y,rand(i+73)+.5,i%9===0?pink:color,.28+rand(i+8)*.62);
  });
}
function atom(){
  const nodes=[circle(0,0,45,'#2c506a',.42),circle(0,0,28,'#5478a1',.3),circle(0,0,12,'#8dc6ea',.26),circle(0,0,5,gold,.95)];
  for(let i=0;i<34;i++){
    const a=rand(i+21)*2*Math.PI,r=7+rand(i+9)*42;
    nodes.push(circle(Math.cos(a)*r,Math.sin(a)*r,rand(i+19)+.4,blue,.38));
  }
  return nodes;
}
function photon(){
  return [stroke('M-54 0 C-46-27 -34-27 -26 0 S-6 28 3 0 S23-27 31 0 S44 15 54 0',gold,3.8,.85),
    stroke('M-54 0 C-46-27 -34-27 -26 0 S-6 28 3 0 S23-27 31 0 S44 15 54 0',gold,12,.16)];
}
export function cosmosArt(kind){
  const g=svg('g',{class:'cosmos-illustration'});
  if(kind==='grid'){
    for(let i=-5;i<=5;i++){
      const n=i*15;
      g.append(stroke('M'+n+' -65 Q'+(n*.45)+' 0 '+n+' 65',blue,1.3,.52),
        stroke('M-83 '+n+' Q0 '+(n*.40)+' 83 '+n,pink,1.3,.44));
    }
    for(const [x,y] of [[-60,-46],[57,-31],[-39,49],[42,37]])g.append(circle(x,y,2.4,gold),circle(x,y,7,gold,.12));
  }else if(kind==='plasma'){
    g.append(circle(0,0,68,'#864b56',.22),circle(0,0,47,'#d58280',.17));
    for(let i=0;i<37;i++){
      const r=rand(i+5)*74,a=rand(i+36)*6.28,x=r*Math.cos(a),y=r*Math.sin(a)*.75;
      const col=[gold,pink,teal][i%3];
      g.append(i%4===0?stroke('M'+x+' '+y+' q10 -11 17 2 t9 0',col,1.5,.7):circle(x,y,rand(i+6)*3+2,col,.48+rand(i+4)*.5));
    }
  }else if(kind==='particle'){
    g.append(circle(0,0,53,pink,.08),circle(0,0,45,blue,.13),circle(0,0,21,pink,.26),circle(0,0,9,gold,.96));
    for(const [x,y] of [[-28,18],[-18,-23],[32,-14],[17,24]])g.append(stroke('M0 0 L'+x+' '+y,blue,1.4,.72),circle(x,y,4.4,teal));
  }else if(kind==='nucleus'){
    g.append(circle(0,0,57,gold,.12),circle(0,0,44,pink,.1));
    for(const [i,[x,y]] of [[-22,-12],[4,-23],[18,1],[-13,14],[10,25],[-29,19]].entries()){
      g.append(circle(x,y,13,i%2?blue:gold,.76),circle(x-3,y-4,4,'#fff5ce',.5));
    }
  }else if(kind==='atom')g.append(...atom());
  else if(kind==='light')g.append(...stars(154,105,24,7),...photon());
  else if(kind==='recomb'){
    const a=append(svg('g',{transform:'translate(-52 0) scale(.8)'}),...atom());
    const b=append(svg('g',{transform:'translate(53 0) scale(.75)'}),...photon());
    g.append(a,b);
  }else if(kind==='gas'){
    for(let i=0;i<88;i++){
      const a=rand(i+21)*6.28,r=rand(i+174)*75;
      g.append(circle(Math.cos(a)*r,Math.sin(a)*r*.65,rand(i+13)*2.6+.5,i%5?blue:pink,.2+rand(i+98)*.62));
    }
    g.append(circle(0,0,25,blue,.11));
  }else if(kind==='star'){
    g.append(...stars(164,125,23,37),circle(0,0,53,gold,.075),circle(0,0,40,gold,.15),circle(0,0,26,gold,.45),
      circle(0,0,16,gold),circle(-3,-4,9,'#fff5cb'));
    for(let i=0;i<8;i++){const a=i*Math.PI/4;g.append(stroke('M'+Math.cos(a)*33+' '+Math.sin(a)*33+' L'+Math.cos(a)*54+' '+Math.sin(a)*54,gold,1.6,.64))}
  }else if(kind==='web'){
    const pts=[[-65,-25],[-37,26],[-13,-42],[0,9],[27,-26],[58,7],[37,46],[70,-37]];
    for(const [i,[a,b]] of [[0,1],[0,2],[0,3],[1,3],[1,6],[2,3],[2,4],[3,4],[3,5],[3,6],[4,7],[4,5],[5,7],[5,6]].entries()){
      const [x,y]=pts[a],[u,v]=pts[b];
      g.append(stroke('M'+x+' '+y+' Q'+((x+u)/2+4)+' '+((y+v)/2+8)+' '+u+' '+v,i%3?blue:pink,7,.13),
        stroke('M'+x+' '+y+' L'+u+' '+v,blue,1.3,.53));
    }
    for(const [x,y] of pts)g.append(circle(x,y,4.5,gold,.86),circle(x,y,10,pink,.2));
  }else{
    g.append(...stars(174,132,27),...spiral(),circle(0,0,11,gold,.31),circle(0,0,3,'#fff5db'));
  }
  return g;
}

export function cosmoBackdrop(view,w,h){
  const g=append(svg('g',{transform:'translate('+w/2+' '+h/2+')','aria-hidden':'true'}),...stars(w,h,w>750?116:52));
  view.append(g);
}
export function cosmosCardArt(kind,pick,id,selected){
  const panel=canvas('0 0 390 168','Характерные структуры · учебная схема','cosmos-card-art');
  cosmoBackdrop(panel,390,168);
  if(kind==='recomb'){
    for(const [id,title,x,y] of [['atom','Атом',111,77],['photon','Фотон',270,77]]){
      const hotspot=hot(svg('g',{transform:'translate('+x+' '+y+')','data-recombination':id}),title,()=>pick(id));
      hotspot.setAttribute('aria-pressed',String(selected===id));hotspot.classList.toggle('is-chosen',selected===id);
      hotspot.append(svg('circle',{r:63,fill:'transparent',stroke:'#9ba7df','stroke-opacity':'.35'}),cosmosArt(id==='atom'?'atom':'light'));
      const label=text(0,69,title);label.setAttribute('text-anchor','middle');hotspot.append(label);panel.append(hotspot);
    }
  }else if(['proton','neutron','hydrogenN','heliumN','lithiumN'].includes(id)){
    const subatomic=id==='proton'||id==='neutron';
    const kinds={proton:['u','u','d'],neutron:['u','d','d'],hydrogenN:['p'],heliumN:['p','n','p','n'],lithiumN:['p','n','p','n','n','p','n']}[id];
    const spots=kinds.length===1?[[195,75]]:kinds.map((_,i)=>[195+Math.cos(i*6.283/kinds.length)*(kinds.length>=6?37:30),75+Math.sin(i*6.283/kinds.length)*(kinds.length>=6?34:27)]);
    panel.append(circle(195,75,60,pink,.10));
    kinds.forEach((key,i)=>{
      const [x,y]=spots[i],r=kinds.length>4?14:19;
      panel.append(circle(x,y,r,['p','u'].includes(key)?gold:blue,.78));
      const mark=text(x,y+5,key,'cosmo-particle-symbol');mark.setAttribute('text-anchor','middle');panel.append(mark);
    });
    const label=text(195,151,subatomic?'u и d — валентные кварки':'p — протон · n — нейтрон');
    label.setAttribute('text-anchor','middle');panel.append(label);
  }else{
    const g=cosmosArt(kind);g.setAttribute('transform','translate(195 84) scale(1.05)');panel.append(g);
  }
  return panel;
}
