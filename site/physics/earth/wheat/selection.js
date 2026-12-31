import {record,panel,cropSpectrum} from './trials.js';
import {mean,vector,matrix,relationship,cholesky,solve,dot} from './numerics.js';
export const methods=['Фенотип','MAS','Геном','Спектры','Совместно'];
export const anchors=[117,203];
export const descriptions=[
 'Средние урожайность и белок за два известных сезона в выбранной среде.',
 'Два маркера с заданной в симуляции связью с признаком. Оценка по их совместному действию. Эти маркеры не переносим в реальное производство.',
 'Геномный прогноз по всем 399 маркерам. Сходство линий задаёт матрицу родства.',
 'Феномный прогноз по отражению 400–1000 нм с шагом 20 нм в три фазы и по строению полога в первые два года.',
 'Общий прогноз по сходству геномов и полевых признаков в двух средах. Эффекты генотипа в своей среде получают дополнительный вес G×E.'
];
const rows=[false,true].map(wet=>panel.map(line=>{
 const list=[];
 for(const y of [0,1])for(let i=0;i<3;i++)list.push(record(line.id,i,wet,y));
 return list
}));
function harvest(records){
 return {yieldT:mean(records.map(r=>r.yieldT)),protein:mean(records.map(r=>r.protein))}
}
function features(records){
 const data=records.map(r=>{
  const z=[];
  for(const d of [4,17,29]){
   const q=cropSpectrum(r,r.heading+d);
   for(let w=400;w<=1000;w+=20)z.push(q.read(w));
   z.push(q.plantHeight,q.lai,q.at('PRI'),q.at('NDRE'))
  }
  return z
 });
 return vector(data[0].length,i=>mean(data.map(v=>v[i])))
}
// Kernel ridge with a separate intercept. Predictions are for known
// genotypes in a future season, not for unphenotyped new genotypes.
function fit(data,K,lambda,blocks=1){
 const n=data.length,blockSize=n/blocks;
 const factor=cholesky(matrix(n,(i,j)=>K[i][j]+(i===j?lambda:0)));
 const predict=key=>{
  const intercept=Array.from({length:blocks},(_,b)=>mean(data.slice(b*blockSize,(b+1)*blockSize).map(d=>d[key])));
  const bias=i=>intercept[Math.floor(i/blockSize)];
  const alpha=solve(factor,vector(n,i=>data[i][key]-bias(i)));
  return vector(n,i=>dot(alpha,K[i])+bias(i))
 };
 const protein=predict('protein'),yieldT=predict('yieldT');
 return data.map((_,i)=>({protein:protein[i],yieldT:yieldT[i]}))
}
let algorithms=null;
function train(){
 const n=panel.length;
 const K=relationship(panel.map(g=>g.row));
 const W=relationship(panel.map(g=>anchors.map(a=>g.row[a])));
 const known=rows.map(env=>env.map(harvest));
 const spectra=rows.flatMap(env=>env.map(features));
 const P=relationship(spectra);
 const both=fit(known.flat(),matrix(n*2,(i,j)=>{
  const shared=Number(Math.floor(i/n)===Math.floor(j/n));
  return K[i%n][j%n]*(.43+.46*shared)+.55*P[i][j]
 }),.33,2);
 return known.map((data,j)=>[
  data,
  fit(data,W,.45),
  fit(data,K,1.51),
  fit(data,matrix(n,(i,k)=>P[j*n+i][j*n+k]),2),
  both.slice(j*n,j*n+n)
 ])
}
export function forecasts(wet=false){
 algorithms??=train();
 return algorithms[+wet]
}
export function score(item,cutoff){
 return item.yieldT-2*Math.max(0,cutoff-item.protein)
}
export function ranking(values,cutoff){
 return values.map((p,id)=>({id,...p,score:score(p,cutoff)})).sort((a,b)=>b.score-a.score||a.id-b.id)
}
export function average(values,ids,cutoff){
 const selected=ids.map(i=>values[i]);
 return {...harvest(selected),score:mean(selected.map(p=>score(p,cutoff))),quality:mean(selected.map(v=>+(v.protein>=cutoff)))}
}
// No holdout records are accessed at module load or in forecasts().
export function validate({wet=false,cutoff=13,size=6,selected,method=0}){
 if(![...selected].every(i=>Number.isInteger(i)&&i>=0&&i<panel.length)||new Set(selected).size!==size||selected.length!==size||size<1)
  throw Error('Для проверки нужен полный набор разных линий.');
 const known=forecasts(wet);
 const truth=panel.map(g=>harvest([0,1,2].map(j=>record(g.id,j,wet,2))));
 const reference=ranking(truth,cutoff);
 const pos=reference.reduce((a,d,i)=>{a[d.id]=i+1;return a},[]);
 function evaluate(model,list){
  const before=ranking(model,cutoff),ids=list??before.slice(0,size).map(v=>v.id);
  const individual=ids.map(id=>({id,before:before.findIndex(v=>v.id===id)+1,after:pos[id],expected:model[id],actual:truth[id]}));
  const error=key=>Math.sqrt(mean(model.map((v,id)=>(v[key]-truth[id][key])**2)));
  return {ids,individual,mean:average(truth,ids,cutoff),predicted:average(model,ids,cutoff),
   error:error('yieldT'),errorP:error('protein'),match:ids.filter(i=>pos[i]<=size).length}
 }
 return {method,cutoff,wet,size,truth,chosen:evaluate(known[method],selected),
  comparison:known.map(model=>evaluate(model)),optimum:average(truth,reference.slice(0,size).map(d=>d.id),cutoff)}
}
