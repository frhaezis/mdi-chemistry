import {append,node,svg,pairFrame} from './substance-ui.js';

function picture(label,viewBox='0 0 442 288'){
  return svg('svg',{viewBox,class:'bond-drawing electron-map',role:'img','aria-label':label});
}
function label(x,y,text,cls='electron-symbol'){return svg('text',{x,y,class:cls},text)}
function dot(cx,cy,cls='bond-pair'){return svg('circle',{cx,cy,r:3.3,class:cls})}
function pair(x,y,vertical=false){return [-4.6,4.6].map(d=>dot(x+(vertical?0:d),y+(vertical?d:0)))}

const methaneEnds=[[221,36],[221,234],[108,135],[334,135]];
function methaneElectronDrawing(asPairs){
  const view=picture(asPairs?'Четыре общие пары C–H. В каждой крестик от углерода и точка от водорода.':
    'Плоская структурная формула метана. Четыре одинарные связи C–H.');
  view.classList.add('methane-electron-map');
  view.append(label(221,135,'C'));
  for(const [x,y] of methaneEnds){
    const mx=(x+221)/2,my=(y+135)/2,vertical=x===221;
    if(asPairs){
      view.append(pairFrame(mx,my,39,26),dot(mx+7,my,'electron-dot-hydrogen'),
        svg('path',{d:`M ${mx-11} ${my-4} l 8 8 m 0 -8 l -8 8`,class:'electron-cross-carbon'}));
    }else{
      view.append(pairFrame(mx,my,vertical?23:49,vertical?31:23),svg('line',vertical?
        {x1:mx,y1:my-10,x2:mx,y2:my+10,class:'bond-line'}:
        {x1:mx-16,y1:my,x2:mx+16,y2:my,class:'bond-line'}));
    }
    view.append(label(x,y,'H','electron-symbol hydrogen-symbol'));
  }
  view.append(label(221,270,asPairs?'8 валентных электронов':'4 черты = 4 общие пары','co-dimension-label'));
  return view;
}
export const methanePairs=()=>methaneElectronDrawing(true);
export const methaneLewis=()=>methaneElectronDrawing(false);

export function methaneHybridKey(){
  function orbital(text,occupancy,kind=''){
    const cell=append(node('div','hybrid-orbital'+(kind?' hybrid-'+kind:'')),node('span','',text),node('b','',occupancy));
    if(kind)cell.dataset.orbital=kind;
    return cell;
  }
  const lines=Array.from({length:4},()=>append(node('div','hybrid-overlap-link'),
    svg('svg',{viewBox:'0 0 22 22','aria-hidden':'true'})));
  for(const line of lines)line.firstChild.append(svg('path',{d:'M11 1 C2 7 20 15 11 21'}));
  const table=append(node('div','hybrid-key'),
    append(node('div','hybrid-row'),node('strong','','Орбитали C'),orbital('2s','↑↓'),orbital('2p','↑'),orbital('2p','↑'),orbital('2p','')),
    node('p','hybrid-transition','↓  Сочетание одной 2s и трёх 2p'),
    append(node('div','hybrid-row'),node('strong','','C · sp³'),...Array.from({length:4},()=>orbital('sp³','↑','sp3'))),
    append(node('div','hybrid-row hybrid-overlap'),node('strong','','Перекрывание'),...lines),
    append(node('div','hybrid-row'),node('strong','','4 атома H'),...Array.from({length:4},()=>orbital('1s','↑','hydrogen'))),
    node('p','co-dimension-label hybrid-summary','4 перекрывания = 4 σ-связи C–H'));
  table.setAttribute('role','group');
  table.setAttribute('aria-label','Четыре орбитали sp³ углерода, каждая сопоставлена с орбиталью 1s отдельного атома водорода.');
  return table;
}

export function electronMark(x,y,element){
  const attributes={'data-electron':element,'aria-hidden':'true'};
  if(element==='O'||element==='H'||element==='anion')return svg('circle',{...attributes,cx:x,cy:y,r:3.3,class:'electron-origin'});
  const d=element==='S'||element==='Mn'?`M ${x-4} ${y} h 8 M ${x} ${y-4} v 8`:
    `M ${x-3.5} ${y-3.5} l 7 7 m 0 -7 l -7 7`;
  return svg('path',{...attributes,d,class:'electron-origin electron-origin-cross'});
}
export function acidPairs(){
  const view=picture('Схема электронных пар H₂SO₄. Восемь общих и восемь неподелённых пар.');
  for(const [x,y,s] of [[28,136,'H'],[106,136,'O'],[221,136,'S'],[336,136,'O'],[414,136,'H'],[221,40,'O'],[221,232,'O']]){
    view.append(label(x,y,s,'electron-symbol element-letter-'+s));
    if(s==='O'){
      const places=x===221?[[x-31,y,true],[x+31,y,true]]:[[x,y-32,false],[x,y+32,false]];
      for(const [a,b,v] of places)for(const d of [-4.6,4.6])
        view.append(electronMark(a+(v?0:d),b+(v?d:0),'O'));
    }
  }
  for(const [x,y,v,kind,ends] of [[67,136,false,'oh',['H','O']],[163,136,false,'so',['O','S']],
    [279,136,false,'so',['S','O']],[375,136,false,'oh',['O','H']],
    [211,88,true,'double',['O','S']],[231,88,true,'double',['O','S']],
    [211,184,true,'double',['S','O']],[231,184,true,'double',['S','O']]]){
    const marks=ends.map((atom,i)=>{
      const d=(i?1:-1)*5.5;
      return electronMark(x+(v?0:d),y+(v?d:0),atom);
    });
    view.append(append(svg('g',{class:'acid-shared-pair','data-kind':kind}),
      pairFrame(x,y,v?17:37,v?35:23),...marks));
  }
  view.append(label(221,270,'32 валентных электрона','co-dimension-label'));
  return view;
}

