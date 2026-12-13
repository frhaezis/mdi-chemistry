import {node} from './substance-ui.js';

// Only keep a suspended comparison while its laboratory visit is active.
let visit;
export function enterExperiment(target,formula){
  const card=target.closest('.bond-dialog');
  const element=document.querySelector('#element-dialog[open]');
  if(!card)return;
  if(location.hash.startsWith('#chemistry/lab')||!document.querySelector('#view-table:not([hidden])')){
    card.close();
    element?.close();
    return;
  }
  const scroll=[element,card,...card.querySelectorAll('.substance-card')].filter(Boolean)
    .map(el=>[el,el.scrollLeft,el.scrollTop]);
  visit={card,element,target,formula,scroll,origin:location.hash||'#table',x:scrollX,y:scrollY};
  card.dataset.suspended='true';
  card.close();element?.close();
}

export function updateReturn(view){
  if(!visit)return;
  const {card,element,scroll,origin,x,y,target,formula}=visit;
  if(view==='chemistry-lab'){
    const host=document.querySelector('#view-chemistry-lab');
    if(!host.querySelector('.cl-restore')){
      const back=node('a','exam-entry cl-restore','← Вернуться к '+formula);
      back.href=origin;
      host.prepend(back);
    }
    return;
  }
  visit=undefined;
  document.querySelector('.cl-restore')?.remove();
  if(view!=='table'||!card.isConnected){
    card.remove();return;
  }
  requestAnimationFrame(()=>{
    if(!document.querySelector('#view-table:not([hidden])')){card.remove();return}
    window.scrollTo(x,y);
    if(element?.isConnected&&!element.open)element.showModal();
    card.showModal();
    delete card.dataset.suspended;
    target.focus({preventScroll:true});
    for(const [container,left,top] of scroll)container.scrollTo(left,top);
  });
}
