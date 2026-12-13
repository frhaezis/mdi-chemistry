import assert from 'node:assert/strict';
import {populations} from '../site/biology-inheritance.js';
for(let n=0;n<5;n++)for(let m=0;m<3;m++){
 const list=populations(m,n);
 assert.equal(list.length,2**n);
 assert.equal(list.reduce((a,b)=>a+b),1);
 assert.ok(list.every(v=>v>=0&&v<=1));
 if(n>0&&m===1)assert.equal(list.filter(v=>v===.5).length,2);
}
assert.deepEqual(populations(1,1),populations(2,1));
assert.deepEqual(populations(1,2),[.5,.5,0,0]);
assert.deepEqual(populations(0,2),[1,0,0,0]);
assert.deepEqual(populations(2,2),[.25,.25,.25,.25]);
console.log('All 15 model states conserve the original label');
