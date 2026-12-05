import {append,button,node,svg} from './substance-ui.js';

export const acidGeometrySource='https://cccbdb.nist.gov/expgeom2x.asp?casno=7664939&charge=0';
export const etheneGeometrySource='https://cccbdb.nist.gov/expgeom2x.asp?casno=74851&charge=0';
export const fullereneGeometrySource='https://pubmed.ncbi.nlm.nih.gov/17742230/';
export function sulfuricGeometry(){
  // Gas-phase microwave geometry from NIST CCCBDB (Kuczkowski et al., 1981).
  const atoms=[
    ['S',0,0,.1248,23],['O',1.251,-.0349,.8,18],['O',-1.251,.0349,.8,18],
    ['O',0,-1.2172,-.8732,18],['O',0,1.2172,-.8732,18],
    ['H',-.3548,1.9933,-.4121,14],['H',.3548,-1.9933,-.4121,14]
  ].map(([symbol,x,y,z,r])=>({symbol,pos:[x,y,z],r}));
  return {atoms,edges:[[0,1],[0,2],[0,3],[0,4],[4,5],[3,6]],bondOrders:[2,2,1,1,1,1]};
}
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const measured=(atoms,[i,j])=>Math.hypot(...atoms[i].pos.map((x,k)=>x-atoms[j].pos[k]))*100;
export function crystalMeasures(graph,carbonate){
  const cation=carbonate?'Ca':'K';
  const oxygen=graph.atoms.map((atom,i)=>atom.symbol==='O'?i:-1).filter(i=>i>=0);
  const contacts=graph.atoms.flatMap((atom,i)=>atom.symbol===cation?oxygen.map(j=>[i,j]):[]);
  const shortest=contacts.reduce((best,pair)=>measured(graph.atoms,best)<measured(graph.atoms,pair)?best:pair);
  return [
    {label:carbonate?'C–O':'Mn–O',pm:measured(graph.atoms,graph.edges[0]),edges:[graph.edges[0]]},
    {label:cation+'···O, ближайшие в модели',pm:measured(graph.atoms,shortest),edges:[shortest]}
  ];
}

export function distanceControls(viewer,measures){
  let active=null;
  const group=node('div','bond-options bond-distance-controls');
  group.setAttribute('role','group');group.setAttribute('aria-label','Расстояния между ядрами');
  function select(index){
    active=index===active?null:index;
    viewer.showLength(active===null?null:measures[active]);
    [...group.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
  }
  for(const [index,{label,pm}] of measures.entries()){
    const b=button(label+' ≈ '+format.format(pm)+' пм',()=>select(index));
    b.setAttribute('aria-pressed','false');group.append(b);
  }
  return {group,clear(){if(active!==null)select(active)}};
}

export function projectedDistance(coords,measure,zoom){
  if(!measure)return null;
  const score=([i,j])=>{
    const a=coords[i],b=coords[j];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const deviation=Math.hypot((a[0]+b[0])/2-221,(a[1]+b[1])/2-144);
    return length-deviation*.42+(a[2]+b[2])*4;
  };
  const [i,j]=measure.edges.reduce((best,p)=>score(p)>score(best)?p:best);
  const a=coords[i],b=coords[j],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);
  const u=L>1e-6?dx/L:1,v=L>1e-6?dy/L:0;
  const offset=(v>0?-1:1)*27*Math.sqrt(zoom);
  const axis=(t,d)=>[a[0]+dx*t-v*d,a[1]+dy*t+u*d];
  const center=axis(.5,offset+Math.sign(offset)*13);
  const x=Math.min(393,Math.max(49,center[0])),y=Math.min(268,Math.max(18,center[1]));
  return append(svg('g',{class:'bond-length-mark','data-length':format.format(measure.pm),'aria-hidden':'true'}),
    svg('path',{class:'co-dimension-guide',d:`M ${axis(0,0)} L ${axis(0,offset)} M ${axis(1,0)} L ${axis(1,offset)}`}),
    svg('path',{class:'methane-distance',d:`M ${axis(0,offset-4)} L ${axis(0,offset+4)} M ${axis(0,offset)} L ${axis(1,offset)} M ${axis(1,offset-4)} L ${axis(1,offset+4)}`}),
    svg('text',{x,y,class:'bond-length-value'},format.format(measure.pm)+' пм'));
}
