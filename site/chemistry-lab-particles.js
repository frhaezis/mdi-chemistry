import {svg} from './substance-ui.js';

const colors={Ag:'#edf3fc',N:'#77a5eb',H:'#ecf2fa',O:'#ef6769',C:'#8496b4',Ca:'#e3ae5d',Na:'#b3a5ef',Mg:'#94ccb4',Cl:'#99bc91',Cu:'#dc9771',Zn:'#a0b0ba',Fe:'#b0bdc1',I:'#ab94bf',S:'#e1c66c'};
let sequence=0;
function glyph(form,prefix){
  const g=svg('g');
  const ball=(x,y,r,key)=>g.append(svg('circle',{cx:x,cy:y,r,fill:'url(#'+prefix+key+')',stroke:'#0b1423','stroke-width':.55}));
  const bond=(x,y,x2,y2)=>g.append(svg('line',{x1:x,y1:y,x2,y2,stroke:'#b9bdbe','stroke-width':2.8}));
  const s=form.replace(/^\d+/,'');
  if(['H₂O','H₂O(пар)','OH⁻','H₃O⁺'].includes(s)){
    const hs=s==='OH⁻'?[[13,10]]:s==='H₃O⁺'?[[13,10],[-13,10],[0,-16]]:[[13,10],[-13,10]];
    hs.forEach(([x,y])=>bond(0,0,x,y));ball(0,0,11,'O');hs.forEach(([x,y])=>ball(x,y,6,'H'));
  }else if(s==='CO₂'||s==='CO₂↑'){
    bond(-18,0,18,0);ball(0,0,10,'C');ball(-18,0,9,'O');ball(18,0,9,'O');
  }else if(s==='NO₃⁻'||s==='CO₃²⁻'||s==='HCO₃⁻'||s==='SO₄²⁻'){
    const sulfate=s==='SO₄²⁻';
    const sites=sulfate?[[0,-18],[-18,6],[17,8],[0,13]]:[[0,-18],[-16,9],[16,9]];
    sites.forEach(([x,y])=>bond(0,0,x,y));ball(0,0,9,sulfate?'S':s==='NO₃⁻'?'N':'C');
    sites.forEach(([x,y])=>ball(x,y,8,'O'));if(s==='HCO₃⁻')ball(26,14,5,'H');
  }else if(s==='CH₃COOH'||s==='CH₃COO⁻'){
    bond(-11,0,6,0);bond(6,0,17,-13);bond(6,0,17,13);
    ball(-11,0,10,'C');ball(6,0,9,'C');
    for(const [x,y] of [[-19,-10],[-21,7],[-8,11]])ball(x,y,5,'H');
    ball(17,-13,8,'O');ball(17,13,8,'O');
    if(s==='CH₃COOH')ball(27,10,5,'H');
  }else if(s==='C₆H₈O₆'||s==='C₆H₆O₆'){
    // Lactone ring and side chain. Oxidation removes the two enediol hydrogens.
    const sites=[[-8,0],[0,-13],[15,-10],[17,5],[2,11],[-21,-6],[-34,2],[24,-22],[31,11],[-1,25],[-20,-21],[-35,17]];
    for(const [a,b] of [[0,1],[1,2],[2,3],[3,4],[4,0],[0,5],[5,6],[2,7],[3,8],[4,9],[5,10],[6,11]])bond(...sites[a],...sites[b]);
    sites.forEach(([x,y],i)=>ball(x,y,7,i===1||i>6?'O':'C'));
    for(const [x,y] of [[-8,9],[-21,4],[-35,-7],[-39,-5],[-29,-21],[-27,21]])ball(x,y,4,'H');
    if(s==='C₆H₈O₆'){ball(38,6,4,'H');ball(6,30,4,'H')}
  }else if(s==='I₂'){bond(-10,0,10,0);ball(-10,0,12,'I');ball(10,0,12,'I');}
  else if(/↓|\(тв\.\)/.test(s)){
    const element=s.match(/[A-Z][a-z]?/)[0];
    const metal=/^(Fe|Cu|Zn|Ag)\(/.test(s);
    g.append(svg('rect',{x:-30,y:-23,width:60,height:46,rx:6,fill:'#2b3746',stroke:'#c3a97a','stroke-width':1.5}));
    if(metal)ball(0,0,15,element);
    else{
      ball(-19,0,8,element);
      if(s.includes('CO₃')){
        if(s.startsWith('Na₂'))ball(21,0,8,'Na');
        const x=s.startsWith('Na₂')?0:5;
        ball(x,0,5,'C');ball(x,-9,5,'O');ball(x-8,5,5,'O');ball(x+8,5,5,'O');
        if(s.includes('HCO'))ball(x+14,8,3,'H');
      }else if(s.includes('(OH)₂')){
        for(const x of [-1,17]){ball(x,0,7,'O');ball(x+6,-5,4,'H')}
      }else ball(3,0,9,'O');
    }
  }else if(/^[A-Z][a-z]?[²³]?[⁻⁺]$/.test(s)){
    ball(0,0,17,s.match(/^[A-Z][a-z]?/)[0]);
    const charge=(s.includes('²')?'2':'')+(s.endsWith('⁺')?'+':'−');
    g.append(svg('text',{x:0,y:5,fill:'#131e2f','text-anchor':'middle','font-size':15,'font-weight':700},charge));
  }else throw Error('Нет модели частицы '+s);
  return g;
}

export function particleView(forms,label){
  const width=400,step=width/forms.length,prefix='cl-atom-'+(++sequence)+'-';
  const panel=svg('svg',{viewBox:'0 0 400 112',role:'img','aria-label':label+' · '+forms.join(', '),class:'cl-particle-canvas'});
  const defs=svg('defs');
  for(const [atom,color] of Object.entries(colors)){
    const gradient=svg('radialGradient',{id:prefix+atom,cx:'.32',cy:'.27',r:'.78'});
    for(const [offset,c] of [[0,'#fff'],[.39,color],[.72,color],[1,'#243047']])gradient.append(svg('stop',{offset,'stop-color':c}));
    defs.append(gradient);
  }
  panel.append(defs);
  forms.forEach((f,i)=>{
    const x=(i+.5)*step, pair=f.startsWith('2'),solid=f.includes('(тв.)');
    const scale=pair&&solid?1:pair?(f.includes('HCO') ? .78 : .95):(forms.length>3?1:1.12);
    for(const direction of pair?[-1,1]:[0]){
      const g=glyph(f,prefix);
      g.setAttribute('transform','translate('+(x+direction*(solid?36:19))+' '+(44+direction*(solid?0:11))+') scale('+scale+')');
      panel.append(g);
    }
    panel.append(svg('text',{x,y:99,fill:'#d7e8ee','text-anchor':'middle','font-family':'system-ui','font-size':forms.length>3?16:18},f));
  });
  return panel;
}
