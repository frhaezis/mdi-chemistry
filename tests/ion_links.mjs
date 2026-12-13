import assert from 'node:assert/strict';
import library from '../site/chemistry-library.js';
import graphs from '../site/chemistry-molecules-data.js';
import {splitIons,fragment} from '../site/chemistry-ions-data.js';
import {selectedPair,keyOf,atomTag,conjugation} from '../site/chemistry-ion-links.js';
let checked=0,n=0;
for(const {formula} of library){
 if(graphs[formula]||['CH4','C2H4','SiO2'].includes(formula))continue;
 const {parts}=splitIons(formula);
 if(parts.some(spec=>fragment(spec).bonds.length))n++;
 for(const spec of parts){
  const first=fragment(spec);
  for(let k=0;k<first.forms;k++){
   const g=fragment(spec,k);
   assert.deepEqual(g.atoms.map(a=>a.xyz),first.atoms.map(a=>a.xyz));
   assert.deepEqual(conjugation(spec,g),conjugation(spec,first));
   assert.equal(new Set(g.atoms.map((_,i)=>atomTag(g,i))).size,g.atoms.length);
   for(const e of g.bonds){
    for(let pair=0;pair<e[2];pair++){
     const state={bond:keyOf(e),pair};
     const s=selectedPair(g,state);
     assert.deepEqual([s.i,s.j,s.n,s.pair],[...e,pair]);
     const next=selectedPair(fragment(spec,(k+1)%g.forms),state);
     assert.equal(next.j,s.j);
     assert.equal(next.pair,Math.min(pair,next.n-1));
     checked++;
    }
   }
  }
 }
}
console.log(n,'compounds,',checked,'pair selections');
