import {lensRect} from './scope-window.js';
import {activity} from '../../shared/cells/education.js';
import {parts} from '../../shared/cells/models.js';
import {region,routeToPath,pathways} from './pathways.js';
import {switchCell} from './study-index.js';

// The selected step lives in the same graph as the reaction view. Only
// the camera changes. Projected landmarks are recomputed by observation
// from real instances, including per-host organelles and the section.
export function locationGuide(panel,origin,actions){
 const {cell,path}=origin,process=pathways.get(path),{steps}=process;
 const get=q=>panel.querySelector(q);
 const select=get('select'),caption=get('span');
 const [back,prev,next,open,exit]=panel.querySelectorAll('button');
 const field=panel.getRootNode().querySelector('#pins');
 const halos=Array.from({length:10},()=>{
  const halo=document.createElement('i');
  halo.setAttribute('aria-hidden','true');
  halo.className='reaction-site';halo.hidden=true;
  field.prepend(halo);return halo
 });
 let state,place,part,elapsed=0;
 function update(index,notify=true){
  state=index===origin.step?origin:routeToPath(cell,path,index,origin.part);
  const step=steps[index];
  [place,part]=region(step,cell,state.part);
  select.value=String(index);
  select.title=process.title+' · '+step.title;
  prev.disabled=index===0;next.disabled=index===steps.length-1;
  back.title='Открыть реакцию «'+step.title+'»';
  open.hidden=!part;
  open.title=part?parts[part][0]:'';
  caption.textContent=place;
  panel.dataset.region=part??'cytosol';
  if(notify)actions.change()
 }
 select.replaceChildren(...steps.map(({title},i)=>new Option((steps.length>1?(i+1)+'/'+steps.length+' · ':'')+title,i)));
 prev.hidden=next.hidden=select.disabled=steps.length===1;
 select.onchange=()=>update(Number(select.value));
 prev.onclick=()=>update(state.step-1);
 next.onclick=()=>update(state.step+1);
 back.onclick=()=>actions.visit(state);
 open.onclick=()=>actions.enter(part);
 exit.onclick=actions.close;
 update(origin.step,false);panel.hidden=false;
 // A deliberately sparse sample. One site remains labelled. Other
 // instances show that the same process can occur in more than one place.
 function draw(positions,dt,condition,hidden=false){
  const f=activity(process,condition),used=[];
  elapsed+=dt*f;
  const solvent=!part;
  const text=place+(positions.length?'':hidden?' · скрыто в составе':' · вне кадра');
  if(caption.textContent!==text)caption.textContent=text;
  caption.title=text;
  for(const p of positions){
   if(used.length===halos.length)break;
   const r=Math.max(solvent?17:10,Math.min(p.radius+5,Math.min(lensRect.width,lensRect.height)*.16));
   if(used.some(v=>Math.hypot(v.x-p.x,v.y-p.y)<Math.max(v.r+r+9,solvent?64:34)))continue;
   const i=used.length;
   const phase=elapsed*3.4+i*2.39;
   const scale=1+.09*Math.sin(phase),opacity=.24+Math.min(1,Math.abs(f))*(.47+.21*Math.sin(phase));
   const b=halos[i];
   b.hidden=false;
   b.dataset.region=part??'cytosol';
   b.style.cssText='transform:translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) scale('+scale+');width:'+2*r+'px;height:'+2*r+'px;opacity:'+opacity+';--spin:'+phase+'rad';
   used.push({...p,r})
  }
  for(let i=used.length;i<halos.length;i++)halos[i].hidden=true
 }
 return {
  get state(){return {...state,sites:true}},
  get region(){return part??'cytosol'},
  move:id=>switchCell({...state,sites:true},id),
  draw,return:()=>actions.visit(state),
  release(){
   for(const halo of halos)halo.remove();
   for(const button of [back,prev,next,open,exit])button.onclick=null;
   select.onchange=null;panel.hidden=true
  }
 }
}
