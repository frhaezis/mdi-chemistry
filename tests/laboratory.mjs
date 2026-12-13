import assert from 'node:assert/strict';
import library from '../site/chemistry-library.js';
import graphs from '../site/chemistry-molecules-data.js';
import {splitIons} from '../site/chemistry-ions-data.js';
import {counts} from '../site/chemistry-catalog.js';
import reactions from '../site/chemistry-lab-reactions.js';

function add(total, group, factor) {
  for (const [symbol,n] of Object.entries(group)) total[symbol]=(total[symbol]||0)+factor*n;
}
assert.equal(new Set(library.map(x=>x.formula)).size,library.length);
for(const {formula} of library) {
  if(['CH4','C2H4','SiO2'].includes(formula)) continue;
  const total={};
  if(graphs[formula]){
    const [atoms,bonds]=graphs[formula];
    for(const [atom,,x,y,z] of atoms){
      assert.ok([x,y,z].every(Number.isFinite),formula);
      add(total,{[atom]:1},1);
    }
    for(const [a,b] of bonds) assert.ok(a!==b && atoms[a] && atoms[b],formula);
  }else{
    const {parts}=splitIons(formula);
    assert.equal(parts.reduce((v,p)=>v+p.count*p.q,0),0,formula);
    for(const part of parts) add(total,counts(part.key),part.count);
  }
  assert.deepEqual(total,counts(formula),formula);
}
for(const {id,counts:groups,coefficients,left} of reactions){
  const balance={};
  assert.equal(groups.length,coefficients.length,id);
  groups.forEach((g,i)=>add(balance,g,(i<left?1:-1)*coefficients[i]));
  assert.ok(Object.values(balance).every(n=>n===0),id);
}
for(const subject of ['chemistry','biology','physics']){
  const {default:cases}=await import('../site/'+subject+'-investigations.js');
  assert.ok(cases.length>=3);
  for(const study of cases){
    const [min,max,step]=study.range;
    assert.ok(step>0 && max>min);
    for(const model of study.models){
      for(let i=0;i<=(max-min)/step;i++){
        const x=min+i*step, y=model(x);
        assert.ok(y===null || (Number.isFinite(y) && y>=0 && y<=study.max+1e-8),study.title+' '+x+' → '+y);
      }
    }
  }
}
console.log('OK: composition, charges, reaction balances and investigation ranges');

import {equation,profile} from '../site/chemistry-profiles.js';
let checked=0;
for(const item of [...library,...['acid','co','carbonate','methane','permanganate','fullerene','ethene'].map(id=>profile({id}))]){
  for(const text of [item.preparation,item.reaction]){
    if(!/[⇄→]/.test(text))continue;
    const terms=equation(text);
    if(!terms && ['carbonate','ethene'].includes(item.id))continue;
    assert.ok(terms,text);
    const balance={};
    for(const term of terms)add(balance,term.atoms,term.side?-term.n:term.n);
    assert.ok(Object.values(balance).every(n=>n===0),text);
    checked++;
  }
}
console.log('Verified atom counts in',checked,'catalogue equations');

import {compare} from '../site/investigation-evidence.js';
for(const subject of ['chemistry','biology','physics']){
  for(const study of (await import('../site/'+subject+'-investigations.js')).default){
    const [min,max,step]=study.range;
    const seen=new Set();
    for(let i=0;i<=(max-min)/step;i++){
      const x=min+i*step;
      for(const hidden of [0,1])for(const offset of [-1,-.25,0,.7,1])for(const precise of [true,false]){
        const v=compare(study,x,hidden,precise,offset);
        if(!v){assert.ok(study.models.some(fn=>fn(x)===null));continue}
        assert.ok(v.deviations[hidden]<=v.error);
        assert.equal(v.answer,v.deviations[1-hidden]<=v.error?2:hidden);
        seen.add(v.answer);
      }
    }
    assert.equal(seen.size,3,study.title);
  }
}

import {inventory} from '../site/chemistry-lab-trace.js';
import {evidence} from '../site/chemistry-lab-evidence.js';
for(const reaction of reactions){
  const example=evidence[reaction.id];
  const sums=inventory(example).map(side=>{
    const atoms={};
    for(const term of side)add(atoms,term.atoms,term.n);
    return atoms;
  });
  assert.deepEqual(...sums,reaction.id);
  if(example.full){
    const sides=example.full.split(/ [→⇄] /).map(side=>side.split(' + '));
    const reduced=sides.map((side,i)=>side.filter(f=>!sides[1-i].includes(f)).map(f=>f.replace('↓','')).sort());
    assert.deepEqual(reduced,reaction.ionic.replaceAll('↓','').split(/ [→⇄] /).map(side=>side.split(' + ').sort()),reaction.id);
  }
}

