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
  const n = shape('svg',{viewBox:'0 0 300 270',role:'img','aria-label':`Ядро +${z}. Электроны по уровням: ${shells.join(', ')}.`});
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
  n.append(shape('text',{x:cx,y:cy+4,'text-anchor':'middle',fill:'#e5efff','font-size':z>99?13:15},`+${z}`));
  return n;
}
// Hydrogen-like orbitals: rho = 2r/(n a₀) for hydrogen. The omitted
// normalisation cancels in both the probability sampler and the slice.
const radialModels=new Map();
export function orbitalRadial(n,l){
  const key=n+l;
  if(radialModels.has(key))return radialModels.get(key);
  const ell='spdf'.indexOf(l), order=n-ell-1, alpha=2*ell+1;
  function amplitude(rho){
    let prev=1, poly=1+alpha-rho;
    for(let i=2;i<=order;i++){
      const next=((2*i-1+alpha-rho)*poly-(i-1+alpha)*prev)/i;
      prev=poly;poly=next;
    }
    return Math.exp(-rho/2)*rho**ell*(order?poly:1);
  }
  const cdf=new Float64Array(2049), step=(4*n+28)/(cdf.length-1), nodes=[];
  for(let i=1;i<cdf.length;i++){
    const r=(i-.5)*step, a=amplitude(r);
    cdf[i]=cdf[i-1]+(r*a)**2;
    const left=(i-1)*step, right=i*step;
    const aLeft=amplitude(left), aRight=amplitude(right);
    if(aLeft*aRight<0)nodes.push(left+step*Math.abs(aLeft)/(Math.abs(aLeft)+Math.abs(aRight)));
  }
  function quantile(p){
    const target=p*cdf.at(-1);
    let lo=0,hi=cdf.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(cdf[mid]<target)lo=mid;else hi=mid}
    return step*(lo+(target-cdf[lo])/(cdf[hi]-cdf[lo]));
  }
  const model={amplitude,quantile,nodes,extent:quantile(.985)};
  radialModels.set(key,model);
  return model;
}

function orbitalSamples(radial,angular,count,seed){
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return ((seed>>>0)+.5)/4294967296};
  const points=[[],[]];
  for(let accepted=0;accepted<count;){
    const z=2*rand()-1,a=2*Math.PI*rand(),q=Math.sqrt(1-z*z),x=q*Math.cos(a),y=q*Math.sin(a);
    const f=angular(x,y,z);
    if(rand()>f*f)continue;
    const rho=radial.quantile(rand()*.985), r=rho/radial.extent;
    points[+(f*radial.amplitude(rho)<0)].push([x*r,y*r,z*r]);
    accepted++;
  }
  return points;
}

const phaseHeat=[
  [[12,10,26],[69,35,135],[35,152,221],[176,247,255],[249,255,255]],
  [[12,10,26],[104,33,121],[239,89,61],[255,191,70],[255,249,216]]
];
const heatLut=phaseHeat.map(stops=>Array.from({length:256},(_,i)=>{
  const t=i/255*(stops.length-1),j=Math.min(stops.length-2,Math.floor(t));
  return stops[j].map((c,k)=>Math.round(c+(stops[j+1][k]-c)*(t-j)));
}));

// The radial solver uses rho=2r/(n·a₀). Convert its visible envelope back
// to the same units before comparing different orbitals.
export const orbitalExtent=(n,l)=>n*orbitalRadial(n,l).extent/2;

