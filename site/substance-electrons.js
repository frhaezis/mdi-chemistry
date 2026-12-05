import {append,node,svg} from './substance-ui.js';

function picture(label,viewBox='0 0 442 288'){
  return svg('svg',{viewBox,class:'bond-drawing electron-map',role:'img','aria-label':label});
}
function label(x,y,text,cls='electron-symbol'){return svg('text',{x,y,class:cls},text)}
function dot(cx,cy,cls='bond-pair'){return svg('circle',{cx,cy,r:3.3,class:cls})}
function pair(x,y,vertical=false){return [-4.6,4.6].map(d=>dot(x+(vertical?0:d),y+(vertical?d:0)))}

export function methanePairs(){
  const view=picture('Четыре общие пары C–H. В каждой точка от углерода и крестик от водорода.');
  view.append(label(221,144,'C'));
  for(const [x,y] of [[221,38],[221,250],[115,144],[327,144]]){
    const u=(x-221)/106,v=(y-144)/106,mx=(x+221)/2,my=(y+144)/2;
    const dx=mx-8*v,dy=my+8*u,cx=mx+8*v,cy=my-8*u;
    view.append(svg('ellipse',{cx:mx,cy:my,rx:u?18:12,ry:u?12:18,class:'electron-pair-zone'}),label(x,y,'H'),dot(dx,dy,'electron-dot-carbon'),
      svg('path',{d:`M ${cx-4} ${cy-4} l 8 8 m 0 -8 l -8 8`,class:'electron-cross-hydrogen'}));
  }
  return view;
}

export function methaneHybridKey(){
  function orbital(text,occupancy){
    return append(node('div','hybrid-orbital'),node('span','',text),node('b','',occupancy));
  }
  return append(node('div','hybrid-key'),
    append(node('div','hybrid-row'),node('strong','','Орбитали C'),orbital('2s','↑↓'),orbital('2p','↑'),orbital('2p','↑'),orbital('2p','—')),
    node('p','hybrid-transition','↓  Сочетание одной 2s и трёх 2p'),
    append(node('div','hybrid-row'),node('strong','','Модель sp³'),...Array.from({length:4},()=>orbital('sp³','↑'))));
}

export function acidPairs(){
  const view=picture('Схема электронных пар H₂SO₄. Восемь общих и восемь неподелённых пар.');
  for(const [x,y,s] of [[28,144,'H'],[106,144,'O'],[221,144,'S'],[336,144,'O'],[414,144,'H'],[221,43,'O'],[221,245,'O']]){
    view.append(label(x,y,s));
    if(s==='O'){
      const places=x===221?[[x-31,y,true],[x+31,y,true]]:[[x,y-32,false],[x,y+32,false]];
      for(const [a,b,v] of places)view.append(...pair(a,b,v));
    }
  }
  for(const [x,y,v] of [[67,144,true],[163,144,true],[279,144,true],[375,144,true],
    [213,92,true],[229,92,true],[213,197,true],[229,197,true]]){
    const dots=pair(x,y,v);
    view.append(append(svg('g',{class:'acid-shared-pair'}),...dots));
  }
  return view;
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
