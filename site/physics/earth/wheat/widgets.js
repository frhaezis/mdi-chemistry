import {btn,el} from '../study-space.js';
import {mark,select} from '../study-tools.js';
export {btn,el,ink,dispose,tau,V,mix,reduced} from '../study-space.js';
export {row,sub,head,hint,text,box,mark,select,range,switcher} from '../study-tools.js';
export function readout(container,items){
 const list=el('dl','w-readout'),display=[];
 for(const item of items){
  const value=el('dd','',item[1]);
  list.append(el('dt','',item[0]),value);display.push(value)
 }
 container.append(list);
 return (...values)=>values.forEach((v,i)=>{
  if(display[i].textContent!==String(v))display[i].textContent=v
 })
}
export function check(name,value,fn){
 const label=el('label','w-field'),input=el('input');input.type='checkbox';input.checked=value;
 input.onchange=()=>fn(input.checked);label.append(input,name);return label
}
export function field(name,node){
 const label=el('label','w-field',name);label.append(node);return label
}
export function picker(name,items,value,fn){
 return field(name,select(items,value,fn,name))
}
export function toggle(label,active,fn){
 return mark(btn(label,e=>{
  active=!active;mark(e.currentTarget,active);fn(active)
 }),active)
}
export function note(name,...content){
 const d=el('details','w-note');
 d.append(el('summary','',name),...content);return d
}
export function table(container,headers,rows,active=[]){
 const t=el('table','w-table');
 function write(items,head=false){
  const r=t.insertRow();
  for(const item of items){
   const cell=el(head?'th':'td');cell.append(item);r.append(cell)
  }
  return r
 }
 write(headers,true);
 rows.forEach((cells,i)=>write(cells).classList.toggle('marked',active.includes(i)));
 container.append(t);return t
}
export const lineName=i=>'ЕФ-'+String(i+1).padStart(3,'0');
export const plotId=({line,rep,irrigated})=>(irrigated?'П':'Д')+' · '+lineName(line)+' · повт. '+(rep+1);
