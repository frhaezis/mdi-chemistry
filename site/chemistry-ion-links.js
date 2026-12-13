// Neighbour indices stay fixed when the Lewis contributor changes.
export const keyOf=([i,j])=>i+':'+j;
export function atomTag(g,i){
  const symbol=g.atoms[i].s,group=g.atoms.filter(a=>a.s===symbol);
  return group.length===1?symbol:symbol+'('+ (group.indexOf(g.atoms[i])+1) +')';
}
export function selectedPair(g,state){
  const edge=g.bonds.find(e=>keyOf(e)===state.bond);
  if(!edge)return null;
  const [i,j,n]=edge;
  return {i,j,n,pair:Math.min(n-1,state.pair??0),title:atomTag(g,i)+(n===2?' = ':' – ')+atomTag(g,j)};
}
// Flat carboxylate and trigonal oxoanions have a conjugated system normal to xy.
// No localised π bonds or sulfur d orbitals inferred from the Lewis notation.
export function conjugation(spec,g){
  let ends=[];
  if(['NO3','CO3'].includes(spec.key))ends=[1,2,3];
  if(['HCO3','CH3COO','C6H5COO'].includes(spec.key))ends=[1,2];
  return ends.filter(j=>g.atoms[j]?.s==='O');
}
