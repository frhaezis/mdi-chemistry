import {laguerre,radialDistribution} from './physics-radial.js';
import {svg, node, append} from './explorer-ui.js';

const cold='#a2dffa', warm='#ffc896', soft='#bca2fc', paper='#e5e3f7', steel='#77859a';
const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2});
const line=(x1,y1,x2,y2,stroke,w=1)=>svg('line',{x1,y1,x2,y2,stroke,'stroke-width':w});
const text=(x,y,value,color=paper,anchor='start')=>svg('text',{x,y,fill:color,'text-anchor':anchor,'font-size':15},value);
const path=(d,stroke,w=1,extra={})=>svg('path',{d,fill:'none',stroke,'stroke-width':w,...extra});
const rect=(x,y,width,height,fill,extra={})=>svg('rect',{x,y,width,height,fill,...extra});
const figure=(label)=>svg('svg',{viewBox:'0 0 480 245',role:'img','aria-label':label});
const control=(name,fn)=>{const b=node('button','pe-control',name);b.type='button';b.onclick=fn;return b;};
const shell=()=>node('div','pe-experiment');
const gasIds=['matter-isotherm','matter-isobar','matter-isochore','matter-molar-volume','matter-rms-speed'];

function createGas(m) {
  const box=shell(), panel=figure('Сосуд с газом, подвижный поршень и датчики');
  const chamber=svg('g'), probes=svg('g'), gas=svg('g');
  const defs=svg('defs');
  function finish(id,stops){
    const gradient=svg('linearGradient',{id,x1:'0%',x2:'0%',y1:'0%',y2:'100%'});
    for(const [offset,color] of stops)gradient.append(svg('stop',{offset,'stop-color':color}));
    defs.append(gradient);return 'url(#'+id+')';
  }
  const cylinder=finish('pe-cylinder',[[0,'#2c3b52'],['18%','#172939'],['53%','#112137'],['87%','#203449'],['100%','#33485b']]);
  const metal=finish('pe-piston',[[0,'#a8b7c8'],['16%','#e0e2e5'],['32%','#788799'],['82%','#536473'],['100%','#b5bfc7']]);
  const chrome=finish('pe-rod',[[0,'#566878'],['33%','#d2d7da'],['70%','#83919e'],['100%','#424d5e']]);
  panel.append(defs);
  const density=m.id==='matter-molar-volume', fixed=m.id==='matter-isochore'||m.id==='matter-rms-speed';
  const face=rect(0,49,9,119,metal,{rx:2,stroke:'#e9eef4'}), rod=rect(0,103,10,9,chrome);
  panel.append(rect(0,0,480,245,'#101728',{rx:9}),chamber);
  chamber.append(rect(29,48,400,123,'#111a30'),rect(30,49,398,117,cylinder),
    path('M430 45H27V174H430','#535d75',5),rod,gas,face,probes);
  for(const yy of [46,173])chamber.append(line(26,yy,432,yy,'#a0adb9',1));
  for(const yy of [55,165])chamber.append(svg('circle',{cx:27,cy:yy,r:3,fill:'#a2acb8'}));
  const strip=append(node('div','pe-controls'));
  let x=m.start,v=m.calculate(x),wall=0,temp=300,elapsed=0,last=null,raf=0,live=true;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let playing=!reduced,visible=true;
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=null;if(visible)start();else{cancelAnimationFrame(raf);raf=0;}});
  observer.observe(box);
  const btn=control('',()=>{playing=!playing;syncButton();if(playing)start();else{cancelAnimationFrame(raf);raf=0;last=null;}});
  function syncButton(){btn.textContent=playing?'Пауза':'Показать движение';btn.setAttribute('aria-pressed',String(playing));}
  syncButton();strip.append(btn);
  box.append(panel,strip,node('p','pe-caption','Точки представляют выборку молекул; вспышка у стенки отмечает упругое столкновение. Пропорции движения показаны в замедлении. При высоком давлении и вблизи конденсации модель идеального газа теряет точность.'));
  const particles=Array.from({length:42},(_,i)=>{
    const particle=svg('circle',{r:i%6===0?2.45:1.75,fill:i%6===0?warm:cold});
    const angle=i*2.39996323+0.37;
    const item={particle,fx:(i*53%97+.5)/97,fy:(i*31%89+.5)/89,vx:Math.cos(angle)*(33+i%7*4),vy:Math.sin(angle)*(33+i%7*4)};
    gas.append(particle);return item;
  });
  const bounce=u=>1-Math.abs((u%2+2)%2-1);
  function paintParticles(){
    const left=34,top=53,h=111,w=wall-left-3;
    particles.forEach((p,i)=>{
      const count=density?Math.max(2,Math.round(42*x/m.max)):32;
      p.particle.style.display=i<count?'':'none';
      if(i>=count)return;
      const bx=bounce(p.fx+elapsed*p.vx/w),by=bounce(p.fy+elapsed*p.vy/h);
      p.particle.setAttribute('cx',left+bx*w);p.particle.setAttribute('cy',top+by*h);
      p.particle.setAttribute('fill',Math.min(bx*w,(1-bx)*w,by*h,(1-by)*h)<3.5?'#fff5b9':i%6===0?warm:cold);
    });
  }
  function frame(ts){
    raf=0;if(!live||!playing||!box.isConnected)return;
    if(document.querySelector('.discovery-sheet[open]')){last=null;start();return;}
    elapsed+=last===null?0:Math.min((ts-last)/1000,.06)*Math.sqrt(temp/300);
    last=ts;paintParticles();start();
  }
  function start(){if(!raf&&playing&&live&&visible)raf=requestAnimationFrame(frame);}
  function update(input,output){
    x=input;v=output;
    temp=m.id==='matter-rms-speed'||m.id==='matter-isobar'?x:m.id==='matter-isochore'?x+273:300;
    const volume=fixed?null:v;
    const p=m.id==='matter-isotherm'?x:m.id==='matter-isochore'?v:density?100:null;
    const maxVol=fixed?null:Math.max(m.calculate(m.min),m.calculate(m.max));
    wall=fixed?355:30+355*volume/maxVol;
    face.setAttribute('x',wall);rod.setAttribute('x',wall+6);rod.setAttribute('width',430-wall);
    const reading = m.id==='matter-rms-speed'?'vкв = '+fmt(v)+' м/с':fixed?'V = const':'V = '+fmt(v)+' л';
    const temperature=m.id==='matter-isotherm'?'T = const':'T = '+fmt(temp)+' К';
    probes.replaceChildren(text(28,29,fixed?'Жёсткий сосуд':'Газовый цилиндр'),text(447,29,temperature,warm,'end'),
      line(30,188,430,188,steel),text(30,225,reading,cold),
      text(447,225,p===null?(m.id==='matter-isobar'?'p = const':'N = const'):'p = '+fmt(p)+' кПа',soft,'end'));
    for(let i=0;i<=40;i++)probes.append(line(30+i*10,188,30+i*10,i%5===0?197:192,steel));
    if(!fixed)probes.append(path('M'+wall+' 177 l-3 6 h6 Z',warm,1,{fill:warm}));
    paintParticles();start();
  }
  return {element:box,update,dispose(){live=false;observer.disconnect();cancelAnimationFrame(raf);}};
}

