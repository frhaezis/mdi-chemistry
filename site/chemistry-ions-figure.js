import {selectedPair,conjugation,atomTag} from './chemistry-ion-links.js';
import {svg} from './substance-ui.js';
import {charge,ionName,fragment,cellDistances} from './chemistry-ions-data.js';

import {calciteCell} from './substance-geometry.js';

const colors={H:'#d8ebff',O:'#f7969f',C:'#b8c6df',N:'#88baff',S:'#edc675',P:'#f3b280',Si:'#9ddacf',Cl:'#8bd7ae',I:'#c1a8e7',Br:'#dca780',F:'#a0e3c5'};
const color=s=>colors[s]||'#a9b5ed';
const axis=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const edgesCube=Array.from({length:8},(_,i)=>[1,2,4].filter(k=>!(i&k)).map(k=>[i,i|k])).flat();
const corners=Array.from({length:8},(_,i)=>[1,2,4].map(k=>i&k?1:-1));
const plus=(p,q)=>p.map((x,i)=>x+q[i]);
const times=(p,s)=>p.map(x=>x*s);
const distance=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
const node=(tag,attrs,text)=>svg(tag,attrs,text);
const line=(x,y,u,v,attrs={})=>node('line',{x1:x,y1:y,x2:u,y2:v,...attrs});
const text=(x,y,str,cls)=>node('text',{x,y,class:cls,'text-anchor':'middle','dominant-baseline':'central'},str);

