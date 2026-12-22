import test from 'node:test';
import assert from 'node:assert/strict';
import {findSubstances,substances} from '../site/substances.js';
import {molecules,aminoAcids} from '../site/molecular-registry.js';
import {pathways,routeToPath,participants,region} from '../site/physics/earth/pathways.js';
import {accounting,chemical,reactions,equation} from '../site/physics/earth/reactions.js';
import {mapping as mappings,traceSteps} from '../site/physics/earth/reaction-flow.js';
import {normalizeStudy,studyIndex,switchCell,geneTopics,geneRoute} from '../site/physics/earth/study-index.js';
import {cells,parts,hasPart,defaultPart,attachPart,partIndex} from '../site/shared/cells/models.js';
import {routeFor,parseRoute} from '../site/physics/earth/route.js';
import {cross,complement,codonTable,variant,sample,original,read,parentsFor,crossKey,substitution} from '../site/physics/earth/genetic-code.js';
import {normalized,activity,parameters,crossingDirection} from '../site/shared/cells/education.js';
import {balanceKind,glucoseBatch,carbonBatch} from '../site/physics/earth/path-balance.js';
import {batchQuestion} from '../site/physics/earth/exercise-bank.js';
import {fusionFrame,packet,packetRadius,joinIndex,samples,flatHeight} from '../site/physics/earth/fusion.js';

