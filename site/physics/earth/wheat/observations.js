import {pam} from './photochemistry.js';
import {indexValue,leaf} from './spectrum.js';

// A row is a pulse measurement, not a resampled instrument trace.
// No locale parsing by Date or eval. Time is elapsed seconds in this ROI.
export function pulseGroups(csv){
 if(csv.length>4000000)throw Error('Максимальный размер таблицы 4 МБ.');
 const lines=csv.trim().replace(/^\uFEFF/,'').split(/\r?\n/).filter(v=>v.trim());
 if(lines.length<2||lines.length>20001)throw Error('Допустимо от 1 до 20 000 строк измерений.');
 const sep=lines[0].includes('\t')?'\t':lines[0].includes(';')?';':',';
 const fields=line=>line.split(sep).map(v=>v.trim().replace(/^"([^"]*)"$/,'$1').trim());
 const keys=fields(lines.shift()).map(k=>k.toLowerCase().replace(/[′’']/g,'p').replaceAll('₀','0').replaceAll('ₘ','m'));
 if(!['time','f0','fm','f','fmp'].every(k=>keys.includes(k)))throw Error('Нужны столбцы time, F0, Fm, F, Fmp. Допустимы также F0p и ROI.');
 if(new Set(keys).size!==keys.length)throw Error('В таблице повторяются названия столбцов.');
 const groups=new Map();
 lines.forEach((l,i)=>{
  const cells=fields(l);
  const number=key=>{
   const s=cells[keys.indexOf(key)];
   return s?Number(s.replace(',','.')):undefined
  };
  if(cells.length!==keys.length)throw Error('Строка '+(i+2)+'. Проверьте разделители.');
  const time=number('time'),roi=cells[keys.indexOf('roi')]||'1';
  if(!groups.has(roi))groups.set(roi,{rows:[],region:roi,end:-Infinity});
  const group=groups.get(roi);
  if(!Number.isFinite(time)||time<=group.end||time<0)throw Error('В каждой ROI время должно возрастать. Строка '+(i+2)+'.');
  group.end=time;
  try{
   group.rows.push({time,...pam({fo:number('f0'),fm:number('fm'),f:number('f'),fmp:number('fmp'),fop:number('f0p')})})
  }catch(error){throw Error('Строка '+(i+2)+'. '+error.message)}
 });
 return groups
}
export function readPulses(csv){
 const groups=pulseGroups(csv);
 if(groups.size!==1)throw Error('Для одного ряда выберите одну область ROI.');
 return groups.values().next().value
}
export function matchHSI(frames,region,time,linear=false){
 const list=frames.filter(f=>f.region===region).sort((a,b)=>a.time-b.time);
 if(!list.length)return null;
 const n=list.findIndex(f=>f.time>=time);
 if(n<0)return list.at(-1);
 const a=list[n-1],b=list[n];
 if(n===0||time===b.time)return b;
 if(!linear)return (time-a.time)<(b.time-time)?a:b;
 const k=(time-a.time)/(b.time-a.time);
 return {time,region,linear:true,from:a.time,to:b.time,pri:a.pri+k*(b.pri-a.pri),ndvi:a.ndvi+k*(b.ndvi-a.ndvi)}
}
export function observe({Z,A,time,I},optical,geometry){
 const props={...optical,zea:Z+.36*A,angle:geometry?.17+.69*(1-Math.min(1,I)):.19};
 const spectrum=w=>leaf(w,props).R;
 return {time,region:'Модель',pri:indexValue('PRI',spectrum),ndvi:indexValue('NDVI',spectrum)}
}
export function nearest(rows,t){
 let lo=0,hi=rows.length-1;
 while(lo<hi){
  const m=(lo+hi)>>1;
  if(rows[m].time<t)lo=m+1;else hi=m
 }
 return lo>0&&t-rows[lo-1].time<=rows[lo].time-t?lo-1:lo
}
export function signal(rows,relax,interval,measuring=true,fr=false,sat=true){
 if(!measuring)return [];
 const out=[];
 for(const point of rows){
  const {time,fo,fm,f,fmp,fop}=point;
  const dark=time<30;
  const top=dark?fm:fmp;
  out.push({time,v:dark?fo:f,kind:dark?'F₀':'F',point});
  const flash=dark?time===16:(time-30)%interval===0;
  if(sat&&flash){
   out.push({time:time+.18,v:top,kind:dark?'Fₘ':'Fₘ′',point});
   out.push({time:time+.56,v:top,kind:dark?'Fₘ':'Fₘ′',point});
   if(fr&&!dark)out.push({time:time+.89,v:fop,kind:'F₀′',point})
  }
 }
 return out
}
export function intervalMean(rows,start,end,key){
 const subset=rows.filter(v=>v.time>=start&&v.time<=end);
 return subset.length?subset.reduce((s,v)=>s+v[key],0)/subset.length:NaN
}
