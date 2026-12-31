import {cells,parts,animal,attachPart} from '../../shared/cells/models.js';
import {substitution,parentsFor} from './genetic-code.js';
import {isTopic} from './wheat/topics.js';

// URLs contain stable keys only. They always carry their biological
// context, even when opened directly on a bond or on a single reaction.
export function routeFor({cell=animal,part,path,step,gene,molecule,bond,trace,codon,change,parents,sites,research}){
 let key='cell/'+cell;
 if(cell==='syria'&&isTopic(research))return key+'/research/'+research;
 if(part)key+='/part/'+part;
 if(path)key+='/path/'+path+(step?'/step/'+step:'');
 if(path&&trace!=null)key+='/trace/'+trace;
 if(gene)key+='/gene/'+gene;
 if(gene==='translation'&&codon)key+='/codon/'+codon.toLowerCase();
 else if((gene==='mutation'||gene==='translation')&&change)key+='/change/'+change;
 else if(gene==='inheritance'&&parents)key+='/parents/'+parents;
 if(molecule)key+='/molecule/'+molecule+(bond!=null?'/bond/'+bond:'');
 if(path&&sites)key+='/sites/1';
 return key
}
export function parseRoute(text){
 const fields=text.split('/'),out={cell:animal};
 if(fields.length===4&&fields[0]==='cell'&&fields[1]==='syria'&&fields[2]==='research'&&isTopic(fields[3]))
  return {cell:'syria',research:fields[3]};
 if(fields.length%2||fields.length>14)return null;
 for(let i=0;i<fields.length;i+=2){
  const k=fields[i],v=fields[i+1];
  if(!['cell','part','path','gene','molecule','step','bond','trace','codon','change','parents','sites'].includes(k)||!/^[-_a-z0-9]+$/i.test(v))return null;
  if(k==='cell'){if(!cells.has(v))return null;out.cell=v}
  else if(k==='part'){
   if(!Object.hasOwn(parts,v))return null;
   Object.assign(out,attachPart(out.cell,v))
  }else if(k==='sites'){
   if(v!=='1'||!out.path||out.molecule||out.gene)return null;
   out.sites=true
  }else if(k==='codon'){
   if(out.gene!=='translation'||out.change||!/^[acgu]{3}$/i.test(v))return null;
   out.codon=v.toUpperCase()
  }else if(k==='change'){
   if(!['mutation','translation'].includes(out.gene)||out.codon||!substitution(v))return null;
   out.change=v.toUpperCase()
  }else if(k==='parents'){
   if(out.gene!=='inheritance'||!parentsFor(v))return null;
   out.parents=v
  }else if(k==='step'||k==='bond'||k==='trace'){
   if(!/^\d{1,4}$/.test(v))return null;
   out[k]=Number(v)
  }else out[k]=v
 }
 return out
}
