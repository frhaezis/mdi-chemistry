import {svg} from './substance-ui.js';

export const colors={Si:'#ffd179',H:'#b4daff',C:'#bacadd',N:'#98acf9',O:'#ffb2b6',Cl:'#95e0ab',S:'#ffd27a',P:'#ffc79b'};
const shadows={Si:'#885923',H:'#315983',C:'#334055',N:'#384974',O:'#803749',Cl:'#2f6449',S:'#795b28',P:'#804732'};
const selected='#96f3d9';
const line=(a,b,color,width,more={})=>svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:color,'stroke-width':width,'stroke-linecap':'round',...more});
const text=(x,y,value,fill,size,props={})=>svg('text',{x,y,fill,'font-size':size,'text-anchor':'middle','dominant-baseline':'central',...props},value);
const circ=(x,y,r,fill,props={})=>svg('circle',{cx:x,cy:y,r,fill,...props});
const vector=(a,b)=>a.map((v,i)=>b[i]-v);
const unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const offset=(a,dir,step)=>a.map((v,i)=>v+dir[i]*step);
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
export const atomPos=a=>a.slice(2,5);
export const distance=(a,b)=>Math.hypot(...vector(atomPos(a),atomPos(b)))*100;
export function angle(atoms,[i,j,k]){
  const v=unit(vector(atomPos(atoms[j]),atomPos(atoms[i]))),w=unit(vector(atomPos(atoms[j]),atomPos(atoms[k])));
  return Math.acos(Math.max(-1,Math.min(1,v.reduce((sum,n,t)=>sum+n*w[t],0))))*180/Math.PI;
}
export function localAngles(bonds,selectedIndex){
  const [a,b]=bonds[selectedIndex], angles=[];
  for(const [i,j] of bonds){
    if(i===a&&j!==b)angles.push([j,a,b]);else if(j===a&&i!==b)angles.push([i,a,b]);
    if(i===b&&j!==a)angles.push([a,b,j]);else if(j===b&&i!==a)angles.push([a,b,i]);
  }
  return angles;
}
let uid=0;
function point(x,y){return [x,y];}
function tagBond(g,index){
  g.dataset.bond=String(index);
  g.setAttribute('class','cm-pick');
  return g;
}

