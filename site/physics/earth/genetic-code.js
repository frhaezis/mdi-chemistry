import {aminoAcids} from '../../molecular-registry.js';

// Short invented coding fragment. The coding strand is printed 5′→3′,
// the template 3′→5′. The table is for the standard nuclear code.
export const sample='ATGGCTTGGGAATACGGCTAA';
export const bases={A:'adenine',T:'thymine',C:'cytosine',G:'guanine',U:'uracil'};
export const colors={A:0xffb173,T:0x8db0fc,C:0x84e1cb,G:0xd192e9,U:0xff899d};
export const complement=(s,rna=false)=>s.replace(/[ACGTU]/g,b=>({A:rna?'U':'T',G:'C',C:'G',T:'A',U:'A'})[b]);
export const rna=sequence=>complement(complement(sequence),true);
export const triplets=sequence=>sequence.match(/.{1,3}/g)??[];
export const codonTable={};
const residues=Object.fromEntries(aminoAcids.map(([key,,,letter])=>[letter,key]));
const rows=[
 'Phe Phe Leu Leu','Ser Ser Ser Ser','Tyr Tyr - -','Cys Cys - Trp',
 'Leu Leu Leu Leu','Pro Pro Pro Pro','His His Gln Gln','Arg Arg Arg Arg',
 'Ile Ile Ile Met','Thr Thr Thr Thr','Asn Asn Lys Lys','Ser Ser Arg Arg',
 'Val Val Val Val','Ala Ala Ala Ala','Asp Asp Glu Glu','Gly Gly Gly Gly'
];
const signs='UCAG';
rows.forEach((row,i)=>row.split(' ').forEach((letter,j)=>{
 const code=signs[Math.floor(i/4)]+signs[i%4]+signs[j];
 codonTable[code]=letter==='-'?'stop':residues[letter]
}));
export const codonsFor=id=>Object.keys(codonTable).filter(k=>codonTable[k]===id);
export function withCodon(codon){
 if(!Object.hasOwn(codonTable,codon))throw Error('Unknown codon');
 // Leave the start and terminal codons in place. Only position two is
 // controlled by the code-table exercise.
 return read(sample.slice(0,3)+codon.replaceAll('U','T')+sample.slice(6))
}
export function geneticRoles(id){
 if(codonsFor(id).length)return ['translation'];
 if(['uracil','ribose','utp'].includes(id))return ['transcription','translation'];
 if(['thymine','deoxyribose','datp','dapa'].includes(id))return ['dna','replication'];
 if(['adenine','guanine','cytosine','phosphate'].includes(id))return ['dna','transcription'];
 return []
}
export function read(sequence){
 const template=complement(sequence),message=rna(sequence),codons=triplets(message);
 const product=[];
 if(codons[0]!=='AUG')return {sequence,template,message,codons,product,start:false,stop:-1};
 const stop=codons.findIndex(k=>codonTable[k]==='stop');
 for(const k of codons){
  const residue=codonTable[k];
  if(!residue||residue==='stop')break;
  product.push(residue)
 }
 return {sequence,template,message,codons,product,start:true,stop}
}
export const original=read(sample);
// Share only choices from the fixed classroom fragment. Positions in
// links are counted from one, just as on the strand in the lesson.
export function substitution(code){
 if(typeof code!=='string'||!/^([1-9]|1\d|2[01])[acgt]$/i.test(code))return;
 return {pos:Number(code.slice(0,-1))-1,base:code.at(-1).toUpperCase()}
}
export function crossKey({a,b,loci,what,match}){
 return [a.slice(0,2*loci),b.slice(0,2*loci),what,match].join('-')
}
export function parentsFor(code){
 if(typeof code!=='string'||code.length>22)return;
 const [a,b,what,match,...extra]=code.split('-');
 const valid=s=>/^(AA|Aa|aa)(BB|Bb|bb)?$/.test(s);
 if(extra.length||!valid(a)||!valid(b)||a.length!==b.length||!['code','traits'].includes(what))return;
 if(!Object.hasOwn(cross(a,b).outcomes[what],match))return;
 const next=a.length===2?'Bb':'';
 return {loci:a.length/2,a:a+next,b:b+next,what,match}
}
export function variant(pos,base){
 const sequence=sample.slice(0,pos)+base+sample.slice(pos+1);
 const result=read(sequence);
 const index=Math.floor(pos/3);
 const from=original.codons[index],to=result.codons[index];
 const aa=codonTable[from],replacement=codonTable[to];
 let change='silent';
 if(from===to)change='same';
 else if(!result.start)change='start';
 else if(aa===replacement)change='silent';
 else if(replacement==='stop')change='early';
 else if(aa==='stop')change='later';
 else change='missense';
 return {result,index,from,to,change,aa,replacement}
}

// Equal segregation, independent assortment, complete dominance, no
// epistasis or viability differences. Repeated gametes keep their weight.
export function cross(a,b){
 function gametes(g){
  let items=[''];
  for(let i=0;i<g.length;i+=2)items=items.flatMap(s=>[s+g[i],s+g[i+1]]);
  return items
 }
 function union(x,y){
  let code='',traits='';
  for(let i=0;i<x.length;i++){
   const pair=[x[i],y[i]].sort().join('');
   code+=pair;traits+=pair[0]
  }
  return {code,traits}
 }
 const horizontal=gametes(a),vertical=gametes(b);
 const table=vertical.map(y=>horizontal.map(x=>union(x,y)));
 const outcomes={code:{},traits:{}};
 for(const entry of table.flat()){
  for(const key of ['code','traits']){
   const counts=outcomes[key];counts[entry[key]]=(counts[entry[key]]??0)+1
  }
 }
 return {horizontal,vertical,table,outcomes,n:horizontal.length*vertical.length}
}
