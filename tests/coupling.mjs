import {coupling} from '../site/biology-coupling.js';
import assert from 'node:assert/strict';
const initial=coupling('normal',0).g;
for(const condition of ['normal','block','leak','anoxia']){
  for(let i=0;i<=400;i++){
    const {g,angles:[pumped,rotated,lost],atp,oxygen}=coupling(condition,i/100);
    assert.ok(g>=0&&g<=1);
    assert.ok(Math.abs(initial+pumped-rotated-lost-g)<1e-12);
    if(condition==='block')assert.equal(atp,0);
    if(condition==='anoxia')assert.equal(oxygen,0);
  }
}
console.log('Charge gradient and integrated flux balance verified in 1604 states');
