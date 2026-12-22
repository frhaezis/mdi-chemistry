import {molecules} from '../../molecular-registry.js';

// A matched pair of local fragments represents the last link of a much
// longer chain. Both reference models are hydroxyl-capped at the distant
// end. Those unchanged boundary atoms cancel exactly in the net equation.
// The complete dimer graph is shared with the chemistry catalogue.
export const ends={};
export const joins={};
export const chainExamples=new Map();
function define(id,kinetics,name,link,example,acceptorO,donor){
 const model=molecules.get(example),[atoms,bonds,aromatic]=model.graph;
 const bridge=bonds.findIndex(([i,j])=>i===acceptorO&&j===donor||i===donor&&j===acceptorO);
 if(bridge<0||atoms[acceptorO][0]!=='O')throw Error('Missing chain junction for '+id);
 const keep=new Set([acceptorO]);
 for(const x of keep)bonds.forEach(([a,b],i)=>{
  if(i===bridge)return;
  if(a===x)keep.add(b);else if(b===x)keep.add(a)
 });
 const anchor=[...keep].sort((a,b)=>a-b);
 const single=anchor.map(a=>atoms[a]);
 const edges=[],rings=[];
 bonds.forEach(([a,b,k],i)=>{
  if(!keep.has(a)||!keep.has(b))return;
  if(aromatic.includes(i))rings.push(edges.length);
  edges.push([anchor.indexOf(a),anchor.indexOf(b),k])
 });
 // Complete the accepting hydroxyl in the shorter endpoint.
 const oxygen=atoms[acceptorO].slice(2,5);
 const vector=oxygen.map((v,i)=>atoms[donor][i+2]-v);
 const h=oxygen.map((v,i)=>v+.97*vector[i]/Math.hypot(...vector));
 edges.push([anchor.indexOf(acceptorO),single.length,1]);
 single.push(['H',0,...h,0,0]);
 const counts={};
 for(const [s] of single)counts[s]=(counts[s]??0)+1;
 const start=id+'End';
 const source={label:name+'ₙ',name:'Укороченный конец цепи · '+name,graph:[single,edges,rings],indices:anchor,
  counts,charge:single.reduce((sum,[,q])=>sum+q,0),example,bridge,link,acceptor:anchor.indexOf(acceptorO)};
 const product={label:name+'ₙ₊₁',name:'Два соседних звена · '+name,graph:model.graph,example,bridge,link,
  counts:model.counts,charge:model.charge,keep,acceptor:acceptorO,donor};
 ends[start]=source;
 ends[id]=product;
 chainExamples.set(example,{id,bridge,link,acceptor:acceptorO,donor,kinetics,name});
 for(const key of kinetics)joins[key]={id,start,source,product,example,bridge,link}
}

// Zero-based coordinates in the registered conformers. Cleave only the
// bond made at the acceptor's C4–O or 3′–O, never a sugar ring.
define('glucosyl',['gs','gp'],'Гликоген','α(1→4)','maltose',5,4);
define('cellulose',['cesa'],'Целлюлоза','β(1→4)','cellobiose',5,4);
define('chitin',['chs'],'Хитин','β(1→4)','chitobiose',6,5);
define('residue',['dna'],'ДНК','3′–5′','dapa',17,18);