export function structureGraph(state,cloud=false){
  const {split,spec,crystal,form}=state;
  const atoms=[],edges=[],outlines=[],type=crystal?.[0];
  const add=(s,p,part,r=.20,caption=s,index=-1)=>{atoms.push({s,p,part,r,caption,index});return atoms.length-1;};
  let measure=null;
  const members=split.parts;
  const addFrag=(part,origin,scale=1)=>{
    const g=fragment(part,form), modelStart=atoms.length;
    for(const [index,a] of g.atoms.entries()){
      const shell=index===0&&g.atoms.length===1;
      add(a.s,plus(origin,times(a.xyz,scale)),part,scale*(a.s==='H'?.100:shell?.31:.20),shell?ionName(part):a.s,index);
    }
    for(const [u,v,n] of g.bonds)edges.push([modelStart+u,modelStart+v,n]);
    return [modelStart,g];
  };
  const hydrated=members.some(p=>p.key==='H2O');
  if(state.view==='coord'&&hydrated&&['CuSO4','CaSO4'].includes(split.base)){
    // Only the first donor shell is drawn; sulfate donors are not free oxide ions.
    const metal=members[0],sulfate=members[1],water=members.at(-1),center=add(metal.key,[0,0,0],metal,.23,ionName(metal));
    const copper=split.base==='CuSO4';
    const positions=copper?[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1.30],[0,0,-1.30]]:
      corners.map(([x,y,z])=>[x*.70+z*.13,y*.76,z*.62]);
    positions.forEach((v,i)=>{
      const aqua=copper?i<4:i<2,part=aqua?water:sulfate;
      const pos=add('O',v,part,.14,'O',aqua?0:1);edges.push([center,pos,0]);
      if(aqua){
        const d=Math.hypot(...v),u=v.map(n=>n/d),w=Math.hypot(u[0],u[1]),perp=w>1e-5?[-u[1]/w,u[0]/w,0]:[1,0,0];
        for(const sign of [-1,1]){
          const h=plus(v,plus(times(u,.24),times(perp,.31*sign)));
          const id=add('H',h,water,.072,'H',sign===1?1:2);edges.push([pos,id,1]);
        }
      }
    });
  }else if(state.view==='whole'&&!hydrated&&type==='calcite'){
    const sample=calciteCell(),m=members[0],a=members[1],oxy=new Map();
    for(const [u,v] of sample.edges){const n=(oxy.get(u)||0)+1;oxy.set(u,n);oxy.set('O'+v,n);}
    sample.atoms.forEach((at,i)=>{
      const part=at.symbol==='Ca'?m:a,s=at.symbol==='Ca'?m.key:at.symbol;
      add(s,times(at.pos,.40),part,s==='O'?.115:.16,s,s===m.key?-1:s==='C'?0:oxy.get('O'+i));
    });
    for(const [u,v] of sample.edges)edges.push([u,v,1]);
    for(const [u,v] of sample.outline)outlines.push([times(u,.40),times(v,.40)]);
  }else if(state.view==='whole'&&!hydrated&&type==='cesium'){
    const c=members[0],a=members[1];
    addFrag(c,[0,0,0],.37);
    for(const v of corners){const j=add(a.key,v,a,.19,a.key);edges.push([0,j,0]);}
    for(const [i,j] of edgesCube)outlines.push([corners[i],corners[j]]);
  }else if(state.view==='whole'&&!hydrated&&type==='hydrox'){
    const c=members[0],a=members[1],center=add(c.key,[0,0,0],c,.23,ionName(c));
    for(const v of axis){
      const o=add('O',v,a,.15,'O',0);
      // The OH bonds point outward on the two faces of a brucite-like sheet.
      const sign=v[0]+v[1]+v[2]>0?1:-1;
      const h=add('H',plus(v,[.2*sign,.2*sign,.2*sign]),a,.086,'H',1);
      edges.push([center,o,0],[o,h,1]);
    }
  }else if(state.crystal&&state.view==='whole'&&!split.parts.some(x=>x.key==='H2O')&&['rock','anti','fluor'].includes(type)){
    const c=members[0],a=members[1],faces=type==='fluor'?c:a,holes=type==='fluor'?a:c;
    const addSite=(xyz,p)=>add(p.key,xyz,p,p===a?.22:.16,p.key);
    if(type==='rock'){
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
        const parity=(Math.abs(x)+Math.abs(y)+Math.abs(z))%2;
        addSite([x,y,z],parity?a:c);
      }
    }else{
      for(const p of corners)addSite(p,faces);
      for(const p of axis)addSite(p,faces);
      for(const p of corners)addSite(times(p,.5),holes);
    }
    for(const [i,j] of edgesCube)outlines.push([corners[i],corners[j]]);
    if(type==='rock'){
      const at=p=>atoms.findIndex(a=>distance(a.p,p)<.01);
      const center=at([0,0,0]);
      for(const v of axis)edges.push([center,at(v),0]);

    }
  }else if(type==='wurtzite'&&state.view==='whole'){
    // Kisi & Elcombe (1989), Acta Cryst C45, 1867–1870. Hexagonal axes, pm.
    const a=325.01,c=520.71,u=.3817;
    const project=(x,y,z)=>[(x-y/2)*a/200,-z*c/200,y*Math.sqrt(3)*a/400];
    const cell=state.zincCell;
    const pos=(x,y,z)=>cell?project(x-.5,y-.5,z-.5):project(x-1/3,y-2/3,z-.5);
    function site(k,x,y,z){
      const p=pos(x,y,z),found=atoms.findIndex(v=>distance(v.p,p)<.001);
      if(found!==-1)return found;
      const part=members[k];
      return add(part.key,p,part,k?.19:.25,part.key);
    }
    const center=site(0,1/3,2/3,.5),top=site(1,1/3,2/3,.5+u);
    const sides=[[0,0],[-1,0],[0,1]].map(([x,y])=>site(1,2/3+x,1/3+y,u));
    for(const i of [top,...sides])edges.push([center,i,0]);
    if(cell){
      const points=corners.map(v=>pos(...v.map(x=>(x+1)/2)));
      for(const [i,j] of edgesCube)outlines.push([points[i],points[j]]);
      const second=site(0,2/3,1/3,0);
      edges.push([second,sides[0],0]);
    }
    const angle=(i,j)=>{
      const v=[i,j].map(k=>atoms[k].p.map((x,t)=>x-atoms[center].p[t]));
      const cos=v[0].reduce((s,x,t)=>s+x*v[1][t],0)/(Math.hypot(...v[0])*Math.hypot(...v[1]));
      return (Math.acos(cos)*180/Math.PI).toFixed(1).replace('.',',')+'°';
    };
    const length=i=>Math.round(200*distance(atoms[center].p,atoms[i].p))+' пм';
    const tools=[
      {key:'axial',path:[center,top],label:'Вдоль c · '+length(top),caption:'Один из четырёх O расположен над Zn на оси, параллельной ребру c.'},
      {key:'inclined',path:[center,sides[0]],label:'Наклонная · '+length(sides[0]),caption:'Три других O образуют треугольник. Они равноудалены от Zn и немного ближе к нему, чем верхний O.'},
      {key:'vertical',path:[top,center,sides[0]],label:angle(top,sides[0]),caption:'Угол между направлением вдоль c и одним из трёх наклонных направлений.'},
      {key:'basal',path:[sides[0],center,sides[1]],label:angle(...sides),caption:'Угол между двумя наклонными направлениями. В правильном тетраэдре все шесть углов равны примерно 109,47°.'}
    ];
    return {atoms,edges,outlines,measure,cloud,tools};
  }else if(type&&['oct','tetra','square','spinel'].includes(type)&&state.view==='whole'){
    const a=members.at(-1), addCluster=(center,part,ligands)=>{
      const i=add(part.key,center,part,.24,ionName(part));
      for(const v of ligands){const j=add(a.key,plus(center,v),a,.18,a.key);edges.push([i,j,0]);}
    };
    const tetra=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(p=>times(p,.64));
    if(type==='spinel'){addCluster([-1.45,0,0],members[1],tetra);addCluster([1.45,0,0],members[0],axis);}
    else addCluster([0,0,0],members[0],type==='tetra'?tetra:type==='square'?axis.slice(0,4):axis);
  }else if(state.view==='whole'){
    // This layout accounts for every component of one formula unit. Spacing is illustrative.
    const all=members.flatMap(part=>Array.from({length:part.count},()=>part));
    const cols=Math.ceil(Math.sqrt(all.length*1.6));
    const numRows=Math.ceil(all.length/cols);
    all.forEach((part,i)=>{
      const row=Math.floor(i/cols),rowCount=Math.min(cols,all.length-row*cols);
      const x=(i%cols-(rowCount-1)/2)*3.2;
      const y=(row-(numRows-1)/2)*2.65;
      addFrag(part,[x,y,0],1);
    });
  }else{
    const [start,g]=addFrag(spec,[0,0,0],1);
    if(spec.key==='H2O')measure={a:start,b:start+1,text:'≈ 95,7 пм'};
  }
  const tools=state.view==='whole'&&!hydrated?cubeTools(type,atoms,cellDistances[split.base]):[];
  return {atoms,edges,outlines,measure,cloud,tools};
}

