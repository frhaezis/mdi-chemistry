import {enterExperiment} from './chemistry-return.js';
import {silicaViews} from './chemistry-silica.js';
import {append,node,button} from './substance-ui.js';
const reactions=globalThis.document?.body?.hasAttribute('data-table-lesson')?[]:
  (await import('./chemistry-lab-reactions.js')).default;

const link=(text,href)=>Object.assign(node('a','exam-entry',text),{href});
export function counts(formula){
  if(formula.includes('.')){
    const total={};
    for(const part of formula.split('.')){
      const [,factor,group]=part.match(/^(\d*)(.+)$/);
      for(const [symbol,n] of Object.entries(counts(group)))total[symbol]=(total[symbol]||0)+n*Number(factor||1);
    }
    return total;
  }
  const stack=[{}];
  for(const [,token,digits] of formula.matchAll(/([A-Z][a-z]?|[()])(\d*)/g)){
    if(token==='('){stack.push({});continue;}
    const group=token===')'?stack.pop():{[token]:1};
    const target=stack.at(-1);
    for(const [atom,n] of Object.entries(group))target[atom]=(target[atom]||0)+n*Number(digits||1);
  }
  return stack[0];
}
function composition(item,elements){
  const parts=Object.entries(counts(item.formula)).map(([symbol,n])=>{
    const e=elements.find(el=>el.s===symbol);
    return {symbol,n,name:e.name,mass:n*Number(e.mass.replace(',','.'))};
  });
  const total=parts.reduce((sum,p)=>sum+p.mass,0);
  const panel=node('section','cc-composition'),graph=node('div','cc-graph');
  const controls=node('div','cc-switch'),keys=['n','mass'];
  const labels=['Число атомов','Доля по массе'];
  function show(key){
    const sum=parts.reduce((s,p)=>s+p[key],0);
    graph.replaceChildren(...parts.map(p=>{
      const bar=node('span','cc-bar');
      bar.style.width=p[key]/sum*100+'%';
      const number=key==='n'?p.n:(100*p.mass/total).toLocaleString('ru',{maximumFractionDigits:2})+' %';
      return append(node('div','cc-line'),node('b','',p.symbol),append(node('div','cc-track'),bar),node('span','',number));
    }));
    [...controls.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(keys[i]===key)));
  }
  keys.forEach((key,i)=>controls.append(button(labels[i],()=>show(key))));
  show('n');
  return append(panel,controls,graph,node('p','muted small','Молярная масса ≈ '+total.toLocaleString('ru',{maximumFractionDigits:2})+' г/моль'));
}

export function compoundBody(item,elements,formula){
  const model=node('div'),scene=node('div');
  Promise.all([import('./chemistry-molecules.js'),import('./chemistry-ions.js')]).then(([molecules,ions])=>{
    if(!model.isConnected)return;
    const views=item.formula==='SiO2'?silicaViews():molecules.moleculeViews(item)??ions.ionViews(item);
    if(views)model.append(views);
  });
  if(item.formula==='NaCl')import('./chemistry-salt.js').then(({saltModel})=>{
    if(scene.isConnected)scene.append(saltModel());
  });
  const actions=experimentLinks(formula);
  return append(node('div','cc-body'),model,scene,composition(item,elements),actions);
}

export function experimentLinks(formula){
  if(!reactions.length)return document.createDocumentFragment();
  const actions=node('div','cc-switch');
  for(const r of reactions)if(r.substances.includes(formula)){
    const a=link(r.title+' →','#chemistry/lab/'+r.id);
    a.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey)return;
      enterExperiment(a,formula);
    });
    actions.append(a);
  }
  return actions;
}
