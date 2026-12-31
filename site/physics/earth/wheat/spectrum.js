// A two-flux slab, in optical thickness units. The absorption envelopes
// and effective scattering length are illustrative, not PROSPECT coefficients.
export const indices={
 NDVI:'(R800-R670)/(R800+R670)',PRI:'(R531-R570)/(R531+R570)',
 WBI:'R900/R970',NDRE:'(R790-R720)/(R790+R720)',
 PSRI:'(R680-R500)/R750',SIPI:'(R800-R445)/(R800-R680)'
};
export const clip=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
export const gaussian=(w,center,width)=>Math.exp(-.5*((w-center)/width)**2);
const bands=new Map();
export function envelopes(w){
 if(bands.has(w))return bands.get(w);
 const g=(mu,s)=>gaussian(w,mu,s);
 const table=[
  1.94*g(430,24)+.34*g(620,33)+2.58*g(673,18)+.32*g(654,45),
  1.52*g(457,25)+.88*g(646,23),
  1.02*g(480,28)+.37*g(445,22)+.12*g(511,23),
  .017*g(835,35)+.12*g(972,20)+.022*g(938,43),
  .053*g(531,8)
 ];
 if(Number.isInteger(w))bands.set(w,table);return table
}
export function leaf(w,{chl=1,b=1,car=1,water=1,fill=0,dew=0,zea=.2,angle=.25,structure=1}={}){
 if(!(w>=400&&w<=1000))throw Error('Диапазон камеры от 400 до 1000 нм.');
 const [a0,b0,c0,w0,x0]=envelopes(w);
 const shoulder=1.38/(1+Math.exp((w-691)/11));
 const pigments=[(a0*6+.68*shoulder)*chl,(b0*6+.32*shoulder)*chl*b,c0*6*car,w0*(water+.72*fill+.15*dew),x0*7*zea];
 const K=pigments.reduce((x,y)=>x+y,.012);
 const index=1+.333*fill;
 const contrast=((1.42-index)/(1.42+index))**2/((1.42-1)/2.42)**2;
 const S=(.22+.98*contrast)*structure*(1.105-.00016*(w-400));
 const optical=Math.sqrt(K*(K+2*S)),a=Math.sinh(optical);
 const denominator=(K+S)*a+optical*Math.cosh(optical);
 const surface=.028+.015*angle+.038*dew;
 const R=surface+(1-surface)*S*a/denominator;
 const T=(1-surface)*optical/denominator;
 return {R,T,A:1-R-T,pigments,contrast}
}
export function band(w,fwhm,read){
 if(fwhm<=1)return read(w);
 const sigma=fwhm/2.355;
 let sum=0,den=0;
 for(let i=-6;i<=6;i++){
  const k=w+i*.46*sigma;
  if(k<400||k>1000)continue;
  const weight=Math.exp(-.5*(i*.46)**2);
  sum+=read(k)*weight;den+=weight
 }
 return den?sum/den:NaN
}
export function indexValue(name,read){
 const spec=standard[name];
 return spec?spec.value(read):NaN
}
// Only band tokens, decimals and arithmetic are part of the index grammar.
export function compileIndex(source){
 if(!source?.trim()||source.length>240)throw Error('Введите выражение длиной до 240 знаков.');
 const expr=source.toUpperCase().replaceAll('−','-').replaceAll('×','*').replaceAll('÷','/').replaceAll(',','.').replace(/\s/g,'');
 const used=new Set();
 let i=0;
 function atom(){
  const m=expr.slice(i).match(/^(R)?(\d+(?:\.\d*)?|\.\d+)/);
  if(m){
   i+=m[0].length;
   const n=Number(m[2]);
   if(m[1]){
    if(!(n>=400&&n<=1000))throw Error('Полоса R'+n+' вне диапазона 400–1000 нм.');
    used.add(n);return r=>r(n)
   }
   return ()=>n
  }
  if(expr[i]==='('){
   i++;const f=sum();
   if(expr[i++]!==')')throw Error('Не хватает закрывающей скобки.');
   return f
  }
  if(expr[i]==='-'){i++;const f=atom();return r=>-f(r)}
  throw Error('Ожидается полоса вида R800 или число.')
 }
 function product(){
  let f=atom();
  while(['*','/'].includes(expr[i])){
   const op=expr[i++],left=f,right=atom();
   f=r=>{
    const b=right(r);
    return op==='*'?left(r)*b:Math.abs(b)>1e-8?left(r)/b:NaN
   }
  }
  return f
 }
 function sum(){
  let f=product();
  while(['+','-'].includes(expr[i])){
   const op=expr[i++],l=f,g=product();f=r=>op==='+'?l(r)+g(r):l(r)-g(r)
  }
  return f
 }
 const calc=sum();
 if(i!==expr.length||!used.size)throw Error('Проверьте знаки и обозначения полос Rλ.');
 return {waves:[...used],value:read=>{
  const v=calc(read);return Number.isFinite(v)?v:NaN
 }}
}
const standard=Object.fromEntries(Object.entries(indices).map(([k,v])=>[k,compileIndex(v)]));
export function calibrate(signal,dark,white,reference=1){
 const interval=white-dark;
 if(!(interval>1e-8&&reference>0&&reference<=1))return NaN;
 const result=reference*(signal-dark)/interval;
 return result>=0&&result<=1.5?result:NaN
}
export function nearest(values,w){
 let lo=0,hi=values.length-1;
 while(lo<hi){
  const k=(lo+hi)>>1;
  if(values[k]<w)lo=k+1;else hi=k
 }
 return lo&&Math.abs(values[lo-1]-w)<=Math.abs(values[lo]-w)?lo-1:lo
}
export function mechanism(w){
 if(w<501)return ['Синее поглощение','Здесь перекрываются полосы хлорофиллов a, b и каротиноидов.'];
 if(w<544)return ['Полоса 531 нм','Переходы ксантофиллов могут менять отражение. На PRI также влияют тени и состав пигментов.'];
 if(w<600)return ['Зелёный максимум','Поглощение слабее. Зелёный свет проникает глубже в ткань. 570 нм служит полосой сравнения для PRI.'];
 if(w<683)return ['Красное поглощение','В длинноволновой части впадины особенно велик вклад хлорофилла a.'];
 if(w<752)return ['Красный край','Поглощение пигментами быстро ослабевает. На наклон влияют хлорофилл и структура ткани.'];
 if(w<882)return ['Рассеяние в мезофилле','На границах воздуха и влажной стенки луч меняет направление. Часть света возвращается к камере.'];
 if(w<938)return ['Область сравнения','Около 900 нм вода поглощает слабее. Здесь берём числитель WBI.'];
 return ['Полоса воды','Связи O–H дают слабую полосу около 970 нм. На краю диапазона важно проверять шум.']
}