// The cube extends from -1 to +1 on each axis. Count NH₄⁺ by its N centre only.
export function cubeTools(type, atoms, dimensions){
  if(!['rock','anti','fluor','cesium'].includes(type))return [];
  const centers=atoms.map((a,i)=>i).filter(i=>atoms[i].s!=='H');
  const at=(...coords)=>centers.find(i=>distance(atoms[i].p,coords)<.001);
  const corner=at(-1,-1,1),tools=[];
  const span=(key,label,path,caption)=>tools.push({key,label,path,caption});
  const prefix=dimensions?.estimate?'Модель · ':'';
  span('side',dimensions?prefix+'a ≈ '+dimensions.a+' пм':'Ребро a',[corner,at(1,-1,1)],'Длина ребра обычной кубической ячейки обозначена буквой a.');
  if(type==='rock'){
    const c=at(0,0,0), x=at(1,0,0);
    span('nearest',dimensions?prefix+dimensions.label+' ≈ '+dimensions.pm+' пм':'Сосед · a/2',[c,x],
      'От центра куба до центра грани — половина ребра. '+(dimensions?dimensions.labelRu+', a ≈ '+dimensions.a+' пм. Значения округлены.':''));
    span('parallel','Один сорт · a/√2',[c,at(1,1,0)],'Ближайшие ионы одного сорта разделены половиной диагонали грани.'+(dimensions?' '+prefix+'≈ '+Math.round(dimensions.a/Math.sqrt(2))+' пм.':''));
    span('right','90°',[x,c,at(0,1,0)],'Направления на центры соседних граней перпендикулярны.');
    span('straight','180°',[x,c,at(-1,0,0)],'Два противоположных соседа и центральный ион лежат на одной прямой.');
  }else if(type==='cesium'){
    span('nearest','Сосед · a√3/2',[at(0,0,0),corner],'От центра иона аммония до иона хлорида в вершине — половина пространственной диагонали куба.');
    span('angle','70,5°',[corner,at(0,0,0),at(1,-1,1)],'Угол между направлениями из центра куба к концам одного ребра.');
  }else{
    const t=at(-.5,-.5,.5);
    span('nearest','Сосед · a√3/4',[t,corner],'От вершины до ближайшей тетраэдрической позиции — четверть пространственной диагонали куба.');
    span('angle','109,5°',[corner,t,at(0,0,1)],'Угол между направлениями к двум из четырёх вершин правильного тетраэдра.');
  }
  for(const [k,name] of ['Внутри','Грани','Рёбра','Вершины'].entries()){
    const sites=centers.filter(i=>atoms[i].p.filter(v=>Math.abs(v)===1).length===k);
    if(!sites.length)continue;
    const divisor=2**k, part=atoms[sites[0]].part;
    tools.push({key:'sites'+k,label:name,sites,part,total:sites.length/divisor,
      caption:ionName(part)+' · '+sites.length+' × '+['1','½','¼','⅛'][k]+' = '+sites.length/divisor+
        '. '+['Каждый центр целиком внутри ячейки.','Грань общая для двух ячеек.','На ребре сходятся четыре ячейки.','В каждой вершине сходятся восемь ячеек.'][k]});
  }
  return tools;
}

