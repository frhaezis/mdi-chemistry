const charges={Cl:-1,Br:-1,I:-1,F:-1,O:-2,S:-2,OH:-1,SO4:-2,SO3:-2,CO3:-2,HCO3:-1,PO4:-3,HPO4:-2,H2PO4:-1,NO3:-1,SiO3:-2,CH3COO:-1,C6H5COO:-1};
const cations={Li:[1],Na:[1],K:[1],Mg:[2],Ca:[2],Sr:[2],Ba:[2],Zn:[2],Cu:[2,1],Mn:[2],Fe:[2,3],Ni:[2],Co:[2],Al:[3],Ag:[1],NH4:[1]};
const gcd=(a,b)=>b?gcd(b,a%b):a;
const withCount=(group,n)=>n===1?group:(!/^[A-Z][a-z]?$/.test(group)?'('+group+')':group)+n;
export const sub=s=>String(s).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]);
const supernum=s=>String(s).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
export function charge(q){return q?(Math.abs(q)===1?'':supernum(Math.abs(q)))+(q>0?'⁺':'⁻'):'';}
export const ionName=({key,q})=>sub(key)+charge(q);
const mono=(key,q,count)=>({key,q,count});
const entries=new Map();
for(const [metal,states] of Object.entries(cations))for(const z of states){
  for(const [anion,negative] of Object.entries(charges)){
    const a=-negative,d=gcd(z,a),nc=a/d,na=z/d;
    const record=[mono(metal,z,nc),mono(anion,negative,na)];
    entries.set(withCount(metal,nc)+withCount(anion,na),record);
    if(z===1&&['CH3COO','C6H5COO'].includes(anion))entries.set(anion+metal,record);
  }
}
entries.set('Fe3O4',[mono('Fe',2,1),mono('Fe',3,2),mono('O',-2,4)]);
export function splitIons(formula){
  const [base,water]=String(formula).split(/[·.]/);
  const items=entries.get(base);
  if(!items||water&&!/^\d*H2O$/.test(water))return null;
  return {base,parts:water?[...items,mono('H2O',0,Number(water.slice(0,-3))||1)]:items};
}

