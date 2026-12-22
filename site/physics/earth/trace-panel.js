import {el,btn} from './study-space.js';
import {box,row,sub,hint,select} from './study-tools.js';
import {traceOf,correspondences,continuations} from './atom-trace.js';
import {traceSteps} from './reaction-flow.js';
import {pathways} from './pathways.js';
import {cells} from '../../shared/cells/models.js';
import {level} from '../../shared/cells/education.js';

function tag(atom){return atom.symbol+' №'+(atom.i+1)+' · '+atom.label}
function initial(list,step){
 const target={gs:'udpg',cesa:'udpg',chs:'udpglcnac',gp:'glucosyl',dna:'datp',rubisco:'co2',ca:'co2',complex4:'oxygen',ps2:'water',synthase:'phosphate',hydro:'atp'}[step.key];
 const site={gs:1,cesa:1,chs:1,gp:4,dna:9}[step.key];
 if(site!=null)return list.find(({source})=>source.key===target&&source.i===site).source.index;
 const candidates=target?list.filter(({source:a})=>a.key===target):list;
 return (candidates.find(({source:a,product:b})=>a.key!==b.key&&a.symbol===(target==='phosphate'||target==='atp'?'P':'C'))??candidates[0]??list[0]).source.index
}

export function tracer(ui,step,selectTrace){
 const options=correspondences(step),link=traceOf(ui.state);
 if(!options.length)return;
 if(!link)return btn('Проследить атом',()=>selectTrace(initial(options,step)),'trace-start');
 const {source,product}=link;
 const trail=ui.memory.trail??=[];
 const prev=trail.at(-1);
 if(prev&&['cell','path','step','trace'].some(k=>prev.to[k]!==ui.state[k]))trail.length=0;
 const top=el('div','trace-heading');
 top.append(sub('Метка атома'),btn('Снять',()=>selectTrace(undefined),'lesson-link'));
 const choose=select(options.map(({source:a})=>[a.index,tag(a)]),source.index,i=>selectTrace(+i),'Исходный атом');
 const result=btn('→  '+tag(product),()=>ui.openMolecule(product.key,{copy:product.copy}),'trace-product','Открыть продукт с меткой');
 const card=box(top,choose,result);card.classList.add('trace-box');
 if(step.detail){
  const plan=traceSteps(ui.state),overview={...ui.state};
  const enter=()=>{
   ui.memory.expansion={plan,overview,trail:trail.slice()};
   ui.visit(plan[0].dest)
  };
  card.append(btn('Проследить по шагам',enter,'lesson-cta expand-step'),
   hint('Реакций с этим атомом — '+plan.length+'. Для одинаковых молекул показан один из возможных порядков.'))
 }else if(ui.memory.expansion){
  const {plan,overview,trail:before}=ui.memory.expansion;
  const index=plan.findIndex(({dest})=>['cell','path','step','trace'].every(k=>dest[k]===ui.state[k]));
  if(index>=0){
   const part=plan[index],r=pathways.get(part.dest.path).steps[part.dest.step];
   const turn=r.times>1?' · повтор '+(part.turn+1)+' из '+r.times:'';
   card.append(sub('Путь метки · '+(index+1)+' из '+plan.length+turn));
   const nav=row();
   if(index)nav.append(btn('← Ранее',()=>ui.visit(plan[index-1].dest),'trace-earlier'));
   const next=plan[index+1]?.dest;
   if(next)nav.append(btn('Дальше · шаг '+(next.step+1),()=>ui.visit(next),'trace-later'));
   card.append(nav,btn('Вернуться к итоговой реакции',()=>{
    ui.memory.trail=before;
    delete ui.memory.expansion;
    ui.visit(overview)
   },'lesson-link trace-overview'))
  }else delete ui.memory.expansion
 }
 const list=continuations(ui.state);
 if(list.length){
  const describe=o=>{
   const other=o.dest.cell!==ui.state.cell?' · '+cells.get(o.dest.cell).name:'';
   return (o.path.key===ui.state.path?o.reaction.title:o.path.title+' · '+(o.dest.step+1))+other
  };
  const follow=o=>{
   if(trail.length===100)trail.shift();
   trail.push({from:{...ui.state},to:o.dest});
   ui.visit(o.dest)
  };
  card.append(sub('Куда переходит продукт'));
  const next=row();
  for(const item of list.slice(0,3)){
   const button=btn(describe(item),()=>follow(item),'follow-atom',item.reaction.enzyme);
   button.dataset.path=item.path.key;button.dataset.step=item.dest.step;
   next.append(button)
  }
  card.append(next);
  if(list.length>3)card.append(select([['','Другие реакции'],...list.slice(3).map((o,i)=>[i+3,describe(o)])],'',i=>{
   if(i!=='')follow(list[+i])
  },'Ещё реакции с тем же веществом'))
 }
 const back=trail.at(-1)?.from;
 const origin=back&&traceOf(back);
 if(origin?.product.key===source.key&&origin.product.i===source.i){
  card.append(btn('← Предыдущая реакция с меткой',()=>{
   trail.pop();ui.visit(back)
  },'lesson-link'))
 }
 card.append(hint(level()===0?'Передвигайте ползунок. Выделенный атом сохраняется, даже когда его соседи меняются.':
  'Номер относится к модели вещества. Для эквивалентных атомов выбран один вариант сопоставления. Переход к другой реакции связывает две схемы и сам по себе не означает переноса в клетке.'));
 return card
}
