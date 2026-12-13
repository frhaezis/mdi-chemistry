import {branches} from '../site/physics-labs.js';
import {inverse} from '../site/physics-inverse.js';
import assert from 'node:assert/strict';
let cases=0;
for(const m of branches.flatMap(b=>b[1]))for(let trial=0;trial<5;trial++){
 let previous=new Set();
 for(const precision of [2,10]){
  const {lo,hi,segments,target}=inverse(m,trial,precision);
  assert.ok(lo<target.y&&hi>target.y,m.id);
  assert.ok(segments.length>=1&&segments.length<=5,m.id);
  const hits=new Set();
  for(let i=0;i<=Math.round((m.max-m.min)/m.step);i++){
   const x=Number((m.min+i*m.step).toPrecision(12));
   const y=m.calculate(x);
   const fit=segments.filter(s=>s.first.x<=x&&s.last.x>=x);
   assert.equal(fit.length,Number(y>=lo&&y<=hi),m.id);
   if(fit.length)hits.add(x);
  }
  for(const x of previous)assert(hits.has(x));
  previous=hits;
  if(m.id==='field-coil'&&trial===0)assert.deepEqual(segments.map(s=>s.closest.x),[-2,2]);
  cases++;
 }
}
console.log(cases,'inverse cases verified');
