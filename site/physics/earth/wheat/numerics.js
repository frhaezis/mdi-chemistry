// Small dense matrices for the teaching trial (n = 96 or 128).
export const vector=(n,f)=>Float64Array.from({length:n},(_,i)=>f(i));
export const matrix=(n,f)=>Array.from({length:n},(_,i)=>vector(n,j=>f(i,j)));
export function dot(a,b){
 let sum=0;
 for(let i=0;i<a.length;i++)sum+=a[i]*b[i];
 return sum
}
export function mean(values){
 let sum=0;
 for(const x of values)sum+=x;
 return sum/values.length
}
export function variance(values){
 const m=mean(values);
 return values.reduce((s,v)=>s+(v-m)**2,0)/Math.max(1,values.length-1)
}
export function r2(a,b){
 const ma=mean(a),mb=mean(b);
 let sum=0,aa=0,bb=0;
 for(let i=0;i<a.length;i++){
  const u=a[i]-ma,v=b[i]-mb;
  sum+=u*v;aa+=u*u;bb+=v*v
 }
 return aa*bb>0?Math.min(1,sum*sum/aa/bb):0
}
export function cholesky(a){
 const n=a.length,L=matrix(n,()=>0);
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  let s=a[i][j];
  for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];
  if(i===j){
   if(!(s>0))throw Error('Для этой матрицы необходима положительная регуляризация.');
   L[i][j]=Math.sqrt(s)
  }else L[i][j]=s/L[j][j]
 }
 return L
}
export function lower(L,b){
 const out=new Float64Array(L.length);
 for(let i=0;i<L.length;i++){
  let s=b[i];for(let j=0;j<i;j++)s-=L[i][j]*out[j];
  out[i]=s/L[i][i]
 }
 return out
}
export function solve(L,b){
 const out=lower(L,b);
 for(let i=b.length-1;i>=0;i--){
  for(let j=i+1;j<out.length;j++)out[i]-=L[j][i]*out[j];
  out[i]/=L[i][i]
 }
 return out
}
export function standardize(rows){
 const p=rows[0].length;
 const mu=vector(p,j=>mean(rows.map(v=>v[j])));
 const sd=vector(p,j=>Math.sqrt(variance(rows.map(v=>v[j])))||1);
 return rows.map(v=>vector(p,j=>(v[j]-mu[j])/sd[j]))
}
export function relationship(rows){
 const z=standardize(rows);
 return matrix(z.length,(i,j)=>dot(z[i],z[j])/z[0].length)
}
export function projection(columns,L){
 const basis=[];
 function residual(v){
  const u=L?lower(L,v):Float64Array.from(v);
  for(const q of basis){
   const b=dot(q,u);
   for(let i=0;i<u.length;i++)u[i]-=b*q[i]
  }
  return u
 }
 for(const v of columns){
  const u=residual(v),norm=Math.sqrt(dot(u,u));
  if(norm>1e-8)basis.push(u.map(x=>x/norm))
 }
 return {residual,rank:basis.length}
}
// Regularized incomplete beta for the two-sided Student t test.
// Here a = df/2 and b = 1/2; half-integer gamma needs no library.
function logGamma(a){
 let sum=0;
 while(a>1){a-=1;sum+=Math.log(a)}
 return sum+(a===.5?.5*Math.log(Math.PI):0)
}
function fraction(a,b,x){
 let c=1,d=1-(a+b)*x/(1+a);
 const safe=v=>Math.abs(v)<1e-30?1e-30:v;
 d=1/safe(d);
 let result=d;
 for(let m=1;m<=120;m++){
  const t=a+2*m;
  let v=m*(b-m)*x/((t-1)*t);
  d=1/safe(1+v*d);c=safe(1+v/c);result*=c*d;
  v=-(a+m)*(a+b+m)*x/(t*(t+1));
  d=1/safe(1+v*d);c=safe(1+v/c);
  const delta=c*d;result*=delta;
  if(Math.abs(delta-1)<1e-12)break
 }
 return result
}
export function pValue(t,df){
 const x=df/(df+t*t),a=df/2,b=.5;
 if(x===1)return 1;if(x===0)return 0;
 const pre=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x));
 return Math.max(0,Math.min(1,x<(a+1)/(a+b+2)?pre*fraction(a,b,x)/a:1-pre*fraction(b,a,1-x)/b))
}
