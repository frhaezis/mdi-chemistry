import {ends} from './polymer-ends.js';
import {normalizeStudy,switchCell} from './study-index.js';
import {dispose,stage,btn} from './study-space.js';
import {levelSwitch,onLevel} from '../../shared/cells/education.js';

export function createStudy(renderer,access){
 const root=access.root.querySelector('#study');
 root.innerHTML=`
 <div class="workstage"><div class="markers"></div></div>
 <div class="study-instruments"></div>
 <div class="study-caption"></div>
 <div class="study-panel scrollable" tabindex="0" role="region" aria-label="Объяснение и управление">
  <div class="study-top"></div><div class="lesson"></div>
 </div>
 <div class="study-magnify"></div>`;
 const $=q=>root.querySelector(q);
 const viewport=$('.workstage'),panel=$('.study-panel'),toolbar=$('.study-top');
 const glass=stage(renderer,viewport,access);
 // Keep the experiment when the learner follows a link to a molecule and back.
 const memory={};
 let active,chosen,lesson,section,builder,entrance=.44,spot,animated=false;
 const kit={
  ...access,root,panel:$('.lesson'),viewport,tools:$('.study-instruments'),foot:$('.study-caption'),
  get playing(){return access.active},
  labels:$('.markers'),glass,memory,
  get state(){return active},
  get running(){return access.active},
  change(d,keepPanel=false){active=normalizeStudy(d);access.setState(active,keepPanel)},
  refresh:()=>refresh(true),
  openMolecule(key,at=spot){
   const next={...active,molecule:ends[key]?.example??key,bond:undefined};
   const instance=lesson.moleculeAnchor?.(key,at??undefined);
   if(instance)access.follow(next,instance);
   else if(spot&&lesson.scale)access.follow(next,{...spot,field:glass.field});
   else access.visit(next)
  },
  returnToParent:()=>access.back()
 };
 function refresh(keepPosition=false){
  if(!lesson)return;
  const was=panel.scrollTop;
  const target=access.root.activeElement;
  const focus=toolbar.contains(target);
  toolbar.replaceChildren(lesson.toolbar?.()??levelSwitch(),btn('⌕',()=>access.search(section),'jump-search','Сменить тему'));
  for(const node of [kit.panel,kit.tools,kit.foot,kit.labels])node.replaceChildren();
  lesson.build();
  panel.scrollTop=keepPosition?was:0;
  if(!keepPosition&&active.trace!=null&&!active.molecule){
   const card=kit.panel.querySelector('.trace-box');
   if(card&&card.getBoundingClientRect().top>panel.getBoundingClientRect().bottom-105){
    panel.scrollTop=Math.max(0,card.getBoundingClientRect().top-panel.getBoundingClientRect().top-54)
   }
  }
  if(focus)toolbar.querySelector('[aria-pressed=true],select')?.focus({preventScroll:true});
  glass.resize()
 }
 function dismiss(){
  lesson?.destroy?.();lesson=null;active=null;animated=false;
  glass.reset();
  dispose(glass.group)
 }
 function show(anchor,copied){
  root.hidden=false;
  active=chosen;section=active.research?'wheat':active.molecule?'molecules':active.gene?'gene':'paths';
  root.dataset.section=section;
  glass.resize();
  lesson=builder(kit,anchor);
  const saved=copied??(anchor?.returning&&anchor.studyPose);
  if(saved?.appearance)lesson.restoreAppearance?.(saved.appearance);
  refresh();
  entrance=.44;
  if(saved){
   entrance=saved.entrance;
   glass.recall(saved.pose);
   panel.scrollTop=saved.scroll
  }else if(anchor?.complex&&!anchor.returning&&lesson.land?.(anchor)){
   entrance=1
  }else if(anchor?.optical&&!anchor.returning&&lesson.scale){
   // Fit the 21-base-pair segment in the actual work area. A phone
   // reserves the lower portion of the screen for the explanation.
   const k=glass.field/anchor.field;
   const start=anchor.lens?Math.min(lesson.limit*.92,Math.max(anchor.occupied ? .44 : .91,k*1.14)):Math.min(lesson.limit*.84,Math.max(.49,k*1.22));
   glass.focus(null,start,true);
   entrance=Math.max(.44,Math.min(start,k));
   if(anchor.lens){
    anchor.factor=start/k;
    glass.arrive(anchor)
   }
   if(anchor.rotation&&active.gene==='dna'&&!active.molecule)lesson.orient?.(anchor.rotation)
  }
  glass.redraw()
 }
 async function prepare(dest){
  const next=dest;
  if(next.research){
   const {prepareExperiment}=await import('./wheat/experiment.js');
   const view=await prepareExperiment(next.research,access.root);
   builder=view;chosen=next;return
  }
  const component=next.molecule?await import('./molecule-view.js'):next.gene?await import('./gene-view.js'):await import('./path-view.js');
  chosen=next;builder=component.createView
 }
 function zoom(delta,x,y){
  if(!lesson)return;
  const factor=glass.zoom;
  if(factor<=(lesson.minimum??entrance)+.001&&delta<0){
   if(!lesson.out?.())access.back(true);
   return
  }
  const key=delta>0&&lesson.closeUp?.(x,y);
  if(key){kit.openMolecule(key,{x,y});return}
  if(factor>=lesson.limit-.002&&delta>0){
   spot={x,y};
   try{lesson.advance(x,y)}finally{spot=null}
   return
  }
  const next=Math.max(lesson.minimum??entrance,Math.min(lesson.limit,factor*Math.exp(.77*delta)));
  const at=lesson.anchor?.(x,y,delta);
  if(at)glass.adjust(next,at.x,at.y);
  else glass.adjust(next,x,y);
  lesson.magnified?.()
 }
 $('.study-magnify').append(btn('−',()=>zoom(-.48),'','Отдалить'),btn('+',()=>zoom(.48),'','Приблизить'));
 onLevel(()=>refresh(true));
 return {
  prepare,show,hide:dismiss,holidayLens:()=>lesson?.holidayLens?.(),resize:()=>glass.resize(),
  out:()=>lesson?.out?.(),details:()=>lesson?.details?.(),
  remember:()=>({pose:glass.remember(),entrance,scroll:panel.scrollTop,appearance:lesson?.appearance?.()}),
  get center(){return glass.rect},
  condition:c=>{lesson?.conditions?.(c);glass.redraw()},
  get title(){return lesson?.title},get usesScale(){return !!lesson?.scale},
  pause:off=>{lesson?.pause?.(off);glass.redraw()},
  instrument:()=>lesson?.instrument,
  pick:(x,y)=>lesson?.pick?.(x,y),
  turn:glass.turn,zoom,advance:()=>lesson?.advance(),
  reset(){glass.reset();lesson?.reset();glass.redraw()},
  changeCell:next=>switchCell(active,next.cell),
  get animated(){return animated},
  draw(dt,running){
   if(!lesson)return false;
   animated=!!lesson.animate?.(dt,running);
   if(!animated&&!glass.dirty)return false;
   glass.draw(dt);
   lesson.label?.();
   return true
  }
 }
}
