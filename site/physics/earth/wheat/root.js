import {V,tau,text,range,hint,sub,check,select,box,switcher} from './widgets.js';
import {T,bundle,ball,rod,tube,mesh,random,emit,along} from './geometry.js';
import {cluster} from './botany.js';
import {pct,mint,gold,blue,clamp} from './plot.js';
function cellShape(){
 const geometry=new T.SphereGeometry(1,28,20),attr=geometry.attributes.position;
 const round=x=>Math.sign(x)*Math.abs(x)**.37;
 for(let i=0;i<attr.count;i++)attr.setXYZ(i,round(attr.getX(i)),round(attr.getY(i)),round(attr.getZ(i)));
 geometry.computeVertexNormals();return geometry
}
const strip=0xbd7140;
function cell(parent,geo,p,scale,inner=0x508765,shell=0xaac583){
 const wall=mesh(parent,geo,shell,.21,{side:T.FrontSide});
 wall.scale.copy(scale);wall.position.copy(p);
 const inside=mesh(parent,geo,inner,.44,{side:T.BackSide});
 inside.scale.copy(scale).multiplyScalar(.934);inside.position.copy(p);
 return wall
}
export function uptake(api){
 const {s,panel,config:c}=api;
 const cfg=c.root??={kind:0,f:.17,force:.76};
 const whole=s.group,shape=cellShape(),randomFloat=random(75);
 s.frame(14.55,7.36);
 const cells=[];
 for(let i=0;i<5;i++){
  const x=-3.6+1.62*i;
  for(let j=0;j<4;j++){
   const y=1.37*(j-1.5);
   const p=V(x,y,-.33);
   const wall=cell(whole,shape,p,V(.803,.674,.73),i===3?0x9a6f42:i===4?0x5ca290:0x457354,i===3?0xe5a661:0x97ba75);
   cells.push(wall);
   ball(whole,p.clone().add(V(.36,.17,.1)),V(.21,.17,.21),0x83a891);
   if(i===3&&j<3)rod(whole,V(x-.76,y+.679,.31),V(x+.76,y+.679,.31),.092,strip);
   if(i===0&&j===2){
    tube(whole,[V(x-.61,y,0),V(-5.4,.74,.16),V(-5.86,1.3,0),V(-6.3,1.28,-.04)],.253,0x89ab5a,.73);
    ball(whole,V(-6.3,1.28,-.04),.245,0x8eae56,.76)
   }
  }
 }
 const vessel=mesh(whole,new T.CylinderGeometry(.76,.76,6.39,36,1,true,1.16,4.14),0x91c3c5,.39);
 vessel.position.x=4.25;vessel.position.z=-.42;
 tube(whole,Array.from({length:200},(_,i)=>V(4.25+.74*Math.cos(i*.28),i*.032-3.18,-.42+.74*Math.sin(i*.28))),.076,0xa7835b);
 bundle(whole,180,b=>{
  for(let i=0;i<118;i++){
   const pos=V(-4.52-randomFloat()*2.57,(randomFloat()-.5)*5.31,-.27-randomFloat()*.87);
   b.ball(pos,.13+.27*randomFloat(),i%2?0x8b613f:0x69513c)
  }
  for(const x of [-2.79,-1.17,.45,2.07])for(const y of [-.64,.64,2.02,-2.02]){
   b.ball(V(x,y,.23),V(.23,.075,.08),0x97d7ac)
  }
 });
 const forward=[V(-6.76,1.33,.68),V(-6.12,1.29,.62),V(-5.27,.77,.62),V(-4.4,.69,.52)];
 const vesselPath=[V(1.34,.71,.46),V(2.07,.64,.34),V(2.94,.76,.44),V(3.82,.76,.46),V(4.23,1.18,.44),V(4.25,2.31,.54),V(4.25,3.37,.54)];
 const routes=[
  [...forward,V(-4.35,.055,.5),V(-3.48,.016,.5),V(-2.51,.012,.5),V(-1.37,.012,.5),V(-.76,.018,.5),V(.33,.041,.5),V(.51,.43,.48),...vesselPath],
  [...forward,V(-3.71,.66,.36),V(-2.79,.64,.33),V(-2,.75,.44),V(-1.17,.64,.31),V(-.48,.71,.39),V(.45,.64,.31),...vesselPath]
 ];
 const paths=routes.map((points,i)=>tube(whole,points,.022,i?0x71ffa5:0x60c9ff,.67));
 const tracked=emit(whole,0x76ebff,.111);
 const other=Array.from({length:6},()=>ball(whole,V(),.062,0xa1dbec,.75));
 let status,scrub,report;
 function move(f){
  cfg.f=clamp(f);
  paths.forEach((v,i)=>v.visible=i===cfg.kind);
  tracked.position.copy(along(routes[cfg.kind],cfg.f));
  other.forEach((o,i)=>{
   o.position.copy(along(routes[cfg.kind],(f+(i+1)/7)%1));o.position.z-=.072
  });
  const x=tracked.position.x;
  status.textContent=x< -4.31?'Почва и волосок':x<.33?(cfg.kind?'Симпласт коры':'Апопласт коры'):x<2.1?'Эндодерма':x<3.6?'Стела':'По ксилеме к листу';
  report.textContent=x<.33?(cfg.kind?'Метка пересекла мембрану волоска. Плазмодесмы связывают цитоплазму соседних клеток.':'Метка идёт по стенкам. Светлая линия показывает водную фазу апопласта.'):
   x<2.1?(cfg.kind?'Симпластический путь уже проходит внутри клеток.':'Поясок Каспари преграждает путь по стенке. До входа в стелу вода пересекает мембрану.'):
   'Из клеток стелы вода поступает в просвет сосуда. Сила транспирации зависит в том числе от открытия устьиц.';
  scrub(cfg.f);s.redraw()
 }
 return {
  title:'Кора корня',
  build(){
   panel.append(switcher(['Апопласт','Симпласт'],cfg.kind,i=>{cfg.kind=i;api.refresh()}));
   status=sub('');report=text('');panel.append(box(status,report),range('Транспирация',0,1,cfg.force,.01,v=>{cfg.force=v},pct1));
   api.tag('Волосок',V(-5.52,1.97,.2),()=>move(.1));
   api.tag('Эндодерма',V(1.23,-3.04,.2),()=>move(.62),'hot');
   api.tag('Ксилема',V(5.47,2,.25),()=>move(.94),'light');
   api.legend(['Поясок Каспари',peach],['Плазмодесмы',mint],['Вода',blue]);
   panel.append(hint('Выбран возможный маршрут воды в корне. Жидкость обменивается между путями. Скорость движения здесь условная.'));
   api.next('От почвы к листу по ксилеме',()=>api.trail('water'));
   api.link('К кончику корня',()=>api.change(2));api.link('Гриб и корень',()=>api.change(3));
   api.link('Метка азота',()=>{c.label='N';c.fill=0;api.change(4)});
   scrub=api.scrub('Путь H₂O',1,cfg.f,move,pct1,.002);
   move(cfg.f)
  },
  tick(dt){if(!cfg.force)return false;move((cfg.f+dt*.109*cfg.force)%1);return true},
  reset(){cfg.f=0;cfg.kind=0}
 }
}
const pct1=n=>pct(n),peach='#d99963';
const process=[
 ['G₁','Новая клетка растёт. У мягкой пшеницы в ядре 42 однохроматидные хромосомы. На модели видна только одна пара.','2n · 2C'],
 ['S','Репликация удваивает количество ядерной ДНК. Число хромосом по центромерам остаётся прежним.','2n · 2C → 4C'],
 ['G₂','У каждой хромосомы теперь две сестринские хроматиды. В ядре содержится 84 хроматиды.','2n · 4C'],
 ['Профаза','Хромосомы конденсируются. Оболочка ядра разбирается, организуется веретено деления.','2n · 4C'],
 ['Метафаза','Хромосомы на экваторе. Кинетохоры сестринских хроматид соединены с противоположными полюсами.','2n · 4C'],
 ['Анафаза','После разделения центромер дочерние хромосомы расходятся. У каждого полюса свой набор.','У полюса 2n · 2C'],
 ['Телофаза','У двух наборов восстанавливаются ядерные оболочки. Растительный фрагмопласт направляет доставку везикул.','В каждом ядре 2n · 2C'],
 ['Цитокинез','Клеточная пластинка растёт от центра к боковым стенкам. Формируется перегородка между дочерними клетками.','В клетке 2n · 2C']
];
export function meristem(api){
 const {s,panel,config:c}=api;
 const cfg=c.tip??={detail:false,progress:3.88};
 const shell=cluster(s.group),unit=cluster(s.group),shape=cellShape();
 const spots=[];
 for(let j=0;j<10;j++)for(let i=-2;i<=2;i++){
  const p=V(.65*i,-2.54+j*.59+Math.max(0,j-5)**2*.087,.48-.058*i*i);
  if(j===0&&Math.abs(i)===2)continue;
  const sel=i===0&&j===3;
  const wall=cell(shell,shape,p,V(.32,.288+Math.max(0,j-5)*.084,.51),sel?0xf9aa6c:0x518875,sel?0xffbe5b:0x92be86);
  spots.push({wall,sel});
  ball(shell,p.clone().add(V(.04,.04,.32)),.138,sel?0xffb05c:0x8687c7)
 }
 for(let i=0;i<10;i++){
  const alpha=tau*i/10;
  ball(shell,V(Math.cos(alpha)*1.48,-2.43-.7*Math.abs(Math.sin(alpha)),Math.sin(alpha)*.78),V(.34,.58,.35),0xa4a96b,.47)
 }
 cell(unit,shape,V(0,0,-.55),V(3,3.18,1.73));
 const core=ball(unit,V(),1.72,0x7d7fbb,.29);
 const after=[-1,1].map(sign=>ball(unit,V(0,sign*1.57,.14),1.09,0xb7a6df,.27));
 const plate=mesh(unit,new T.CylinderGeometry(1,.98,.134,48),0xb9db8b,.89);
 const chrom=bundle(unit,540,()=>{},2);
 let bar,stage,name,description,count;
 const switchView=detail=>{cfg.detail=detail;s.reset();api.refresh(true)};
 function render(t){
  cfg.progress=clamp(t,0,7.99);
  s.frame(8.7,9.34);
  shell.visible=!cfg.detail;unit.visible=cfg.detail;
  const k=Math.floor(cfg.progress);
  const smooth=(a,b)=>T.MathUtils.smoothstep(cfg.progress,a,b);
  const active=smooth(2.81,3.88)-smooth(5.8,6.96),separated=smooth(4.89,5.93);
  const length=smooth(7,7.91);
  plate.visible=length>0;plate.scale.set(length*2.99,1,length*1.71);
  core.visible=k<4;core.material.opacity=.29*(1-smooth(3,3.81));
  after.forEach(o=>{o.visible=k>=6;o.material.opacity=.34*smooth(5.81,6.41)});
  chrom.begin();
  for(let pair=0;pair<2;pair++)for(let n=0;n<2;n++){
   const sign=n?1:-1;
   if(n===1&&cfg.progress<=1)continue;
   const tone=pair?0x7faffc:0xf7a285;
   const center=V(pair?.79:-.79,sign*(.14+separated*1.42),.34);
   if(k===4||k===5)for(let f=-1;f<=1;f++){
    chrom.rod(center,V(.12*f,sign*2.87,-.16),.017,0x75cea5)
   }
   for(let j=0;j<24;j++){
    if(n===1&&j/24>smooth(1,2))break;
    const bead=u=>{
     const x=u/24-.5;
     const coil=V((pair?.51:-.51)+Math.sin(23*x)*.48+sign*.09,1.81*x+sign*(.18+1.34*separated),.44*Math.cos(23*x));
     const close=V(x*1.26,sign*.59*Math.abs(x),.086*Math.cos(9*x)).add(center);
     return coil.lerp(close,active)
    };
    chrom.rod(bead(j),bead(j+1),.053+.066*active,tone);
    chrom.ball(bead(j),.053+.063*active,tone)
   }
  }
  if(k>=6)for(let n=0;n<28;n++){
   const x=(.27+length*2.4)*Math.cos(n*tau/28);
   chrom.ball(V(x,.19*Math.sin(t*9+n),.72*Math.sin(n*tau/28)),.084,0xd3c96a)
  }
  chrom.end();s.redraw();
  if(cfg.detail){
   stage.value=k;name.textContent=process[k][0];description.textContent=process[k][1];count.textContent=process[k][2];bar(cfg.progress)
  }
 }
 return {
  title:'Верхушка корня',
  build(){
   if(!cfg.detail){
    api.tag('Растяжение',V(2.28,3.15,.82));
    api.tag('Меристема',V(2.31,-.73,.63),()=>switchView(true),'hot');
    api.tag('Чехлик',V(.13,-3.87,.32));
    panel.append(text('Чехлик прикрывает кончик корня. Выше делятся клетки меристемы, ещё дальше клетки вытягиваются. Выберите подсвеченную клетку.'));
    api.next('Проследить деление',()=>switchView(true));
    api.link('Открыть микоризу',()=>api.change(3));api.caption('Рост корня · продольный срез')
   }else{
    stage=select(process.map(([n],i)=>[i,n]),0,n=>{api.stop();render(+n+.44)},'Фаза клеточного цикла');
    name=sub('');count=sub('');description=text('');
    panel.append(stage,box(name,description,count),hint('Время фаз сжато. Во время интерфазы хроматин показан условными нитями.'));
    api.next('Следующая фаза',()=>{api.stop();render((Math.floor(cfg.progress)+1)%8+.52)});
    api.link('Рассмотреть репликацию ДНК',()=>api.open({part:'nucleus',gene:'replication'}));
    api.link('Вся меристема',()=>switchView(false));
    bar=api.scrub('Клеточный цикл',7.99,cfg.progress,render,v=>process[Math.floor(v)][0],.01)
   }
   render(cfg.progress)
  },
  advance(){if(!cfg.detail)switchView(true);else render((Math.floor(cfg.progress)+1)%8+.45)},
  pick(){if(!cfg.detail)switchView(true)},
  out(){if(cfg.detail){switchView(false);return true}},
  tick(dt){if(!cfg.detail)return false;render((cfg.progress+dt*.48)%7.99);return true},
  reset(){cfg.progress=0;cfg.detail=false}
 }
}

