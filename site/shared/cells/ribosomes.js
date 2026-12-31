import {isMesophyll} from './cell-paths.js';
// Svedberg values identify the assembled complex and its subunits
// separately. An organelle is a distinct protein-synthesis compartment.
const bacterial={size:'70S',small:'30S',large:'50S'};
const cytosolic={size:'80S',small:'40S',large:'60S'};
const mammalian={size:'55S',small:'28S',large:'39S'};
const plastid={...bacterial,where:'В строме хлоропласта'};
const mitochondrion={where:'В матриксе митохондрии'};
const matrix={...mitochondrion,...mammalian};
export function ribosomeAt(host,place='cytosol'){
 if(!host||host.id==='erythrocyte')return null;
 switch(place){
  case 'cytosol':return host.pro?bacterial:cytosolic;
  case 'er':return host.pro?null:cytosolic;
  case 'chloroplast':return isMesophyll(host.id)?plastid:null;
  case 'mito':return host.pro?null:host.human||host.id==='animal'?matrix:mitochondrion;
  default:return null
 }
}
export function ribosomePart(host){
 const type=ribosomeAt(host);
 return type===bacterial?'smallribosome':type?'ribosome':undefined
}
export function subunitText(type){
 return type.size?type.size+' · субъединицы '+type.small+' и '+type.large:
  'Собственные рибосомы митохондрии. Размер субъединиц зависит от вида.'
}
export const svedberg='S — единица Сведберга. Она характеризует скорость оседания частицы при центрифугировании. На неё влияют масса, форма и взаимодействие со средой. Поэтому значения для двух субъединиц не складывают.';
