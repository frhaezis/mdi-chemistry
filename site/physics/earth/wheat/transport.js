import {V,tau,el,box,hint,text,sub,range,select,switcher,readout,check,ink,note} from './widgets.js';
import {T,at,along,bundle,emit,protein,bilayer,pick,random} from './geometry.js';
import {peach,mint,rose,clamp,fmt} from './plot.js';
import {energy,ledger,protonBudget} from './photochemistry.js';

const steps=[
 ['ФСII · донорная сторона','Кластер Mn₄CaO₅ отдаёт электрон через тирозин TyrZ. Окисленный P680⁺ восстанавливается. До этого квант света создал разделённую пару зарядов.'],
 ['ФСII · акцепторы','Электрон возбуждённого центра через феофитин попадает к Qₐ и затем к Qᵦ. За два оборота у Qᵦ связаны два e⁻ и два H⁺ стромы.'],
 ['Пластохинол','Восстановленный переносчик PQH₂ диффундирует в мембране к участку Qₒ комплекса b₆f. При окислении два H⁺ выходят в люмен.'],
 ['Развилка Q-цикла','На каждом из двух оборотов один e⁻ идёт через центр Риске и цитохром f к пластоцианину. Другой проходит через гемы bₗ и bₕ к Qᵢ.'],
 ['Пластоцианин','В люмене подвижный белок с медью переносит по одному электрону к P700⁺. Новый квант энергии нужен для передачи к акцепторам ФСI.'],
 ['ФСI · железо и сера','После возбуждения P700 заряд переходит через A₀, филлохинон A₁ и кластеры Fₓ, Fₐ, Fᵦ к ферредоксину на стороне стромы.'],
 ['Ферредоксин и ФНР','Два восстановленных ферредоксина поочерёдно передают электроны на ФАД ферредоксин–НАДФ⁺-редуктазы. НАДФ⁺ + 2e⁻ + H⁺ → НАДФН.'],
 ['Возврат к PQ','От ферредоксина электроны возвращаются к пулу PQ. Показан один из вариантов циклического потока. b₆f и пластоцианин возвращают их к ФСI.']
];
export function electrons(api){
 const {config:c,panel,s}=api;
 const cfg=c.flow??={cycle:false,t:.09,branch:0,focus:false};
 if(api.context?.electron!=null){
  Object.assign(cfg,{cycle:false,t:(api.context.electron+.15)/7,branch:0,focus:false})
 }
 const q={
  Mn:V(-4.6,-1.37,.94),TyrZ:V(-4.47,-.74,1.08),P680:V(-4.27,-.29,1.08),Pheo:V(-3.85,.02,1.09),
  'Qₐ':V(-3.45,.42,1.09),'Qᵦ':V(-2.87,.52,.9),'PQH₂':V(-2.19,0,.98),'Qₒ':V(-.98,-.45,1.1),
  'Риске':V(-.31,-.85,1.22),'Cyt f':V(.46,-1.31,1.01),'Pc':V(1.46,-1.56,1.12),
  'bₗ':V(-.39,-.13,1.01),'bₕ':V(.23,.18,1.01),'Qᵢ':V(.8,.52,.82),P700:V(2.42,-.33,1.14),
  'A₀':V(2.9,.05,1.21),'A₁':V(3.21,.43,1.26),'Fₓ':V(3.6,.89,1.2),'Fₐ':V(3.43,1.34,.9),'Fᵦ':V(3.06,1.63,.88),
  Fd:V(2.5,2.14,.86),'ФАД':V(1.47,2.45,.88),'НАДФН':V(.19,2.77,.84),PQ:V(-1.85,.6,.87)
 };
 const high=['Qₒ','Риске','Cyt f','Pc'],low=['Qₒ','bₗ','bₕ','Qᵢ'];
 const routes=[['Mn','TyrZ','P680'],['P680','Pheo','Qₐ','Qᵦ'],['Qᵦ','PQH₂','Qₒ'],high,
  ['Pc','P700'],['P700','A₀','A₁','Fₓ','Fₐ','Fᵦ','Fd'],['Fd','ФАД','НАДФН'],['Fd','PQ','PQH₂','Qₒ']];
 const order=()=>cfg.cycle?[5,7,3,4]:[0,1,2,3,4,5,6];
 const domains=ink(s.group,950,2);
 function assemble(){
  const b=domains;b.begin();
  protein(b,'ps2',V(-4,0,0),.166,0,0,cfg.cycle?.27:1);
  protein(b,'b6f',V(-.24,0,0),.18,0,3);
  protein(b,'ps1',V(3.38,0,0),.184,0,5);
  for(let i=0;i<8;i++){
   const k=i*Math.PI/4;
   b.ball(V(1.36+.56*Math.cos(k),2.52+.32*Math.sin(k),.31),V(.29,.32,.32),cfg.cycle?0x474e59:0xb28adf,6)
  }
  b.end()
 }
 assemble();
 bundle(s.group,1900,b=>bilayer(b,14,.62,-.13,.19,[[-5.66,-2.61],[-1.42,.89],[1.97,4.76]]));
 const centers=bundle(s.group,250,b=>{
  for(const [name,v] of Object.entries(q)){
   const n=routes.findIndex(r=>r.includes(name));
   if(['Fₓ','Fₐ','Fᵦ','Риске'].includes(name)){
    for(let i=0;i<4;i++)b.ball(v.clone().add(V((i%2-.5)*.177,(Math.floor(i/2)-.5)*.177,0)),.088,i===1||i===2?0xa64f36:0xffcd61,n)
   }else if(!['PQH₂','Pc','Fd'].includes(name)){
    b.ball(v,.126,['P680','P700'].includes(name)?0xaef582:name==='Mn'?0xb798dc:0xf5c584,n)
   }
  }
  for(const name of low.slice(1))b.ball(q[name],.123,0xea9b7c,3)
 });
 const charge=emit(s.group,0x6cf8f5,.109),second=emit(s.group,0xf6bd8b,.089);
 const atoms=ink(s.group,230,2);
 let which=-1,phase,detail,marker,selected,track,lineBar;
 s.frame(13.45,8.8);
 const goals=()=>order();
 function draw(){
  const seq=goals(),scaled=Math.min(.999999,cfg.t)*seq.length,k=Math.floor(scaled),u=scaled-k;
  const i=seq[k];
  const highRoute=routes[i],route=highRoute.map(name=>q[name]);
  const two=i===1||i===3||i===6;
  const f=two?u*2%1:u;
  const center=along(route,f);
  const lowPoint=along(low.map(j=>q[j]),f);
  if(i===3&&cfg.branch===1)charge.position.copy(lowPoint);else charge.position.copy(center);
  second.visible=i===3&&cfg.branch===0;
  if(second.visible)second.position.copy(lowPoint);
  atoms.begin();
  const drawPath=(keys,color)=>{
   for(let j=1;j<keys.length;j++)atoms.rod(q[keys[j-1]],q[keys[j]],.023,color)
  };
  if(i!==3||cfg.branch!==1)drawPath(highRoute,0x81d8d1);
  if(i===3&&cfg.branch!==2)drawPath(low,0xe7a475);
  const accepted=(i===1?Math.floor(u*2):0);
  if(accepted)atoms.ball(q['Qᵦ'].clone().add(V(0,.15,0)),.079,0x65efde);
  if(i===1||i===2||i===3||i===6){
   for(let j=0;j<(i===6?1:2);j++){
    const site=V(j*.21-.1,.22,.11);
    if(i===2)site.add(center);
    else if(i===6)site.add(at(V(1.27,3.2,1.4),q['ФАД'],u));
    else if(i===3){
     site.add(at(q['Qₒ'],V(-1.1,-2,.78),clamp(f*3)));
     if(u>.5)atoms.ball(at(V(.6+j*.4,1.75,1),q['Qᵢ'],f),.088,0xf88877)
    }else site.add(at(V(-3.1+j*.33,1.92,.8),q['Qᵦ'],clamp(2*u-j)));
    atoms.ball(site,.092,0xf88877)
   }
  }
  if([2,4,6].includes(i)){
   const carrier=i===4?0x438ab1:i===6?0xbe9de0:0xc9a865;
   for(let n=0;n<6;n++)atoms.ball(center.clone().add(V(.18*Math.cos(n*1.05),.13*Math.sin(n*1.05),-.13)),.115,carrier)
  }
  atoms.end();
  if(which!==i){
   which=i;
   phase.textContent=steps[i][0];detail.textContent=steps[i][1];selected.value=i;
   if(cfg.focus)s.focus(along(route,.5),1.85)
  }
  const chain=cfg.branch===1&&i===3?low:highRoute;
  const name=chain[Math.min(chain.length-1,Math.floor(f*chain.length))];
  marker.textContent=name+(two?' · '+(u<.5?'1':'2')+'/2':'');
  track.textContent=chain.join(' → ')+(i===3&&cfg.branch===0?'  /  '+low.slice(1).join(' → '):'');
  lineBar?.(Math.round(1000*cfg.t));s.redraw()
 }
 function move(i){
  if(goals().includes(i)){cfg.t=(goals().indexOf(i)+.15)/goals().length;api.stop();draw()}
 }
 function build(){
  panel.append(switcher(['Линейный','Циклический'],+cfg.cycle,i=>{
   if(!!i!==cfg.cycle){cfg.cycle=!!i;cfg.t=0;assemble();api.refresh();api.play()}
  }));
  selected=select(goals().map(i=>[i,steps[i][0]]),0,k=>move(+k),'Участок переноса');
  track=el('div','lesson-sub');phase=el('div','lesson-sub');detail=hint('');
  panel.append(selected,box(phase,track,detail),check('Камера следует за переносом',cfg.focus,on=>{
   cfg.focus=on;which=-1;if(!on)s.focus(null);draw()
  }));
  panel.append(sub('Два оборота b₆f'),switcher(['Обе ветви','К Qᵢ','К Pc'],cfg.branch,n=>{cfg.branch=n;move(3);api.refresh()}),
   hint('2 PQH₂ отдают 4 H⁺ в люмен. Два электрона уходят на 2 Pc. На Qᵢ один PQ связывает 2 H⁺ стромы и восстанавливается до PQH₂.'));
  const ledgerData=ledger(cfg.cycle);
  readout(panel,[['Электроны',cfg.cycle?'2 по кругу':'4 от воды'],['O₂',ledgerData.oxygen],['НАДФН',ledgerData.nadph],['H⁺ в люмен',ledgerData.protons]]);
  panel.append(hint('Прослеживаем эквивалент заряда. Показаны выборочные обороты, баланс дан для полного пути.'));
  api.legend(['Электрон',mint],['Протоны',rose],['Вторая ветвь',peach]);
  api.link('Три источника H⁺',()=>api.change(3));
  api.link('К АТФ-синтазе',()=>api.change(4));
  if(!cfg.cycle)api.link('НАДФН в цикле Кальвина',()=>api.open({part:'chloroplast',path:'calvin',step:2}));
  for(const [i,n,x,y] of [[0,'ФСII',-4.1,-2.14],[3,'b₆f',-.1,-2.16],[5,'ФСI',3.5,-1.98]]){
   if(goals().includes(i))api.tag(n,V(x,y,0),()=>move(i))
  }
  api.tag('Строма',V(-4,2.43,0),null,'plain');api.tag('Люмен',V(.2,-3.04,0),null,'plain');
  marker=api.tag('',()=>charge.position.clone().add(V(0,.45,.05)),null,'light');
  lineBar=api.scrub('Перенос e⁻',1000,Math.round(cfg.t*1000),v=>{cfg.t=v/1000;draw()},v=>fmt(.1*v,0)+' %');
  which=-1;draw()
 }
 return {title:'Путь электрона',build,tick(dt){cfg.t=(cfg.t+dt/(goals().length*5.2))%1;draw();return true},
  pick(x,y){const i=pick(s,x,y,domains,centers);if(i!=null)move(i)},
  reset(){cfg.t=0;cfg.focus=false;cfg.branch=0}}
}
export function synthase(api){
 const {panel,s,config:c}=api;
 const cfg=c.atp??={pH:5.7,psi:30,t:.125};
 s.bounds(3.42,0);
 const rotor=ink(s.group,380,2);
 const cloud=random(73),ions=Array.from({length:80},()=>[cloud(),cloud(),cloud()]);
 const root=V(0,-1.18,.19);
 const membrane=new T.Group();s.group.add(membrane);
 membrane.position.copy(root);
 bundle(membrane,850,b=>bilayer(b,11,.59,0,.19,[[-.98,1.15]]));
 const drive=()=>energy(cfg.pH,cfg.psi);
 const rate=()=>clamp((drive().pmf-89)/84);
 let read,output,turn;
 function draw(){
  const {pmf,delta}=drive();
  const t=cfg.t,release=Math.floor(t*3);
  rotor.begin();protein(rotor,'photosynthase',root,.231,tau*t);
  for(let j=0;j<3;j++){
   const a=j*tau/3-.91,n=(j+release)%3;
   const site=V(Math.cos(a)*1.03,1.72+.65*Math.sin(a),1.01);
   rotor.ball(site,V(.48,.33+n*.08,.42),[0xfeecb8,0x87dcc2,0xec9757][n]);
   if(n===0)site.y+=.4+.98*((3*t)%1);
   if(n!==1)for(let k=0;k<3;k++)rotor.ball(site.clone().add(V(.175*(k-1),.01,.44)),.094,0xeaa36d)
  }
  const passage=[V(-1.4,-2.6,.65),V(-.74,-1.7,.64),V(-.41,-1.19,.8),V(.57,-1.13,.73),V(.92,-.53,.81),V(1.65,-.26,.65)];
  for(let j=1;j<passage.length;j++)rotor.rod(passage[j-1],passage[j],.041,0xc0adac);
  for(let i=0;i<14;i++){
   const phase=(t+i/14)%1;
   if(phase<.26)rotor.ball(along(passage,phase/.26),.107,0xff8167)
  }
  for(const [x,y,z] of ions){
   if(z>clamp(delta*.38+.07))continue;
   rotor.ball(V(9*(x-.5),-2.95+y*.95+Math.sin(z*30+t*tau)*.14,.46+z),.056,0xff9a82)
  }
  rotor.end();
  read(fmt(delta,1),fmt(pmf,0)+' мВ',Math.floor(t*14)+' / 14',release+' / 3');
  output.textContent=rate()>0?'Возврат H⁺ в строму вращает c-кольцо и γ-субъединицу.':'В этом опыте движущей силы недостаточно для прямого синтеза.';
  turn?.(Math.round(t*1000));s.redraw()
 }
 function build(){
  output=text('');panel.append(output);
  read=readout(panel,[['ΔpH'],['Δp · модуль'],['H⁺ за оборот'],['Выход АТФ']]);
  panel.append(range('pH люмена',4.8,7.8,cfg.pH,.1,n=>{cfg.pH=n;draw()},n=>fmt(n,1)),
   range('Δψ',0,80,cfg.psi,1,n=>{cfg.psi=n;draw()},n=>n+' мВ'),
   hint('Строма pH 7,8 · 25 °C. Δp ≈ Δψ + 59,16 × ΔpH в мВ для выбранного направления. Скорость вращения условна.'),
   note('Один оборот',text('Четырнадцать c-субъединиц связывают протоны. Три каталитических центра чередуют открытое состояние, связывание АДФ и фосфата, образование АТФ. Два полуканала разделены. Показаны стадии переноса заряда, индивидуальный протон по всей цепи не отслеживается.')));
  api.link('АТФ в цикле Кальвина',()=>api.open({part:'chloroplast',path:'calvin',step:1}));
  api.link('Откуда H⁺ в люмене',()=>api.change(3));
  api.link('Избыток света и qE',()=>api.go('stress',1));
  api.legend(['Открыт','#feecb8'],['Связывание',mint],['Катализ','#ec9757'],['H⁺',rose]);
  api.tag('Строма',V(-3.2,2.29,0),null,'plain');api.tag('Люмен',V(3.14,-2.38,0),null,'plain');
  api.tag('c₁₄',V(-1.12,-1.15,1),null,'hot');api.tag('CF₁',V(1.89,1.48,.61));
  turn=api.scrub('Оборот ротора',1000,cfg.t*1000,n=>{cfg.t=n/1000;draw()},n=>Math.round(n*.36)+'°');
  draw()
 }
 return {title:'АТФ-синтаза',build,tick(dt){if(!rate())return false;cfg.t=(cfg.t+dt*rate()/8)%1;draw();return true},
  reset(){cfg.t=0;cfg.pH=5.7;cfg.psi=30}}
}

