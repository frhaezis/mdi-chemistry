import {V,ink,el,btn,mix,ease,radii,hue,tau} from './study-space.js';
import {cluster,transverse} from './molecular-space.js';
import {chemical,reagentText,transfers} from './reactions.js';
import {joins} from './polymer-ends.js';
import {chainFrame,alignProducts,instanceFrame,transportSlot,carrierPose,carrierFacing} from './reaction-layout.js';
import {mapping as correspondence} from './reaction-flow.js';
import {placeMarker} from './study-tools.js';

const layouts=[
 [],[[0,.2,3.54]],
 [[-2.23,.83,1.94],[2.23,-.81,1.94]],
 [[-1.94,1.52,1.97],[1.99,1.17,1.79],[0,-2.14,1.48]],
 [[-2,1.98,1.7],[2,1.98,1.7],[-2,-1.7,1.6],[2,-1.7,1.6]]
];
const keyOf=(i,j)=>Math.min(i,j)+'-'+Math.max(i,j);

// Place distinct chemical species in equally legible slots. Stoichiometric
// coefficients are on the labels. During a mapped transition, each atom in
// each copy has one and only one partner with the same element.
export function endpoint(step,product,allCopies){
 const reagents=product?step.right:step.left;
 const groups=[],nodes=[],lines=[];
 const copies=reagents.flatMap(({key,n})=>{
  const count=allCopies||key==='electron'?n:1;
  return Array.from({length:count},(_,copy)=>({key,n:count===1?n:1,copy}))
 });
 const count=copies.length,join=joins[step.key];
 for(const {key,n,copy} of copies){
  const m=chemical(key);
  const a=groups.length,phi=tau*a/count+1.86;
  const slot=join?(m.example?[0,0,m.keep?2.16:1.55]:key==='proton'?[-.48,-2.16,.83]:[-2.25,.04,2]):undefined;
  const [x,y,r]=slot??transportSlot(step,key,copy,product)??layouts[count]?.[a]??[2.84*Math.cos(phi),2.84*Math.sin(phi),Math.min(1.47,6.6/count)];
  const frame=m.example?chainFrame(join,m):null;
  const center=frame?.center??V(x,y,0);
  const group={key,n,m,center,r,first:nodes.length};
  groups.push(group);
  if(!m.graph)continue;
  const shape=cluster(m.graph);
  const ratio=frame?.scale??r/shape.radius*(count===1?1:Math.min(1,(shape.radius/2.5)**.59));
  group.ratio=ratio;
  for(let i=0;i<shape.vertices.length;i++){
   const symbol=m.graph[0][i][0];
   const p=frame?.positions[i]??shape.vertices[i].multiplyScalar(ratio).add(center);
   shape.vertices[i]=p;
   const dot=radii[symbol]*ratio;
   nodes.push({p,key,i,symbol,r:dot,copy,center});
  }
  m.graph[1].forEach(([a,b,n],j)=>{
   const u=a+group.first,v=b+group.first;
   lines.push({u,v,n,key,index:j,r:ratio*(n===1?.107:.072),normal:transverse(m.graph,shape,j)})
  });
  group.last=nodes.length
 }
 return {nodes,lines,groups}
}

