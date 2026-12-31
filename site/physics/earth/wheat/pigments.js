import {components} from './components.js';
import {V,ink} from './widgets.js';
const dyes={C:0x718496,O:0xe75d49,Mg:0x7ce494,N:0x528ffb,Mn:0xbb87ec,Ca:0xe9c881};
export const names={CLA:'Хлорофилл a',CHL:'Хлорофилл b',LUT:'Лютеин',NEX:'Неоксантин',XAT:'Виолаксантин','5X6':'Зеаксантин',QDL:'Антераксантин',PHO:'Феофитин a'};
export const formulas={CLA:'C₅₅H₇₂MgN₄O₅',CHL:'C₅₅H₇₀MgN₄O₆',LUT:'C₄₀H₅₆O₂',NEX:'C₄₀H₅₆O₄',XAT:'C₄₀H₅₆O₄','5X6':'C₄₀H₅₆O₂',QDL:'C₄₀H₅₆O₃',PHO:'C₅₅H₇₄N₄O₅'};
export const pigmentColors={CLA:0x74d991,CHL:0xa8cb51,LUT:0xf8be5e,NEX:0xf0af6b,XAT:0xff9358,'5X6':0xff7349,QDL:0xffc15e,PHO:0x6bbfc2};
export function deposit(group,key){
 const o=components[key],br=ink(group,160,2);
 const points=o.atoms.map(([,x,y,z])=>V(x,y,z));
 const painting=key==='OEX';
 const radii={O:.42,C:.37,N:.39,Mg:.57,Ca:.82,Mn:.72};
 br.begin();
 points.forEach((v,i)=>{
  const atom=o.atoms[i][0];
  br.ball(v,radii[atom],dyes[atom],i)
 });
 o.bonds.forEach(([a,b,n])=>{
  const p=points[a],q=points[b],across=V().subVectors(p,q).cross(V(0,0,1)).normalize().multiplyScalar(.125);
  for(let j=0;j<n;j++){
   const shift=n===1?0:2*j-1;
   br.rod(p.clone().addScaledVector(across,shift),q.clone().addScaledVector(across,shift),painting?.098:n===1?.108:.076,0xa7c8c8,a)
  }
 });
 br.end();
 const positions=Object.fromEntries(o.names.map((name,i)=>[name,points[i]]));
 return {br,positions,pdb:o.pdb,atoms:o.names,coords:points,radius:Math.max(...points.map(p=>p.length()))+.7}
}
