// A material balance over a finite batch. It is intentionally independent
// of the rate curves, whose input percentages have no concentration units.
import {cells,hasPart} from '../../shared/cells/models.js';
import {budget,pathways} from './pathways.js';
import {reactions} from './reactions.js';

const glycolysis=budget(pathways.get('glycolysis'));
const cycle=budget(pathways.get('krebs')),calvin=budget(pathways.get('calvin'));
const amount=(side,id)=>side.find(m=>m.key===id).n;
const produced=(id,m)=>amount(reactions.get(id).right,m);
const consumed=(id,m)=>amount(reactions.get(id).left,m);

export function balanceKind({cell,part,path,gene,molecule}){
 if(gene||molecule)return;
 const host=cells.get(cell);
 if(!host)return;
 if(pathways.get('lactate').rule(host)){
  if(path?['glycolysis','lactate','pyruvate','krebs','respiration'].includes(path):
   !part||['cytosol','mito','hemoglobin'].includes(part))return 'glucose'
 }
 if(pathways.get('light').rule(host)){
  if(path?['light','calvin','regeneration'].includes(path):
   !part||['chloroplast','thylakoid','carboxysome'].includes(part))return 'carbon'
 }
}

// Each pyruvate accounts for half of the cytosolic reducing equivalents.
// Count electron pairs without imposing a P/O ratio or claiming that
// free cytosolic NADH traverses the inner mitochondrial membrane.
const perSugar=amount(glycolysis.right,'pyruvate');
const cytosolic=amount(glycolysis.right,'nadh')/perSugar;
const pairs=cytosolic+produced('pdh','nadh')+amount(cycle.right,'nadh')+amount(cycle.right,'fadh2');
const oxygenPerBranch=pairs*produced('complex3','electron')/consumed('complex4','electron');
export function glucoseBatch(cell,{glucose,oxygen}){
 const mitochondria=hasPart(cells.get(cell),'mito');
 const pyruvate=glucose*perSugar;
 const oxidized=mitochondria?Math.min(pyruvate,Math.floor(oxygen/oxygenPerBranch)):0;
 const reduced=pyruvate-oxidized;
 const used=oxidized*oxygenPerBranch;
 const decarboxylation=oxidized*produced('pdh','co2');
 const krebs=oxidized*amount(cycle.right,'co2');
 return {mitochondria,pyruvate,oxidized,used,spare:oxygen-used,
  atp:glucose*amount(glycolysis.right,'atp'),gtp:oxidized*amount(cycle.right,'gtp'),
  pairs:oxidized*pairs,restored:reduced*produced('ldh','nad'),
  co2:decarboxylation+krebs,decarboxylation,krebs,lactate:reduced*produced('ldh','lactate')}
}

// Linear electron flow. A separate ATP supply avoids assuming a fixed
// relation between ATP formation and water splitting. Count only complete
// turns that return all of the RuBP and export an entire triose.
export function carbonBatch({water,co2,atp}){
 const units=water/consumed('ps2','water');
 const electrons=units*produced('ps2','electron');
 const nadph=electrons/consumed('ps1','electron')*produced('ps1','nadph');
 const cost=id=>amount(calvin.left,id);
 const n=Math.floor(Math.min(co2/cost('co2'),nadph/cost('nadph'),atp/cost('atp')));
 const gap=n*amount(calvin.right,'gap');
 const restored=n*consumed('regen','gap');
 const missing=[];
 if(co2<(n+1)*cost('co2'))missing.push('CO₂');
 if(nadph<(n+1)*cost('nadph'))missing.push('НАДФН');
 if(atp<(n+1)*cost('atp'))missing.push('АТФ');
 return {gap,restored,electrons,nadph,oxygen:units*produced('ps2','oxygen'),
  fixed:n*cost('co2'),spareCO2:co2-n*cost('co2'),spareATP:atp-n*cost('atp'),
  spareNADPH:nadph-n*cost('nadph'),missing}
}
