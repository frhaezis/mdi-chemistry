import {conditions} from './education.js';
import {V,tau,ring} from './specimen-art.js';

const fade=t=>Math.max(0,Math.min(1,t*9,(1-t)*9));
const phase=x=>x-Math.floor(x);

// Keep two countercurrents. At equilibrium just as much water crosses
// each way, even though net flow, the quantity plotted in the lab, is 0.
export function tonoplast(channels){
 let forward=0,back=0,previous=0;
 return (t,dot)=>{
  const d=conditions.gradient/100;
  const dt=t<previous?t:t-previous;
  forward+=dt*(1+d)/3;
  back+=dt*(1-d)/3;
  previous=t;
  for(let i=0;i<channels.length;i++){
   const {p,normal}=channels[i];
   const offset=.69231*i;
   for(let j=0;j<2;j++){
    const f=phase(offset+forward+j*.5);
    const b=phase(offset+back+.25+j*.5);
    dot(p.clone().addScaledVector(normal,.16-.32*f),.018*fade(f)*Math.min(1,4*(1+d)),0x6cf8ff);
    dot(p.clone().addScaledVector(normal,-.16+.32*b),.016*fade(b)*Math.min(1,4*(1-d)),0xffc298)
   }
  }
  return !d?'Потоки воды в обе стороны равны':d>0?'В вакуоль поступает больше воды, чем выходит':'Из вакуоли выходит больше воды, чем поступает'
 }
}

// A schematic tripalmitin at the surface of the lipid droplet. Three
// consecutive hydrolyses release the fatty acids, then free glycerol.
export function lipolysis(time,dot){
 for(let k=0;k<6;k++){
  const t=phase(time/7+k*.364);
  const a=k*tau/6+.19,z=.28*Math.cos(3*a);
  const axis=ring(a,Math.sqrt(1-z*z),z),u=V(-Math.sin(a),Math.cos(a),0);
  const v=axis.clone().cross(u);
  const point=(r,x,y)=>axis.clone().multiplyScalar(r).addScaledVector(u,x).addScaledVector(v,y);
  const r=.93+.085*Math.min(t*6,1);
  // A simplified lipase next to each exposed ester group.
  for(let j=0;j<6;j++){
   const h=tau*j/6;
   dot(point(1.029+.044*Math.cos(h),.076*Math.sin(h),-.086-.013*Math.cos(2*h)),.047,0xce8ac2)
  }
  for(let i=0;i<3;i++){
   const dx=.042*(i-1),cut=(t-.21-i*.22)/.22;
   const free=Math.max(0,Math.min(1,cut));
   const glycerol=Math.max(0,(t-.73)/.27);
   dot(point(r+.214*glycerol,dx-.08*glycerol,0),.024*fade(t),0x97f4e3);
   if(cut<0&&cut>-1)dot(point(1.047-.17*cut,dx,.027-.06*cut),.019*fade(-cut),0x71c8ff);
   for(let j=0;j<6;j++){
    const s=j/5;
    const tail=r-.041-.19*s+free*(.29+.022*i);
    dot(point(tail,dx+.016*Math.sin(5*s+i)+.09*(i-1)*free,.025+.124*free),
     .018*fade(t)*Math.min(1,5*(1-free)),0xffca72)
   }
  }
 }
 return 'Липазы по очереди освобождают три жирные кислоты. Остаётся глицерин.'
}
