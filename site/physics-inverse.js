// The tolerance is a fraction of the output span, not a relative error near zero.
export function inverse(m,trial=0,precision=2){
  const n=Math.round((m.max-m.min)/m.step);
  const samples=Array.from({length:n+1},(_,i)=>{
    const x=Number((m.min+i*m.step).toPrecision(12));
    return {x,y:m.calculate(x)};
  });
  const values=samples.map(p=>p.y);
  const min=Math.min(...values),max=Math.max(...values);
  const target=samples[Math.round(n*[.25,.78,.5,.1,.92][trial])];
  const error=(max-min)*precision/100;
  const lo=target.y-error,hi=target.y+error;
  const segments=[];
  let active;
  for(const sample of samples){
    if(sample.y<lo||sample.y>hi){active=null;continue}
    if(!active){
      active={first:sample,last:sample,closest:sample};
      segments.push(active);
    }
    active.last=sample;
    if(Math.abs(sample.y-target.y)<Math.abs(active.closest.y-target.y))active.closest=sample;
  }
  return {lo,hi,segments,target,error};
}