// Count the actual element-coloured spheres, including repeated formula units.
import {particleView} from '../site/chemistry-lab-particles.js';
globalThis.document={createElementNS:(_,tag)=>({
  tag,attrs:{},children:[],
  append(...children){this.children.push(...children)},
  setAttribute(k,v){this.attrs[k]=v}
})};
for(const [id,e] of Object.entries(evidence)){
  for(const side of inventory(e)){
    const diagram=particleView(side.map(t=>t.formula),id);
    const total={},actual={};
    for(const t of side)add(total,t.atoms,t.n);
    for(const group of diagram.children){
      for(const shape of group.children){
        if(shape.tag!=='circle')continue;
        const atom=shape.attrs.fill.match(/-([A-Z][a-z]?)\)$/)[1];
        add(actual,{[atom]:1},1);
      }
    }
    assert.deepEqual(actual,total,id);
  }
}
delete globalThis.document;
console.log('OK: particle diagrams match equation inventories');

import {structureGraph} from '../site/chemistry-ions-figure.js';
import {crystalType} from '../site/chemistry-ions-data.js';
let cubes=0;
for(const {formula} of library){
  const split=splitIons(formula),crystal=split&&crystalType(split.base);
  if(!['rock','anti','fluor','cesium'].includes(crystal?.[0])||split.parts.length!==2)continue;
  const {tools,atoms}=structureGraph({split,spec:split.parts[0],crystal,view:'whole',form:0});
  const sum=new Map();
  for(const tool of tools){
    if(tool.path){
      const [a,b,c]=tool.path.map(i=>atoms[i].p);
      const delta=v=>v.map((n,k)=>n-b[k]);
      if(c){
        const cosine=delta(a).reduce((sum,n,k)=>sum+n*delta(c)[k],0)/Math.hypot(...delta(a))/Math.hypot(...delta(c));
        assert.ok(Math.abs(Math.acos(cosine)*180/Math.PI-parseFloat(tool.label.replace(',','.')))<.05);
      }else assert.ok(Math.abs(Math.hypot(...delta(a))-(tool.key==='side'?2:tool.key==='parallel'?Math.SQRT2:crystal[0]==='rock'?1:crystal[0]==='cesium'?Math.sqrt(3):Math.sqrt(3)/2))<.001);
    }else{
      assert.ok(tool.sites.every(i=>atoms[i].part===tool.part));
      sum.set(tool.part,(sum.get(tool.part)||0)+tool.total);
    }
  }
  for(const p of split.parts)assert.equal(sum.get(p),p.count*(crystal[0]==='cesium'?1:4),formula);
  cubes++;
}
assert.ok(cubes>=17);
console.log('Verified cubic cell geometry and site counts',cubes);

import {partition,solids} from '../site/chemistry-solubility.js';
for(const [,,,k] of Object.values(solids)){
  assert.equal(partition(Math.sqrt(k),Math.sqrt(k),k).saturated,true);
  for(let i=-9;i<=-3;i+=.25)for(let j=-9;j<=-3;j+=.25){
    const a=10**i,b=10**j,{solid}=partition(a,b,k);
    assert.ok(solid>=0&&solid<=Math.min(a,b));
    if(a*b<=k)assert.equal(solid,0);
    else assert.ok(Math.abs((a-solid)*(b-solid)/k-1)<1e-5);
  }
}
console.log('Verified 2500 precipitation equilibria');

const {sample}=await import('../site/chemistry-titration.js');
for(const c of [50,100,200]){
  let last=14;
  for(let v=0;v<=4000;v++){
    const {ph,ion}=sample(v,c);
    if(!(ph<last&&ph>0))throw Error('Non-monotone pH');
    last=ph;
    const h=10**-ph,oh=1e-14/h;
    if(Math.abs(h-oh-(v*c-150000)/(100000*(15+v/100)))>1e-12)throw Error('Charge balance');
    if(ion!==(v*c===150000?'':v*c>150000?'H₃O⁺':'OH⁻'))throw Error('Excess ion');
  }
}
console.log('Verified 12003 titration points');

import {account} from '../site/chemistry-carbonate.js';
for(let dose=0;dose<=200;dose++){
 const {ca,mass,oh,bicarbonate}=account(dose);
 assert.equal(ca+mass,100);
 assert.equal(mass+bicarbonate,dose);
 assert.equal(2*ca,oh+bicarbonate);
 assert.equal(account(200-dose).mass,mass);
}
console.log('Verified both branches of the carbonate curve at 201 doses');

for(const {history:[title,body,label,url],formula} of library){
  assert.ok(title&&label&&url.startsWith('https://'),formula);
  assert.doesNotMatch(body,/undefined|NaN|null/);
  if(['NaCl','CH4','C2H4','CaCO3'].includes(formula))continue;
  assert.ok(body.split('\n').at(-1).length>60,formula);
  const ions=splitIons(formula);
  if(ions)assert.ok(body.includes(' = 0.'),formula);
}
assert.equal(new Set(library.map(x=>x.history[1])).size,library.length);