export function spatial(atoms,bonds,aromatic,state,{clouds=false,onChange,onSelect}){
  const id='cm-atom-'+(++uid)+'-';
  const picture=svg('svg',{viewBox:'0 0 480 295',class:'cm-field cm-spatial',tabindex:'0',role:'group',
    'aria-label':'Пространственная модель. Для вращения используй стрелки клавиатуры или перетаскивание.'});
  const defs=svg('defs');
  for(const symbol of new Set(atoms.map(a=>a[0]))){
    const fill=svg('radialGradient',{id:id+symbol,cx:'29%',cy:'25%',r:'83%'});
    for(const [pos,color] of [[0,'#ffffff'],[.18,colors[symbol]],[.78,shadows[symbol]],[1,'#152339']])fill.append(svg('stop',{offset:pos,'stop-color':color}));
    defs.append(fill);
  }
  const layer=svg('g');picture.append(defs,layer);
  const xyz=atoms.map(atomPos), bond=()=>bonds[state.edge];
  const extent=Math.max(1.7,...xyz.map(p=>Math.hypot(...p)));
  const styles={sigma:{color:'#78e1be',alpha:.34},pi:{color:'#b8a0fa',alpha:.42}};
  function draw(){
    const a=Math.cos(state.yaw),b=Math.sin(state.yaw),c=Math.cos(state.pitch),d=Math.sin(state.pitch);
    const scale=Math.min(71,133/extent)*state.zoom;
    const center=state.focus?mid(xyz[bond()[0]],xyz[bond()[1]]):[0,0,0];
    const project=p=>{
      const [x,y,z]=vector(center,p), hor=x*a+z*b,w=-x*b+z*a,vert=y*c-w*d;
      return [240+hor*scale,146-vert*scale,y*d+w*c];
    };
    const screen=xyz.map(project),layers=[];
    function region(p,q,r,style,i){
      const A=project(p),B=project(q),dx=B[0]-A[0],dy=B[1]-A[1];
      const length=Math.hypot(dx,dy),center=mid(A,B);
      const el=svg('ellipse',{cx:center[0],cy:center[1],rx:Math.max(r*scale,length*.58),ry:r*scale,fill:style.color,
        opacity:style.alpha*(i===state.edge?1:.50),stroke:style.color,'stroke-width':1,
        transform:'rotate('+Math.atan2(dy,dx)*180/Math.PI+' '+center[0]+' '+center[1]+')'});
      layers.push([center[2]+.025,el]);
    }
    bonds.forEach(([i,j,order],k)=>{
      const A=screen[i],B=screen[j],dx=B[0]-A[0],dy=B[1]-A[1],length=Math.hypot(dx,dy)||1;
      const normal=[-dy/length,dx/length],g=tagBond(svg('g'),k);
      const gap=Math.min(5,Math.max(1.6,scale*.075));
      for(let n=0;n<order;n++){
        const s=(n-(order-1)/2)*gap,p=point(A[0]+s*normal[0],A[1]+s*normal[1]),q=point(B[0]+s*normal[0],B[1]+s*normal[1]);
        g.append(line(p,q,k===state.edge?selected:'#839ab6',Math.max(1.5,scale*.05)));
      }
      g.append(line(A,B,'transparent',12));
      layers.push([(A[2]+B[2])/2,g]);
      if(clouds){
        region(xyz[i],xyz[j],.17,styles.sigma,k);
        // For a double bond the p direction is normal to the local trigonal plane.
        const axis=unit(vector(xyz[i],xyz[j]));
        const adjacent=bonds.find(([u,v])=>(u===i||v===i||u===j||v===j)&&u!==v&&!(u===i&&v===j)&&!(u===j&&v===i));
        let out;
        if(adjacent){
          const end=adjacent.find(v=>v!==i&&v!==j);
          if(end!==undefined)out=cross(axis,unit(vector(xyz[i],xyz[end])));
        }
        if(!out||Math.hypot(...out)<.1)out=cross(axis,Math.abs(axis[2])<.9?[0,0,1]:[0,1,0]);
        const p=unit(out), directions=order===3?[p,unit(cross(axis,p))]:order===2||aromatic.includes(k)?[p]:[];
        for(const v of directions)for(const sign of [-1,1])region(offset(xyz[i],v,.34*sign),offset(xyz[j],v,.34*sign),.16,styles.pi,k);
      }
    });
    screen.forEach(([x,y,z],i)=>{
      const sy=atoms[i][0],r=Math.max(3,scale*(sy==='H'?.18:.265))*(clouds?.86:1);
      const g=svg('g',{'pointer-events':'none'}),hot=bond().slice(0,2).includes(i);
      g.append(circ(x,y,r,'url(#'+id+sy+')',{stroke:hot?selected:colors[sy],'stroke-width':hot?2:1}));
      if(r>=8||hot)g.append(text(x,y,sy,'#fff',Math.max(8,Math.min(16,r)),{'font-weight':'700'}));
      layers.push([z,g]);
    });
    layer.replaceChildren(...layers.sort((p,q)=>p[0]-q[0]).map(e=>e[1]));
    if(state.measure==='length'){
      const [i,j]=bond(),A=screen[i],B=screen[j],dx=B[0]-A[0],dy=B[1]-A[1],n=Math.hypot(dx,dy)||1;
      const d=[-dy/n,dx/n],a=[A[0]+d[0]*29,A[1]+d[1]*29],b=[B[0]+d[0]*29,B[1]+d[1]*29];
      layer.append(line(A,a,selected,1,{'stroke-dasharray':'3 4'}),line(B,b,selected,1,{'stroke-dasharray':'3 4'}),line(a,b,selected,2));
      for(const p of [a,b])layer.append(line(offset(p,d,-4),offset(p,d,4),selected,2));
    }else if(state.measure==='angle'){
      const triple=localAngles(bonds,state.edge)[state.angleIndex];
      if(triple){const [A,B,C]=triple.map(i=>screen[i].slice(0,2)),u=unit(vector(B,A)),v=unit(vector(B,C));
        const start=offset(B,u,22),end=offset(B,v,22),sweep=u[0]*v[1]-u[1]*v[0]>0?1:0;
        layer.append(line(A,B,selected,2),line(B,C,selected,2),svg('path',{d:'M '+B+' L '+start+' A 22 22 0 0 '+sweep+' '+end+' Z',fill:'#86e5ce',opacity:.45}));}
    }
  }
  let drag=null;
  picture.onpointerdown=e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,bond:e.target.closest('[data-bond]')?.dataset.bond};picture.setPointerCapture(e.pointerId);};
  picture.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;state.yaw+=dx*.012;state.pitch=Math.min(1.54,Math.max(-1.54,state.pitch+dy*.012));draw();};
  picture.onpointerup=e=>{if(drag&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<4&&drag.bond!==undefined)onSelect(Number(drag.bond));drag=null;};
  picture.onpointercancel=()=>{drag=null;};
  picture.onkeydown=e=>{
    const moves={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]};
    if(moves[e.key]){e.preventDefault();state.yaw+=moves[e.key][0];state.pitch=Math.min(1.54,Math.max(-1.54,state.pitch+moves[e.key][1]));draw();}
    if(['+','=','-'].includes(e.key)){e.preventDefault();state.zoom=Math.max(.6,Math.min(4,state.zoom*(e.key==='-'?.8:1.25)));draw();onChange?.();}
  };
  draw();return {picture,draw};
}