function createCoil(){
  const box=shell(),panel=figure('Витки катушки, замкнутые линии магнитного поля и направление тока');
  box.append(panel,node('p','pe-caption','Стрелки показывают направление B. Крест обозначает ток от наблюдателя, точка — к наблюдателю. Густота линий условно передаёт силу поля. Расчёт верен при постоянной индуктивности; насыщение сердечника выходит за рамки опыта.'));
  function update(i,w){
    const sign=Math.sign(i),frac=Math.abs(i)/4;
    panel.replaceChildren(rect(0,0,480,245,'#111626',{rx:8}),text(18,25,'Катушка без сердечника'),text(460,25,'W = '+fmt(w)+' Дж',warm,'end'));
    // Meridional section through the coil. Draw both the interior and the
    // exterior return path as a single closed field line.
    if(sign){
      const count=1+Math.ceil(frac*3);
      for(const side of [-1,1]) for(let n=0;n<count;n++){
        const inner=118+side*(4+(count-1-n)*5),outer=118+side*(39+n*10);
        const bend=50+n*11;
        panel.append(path('M145 '+inner+' Q240 '+inner+' 335 '+inner+
          ' C'+(335+bend)+' '+inner+' '+(335+bend)+' '+outer+' 325 '+outer+
          ' Q240 '+(outer+side*7)+' 155 '+outer+' C'+(145-bend)+' '+outer+' '+(145-bend)+' '+inner+' 145 '+inner+' Z',soft,1.3,{opacity:.43+frac*.49}));
        if(n===count-1){
          const ay=outer+side*3.5;
          panel.append(path('M'+(244+sign*5)+' '+(ay-3)+' l'+(-sign*6)+' 3 l'+(sign*6)+' 3',soft,2));
        }
      }
      panel.append(line(205,118,276,118,cold,2.4),path(sign>0?'M268 113l8 5-8 5':'M213 113l-8 5 8 5',cold,2.4));
    }
    for(let t=0;t<11;t++){
      const cx=150+t*18;
      panel.append(path('M'+cx+' 82 C'+(cx+11)+' 82 '+(cx+16)+' 151 '+(cx+8)+' 152', '#b07d62',3.3,{opacity:.7}));
      for(const [cy,dir] of [[83,sign],[152,-sign]]){
        panel.append(svg('circle',{cx,cy,r:5.8,stroke:'#ffd3a6',fill:'#6f4939','stroke-width':1.4}));
        if(dir>0)panel.append(svg('circle',{cx,cy,r:2,fill:'#fff1d2'}));
        if(dir<0)panel.append(path('M'+(cx-2.2)+' '+(cy-2.2)+'l4.4 4.4m0 -4.4l-4.4 4.4','#fff1d2',1.25));
      }
    }
    panel.append(text(20,224,sign?'I = '+fmt(i)+' А':'I = 0 А',warm),
      text(460,224,sign?(sign>0?'Поле внутри направлено вправо':'Поле внутри направлено влево'):'Поле катушки равно нулю',cold,'end'));
  }
  return {element:box,update};
}

