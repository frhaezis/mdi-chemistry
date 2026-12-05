const svgNS='http://www.w3.org/2000/svg';
export function node(tag,cls='',text){
  const element=document.createElement(tag);
  if(cls)element.className=cls;
  if(text!==undefined)element.textContent=text;
  return element;
}
export function append(parent,...children){parent.append(...children);return parent}
export function button(label,action,cls='tool-btn'){
  const control=node('button',cls,label);
  control.type='button';
  control.addEventListener('click',action);
  return control;
}
export function svg(tag,attributes={},text){
  const element=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);
  if(text!==undefined)element.textContent=text;
  return element;
}

export function pairFrame(x,y,width,height,extraClass=''){
  return svg('rect',{x:x-width/2,y:y-height/2,width,height,rx:Math.min(8,height/3,width/3),
    class:'substance-pair-frame'+(extraClass?' '+extraClass:''),'aria-hidden':'true'});
}
