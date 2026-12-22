import {cells,parts,hasPart,wallOf} from './shared/cells/models.js';

// The classroom and Earth use the same specimen even if the course
// intentionally groups several reactions into one teaching step.
export const specimenId={animal:'animal',plant:'forest',fungus:'australia',bacterium:'taiga',archaeon:'magadi'};
const lessons={
 mitochondrion:[['pyruvate'],['krebs'],['respiration'],['respiration',4]],
 chloroplast:[['light'],['light',1],['light',2],['calvin']],
 traffic:[['secretion'],['secretion',1],['secretion',2]],
 sugar:[['glycolysis'],['glycolysis',3],['glycolysis',5]]
};
export function lessonTarget(type,lesson,index,cycleIndex){
 const cell=specimenId[type],pro=type==='bacterium'||type==='archaeon';
 if(!cell)return;
 const start='cell/'+cell;
 if(!lesson)return start;
 const stage=lessons[lesson]?.[index];
 if(stage){
  const [key,base=0]=stage;
  const step=key==='krebs'||key==='calvin'?cycleIndex??0:base;
  return start+'/path/'+key+(step?'/step/'+step:'');
 }
 if(lesson==='dna')return start+'/gene/dna';
 if(lesson==='cytoplasm')return start+'/path/'+(type==='archaeon'?'atp':'glycolysis')+'/sites/1';
 const key=({mitochondrion:'mito',envelope:'nucleus',wall:wallOf[cell],ribosome:pro?'smallribosome':'ribosome'})[lesson]||lesson;
 if(!Object.hasOwn(parts,key)||!hasPart(cells.get(cell),key))return;
 return start+'/part/'+key;
}
export function earthShortcut(control,type,lesson,index,cycleIndex){
 const target=lessonTarget(type,lesson,index,cycleIndex);
 const access=document.getElementById('earth-open');
 if(!access||!target)return;
 control.dataset.earth=target;
 control.onclick=()=>access.dispatchEvent(new CustomEvent('earth-study',{detail:control.dataset.earth}));
 return control;
}
