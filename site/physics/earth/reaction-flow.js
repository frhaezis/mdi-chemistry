import single from './reaction-maps.js';
import {chemical,reactions} from './reactions.js';
import {pathways,routeToPath} from './pathways.js';

// Each registered structure has a stable local atom order. Keep a queue
// of individual molecules for each species, so two occurrences of the same
// sugar never supply the same atoms. FIFO is one possible ordering of
// interchangeable substrates, not a prediction of which molecule reacts.
function expand(summary,detail){
 const pool=new Map(),history=[],match=[];
 function deposit(side,origins){
  let k=0;
  for(const {key,n} of side){
   if(!pool.has(key))pool.set(key,[]);
   for(let j=0;j<n;j++){
    const parcel=chemical(key).graph[0].map(()=>{
     if(origins)return origins[k++];
     history.push([]);return history.length-1
    });
    pool.get(key).push(parcel)
   }
  }
  if(origins&&k!==origins.length)throw Error('Incorrect product count in '+summary.key)
 }
 function withdraw(side){
  const entries=[];
  for(const {key,n} of side)for(let j=0;j<n;j++){
   const parcel=pool.get(key)?.shift();
   if(!parcel)throw Error('Missing substrate '+key+' in '+summary.key);
   entries.push(...parcel)
  }
  return entries
 }
 deposit(summary.left);
 for(const [step,r] of detail.steps.entries()){
  const pairs=single[r.key];
  for(let turn=0;turn<r.times;turn++){
   const input=withdraw(r.left),output=[];
   input.forEach((start,trace)=>{
    history[start].push({step,trace,turn});
    output[pairs[trace]]=start
   });
   deposit(r.right,output)
  }
 }
 withdraw(summary.right).forEach((start,end)=>match[start]=end);
 if([...pool.values()].some(list=>list.length)||match.length!==history.length||new Set(match).size!==history.length)
  throw Error('Inconsistent intermediate accounting for '+summary.key);
 return {history,match}
}

export const mapping={...single};
const plans={};
for(const step of reactions.values())if(step.detail){
 const {history,match}=expand(step,pathways.get(step.detail));
 plans[step.key]=history;
 mapping[step.key]=match
}

// Skip steps in which the chosen atom stays in an unconsumed pool.
export function traceSteps({path,cell,step=0,trace}){
 const r=pathways.get(path)?.steps[step];
 const plan=plans[r?.key]?.[trace]??[];
 return plan.map(({step,trace,turn})=>({
  dest:{...routeToPath(cell,r.detail,step),trace},turn
 }))
}
