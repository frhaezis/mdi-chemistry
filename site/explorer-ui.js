import {append,node,button,svg} from './substance-ui.js';
export {append,node,button,svg};
export const text=(x,y,value,cls='ex-svg-label')=>svg('text',{x,y,class:cls},value);
export const p=value=>node('p','muted small',value);
export const link=(title,href)=>Object.assign(node('a','ex-source',title),{href,target:'_blank',rel:'noopener'});
export const canvas=(box,label,kind='')=>svg('svg',{viewBox:box,class:'ex-canvas '+kind,role:'group','aria-label':label});
export function action(label,fn,selected=false){
  const b=button(label,fn,'tool-btn ex-action');
  if(selected)b.setAttribute('aria-pressed','true');
  return b;
}
export function hot(group,label,activate){
  group.setAttribute('role','button');group.setAttribute('tabindex','0');group.setAttribute('aria-label',label);
  group.classList.add('ex-hot');
  group.addEventListener('click',activate);
  group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e)}});
  return group;
}
export const pressed=(b,active)=>b.setAttribute('aria-pressed',String(active));
export function controls(label,...items){
  const row=append(node('div','ex-tools'),...items);
  row.setAttribute('role','group');row.setAttribute('aria-label',label);return row;
}
export function readout(kicker,title,description){
  return append(node('aside','ex-readout'),node('p','ex-kicker',kicker),node('h3','',title),p(description));
}
export function stage(header,view,side,legend){
  return append(node('section','ex-stage'),header,append(node('div','ex-stage-row'),append(node('div','ex-visual'),view,...(legend?[legend]:[])),side));
}
export function choices(label,entries,value,pick){
  const buttons=entries.map(([key,title])=>{
    const b=action(title,()=>pick(key));pressed(b,value===key);return b;
  });
  return controls(label,...buttons);
}

let dialogID=0;
export function explorerDialog(cls=''){
  const dialog=node('dialog','ex-dialog '+cls),id='explorer-dialog-'+ ++dialogID;
  let start,stack=[];
  dialog.setAttribute('aria-labelledby',id);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{if(dialog.open)return;stack=[];if(start?.isConnected)start.focus({preventScroll:true})});
  const body=node('div','ex-dialog-body');
  dialog.append(body);document.body.append(dialog);
  function remember(){
    const current=stack.at(-1);
    current.scroll=dialog.scrollTop;
    current.focus=document.activeElement;
  }
  function paint(){
    const current=stack.at(-1),title=node('h3','',current.title);title.id=id;
    const close=action('×',()=>dialog.close());close.classList.add('ex-dialog-close');close.setAttribute('aria-label','Закрыть карточку');
    if(cls==='bio-explorer-dialog')current.nodes??=current.content();
    else current.nodes=current.content();
    const path=stack.slice(0,-1).map(s=>s.title);
    const trail=cls==='bio-explorer-dialog'&&path.length?' · '+path.slice(-3).join(' → '):'';
    body.replaceChildren(close,...(stack.length>1?[action('← Назад',()=>{stack.pop();paint()})]:[]),
      node('p','ex-kicker',current.kicker+trail),title,...current.nodes);
    (current.focus?.isConnected?current.focus:close).focus({preventScroll:true});
    dialog.scrollTop=current.scroll??0;
  }
  return {open(make){
    if(!dialog.open){start=document.activeElement;stack=[make];dialog.showModal()}else {
      remember();
      stack.push(make);
    }
    paint();
  },suspend(){
    remember();
    const saved=stack,origin=start,top=window.scrollY;
    dialog.close();
    return {title:saved.at(-1).title,restore(){
      stack=saved;start=origin;
      window.scrollTo({top,behavior:'instant'});
      dialog.showModal();paint();
    }};
  },close(){if(dialog.open)dialog.close()}};
}
export function stepper(read,write,count,redraw,delay=1250){
  let timer=0, stopButton, playButton;
  const sync=()=>{if(stopButton){stopButton.disabled=!timer;playButton.disabled=Boolean(timer)}};
  function stop(){if(timer){clearInterval(timer);timer=0}sync()}
  function jump(next){write(Math.max(0,Math.min(count()-1,next)));redraw()}
  function play(){
    if(timer)return;
    if(read()>=count()-1)jump(0);
    timer=setInterval(()=>{if(read()>=count()-1){stop();return}jump(read()+1);if(read()>=count()-1)stop()},delay);
    sync();
  }
  return {stop,row(){
    playButton=action('▶ Запуск',play);stopButton=action('Пауза',stop);sync();
    return controls('Управление шагами',action('← Назад',()=>{stop();jump(read()-1)}),playButton,stopButton,
      action('Далее →',()=>{stop();jump(read()+1)}),action('Сброс',()=>{stop();jump(0)}));
  }};
}
