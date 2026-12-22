import {el,btn} from './study-space.js';
export const row=(...nodes)=>{const a=el('div','chip-row');a.append(...nodes);return a};
export const sub=text=>el('div','lesson-sub',text);
export const head=text=>el('h2','lesson-title',text);
export const hint=text=>el('p','lesson-hint',text);
export const text=value=>el('p','lesson-copy',value);
export const box=(...nodes)=>{const a=el('div','lesson-box');a.append(...nodes);return a};
export const mark=(node,on)=>{node.setAttribute('aria-pressed',String(!!on));return node};
export function switcher(options,index,choose,cls=''){
 const a=el('div','study-switch '+cls);
 options.forEach((v,i)=>a.append(mark(btn(v,()=>choose(i)),i===index)));
 return a
}
export function select(items,key,action,label){
 const a=el('select','study-select');
 for(const [k,name] of items)a.append(new Option(name,k));
 a.value=key;a.setAttribute('aria-label',label);a.onchange=()=>action(a.value);return a
}
export function range(label,min,max,value,step,action,describe=x=>x){
 const node=el('label','study-range');
 const title=el('span','',label),n=el('output','',describe(value)),slider=el('input');
 Object.assign(slider,{type:'range',min,max,step,value});
 slider.setAttribute('aria-label',label);
 slider.oninput=()=>{
  n.value=describe(slider.valueAsNumber);
  action(slider.valueAsNumber)
 };
 node.append(title,n,slider);return node
}
export function placeMarker(s,p,item,{x=0,y=0,bleed=8}={}){
 const q=s.project(p),u=q.x+x,v=q.y+y;
 item.hidden=q.z>1||q.z< -1||u< -bleed||v< -bleed||u>s.rect.w+bleed||v>s.rect.h+bleed;
 if(!item.hidden)item.style.transform='translate3d('+u.toFixed(2)+'px,'+v.toFixed(2)+'px,0) translate(-50%,-50%)'
}