const atomNumbers={H:1,Li:3,C:6,N:7,O:8,F:9,Na:11,Mg:12,Al:13,Si:14,P:15,S:16,Cl:17,K:19,Ca:20,Mn:25,Fe:26,Co:27,Ni:28,Cu:29,Zn:30,Br:35,Sr:38,Ag:47,I:53,Ba:56};
const filling=[['1s',2],['2s',2],['2p',6],['3s',2],['3p',6],['4s',2],['3d',10],['4p',6],['5s',2],['4d',10],['5p',6],['6s',2]];
export function configuration(key,q=0){
  const Z=atomNumbers[key];
  if(!Z)return null;
  let left=Z;
  const levels=Object.fromEntries(filling.map(([l,cap])=>{const n=Math.min(left,cap);left-=n;return [l,n];}));
  if(key==='Cu'){levels['4s']=1;levels['3d']=10;}
  if(key==='Ag'){levels['5s']=1;levels['4d']=10;}
  if(q>0){
    // Outermost principal shell is removed first for transition-metal cations.
    const shells=Object.keys(levels).filter(l=>levels[l]).sort((a,b)=>Number(b[0])-Number(a[0])||'spd'.indexOf(b[1])-'spd'.indexOf(a[1]));
    let remove=q;
    for(const l of shells){const n=Math.min(remove,levels[l]);levels[l]-=n;remove-=n;}
  }else if(q<0){
    let add=-q;
    for(const [l,cap] of filling){const n=Math.min(add,cap-levels[l]);levels[l]+=n;add-=n;}
  }
  const cores=[[54,'Xe'],[36,'Kr'],[18,'Ar'],[10,'Ne'],[2,'He']];
  const ne=Z-q;
  const core=cores.find(([n])=>n<ne)||[0,''];
  let skip=core[0]; const open=[];
  for(const [l,cap] of filling){
    if(skip>=cap){skip-=cap;continue;}
    if(levels[l])open.push([l,levels[l]]);
  }
  return {ne,core:core[1],open};
}
export const valence={H:1,C:4,N:5,O:6,F:7,Si:4,P:5,S:6,Cl:7,Br:7,I:7};
const polyKeys=new Set(['OH','H2O','SO4','SO3','NO3','CO3','HCO3','PO4','HPO4','H2PO4','NH4','SiO3','CH3COO','C6H5COO']);
export const isPoly=key=>polyKeys.has(key);
const tetra=[[1,1,1],[-1,1,-1],[-1,-1,1],[1,-1,-1]].map(p=>p.map(x=>x/Math.sqrt(3)));
const tetraFlat=[[.82,.72],[-.82,.72],[-.82,-.72],[.82,-.72]];
const trig=[[0,-1,0],[.866,.5,0],[-.866,.5,0]];
export function fragment(spec,form=0){
  const key=spec.key,atoms=[],bonds=[];
  function atom(s,xyz,flat=xyz,q=0){atoms.push({s,xyz,flat,q});return atoms.length-1;}
  function bond(a,b,n=1){bonds.push([a,b,n]);}
  const move=(p,s)=>p.map(v=>v*s);
  const xyz=(angle,length)=>[Math.cos(angle)*length,Math.sin(angle)*length,0];
  let forms=1,note='',shape='',repeat=false,idealAngle=null;
  if(!isPoly(key)){atom(key,[0,0,0],[0,0],spec.q);shape='Одноатомный ион';}
  else if(key==='OH'||key==='H2O'){
    const hydroxide=key==='OH';
    atom('O',[0,0,0],[0,0],hydroxide?-1:0);
    (hydroxide?[[1,0,0]]:[[.79,.61,0],[-.79,.61,0]]).forEach(v=>bond(0,atom('H',v)));
    shape=hydroxide?'Двухатомный гидроксид-ион':'Угловая молекула воды';
  }else if(key==='CH3COO'||key==='C6H5COO'){
    const aromatic=key==='C6H5COO';forms=2;const double=form%2;
    atom('C',[.64,0,0]);const o1=atom('O',[1.18,-.88,0],undefined,double===0?0:-1);
    const o2=atom('O',[1.18,.88,0],undefined,double===1?0:-1);
    bond(0,o1,double===0?2:1);bond(0,o2,double===1?2:1);
    if(!aromatic){
      const c=atom('C',[-.52,0,0]);bond(0,c);
      const hpos=[[-.95,-.85,.3],[-.98,.67,.67],[-.91,.24,-.92]];
      hpos.forEach((v,i)=>bond(c,atom('H',v,[[-1.02,-.8],[-1.52,0],[-1.02,.8]][i])));
    }else{
      const ring=[];
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3, p=xyz(a,.95);p[0]-=1.36;ring.push(atom('C',p));
      }
      bond(0,ring[0]);
      for(let i=0;i<6;i++){
        bond(ring[i],ring[(i+1)%6],i%2===0?2:1);
        if(i){const p=xyz(i*Math.PI/3,1.58);p[0]-=1.36;bond(ring[i],atom('H',p));}
      }
    }
    note='Карбоксилатная группа плоская. Две записи меняют место двойной черты и формального заряда; плотность распределена между обоими O.';
    shape=aromatic?'Бензольное кольцо и карбоксилатная группа':'Тетраэдрическая метильная группа и плоская карбоксилатная группа';
  }else{
    const ammonium=key==='NH4', sulfite=key==='SO3',sulfate=key==='SO4', silicate=key==='SiO3';
    const carbonate=key.includes('CO3'),nitrate=key==='NO3',flat=carbonate||nitrate;
    const numOH=key==='HCO3'||key==='HPO4'?1:key==='H2PO4'?2:0;
    const center=ammonium||nitrate?'N':carbonate?'C':silicate?'Si':(sulfate||sulfite)?'S':'P';
    const n=flat||sulfite?3:4, doubleBonds=ammonium||silicate?0:sulfate?2:1;
    const allowed=n-numOH,variants=[];
    if(doubleBonds===2){for(let a=0;a<allowed;a++)for(let b=a+1;b<allowed;b++)variants.push([a,b]);}
    else if(doubleBonds===1){for(let a=0;a<allowed;a++)variants.push([a]);}
    else variants.push([]);
    forms=variants.length;const doubles=variants[form%forms];
    atom(center,[0,0,0],[0,0],ammonium||nitrate?1:0);
    for(let i=0;i<n;i++){
      const v=flat?trig[i]:sulfite?[trig[i][0]*.95,trig[i][1]*.95,-.40]:tetra[i];
      const f=flat||sulfite?trig[i]:tetraFlat[i];
      const linked=i>=allowed;
      const isBridge=silicate&&i>=2;
      const ligand=ammonium?'H':'O';
      const q=ammonium||linked||doubles.includes(i)||isBridge?0:-1;
      const a=atom(ligand,v,f,q);bond(0,a,doubles.includes(i)?2:1);
      if(linked)bond(a,atom('H',move(v,1.66),move(f,1.66)));
      if(isBridge)atoms[a].bridge=true;
    }
    if(silicate){repeat=true;note='Фрагмент цепного метасиликата: два мостиковых O связывают Si с соседними тетраэдрами и учитываются по половине. На один Si приходится три O.';}
    else if(ammonium)note='Все четыре связи N–H эквивалентны в свободном ионе. Формальный заряд азота +1.';
    else if(forms>1)note='Показана одна каноническая запись. Переключение переносит формальную кратную связь между непротонированными O; в ионе электронная плотность делокализована.';
    shape=flat?'Плоский треугольник вокруг '+center:sulfite?'Тригональная пирамида вокруг S':'Тетраэдрическое окружение '+center;
    if(flat&&numOH===0)idealAngle=120;
    if(ammonium||sulfate||key==='PO4')idealAngle=109.47;
  }
  for(const [i,a] of atoms.entries()){
    if(valence[a.s]===undefined){a.lone=0;continue;}
    const order=bonds.reduce((sum,[u,v,n])=>sum+((i===u||i===v)?n:0),0)+(a.bridge?1:0);
    a.lone=Math.max(0,(valence[a.s]-a.q-order)/2);
  }
  return {atoms,bonds,forms,note,shape,repeat,idealAngle};
}