export function electronPlan(atoms,bonds,lone,state,onSelect,pairs){
  const xy=atoms.map(a=>[a[5]*62,-a[6]*62]),[i,j]=bonds[state.edge];
  const low=[0,1].map(n=>Math.min(...xy.map(p=>p[n]))-40),high=[0,1].map(n=>Math.max(...xy.map(p=>p[n]))+40);
  const width=high[0]-low[0],height=high[1]-low[1];
  const view=svg('svg',{viewBox:[...low,width,height].join(' '),class:'cm-plan','aria-label':pairs?'Электронные пары и атомы молекулы':'Формула Льюиса с формальными зарядами',role:'img'});
  view.style.setProperty('--diagram-width',Math.round(width)+'px');
  view.style.setProperty('--diagram-height',Math.round(height)+'px');
  bonds.forEach(([a,b,n],k)=>{
    const A=xy[a],B=xy[b],u=unit(vector(A,B)),M=mid(A,B);
    const turns=Math.atan2(u[1],u[0])*180/Math.PI,layer=tagBond(svg('g',{transform:'translate('+M+') rotate('+turns+')'}),k);
    const hot=k===state.edge;
    for(let p=0;p<n;p++){
      const y=(p-(n-1)/2)*(pairs?13:7);
      if(pairs){
        layer.append(svg('rect',{x:-14,y:y-6,width:28,height:12,rx:3,fill:hot?'#265446':'#152b40',stroke:hot?selected:'#52718b','stroke-width':.9}),
          svg('path',{d:'M -8 '+(y-2.4)+' l 4.8 4.8 m 0 -4.8 l -4.8 4.8',fill:'none',stroke:'#9ff0d9','stroke-width':1.6}),
          circ(5,y,2.4,'#ffb3bc'));
      }else layer.append(line([-22,y],[22,y],hot?selected:'#a8bad0',2.4));
    }
    layer.append(line([-24,0],[24,0],'transparent',20));view.append(layer);
  });
  xy.forEach((p,a)=>{
    const neighbours=bonds.filter(([i,j])=>i===a||j===a).map(([i,j])=>xy[i===a?j:i]);
    const used=neighbours.map(q=>(Math.atan2(q[1]-p[1],q[0]-p[0])+2*Math.PI)%(2*Math.PI));
    for(let k=0;k<lone[a];k++){
      const sorted=used.toSorted((a,b)=>a-b);
      let gap=-1,t=0;
      for(let k=0;k<sorted.length;k++){const next=k+1<sorted.length?sorted[k+1]:sorted[0]+2*Math.PI;
        if(next-sorted[k]>gap){gap=next-sorted[k];t=(sorted[k]+gap/2)%(2*Math.PI);}}
      used.push(t);
      const d=[Math.cos(t),Math.sin(t)],v=[-d[1],d[0]],midpoint=offset(p,d,18);
      for(const sign of [-1,1]){const pt=offset(midpoint,v,3*sign);view.append(circ(...pt,2.2,colors[atoms[a][0]]));}
    }
    if(a===i||a===j)view.append(circ(...p,13.2,'#203c43',{stroke:'#6bbda8','stroke-width':.85}));
    view.append(text(...p,atoms[a][0],colors[atoms[a][0]],17,{'font-weight':'700'}));
    if(atoms[a][1])view.append(text(p[0]+11,p[1]-12,atoms[a][1]<0?'−':'+','#ffe2a6',13));
  });
  view.onclick=e=>{const target=e.target.closest('[data-bond]');if(target)onSelect(Number(target.dataset.bond));};
  return view;
}
