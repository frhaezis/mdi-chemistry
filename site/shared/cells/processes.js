import * as T from '../../engine/three.module.min.js';
import {atelier,V,tau,ring} from './specimen-art.js';

// Illustrative cycles. Each frame depends on simulation time alone, so a
// pause freezes the cargo as well as the wall, including on slow devices.
export function processFor(id,group,uniforms,axes,cycle=cycles[id]){
  if(!cycle)return;
  const a=atelier(group,uniforms);
  const layer=['lysosome','peroxisome','endosome','golgi','carboxysome','thylakoid','plasmid','hemoglobin'].includes(id)?2:0;
  const ball=new T.IcosahedronGeometry(1,id==='hemoglobin'?6:1);
  const particles=new T.InstancedMesh(ball,a.paint(0xffffff,layer,1,0),320);
  particles.frustumCulled=false;
  particles.material.side=T.FrontSide;
  particles.renderOrder=layer?1:0;
  particles.setColorAt(0,new T.Color());
  particles.count=0;
  group.add(particles);
  const m=new T.Matrix4(),color=new T.Color();
  function dot(p,r,hex){
    if(r<=.0001)return;
    const i=particles.count++;
    particles.setColorAt(i,color.setHex(hex).convertLinearToSRGB());
    particles.setMatrixAt(i,m.makeScale(r,r,r).setPosition(p));
  }
  return time=>{
    particles.count=0;
    const message=cycle(time,dot,axes,uniforms);
    particles.instanceMatrix.needsUpdate=true;
    if(particles.instanceColor)particles.instanceColor.needsUpdate=true;
    return message;
  };
}

const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const loop=(t,period)=>t/period%1;
const fade=t=>Math.min(1,10*t,10*(1-t));
const amino=[0xff8375,0xffcb70,0xb3e5a5,0xff9aab];
const mint=0x9bead4,cream=0xffdea1;
function chain(dot,p,q,r,hue){
  const n=Math.ceil(p.distanceTo(q)/r);
  for(let i=0;i<=n;i++)dot(p.clone().lerp(q,i/n),r,hue);
}

// A, P and E sites are spaced one triplet apart. The transcript advances
// only after transfer. The chain exits through the large subunit.
function translation(time,dot,axes,uniforms){
  const secretory=!!uniforms.boundTranslation?.value;
  const step=time/2.5%10,k=Math.floor(step),t=step-k;
  const release=k===9,transfer=release?0:ease(t,.4,.58);
  const shift=release?0:ease(t,.64,.88);
  const away=release?ease(t,.18,.98):0;
  const dx=.214;
  const transcript=x=>V(x,-.119+.048*Math.sin(x*4.55),.374+.049*Math.sin(x*5));
  for(let j=-17;j<=17;j++){
    const x=(j/3-shift)*dx;
    if(Math.abs(x)>1.16)continue;
    const p=transcript(x);
    dot(p,.036,j%3===0?0xffae47:cream);
    if(j>-17)dot(transcript(x-dx/6),.021,0xe68c47);
  }
  function adapter(x,offset,loaded,scale){
    const c=transcript(x).add(offset);
    const elbow=c.clone().add(V(.026,.29,.232));
    const tip=c.clone().add(V(-.06,.405,-.034));
    chain(dot,c,elbow,.032*scale,mint);
    chain(dot,elbow,tip,.032*scale,0x68dcd3);
    for(let i=-1;i<=1;i++)dot(c.clone().add(V(i*.057,.04,.016)),.03*scale,0xb6faf6);
    if(loaded)dot(tip,.058*scale,amino[(k+8)%4]);
    return tip;
  }
  const p=adapter(-dx*shift,V(-away*.6,away*.15,away*.68),false,1);
  const enter=1-ease(t,0,.37);
  const a=release?p:adapter(dx*(1-shift),V(.73*enter,.27*enter,.33*enter),t<.53,1);
  const exit=ease(t,.03,.69);
  if(!release&&exit<.98)adapter(-dx,V(-.64*exit,.14*exit,.55*exit),false,1-.6*exit);
  const start=p.lerp(a,transfer);
  const count=8+k+(transfer>.5?1:0);
  if(secretory){
    // The large subunit docks on the cytoplasmic side of Sec61.
    // In this example the product is a soluble secretory protein.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      dot(V(-.105+.14*Math.cos(a),.92,.125+.14*Math.sin(a)),.067,0x68b2c7)
    }
  }
  for(let i=0;i<count;i++){
    const s=i/(count-1),advance=i+transfer-(transfer>.5?1:0);
    const u=Math.max(0,advance-5);
    const tip=secretory?V(-.105+.037*Math.sin(.84*u),.76+.064*u,.125+.028*Math.cos(u)):
      V(-.22-.071*u,.731+.11*Math.sin(u*.75)+.022*u,.27+.13*Math.cos(.64*u));
    const pos=start.clone().lerp(tip,Math.min(1,advance/5));
    if(release){
      // The released peptide curls away from the tunnel into the cytosol.
      const coil=secretory?V(-.105+.22*Math.cos(8*s),1.2+.22*away+.17*s,.125+.15*Math.sin(8*s)):
        ring(9*s,.175,.42+.27*s).add(V(-.83-.22*away,.71,0));
      pos.lerp(coil,away);
    }
    dot(pos,.059*(1-ease(away,.7,1)),amino[(count-1-i)%4]);
  }
  if(secretory&&(release||t>=.64))return release?'Стоп-кодон · белок высвобождается в просвет ЭПС':'Растущая цепь проходит через канал в мембране ЭПС';
  return release?'Стоп-кодон · готовая цепь освобождается':
    t<.4?'тРНК приносит аминокислоту':t<.64?'Пептидная цепь переходит на новую тРНК':'мРНК сдвигается на один кодон';
}