// One view of the lumen. Filters isolate accounting terms, they don't
// allow a chemically incomplete chain to run as an independent pathway.
export function protons(api){
 const {panel,s,config:c}=api;
 const cfg=c.budget??={parts:[true,true,true],t:.55};
 const flow=c.flow??={cycle:false,t:.09,branch:0,focus:false};
 const colors=[0xf79585,0xf5c267,0xc799e8],sides=['Вода','PQH₂','Q-цикл'];
 const surface=ink(s.group,880,2),moving=ink(s.group,240,2);
 bundle(s.group,770,b=>bilayer(b,14,.62,0,.19,[[-5.64,-2.62],[-1.42,.91],[3.14,5.08]]));
 const chains=[
  [V(-4.37,-.91,1),V(-4.83,-1.7,1),V(-4.52,-2.64,.94)],
  [V(-2.01,2.52,1),V(-2.72,.51,.89),V(-1.9,-.08,.85),V(-.93,-.48,.89),V(-1.46,-1.72,.95),V(-1.24,-2.64,1.02)],
  [V(.82,2.42,1.03),V(.53,.43,.98),V(1.37,.14,.95),V(1.39,-.66,1),V(-.6,-.64,1.06),V(.23,-1.64,.92),V(.56,-2.61,.94)]
 ];
 const back=[V(2.2,-2.53,.92),V(3.43,-1.01,.72),V(3.8,-.4,.84),V(4.5,.02,.84),V(4.68,.78,.85),V(5.52,1.65,.86)];
 let bar;
 function step(t){
  cfg.t=t;
  const counts=protonBudget(flow.cycle,cfg.parts),amounts=[counts.water,counts.primary,counts.recycled];
  surface.begin();
  protein(surface,'ps2',V(-4,0,0),.166,0,0,flow.cycle?.27:1);
  protein(surface,'b6f',V(-.24,0,0),.18,0,1);
  protein(surface,'photosynthase',V(4.05,0,0),.185,tau*t,2);
  surface.end();
  moving.begin();
  for(let k=0;k<4;k++){
   const path=k===3?back:chains[k];
   const n=k===3?counts.lumen:amounts[k];
   if(!n)continue;
   const color=k===3?0x7ae1d2:colors[k];
   for(let j=1;j<path.length;j++)moving.rod(path[j-1],path[j],.02,color);
   for(let j=0;j<n;j++){
    const u=(t+j/n+.18*k)%1;
    const pos=along(path,u);
    pos.x+=.1*Math.sin(tau*(u*2+k));
    moving.ball(pos,.104,color)
   }
  }
  moving.end();
  bar?.(Math.round(t*100));s.redraw()
 }
 return {title:'Протоны в люмене',build(){
  s.frame(14.03,8.29);
  const cyclic=flow.cycle;
  panel.append(switcher(['Линейный','Циклический'],+cyclic,i=>{flow.cycle=!!i;api.refresh()}),
   sub(cyclic?'На 2 e⁻ вокруг ФСI':'На 4 e⁻ от двух H₂O'),hint('Оставьте на срезе нужные потоки. Фильтры меняют видимую часть баланса. Все этапы связаны.'));
  const all=protonBudget(cyclic);
  for(const [k,name] of [
   [0,'Вода у ФСII'],[1,cyclic?'PQ от ферредоксина':'PQ у Qᵦ'],[2,'Восстановление PQ у Qᵢ']
  ]){
   if(k===0&&cyclic)continue;
   const n=[all.water,all.primary,all.recycled][k];
   panel.append(check(name+' · '+n+' H⁺',cfg.parts[k],v=>{cfg.parts[k]=v;api.refresh()}))
  }
  const visible=protonBudget(cyclic,cfg.parts);
  readout(panel,[['Из стромы через PQ',visible.uptake+' H⁺'],['В люмене',visible.lumen+' / '+all.lumen+' H⁺']]);
  api.legend(...sides.map((label,k)=>[label,'#'+colors[k].toString(16)]).slice(+cyclic),['Обратно',mint]);
  panel.append(text(cyclic?'Показан возврат к PQ без дополнительной протонной помпы. Вода не окисляется, НАДФН не образуется.':
   'При выходе одного O₂ четыре протона появляются в люмене из воды. Ещё восемь доставляет PQH₂.'),
   note('Проверить баланс',text('При каждом окислении PQH₂ на Qₒ в люмен выходят два H⁺. Один из двух электронов возвращается к Qᵢ. За два оборота там восстанавливается ещё одна молекула PQ с захватом двух H⁺ стромы.'),
    hint('Участок Qᵢ и последующее выделение на Qₒ относятся к одному переносу. Протоны для восстановления НАДФ⁺ не выходят в люмен. Изменение pH зависит также от буферов и утечек.')));
  api.next('К АТФ-синтазе',()=>api.change(4));
  api.link('К развилке на b₆f',()=>{flow.t=cyclic?.54:.45;api.change(2)});
  api.tag('Строма',V(-4.8,2.6,.02),null,'plain');api.tag('Люмен',V(-3.23,-2.92,.1),null,'plain');
  if(!cyclic)api.tag('ФСII',V(-4,1.4,0),()=>api.change(1));
  api.tag('b₆f',V(-.47,1.75,0),()=>api.change(2));
  api.tag('АТФ-синтаза',V(4.04,2.95,.01),()=>api.change(4),'hot');
  bar=api.scrub('Поток H⁺',100,cfg.t*100,n=>step(n/100),n=>n+' %');
  step(cfg.t)
 },tick(dt){step((cfg.t+dt/7)%1);return true},
 pick(x,y){
  const k=pick(s,x,y,surface);
  if(k===2)api.change(4);else if(k===1)api.change(2);else if(k===0&&!flow.cycle)api.change(1)
 },
 reset(){cfg.parts=[true,true,true];cfg.t=.55}}
}
