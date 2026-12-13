export function laguerre(k,a,x){
  if(k===0)return 1;
  let before=1,now=1+a-x;
  for(let j=2;j<=k;j++){const next=((2*j-1+a-x)*now-(j-1+a)*before)/j;before=now;now=next;}
  return now;
}
// r is measured in Bohr radii. Integrate beyond the plotted range to keep the tail.
export function radialDistribution(n,l){
  const limit=2.45*n*n+1,h=limit/4096;
  function radial(r){
    const t=2*r/n;
    return Math.exp(-t/2)*t**l*laguerre(n-l-1,2*l+1,t);
  }
  const value=r=>(r*radial(r))**2;
  const sum=new Float64Array(4097),nodes=[];
  let mass=0,last=0,mode=0,peak=0;
  for(let i=1;i<=16384;i++){
    const r=i*h,v=value(r);
    mass+=(last+v)*h/2;
    last=v;
    if(i>4096)continue;
    sum[i]=mass;
    if(v>peak){mode=r;peak=v;}
    let a=(i-1)*h,b=r;
    if(!a||radial(a)*radial(b)>0||radial(a)===0)continue;
    for(let k=0;k<35;k++){
      const m=(a+b)/2;
      if(radial(a)*radial(m)<=0)b=m;else a=m;
    }
    nodes.push((a+b)/2);
  }
  let a=mode-h,b=mode+h;
  for(let i=0;i<32;i++){
    const u=(2*a+b)/3,v=(a+2*b)/3;
    if(value(u)>value(v))b=v;else a=u;
  }
  mode=(a+b)/2;
  return {limit,nodes,mode,peak:value(mode)/mass,density:r=>value(r)/mass,inside:r=>{
    const f=Math.max(0,Math.min(r/h,4096)),i=Math.min(4095,Math.floor(f));
    return (sum[i]+(sum[i+1]-sum[i])*(f-i))/mass;
  }};
}