const valenceData={
  H:['1s¹',[['1s','↑']]],
  O:['[He] 2s² 2p⁴',[['2s','↑↓'],['2p','↑↓'],['2p','↑'],['2p','↑']]],
  S:['[Ne] 3s² 3p⁴',[['3s','↑↓'],['3p','↑↓'],['3p','↑'],['3p','↑']]],
  C:['[He] 2s² 2p²',[['2s','↑↓'],['2p','↑'],['2p','↑'],['2p','']]],
  K:['[Ar] 4s¹',[['4s','↑']]],
  'K⁺':['[Ar]',[['4s','']]],
  Ca:['[Ar] 4s²',[['4s','↑↓']]],
  'Ca²⁺':['[Ar]',[['4s','']]],
  Mn:['[Ar] 3d⁵ 4s²',[['3d','↑'],['3d','↑'],['3d','↑'],['3d','↑'],['3d','↑'],['4s','↑↓']]]
};
export function atomicConfigurations(symbols){
  const panel=node('div','hybrid-key atomic-configurations');
  panel.setAttribute('role','group');panel.setAttribute('aria-label','Валентные орбитали свободных атомов и ионов');
  const rows=symbols.map(symbol=>{
    const [formula,orbitals]=valenceData[symbol];
    const row=append(node('div','atomic-config-row'),
      append(node('div','atomic-config-title'),node('strong','',symbol),node('span','',formula)),
      append(node('div','atomic-config-cells'),...orbitals.map(([orbital,occupancy])=>
        append(node('div','hybrid-orbital'),node('span','',orbital),node('b','',occupancy||' ')))));
    row.dataset.configAtom=symbol;panel.append(row);return row;
  });
  return {panel,highlight(atoms){for(const row of rows)row.classList.toggle('is-highlighted',atoms.includes(row.dataset.configAtom))}};
}

export function resonanceViews(carbonate){
  const count=carbonate?3:4;
  const overview=picture('Равнозначные резонансные формы '+(carbonate?'карбонат-иона':'перманганат-иона'),
    carbonate?'0 0 442 178':'0 0 442 332');
  const centers=carbonate?[[71,88],[219,88],[367,88]]:[[110,82],[332,82],[110,249],[332,249]];
  const arms=carbonate?[[0,-46],[-40,23],[40,23]]:[[0,-49],[49,0],[0,49],[-49,0]];
  for(let i=0;i<count;i++){
    const [cx,cy]=centers[i],width=carbonate?58:76;
    const group=svg('g',{class:'resonance-form',transform:`translate(${cx} ${cy})`});
    group.append(svg('path',{d:`M ${-width+7} -65 h -7 v 130 h 7 M ${width-7} -65 h 7 v 130 h -7`,class:'formula-brackets'}),
      label(width+7,-63,carbonate?'2−':'−','electron-form-charge'),label(0,0,carbonate?'C':'Mn','electron-form-center'));
    for(const [j,[x,y]] of arms.entries()){
      const featured=j===i, double=carbonate?featured:!featured,L=Math.hypot(x,y),u=x/L,v=y/L;
      for(const o of double?[-2.8,2.8]:[0]){
        group.append(svg('line',{x1:u*13-v*o,y1:v*13+u*o,x2:x-u*11-v*o,y2:y-v*11+u*o,class:'bond-line'+(featured?' resonance-feature':'')}));
      }
      group.append(label(x,y,'O','electron-form-oxygen'));
      if(!double)group.append(label(x+10,y-9,'−','electron-form-charge'));
    }
    overview.append(group);
  }
  for(const [x,y] of carbonate?[[149,78],[297,78]]:[[219,82],[219,249]]){
    overview.append(label(x,y,'↔','resonance-arrow'));
  }
  if(!carbonate){
    const vertical=label(332,166,'↔','resonance-arrow');vertical.setAttribute('transform','rotate(90 332 166)');overview.append(vertical);
  }
  const tally=carbonate?'4 (C) + 3 × 6 (O) + 2 = 24 e⁻':'7 (Mn) + 4 × 6 (O) + 1 = 32 e⁻';
  return append(node('div','resonance-panel'),overview,node('p','small electron-tally',tally));
}
