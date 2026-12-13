import {fate} from '../site/biology-sorting.js';
import assert from 'node:assert/strict';
for(const tag of [true,false]){
  for(let i=0;i<=100;i++){
    const t=i/100,normal=fate(t,tag,true),alkaline=fate(t,tag,false);
    assert.deepEqual({...normal,splitting:0},alkaline);
    assert.ok(!normal.recognized||normal.tagged);
    assert.ok(!normal.splitting||normal.destination==='Лизосома');
    if(!tag)assert.ok(!normal.tagged&&!normal.recognized&&!normal.splitting);
    if(i){
      const prev=fate(t-.01,tag,true);
      assert.ok(Math.hypot(normal.x-prev.x,normal.y-prev.y)<10);
    }
  }
  assert.equal(fate(1,tag,true).destination,tag?'Лизосома':'Вне клетки');
  assert.equal(fate(1,tag,true).splitting,Number(tag));
}
console.log('Verified targeting and activity at 404 positions.');
