import {chemical} from './reactions.js';
import {pathways,associations,routeToPath} from './pathways.js';
import {mapping} from './reaction-flow.js';

// The index used by reaction-maps includes every stoichiometric copy
// and hydrogen. Expose non-hydrogen atoms only: exchangeable protons
// have no meaningful unique route in a buffered solution.
const cache=new Map();
function sideAtoms(side){
 const atoms=[];
 for(const {key,n} of side){
  const molecule=chemical(key);
  if(!molecule.graph)continue;
  for(let copy=0;copy<n;copy++)molecule.graph[0].forEach(([symbol],i)=>{
   atoms.push({key,symbol,i,index:atoms.length,copy,label:molecule.label+(n>1?' №'+(copy+1):'')})
  })
 }
 return atoms
}
export function correspondences(reaction){
 if(!reaction||!mapping[reaction.key])return [];
 if(cache.has(reaction.key))return cache.get(reaction.key);
 const left=sideAtoms(reaction.left),right=sideAtoms(reaction.right);
 const list=left.filter(x=>x.symbol!=='H').map(source=>({source,product:right[mapping[reaction.key][source.index]]}));
 cache.set(reaction.key,list);
 return list
}
export function traceOf({path,step,trace}){
 if(trace==null)return;
 return correspondences(pathways.get(path)?.steps[step??0]).find(({source})=>source.index===trace)
}

// A subsequent reaction must use the exact same registered molecular
// graph as a substrate. A shared formula or a similar name is insufficient.
// When there are equivalent copies, continue with the first one.
export function continuations(state){
 const {path,cell,step=0}=state;
 const link=traceOf(state);
 if(!link)return [];
 const {key,i}=link.product,from=pathways.get(path);
 const result=[];
 for(const target of associations.get(key)??[]){
  if(!target.path)continue;
  const p=pathways.get(target.path);
  const reaction=p.steps[target.index];
  if(reaction.key===from.steps[step].key)continue;
  const match=correspondences(reaction).find(({source})=>source.key===key&&source.i===i);
  if(!match)continue;
  const dest={...routeToPath(cell,p.key,target.index),trace:match.source.index};
  const weight=p===from?(dest.step>step?dest.step-step:12):from.links.includes(p.key)?20:36;
  result.push({dest,reaction,path:p,weight:weight+(dest.cell===cell?0:50)})
 }
 return result.sort((a,b)=>a.weight-b.weight)
}

export function markerForMolecule(state){
 const link=traceOf(state);
 for(const atom of [link?.product,link?.source])if(atom){
  if(atom.key===state.molecule)return atom.i;
  const m=chemical(atom.key);
  if(m.example&&m.example===state.molecule)return m.indices?.[atom.i]??atom.i
 }
}
