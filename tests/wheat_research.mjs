// Run with node --test tests/wheat_research.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRoute,routeFor} from '../site/physics/earth/route.js';
import {normalizeStudy} from '../site/physics/earth/study-index.js';
import {topics,research} from '../site/physics/earth/wheat/topics.js';
import {leaf,indexValue,indices,compileIndex,calibrate,band} from '../site/physics/earth/wheat/spectrum.js';
import {enviHeader,cube} from '../site/physics/earth/wheat/envi.js';
import {flashes,pam,protocol,fates,energy,ledger,protonBudget} from '../site/physics/earth/wheat/photochemistry.js';
import {components} from '../site/physics/earth/wheat/components.js';
import {readPulses,pulseGroups,matchHSI,signal,nearest,observe} from '../site/physics/earth/wheat/observations.js';
import {panel,family,record,markers,plots,focusMarker,canopy,plotFor,timeSeries,decline,sample,alignTime,specimenId,samplingWindow} from '../site/physics/earth/wheat/trials.js';
import {mosaic,sceneData,highlighted,footprints,cameraGeometry,plotAt,xy} from '../site/physics/earth/wheat/spatial.js';
import {pValue,mean,projection,relationship,cholesky,solve,dot} from '../site/physics/earth/wheat/numerics.js';
import {association,haplotypes,alleleGroups,interval} from '../site/physics/earth/wheat/association.js';
import {forecasts,ranking,validate,methods,anchors} from '../site/physics/earth/wheat/selection.js';