const rockSalt=new Set(['LiCl','LiBr','LiI','NaCl','NaBr','NaI','KCl','KBr','KI','MgO','CaO','SrO','BaO','NiO','LiF','NaF','KF']);
const octChlorides=new Set(['MgCl2','MgBr2','MgI2','CoCl2','CoBr2','NiCl2','NiBr2','FeCl2','FeCl3','AlCl3','MnCl2','CaCl2','NiI2','CoI2','FeBr2','MnBr2']);
export function crystalType(base){
  if(['MgCO3','FeCO3','MnCO3','ZnCO3'].includes(base))return ['calcite','Кристалл семейства кальцита','В магнезите, сидерите, родохрозите и смитсоните плоские карбонатные группы чередуются со слоями катионов. Каждый металл окружён шестью O. Показан структурный прототип кальцита в условном масштабе.'];
  if(['Mg(OH)2','Ca(OH)2','Ni(OH)2'].includes(base))return ['hydrox','Октаэдр из гидроксидных групп','В слоистой структуре типа брусита металлический центр окружён шестью кислородами групп OH. Соседние октаэдры делят рёбра. Для Ni(OH)₂ показана β-форма.'];
  if(base==='NH4Cl')return ['cesium','Кубическое окружение аммония','В кубической фазе NH₄Cl при комнатной температуре центры NH₄⁺ и Cl⁻ образуют структуру типа CsCl. У NH₄⁺ восемь соседей Cl⁻. Ориентация тетраэдра водородов показана как одна из возможных.'];
  if(rockSalt.has(base))return ['rock','Решётка типа каменной соли','В обычной кубической фазе оба сорта ионов имеют по шесть ближайших соседей другого сорта. Рёбра очерчивают обычную элементарную ячейку.'];
  if(base==='Li2O')return ['anti','Антифлюоритная решётка','Ионы O²⁻ образуют гранецентрированную кубическую подрешётку. Li⁺ занимают все тетраэдрические пустоты: вокруг Li четыре O, вокруг O восемь Li.'];
  if(base==='SrCl2')return ['fluor','Решётка типа флюорита','В обычной кубической фазе Sr²⁺ занимает узлы гранецентрированной подрешётки, Cl⁻ — тетраэдрические позиции. У Sr восемь ближайших Cl, у Cl четыре Sr.'];
  if(base==='ZnO')return ['wurtzite','Окружение Zn в вюрците','В обычной гексагональной форме ZnO каждый Zn окружён четырьмя O, а каждый O — четырьмя Zn. Сравни две длины Zn–O. Тетраэдр немного вытянут вдоль оси c. Длины и углы рассчитаны по данным нейтронной дифракции Э. Киси и М. Элкомба (Acta Cryst. C45, 1989, с. 1867–1870).'];
  if(base==='CuO')return ['square','Четыре ближних O вокруг Cu','В тенорите у Cu четыре коротких контакта с O образуют искажённое почти плоское окружение. Показаны эти четыре соседа.'];
  if(['Fe2O3','Al2O3'].includes(base))return ['oct','Кислородный октаэдр','В гематите и корунде катионы занимают две трети октаэдрических пустот кислородного каркаса. Каждый катион окружён шестью O.'];
  if(base==='Fe3O4')return ['spinel','Две позиции железа','Магнетит имеет структуру обращённой шпинели. В формальной записи Fe³⁺ занимает тетраэдрические позиции, Fe²⁺ и Fe³⁺ — октаэдрические. Показаны идеализированные окружения.'];
  if(octChlorides.has(base))return ['oct','Ближайшие соседи металла','В обычной безводной твёрдой форме шесть ближайших атомов галогена образуют вокруг металла октаэдрическое окружение. Углы и расстояния зависят от структуры.'];
  return null;
}

export const cellDistances={
  NaCl:{pm:282,label:'Na···Cl',mineral:'Halite',labelRu:'Галит',a:564},
  KCl:{pm:315,label:'K···Cl',mineral:'Sylvite',labelRu:'Сильвин',a:629},
  MgO:{pm:211,label:'Mg···O',mineral:'Periclase',labelRu:'Периклаз',a:421}
};

// Effective ionic radii for coordination VI, converted from Å to pm.
// Shannon (1976), table 1. Cross-checked in pymatgen-core 2026.12.3,
// periodic_table.json.gz → Shannon radii → oxidation state → VI → ionic_radius.
const rVI={Li:76,Na:102,K:138,Mg:72,Ca:100,Sr:118,Ba:135,Ni:69,O:140,Cl:181,Br:196,I:220,F:133};
export const sphereModels={};
for(const base of rockSalt){
  const [positive,negative]=base.match(/[A-Z][a-z]?/g);
  const c=rVI[positive],n=rVI[negative],pm=c+n;
  const model={positive,negative,c,n,pm,a:2*pm,label:positive+'···'+negative,labelRu:'Оценка по радиусам Шеннона',estimate:true};
  sphereModels[base]=model;
  cellDistances[base]??=model;
}