const angularNorms=new Map();
function meanAngularSquare(l,i){
  const key=l+i;
  if(!angularNorms.has(key)){
    const angular=glyphs[l][i][1];
    angularNorms.set(key,sphereDirections.reduce((sum,dir)=>sum+angular(...dir)**2,0)/sphereDirections.length);
  }
  return angularNorms.get(key);
}
export function orbitalCloud(canvas,n,l,index,electrons=0){
  const ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height, cx=w/2, cy=h/2;
  const image=ctx.createImageData(w,h), frameRadius=Math.min(w,h)*.43;
  const radial=orbitalRadial(n,l), total=index===null;
  const orbitals=glyphs[l];
  let angular,points;
  if(total){
    // Add occupied densities, not wave functions. Different angular
    // polynomials have different norms even within the same subshell.
    const filled=orbitals.map(([,f],i)=>{
      const count=Number(i<electrons)+Number(i+orbitals.length<electrons);
      return {f,count,weight:count/meanAngularSquare(l,i),seed:341021+1103*i};
    }).filter(o=>o.count);
    const norm=filled.reduce((sum,o)=>sum+o.weight,0);
    angular=(x,y,z)=>{
      let sum=0;
      for(const {f,weight} of filled)sum+=weight*f(x,y,z)**2;
      return Math.sqrt(sum/norm);
    };
    points=[filled.flatMap(o=>orbitalSamples(radial,o.f,Math.round(14500*o.count/electrons),o.seed).flat())];
  }else{
    angular=orbitals[index][1];
    points=orbitalSamples(radial,angular,14500,341021);
  }
  const colors=[[107,220,255],[255,173,113]];
  const density=new Float32Array(w*h);
  let peak=0;
  // Upper bound for the slice brightness, independent of how it is rotated.
  for(let i=0;i<512;i++)peak=Math.max(peak,Math.abs(radial.amplitude(i*radial.extent/512)));
  return (yaw=.62,pitch=.38,slice=false,scale=1)=>{
    const radius=frameRadius*scale;
    const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const project=(x,y,z)=>[cx+x*c-y*s,cy-(sp*(x*s+y*c)+cp*z)];
    ctx.clearRect(0,0,w,h);
    if(slice){
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const u=(x+.5-cx)/radius, v=(cy-y-.5)/radius, r=Math.hypot(u,v);
        const f=r===0?(l==='s'?1:0):angular((u*c+v*sp*s)/r,(-u*s+v*sp*c)/r,v*cp/r);
        const radialValue=radial.amplitude(r*radial.extent)/peak;
        density[y*w+x]=f*(total?Math.abs(radialValue):radialValue);
      }
      for(let i=0;i<density.length;i++){
        const a=density[i], j=i*4;
        // |ψ|² drives brightness. Compress the dynamic range for teaching.
        const level=Math.round(255*Math.min(1,1.3*(a*a)**.23));
        const color=heatLut[+(a<0)][level];
        image.data[j]=color[0];image.data[j+1]=color[1];image.data[j+2]=color[2];image.data[j+3]=255;
      }
      ctx.putImageData(image,0,0);
      if(radial.nodes.length){
        ctx.strokeStyle='#dfecfc70';ctx.lineWidth=1;ctx.setLineDash([4,5]);
        for(const node of radial.nodes){
          ctx.beginPath();ctx.arc(cx,cy,node/radial.extent*radius,0,Math.PI*2);ctx.stroke();
        }
        ctx.setLineDash([]);
      }
    }else{
      for(const [i,group] of points.entries()){
        ctx.fillStyle=`rgba(${colors[i].join(',')},.23)`;
        for(const [x,y,z] of group){
          const u=cx+radius*(x*c-y*s),v=cy-radius*(sp*(x*s+y*c)+cp*z);
          ctx.fillRect(u,v,1.7,1.7);
        }
      }
    }
    ctx.strokeStyle='#a5bbd956';ctx.fillStyle='#becee3';ctx.font='16px system-ui';
    for(const [name,x,y,z] of [['x',1,0,0],['y',0,1,0],['z',0,0,1]]){
      const [a,b]=project(x*frameRadius,y*frameRadius,z*frameRadius),[d,e]=project(-x*frameRadius,-y*frameRadius,-z*frameRadius);
      if(Math.hypot(a-cx,b-cy)<16)continue;
      ctx.beginPath();ctx.moveTo(d,e);ctx.lineTo(a,b);ctx.stroke();
      ctx.fillText(name,a+(a>=cx?5:-14),b+(b>=cy?14:-4));
    }
    ctx.fillStyle='#edf6ff';ctx.beginPath();ctx.arc(cx,cy,2.1,0,2*Math.PI);ctx.fill();
  };
}

