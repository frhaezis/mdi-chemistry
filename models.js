const svg = 'http://www.w3.org/2000/svg';
const glyphs = {
  s: [['s', () => 1]],
  p: [['pₓ',(x)=>x],['pᵧ',(x,y)=>y],['p𝓏',(x,y,z)=>z]],
  d: [['dₓᵧ',(x,y)=>2*x*y],['dₓ𝓏',(x,y,z)=>2*x*z],['dᵧ𝓏',(x,y,z)=>2*y*z],['dₓ²₋ᵧ²',(x,y)=>x*x-y*y],['d𝓏²',(x,y,z)=>(3*z*z-1)/2]],
  f: [['f · 1',(x,y,z)=>z*(5*z*z-3)/2],['f · 2',(x,y,z)=>x*(5*z*z-1)/2],['f · 3',(x,y,z)=>y*(5*z*z-1)/2],['f · 4',(x,y,z)=>2.6*z*(x*x-y*y)],['f · 5',(x,y,z)=>5.2*x*y*z],['f · 6',(x,y)=>x*(x*x-3*y*y)],['f · 7',(x,y)=>y*(3*x*x-y*y)]]
};
export const shapes = Object.fromEntries(Object.entries(glyphs).map(([k,v])=>[k,v.map(x=>x[0])]));
export function atomFigure(z, shells) {
  const shape = (tag, attrs, value) => {
    const n = document.createElementNS(svg,tag);
    Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));
    if(value) n.textContent=value;
    return n;
  };
  const n = shape('svg',{viewBox:'0 0 300 270',role:'img','aria-label':`Ядро +${z}e. Электроны по уровням: ${shells.join(', ')}.`});
  const cx=126,cy=135;
  shells.forEach((v,i)=>{
    const r=26+(i+1)*88/shells.length;
    n.append(shape('circle',{cx,cy,r,fill:'none',stroke:'#50729c','stroke-width':1.25}));
    for(let d=0;d<v;d++){
      const a=2*Math.PI*d/v+i*.23-.9;
      n.append(shape('circle',{cx:cx+r*Math.cos(a),cy:cy+r*Math.sin(a),r:v>18?1.8:2.6,fill:'#a6cbff'}));
    }
    const tx=250, ty=135+(i-(shells.length-1)/2)*21;
    const px=cx+r*.94,py=cy+r*.342;
    n.append(shape('path',{d:`M ${px},${py} Q ${px+19},${py} ${tx-4},${ty-4}`,fill:'none',stroke:'#2d4d74','stroke-width':.8}));
    n.append(shape('text',{x:tx,y:ty,fill:'#c0d8ff','font-size':13},`${i+1} · ${v}e⁻`));
  });
  n.append(shape('circle',{cx,cy,r:24,fill:'#233f67',stroke:'#88b5f8'}));
  n.append(shape('text',{x:cx,y:cy+4,'text-anchor':'middle',fill:'#e5efff','font-size':z>99?13:15},`+${z}e`));
  return n;
}
export function drawCloud(canvas, l, index) {
  const ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height, cx=w/2, cy=h/2;
  let seed=341021;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
  const amplitude=glyphs[l][index][1];
  function project(x,y,z){return [cx+75*(.88*x-.475*y),cy-75*(.25*x+.46*y+.852*z)];}
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='#395471'; ctx.fillStyle='#a5bbd9'; ctx.font='15px system-ui';
  for(const [name,x,y,z] of [['x',1,0,0],['y',0,1,0],['z',0,0,1]]){
    const [a,b]=project(x*1.6,y*1.6,z*1.6), [c,d]=project(-x*1.6,-y*1.6,-z*1.6);
    ctx.beginPath();ctx.moveTo(c,d);ctx.lineTo(a,b);ctx.stroke();ctx.fillText(name,a+4,b+4);
  }
  for(let i=0,accepted=0;i<90000&&accepted<10500;i++){
    const z=2*rand()-1,a=2*Math.PI*rand(),q=Math.sqrt(1-z*z),x=q*Math.cos(a),y=q*Math.sin(a);
    const f=amplitude(x,y,z);
    if(rand()>f*f) continue;
    const r=.17+.27*(-Math.log(Math.max(1e-8,rand()*rand()*rand())));
    if(r>1.92) continue;
    const [px,py]=project(r*x,r*y,r*z);
    ctx.fillStyle=f>=0?'rgba(130,192,255,.16)':'rgba(230,150,253,.16)';
    ctx.fillRect(px,py,1.35,1.35); accepted++;
  }
  ctx.fillStyle='#fff';ctx.fillRect(cx-1,cy-1,2,2);
}
