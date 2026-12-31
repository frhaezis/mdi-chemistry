// S0..S3 population after each single-turnover flash. S3 -> transient
// S4 -> S0 releases one oxygen. A miss and a double hit are exclusive.
export function flashes(count,miss=0,double=0){
 if(miss<0||double<0||miss+double>1)throw Error('Доли пропусков и двойных срабатываний несовместимы.');
 let state=[0,1,0,0];
 const rows=[{state,yield:0}];
 for(let i=1;i<=count;i++){
  const out=[0,0,0,0];let yieldO=0;
  for(let n=0;n<4;n++)for(const [j,rate] of [[0,miss],[1,1-miss-double],[2,double]]){
   const f=state[n]*rate;
   out[(n+j)%4]+=f;
   if(n+j>=4)yieldO+=f
  }
  state=out;rows.push({state,yield:yieldO})
 }
 return rows
}
export function fates({qE=.1,open=.85,damage=0}={}){
 const kp=3.45*open*(1-damage),kf=.19,kd=.75+qE*4.3;
 const total=kp+kf+kd;
 return {chem:kp/total,heat:kd/total,fluor:kf/total,lifetime:1.75/total}
}
export function energy(pH,psi,stroma=7.8){
 // Magnitude for the lumen-to-stroma direction, mV at 25 °C.
 const delta=stroma-pH;
 return {delta,pmf:59.16*delta+psi}
}
export function ledger(cyclic){
 // Linear flow per 4 electrons, cyclic return via PQ/b6f per 2 electrons.
 return cyclic?{psi:2,psii:0,oxygen:0,nadph:0,protons:4}:
  {psi:4,psii:4,oxygen:1,nadph:2,protons:12}
}
// Partition the Qₒ efflux by the source of the protons. The uptake at
// Qᵢ is included in that efflux, not counted a second time on release.
export function protonBudget(cyclic,visible=[true,true,true]){
 const contributions=cyclic?[0,2,2]:[4,4,4];
 const [water,primary,recycled]=contributions.map((n,k)=>visible[k]?n:0);
 return {water,primary,recycled,uptake:primary+recycled,lumen:water+primary+recycled}
}
export function protocol(values){
 const {light=1.15,balance=.3,shade=.18,qE=true,vde=true,mobile=true,repair=true,minutes=45,dark=15}=values;
 const end=minutes*60+300,relax=minutes*60+30;
 const rows=[];
 let acidity=0,psbs=0,LHC=0,Z=0,A=0,D=0,damage=0,repairing=0;
 const initialStress=.21*Math.exp(-dark/4);
 const fm=1-initialStress,fo=.175+initialStress*.08;
 for(let i=0;i<=end;i++){
  const active=i>=30&&i<relax&&light>0;
  const lightFraction=i<42?shade:Math.min(1,shade+(1-shade)*(i-42)/7);
  const I=active?light*lightFraction:0;
  const redox=active?1/(1+Math.exp(-3.8*(balance-.78*LHC))):.09;
  const target=I/(I+.47);
  acidity+=(target-acidity)/(active?7:14);
  const lumen=7.45-2.78*acidity;
  const protonation=1/(1+Math.exp((lumen-6.15)*6));
  psbs+=(protonation-psbs)/5;
  const direct=vde?protonation*acidity:0;
  const reverse=1-protonation;
  const dA=direct*(1-Z-A)/96-reverse*A/245;
  const dZ=direct*A/70-reverse*Z/385;
  A+=dA-dZ;Z+=dZ;
  // Excitation balance, not high light alone, drives state transitions.
  const kinase=active&&mobile?Math.max(0,redox-.36)*1.5:0;
  LHC+=(kinase*(1-LHC)-(.025+.76*(1-redox))*LHC)/115;
  const quick=qE?psbs*(.28+Z*1.76+A*.59):0;
  const loss=.000117*I*I*(1-damage)/(1+1.6*quick);
  const recovery=repair?D/780:0,assembly=repair?repairing/220:0;
  D+=loss-recovery;repairing+=recovery-assembly;damage=D+repairing;
  const q=quick+.13*LHC+damage*1.7;
  const fmp=fm/(1+q);
  const fop=fo/(1-fo/fm+fo/fmp);
  const closed=I*(1+.46*balance)/(I*(1+.46*balance)+.71+.46*quick);
  const fs=fop+(fmp-fop)*Math.min(.997,closed+.32*damage);
  const points=pam({fo,fm,f:fs,fmp});
  rows.push({time:i,active,I,lumen,psbs,A,Z,LHC,D,damage,repairing,quick,redox,...points})
 }
 return {rows,relax,end}
}
export function pam({fo,fm,f,fmp,fop}){
 if(![fo,fm,f,fmp].every(v=>Number.isFinite(v)&&v>0)||fm<=fo||f>fmp||fmp>fm+1e-8)
  throw Error('Проверьте уровни. Нужны 0 < F₀ < Fₘ и 0 < F ≤ Fₘ′ ≤ Fₘ.');
 const estimate=fop==null;
 if(estimate)fop=fo/(1-fo/fm+fo/fmp);
 if(!Number.isFinite(fop)||fop<=0||fop>=fmp||fop>f+1e-8)throw Error('Значение F₀′ несовместимо с F или Fₘ′.');
 const yII=(fmp-f)/fmp,yNO=f/fm;
 return {fo,fm,f,fmp,fop,estimate,yII,yNO,yNPQ:1-yII-yNO,fvfm:1-fo/fm,
  npq:fm/fmp-1,qL:(fmp-f)/(fmp-fop)*(fop/f)}
}
