import {node,append,button,svg} from './substance-ui.js';

function scrollIcon(){
  return append(svg('svg',{viewBox:'0 0 24 24',width:23,height:23,fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}),
    svg('path',{d:'M6 3h13a2.5 2.5 0 0 1 0 5h-2M3 18V6a3 3 0 0 1 3-3m11 14V6a3 3 0 0 1 2-3M3 18a3 3 0 0 0 6 0v-1h12v1a3 3 0 0 1-3 3H6M7 8h6m-6 4h4'}));
}
export function historyButton(read){
  const trigger=button('',()=>{
    const [title,story,label,url]=read();
    const modal=node('dialog','discovery-sheet');
    modal.setAttribute('aria-label',title);
    const close=button('×',()=>modal.close(),'discovery-close');
    close.setAttribute('aria-label','Закрыть историю');
    const source=Object.assign(node('a','',label),{href:url,target:'_blank',rel:'noopener noreferrer'});
    append(modal,append(node('header'),scrollIcon(),node('span','','История открытия'),close),
      node('h2','',title),...story.split(/\n+/).map(line=>node('p','',line)),source);
    modal.addEventListener('click',e=>{
      const r=modal.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
    });
    const leave=()=>modal.close();
    window.addEventListener('hashchange',leave);
    modal.addEventListener('close',()=>{
      window.removeEventListener('hashchange',leave);
      modal.remove();
      if(trigger.isConnected)trigger.focus({preventScroll:true});
    });
    const root=trigger.getRootNode();
    (root instanceof ShadowRoot?root:document.body).append(modal);
    modal.showModal();
  },'discovery-trigger');
  trigger.setAttribute('aria-label','История открытия');
  trigger.title='История открытия';
  trigger.setAttribute('aria-haspopup','dialog');
  return append(trigger,scrollIcon());
}