function createOrbital(){
  const box=shell(),canvas=node('canvas','pe-cloud'), controls=node('div','pe-controls');
  // Hydrogenic eigenstates with magnetic quantum number zero in an xz slice.
  canvas.width=480;canvas.height=266;canvas.setAttribute('role','img');
  const chooser=node('select');chooser.setAttribute('aria-label','Форма орбитали');
  let n=1,l=0,phase=true;
  const key=node('p','pe-caption');
  const colors=control('',()=>{phase=!phase;paint();});
  chooser.onchange=()=>{l=Number(chooser.value);paint();};
  controls.append(append(node('label'),node('span','','Орбиталь'),chooser),colors);
  const insight=node('p','pe-caption'),radius=node('input'),readout=node('output','pe-caption'),options=node('div','pe-controls');
  radius.type='range';radius.min=0;radius.step='any';radius.setAttribute('aria-label','Радиус сферы в радиусах Бора');
  radius.oninput=()=>probe(+radius.value);
  const plot=svg('svg',{viewBox:'0 0 480 126',role:'img','aria-label':'Радиальная плотность вероятности по расстоянию от ядра'});
  const dot=svg('circle',{r:5,fill:warm}),guide=line(0,30,0,94,warm,1.3);
  let base,distribution,scale,r0=1;
  function probe(r){
    r0=Math.min(distribution.limit,r);
    radius.value=r0;
    const ctx=canvas.getContext('2d');
    ctx.putImageData(base,0,0);
    ctx.save();ctx.setLineDash([4,3]);ctx.strokeStyle='#8ff3df';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.arc(240,133,r0*scale,0,2*Math.PI);ctx.stroke();ctx.restore();
    const x=22+436*r0/distribution.limit,y=94-60*distribution.density(r0)/distribution.peak;
    dot.setAttribute('cx',x);dot.setAttribute('cy',y);
    for(const k of ['x1','x2'])guide.setAttribute(k,x);
    readout.textContent='r = '+fmt(r0)+' a₀ · внутри сферы ≈ '+fmt(100*distribution.inside(r0))+' %';
    radius.setAttribute('aria-valuetext',readout.textContent);
    const atNode=distribution.nodes.some(x=>Math.abs(r0-x)<1e-5);
    insight.textContent=atNode?'На выбранной сфере плотность равна нулю. Внутри неё вероятность ненулевая — это площадь под графиком левее маркера.':
      r0===0?'При r = 0 площадь сферического слоя равна нулю. '+(l===0?'При этом плотность в самом центре ненулевая.':'Для этой орбитали плотность в центре тоже равна нулю.'):
      n===1?'Для 1s плотность в точке максимальна у ядра, а максимум P(r) приходится на a₀.':
      'Максимум P(r) при r ≈ '+fmt(distribution.mode)+' a₀. '+(distribution.nodes.length?'Проверь, где график касается нуля между пиками.':'Между ядром и краем рисунка радиальных узлов нет.');
  }
  function profile(){
    const d=distribution=radialDistribution(n,l);
    radius.max=d.limit;
    const curve=Array.from({length:873},(_,i)=>(i?'L':'M')+(22+i/2)+' '+(94-60*d.density(i*d.limit/872)/d.peak)).join('');
    plot.replaceChildren(text(22,20,'Вероятность на единицу радиуса',paper),text(458,20,'P(r)',warm,'end'),
      path(curve+' L458 94 H22 Z',soft,0,{fill:'#a482ec33'}),path(curve,soft,2.4),
      line(22,94,458,94,steel,1),text(22,116,'0'),text(458,116,fmt(d.limit)+' a₀',paper,'end'),guide,dot);
    plot.querySelectorAll('text').forEach(t=>t.setAttribute('font-size',19));
    options.replaceChildren(control('Ядро',()=>probe(0)),control('Максимум P(r)',()=>probe(d.mode)));
    d.nodes.forEach((value,i)=>{
      const x=22+436*value/d.limit;
      plot.insertBefore(svg('circle',{cx:x,cy:94,r:3,fill:'#8ff3df'}),guide);
      options.append(control('Узел '+(i+1),()=>probe(value)));
    });
    probe(r0);
  }
  box.append(canvas,controls,plot,append(node('label','pe-probe'),readout,radius),options,
    insight,node('p','pe-caption','Пунктир показывает сечение сферы радиуса r. График сравнивает тонкие сферические слои одной толщины. Чем дальше от ядра, тем больше площадь слоя.'),key,node('p','pe-caption','Сечение xz для атома водорода, m = 0. Яркость кодирует плотность вероятности с нелинейным контрастом. Энергия ионизации зависит от n. Форма при том же n может различаться. Для многоэлектронных атомов эта формула энергии уже недостаточна.'));
  function paint(){
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const W=canvas.width,H=canvas.height,cx=W/2,cy=H/2;
    scale=H/(2*(2.45*n*n+1)); // pixels per Bohr radius
    const values=new Float32Array(W*H);let peak=0;
    for(let b=0;b<H;b++)for(let a=0;a<W;a++){
      const xx=(a-cx+.5)/scale,z=(cy-b-.5)/scale,r=Math.hypot(xx,z),rho=2*r/n;
      const cos=r===0?0:z/r;
      const angular=l===0?1:l===1?cos:(3*cos*cos-1)/2;
      const psi=Math.exp(-rho/2)*rho**l*laguerre(n-l-1,2*l+1,rho)*angular;
      values[b*W+a]=psi;peak=Math.max(peak,Math.abs(psi));
    }
    const pixels=ctx.createImageData(W,H);
    for(let j=0;j<values.length;j++){
      const psi=values[j],v=Math.abs(psi)/peak;
      const bright=Math.log1p(600*v*v)/Math.log(601);
      const color=phase&&psi<0?[244,178,109]:[155,150,253];
      [14,19,36].forEach((base,c)=>pixels.data[j*4+c]=base+(color[c]-base)*bright);
      pixels.data[j*4+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    ctx.font='18px system-ui';ctx.fillStyle='#eee9ff';
    const state=n+['s','p_z','d_z²'][l];
    ctx.fillText(state+' · сечение',14,22);
    ctx.fillText('z ↑',W-40,22);
    // Always use a round labelled value for the scale bar.
    const bar=n*n;ctx.strokeStyle='#c9d0e6';ctx.beginPath();
    ctx.moveTo(15,H-20);ctx.lineTo(15+bar*scale,H-20);ctx.stroke();ctx.fillText(bar+' a₀',15,H-29);
    base=ctx.getImageData(0,0,W,H);profile();
    canvas.setAttribute('aria-label',state+': радиальных узлов '+(n-l-1)+', угловых узлов '+l);
    colors.textContent='Различать знаки ψ';colors.setAttribute('aria-pressed',String(phase));
    key.textContent=(phase?'Фиолетовый и янтарный обозначают противоположные знаки волновой функции. ':'Одноцветная карта плотности |ψ|². ')+
      'Радиальных узлов: '+(n-l-1)+', угловых: '+l+'. В узлах плотность равна нулю. a₀ — радиус Бора.';
  }
  function update(value){
    const next=Math.round(value);
    if(next!==n||!chooser.options.length){
      n=next;l=Math.min(l,n-1);
      chooser.replaceChildren(...['s','p (ось z)','d (ось z²)'].slice(0,Math.min(n,3)).map((s,i)=>new Option(n+s,i)));
      chooser.value=l;
    }
    paint();
  }
  return {element:box,update};
}

export function createExperiment(model){
  if(gasIds.includes(model.id))return createGas(model);
  if(model.id==='field-coil')return createCoil();
  if(model.id==='quantum-hydrogen-ionization')return createOrbital();
  return null;
}
