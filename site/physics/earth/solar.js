// Apparent disks as seen from an observer near the centre line of totality.
// Solar textures are generated once, independently of the animation clock.
const tau=Math.PI*2,{sin,cos,hypot}=Math;
const sat=x=>Math.min(1,Math.max(0,x)),s=(a,b,t)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u)};
const mix=(a,b,t)=>a+(b-a)*t;
function sheet(n){
 const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d')
}
function disc(g,x,y,r,color){
 g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill()
}
function glow(g,x,y,r,c){
 const f=g.createRadialGradient(x,y,0,x,y,r);
 for(const [a,b] of c)f.addColorStop(a,b);
 disc(g,x,y,r,f)
}
let seed=78;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const grid=Float32Array.from({length:256*256},rng);
function f(x,y){
 const a=Math.floor(x),b=Math.floor(y),t=s(0,1,x-a),u=s(0,1,y-b);
 const at=(i,j)=>grid[(i&255)+256*(j&255)];
 return mix(mix(at(a,b),at(a+1,b),t),mix(at(a,b+1),at(a+1,b+1),t),u)
}
function photosphere(){
 const n=1280,g=sheet(n),im=g.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=(x+.5)/640-1,b=(y+.5)/640-1,k=a*a+b*b;
  if(k>1)continue;
  const z=Math.sqrt(1-k),u=x+13*f(x*.018,y*.018)+31*z,w=y+17*f(y*.017,x*.017);
  const c=.33*f(u*.013,w*.013)+.28*f(u*.09,w*.09)+.26*f(u*.36,w*.36)+.13*rng();
  const v=(.48+.52*z)*(.31+1.41*c),j=4*(y*n+x);
  im.data[j]=325*v;im.data[j+1]=160*v*v;im.data[j+2]=42*v*v*v;im.data[j+3]=255
 }
 g.putImageData(im,0,0);return g.canvas
}
function corona(){
 const g=sheet(1664);
 g.translate(832,832);
 for(let i=0;i<38000;i++){
  const a=rng()*tau,b=1+(.5+.32*cos(2*a)+.11*sin(21*a)+.08*cos(65*a))*rng()**2*1.72;
  const w=a+.16*sin(a*6)+.06*sin(22*a);
  g.strokeStyle='rgba(185,221,255,'+(.008+.041*rng())+')';
  g.lineWidth=.25+rng()*1.45;g.beginPath();g.moveTo(254*cos(a),254*sin(a));
  g.quadraticCurveTo(256*(b+1)/2*cos(a),256*(b+1)/2*sin(a),256*b*cos(w),256*b*sin(w));g.stroke()
 }
 return g.canvas
}
const sun=photosphere(),rays=corona(),moon=sheet(768);
const texture=new Image();texture.src='../carousel/v3/moon.jpg';
export const ready=new Promise(resolve=>{
texture.onerror=resolve;
texture.onload=()=>{
 const tmp=sheet(1024);tmp.drawImage(texture,0,0,1024,512);
 const src=tmp.getImageData(0,0,1024,512).data,im=moon.createImageData(768,768);
 for(let i=0;i<768*768;i++){
  const x=i%768/384-1,y=(i/768|0)/384-1,z=Math.sqrt(1-x*x-y*y);
  if(!z)continue;
  const j=4*(Math.floor(512+Math.atan2(x,z)*1024/tau)+1024*Math.floor(256+Math.asin(y)*1024/tau));
  for(let b=0;b<3;b++)im.data[i*4+b]=src[j+b]*(.13+Math.max(0,x*.83+z*.55-y*.11));
  im.data[i*4+3]=255
 }
 moon.putImageData(im,0,0);resolve()
}
});
const dots=Array.from({length:670},()=>[rng(),rng(),rng(),rng()]);
function nucleus(g,x,y,r,n,p){
 for(let i=0;i<n;i++){
  const a=tau*i/n,X=x+cos(a)*r*(n>1?.62:0),Y=y+sin(a)*r*(n>1?.62:0);
  glow(g,X,Y,r*1.44,[[0,i<p?'#ff8e4a77':'#72daff88'],[1,'#0000']]);
  glow(g,X,Y,r*.72,[[0,'#fffada'],[.52,i<p?'#ff9048':'#78ceff'],[1,i<p?'#9d240d':'#153973']])
 }
}
export const sky=[
 ['Земля, Луна и Солнце','В новолуние Луна может оказаться между Землёй и Солнцем. Здесь рельеф её тёмной стороны подсвечен условно.'],
 ['Частная фаза','Лунный диск закрывает часть фотосферы. Видимые размеры дисков близки, хотя Солнце гораздо дальше.'],
 ['Полное затмение','В полосе полной фазы Луна закрывает всю фотосферу. Теперь видна протяжённая солнечная корона.'],
 ['Выход из тени','Фотосфера появляется с другой стороны Луны. Для наблюдения нужна специальная защита глаз.']
];
export const sunPath=[
 ['Солнце','Спускаемся от видимой поверхности к источнику энергии звезды.'],
 ['Ядро Солнца','При температуре около 15 млн К здесь существует плазма. Ядра водорода участвуют в протон-протонной цепочке.'],
 ['Первый шаг','¹H + ¹H → ²H + e⁺ + νₑ. Один протон превращается в нейтрон. Возникает ядро дейтерия.'],
 ['Гелий-3','²H + ¹H → ³He + γ. При захвате протона ядром дейтерия испускается гамма-квант. Первые два шага нужны дважды.'],
 ['Гелий-4','³He + ³He → ⁴He + 2¹H. Два протона возвращаются в плазму. В итоге из четырёх протонов образовалось одно ядро гелия-4.'],
 ['Атомы H и He','Теперь мысленно перенесём ядра в холодный разреженный газ. У нейтрального H один электрон, у He — два. Облака показывают распределение вероятности.'],
 ['Почему H₂?','У двух атомов водорода общая электронная пара. В основном состоянии гелия оболочка 1s² заполнена. При обычных условиях гелий одноатомен.']
];
export function draw(g,key,d,t,w,h){
 const solar=key==='sun',opening=solar?0:1-s(.22,1.67,d),x=w*(.5+.18*opening),y=h*.426,r=Math.min(h*.249,w*(.206-.043*opening));
 g.fillStyle='#02060d';g.fillRect(0,0,w,h);
 for(const [u,v,b] of dots)disc(g,w*u,h*v,b*1.23,'rgba(200,225,255,'+b*.51+')');
 if(!solar||d<1.46){
  const k=solar?1+Math.pow(d,2)*5:1,R=r*k;
  const total=solar?0:s(1.86,1.999,d)*(1-s(2.02,2.17,d));
  const path=d<=2?mix(-2.66,-.018,d/2):mix(-.018,2.56,d-2);
  const mx=x+path*r,my=y+path*r*.11;
  glow(g,x,y,R*3.47,[[0,'#ffb156'],[.26,'#ff7b206b'],[.45,'#ff722523'],[1,'#280f0700']]);
  g.save();g.globalAlpha=.16+.84*total;g.translate(x,y);g.rotate(t*.003);
  g.drawImage(rays,-R*3.25,-R*3.25,6.5*R,6.5*R);g.restore();
  g.drawImage(sun,x-R,y-R,2*R,2*R);
  if(!solar){
   const mr=R*1.042;
   disc(g,mx,my,mr,'#02050a');
   g.globalAlpha=(1-s(.03,.93,d))*.84;
   g.drawImage(moon.canvas,mx-mr,my-mr,mr*2,mr*2);g.globalAlpha=1;
   const flash=Math.exp(-((Math.abs(path)-.073)**2)*600);
   if(flash>.002){g.globalAlpha=flash;glow(g,x-Math.sign(path)*r*.98,y,r*.79,[[0,'white'],[.07,'#fffccc'],[.27,'#ffeeb870'],[1,'#ffca5700']]);g.globalAlpha=1}
   return
  }
  g.globalAlpha=s(.7,1.45,d);g.fillStyle='#170908';g.fillRect(0,0,w,h);g.globalAlpha=1
 }
 if(d<.65)return;
 const cool=s(4.21,4.87,d),deep=s(.65,1.42,d);
 g.globalAlpha=deep;
 glow(g,x,y,w*.55,[[0,cool>.5?'#0c343a':'#5f2110'],[1,'#05081300']]);
 for(const [u,v,b,a] of dots){
  const px=(u+.001*t*(b-.5)+1)%1*w,py=(v+.009*t*(a-.5)+1)%1*h;
  g.globalAlpha=deep*(1-cool)*a*.53;
  glow(g,px,py,2+b*b*11,[[0,'#ffe4a8'],[.5,'#ff903b77'],[1,'#ff7a2a00']])
 }
 const n=Math.min(4,Math.max(2,Math.round(d))),z=(t*.24)%1;
 const m=s(.06,.57,z),a=1-s(.55,.74,z),r0=r*.135;
 if(d<4.8){
  g.globalAlpha=a*(1-cool)*deep;
  for(let j=0;j<2;j++)nucleus(g,x+(j?1:-1)*mix(r*.99,r0*.62,m),y,r0,n===4?3:n===3&&!j?2:1,n===4?2:1);
  g.globalAlpha=(1-a)*(1-cool)*deep;
  nucleus(g,x,y,r0,n,n>2?2:1);
  for(let j=0;j<(n===3?1:2);j++){
   const k=(z-.55)*r*3,sign=j?-1:1;
   if(n===4)nucleus(g,x+sign*k,y-sign*k*.33,r0,1,1);
   else{disc(g,x+sign*k,y-k*.36,6,'#fcf5c2');g.fillStyle='#fff';g.font='17px system-ui';g.fillText(n===3?'γ':j?'νₑ':'e⁺',x+sign*k+10,y-k*.36)}
  }
 }
 if(cool){
  g.globalAlpha=cool;
  const bond=s(5.35,6,d),offset=r*(1.17-.77*bond);
  const swap=s(5,5.23,d),appear=s(5.23,5.38,d);
  if(bond){
   g.save();g.translate(x,y);g.scale(1.42,.85);g.globalAlpha=bond;
   glow(g,0,0,r,[[0,'#c6fff7b0'],[.47,'#57dce652'],[1,'#30f2fe00']]);
   for(const [u,v,b] of dots){const l=u**.56*r;disc(g,l*cos(v*tau),l*sin(v*tau),b*1.6,'#a8feff72')}
   g.restore()
  }
  for(let j=0;j<2;j++){
   const helium=j&&swap<1,cx=x+(j?1:-1)*offset,R=r*(helium?.691:.87);
   g.globalAlpha=cool*(j?(helium?1-swap:appear):1);
   glow(g,cx,y,R,[[0,'#cfffe477'],[.46,'#4fcbd748'],[1,'#1ad3fb00']]);
   for(const [u,v,b] of dots){const l=u**.67*R;disc(g,cx+l*cos(v*tau+t*.025),y+l*sin(v*tau+t*.025),b*1.9,'#a8feff72')}
   nucleus(g,cx,y,r0*.66,helium?4:1,helium?2:1);
   g.fillStyle='white';g.textAlign='center';g.font='18px system-ui';g.globalAlpha*=1-bond;g.fillText(helium?'He  ·  1s²':'H  ·  1s¹',cx,y+r*1.05);g.textAlign='start'
  }
  if(bond){g.globalAlpha=bond;g.textAlign='center';g.fillText('H₂  ·  общая электронная пара',x,y+r*1.05);g.textAlign='start'}
 }
 g.globalAlpha=1
}