// Distinct radii and colors keep the principal levels legible when superposed.
// This is an illustration of occupied shapes, not a total density calculation.
const shellColors=['#f9da8d','#68f3c1','#56cfff','#aa9bff','#f39bd7','#ffab85','#dce9ff'];
const lobeCache=new Map();
const sphereDirections=Array.from({length:650},(_,i)=>{
  const z=1-2*(i+.5)/650,r=Math.sqrt(1-z*z),phi=i*2.39996323;
  return [r*Math.cos(phi),r*Math.sin(phi),z];
});
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function lobeShapes(l,i){
  const key=l+i;
  if(lobeCache.has(key))return lobeCache.get(key);
  const amplitude=glyphs[l][i][1];
  const samples=sphereDirections.map(dir=>({dir,value:amplitude(...dir)}))
    .sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
  const peak=Math.abs(samples[0].value),lobes=[];
  const keep={p:2,d:i===4?2:4,f:[2,4,4,8,8,6,6][i]}[l];
  for(const sample of samples){
    if(Math.abs(sample.value)<peak*.63||lobes.length===keep)break;
    if(lobes.every(({dir})=>dot(dir,sample.dir)<.58))lobes.push({...sample,points:[[0,0,0]]});
  }
  for(const {dir,value} of samples){
    const candidate=lobes.filter(lobe=>value*lobe.value>0)
      .reduce((a,b)=>!a||dot(b.dir,dir)>dot(a.dir,dir)?b:a,null);
    if(!candidate||dot(candidate.dir,dir)<.30)continue;
    const r=(Math.abs(value)/peak)**.66;
    candidate.points.push(dir.map(c=>c*r));
  }
  lobeCache.set(key,lobes);
  return lobes;
}
function convexOutline(points){
  const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function half(list){
    const hull=[];
    for(const p of list){
      while(hull.length>1&&turn(hull.at(-2),hull.at(-1),p)<=0)hull.pop();
      hull.push(p);
    }
    hull.pop();return hull;
  }
  return half(sorted).concat(half(sorted.reverse()));
}
export function atomCloudModel(canvas,z,orbitals){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,cx=w/2,cy=h/2;
  const maxN=Math.max(...orbitals.map(([n])=>n));
  const size=n=>Math.min(w,h)*.43*(.27+.73*(n-.4)/(maxN-.4));
  const layers=orbitals.map(([n,l,k],order)=>{
    const count=Math.min(k,glyphs[l].length);
    return {n,l,order,id:n+l,ring:l==='d'&&count===5,
      lobes:l==='s'?[]:Array.from({length:count},(_,i)=>lobeShapes(l,i)).flat()};
  }).sort((a,b)=>b.n-a.n||('spdf'.indexOf(b.l)-'spdf'.indexOf(a.l)));
  return (yaw=.62,pitch=.38,{cut=false,active='',innerOnly=false,zoom=1}={})=>{
    const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const depth=([x,y,z])=>-(x*s+y*c)*cp+z*sp;
    const projected=([x,y,z],r)=>[cx+r*(x*c-y*s),cy-r*(sp*(x*s+y*c)+cp*z)];
    ctx.clearRect(0,0,w,h);
    const selected=layers.find(layer=>layer.id===active);
    const others=layers.filter(layer=>layer!==selected&&(!innerOnly||!selected||layer.order<selected.order));
    for(const layer of selected?[...others,selected]:others){
      const {n,l,ring,lobes}=layer;
      const scale=size(n)*zoom, color=layer===selected?'#ffdf95':shellColors[n-1];
      ctx.globalAlpha=selected&&layer!==selected ? .22 : 1;
      ctx.strokeStyle=color+'8a';ctx.lineWidth=1;
      if(l==='s'){
        const r=scale*.64,glow=ctx.createRadialGradient(cx-r*.27,cy-r*.28,0,cx,cy,r);
        glow.addColorStop(0,color+(cut?'2c':'77'));glow.addColorStop(.72,color+(cut?'12':'37'));glow.addColorStop(1,color+'0c');
        ctx.fillStyle=glow;ctx.beginPath();
        ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      if(ring){
        // The d(z²) orbital also has an equatorial torus, not just two lobes.
        ctx.strokeStyle=color+'64';ctx.lineWidth=scale*.075;ctx.lineCap='round';
        ctx.beginPath();
        const half=cut?(sp>=0?Math.PI:0):0;
        ctx.ellipse(cx,cy,scale*.42,Math.max(scale*.025,Math.abs(sp)*scale*.42),0,half,half+(cut?Math.PI:2*Math.PI));
        ctx.stroke();ctx.lineWidth=1;ctx.strokeStyle=color+'8a';
      }
      for(const {dir,points} of [...lobes].sort((a,b)=>depth(a.dir)-depth(b.dir))){
        if(cut&&depth(dir)>0)continue;
        const outline=convexOutline(points.map(p=>projected(p,scale)));
        if(outline.length<3)continue;
        const [px,py]=projected(dir,scale*.64);
        const gloss=ctx.createRadialGradient(px,py,0,px,py,scale*.66);
        gloss.addColorStop(0,color+'70');gloss.addColorStop(1,color+'18');
        ctx.fillStyle=gloss;ctx.beginPath();ctx.moveTo(...outline[0]);
        for(const pt of outline.slice(1))ctx.lineTo(...pt);
        ctx.closePath();ctx.fill();ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    const r=18,core=ctx.createRadialGradient(cx-5,cy-5,1,cx,cy,r);
    core.addColorStop(0,'#ffe9d0');core.addColorStop(.32,'#f99e79');core.addColorStop(1,'#763351');
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffc6a4';ctx.stroke();
    ctx.fillStyle='#fff7e9';ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(`+${z}`,cx,cy);
  };
}

// Face-centred sphere packing for illustration, not a physical nuclear model.
const nucleonSites=[];
for(let x=-8;x<=8;x++)for(let y=-8;y<=8;y++)for(let z=-8;z<=8;z++){
  if((x+y+z)%2===0)nucleonSites.push([x,y,z,x*x+y*y+z*z]);
}
nucleonSites.sort((a,b)=>a[3]-b[3]);

export function nucleusModel(canvas, z, a){
  const sites=nucleonSites.slice(0,a);
  const mean=[0,1,2].map(j=>sites.reduce((sum,p)=>sum+p[j],0)/a);
  let seed=(z*1129+a*563)|0;
  const types=sites.map((_,i)=>i<z);
  for(let i=types.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)|0;
    const j=(seed>>>0)%(i+1);
    [types[i],types[j]]=[types[j],types[i]];
  }
  const extent=Math.max(0,...sites.map(([x,y,d])=>Math.hypot(x-mean[0],y-mean[1],d-mean[2])));
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
  const scale=Math.min(56,Math.min(w,h)*.42/(extent+.75)), radius=scale*.74;
  return (yaw=.35,pitch=.38)=>{
    const cy=Math.cos(yaw),sy=Math.sin(yaw);
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='rgba(2,8,18,.3)';ctx.beginPath();
    ctx.ellipse(w/2,h*.85,radius+extent*scale*.72,9,0,0,Math.PI*2);ctx.fill();
    const points=sites.map(([x,y,d],i)=>{
      x-=mean[0];y-=mean[1];d-=mean[2];
      const u=x*cy+d*sy,v=-x*sy+d*cy;
      return [u,y*Math.cos(pitch)-v*Math.sin(pitch),y*Math.sin(pitch)+v*Math.cos(pitch),types[i]];
    }).sort((a,b)=>a[2]-b[2]);
    for(const [u,v,,proton] of points){
      const x=w/2+u*scale,y=h*.48+v*scale;
      const grad=ctx.createRadialGradient(x-radius*.28,y-radius*.34,radius*.07,x,y,radius);
      grad.addColorStop(0,proton?'#ffe4df':'#ddfff3');
      grad.addColorStop(.55,proton?'#ff796f':'#65e0b5');
      grad.addColorStop(1,proton?'#9c354c':'#236e62');
      ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill();
      ctx.strokeStyle=proton?'#de6570':'#4aa28e';ctx.lineWidth=.85;ctx.stroke();
      if(proton){
        const mark=radius*.29;
        ctx.strokeStyle='#4f1934';ctx.lineWidth=Math.max(1.2,radius*.073);ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(x-mark,y);ctx.lineTo(x+mark,y);ctx.moveTo(x,y-mark);ctx.lineTo(x,y+mark);ctx.stroke();
      }
    }
  };
}
