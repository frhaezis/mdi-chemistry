import {ribosomePart} from '../../shared/cells/ribosomes.js';
import {topics,isTopic,research} from './wheat/topics.js';
import {traceOf} from './atom-trace.js';
import {codonTable,geneticRoles,substitution,parentsFor} from './genetic-code.js';
import {molecules} from '../../molecular-registry.js';
import {pathways,routeToPath,participants,relatedTo,specimenFor} from './pathways.js';
import {cells,animal,geneticParts,hasPart,correspondingPart} from '../../shared/cells/models.js';
export const geneTopics={
 dna:['Двойная спираль','Комплементарность, пары оснований и направление цепей','ДНК нуклеотид азотистые основания'],
 replication:['Репликация','Копирование ДНК по матрице','полимераза удвоение'],
 transcription:['Транскрипция','Как на матрице ДНК образуется РНК','мРНК иРНК РНК полимераза'],
 translation:['Генетический код','От кодона до полипептида','трансляция рибосома тРНК кодон аминокислоты'],
 mutation:['Замены в ДНК','Сравнение двух вариантов учебного фрагмента','мутации вариант кодон синонимичная'],
 inheritance:['Наследование','Гаметы, генотипы и вероятности','решётка Пеннета Мендель моногибридное дигибридное доминирование рецессивность']
};
export function geneRoute(cell,gene,part){
 if(!Object.hasOwn(geneTopics,gene))gene='dna';
 if(!cells.has(cell)||cell==='erythrocyte'||gene==='inheritance'&&cells.get(cell).pro)cell=animal;
 const h=cells.get(cell);
 const relevant=gene==='translation'?['ribosome','smallribosome','er']:geneticParts;
 if(!relevant.includes(part)||!hasPart(h,part))part=gene==='inheritance'?undefined:gene==='translation'?ribosomePart(h):h.pro?'nucleoid':'nucleus';
 return {cell,part,gene}
}
export function normalizeStudy(dest,complex){
 if(dest.cell==='syria'&&isTopic(dest.research))return research(dest.research);
 let {cell,part,path,gene,step,molecule,bond}=dest;
 if(complex&&pathways.has(path)){
  const index=pathways.get(path).steps.findIndex(s=>s.key===complex);
  if(index>=0)step=index
 }
 const state=path&&pathways.has(path)?routeToPath(cell,path,step,part):gene?geneRoute(cell,gene,part):{cell,part};
 if(traceOf({...state,trace:dest.trace}))state.trace=dest.trace;
 if(state.gene==='translation'&&Object.hasOwn(codonTable,dest.codon))state.codon=dest.codon;
 else if(['translation','mutation'].includes(state.gene)&&substitution(dest.change))state.change=dest.change.toUpperCase();
 else if(state.gene==='inheritance'&&parentsFor(dest.parents))state.parents=dest.parents;
 if(molecules.has(molecule)){
  state.molecule=molecule;
  if(Number.isInteger(bond)&&molecules.get(molecule).graph[1][bond])state.bond=bond
 }
 if(dest.sites&&state.path&&!state.molecule&&pathways.get(state.path).steps[state.step].place!=='solution')state.sites=true;
 if(!state.path&&!state.gene&&!state.molecule)return routeToPath(cell,'glycolysis');
 return state
}
// Both the toolbar and the directory keep a compatible investigation,
// including the exact bond, on a lateral move. The explicitly chosen
// cell wins if it cannot perform the process.
export function switchCell(context,cell){
 const h=cells.get(cell);
 const part=correspondingPart(h,context.part);
 const next=part?{cell,part}:{cell};
 if(!context.path&&!context.gene&&!context.molecule)return next;
 if(context.path&&!pathways.get(context.path)?.rule(h))return next;
 const dest=normalizeStudy({...context,cell,part});
 return dest.cell===cell?dest:next
}
export function investigationTitle(d){
 if(isTopic(d.research))return topics[d.research][1];
 return molecules.get(d.molecule)?.label||pathways.get(d.path)?.title||geneTopics[d.gene]?.[0]
}
function relevant(context,id){
 const {cell=animal,path,gene,part}=context;
 if(path&&pathways.has(path)){
  const p=pathways.get(path);
  const uses=s=>participants(s).includes(id);
  const best=uses(p.steps[context.step??0])?context.step??0:p.steps.findIndex(uses);
  if(best>=0)return {cell,part,path,step:best,molecule:id}
 }
 if(gene&&geneticRoles(id).includes(gene))return {cell,part,gene,codon:context.codon,change:context.change,molecule:id};
 const specimen=specimenFor(id,cell);
 if(specimen)return {...specimen.dest,molecule:id};
 const targets=relatedTo(id);
 const pathHere=targets.find(a=>pathways.get(a.path).rule(cells.get(cell))&&routeToPath(cell,a.path,a.index).part===part);
 return pathHere?{...routeToPath(cell,pathHere.path,pathHere.index),molecule:id}:{cell,part,molecule:id}
}
export function studyIndex(add,context){
 const cell=cells.has(context.cell)?context.cell:animal;
 const resolve=d=>d.cell===cell?'':cells.get(d.cell).name+' · ';
 const paths=[...pathways.values()];
 paths.sort((a,b)=>Number(b.rule(cells.get(cell)))-Number(a.rule(cells.get(cell))));
 for(const item of paths){
  const dest=routeToPath(cell,item.key);
  const count=item.steps.length;
  const text=resolve(dest)+(count===1?item.steps[0].enzyme:'Этапов — '+count);
  add('paths',item.key,item.title,text,dest,item.group,'',item.key==='respiration'?'дыхание окислительное фосфорилирование':
   item.key==='calvin'||item.key==='light'?'фотосинтез фиксация углерода':
   item.key==='regeneration'?'цикл Кальвина регенерация РуБФ':
   item.key==='nonoxidative'?'пентозофосфатный путь пентозы':
   item.key==='krebs'?'цикл трикарбоновых кислот ЦТК':'')
 }
 for(const [key,[name,text,alias]] of Object.entries(geneTopics)){
  const dest=geneRoute(cell,key,context.part);
  add('gene',key,name,resolve(dest)+text,dest,'Генетика','',alias)
 }
 for(const m of molecules.values()){
  add('molecules',m.id,m.name,(m.label!==m.name&&m.label!==m.text?m.label+' · ':'')+m.text,relevant(context,m.id),m.group,'',m.aliases+' '+m.formula)
 }
 const seen=new Set();
 for(const path of paths){
  path.steps.forEach((s,i)=>{
   if(seen.has(s.key))return;
   seen.add(s.key);
   const dest=routeToPath(cell,path.key,i);
   const tags=participants(s).map(k=>molecules.get(k)?.label).join(' ');
   add('paths','step-'+s.key,s.enzyme,resolve(dest)+path.title+' · '+s.title,dest,'Реакции и ферменты','',tags)
  })
 }
}