function degradation(time,dot){
  const t=loop(time+1,8);
  for(let i=0;i<22;i++){
    const u=i/21;
    const cut=ease(t,.12+.54*u,.3+.54*u);
    const pos=V(u- .5,.23*Math.sin(10*u),.345+.13*Math.cos(9*u));
    pos.addScaledVector(ring(2.4*i,.235,-.28),cut);
    dot(pos,.074*(1-.39*cut)*fade(t),amino[i%4]);
    if(i>0&&i%4===0)dot(pos.clone().add(V(.02,.104,.018)),.068*fade(t),mint);
  }
  return 'Гидролазы расщепляют цепь на короткие фрагменты';
}

function recycling(time,dot){
  const q=new T.Quaternion().setFromEuler(new T.Euler(1.15,.42,0));
  for(let i=0;i<37;i++){
    const t=loop(time+i*.146,6.6);
    const z=2.49*t-1.24;
    const spread=.03+.26*ease(Math.abs(z),.68,1.3);
    dot(ring((z>0?Math.floor(i/4):i)*.95,spread,z).applyQuaternion(q),.044*fade(t),amino[i%4]);
  }
  return 'Протеасома втягивает белковую цепь и выпускает пептиды';
}

function transport(time,dot,axes){
  const n=axes?axes.length/3:1;
  for(let j=0;j<(axes?19:1);j++){
    const t=loop(time+j*3.23,4.7);
    if(axes){
      const axis=V().fromArray(axes,3*(j*71%n));
      for(let i=0;i<5;i++)dot(axis.clone().multiplyScalar(1.52+t*.95-i*.03),.023*fade(t),cream);
    }else{
      for(let i=0;i<16;i++){
        const z=3*t-1.22-.046*i;
        const p=ring(i*.73+time,.07,z);
        dot(p,.044*fade(t),i%4===0?mint:cream);
      }
    }
  }
  return 'Экспорт мРНК через ядерную пору в цитоплазму';
}

function light(time,dot){
  for(let i=0;i<8;i++){
   const t=loop(time+i*1.14,3.8);
   const p=V(.344*(i%4-1.6),.319*(i%3-1),.155);
   const u=1-ease(t,0,.62),r=ease(t,.62,.97);
   dot(p.clone().add(V(-.2*u,.07*u,.83*u)),.021*fade(t)*(1-r),0xffed95);
   if(t>.62)dot(p.clone().add(V(r*.12,0,r*.08)),.014*(1-r),mint);
  }
  return 'Хлорофилл поглощает свет. Энергия возбуждения передаётся к реакционному центру.';
}

function motors(time,dot){
  for(let i=0;i<5;i++){
    const t=loop(time+i*3,6.5);
    const p=V(t*2.15-1.08,-.52+i*.23+.22*Math.sin(4*t+i*.83),.54*Math.cos(i*2)+.18*Math.cos(5*t+i));
    const c=p.clone().add(V(0,.134,.021));
    dot(c,.082*fade(t),cream);
    for(const side of [-1,1])dot(p.clone().add(V(.034*side*Math.sin(t*82),.046+.018*side*Math.cos(t*82),.02)),.028,mint);
  }
  return 'Моторные белки переносят везикулы по микротрубочкам';
}

