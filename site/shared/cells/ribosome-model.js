import {V,path} from './specimen-art.js';

export function ribosome(a,small=false){
  // Irregular protein/RNA lobes on either side of the mRNA channel.
  function lobe(c,scale,layer){
    const upper=layer===1;
    a.blob(c,scale,upper?0x9a759d:0x4d95a2,layer,.16);
    for(let i=0;i<76;i++){
      const p=a.direction().multiply(scale).multiplyScalar(.91).add(c);
      const r=a.range(.068,.135);
      a.bead(p,V(r,r*.85,r*1.12),a.pick(upper?[0xa782b2,0xce94ab,0xb181a7]:[0x76bec6,0x83a9bf,0x55a7b3]),layer);
    }
    for(let i=0;i<11;i++){
      const u=a.direction(),v=u.clone().cross(a.direction()).normalize();
      a.tube(path(32,t=>u.clone().multiplyScalar(Math.cos(t*2)).addScaledVector(v,Math.sin(t*2))
        .multiplyScalar(1.05+.048*Math.sin(t*32+i)).multiply(scale).add(c)),.019,upper?0xf0b6aa:0x9adad6,layer);
    }
  }
  lobe(V(-.06,.31,-.06),V(.7,.44,.55),1);
  lobe(V(-.34,.59,.22),V(.23,.18,.2),1);
  if(!small)lobe(V(.53,.28,.19),V(.16,.27,.15),1);
  lobe(V(-.12,-.36,.06),V(.55,.22,.35),2);
  lobe(V(.46,-.32,.08),V(.235,.26,.26),2);

}
