const length=coords=>Math.hypot(...coords);
const minus=(p,q)=>p.map((x,i)=>x-q[i]);

// KMnO4, Pnma, 120 K. Marabello et al. (2004), Tables 1–2, CSD-413443.
export const permanganateSource='https://doi.org/10.1107/S0108767304015260';
const cell=[9.0509,5.6381,7.3582];
const sites=[
  ['K',[.31877,.25,.65798]],['Mn',[.43748,.25,.19264]],
  ['O',[.3107,.25,.0385]],['O',[.5998,.25,.1022]],['O',[.41857,.0164,.3186]]
];
const pnma=([x,y,z])=>[
  [x,y,z],[.5-x,-y,.5+z],[-x,.5+y,-z],[.5+x,.5-y,.5-z],
  [-x,-y,-z],[.5+x,y,.5-z],[x,.5-y,z],[.5-x,.5+y,.5+z]
];
function expand(frac){
  const unique=new Map();
  for(const image of pnma(frac)){
    const pos=image.map(x=>x-Math.floor(x));
    unique.set(pos.map(v=>v.toFixed(7)).join(','),pos);
  }
  return [...unique.values()];
}
export function permanganateCell(){
  const cartesian=frac=>frac.map((x,i)=>(x-.5)*cell[i]);
  const atoms=[],edges=[];
  const add=(symbol,pos,r)=>{atoms.push({symbol,pos:cartesian(pos),r});return atoms.length-1};
  const oxygens=sites.filter(([symbol])=>symbol==='O').flatMap(([,pos])=>expand(pos));
  for(const [symbol,pos] of sites.filter(([s])=>s!=='O')){
    for(const frac of expand(pos)){
      const center=add(symbol,frac,symbol==='K'?13:11);
      if(symbol==='K')continue;
      // Use nearest periodic images so each tetrahedron stays intact at cell boundaries.
      const neighbors=oxygens.map(oxygen=>{
        const offset=minus(oxygen,frac).map(x=>x-Math.round(x));
        return {offset,distance:length(offset.map((x,i)=>x*cell[i]))};
      }).sort((a,b)=>a.distance-b.distance).slice(0,4);
      for(const {offset} of neighbors){
        edges.push([center,add('O',frac.map((x,i)=>x+offset[i]),8)]);
      }
    }
  }
  const corners=Array.from({length:8},(_,mask)=>[1,2,4].map(bit=>Number(Boolean(mask&bit))));
  const outline=corners.flatMap((p,i)=>[1,2,4].filter(bit=>!(i&bit)).map(bit=>[cartesian(p),cartesian(corners[i|bit])]));
  return {atoms,edges,outline};
}

// Graf (1961), conventional hexagonal cell of calcite, R-3c.
export const calciteSource='https://soilsfacstaff.cals.wisc.edu/facstaff/barak/virtual_museum/calcite/calcite_data.html';
export function calciteCell(){
  const a=4.99,c=17.0615,oxygen=.2578;
  const translations=[[0,0,0],[2/3,1/3,1/3],[1/3,2/3,2/3]];
  const cartesian=([u,v,w])=>[
    a*(u-.5-.5*(v-.5)), a*Math.sqrt(3)/2*(v-.5), c*(w-.5)
  ];
  const atoms=[],edges=[];
  const add=(symbol,frac,r)=>{atoms.push({symbol,pos:cartesian(frac),r});return atoms.length-1};
  for(const [u,v,w] of translations){
    for(const level of [0,.5])add('Ca',[u,v,(w+level)%1],13);
    for(const level of [.25,.75]){
      const z=(w+level)%1,center=add('C',[u,v,z],9),sign=level===.25?1:-1;
      for(const [du,dv] of [[oxygen,0],[0,oxygen],[-oxygen,-oxygen]]){
        // Keep each carbonate ion intact across the cell boundary.
        edges.push([center,add('O',[u+sign*du,v+sign*dv,z],7)]);
      }
    }
  }
  const corners=Array.from({length:8},(_,mask)=>[1,2,4].map(bit=>Number(Boolean(mask&bit))));
  const outline=corners.flatMap((p,i)=>[1,2,4].filter(bit=>!(i&bit)).map(bit=>[cartesian(p),cartesian(corners[i|bit])]));
  return {atoms,edges,outline};
}

// The shortest simple cycles of the truncated icosahedron are its 5- and 6-sided faces.
function cageFaces(count,edges){
  const adjacent=Array.from({length:count},()=>[]);
  for(const [i,j] of edges){adjacent[i].push(j);adjacent[j].push(i)}
  const faces=[];
  for(let start=0;start<count;start++){
    function visit(path){
      for(const next of adjacent[path.at(-1)]){
        if(next===start){
          if(path.length>=5&&path[1]<path.at(-1))faces.push(path);
        }else if(next>start&&path.length<6&&!path.includes(next)){
          visit([...path,next]);
        }
      }
    }
    visit([start]);
  }
  return faces;
}

export function fullereneC60(){
  const phi=(1+Math.sqrt(5))/2;
  const vertices=[];
  for(const a of [-1,1])for(const b of [-1,1])vertices.push([0,a,b*phi],[a,b*phi,0],[b*phi,0,a]);
  const neighbors=vertices.map((p,i)=>vertices.map((q,j)=>[j,length(minus(p,q))])
    .filter(([j,d])=>j!==i&&Math.abs(d-2)<1e-8).map(([j])=>j));
  const atoms=[],edges=[],edgeKinds=[],index=new Map();
  const key=(a,b)=>a*12+b;
  // Truncate each edge of the icosahedron at its one-third points.
  vertices.forEach((p,i)=>neighbors[i].forEach(j=>{
    index.set(key(i,j),atoms.length);
    atoms.push({symbol:'C',pos:p.map((x,k)=>(2*x+vertices[j][k])/3),r:5,showLabel:false});
  }));
  for(const [i,adjacent] of neighbors.entries()){
    for(const [k,j] of adjacent.entries()){
      const a=index.get(key(i,j));
      if(i<j){edges.push([a,index.get(key(j,i))]);edgeKinds.push('short')}
      for(const p of adjacent.slice(k+1)){
        if(neighbors[j].includes(p)){edges.push([a,index.get(key(i,p))]);edgeKinds.push('long')}
      }
    }
  }
  return {atoms,edges,edgeKinds,faces:cageFaces(atoms.length,edges)};
}
