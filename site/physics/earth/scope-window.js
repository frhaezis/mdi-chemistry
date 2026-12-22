// Logical CSS pixels of the optical viewport. The lab sits next to the
// sample (or below it). The ruler, projection and pointer rays must all
// use exactly the same rectangle, independent of GPU resolution.
export const lensRect={x:0,y:0,width:0,height:0};
export function sampleBounds(width,height,drawer,trail=0){
 if(!drawer)return {x:0,y:0,width,height};
 const below=drawer.width>width*.76;
 const x=below?0:Math.round(drawer.right-6);
 const y=below?Math.round(Math.min(trail,drawer.top*.31)):0;
 return {x,y,width:Math.max(1,width-x),height:below?Math.max(1,Math.round(drawer.top)+4-y):height}
}

export function updateWindow(shell,drawer,trail){
 const inset=!drawer.hidden&&shell.dataset.mode!=='study';
 const rect=sampleBounds(innerWidth,innerHeight,inset?drawer.getBoundingClientRect():null,inset?trail.getBoundingClientRect().bottom:0);
 const {x,y,width,height}=rect;
 shell.classList.toggle('lab-inset',inset);
 shell.classList.toggle('lab-below',inset&&y>0);
 if(x===lensRect.x&&y===lensRect.y&&width===lensRect.width&&height===lensRect.height)return false;
 Object.assign(lensRect,rect);
 for(const [key,value] of Object.entries(rect))shell.style.setProperty('--sample-'+key,value+'px');
 return true
}