const cycles={thylakoid:antenna,actin:myosin,golgi:golgiTraffic,peroxisome:catalase,microtubule:microtubuleMotor,endosome:sorting,er:transport,
  smallribosome:translation,ribosome:translation,proteasome:recycling,lysosome:degradation,
  pore:transport,nucleus:transport,chloroplast:light,cytoskeleton:motors};

// Catalase breaks down two peroxide molecules into water and oxygen.
// Large markers make the stoichiometry legible at organelle scale.
function catalase(time,dot){
  const t=loop(time+1,5),split=ease(t,.47,.77),approach=1-ease(t,0,.4);
  const size=fade(t);
  for(const s of [-1,1]){
    const red=0xff7466,pale=0xffebe1;
    const c=V(s*(.19+.28*approach+.27*split),-.12*split,.52);
    dot(c,.074*size,red);
    dot(c.clone().add(V(.087*s,-.056,0)),.048*size,pale);
    const oxygen=c.clone().add(V(-s*.13,0,0));
    dot(oxygen.clone().lerp(V(s*.054,.38,.55),split),.071*size,red);
    dot(oxygen.add(V(-s*.026,.095,0)).lerp(c.clone().add(V(-s*.087,-.056,0)),split),.048*size,pale);
  }
  return 'Каталаза расщепляет перекись водорода · 2 H₂O₂ → 2 H₂O + O₂';
}

function microtubuleMotor(time,dot){
  const q=new T.Quaternion().setFromEuler(new T.Euler(.76,1.12,-.38));
  const t=loop(time+1,5.5),z=t*1.72-.86;
  for(const s of [-1,1]){
    const angle=t*tau*9;
    const foot=V(0,.35+.051*(1+s*Math.cos(angle)),z+s*.061*Math.sin(angle));
    chain(dot,foot.applyQuaternion(q),V(0,.57,z).applyQuaternion(q),.028,mint);
  }
  dot(V(0,.71,z).applyQuaternion(q),.157*fade(t),cream);
  return 'Кинезин шагает по микротрубочке с грузом';
}

function sorting(time,dot){
  for(let i=0;i<7;i++){
    const t=loop(time+2.7*i,4.2);
    const d=ring(i*5.73/6,1,.46*Math.sin(i*2)).normalize();
    const p=d.multiplyScalar(.24+t*(.79+.1*Math.cos(i*2.7)));
    dot(p,.052*fade(t),cream);
  }
  return 'Груз перемещается к трубочкам ранней эндосомы для возврата';
}

function golgiTraffic(time,dot){
  for(let j=0;j<7;j++){
    const t=loop(time+j*1.12,3.8);
    const pos=j%2?V(-.30+.1*Math.sin(t*5),.86-t*.37,-.33):
      V(-.69+.14*Math.sin(t*4),-.49-.39*t,-.015);
    dot(pos,.058*fade(t),0xf0a167);
  }
  return 'Везикулы прибывают к цис-стороне и покидают транс-сторону';
}


function myosin(time,dot){
  const t=loop(time+1,5);
  const x=1.64*t-.82,angle=t*6*tau;
  const joint=V(x,.32,.025);
  for(const side of [-1,1]){
    const tip=V(x+.1*side*Math.sin(angle),.13+.055*(1+side*Math.cos(angle)),.017);
    dot(tip,.062,mint);
    chain(dot,tip,joint,.026,0x78bfc5);
  }
  chain(dot,joint,V(x,.47,.02),.033,mint);
  dot(V(x,.56,.02),.119*fade(t),cream);
  return 'Миозин V переносит везикулу вдоль актиновой нити';
}

// Follow the same phycobilisome arms built in organelles.thylakoid.
// The pulse moves between pigments. The pigments themselves stay put.
function antenna(time,dot){
 for(let j=0;j<3;j++)for(let m=0;m<8;m++){
  const i=(7*m+11*j)%26,phi=i*2.39996323,r=Math.sqrt(i/26)*.82;
  const p=V(r*Math.cos(phi),(j-1)*.39+.083*Math.sqrt(1-r*r),r*Math.sin(phi)*.58);
  const t=loop(time+.57*i+.78*j,3.8),u=tau*((i+j)%5)/8;
  const k=3*(1-ease(t,.3,.76));
  p.add(V(.037*k*Math.cos(u),.042*k*Math.sin(u)+.036*(1-ease(t,.68,.9)),0));
  const d=1-ease(t,0,.33);
  p.add(V(.027*d,(j===2?.33:.096)*d,.07*d));
  dot(p,.032*fade(t),t<.76?0xffeb91:mint)
 }
 return 'Антенна собирает свет и передаёт энергию возбуждения к фотосистеме в мембране тилакоида.'
}