let crystalId=0;
export function spatialCanvas(state,cloud=false,graph=structureGraph(state,cloud)){
  const focus=graph.tools.find(t=>t.key===state.measure);
  const cubic=graph.tools.length>0,defs=node('defs',{}),prefix='ion-shade-'+(++crystalId)+'-';
  if(cubic)for(const symbol of new Set(graph.atoms.map(a=>a.s))){
    const grad=node('radialGradient',{id:prefix+symbol,cx:'34%',cy:'28%',r:'75%'});
    for(const [offset,c] of [[0,'#ffffff'],[.36,color(symbol)],[.72,color(symbol)],[1,'#384b68']]){
      grad.append(node('stop',{offset,'stop-color':c}));
    }
    defs.append(grad);
  }
  const el=node('svg',{viewBox:cubic?'56 -24 388 338':'0 0 500 290',class:'ions-space',tabindex:'0',role:'img',
    'aria-label':'Пространственная модель. Вращение стрелками, мышью или пальцем.'});
  const bound=Math.max(.9,...graph.atoms.map(a=>Math.hypot(...a.p)+a.r));
  function draw(){
    const yaw=state.yaw,pitch=state.pitch;
    const s=(cubic?148:112)/bound*state.zoom,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    function project([x,y,z]){const u=x*cy+z*sy,w=-x*sy+z*cy;return [250+u*s,145+(y*cp-w*sp)*s,y*sp+w*cp];}
    const pts=graph.atoms.map(a=>project(a.p)),strokes=[];
    for(const [a,b] of graph.outlines){const p=project(a),q=project(b);strokes.push(line(p[0],p[1],q[0],q[1],{class:'ions-cell-edge'}));}
    const g=state.view==='part'&&state.bond?fragment(state.spec,state.form):null;
    const link=g&&selectedPair(g,state);
    const ends=link?[link.i,link.j]:[];
    if(cloud&&link){
      const smear=(i,j,dz,kind)=>{
        const lift=id=>project(plus(graph.atoms[id].p,[0,0,dz]));
        const [x,y]=lift(i),[u,v]=lift(j),cx=(x+u)/2,cy=(y+v)/2;
        const ry=s*(dz?.13:.16);
        strokes.push(node('ellipse',{cx,cy,rx:Math.max(ry,.54*Math.hypot(u-x,v-y)),ry,
          transform:'rotate('+Math.atan2(v-y,u-x)*180/Math.PI+' '+cx+' '+cy+')',class:'ions-'+kind}));
      };
      const net=conjugation(state.spec,g);
      if(link.i===0&&net.includes(link.j))for(const j of net)for(const dz of [-.32,.32])smear(0,j,dz,'pi');
      smear(link.i,link.j,0,'sigma');
    }
    for(const [i,j,n] of graph.edges){
      const p=pts[i],q=pts[j],active=link?link.i===i&&link.j===j:graph.atoms[i].part===state.spec&&state.selected===graph.atoms[i].index||graph.atoms[j].part===state.spec&&state.selected===graph.atoms[j].index;
      const cls=n===0?'ions-contact':'ions-covalent';
      strokes.push(line(p[0],p[1],q[0],q[1],{class:cls+(active?(link?' ions-chosen-bond':' ions-marked'):'')}));
    }
    el.replaceChildren(defs,...strokes);
    const order=graph.atoms.map((a,i)=>i).sort((a,b)=>pts[a][2]-pts[b][2]);
    const emphasized=link?ends:focus?.path||focus?.sites;
    if(emphasized)order.sort((a,b)=>Number(emphasized.includes(a))-Number(emphasized.includes(b)));
    for(const i of order){
      const a=graph.atoms[i],p=pts[i],r=Math.max(2.6,a.r*s);
      const marked=(focus?.path||focus?.sites)?.includes(i);
      const active=link?ends.includes(i):!focus&&a.part===state.spec&&(a.index===state.selected||a.index<0);
      if(cloud)el.append(node('circle',{cx:p[0],cy:p[1],r:r*1.7,fill:color(a.s),opacity:active?.25:.12}));
      if(active)el.append(node('circle',{class:'ions-end',cx:p[0],cy:p[1],r:r+2.6,fill:'none',stroke:'#9aefd7','stroke-width':1.4}));
      const group=node('g',{opacity:focus&&!marked ? .29 : 1});
      if(marked)group.append(node('circle',{class:'ions-selected-site',cx:p[0],cy:p[1],r:r+3,fill:'none',stroke:'#ffda8b','stroke-width':2}));
      group.append(node('circle',{cx:p[0],cy:p[1],r,fill:cubic?'url(#'+prefix+a.s+')':color(a.s),stroke:cubic?color(a.s):'#243449','stroke-width':1}));
      if(r>=8||graph.atoms.length<8){const label=text(p[0],p[1],a.caption||a.s,'ions-atom-label');label.setAttribute('font-size',Math.min(16,Math.max(9,r*.96)));group.append(label);}
      el.append(group);
    }
    if(focus?.path){
      const path=focus.path.map(i=>pts[i]);
      path.slice(1).forEach(([x,y],i)=>el.append(line(path[i][0],path[i][1],x,y,{class:'ions-measure'})));
      el.append(text(250,-10,focus.label,'ions-dimension'));
    }
    if(state.measure&&graph.measure){
      const {a,b,text:label}=graph.measure,p=pts[a],q=pts[b];
      el.append(line(p[0],p[1],q[0],q[1],{class:'ions-measure'}),text((p[0]+q[0])/2,(p[1]+q[1])/2-14,label,'ions-dimension'));
    }
    if(state.measure&&state.view==='part'){
      const f=fragment(state.spec,state.form);
      if(f.idealAngle||state.spec.key==='H2O'){
        const [p,q,r]=pts;
        el.append(line(q[0],q[1],p[0],p[1],{class:'ions-measure'}),line(p[0],p[1],r[0],r[1],{class:'ions-measure'}));
      }
    }
  }
  let drag=null;
  el.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId);});
  el.addEventListener('pointermove',e=>{if(!drag)return;state.yaw+=(e.clientX-drag[0])*.012;state.pitch+=(e.clientY-drag[1])*.012;drag=[e.clientX,e.clientY];draw();});
  el.addEventListener('pointerup',()=>{drag=null;});el.addEventListener('pointercancel',()=>{drag=null;});
  el.addEventListener('keydown',e=>{const turns={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]};if(!turns[e.key])return;
    e.preventDefault();state.yaw+=turns[e.key][0];state.pitch+=turns[e.key][1];draw();});
  draw();return el;
}

