// Fixed branch sites and growth thresholds keep the same crystal on rewind.
// The enlarged view and the deposit share the geometry of the central seed.
export function silverTree(t,surface,{el,line,gradient,caption}){
  const u=Math.min(1,t*6),y=surface-4+77*u;
  const wire='M291 13 V'+(y-10)+' q0 10 10 10 h9 q10 0 10 -10 V'+(y-54);
  for(const [w,c] of [[10,'#452a25'],[8,'#be5d32'],[5,'#e88c4b'],[2,'#ffd9a1']])line(wire,c,w);
  const growth=Math.max(0,(t-.09)/.91);
  const plume=gradient('blue-cloud',[[0,'#1ea7ff',.85],[.32,'#14a3ef',.28],[.6,'#0892f9',0]],true);
  el('ellipse',{cx:305,cy:surface+52,rx:Math.min(89,26+growth*104),ry:50,opacity:Math.min(.83,growth*6)*(1-.7*growth),fill:plume});
  const paths=['','',''];
  function tree(x,y,angle,size,seed,progress,zoom){
    function grow(x0,y0,theta,len,depth,start){
      const frac=Math.min(1,(progress-start)/(.23+depth*.145));
      if(frac<=0)return;
      const dx=Math.cos(theta)*len,dy=Math.sin(theta)*len;
      const edge='M'+x0.toFixed(2)+' '+y0.toFixed(2)+'l'+(frac*dx).toFixed(2)+' '+(frac*dy).toFixed(2);
      paths[depth]+=edge;
      if(depth===0)return;
      const tips=depth===2?14+seed%6:8;
      for(let j=1;j<=tips;j++){
        const at=j/(tips+1);
        if(at>=frac)break;
        const sign=j%2?1:-1;
        const k=.1+.26*(1-at)+.08*Math.sin(seed*17+j*1.6);
        grow(x0+dx*at,y0+dy*at,theta+sign*(.88+.12*Math.cos(seed+j)),len*k,depth-1,start+at*(.23+depth*.145)+.02);
      }
    }
    grow(x,y,angle,size*zoom,2,0);
  }
  function draw(scale){
    paths.forEach((d,i)=>{
      if(!d)return;
      line(d,'#46566f',(.85+i*.5)*scale);
      line(d,['#bdcede','#e9f5ff','#ffffff'][i],(.5+i*.38)*scale);
      paths[i]='';
    });
  }
  for(let i=0;i<36;i++){
    const h=(i*17%37)/37*49;
    if(y-h<surface+14)continue;
    const right=i%2,angle=(right?0:Math.PI)+(i%5-2)*.21;
    tree(right?323:288,y-h-5,angle,7+(i*19%26),i,growth-.06-(i*11%23)/90,1);
  }
  tree(305,y+3,Math.PI/2,31,8,growth,1);
  draw(1);
  const lens=gradient('silver-view',[[0,'#285579'],[1,'#101e31']],true);
  el('circle',{cx:511,cy:161,r:83,fill:lens,stroke:'#b2cfe3','stroke-width':1.4});
  line('M466 105 H556','#a94d2b',10);
  line('M466 103 H556','#f5b475',3);
  tree(511,109,Math.PI/2,31,8,growth,3.8);
  draw(2.4);
  line('M305 '+(y+3)+' L423 161','#91b4d2',.85).setAttribute('stroke-dasharray','3 5');
  caption(511,63,'Участок проволоки','middle');
  caption(511,268,growth>0?'Кристалл Ag':'Медь','middle');
  caption(28,114,t===0?'Раствор AgNO₃':'Ионы Cu²⁺');
  line('M36 126 H145 L221 167','#9db8d3',1);
  caption(256,36,'Cu','end');
  line('M261 31 H286','#edc796',1);
}
