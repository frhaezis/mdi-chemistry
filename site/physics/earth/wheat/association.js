import {markers,perChr,panel,family,record,timeSeries,decline,seed} from './trials.js';
import {mean,vector,matrix,projection,relationship,cholesky,dot,r2,pValue} from './numerics.js';
const samples=new Map();
export function observations(cross,{trait='NDVI',phase=true,irrigated=false,both=false,years=false}={}){
 const key=[cross,trait,phase,irrigated,both,years].join('/');
 if(!samples.has(key)){
  // Blocked balanced design: every line in each selected environment has
  // all three replicates. Equal means cancel additive block & year effects.
  const source=cross?family:panel;
  const data=source.map(line=>{
   const declines=[],dates=[];
   for(const wet of both?[true,false]:[irrigated]){
    for(const y of years?[0,1]:[1]){
     const series=timeSeries(line.id,wet,phase,trait,cross,y);
     declines.push(decline(series));
     for(let j=0;j<3;j++)dates.push(record(line.id,j,wet,y,cross).heading)
    }
   }
   return {id:line.id,genotypes:line.row,ancestry:line.ancestry,y:mean(declines),heading:mean(dates)}
  });
  if(samples.size>=10)samples.delete(samples.keys().next().value);
  samples.set(key,data)
 }
 return samples.get(key)
}
let covariance;
export function association(settings={}){
 const {cross=false,structure=true,heading=true,kinship=true}=settings;
 const data=observations(cross,settings),n=data.length;
 let L;
 if(!cross&&kinship){
  if(!covariance){
   const K=relationship(panel.map(x=>x.row));
   covariance=cholesky(matrix(n,(i,j)=>K[i][j]+Number(i===j)))
  }
  L=covariance
 }
 const columns=[vector(n,()=>1)];
 if(!cross&&structure)for(let k=1;k<=3;k++)columns.push(vector(n,i=>+(data[i].ancestry===k)));
 if(heading&&!cross)columns.push(vector(n,i=>data[i].heading));
 const {rank,residual}=projection(columns,L);
 const y=residual(data.map(r=>r.y)),total=dot(y,y);
 const df=n-rank-1;
 const scores=markers.map(m=>{
  const x=residual(data.map(v=>v.genotypes[m.id]));
  const xx=dot(x,x),xy=dot(x,y);
  const beta=xx>1e-10?xy/xx:0;
  const left=Math.max(1e-15,total-beta*xy);
  const t=beta*Math.sqrt(xx*df/left);
  const p=pValue(t,df);
  const lod=.5*n*Math.log10(total/left);
  return {...m,beta,p,lod,v:cross?lod:-Math.log10(Math.max(1e-100,p)),r2:1-left/total}
 });
 const peak=scores.reduce((a,b)=>a.v>=b.v?a:b);
 return {scores,threshold:-Math.log10(.05/markers.length),peak,df,data,cross}
}
export function alleleGroups(data,m){
 const groups=[[],[]];
 for(const row of data)groups[row.genotypes[m]].push(row);
 return groups.map(g=>({data:g,mean:mean(g.map(v=>v.y))}))
}
export function haplotypes(data,m){
 const base=m-m%perChr;
 const list=markers.slice(Math.max(base,m-2),Math.min(base+perChr,m+3));
 const reference=data.map(v=>v.genotypes[m]);
 const scores=list.map(p=>r2(reference,data.map(v=>v.genotypes[p.id])));
 const frequencies=new Map();
 for(const d of data){
  const code=list.map(p=>d.genotypes[p.id]?'T':'C').join('');
  frequencies.set(code,1+(frequencies.get(code)??0))
 }
 return {list,scores,counts:[...frequencies.entries()].sort((a,b)=>b[1]-a[1])}
}
// Non-parametric bootstrap conditional on the displayed linkage group.
// Resample whole doubled haploids. Never treat a plot repetition as a new genotype.
export function interval(data,marker,repeats=320){
 const rng=seed(2407);
 const group=markers.filter(p=>p.chr===marker.chr);
 const pos=[];
 const n=data.length;
 for(let j=0;j<repeats;j++){
  const rows=Array.from({length:n},()=>data[Math.floor(rng()*n)]);
  const y=rows.map(d=>d.y);
  let best=-1,at=0;
  for(const p of group){
   const r=r2(y,rows.map(d=>d.genotypes[p.id]));
   if(r>best){best=r;at=p.cm}
  }
  pos.push(at)
 }
 pos.sort((a,b)=>a-b);
 return [pos[Math.floor(.025*repeats)],pos[Math.floor(.975*repeats)]]
}