test('A vesicle joins the outer membrane before the cargo passes through the opening, with room for each packet',()=>{
 const crossed=new Set();
 for(let i=0;i<=200;i++){
  const t=i/200,frame=fusionFrame(t),shape=frame.profile;
  assert.equal(shape.length,samples);
  if(t<.32)assert.ok(shape[joinIndex][1]<shape[joinIndex+1][1]);
  else assert.deepEqual(shape[joinIndex],shape[joinIndex+1]);
  if(t>.92)for(const [,y] of shape)assert.ok(Math.abs(y-flatHeight)<1e-8);
  const visible=[];
  for(let j=0;j<42;j++){
   const [x,y,z,fade]=packet(frame,j);
   if(!fade)continue;
   if(y>flatHeight){
    if(!crossed.has(j))assert.ok(frame.open===1&&frame.flat<1);
    crossed.add(j)
   }else assert.ok(!crossed.has(j));
   const r=Math.hypot(x,z),size=packetRadius(j)*fade;
   for(const [a,b,c,other] of visible)assert.ok(Math.hypot(a-x,b-y,c-z)>size+other);
   visible.push([x,y,z,size]);
   // Shortest distance to each segment of the meridian, including
   // both the curling rim and the back of the spherical vesicle.
   for(let k=1;k<shape.length;k++){
    if(k===joinIndex+1)continue;
    const [a,b]=shape[k-1],dx=shape[k][0]-a,dy=shape[k][1]-b;
    const u=Math.max(0,Math.min(1,((r-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    assert.ok(Math.hypot(r-a-u*dx,y-b-u*dy)>size+.108)
   }
  }
 }
 assert.equal(crossed.size,42)
});

test('Balance questions use the last batch, respect the cell and have three distinct choices even at zero',()=>{
 function check(cell,input,answers){
  for(const [grade,answer] of answers.entries()){
   const [q,a,b,c,explanation]=batchQuestion({cell},grade,input);
   assert.equal(a,answer);
   assert.equal(new Set([a,b,c]).size,3);
   assert.ok([a,b,c].every(x=>Number.isSafeInteger(x)&&x>=0));
   assert.ok(q.length>40&&explanation.length>20)
  }
 }
 for(let glucose=0;glucose<=4;glucose++)for(let oxygen=0;oxygen<=24;oxygen+=3){
  const used=Math.min(6*glucose,oxygen);
  check('cardiomyocyte',{glucose,oxygen},[glucose*6,2*glucose-used/3,used*2]);
  check('erythrocyte',{glucose,oxygen},[glucose*6,2*glucose,2*glucose])
 }
 for(let water=0;water<=18;water+=2)for(let co2=0;co2<=9;co2++)for(let atp=0;atp<=27;atp++){
  const gap=Math.floor(Math.min(co2/3,water/6,atp/9));
  check('forest',{water,co2,atp},[water/2,gap,water-6*gap])
 }
});

test('Linked glucose pathways conserve carbon and electron pairs and respect the host',()=>{
 for(const [cell,h] of cells){
  if(!(h.human||cell==='animal')){
   assert.notEqual(balanceKind({cell}),'glucose');
   continue
  }
  assert.equal(balanceKind({cell}),'glucose');
  assert.equal(balanceKind({cell,path:'lactate'}),'glucose');
  assert.equal(balanceKind({cell,gene:'translation'}),undefined);
  assert.equal(balanceKind({cell,molecule:'oxygen'}),undefined);
  for(let glucose=0;glucose<=4;glucose++)for(let oxygen=0;oxygen<=24;oxygen+=3){
   const r=glucoseBatch(cell,{glucose,oxygen});
   assert.equal(r.co2+3*r.lactate,6*glucose);
   assert.equal(r.atp,glucose*2);
   assert.equal(r.oxidized+r.restored,r.pyruvate);
   assert.equal(oxygen,r.used+r.spare);
   assert.equal(r.pairs,2*r.used);
   assert.equal(r.gtp,r.oxidized);
   assert.equal(r.oxidized,cell==='erythrocyte'?0:Math.min(2*glucose,oxygen/3));
   assert.equal(r.lactate,glucose*2-r.oxidized)
  }
 }
});

test('Photosystems and Calvin cycle balance water, carbon, ATP and reducing equivalents',()=>{
 for(const cell of ['forest','ocean']){
  for(const path of ['light','calvin','regeneration'])assert.equal(balanceKind({cell,path}),'carbon');
  assert.equal(balanceKind({cell,path:'glycolysis'}),undefined)
 }
 for(let water=0;water<=18;water+=2)for(let co2=0;co2<=9;co2++)for(let atp=0;atp<=27;atp++){
  const c=carbonBatch({water,co2,atp});
  assert.equal(c.oxygen*2,water);
  assert.equal(c.oxygen*4,c.electrons);
  assert.equal(c.electrons,2*c.nadph);
  assert.equal(c.gap,Math.min(Math.floor(co2/3),Math.floor(atp/9),Math.floor(water/6)));
  assert.equal(c.spareCO2+3*c.gap,co2);
  assert.equal(c.spareNADPH+6*c.gap,c.nadph);
  assert.equal(c.spareATP+9*c.gap,atp);
  assert.equal(c.gap*5,c.restored);
  assert.ok(c.missing.length)
 }
});

test('Chemistry and biology share one graph per compound, including structural isomers',()=>{
 assert.ok(molecules.size>=114);
 for(const [id,m] of molecules){
  assert.equal(id,m.id);
  const [atoms,bonds,rings]=m.graph;
  assert.ok(atoms.length);
  if(bonds.length)assert.equal(substances.filter(s=>s.molecule===m).length,1,id);
  const counts={},seen=new Set();
  for(const [s,q,...pos] of atoms){
   assert.ok(Number.isInteger(q)&&pos.length>=3&&pos.every(Number.isFinite),id);
   counts[s]=(counts[s]??0)+1
  }
  assert.deepEqual(counts,m.counts);
  assert.equal(m.charge,atoms.reduce((acc,[,q])=>acc+q,0));
  for(const [a,b,n] of bonds){
   assert.ok(atoms[a]&&atoms[b]&&[1,2,3].includes(n),id);
   const length=Math.hypot(...[2,3,4].map(k=>atoms[a][k]-atoms[b][k]));
   assert.ok(length>.75&&length<2.3,id+' '+length);
   const edge=[a,b].sort().join('-');
   assert.ok(!seen.has(edge),id);seen.add(edge)
  }
  for(const i of rings)assert.ok(bonds[i],id)
 }
 const formula=findSubstances('C6H12O6').map(s=>s.molecule);
 for(const id of ['glucose','fructose'])assert.ok(formula.includes(molecules.get(id)));
 assert.notDeepEqual(formula[0].graph,formula[1].graph)
});

test('A selected membrane protein takes the same specimen to its own step',()=>{
 for(const [cell,part,path] of [['forest','chloroplast','light'],['animal','mito','respiration'],['ocean','thylakoid','light'],['neuron','mito','respiration']]){
  const state={cell,part,path,step:0};
  const steps=pathways.get(path).steps;
  assert.equal(steps.length,5);
  for(const [step,{key}] of steps.entries()){
   assert.deepEqual(normalizeStudy(state,key),{...state,step});
  }
  assert.deepEqual(normalizeStudy(state,'no-such-enzyme'),state)
 }
});

test('Respiratory Q10 and plastoquinone-9 retain their full prenyl tails on reduction',()=>{
 for(const [id,n,c,h,o] of [['q',10,59,90,4],['pq',9,53,80,2]]){
  const oxidized=molecules.get(id),reduced=molecules.get(id+'h2');
  assert.deepEqual(oxidized.counts,{C:c,H:h,O:o});
  assert.deepEqual(reduced.counts,{C:c,H:h+2,O:o});
  const [atoms,bonds]=oxidized.graph;
  assert.equal(bonds.filter(([a,b,k])=>k===2&&atoms[a][0]==='C'&&atoms[b][0]==='C').length,n+2);
  const conserved=atoms.filter(([s,,x,y,z],i)=>{
   const [label,,u,v,w]=reduced.graph[0][i];
   return s==='C'&&label===s&&x===u&&y===v&&z===w
  });
  assert.ok(conserved.length>=n*5)
 }
});

const elements=side=>side.flatMap(({key,n})=>{
 const atoms=chemical(key).graph?.[0]??[];
 return Array(n).fill(atoms.map(([s])=>s)).flat()
});
test('Every reaction preserves elements and charge, and every atom trace matches equal elements bijectively',()=>{
 assert.ok(reactions.size>=80);
 const omitted=[];
 for(const [key,r] of reactions){
  assert.ok(Object.values(accounting(r)).every(n=>n===0),key);
  const map=mappings[key];
  if(!map){omitted.push(key);continue}
  const a=elements(r.left),b=elements(r.right);
  assert.equal(map.length,a.length,key);
  assert.equal(new Set(map).size,b.length,key);
  assert.deepEqual(map.map(j=>b[j]),a,key)
 }
 assert.deepEqual(omitted,[]);
 assert.ok(accounting({...reactions.get('hk'),right:[]}).charge!==0)
});

function net(id){
 const outcome={};
 for(const {left,right,times} of pathways.get(id).steps){
  for(const [side,sign] of [[left,-1],[right,1]])for(const {key,n} of side)
   outcome[key]=(outcome[key]??0)+sign*n*times
 }
 return outcome
}
test('Whole pathway budgets include multiplicity, regeneration and parallel electron donors',()=>{
 const expected={
  glycolysis:{glucose:-1,pyruvate:2,nadh:2,atp:2,gap:0},
  krebs:{acetyl:-1,co2:2,oaa:0,nadh:3,fadh2:1,gtp:1},
  respiration:{electron:0,q:0,qh2:0,oxygen:-1,nadh:-1,fadh2:-1},
  light:{oxygen:1,electron:0,pq:0,pqh2:0,nadph:2},
  calvin:{co2:-3,nadph:-6,atp:-9,gap:1,rubp:0},
  regeneration:{gap:-5,water:-2,ru5p:3,phosphate:2},
  nonoxidative:{ru5p:-3,f6p:2,gap:1},
  glutathione:{glutathione:0,gssg:0,peroxide:-1,nadph:-1}
 };
 for(const [id,changes] of Object.entries(expected))for(const [key,n] of Object.entries(changes))assert.equal(net(id)[key],n,id+' '+key)
});

test('All cells, structures, genetic topics, processes and search results resolve with a viable parent',()=>{
 assert.equal([...cells.values()].filter(h=>h.human).length,20);
 assert.ok(cells.size>=26&&pathways.size>=28);
 assert.deepEqual(new Set(partIndex.flatMap(g=>g.slice(1))),new Set(Object.keys(parts)));
 const used=new Set();
 for(const [cell,h] of cells){
  assert.ok(hasPart(h,defaultPart(h)),cell);
  for(const part of Object.keys(parts)){
   const d=attachPart(cell,part);
   assert.ok(hasPart(cells.get(d.cell),part));
   assert.deepEqual(parseRoute(routeFor(d)),d)
  }
  for(const path of pathways.values()){
   const {key,steps,links,control,focus}=path;
   assert.ok(steps.length&&links.every(id=>pathways.has(id))&&parameters[control]&&chemical(focus),key);
   assert.equal(new Set([path.intro,path.exam,path.advanced]).size,3);
   steps.forEach((s,i)=>{
    used.add(s.key);
    assert.ok(participants(s).every(k=>chemical(k)));
    const dest=routeToPath(cell,key,i);
    assert.equal(dest.cell,path.rule(h)?cell:path.fallback);
    const [where,part]=region(s,dest.cell);
    assert.ok(where&&(!part||hasPart(cells.get(dest.cell),part)),key+' '+cell);
    assert.deepEqual(normalizeStudy(parseRoute(routeFor(dest))),dest);
    const shown={...dest,sites:true};
    assert.deepEqual(normalizeStudy(parseRoute(routeFor(shown))),s.place==='solution'?dest:shown)
   })
  }
  for(const gene of Object.keys(geneTopics)){
   const d=geneRoute(cell,gene);
   assert.ok(d.cell!=='erythrocyte'&&(!d.part||hasPart(cells.get(d.cell),d.part)),gene+' '+cell);
   assert.equal(routeFor(normalizeStudy(parseRoute(routeFor(d)))),routeFor(d))
  }
  const found=new Set();
  studyIndex((tab,key,name,description,dest)=>{
   assert.ok(name&&description&&!found.has(tab+'/'+key));
   found.add(tab+'/'+key);
   const code=routeFor(dest);assert.equal(routeFor(normalizeStudy(parseRoute(code))),code)
  },{cell});
  assert.equal(found.size,molecules.size+reactions.size+pathways.size+Object.keys(geneTopics).length)
 }
 assert.deepEqual(used,new Set(reactions.keys()));
 assert.equal(parseRoute('cell/../../../other'),null);
 assert.equal(parseRoute('cell/animal/part/constructor'),null)
});

test('Moving sideways keeps a viable molecule, step or bond and drops incompatible context',()=>{
 const where={...routeToPath('forest','calvin'),sites:true};
 const sea=switchCell(where,'ocean');
 assert.equal(sea.part,'carboxysome');
 assert.deepEqual(switchCell(sea,'forest'),where);
 assert.deepEqual(region(pathways.get('calvin').steps[1],'ocean'),['Цитозоль']);
 assert.deepEqual(switchCell(where,'erythrocyte'),{cell:'erythrocyte'});
 const step={...routeToPath('forest','light',3),molecule:'nadph',bond:0};
 assert.deepEqual(switchCell(step,'ocean'),{...step,cell:'ocean',part:'thylakoid'});
 assert.deepEqual(switchCell(step,'neuron'),{cell:'neuron'});
 const e='erythrocyte';
 assert.equal(normalizeStudy({cell:e,path:'respiration'}).cell,'animal');
 assert.equal(normalizeStudy({cell:e,path:'glycolysis'}).cell,e);
 assert.deepEqual(switchCell({cell:'animal',gene:'dna',part:'nucleus'},'taiga'),{cell:'taiga',part:'nucleoid',gene:'dna'});
 assert.equal(normalizeStudy({...step,bond:9999}).bond,undefined)
});

test('Geographic specimens and comparative models have distinct pumps and compatible topics',async()=>{
 const {topics,stories}=await import('../site/shared/cells/cell-paths.js');
 for(const h of cells.values())if(!h.human){
  for(const key of [...stories[h.main],...h.surface,...h.inside])assert.ok(topics[key],h.id+' '+key)
 }
 assert.equal(cells.get('magadi').latin,'Natrialba magadii');
 assert.equal(cells.get('salinarum').latin,'Halobacterium salinarum');
 assert.equal(cells.get('australia').latin,'Omphalotus nidiformis');
 assert.equal(pathways.get('halorhodopsin').steps[0].key,'hr');
 assert.equal(pathways.get('rhodopsin').steps[0].key,'br');
 assert.equal(routeToPath('magadi','halorhodopsin').cell,'magadi');
 assert.equal(routeToPath('magadi','rhodopsin').cell,'salinarum');
 assert.equal(routeToPath('salinarum','halorhodopsin').cell,'salinarum');
 assert.equal(pathways.get('halorhodopsin').rule(cells.get('hepatocyte')),false)
});

test('A classroom link restores the actual substitution or the selected Punnett outcome',()=>{
 for(let pos=0;pos<sample.length;pos++)for(const base of 'ACGT'){
  const change=String(pos+1)+base;
  assert.deepEqual(substitution(change),{pos,base});
  for(const gene of ['mutation','translation']){
   const state={...geneRoute('animal',gene),change,molecule:'adenine',bond:0};
   assert.deepEqual(normalizeStudy(parseRoute(routeFor(state))),state);
   assert.equal(switchCell(state,'taiga').change,change);
   assert.equal(switchCell(state,'erythrocyte').change,undefined)
  }
 }
 const one=['AA','Aa','aa'];
 for(const list of [one,one.flatMap(x=>['BB','Bb','bb'].map(y=>x+y))]){
  for(const a of list)for(const b of list){
   for(const [what,counts] of Object.entries(cross(a,b).outcomes))for(const match of Object.keys(counts)){
    const parents=crossKey({a,b,loci:a.length/2,what,match});
    assert.equal(crossKey(parentsFor(parents)),parents);
    const state={...geneRoute('animal','inheritance'),parents};
    assert.deepEqual(normalizeStudy(parseRoute(routeFor(state))),state)
   }
  }
 }
 for(const key of ['mutation/change/22C','mutation/change/0a','dna/change/3A',
  'mutation/change/2x','translation/codon/aug/change/9A','translation/change/9A/codon/aug',
  'inheritance/parents/AA-aa-code-AA','inheritance/parents/aa-BB-code-Aa','inheritance/parents/Aa-AaBb-traits-A']){
  assert.equal(parseRoute('cell/animal/gene/'+key),null,key)
 }
});

test('A changed base propagates from template to transcript, stop and product',()=>{
 assert.equal(Object.keys(codonTable).length,64);
 assert.deepEqual(new Set(Object.values(codonTable)),new Set([...aminoAcids.map(([key])=>key),'stop']));
 assert.deepEqual(Object.keys(codonTable).filter(k=>codonTable[k]==='stop').sort(),['UAA','UAG','UGA']);
 assert.equal(original.product.length,6);assert.equal(original.stop,6);
 assert.equal(variant(8,'A').change,'early');assert.equal(variant(8,'A').result.product.length,2);
 const effects=new Set();
 for(let i=0;i<sample.length;i++)for(const letter of 'ATGC'){
  const {result,change}=variant(i,letter);
  effects.add(change);
  assert.equal(complement(result.template),result.sequence);
  assert.equal(result.message,result.sequence.replaceAll('T','U'));
  assert.deepEqual(read(result.sequence),result);
  if(['same','silent'].includes(change))assert.deepEqual(result.product,original.product);
  else assert.notDeepEqual(result.product,original.product)
 }
 assert.deepEqual(effects,new Set(['early','later','same','silent','missense','start']));
 assert.deepEqual(cross('Aa','Aa').outcomes.code,{AA:1,Aa:2,aa:1});
 assert.deepEqual(cross('AaBb','AaBb').outcomes.traits,{AB:9,Ab:3,aB:3,ab:1});
 assert.deepEqual(cross('AaBb','aabb').outcomes.traits,{AB:4,Ab:4,aB:4,ab:4})
});
test('A saved experiment restores all its controls, including when returning from another pathway',async()=>{
 const {referenceFor,adjustable,conditions,flowLabel}=await import('../site/shared/cells/education.js');
 const start={...conditions};
 try{
  const records=new Map();
  for(const p of pathways.values()){
   if(p.control==='buffer')continue;
   const trial=referenceFor(records,p);
   assert.equal(trial.changed,false);
   const keys=adjustable(p);
   for(const k of keys)conditions[k]=parameters[k][4];
   trial.save();
   const expected=activity(p);
   for(const k of keys)conditions[k]=parameters[k][3];
   const back=referenceFor(records,p);
   assert.ok(back.changed);
   assert.equal(back.saved.rate,expected);
   assert.equal(activity(p,back.saved.normalized),expected);
   back.restore();
   assert.equal(trial.changed,false);
   assert.equal(activity(p),expected);
   back.reset();
   assert.deepEqual(conditions,start)
  }
  const carbon=referenceFor(records,pathways.get('calvin'));
  Object.assign(conditions,{light:34,co2:82,activity:72});carbon.save();
  Object.assign(conditions,{light:5,co2:8,activity:66,ph:8,gradient:-51});
  carbon.restore();
  assert.deepEqual(conditions,{...start,light:34,co2:82,activity:72,ph:8,gradient:-51});
  assert.equal(flowLabel(activity(pathways.get('hydrolysis'))),'<1%');
  assert.equal(flowLabel(0),'0%')
 }finally{Object.assign(conditions,start)}
});
test('Specific perturbations affect the right processes, including reversal of passive flux',()=>{
 const run=(id,c={})=>activity(pathways.get(id),{...normalized(),...c});
 for(const p of pathways.values())assert.ok(run(p.key)>0&&run(p.key)<=1,p.key);
 assert.equal(run('respiration',{oxygen:0}),0);
 assert.equal(run('glycolysis',{oxygen:0}),run('glycolysis'));
 assert.equal(run('light',{light:0}),0);assert.equal(run('calvin',{light:0}),0);
 assert.equal(run('calvin',{co2:0}),0);assert.ok(run('light',{co2:0})>0);
 assert.ok(run('hydrolysis',{ph:5})>run('hydrolysis',{ph:7}));
 assert.equal(run('transport',{gradient:-1}),-run('transport',{gradient:1}));
 assert.equal(run('transport',{gradient:0}),0)
});

test('Surface distances stay stable for a globe, a local survey and two identical points',async()=>{
 const {arc}=await import('../site/physics/earth/fieldbook.js');
 const r=6378137,point=t=>({x:Math.sin(t),y:0,z:Math.cos(t)});
 assert.equal(arc(point(0),point(0),r),0);
 for(const angle of [1e-12,.00004,.038,.8,1.56,Math.PI]){
  assert.ok(Math.abs(arc(point(0),point(angle),r)-angle*r)<1e-8);
  assert.equal(arc(point(angle),point(0),r),arc(point(0),point(angle),r))
 }
});

test('Follow all six glucose carbons through the correct triose and pyruvate branch',async()=>{
 const {correspondences,traceOf,continuations}=await import('../site/physics/earth/atom-trace.js');
 const carbs=correspondences(reactions.get('hk')).filter(a=>a.source.key==='glucose'&&a.source.symbol==='C');
 assert.equal(carbs.length,6);
 for(const [i,t] of carbs.entries()){
  let current={...routeToPath('animal','glycolysis'),trace:t.source.index};
  const moved=[];
  for(let n=0;n<11;n++){
   const link=traceOf(current);
   assert.equal(link.product.symbol,'C');
   moved.push(link.product.key);
   assert.deepEqual(normalizeStudy(parseRoute(routeFor(current))),current);
   if(link.product.key==='pyruvate')break;
   const next=continuations(current)[0].dest;
   const atom=traceOf(next).source;
   assert.equal(next.path,'glycolysis');
   assert.equal(atom.key,link.product.key);
   assert.equal(atom.i,link.product.i);
   current=next
  }
  assert.equal(moved.includes('dhap'),i<3);
  assert.equal(traceOf(current).product.i,[0,1,3,3,1,0][i]);
  const branches=continuations(current);
  const pdh=branches.find(x=>x.dest.path==='pyruvate');
  const ldh=branches.find(x=>x.dest.path==='lactate');
  assert.equal(traceOf(pdh.dest).product.key,[2,3].includes(i)?'co2':'acetyl');
  assert.equal(traceOf(ldh.dest).product.key,'lactate')
 }
});

test('Trace selections conserve identity across paths and the detailed Calvin rearrangement',async()=>{
 const {correspondences,traceOf,markerForMolecule,continuations}=await import('../site/physics/earth/atom-trace.js');
 const light={...routeToPath('forest','light'),trace:0};
 assert.equal(traceOf(light).source.key,'water');
 assert.equal(traceOf(light).product.key,'oxygen');
 const oxidation=continuations(light).find(x=>x.dest.path==='respiration').dest;
 assert.equal(oxidation.cell,'forest');
 assert.equal(traceOf(oxidation).product.key,'water');
 const marked={...oxidation,molecule:'oxygen',bond:0};
 assert.equal(markerForMolecule(marked),0);
 assert.deepEqual(normalizeStudy(parseRoute(routeFor(marked))),marked);
 assert.equal(normalizeStudy({...marked,trace:7777}).trace,undefined);
 assert.equal(normalizeStudy({...routeToPath('forest','calvin',3),trace:0}).trace,0);
 const reassembled=new Set();
 for(const {source,product} of correspondences(reactions.get('regen'))){
  const state={...routeToPath('forest','calvin',3),trace:source.index};
  let last=source;
  const plan=traceSteps(state);
  assert.ok(plan.length>0);
  for(const {dest} of plan){
   const traces=traceOf(dest);
   assert.equal(traces.source.key,last.key);
   assert.equal(traces.source.i,last.i);
   last=traces.product
  }
  assert.equal(last.key,product.key);
  assert.equal(last.i,product.i);
  if(source.symbol==='C')reassembled.add(product.index)
 }
 assert.equal(reassembled.size,15);
 for(const p of pathways.values())for(const [step,r] of p.steps.entries()){
  const options=correspondences(r);
  for(const {source,product} of options){
   assert.equal(source.symbol,product.symbol);
   assert.notEqual(source.symbol,'H')
  }
  const sample=options[0];
  if(!sample)continue;
  const selected={...routeToPath(p.fallback,p.key,step),trace:sample.source.index};
  for(const {dest} of continuations(selected)){
   const a=traceOf(dest).source;
   assert.ok(a.key===sample.product.key&&a.i===sample.product.i);
   assert.equal(routeFor(normalizeStudy(parseRoute(routeFor(dest)))),routeFor(dest))
  }
 }
 for(const [id,key,i,j] of [['ast','aspartate',1,4],['gdh','glutamate',1,5],['pgm1','g1p',5,1],['maltase','maltose',8,10]]){
  assert.equal(correspondences(reactions.get(id)).find(t=>t.source.key===key&&t.source.i===i).product.i,j,id)
 }
});

test('A molecule links to a functional use and every codon can be read in context',async()=>{
 const {associations}=await import('../site/physics/earth/pathways.js');
 const {geneticRoles,codonsFor,withCodon}=await import('../site/physics/earth/genetic-code.js');
 for(const key of molecules.keys())assert.ok(associations.has(key)||geneticRoles(key).length,key);
 const seen=new Set();
 for(const [id] of [...aminoAcids,['stop']]){
  const codes=codonsFor(id);
  assert.ok(codes.length);
  for(const codon of codes){
   const value=withCodon(codon);
   seen.add(codon);
   assert.equal(value.codons[1],codon);
   if(id==='stop')assert.equal(value.stop,1);
   else assert.equal(value.product[1],id);
   const d={cell:'animal',gene:'translation',part:'ribosome',codon};
   assert.deepEqual(normalizeStudy(parseRoute(routeFor(d))),d)
  }
 }
 assert.equal(seen.size,64);
 assert.equal(parseRoute('cell/animal/gene/translation/codon/ACT'),null)
});

test('Summaries count turnovers and preserve distinct compartments',async()=>{
 const {budget}=await import('../site/physics/earth/pathways.js');
 for(const path of pathways.values()){
  const combined=budget(path);
  if(!combined)continue;
  const actual=net(path.key);
  assert.ok(Object.values(accounting(combined)).every(n=>n===0),path.key);
  for(const [key,n] of Object.entries(actual)){
   if(n===0)assert.ok(combined.regenerated.includes(key));
   else assert.equal((n>0?combined.right:combined.left).find(e=>e.key===key).n,Math.abs(n))
  }
 }
 for(const id of ['pump','transport','bicarbonate','hydrolysis','peroxide','secretion','respiration'])
  assert.equal(budget(pathways.get(id)),undefined);
 assert.equal(net('glycogenesis').glucosyl,1);
 assert.equal(net('glycogenesis').utp,0);
 assert.equal(net('triacetin').acetyl,3);
 assert.equal(net('triacetin').atp,-3)
});

test('All four phosphate species redistribute with pH and conserve total amount',async()=>{
 const {phosphateFractions,phosphatePK}=await import('../site/shared/cells/education.js');
 for(let ph=0;ph<=14;ph+=.05){
  const shares=phosphateFractions(ph);
  assert.ok(shares.every(f=>f>=0&&f<=1));
  assert.ok(Math.abs(shares.reduce((a,b)=>a+b)-1)<1e-12)
 }
 for(const [i,ph] of phosphatePK.entries()){
  const share=phosphateFractions(ph);
  assert.ok(Math.abs(share[i]-share[i+1])<1e-12)
 }
 assert.ok(phosphateFractions(13)[3]>.81);
 assert.ok(phosphateFractions(7.2)[3]<.0001)
});

test('Membrane species cross the barrier, preserving opposite directions and stoichiometry',async()=>{
 const {transportSlot}=await import('../site/physics/earth/reaction-layout.js');
 const {transfers}=await import('../site/physics/earth/reactions.js');
 for(const [reaction,participants] of Object.entries(transfers)){
  const step=reactions.get(reaction);
  for(const key of Object.keys(participants)){
   const n=step.left.find(v=>v.key===key).n;
   assert.equal(n,step.right.find(v=>v.key===key).n);
   const occupied=new Set();
   for(let i=0;i<n;i++){
    const [x,y]=transportSlot(step,key,i,false),[u,v]=transportSlot(step,key,i,true);
    assert.ok(y*v<0,reaction+' '+key);
    assert.equal(x,u);
    const exported=key==='sodium'||key==='bicarbonate'||reaction==='br'&&key==='proton';
    assert.equal(y<0,exported,reaction+' '+key);
    assert.ok(!occupied.has(x));occupied.add(x)
   }
  }
 }
});

test('Antiporters load from alternating sides with a single binding region and two distinct crossings',async()=>{
 const {carrierFacing,carrierPose,transportSlot}=await import('../site/physics/earth/reaction-layout.js');
 for(const [id,exported,imported] of [['exchange','bicarbonate','chloride'],['pump','sodium','potassium']]){
  const step=reactions.get(id);
  assert.equal(carrierFacing(0),-1);
  assert.equal(carrierFacing(.48),1);
  assert.equal(carrierFacing(1),-1);
  for(const key of [exported,imported]){
   for(let j=0;j<step.left.find(v=>v.key===key).n;j++){
    for(let n=0;n<2;n++)assert.deepEqual(carrierPose(step,key,j,n),transportSlot(step,key,j,n).slice(0,2));
    const crossing=key===exported?.305:.655;
    const [x,y]=carrierPose(step,key,j,crossing);
    assert.ok(Math.abs(y)+Math.abs(carrierFacing(crossing))<1e-10);
    assert.ok(Math.abs(x)<.7)
   }
  }
  for(let n=0;n<=100;n++){
   const y=key=>carrierPose(step,key,0,n/100)[1];
   assert.ok(Math.max(Math.abs(y(exported)),Math.abs(y(imported)))>1.5)
  }
 }
});

test('The registration of conformers preserves chirality, distances and orientation at a half turn',async()=>{
 const {bestOrientation}=await import('../site/physics/earth/reaction-layout.js');
 const {Vector3,Quaternion}=await import('../site/engine/three.module.min.js');
 for(const angle of [0,.5,1.56,3,Math.PI]){
  const q=new Quaternion().setFromAxisAngle(new Vector3(.5,.4,.7).normalize(),angle);
  const pairs=Array.from({length:12},(_,i)=>{
   const a=new Vector3(Math.cos(i*13.4),i*i*.02,Math.sin(i));
   return [a,a.clone().applyQuaternion(q).addScalar(.32)]
  });
  const result=bestOrientation(pairs);
  assert.ok(result.angleTo(q)<1e-6);
  assert.ok(Math.abs(result.length()-1)<1e-10)
 }
});

test('From a rotated reaction to its actual conformer every atom projects to the same point',async t=>{
 // No browser renderer is needed. Use the actual perspective cameras
 // with two offset viewports and all the stored and aligned conformers.
 const fake={matchMedia:()=>({matches:false}),ResizeObserver:class{observe(){}},innerWidth:1008,innerHeight:719};
 Object.assign(globalThis,fake);
 t.after(()=>{for(const key of Object.keys(fake))delete globalThis[key]});
 const {endpoint}=await import('../site/physics/earth/reaction-space.js');
 const {alignProducts,instanceFrame}=await import('../site/physics/earth/reaction-layout.js');
 const {cluster}=await import('../site/physics/earth/molecular-space.js');
 const {stage}=await import('../site/physics/earth/study-space.js');
 const make=rect=>stage({setRenderTarget(){},render:s=>s.updateMatrixWorld()},{getBoundingClientRect:()=>rect},{ruler(){}});
 const before=make({width:633,height:465,left:318,top:117}),after=make({width:646,height:504,left:310,top:87});
 before.bounds(4.36,0);
 let count=0;
 for(const r of reactions.values()){
  const map=mappings[r.key],left=endpoint(r,false,!!map),right=endpoint(r,true,!!map);
  if(map){
   const reverse=[];
   map.forEach((v,i)=>reverse[v]=i);
   alignProducts(left,right,reverse)
  }
  before.turn(81,-72);before.turn(12,-5,true);
  before.adjust(1.7,603,316);before.draw(.11);
  for(const ep of [left,right])for(const g of ep.groups){
   if(!g.m.graph)continue;
   const shape=cluster(chemical(g.m.example??g.key).graph);
   const basis=instanceFrame(shape,g,ep.nodes);
   const match=before.instance(basis);
   after.reset();
   after.bounds(shape.radius);
   const factor=match.field/after.field;
   after.arrive(match);after.draw(.016);
   for(const [i,index] of (g.m.indices??shape.vertices.map((_,j)=>j)).entries()){
    const old=before.project(ep.nodes[g.first+i].p),now=after.project(shape.vertices[index]);
    const x=(now.x-after.rect.w/2)/factor+match.x;
    const y=(now.y-after.rect.h/2)/factor+match.y;
    assert.ok(Math.hypot(x-old.x-before.rect.left,y-old.y-before.rect.top)<1e-5,r.key+' '+g.key+' '+i);
    count++
   }
  }
 }
 assert.ok(count>8000)
});

import {learningGoal} from '../site/physics/earth/learning-goals.js';
import {questionsFor} from '../site/physics/earth/exercise-bank.js';

test('Three teaching depths have distinct exercises throughout the living-world catalogue',()=>{
 let checked=0;
 function check(state){
  const first=new Set();
  for(let grade=0;grade<3;grade++){
   const {task,theme}=learningGoal(state,grade);
   assert.ok(task&&theme);
   const list=questionsFor(state,grade);
   assert.ok(list.length>=2);
   const seen=new Set();
   for(const q of list){
    assert.ok(q&&q.length===5,JSON.stringify(state));
    const [title,...rest]=q;
    assert.ok(!seen.has(title),JSON.stringify(state));
    seen.add(title);
    for(const t of q)assert.ok(t!=null&&String(t).trim()&&!/undefined|NaN|\[object /.test(String(t)),JSON.stringify([state,q]));
    assert.equal(new Set(rest.slice(0,3).map(String)).size,3,JSON.stringify([state,q]));
    checked++
   }
   first.add(list[0][0]);
  }
  assert.equal(first.size,3,JSON.stringify(state));
 }
 for(const cell of cells.keys())check({cell});
 for(const part of Object.keys(parts))check(attachPart('animal',part));
 for(const [path,p] of pathways){
  p.steps.forEach((r,step)=>check(routeToPath(p.fallback,path,step)))
 }
 for(const gene in geneTopics)check(geneRoute('animal',gene));
 for(const [molecule,m] of molecules){
  check({cell:'animal',molecule});
  m.graph[1].forEach((_,bond)=>check({cell:'animal',molecule,bond}));
 }
 assert.ok(checked>10000)
});

test('Explanations, choices and results follow the actual iteration of each experiment',()=>{
 const response=(state,env,expt)=>questionsFor(state,2,env,expt)[0][1];
 assert.equal(response({gene:'mutation'},undefined,{data:original}),5);
 assert.equal(response({gene:'mutation'},undefined,{data:variant(8,'A').result}),1);
 assert.equal(response({gene:'mutation'},undefined,{data:variant(0,'C').result}),0);
 for(const [a,b,loci,expected] of [['Aa','Aa',1,'25%'],['AA','aa',1,'0%'],['AaBb','AaBb',2,'6,25%'],['AaBb','aabb',2,'25%']]){
  assert.equal(response({gene:'inheritance'},undefined,{cross:{a,b,loci}}),expected)
 }
 for(const [codon,id] of Object.entries(codonTable)){
  assert.equal(response({gene:'translation',codon}),Object.values(codonTable).filter(v=>v===id).length)
 }
 assert.equal(response({path:'transport'},{gradient:-.15}),'Из клетки');
 assert.equal(response({path:'transport'},{gradient:0}),'Нулевой суммарный поток');
 assert.equal(response({path:'phosphate'},{buffer:7.2}),'50%');
 for(const [path,p] of pathways){
  const [,,,min,max]=parameters[p.control];
  for(let i=0;i<=100;i++){
   const val=min+(max-min)*i/100;
   const env={...normalized(),[p.control]:parameters[p.control][2]==='%'?val/100:val};
   const [q]=questionsFor({path,cell:p.fallback},2,env);
   assert.equal(new Set(q.slice(1,4)).size,3,JSON.stringify(q));
   if(!['gradient','buffer'].includes(p.control))assert.equal(q[1],Math.round(activity(p,env)*100)+'%')
  }
 }
});

import {catalogItem,findCatalog,absence} from '../site/physics/earth/catalogue-search.js';
test('The catalogue ranks exact names before mentions and supports qualified searches without changing the specimen',()=>{
 const context={cell:'animal'},items=[];
 for(const [id,p] of cells)items.push(catalogItem(p.human?'human':'cells',id,p.name,p.latin,{cell:id},''));
 for(const [id,p] of Object.entries(parts))items.push(catalogItem('parts',id,p[0],cells.get(attachPart('animal',id).cell).name,attachPart('animal',id),''));
 studyIndex((...a)=>items.push(catalogItem(...a)),context);
 const find=t=>findCatalog(items,t,'all',context);
 assert.deepEqual(findCatalog(items,'','cells',context).map(row=>row.key),[...cells.keys()]);
 assert.equal(findCatalog(items,'нейрон','cells',context)[0].dest.cell,'neuron');
 assert.equal(findCatalog(items,'','human',context).length,20);
 for(const row of items.filter(r=>!r.key.startsWith('step-'))){
  const first=find(row.title)[0];
  assert.ok(first&&row.key===first.key&&row.tab===first.tab,row.title)
 }
 const lookup=t=>find(t)[0]?.dest;
 for(const [word,id] of [['АТФ','atp'],['Н₂О','water'],['СО2','co2'],['О₂','oxygen'],['Na⁺','sodium']]){
  assert.equal(lookup(word).molecule,id)
 }
 assert.equal(lookup('ДНК').gene,'dna');
 assert.equal(lookup('Кодон АУГ').codon,'AUG');
 assert.equal(lookup('UGA').codon,'UGA');
 assert.equal(lookup('гладкая эпс').part,'er');
 assert.equal(lookup('стенка гриба').part,'fungalwall');
 assert.equal(lookup('архелла').part,'archaellum');
 assert.equal(lookup('жгутик бактерии').part,'flagellum');
 assert.deepEqual(lookup('ядро нейрона'),{cell:'neuron',part:'nucleus'});
 assert.deepEqual(lookup('гликолиз эритроцита 6'),routeToPath('erythrocyte','glycolysis',5));
 assert.deepEqual(lookup('фотосинтез цианобактерии'),routeToPath('ocean','light'));
 for(const query of ['ядро эритроцита','митохондрия сенной палочки','ДНК эритроцита','хлоропласт нейрона']){
  assert.equal(find(query).length,0,query);
  assert.ok(absence(query).examples?.length,query)
 }
});

test('Chain growth and shortening preserve the acceptor and the new bond links the right two atoms',async()=>{
 const {joins}=await import('../site/physics/earth/polymer-ends.js');
 const {chainFrame}=await import('../site/physics/earth/reaction-layout.js');
 const {correspondences,markerForMolecule}=await import('../site/physics/earth/atom-trace.js');
 for(const [key,join] of Object.entries(joins)){
  const {id,start,source,product,example,bridge}=join;
  const {positions:p}=chainFrame(join,product),{positions:q}=chainFrame(join,source);
  const links=correspondences(reactions.get(key));
  const [a,b]=key==='gp'?['product','source']:['source','product'];
  const sourceKind=({dna:'datp',gs:'udpg',cesa:'udpg',chs:'udpglcnac',gp:'g1p'})[key];
  const bond=product.graph[1][bridge];
  assert.ok(bond.includes(product.donor)&&bond.includes(product.acceptor));
  assert.equal(product.graph,molecules.get(example).graph);
  assert.equal(product.graph[0][product.acceptor][0],'O');
  assert.equal(product.graph[0][product.donor][0],key==='dna'?'P':'C');
  assert.ok(Math.abs(p[product.donor].z-p[product.acceptor].z)<1e-8);
  const r=links.find(pair=>pair[b].key===id&&pair[b].i===product.donor);
  assert.equal(r[a].key,sourceKind,key);
  const [pathway,step]=[...pathways.values()].flatMap(path=>path.steps.map((s,i)=>[path,i])).find(([path,index])=>path.steps[index].key===key);
  const open={...routeToPath(pathway.fallback,pathway.key,step),trace:r.source.index,molecule:example};
  assert.equal(markerForMolecule(open),product.donor);
  for(const entry of links.filter(t=>t[a].key===start)){
   const i=entry[a].i,j=entry[b].i;
   assert.equal(entry[b].key,id);
   assert.equal(source.indices[i],j,entry[a].label);
   assert.ok(p[j].distanceTo(q[i])<1e-6);
  }
  assert.ok(links.some(t=>t[a].key===start&&t[a].i===source.acceptor&&t[b].i===product.acceptor))
 }
});

test('Passive exchange continues at equilibrium. The labelled sides and assessment follow the selected membrane',()=>{
 for(let percent=-100;percent<=100;percent++){
  const drift=percent/100;
  const signs=Array.from({length:200},(_,i)=>crossingDirection(i,drift));
  assert.equal(signs.reduce((sum,d)=>sum+d,0),2*percent);
  if(!drift)assert.equal(new Set(signs).size,2)
 }
 for(const cell of ['forest','australia']){
  for(const step of [0,1]){
   const state=routeToPath(cell,'transport',step,'vacuole');
   assert.equal(state.part,'vacuole');
   const stage=pathways.get('transport').steps[step];
   assert.deepEqual(region(stage,cell,state.part),['Тонопласт','vacuole']);
   assert.match(equation(stage,false,state.part),/в цитозоле.+в вакуоли/);
   assert.match(equation(stage),/снаружи.+внутри/);
   assert.equal(questionsFor(state,1)[1][1],'Тонопласт');
   assert.equal(questionsFor(state,2,{gradient:-.45})[0][1],'Из вакуоли');
   assert.equal(questionsFor(state,2,{gradient:.23})[0][1],'В вакуоль');
   assert.equal(questionsFor(state,2,{gradient:0})[0][1],'Нулевой суммарный поток')
  }
 }
})
