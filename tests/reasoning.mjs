import {routes,diagnose} from '../site/exam-reasoning.js';
import assert from 'node:assert/strict';
const all=Object.values(routes).flat();
for(const step of all){
  if(step.units){
    assert.equal(diagnose(step,String(step.target).replace('.',','),step.units[0]),'');
    assert.match(diagnose(step,String(step.target),step.units.at(-1)),/размерность/);
    assert.equal(diagnose(step,'9999',step.units[0]),step.hint);
    assert.match(diagnose(step,'1abc',step.units[0]),/число/);
  }else{
    assert.equal(diagnose(step,step.right),'');
    assert.equal(diagnose(step,step.wrong),step.hint);
  }
}
assert.equal(diagnose(routes['Газовый процесс'][0],'0,003','м³'),'');
assert.equal(diagnose(routes['Газовый процесс'][0],'3000','см³'),'');
assert.equal(diagnose(routes['Массовая доля'][0],'0,03','кг'),'');
assert.equal(diagnose(routes['Генетика популяций'][0],'30','%'),'');
assert.match(diagnose(routes['Эксперимент'][1],'4','м'),/0,01/);
console.log(all.length,'checkpoints verified');