const close=(v,w,tol=1e-10)=>assert.ok(Math.abs(v-w)<tol,v+' ≠ '+w);
test('The eight wheat topics are stable routes confined to the Syrian specimen',()=>{
 assert.deepEqual(Object.values(topics).map(r=>r[0]),['III','IV','V','VI','VII','VIII','IX','X']);
 for(const id of Object.keys(topics)){
  const r=research(id),key='cell/syria/research/'+id;
  assert.equal(routeFor(r),key);
  assert.deepEqual(normalizeStudy(parseRoute(key)),r);
  assert.equal(parseRoute(key.replace('syria','forest')),null);
  assert.equal(parseRoute(key+'/part/nucleus'),null)
 }
 for(const id of ['no-such-experiment','constructor','__proto__'])assert.equal(parseRoute('cell/syria/research/'+id),null);
 assert.deepEqual(parseRoute('cell/syria/part/chloroplast/path/light'),{cell:'syria',part:'chloroplast',path:'light'})
});
test('Optical energy is conserved. Infiltration, surface dew and water absorption have distinct effects',()=>{
 for(let nm=400;nm<=1000;nm++)for(const opt of [{},{fill:1},{dew:1,chl:.4},{car:0,water:0,chl:0},{fill:.43,angle:.9,chl:2}]){
  const {R,T,A}=leaf(nm,opt);
  close(R+T+A,1);
  assert.ok([R,T,A].every(v=>v>=0&&v<=1))
 }
 assert.ok(leaf(800).R>leaf(800,{fill:1}).R);
 assert.ok(leaf(800).R<leaf(800,{dew:1}).R);
 assert.ok(leaf(970).R<leaf(970,{water:0}).R);
 assert.ok(leaf(670).A>leaf(550).A&&leaf(450).A>leaf(550).A);
 assert.ok(leaf(800).R>leaf(670).R);
 close(band(1000,30,()=>.46),.46)
});
test('Spectral formulas select real channels, mask invalid values and accept only band arithmetic',()=>{
 const r=w=>leaf(w).R;
 for(const [name,formula] of Object.entries(indices))close(compileIndex(formula).value(r),indexValue(name,r));
 close(indexValue('NDVI',w=>w===800?.8:.2),.6);
 close(compileIndex('2 × (R670 − R800) ÷ (R670 + R800)').value(w=>w===800?.8:.2),-1.2);
 for(const bad of ['R399','R1001','Date.now()','R800+x','(R560','3+2'])assert.throws(()=>compileIndex(bad));
 assert.ok(Number.isNaN(compileIndex('R531/(R500-R500)').value(r)));
 close(calibrate(212,12,412,.98),.49);
 for(const v of [calibrate(1,1,1),calibrate(2,5,9),calibrate(4,2,1)])assert.ok(Number.isNaN(v))
});
const header=(layout,order)=>'ENVI\nsamples=2\nlines=3\nbands=3\ninterleave='+layout+'\ndata type=12\nbyte order='+order+'\nheader offset=2\nwavelength units=Micrometers\nwavelength={.45,\n.55,.8}\nbbl={1,0,1}\nreflectance scale factor=1000';
test('All ENVI interleaves, byte orders, offsets, masks and one-line flat fields',()=>{
 for(const layout of ['bsq','bip','bil'])for(const order of [0,1]){
  const meta=enviHeader(header(layout,order));
  function raster(lines=3,flat){
   const b=new ArrayBuffer(2+12*lines),v=new DataView(b);
   for(let x=0;x<2;x++)for(let y=0;y<lines;y++)for(let k=0;k<3;k++){
    const i=layout==='bip'?(y*2+x)*3+k:layout==='bsq'?(k*lines+y)*2+x:y*6+k*2+x;
    v.setUint16(2+2*i,flat??(100*k+10*y+x),order===0)
   }
   return b
  }
  const calibrated=cube(meta,raster(),raster(1,21),raster(1,421),.98);
  close(calibrated.read(1,2,800),.49);
  close(cube(meta,raster()).read(1,2,800),.221);
  close(cube(meta,raster()).read(0,1,450),.01);
  assert.ok(Number.isNaN(calibrated.read(1,1,550)));
  assert.ok(Number.isNaN(calibrated.read(1,1,840)));
  assert.throws(()=>cube(meta,new ArrayBuffer(1)));
  assert.throws(()=>cube(meta,raster(),raster(1,10)))
 }
 assert.throws(()=>enviHeader(header('bsq',0).replace('.45','.6')))
});
test('CCD data contain the correct stoichiometry, finite coordinates and valid bonds',()=>{
 for(const [id,n] of Object.entries({CLA:55,CHL:55,PHO:55,XAT:40,QDL:40,'5X6':40,LUT:40,NEX:40})){
  const {atoms,bonds,names}=components[id];
  assert.equal(atoms.filter(a=>a[0]==='C').length,n);
  assert.ok(atoms.every(a=>a.slice(1).every(Number.isFinite)));
  assert.equal(atoms.length,names.length);
  assert.ok(bonds.every(([i,j,k])=>i>=0&&j>=0&&i!==j&&i<atoms.length&&j<atoms.length&&k>=1))
 }
 const cluster=components.OEX.atoms.map(p=>p[0]);
 assert.deepEqual(['Mn','Ca','O'].map(s=>cluster.filter(v=>v===s).length),[4,1,5]);
 assert.deepEqual(['XAT','QDL','5X6'].map(id=>components[id].atoms.filter(a=>a[0]==='O').length),[4,3,2])
});
test('Kok flashes conserve populations. Linear and cyclic ledgers separate oxygen and NADPH',()=>{
 const ideal=flashes(16),real=flashes(16,.12,.02);
 assert.deepEqual(ideal.map((p,i)=>p.yield?i:null).filter(Boolean),[3,7,11,15]);
 for(const row of real)close(row.state.reduce((a,b)=>a+b),1);
 assert.ok(real[3].yield>real[7].yield&&real[7].yield>real[11].yield);
 assert.throws(()=>flashes(1,.8,.3));
 assert.equal(ledger(true).oxygen+ledger(true).nadph,0);
 assert.equal(ledger(false).oxygen,1);assert.equal(ledger(false).nadph,2);
 close(energy(5.8,24).pmf,142.32)
});
test('Actinic exposure, state transition balance, repair and xanthophyll kinetics are separable',()=>{
 const trial=protocol({minutes:30}),trace=trial.rows;
 for(const row of trace){
  close(row.yII+row.yNPQ+row.yNO,1);
  for(const key of ['A','Z','psbs','damage','LHC','qL','yNPQ','yNO'])assert.ok(row[key]>=-1e-9&&row[key]<=1,key);
  assert.ok(row.A+row.Z<=1)
 }
 assert.ok(trace.at(-1).quick<trace[1800].quick*.1);
 assert.ok(trace.at(-1).Z>.09);
 assert.ok(trace[150].A>trace[150].Z);
 assert.equal(protocol({vde:false,minutes:1}).rows[70].Z,0);
 assert.equal(protocol({qE:false,minutes:1}).rows[70].quick,0);
 assert.ok(protocol({balance:-.9,minutes:3}).rows[200].LHC<trace[200].LHC);
 assert.ok(protocol({repair:false,minutes:30}).rows.at(-1).damage>trace.at(-1).damage);
 const a=fates({qE:0}),b=fates({qE:1.55});
 close(a.chem+a.heat+a.fluor,1);assert.ok(a.heat<b.heat&&a.lifetime>b.lifetime);
 const h0=observe(trace[38],{},false),h1=observe(trace[1750],{},false);
 assert.ok(Math.abs(h0.pri-h1.pri)>.005);close(h0.ndvi,h1.ndvi);
 assert.ok(signal(trace,trial.relax,30).some(v=>v.kind==='Fₘ′'));
 assert.equal(signal(trace,trial.relax,30,false).length,0)
});
test('Qo release is counted once for both the incoming and the recycled quinol',()=>{
 assert.deepEqual(protonBudget(false),{water:4,primary:4,recycled:4,uptake:8,lumen:12});
 assert.equal(protonBudget(false,[false,true,true]).lumen,8);
 assert.deepEqual(protonBudget(true),{water:0,primary:2,recycled:2,uptake:4,lumen:4});
 for(const cycle of [true,false])assert.equal(protonBudget(cycle).lumen,ledger(cycle).protons)
});
test('A measured dark level is distinct from an estimate. CSV matches HSI by ROI and elapsed time',()=>{
 const test=pam({fo:2,fm:10,f:4,fmp:8,fop:1.6});
 close(test.fvfm,.8);close(test.yII,.5);close(test.npq,.25);close(test.yNO,.4);close(test.yNPQ,.1);close(test.qL,.25);
 assert.equal(test.estimate,false);
 const csv='time;F0;Fm;F;Fmp;F0p;ROI\n0;0,2;1;0,4;0,8;;a\n25;0,2;1;0,4;0,8;0,16;a';
 const a=readPulses(csv);
 assert.equal(a.region,'a');assert.ok(a.rows[0].estimate&&!a.rows[1].estimate);
 assert.equal(nearest(a.rows,13),1);
 assert.throws(()=>readPulses(csv.replace('25;','0;')));
 assert.throws(()=>readPulses(csv.replace('25;','-1;')));
 assert.throws(()=>readPulses(csv+'x'));
 const multi=pulseGroups(csv+'\n5;0,2;1;0,5;0,9;;b');
 assert.equal(multi.size,2);assert.equal(multi.get('a').end,25);
 assert.equal(multi.get('b').rows[0].f,.5);
 assert.throws(()=>pam({fo:2,fm:1,f:.65,fmp:.77}));
 const frames=[{region:'a',time:4,pri:.3,ndvi:.6},{region:'a',time:14,pri:.1,ndvi:.8}];
 const point=matchHSI(frames,'a',9,true);
 close(point.pri,.2);close(point.ndvi,.7);assert.equal(point.linear,true);
 assert.equal(matchHSI(frames,'b',9,true),null);
 assert.equal(matchHSI(frames,'a',28,true).time,14);
 assert.equal(matchHSI(frames,'a',5,false).time,4)
});