export function flatCanvas(state,pairs,choose){
  const {spec,selected,form}=state,g=fragment(spec,form),mono=g.atoms.length===1;
  const el=node('svg',{viewBox:'0 0 510 285',class:'ions-flat',role:'group','aria-label':pairs?'Электронные пары частиц':'Схема Льюиса'});
  const xs=g.atoms.map(a=>a.flat[0]),ys=g.atoms.map(a=>a.flat[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=Math.min(107,380/Math.max(1,maxX-minX),171/Math.max(1,maxY-minY));
  const xy=g.atoms.map(a=>[247+(a.flat[0]-(minX+maxX)/2)*scale,144+(a.flat[1]-(minY+maxY)/2)*scale]);
  const ox=mono?201:Math.min(...xy.map(p=>p[0]))-37,ex=mono?294:Math.max(...xy.map(p=>p[0]))+36;
  const top=mono?87:Math.min(...xy.map(p=>p[1]))-26,bottom=mono?206:Math.max(...xy.map(p=>p[1]))+26;
  if(spec.q)el.append(node('path',{d:'M'+(ox+12)+' '+top+'H'+ox+'V'+bottom+'H'+(ox+12)+' M'+(ex-12)+' '+top+'H'+ex+'V'+bottom+'H'+(ex-12),class:'ions-bracket'}),text(ex+15,top-2,charge(spec.q),'ions-charge'));
  function chooseNode(target,i,label){
    target.setAttribute('tabindex','0');target.setAttribute('role','button');target.setAttribute('aria-label',label);target.dataset.key=i.bond?'edge'+i.bond+':'+i.pair:'atom'+i.atom;
    target.addEventListener('click',()=>choose(i));target.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i);}});
  }
  for(const [a,b,n] of g.bonds){
    const p=xy[a],q=xy[b],cx=(p[0]+q[0])/2,cy=(p[1]+q[1])/2;
    const len=Math.hypot(q[0]-p[0],q[1]-p[1]),dx=(q[0]-p[0])/len,dy=(q[1]-p[1])/len;
    const width=Math.min(39,len*.58),height=pairs?17:12,unit=node('g',{transform:'translate('+cx+' '+cy+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')'});
    for(let k=0;k<n;k++){
      const offset=(k-(n-1)/2)*(height+1);
      const on=state.bond===a+':'+b&&(state.pair??0)===k;
      const item=node('g',{'aria-pressed':String(on)});
      item.append(node('rect',{x:-width/2,y:offset-height/2,width,height,rx:4,class:'ions-frame'+(on?' ions-active':'')}));
      if(pairs)item.append(node('circle',{cx:-4.6,cy:offset,r:2.4,fill:'#a3ecda'}),node('path',{d:'M2 '+(offset-2.5)+'l5 5m0 -5l-5 5',class:'ions-cross'}));
      else item.append(line(-width*.33,offset,width*.33,offset,{class:'ions-lewis-line'}));
      chooseNode(item,{atom:a,bond:a+':'+b,pair:k},'Связь '+atomTag(g,a)+'–'+atomTag(g,b)+', пара '+(k+1));
      unit.append(item);
    }
    el.append(unit);
  }
  for(const [i,a] of g.atoms.entries()){
    const [x,y]=xy[i],sel=state.bond?state.bond.split(':').includes(String(i)):i===selected,group=node('g',{}),r=mono?33:15;
    if(sel)group.append(node('circle',{cx:x,cy:y,r:mono?43:18,class:'ions-picked'}));
    group.append(text(x,y,a.s,'ions-symbol'));
    if(!mono&&a.q)group.append(text(x+13,y-12,charge(a.q),'ions-charge-small'));
    if(a.bridge)group.append(text(x,y+21,'мостик','ions-bridge'));
    const blocked=g.bonds.filter(([u,v])=>u===i||v===i).map(([u,v])=>{const p=xy[u===i?v:u];return Math.atan2(p[1]-y,p[0]-x);});
    const angleDist=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
    const taken=[...blocked];
    if(a.q&&!mono)taken.push(-Math.PI/4);
    for(let k=0;k<Math.floor(a.lone);k++){
      const candidates=Array.from({length:12},(_,ix)=>-Math.PI/2+ix*Math.PI/6);
      const score=z=>taken.length?Math.min(...taken.map(t=>angleDist(z,t))):1;
      const best=candidates.reduce((best,c)=>score(c)>score(best)+.001?c:best,candidates[0]);taken.push(best);
      const cr=mono?32:22,cx=x+cr*Math.cos(best),cy=y+cr*Math.sin(best),dx=-Math.sin(best)*3.4,dy=Math.cos(best)*3.4;
      for(const sign of [-1,1]){
        const u=cx+sign*dx,v=cy+sign*dy;
        const extra=pairs&&mono&&spec.q<0&&sign===1&&k<-spec.q;
        if(extra)group.append(node('path',{d:'M'+(u-2.6)+' '+(v-2.6)+'l5.2 5.2m0 -5.2l-5.2 5.2',class:'ions-cross'}));
        else group.append(node('circle',{cx:u,cy:v,r:2.5,fill:mono?'#a3ecda':color(a.s)}));
      }
    }
    group.append(node('circle',{cx:x,cy:y,r,fill:'transparent'}));chooseNode(group,{atom:i,bond:null},'Выбрать '+a.s);el.append(group);
  }
  return el;
}
