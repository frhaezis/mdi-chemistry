import {btn,el,dispose} from '../study-space.js';
import {head,hint,row,select,range,sub,switcher,placeMarker} from '../study-tools.js';
import {topics,research} from './topics.js';
import {plot} from './plot.js';
import {specimenId} from './trials.js';

// No spectral tables, genotypes or experiment geometry on the route to Earth.
const factories={
 optics:()=>import('./optics.js'),systems:()=>import('./systems.js'),
 stress:()=>import('./stress.js'),ear:()=>import('./ear.js'),season:()=>import('./season.js'),
 field:()=>import('./field.js'),mapping:()=>import('./mapping.js'),breeding:()=>import('./breeding.js')
};
async function css(root){
 if(root.querySelector('#wheat-style'))return;
 const sheet=el('link');sheet.id='wheat-style';sheet.rel='stylesheet';sheet.href='wheat/experiment.css';
 return new Promise((ok,fail)=>{
  sheet.onload=ok;sheet.onerror=()=>{sheet.remove();fail(new Error('Wheat stylesheet unavailable'))};
  root.append(sheet)
 })
}
export async function prepareExperiment(key,root){
 const [module]=await Promise.all([factories[key](),css(root)]);
 return ui=>create(ui,key,module.experiment)
}

function create(ui,key,factory){
 const [,title]=topics[key],s=ui.glass,{panel,tools,foot,root,labels}=ui;
 const session=ui.memory.wheatLab??={
  line:0,rep:0,irrigated:false,day:126,phase:false,trait:'NDVI',allele:null,group:null,
  conditions:{},blocks:{},views:{},poses:{},next:null
 };
 // The last PAM state belongs to this plot and sampling date only.
 const specimen=specimenId(session);
 if(session.conditions.specimen!==specimen)session.conditions={specimen};
 const config=session.blocks[key]??={};
 const current=ui.memory.wheatTarget??session.next;session.next=null;ui.memory.wheatTarget=null;
 let scene,chapter,screen,dock,labelsVisible=true,extra=null,closed=false,clock=0,labelsList=[],ref;
 const localBack=[];
 const go=(dest,view,context)=>{session.next={dest,view,context};return ui.visit(research(dest))};
 const scroll=()=>{panel.parentNode.scrollTop=0};
 const refresh=(top=false)=>{if(!closed){ui.refresh();if(top)scroll();s.redraw()}};
 const stage=ui.viewport;
 function stamp(){
  session.poses[key+'-'+chapter]=s.remember()
 }
 function change(n,back=false){
  if(chapter===n||closed)return;
  if(scene){
   if(!back){
    const was=localBack.lastIndexOf(n);
    if(was>=0)localBack.splice(was);
    else localBack.push(chapter)
   }
   stamp();scene.destroy?.();dispose(s.group);s.reset()
  }
  chapter=session.views[key]=n;
  clock=0;
  scene=experiment.scene(chapter);
  const old=session.poses[key+'-'+n];
  if(old)s.recall(old);
  if(!initial)refresh(true)
 }
 function clear(){
  labelsList=[];screen?.remove();dock?.remove();extra?.remove();
  screen=dock=extra=null;root.classList.remove('has-graph','w-flat');
  root.style.removeProperty('--wh-graph')
 }
 function caption(note){foot.append(el('span','w-caption',note))}
 function graph(args,full=false){
  const node=plot(args);
  if(full){
   screen=node;stage.append(node);root.classList.add('w-flat')
  }else{
   dock=node;root.append(node);root.classList.add('has-graph')
  }
  return node
 }
 const api={
  ui,key,session,config,s,panel,tools,foot,root,stage,scroll,refresh,go,change,caption,graph,
  context:current?.dest===key?current.context:undefined,
  get chapter(){return chapter}, get time(){return clock},set time(t){clock=t;s.redraw()},
  get active(){return !closed},get playing(){return ui.playing},get labels(){return labelsVisible},
  open:(dest)=>ui.visit({cell:'syria',...dest}),
  trail:wheatSource=>ui.visit({wheatSource}),
  play:()=>ui.setRunning(true),stop:()=>ui.setRunning(false),
  repaint(){s.redraw();screen?.paint();dock?.paint()},
  remember:stamp,
  tag(name,at,click,kind=''){
   const label=click?btn(name,click,'w-pin '+kind):el('span','w-pin '+kind,name);
   labels.append(label);labelsList.push({label,at});return label
  },
  legend(...entries){
   const line=el('div','w-legend');
   for(const [name,color,action] of entries){
    const node=action?btn(name,action):el('span','',name);
    node.style.setProperty('--swatch',color);line.append(node)
   }
   panel.append(line);return line
  },
  overlay(node){extra=node;stage.append(node)},
  scrub(name,max,value,action,describe=x=>x,step=1,min=0){
   const bar=range(name,min,max,value,step,v=>{ui.setRunning(false);action(v);s.redraw()},describe);
   bar.querySelector('input').addEventListener('pointerdown',()=>ui.setRunning(false));
   foot.append(bar);
   return v=>{
    const input=bar.querySelector('input'),out=bar.querySelector('output');
    input.value=v;const val=String(describe(v));
    if(out.value!==val)out.value=val
   }
  },
  next(label,fn){panel.append(btn(label,fn,'lesson-cta'))},
  link(label,fn){panel.append(row(btn(label,fn,'lesson-link')))},
  labelsToggle(){
   const b=btn('Подписи',()=>{labelsVisible=!labelsVisible;b.setAttribute('aria-pressed',String(labelsVisible));s.redraw()});
   b.setAttribute('aria-pressed',String(labelsVisible));return b
  }
 };
 const experiment=factory(api);
 let initial=true;
 const requested=current?.dest===key?current.view:undefined;
 change(requested??session.views[key]??0);
 api.context=undefined;
 initial=false;
 function details(){
  ref.open=!ref.open;
  if(ref.open)ref.scrollIntoView({block:'nearest'});
  else scroll()
 }
 function build(){
  clear();
  root.classList.remove('path-graph');
  root.dataset.experiment=key;
  root.dataset.chapter=chapter;
  const tabs=switcher(experiment.tabs,chapter,i=>change(i),'w-tabs');
  tools.append(tabs);
  const choice=select(experiment.tabs.map((v,i)=>[i,v]),chapter,n=>change(+n),'Раздел опыта');
  choice.classList.add('w-compact');tools.append(choice);
  panel.append(sub(experiment.subtitle??'Пшеница · Исследователь'),head(scene.title??title));
  scene.build();
  ref=el('details','w-ref');ref.append(el('summary','','Об опыте и источники'));
  ref.append(hint(experiment.note));
  for(const [label,url] of experiment.sources??[]){
   const a=el('a','',label);a.href=url;a.rel='noopener noreferrer';a.target='_blank';ref.append(a)
  }
  panel.append(ref);
  s.resize();s.redraw()
 }
 return {
  title,
  toolbar(){
   const box=el('div','w-bar');
   const menu=select(Object.entries(topics).map(([id,[i,name]])=>[id,i+' · '+name]),key,v=>go(v),'Исследования пшеницы');
   box.append(menu);
   return box
  },
  get limit(){return scene.limit??3.7},
  get minimum(){return scene.minimum??.63},
  get scale(){return !!scene.scale},
  build,details,
  pick:(x,y)=>scene.pick?.(x,y),
  appearance:()=>({chapter}),
  restoreAppearance(view){if(view?.chapter!=null&&view.chapter!==chapter)change(view.chapter,true)},
  reset(){
   delete session.poses[key+'-'+chapter];clock=0;scene.reset?.();refresh(true)
  },
  advance(x,y){
   if(scene.advance)return scene.advance(x,y);
   if(chapter<experiment.tabs.length-1)change(chapter+1)
  },
  out(){
   if(ref?.open){details();return true}
   if(scene.out?.())return true;
   if(localBack.length){change(localBack.pop(),true);return true}
   return false
  },
  label(){
   for(const {label,at} of labelsList){
    const p=typeof at==='function'?at():at;
    if(!p||!labelsVisible)label.hidden=true;
    else placeMarker(s,p,label,{bleed:-6})
   }
   scene.label?.()
  },
  pause:off=>scene.pause?.(off),
  animate(dt,running){
   if(!running)return false;
   clock+=dt;
   return !!scene.tick?.(dt,clock)
  },
  destroy(){
   stamp();closed=true;
   scene.destroy?.();experiment.destroy?.();clear();
   delete root.dataset.experiment;delete root.dataset.chapter
  }
 }
}