test('The same line has three physical replications and a different heading date in each environment',()=>{
 assert.equal(plots.length,288);
 for(const {id} of panel){
  const rep=plots.filter(p=>p.line===id);
  assert.deepEqual(rep.map(p=>p.rep),[0,1,2]);
  for(const p of rep){
   assert.equal(plotFor(p),p);
   assert.equal(plotAt(...xy(p)),p)
  }
  for(const wet of [true,false]){
   const rec=record(id,0,wet);
   assert.ok(rec.maturity>rec.heading);
   assert.ok(canopy(rec,40).plantHeight<canopy(rec,90).plantHeight);
   assert.ok(canopy(rec,rec.heading).green>canopy(rec,rec.maturity).green)
  }
 }
 const aligned=timeSeries(0,true,true),calendar=timeSeries(0,true,false);
 assert.notDeepEqual(aligned,calendar);
 close(decline(aligned.map(p=>({...p,value:.83-p.day*.013}))),13)
});
test('Time alignment preserves the selected plot, sample and observation date in both directions',()=>{
 for(const line of [0,18,95])for(const rep of [0,1,2])for(const irrigated of [true,false]){
  const session={line,rep,irrigated,day:126,phase:false};
  const original=sample(session),key=specimenId(session);
  for(const phase of [true,true,false,false]){
   alignTime(session,phase);
   assert.equal(session.phase,phase);
   assert.deepEqual(sample(session),original);
   assert.equal(specimenId(session),key)
  }
  assert.equal(session.day,126);
  for(const change of [{day:127},{rep:(rep+1)%3},{irrigated:!irrigated}])
   assert.notEqual(specimenId({...session,...change}),key)
 }
});
test('Full-season plots include the active sample and preserve the regression window',()=>{
 for(const line of [0,18,95])for(const day of [2,22,126,171]){
  const s={line,day,rep:1,irrigated:true,phase:false};
  for(const phase of [true,false]){
   alignTime(s,phase);
   const span=samplingWindow(s,true);
   const rows=timeSeries(line,true,phase,'NDVI',false,1,span);
   assert.equal(sample(s).day,day);
   assert.ok(span[0]<=s.day&&s.day<=span[1]);
   assert.equal(rows[0].day,span[0]-110);
   assert.equal(rows.at(-1).day,span[1]-110);
   close(decline(rows),decline(timeSeries(line,true,phase)))
  }
 }
});
test('Satellite mixes reflectances before NDVI. Path, soil and crop account for the whole footprint',()=>{
 const scene=sceneData({day:139,irrigated:true});
 const maps=['B04','B08','B05','NDVI'].map(k=>mosaic(scene,k));
 assert.deepEqual(maps.map(m=>m.gsd),[10,10,20,10]);
 for(const m of maps)for(const p of m.cells){
  close(p.soil+p.cover+p.path,1);
  close(p.path+p.items.reduce((s,x)=>s+x.f,0),1);
  assert.ok(p.value>=-1&&p.value<=1)
 }
 for(let i=0;i<maps[0].cells.length;i++){
  const r=maps[0].cells[i].value,n=maps[1].cells[i].value;
  close(maps[3].cells[i].value,(n-r)/(n+r))
 }
 close(footprints(.6,.6,4).path,0);
 assert.ok(cameraGeometry(25,0).along<cameraGeometry(25,31).along);
 close(cameraGeometry(25,0).across*2,cameraGeometry(50,0).across);
 assert.ok(canopy(record(0),100,1.8).cover<canopy(record(0),100,2.4).cover)
});
test('Small-sample statistical primitives',()=>{
 close(pValue(0,100),1);close(pValue(1,1),.5);close(pValue(2.2281388519649385,10),.05,1e-8);
 close(pValue(-3.17,27),pValue(3.17,27));
 const m=[[3,1,0],[1,4,0],[0,0,1]],v=[6,2,7],b=solve(cholesky(m),v);
 for(let i=0;i<3;i++)close(dot(m[i],b),v[i]);
 const q=projection([[1,1,1],[3,3,3],[1,2,3]]);
 assert.equal(q.rank,2);close(dot(q.residual([4,8,12]),[1,2,3]),0);
 close(relationship([[1,2],[2,1]])[0][1],-.5)
});
test('GWAS, QTL and haplotypes use real computations on two distinct synthetic datasets',()=>{
 assert.equal(family.length,128);assert.equal(panel.length,96);assert.equal(markers.length,399);
 assert.equal(anchors.includes(focusMarker),false);
 const a=association({phase:true,years:true,both:true}),b=association({cross:true});
 assert.equal(a.scores.length,markers.length);
 assert.equal(a.peak.id,focusMarker);assert.equal(b.peak.id,focusMarker);
 assert.ok(a.peak.v>a.threshold);close(a.threshold,-Math.log10(.05/399));
 assert.equal(a.df,panel.length-6);
 const other=association({structure:false,kinship:false,heading:false});
 assert.notEqual(a.peak.v,other.peak.v);
 assert.equal(other.df,panel.length-2);
 const ci=interval(b.data,b.peak);
 assert.ok(ci[0]<=b.peak.cm&&ci[1]>=b.peak.cm);
 const ld=haplotypes(a.data,a.peak.id);
 assert.ok(ld.scores.some(r=>r>.4&&r<1));close(ld.scores[2],1);
 assert.equal(ld.counts.reduce((s,[,n])=>s+n,0),96);
 const groups=alleleGroups(a.data,a.peak.id);
 for(const value of [0,1]){
  const filtered=plots.filter(p=>highlighted({allele:{marker:a.peak.id,value}},p.line));
  assert.equal(filtered.length,groups[value].data.length*3)
 }
});
test('Five selection methods use seasons 1–2 and the same withheld season 3 for all methods',()=>{
 for(const wet of [false,true]){
  const predictions=forecasts(wet),cutoff=13.7,size=6;
  assert.equal(methods.length,5);assert.equal(predictions.length,5);
  for(const item of panel){
   const history=[0,1].flatMap(y=>[0,1,2].map(j=>record(item.id,j,wet,y)));
   close(predictions[0][item.id].yieldT,mean(history.map(v=>v.yieldT)))
  }
  const selected=ranking(predictions[1],cutoff).slice(0,size).map(v=>v.id);
  const a=validate({wet,size,cutoff,selected,method:1});
  assert.equal(a.comparison.length,methods.length);
  assert.deepEqual(a.chosen,a.comparison[1]);
  assert.throws(()=>validate({wet,size,cutoff,selected:[1,1,2,3,4,5]}));
  for(const decision of a.comparison){
   assert.equal(new Set(decision.ids).size,size);
   assert.ok(decision.error>0&&decision.mean.score<=a.optimum.score+1e-8);
   for(const {id,actual} of decision.individual){
    close(actual.protein,mean([0,1,2].map(j=>record(id,j,wet,2).protein)))
   }
  }
 }
});
