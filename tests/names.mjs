import assert from 'node:assert/strict';
import {findSubstances,substances,prettyFormula} from '../site/substances.js';
import {alternateNames} from '../site/chemistry-names.js';
let n=0;
for(const f of Object.keys(alternateNames))assert.ok(substances.some(s=>s.formula===f),f);
for(const s of substances){
 for(const name of [s.name,prettyFormula(s.formula),s.formula,...s.aliases]){
  assert.deepEqual(findSubstances(name).map(s=>s.formula),[s.formula],name);
  n++;
 }
}
for(const name of ['формалин','нашатырный спирт','уксус столовый'])assert.equal(findSubstances(name).length,0,name);
assert.deepEqual(findSubstances('Co',{exactElementSymbol:true}),[]);
assert.deepEqual(findSubstances('гашеная известь').map(s=>s.formula),['Ca(OH)2']);
console.log(n,'names and formulas');
