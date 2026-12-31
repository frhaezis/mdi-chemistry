import * as T from '../../engine/three.module.min.js';
import {btn,el,clamp} from './study-space.js';
import {box,row,sub,text,hint,select,range,mark,switcher,head} from './study-tools.js';
import {colorCSS} from './molecular-space.js';
import {ribosomePart} from '../../shared/cells/ribosomes.js';
import {cells} from '../../shared/cells/models.js';
import {level} from '../../shared/cells/education.js';
import {geneTopics,geneRoute} from './study-index.js';
import {routeToPath} from './pathways.js';
import {molecules} from '../../molecular-registry.js';
import {original,sample,colors,bases,codonTable,variant,complement,withCodon,substitution,crossKey,parentsFor} from './genetic-code.js';
import {lessons,phases,punnett} from './genetics-study.js';
import {helixSpace,ribosomeSpace,variantSpace} from './genetic-space.js';

const shortNames={dna:'ДНК',replication:'Репликация',transcription:'РНК',translation:'Трансляция',mutation:'Замены',inheritance:'Потомство'};
const keys=Object.keys(geneTopics);
const acid=k=>molecules.get(k)?.label??'Стоп';
export function createView(ui){
 const {gene,cell}=ui.state,s=ui.glass;
 const inheritance=gene==='inheritance',mutation=gene==='mutation',tr=gene==='translation',dna=gene==='dna';
 const dynamic=!inheritance&&!dna&&!mutation;
 const initialCross={loci:1,a:'AaBb',b:'AaBb',what:'code',match:'Aa'};
 const memory=ui.memory.genetics??={pos:8,base:'A',mutated:false,read:4,times:{},cross:{}};
 // The link is authoritative, even if a different experiment was open
 // earlier in the same tab. Only playback and camera position are local.
 if(mutation||tr&&ui.state.change)Object.assign(memory,substitution(ui.state.change)??{pos:8,base:'A'});
 if(tr)memory.mutated=!!ui.state.change;
 if(inheritance)Object.assign(memory.cross,parentsFor(ui.state.parents)??initialCross);
 const group=new T.Group();
 s.group.add(group);
 const selected=tr&&ui.state.codon?withCodon(ui.state.codon):null;
 const model={
  get pos(){return mutation?memory.pos:memory.read},
  product:()=>selected??(mutation||tr&&memory.mutated?variant(memory.pos,memory.base).result:original)
 };
 const view=inheritance?null:(tr?ribosomeSpace:mutation?variantSpace:helixSpace)(ui,group,model,selectPosition);
 let t=memory.times[gene]??(tr?.38:gene==='transcription'?.61:.56),latest=-1,letter,choices,output,slider,readout,feedback;
 function restart(){
  if(inheritance)s.bounds(1,0);else{view.paint(t);s.redraw()}
 }
 const count=()=>tr&&model.product().stop>=0?model.product().stop+1:7;
 if(selected)t=1.53/count();
 restart();
 const posAt=()=>dna?memory.read:mutation?memory.pos:tr?Math.min(count()-1,Math.floor(t*count()))*3:clamp(Math.floor(t*(gene==='transcription'?27:24.2)+(gene==='transcription'?-2:.8)),0,sample.length-1);
 const selectedCodon=()=>Math.floor(posAt()/3);
 const choice=()=>String(memory.pos+1)+memory.base;
 function rememberExperiment(){
  if(mutation||tr&&!selected){
   const change=mutation||memory.mutated?choice():undefined;
   if(ui.state.change!==change)ui.change({...ui.state,change},true)
  }else if(inheritance){
   const parents=crossKey(memory.cross);
   if(ui.state.parents!==parents)ui.change({...ui.state,parents},true)
  }
 }
 function selectPosition(i){
  if(mutation){
   if(i!==memory.pos){memory.pos=i;memory.base=sample[i]}
  }else if(dna)memory.read=i;
  else{
   ui.setRunning(false);
   t=tr?clamp((Math.floor(i/3)+.53)/count(),0,1):(i+(gene==='transcription'?2.4:-.4))/(gene==='transcription'?27:24.2);
   t=clamp(t,0,1)
  }
  restart();ui.refresh();rememberExperiment()
 }
 function example(i,base){memory.pos=i;memory.base=base;restart();ui.refresh();rememberExperiment()}
 function topic(dest){
  const d=geneRoute(cell,dest,ui.state.part);
  if(dest==='translation'&&mutation||dest==='mutation'&&tr&&memory.mutated)d.change=choice();
  ui.visit(d)
 }
 function jumpGene(name){ui.panel.append(btn(geneTopics[name][0]+' →',()=>topic(name),'lesson-cta'))}
 function residue(k){return k==='stop'?el('span','gene-stop','Стоп'):btn(acid(k),()=>ui.openMolecule(k),'amino',molecules.get(k).name)}
 function strand(title,value,reverse=false){
  const node=el('div','strand');
  const label=el('span','strand-title',title+'  ·  '+(reverse?'3′ → 5′':'5′ → 3′'));
  node.append(label);
  const items=el('div','letters');
  for(const [i,b] of [...value].entries()){
   const letter=btn(b,()=>selectPosition(i),'base',b+' · '+(i+1));
   letter.dataset.pos=i;
   letter.style.setProperty('--base',colorCSS(colors[b]));
   if(mutation&&i===memory.pos)letter.classList.add('replacement');
   items.append(letter)
  }
  node.append(items);return node
 }
 function highlight(){
  let current=posAt();
  if(slider)slider.value=t*1000;
  if(current===latest||inheritance)return;
  latest=current;
  for(const field of ui.panel.querySelectorAll('.letters button')){
   const i=+field.dataset.pos;
   field.classList.toggle('reading-base',tr?Math.floor(i/3)===selectedCodon():i===current)
  }
  if(tr){
   const info=model.product(),index=selectedCodon(),codon=info.codons[index];
   const k=codonTable[codon];
   if(feedback){
    const anticodon=info.start&&k!=='stop'?' · тРНК 3′ '+complement(codon,true)+' 5′':'';
    feedback.textContent='5′ '+codon+' 3′'+(level()?anticodon:'')+' · '+(info.start?acid(k):'нет старта')
   }
   for(const node of ui.panel.querySelectorAll('[data-residue]'))node.setAttribute('aria-pressed',String(+node.dataset.residue===index));
   readout.textContent=info.start?(k==='stop'?'Стоп':codon+' · '+acid(k)):'Нет старта'
  }else if(readout){
   const complete=gene==='transcription'?Math.floor(27*t-2)+1:Math.floor(24.2*t+.8-3.1)+1;
   readout.textContent=clamp(complete,0,sample.length)+' из '+sample.length
  }
 }
 function moleculeLinks(letter){
  const partner=complement(letter);
  const part=k=>btn(molecules.get(k).name,()=>ui.openMolecule(k));
  return row(part(bases[letter]),part(bases[partner]),part('deoxyribose'),part('phosphate'))
 }
 function mapCodons(){
  const item=el('details','codon-guide');
  item.append(el('summary','','Все 64 кодона мРНК'));
  const table=el('div','code-table');
  for(const [codon,id] of Object.entries(codonTable)){
   table.append(id==='stop'?el('span','gene-stop',codon+' · стоп'):btn(codon+' · '+acid(id),()=>ui.openMolecule(id)))
  }
  item.append(table);ui.panel.append(item)
 }
 function mutations(){
  const {result,index,from,to,change,aa,replacement}=variant(memory.pos,memory.base);
  const [name,explain]=phases[change];
  ui.panel.append(strand('Исходная ДНК',sample));
  const controls=row();
  controls.append(el('span','',String(memory.pos+1)+' · '+sample[memory.pos]+' →'));
  for(const b of 'ACGT')controls.append(mark(btn(b,()=>example(memory.pos,b)),b===memory.base));
  controls.classList.add('mutation-choices');
  ui.panel.append(controls,strand('мРНК после замены',result.message));
  const item=box(sub(name),row(el('span','codon',from),residue(aa),el('span','','→ '+to),residue(replacement)),text(explain));
  const shown=btn('Считать вариант на рибосоме',()=>{memory.times.translation=0;topic('translation')},'lesson-link');
  item.append(shown);ui.panel.append(item);
  ui.panel.append(sub('Сравнить примеры'),row(btn('Та же аминокислота',()=>example(5,'C')),btn('Другая',()=>example(8,'T')),btn('Стоп',()=>example(8,'A'))));
  ui.panel.append(text(lessons.mutation[level()]));
  mapCodons()
 }
 function sequence(){
  const {panel}=ui,info=model.product(),grade=level();
  if(tr){
   if(selected)panel.append(box(sub('Второй кодон · '+ui.state.codon),row(residue(codonTable[ui.state.codon]),
    btn('Вернуть исходную мРНК',()=>{memory.mutated=false;topic('translation')},'lesson-link'))));
   else panel.append(switcher(['Исходная мРНК','Вариант'],+memory.mutated,i=>{
    memory.mutated=!!i;t=0;restart();ui.refresh();rememberExperiment()
   }));
   feedback=el('strong','codon-feedback');
   panel.append(strand('мРНК',info.message),feedback);
   const sequence=row();
   info.product.forEach((key,i)=>{
    const chip=residue(key);chip.dataset.residue=i;sequence.append(chip)
   });
   if(info.stop>=0)sequence.append(residue('stop'));
   if(!info.start)sequence.append(hint('Без стартового AUG цепь не образуется.'));
   panel.append(sequence);
   if(!selected&&memory.mutated)panel.append(hint(phases[variant(memory.pos,memory.base).change][1]));
   if(cells.get(cell).pro)panel.append(hint('Здесь показан стандартный код. У бактерий в начале цепи образуется формилметионин, возможны и другие стартовые кодоны.'));
   panel.append(text(lessons[gene][grade]));
   mapCodons()
  }else{
   panel.append(strand('Кодирующая ДНК',sample),strand('Матричная ДНК',original.template,true));
   if(gene==='transcription')panel.append(strand('Продукт · мРНК',original.message));
   if(dna){
    const i=memory.read,c=sample[i];
    panel.append(box(sub('Пара '+(i+1)+' из 21'),head(c+' · '+complement(c)),
     text('GC'.includes(c)?'Три водородные связи':'Две водородные связи'),moleculeLinks(c)))
   }
   panel.append(text(lessons[gene][grade]));
   if(gene==='transcription')panel.append(row(btn('Урацил',()=>ui.openMolecule('uracil')),btn('Рибоза',()=>ui.openMolecule('ribose'))))
  }
  if(['replication','translation'].includes(gene)){
   panel.append(btn(gene==='translation'?'Образование пептидной связи':'Присоединение нуклеотида',()=>ui.visit(routeToPath(cell,gene)),'lesson-link'))
  }
  if(!tr)jumpGene(gene==='transcription'?'translation':'transcription');
  else jumpGene('mutation');
  panel.append(hint('Короткий вымышленный фрагмент. Буквы на схеме латинские. Нажмите на основание, чтобы выбрать позицию.'))
 }
 function build(){
  const {panel,tools,foot}=ui;
  const section=keys.indexOf(gene);
  panel.append(sub('Генетика'),head(geneTopics[gene][0]));
  const nav=select(keys.map((k,i)=>[k,(i+1)+' · '+geneTopics[k][0]]),gene,k=>topic(k),'Раздел генетики');
  panel.append(nav);
  ui.root.classList.toggle('punnett-on',inheritance);
  if(inheritance){punnett(ui,memory.cross,rememberExperiment);return}
  slider=readout=feedback=undefined;latest=-1;
  if(mutation)mutations();else sequence();
  view.annotate();
  if(dynamic){
   const scrub=range(tr?'Кодон':gene==='replication'?'Копирование':'Синтез РНК',0,1000,t*1000,1,value=>{
    ui.setRunning(false);t=value/1000;latest=-1;restart();highlight()
   });
   slider=scrub.querySelector('input');readout=scrub.querySelector('output');
   slider.addEventListener('pointerdown',()=>ui.setRunning(false));
   foot.append(scrub)
  }else foot.append(el('span','',mutation?'Сверху исходная последовательность, снизу результат замены':'Выберите основание и приблизьте его'));
  if(!mutation){
   const block=el('div','base-key');
   for(const sign of tr?'ACGU':gene==='transcription'?'ACGTU':'ACGT'){
    const chip=btn(sign,()=>ui.openMolecule(bases[sign]),'',molecules.get(bases[sign]).name);
    chip.style.setProperty('--base',colorCSS(colors[sign]));block.append(chip)
   }
   tools.append(block)
  }else{
   const base=sample[memory.pos],same=memory.base===base;
   const restore=btn((same?'Исходная ':'Вернуть ')+base,()=>example(memory.pos,base));
   restore.disabled=same;tools.append(restore)
  }
  if(tr)panel.append(btn('Открыть рибосому',()=>ui.visit({cell,part:ribosomePart(cells.get(cell))}),'lesson-link'));
  highlight()
 }
 function advance(x,y){
  if(inheritance)return;
  if(x!=null&&view.pick(x,y,true))return;
  if(x!=null&&dna){
   const match=view.nearest(x,y);
   if(match){memory.read=match.pos;ui.openMolecule(match.key);return}
  }
  const info=model.product(),i=posAt();
  ui.openMolecule(tr?info.product[selectedCodon()]??'uracil':bases[info.sequence[i]])
 }
 return {
  instrument:{selectPosition,example,get index(){return posAt()},get data(){return model.product()},get cross(){return {...memory.cross}},
   parents(a,b){
    Object.assign(memory.cross,{a:a+'Bb',b:b+'Bb',loci:1,what:'traits',match:'A'});
    ui.refresh();rememberExperiment()
   }},
  title:shortNames[gene],scale:dna,limit:inheritance?1:4.2,build,pick:(x,y)=>view?.pick(x,y,false),advance,
  orient(q){s.group.quaternion.copy(q).multiply(group.quaternion.clone().invert())},
  anchor(x,y,delta){
   if(!dna||delta<=0)return;
   const nearest=view.nearest(x,y);
   if(!nearest)return;
   // Keep the base under the pointer in the same position while
   // magnifying, even if the pointer was between two turns of DNA.
   if(nearest.pos!==memory.read){
    memory.read=nearest.pos;restart();ui.refresh()
   }
   return nearest
  },
  animate(dt,running){
   if(!dynamic||!running)return false;
   t=(t+dt/(tr?count()*2.15:13))%1;
   view.paint(t);highlight();return true
  },
  label:()=>view?.label(),
  reset(){
   if(inheritance)Object.assign(memory.cross,initialCross);
   else if(mutation){memory.pos=8;memory.base=sample[8]}
   else {memory.read=4;t=0}
   restart();ui.refresh();rememberExperiment()
  },
  destroy(){ui.root.classList.remove('punnett-on');memory.times[gene]=t;view?.destroy?.()}
 }
}