export function reactionSpace(ui,parent,step,selectTrace){
 const {glass:s}=ui;
 const pairs=correspondence[step.key];
 const initial=endpoint(step,false,!!pairs),final=endpoint(step,true,!!pairs);
 const transport=!!transfers[step.key];
 const exchange=step.key==='exchange',pump=step.key==='pump';
 const carrier=(exchange||pump)&&ink(parent,144,2);
 if(transport){
  const membrane=ink(parent,144,2);
  membrane.begin();
  for(let i=-16;i<=16;i++)for(const d of [-1,1]){
   const x=i*.274,z=-.94+.08*Math.sin(i*1.26),y=d*(.42+.035*Math.cos(i));
   if(Math.abs(x)<(carrier?1.62:.88))continue;
   membrane.ball(V(x,y,z),.14,0x726394);
   for(const n of [-1,1])membrane.rod(V(x+n*.046,y,z),V(x+n*.074,d*.025,z-.04),.038,0x5c5084);
  }
  if(!carrier)for(const d of [-1,1]){
   for(let n=0;n<4;n++){
    const a=V(d*(.93+.06*Math.sin(n)),.05*Math.cos(5*n),-.48-n*.2);
    membrane.ball(a,V(.19,.73-.056*n,.27),0x478889)
   }
  }
  membrane.end()
 }
 function changeFace(t){
  const facing=carrierFacing(t);
  carrier.begin();
  for(const side of [-1,1]){
   for(let z=0;z<4;z++){
    const back=-.18-.34*z;
    for(let i=-3;i<=3;i++){
     const y=i*.265;
     const aperture=.96+.14*Math.cos(i)-.03*z+.45*y*facing;
     carrier.ball(V(aperture*side,y,back),V(.286,.245,.31),exchange?0x489e9f:0x709bca);
     if(Math.abs(i)===3){
      const gap=.13+.33*Math.max(0,1+Math.sign(i)*facing);
      carrier.ball(V((gap+.08)*side,y*.92,back),V(.22,.26,.26),exchange?0xa9dabb:0xbba0d2)
     }
    }
   }
  }
  carrier.end()
 }
 const count=initial.nodes.length+final.nodes.length+20;
 const pen=ink(parent,count*2,count<140?2:1);
 const locations=initial.nodes.map(()=>V()),scale=initial.nodes.map(()=>1);
 const edges=new Map();
 if(pairs){
  const reverse=[];pairs.forEach((v,i)=>reverse[v]=i);
  alignProducts(initial,final,reverse);
  for(const a of initial.lines)edges.set(keyOf(a.u,a.v),{a,u:a.u,v:a.v});
  for(const b of final.lines){
   const u=reverse[b.u],v=reverse[b.v],id=keyOf(u,v);
   const line=edges.get(id)??{u,v};line.b=b;edges.set(id,line)
  }
 }
 const shift=V(),start=V(),end=V(),cross=V(),normal=V();
 function drawLine(a,b,n,thickness,direction,color,key,index){
  if(thickness<.002)return;
  normal.copy(direction);
  const axis=cross.subVectors(b,a).normalize();
  normal.addScaledVector(axis,-normal.dot(axis));
  if(normal.lengthSq()<.001)normal.set(0,1,0);
  normal.normalize();
  for(let j=0;j<n;j++){
   shift.copy(normal).multiplyScalar((2*j+1-n)*thickness*1.42);
   pen.rod(start.copy(a).add(shift),end.copy(b).add(shift),thickness,color,{key,bond:index})
  }
 }
 function direct(set,k){
  for(const a of set.nodes)pen.ball(a.p,a.r*k,hue[a.symbol],{key:a.key,atom:a.i});
  for(const {u,v,n,r,normal,key,index} of set.lines){
   drawLine(set.nodes[u].p,set.nodes[v].p,n,r*k,normal,0xacc4d7,key,index)
  }
 }
 const bridge=V();
 function mapped(f,k,t){
  if(!pairs){
   direct(initial,(1-ease(f,.04,.57))*k);direct(final,ease(f,.43,.96)*k);
   return
  }
  for(const [i,x] of initial.nodes.entries()){
   const y=final.nodes[pairs[i]],pick=f<.5?x:y;
   const point=locations[i].lerpVectors(x.p,y.p,f);
   if(carrier&&transfers[step.key][x.key]){
    const [u,v]=carrierPose(step,x.key,x.copy,t);
    point.copy(x.p).sub(x.center).add(shift.set(u,v,0))
   }
   // A shallow arc between the endpoint positions keeps unrelated atoms
   // legible. This interpolation is explicitly labelled as a diagram.
   if(!transport&&!joins[step.key])point.z+=Math.sin(Math.PI*f)*.21*Math.sin((i-x.i)*3.93);
   scale[i]=mix(x.r,y.r,f)*k;
   const traced=ui.state.trace===i;
   pen.ball(point,scale[i]*(traced?1.27:1),traced?0x52ffbf:hue[x.symbol],{key:pick.key,atom:pick.i,source:i,symbol:x.symbol})
  }
  for(const {a,b,u,v} of edges.values()){
   const A=locations[u],B=locations[v];
   const join=joins[step.key];
   const r=join&&(a?.key===join.id&&a.index===join.bridge||b?.key===join.id&&b.index===join.bridge)?1.8:1;
   if(a&&b&&a.n===b.n){
    const pick=f<.5?a:b;
    drawLine(A,B,a.n,mix(a.r,b.r,f)*k,bridge.lerpVectors(a.normal,b.normal,f),0x9cb6ce,pick.key,pick.index)
   }else{
    if(a)drawLine(A,B,a.n,r*a.r*(1-ease(f,0,.26))*k,a.normal,0xffb875,a.key,a.index);
    if(b)drawLine(A,B,b.n,r*b.r*ease(f,.72,1)*k,b.normal,0x82eed3,b.key,b.index)
   }
  }
 }
 function symbols(set,f){
  for(const a of set.groups)if(!a.m.graph){
   if(a.key==='electron')pen.ball(a.center,.23*f,0x66e8e4,{})
  }
 }
 let show=0,labels=[],size=1,marker,stationary;
 function paint(t){
  const f=ease(t,.21,.71);
  size=1;
  show=carrier?(t<.16?0:t>.80?1:2):f<.12?0:f>.88?1:2;
  stationary=carrier?t<=.15?initial:t>=.81?final:null:f===0?initial:f===1?final:null;
  if(carrier)changeFace(t);
  pen.begin();mapped(f,size,t);
  symbols(initial,1-f);symbols(final,f);
  pen.end()
 }
 function annotate(){
  labels=[];
  for(const [d,ep] of [initial,final].entries())for(const gr of ep.groups){
   if(step.key==='pump'&&transfers.pump[gr.key]){
    const same=ep.groups.filter(g=>g.key===gr.key);
    if(same[0]!==gr)continue;
    const pos=same.reduce((sum,g)=>sum.add(g.center),V()).divideScalar(same.length);
    const node=btn(same.length+' '+gr.m.label,()=>ui.openMolecule(gr.key),'reagent-label',gr.m.name);
    ui.labels.append(node);labels.push({gr:{...gr,center:pos},d,node});continue
   }
   const name=reagentText(step,{key:gr.key,n:1},d===1,false,ui.state.part);
   if(gr.key==='electron'&&ep.groups.filter(g=>g.key==='electron')[0]!==gr)continue;
   const count=gr.key==='electron'?ep.groups.filter(g=>g.key===gr.key).length:gr.n;
   const numbered=count===1&&gr.m.graph&&ep.groups.some(g=>g!==gr&&g.key===gr.key);
   const label=(count>1?count+' ':'')+name+(numbered?' №'+(ep.nodes[gr.first].copy+1):'');
   const node=gr.m.graph?btn(label,()=>ui.openMolecule(gr.key,{copy:ep.nodes[gr.first].copy}),'reagent-label',gr.m.name):el('span','reagent-label',label);
   ui.labels.append(node);labels.push({gr,d,node})
  }
  marker=el('span','trace-marker');
  ui.labels.append(marker)
 }
 function label(){
  if(!marker)return;
  const marked=ui.state.trace;
  if(marked==null)marker.hidden=true;
  else placeMarker(s,locations[marked],marker);
  for(const {gr,d,node} of labels){
   if(show!==d||size<.48){node.hidden=true;continue}
   const drop=gr.m.graph?gr.r*.9+.2:gr.key==='electron'?.45:.9;
   const sizePx=Math.min(s.rect.h,s.rect.w)*s.zoom*drop/(s.radius*2.35);
   placeMarker(s,gr.center,node,{y:sizePx,bleed:7})
  }
 }
 function pick(x,y,zoom=false){
  const hit=s.hit(x,y,[pen.atoms,pen.rods]);
  if(!zoom&&ui.state.trace!=null&&hit?.source!=null&&hit.symbol!=='H'){
   selectTrace(hit.source);return true
  }
  if(hit?.key){
   ui.openMolecule(hit.key,{x,y});return true
  }
  return false
 }
 s.bounds(step.key==='pump'?5.15:4.36,0);
 function nearest(x,y){
  if(x==null)return;
  const {left,top}=s.rect;
  let min=Infinity,closest;
  for(const g of (show===1?final:initial).groups){
   if(!g.m.graph)continue;
   const p=s.project(g.center),d=Math.hypot(x-left-p.x,y-top-p.y);
   if(d<min){min=d;closest=g.key}
  }
  return closest
 }
 function anchor(key,{x,y,copy}={}){
  if(!stationary)return;
  const {left,top,cx,cy,w,h}=s.rect;
  let best=Infinity,match;
  for(const g of stationary.groups){
   if(key!==g.key||!g.m.graph)continue;
   const index=stationary.nodes[g.first].copy;
   if(copy!=null&&index!==copy)continue;
   g.frame??=instanceFrame(cluster(chemical(g.m.example??key).graph),g,stationary.nodes);
   const at=s.instance(g.frame);
   const distance=Math.hypot((x??cx)-at.x,(y??cy)-at.y);
   if(distance>=best||at.x<left-at.reach||at.x>left+w+at.reach||at.y<top-at.reach||at.y>top+h+at.reach)continue;
   best=distance;match=at
  }
  return match
 }
 function closeUp(x,y){
  if(!stationary||x==null)return;
  const key=s.hit(x,y,[pen.atoms,pen.rods])?.key??nearest(x,y);
  const at=key&&anchor(key,{x,y});
  if(!at||at.reach<.35*Math.min(s.rect.w,s.rect.h)||Math.hypot(x-at.x,y-at.y)>at.reach)return;
  return key
 }
 return {paint,label,annotate,pick,nearest,anchor,closeUp,paired:!!pairs}
}