export function mycorrhiza(api){
 const {s,panel,config:c}=api;
 const cfg=c.am??={route:0,turn:.34,show:true};
 const cellmesh=cellShape(),rnd=random(226);
 s.frame(13.13,7.88);
 cell(s.group,cellmesh,V(1.47,0,-.57),V(3.88,3.14,1.89),0x327966,0x8bc05b);
 ball(s.group,V(4,-1.69,.2),V(.7,.57,.53),0x9a8dca);
 const root=V(-2.41,.2,-.18),stem=V(.07,-.04,.18);
 const soil=[V(-6.48,2.1,0),V(-5.43,2.29,.34),V(-4.42,.97,0),V(-3.59,.49,0),root,stem];
 const boundary=cluster(s.group),fine=cluster(s.group);
 const branchPaths=[];
 function branch(p,v,d,r,points){
  const u=p.clone().add(v);
  const a=points.concat([u]);
  branchPaths.push({p,u,d,r,a});
  if(d<=0)return;
  for(let i=0;i<2;i++){
   const w=v.clone().multiplyScalar(.69+rnd()*.09)
    .applyAxisAngle(V(0,0,1),(i?1:-1)*(.36+.45*rnd()))
    .applyAxisAngle(V(1,0,0),.7*(rnd()-.5));
   branch(u,w,d-1,r*.69,a)
  }
 }
 for(const a of [-1.25,-.53,.27,1.06])branch(stem,V(.94*Math.cos(a),.94*Math.sin(a),.11),4,.163,soil);
 bundle(fine,380,b=>{
  for(const {p,u,r} of branchPaths){b.rod(p,u,r,0xf5c489);b.ball(u,r,0xf5c489)}
 });
 const interfaceBrush=bundle(boundary,380,b=>{
  for(const {p,u,r} of branchPaths){
   b.rod(p,u,r+.051,0x57f7a1);b.ball(u,r+.051,0x57f7a1)
  }
 });
 for(const o of [interfaceBrush.atoms,interfaceBrush.rods]){
  o.material.transparent=true;o.material.opacity=.19;o.material.depthWrite=false
 }
 tube(fine,soil,.206,0xe3b983);
 tube(boundary,soil.slice(-3),.279,0x86deb3,.36);
 bundle(s.group,220,b=>{
  for(let i=0;i<86;i++){
   const p=V(-6.68+rnd()*3.92,(rnd()-.5)*5.45,-1.37-rnd()*.86);
   b.ball(p,.15+.42*rnd(),i%2?0x8a6038:0x684d3c)
  }
 });
 const path=branchPaths.filter(x=>x.d===0).sort((a,b)=>b.u.x-a.u.x)[0].a;
 const forward=path.concat([path.at(-1).clone().add(V(.52,.44,.28))]);
 const particle=emit(s.group,0x9febff,.123),lipid=emit(s.group,0xffcf5a,.124);
 let bar;
 function render(u){
  cfg.turn=u;boundary.visible=cfg.show;
  particle.position.copy(along(forward,u));particle.visible=cfg.route!==1;
  lipid.position.copy(along(forward,1-u)).add(V(.03,-.076,.054));lipid.visible=cfg.route!==0;
  bar?.(u);s.redraw()
 }
 return {
  title:'Арбускулярная микориза',
  build(){
   panel.append(switcher(['Фосфор','Углерод','Оба'],cfg.route,i=>{cfg.route=i;api.refresh()}),
    text('Гифа ветвится внутри клетки коры. Мембрана растения охватывает арбускулу. Между партнёрами сохраняется пространство обмена.'),
    check('Периарбускулярная мембрана',cfg.show,v=>{cfg.show=v;render(cfg.turn)}),
    hint('Фосфор из почвы поступает к растению через гриб. Сахара и липиды идут к грибу. Метки указывают направление переноса вещества.'));
   api.legend(['Фосфор',blue],['Углерод',gold],['Мембрана',mint]);
   api.tag('Гифа',V(-4.27,1.61,.3));
   api.tag('Арбускула',V(1.14,2.93,0));
   api.tag('Ядро',V(4,-2.61,.6));
   api.next('К клетке гриба',()=>api.open({cell:'australia'}));
   panel.append(hint('Для сравнения строения откроется знакомая модель светящегося гриба из Австралии. Это другой вид.'));
   api.link('Метки в зерне',()=>api.change(4));
   bar=api.scrub('Перенос',1,cfg.turn,render,pct1,.002);
   render(cfg.turn)
  },
  tick(dt){render((cfg.turn+dt*.119)%1);return true},
  reset(){cfg.turn=0;cfg.show=true}
 }
}
