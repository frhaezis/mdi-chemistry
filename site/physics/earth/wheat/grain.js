import {V,tau,text,hint,sub,check,select,box,switcher} from './widgets.js';
import {T,bundle,ball,tube,mesh,random,emit,pick,at,along,rotation} from './geometry.js';
import {cluster,surface,blade,bend,stalk} from './botany.js';
import {gold,lilac,clamp} from './plot.js';

export function caryopsis(parent,center=V(2.55,0,0)){
 const root=cluster(parent,...center.toArray());
 const rng=random(463);
 function section(t,v,k=1){
  const u=(.5+.5*v)*Math.PI;
  const r=Math.sin(.001+(Math.PI-.002)*t)**.53;
  const crease=Math.exp(-((u-.17)**2)/.051);
  return V(k*r*(-2.05*Math.cos(u)+.54*crease),k*((t-.5)*6.06+.18*Math.cos(4*u)*r),-k*1.74*r*Math.sin(u))
 }
 for(const [k,tone] of [[1.13,0xcc8b47],[1.075,0xf6c776],[1,0xf3da9f]]){
  surface(root,52,48,(t,v)=>section(t,v,k),tone,(t,v)=>new T.Color().setScalar(.85+.076*Math.sin(29*v)+.023*rng()));
  surface(root,49,12,(t,v)=>{
   const p=section(t,-1,k),q=section(t,1,k);
   return at(p,q,.5+v*.5).add(V(0,0,.098*(1.15-k)))
  },tone,(t,v)=>new T.Color().setScalar(.88+.04*Math.cos(62*v)+.06*rng()))
 }
 ball(root,V(1.09,-1.7,.1),V(.47,1.023,.28),0xdb9955).rotation.z=-.42;
 ball(root,V(1.045,-1.88,.27),V(.232,.59,.19),0x92be66).rotation.z=-.42;
 const slot=V(-1.6,.03,.18);
 ball(root,slot,V(.17,1.39,.11),0x997047);
 ball(root,V(-1.33,.034,.21),V(.137,.88,.12),0xa4c5c6);
 bundle(root,166,b=>{
  for(let i=0;i<118;i++){
   const k=i%2?1:-1,t=.065+Math.floor(i/2)*.873/59;
   const p=section(t,k,1.04);p.z=.068;
   b.ball(p,V(.067,.064,.06),i%4?0xbb824a:0xdfa658)
  }
  for(let i=0;i<12;i++){
   const p=V(-1.16,.85-.136*i,.186);
   b.ball(p,V(.108,.065,.09),0xa1ad76)
  }
 });
 const contents=bundle(root,420,()=>{},2);
 const stores=[];
 for(let i=0;i<450&&stores.length<182;i++){
  const x=3.56*rng()-1.69,y=rng()*5.28-2.67;
  if((x/1.89)**2+(y/2.87)**2>.91||x< -1.07||x>.47&&y< -1.16)continue;
  const r=.068+.13*rng();
  if(stores.some(k=>Math.hypot(x-k.x,y-k.y)<.8*(r+k.r)))continue;
  stores.push({x,y,r,p:rng(),a:rng()*tau})
 }
 function fill(carbon,nitrogen){
  contents.begin();
  for(const {x,y,r,p,a} of stores){
   const f=.23+.73*carbon;
   contents.ball(V(x,y,.119),V(r*f,r*(.75+p*.42)*f,r*.48*f),0xece3c8,'C',rotation(.1,.2,a));
   const u=V(x+.115*Math.sin(a),y+.128*Math.cos(a),.223);
   contents.ball(u,.083*(.21+nitrogen*.84)*(.48+.92*p),0xa973ac,'N')
  }
  contents.end()
 }
 fill(.64,.42);
 return {root,fill,contents,slot:slot.clone().add(center)}
}
const C=[
 ['¹³CO₂','Через устьичную щель метка входит в межклетник, пересекает стенку и мембраны до стромы хлоропласта.'],
 ['Триозофосфат','Рубиско фиксирует CO₂. Восстановление 3-фосфоглицерата в цикле Кальвина требует АТФ и НАДФН.'],
 ['Экспорт из пластиды','Метка уходит в составе триозофосфата в обмен на неорганический фосфат. Часть углерода можно временно сохранить в листе.'],
 ['Сахароза','В цитозоле образуется сахароза. Она загружается во флоэму и переносится к растущему колосу.'],
 ['Материнские ткани','По проводящему пучку метка поступает в бороздку зерновки. Пройдём через нуцеллярную проекцию к полости эндосперма.'],
 ['Клетки переноса','Сахара пересекают апопластическую границу. Эндосперм — ткань нового поколения. У пшеницы он обычно триплоидный.'],
 ['Амилопласт','Из активированной глюкозы в составе АДФ-глюкозы синтезируются амилоза и амилопектин. Растёт крахмальная гранула.']
];
const N=[
 ['¹⁵NO₃⁻ в почве','Через транспортёры корня меченый азот попадает внутрь. Часть нитрата по ксилеме переносится в листья.'],
 ['Восстановление нитрата','Нитратредуктаза восстанавливает нитрат до нитрита в цитозоле. В пластиде нитритредуктаза даёт аммоний.'],
 ['Глутамин и глутамат','Глутаминсинтетаза и глутаматсинтаза включают метку в органические соединения. Азот переходит и в другие аминокислоты.'],
 ['Поток к колосу','Флоэма доставляет аминокислоты к зерновке. Возможен и перенос азота, накопленного в белках листа раньше.'],
 ['Материнские ткани','Метка движется в составе органических соединений азота к нуцеллярной проекции.'],
 ['Через полость эндосперма','Переносчики аминокислот помогают преодолеть границу материнских тканей и эндосперма.'],
 ['Запасные белки','На рибосомах шероховатой ЭПС синтезируются глиадины и глютенины. Белковые тела растут вокруг крахмальных гранул.']
];
export function grain(api){
 const {s,panel,config:c}=api;
 const cfg=c.sink??={source:0,starch:false,remob:true};
 c.label??='C';c.fill??=.68;
 if(api.context?.fromCalvin){
  c.label='C';cfg.source=0;cfg.starch=api.context.starch;c.fill=cfg.starch?2/6:1/6
 }
 const plant=cluster(s.group,-3.84,-2.36,0);
 bundle(plant,174,b=>{
  stalk(b,V(),1.24,4.14,0,0x88af46,0xd5c766);
  for(let i=0;i<12;i++){
   let p=V();
   for(let j=1;j<=7;j++){
    const q=V(.11*Math.sin(i+j*3)+j*.17*Math.cos(i),-.16*j,.11*Math.cos(i*2-j));
    b.rod(p,q,.038-.0039*j,0xbba476);p=q
   }
  }
 });
 for(let i=0;i<4;i++){
  const n=blade(plant,21,0x93bd47);
  bend(n,V(0,.71+i*.89,0),2.86,V(i%2?-1:1,0,.24),.32+.14*i,1.69-.11*i,.07,.155)
 }
 const kernel=caryopsis(s.group);
 s.frame(14.24,8.15);
 const left=V(-5.84,1.73,.14),node=V(-3.84,1.035,.16),stalkTip=V(-3.84,2.24,.15);
 const paths=[V(-1.48,1.69,.13),kernel.slot,V(1.32,.08,.28),V(2.34,.66,.33)];
 const routes=[
  [V(-6.48,2.5,.12),left,V(-4.84,1.59,.18),node,stalkTip,...paths],
  [V(-4.91,-3.26,.04),V(-3.84,-1.95,.1),node,left,node,stalkTip,...paths]
 ];
 const trajectories=routes.map((r,i)=>tube(s.group,r,.021,i?0xf08ed8:0xffdc65,.61));
 const particle=emit(s.group,0xffd553,.137),nitro=emit(s.group,0xe275e4,.147);
 const amylo=ball(s.group,V(2.34,.66,.34),.211,0xfff0b5);
 const rings=Array.from({length:3},(_,i)=>{
  const o=mesh(s.group,new T.TorusGeometry(.23+.075*i,.013,8,56),0xfde5ae);
  o.position.set(2.34,.66,.48);return o
 });
 let title,info,bar,stage,last=-1;
 const label=()=>c.label==='N';
 function sequence(){
  const carbon=C.map(r=>r.slice()),nitrogen=N.map(r=>r.slice());
  if(cfg.source!==0){
   carbon[0]=cfg.source===3?['Дыхание зерновки','Растущая зерновка выделяет CO₂. Зелёные ткани колоса могут повторно фиксировать часть этого углерода.']:
    ['Фотосинтез '+(cfg.source===1?'ости':'чешуи'),'Зелёные части колоса тоже фиксируют CO₂. При засухе их вклад может возрастать.'];
   carbon[3]=['В пределах колоса','Путь от зелёной ткани к зерновке короче. На схеме длина маршрута не служит мерой вклада источника.']
  }
  if(cfg.starch){
   carbon[2]=['Временный запас','Днём углерод может войти в крахмал пластиды. Ночью при распаде крахмала мальтоза и глюкоза покидают пластиду.']
  }
  if(cfg.remob)nitrogen[3]=['Ремобилизация','При старении листа часть запасённого в белках азота возвращается в мобильный пул аминокислот и по флоэме поступает в колос.'];
  return label()?nitrogen:carbon
 }
 function move(f){
  c.fill=f;
  const part=f*6,k=Math.min(6,Math.floor(part+.13));
  const n=label(),u=n?nitro:particle;
  particle.visible=!n;nitro.visible=n;
  trajectories.forEach((v,i)=>v.visible=i===+n&&(n?cfg.remob:!cfg.source));
  const start=n?(cfg.remob?[routes[1][0],routes[1][1],node,left]:[routes[1][0],routes[1][1],V(-3.82,-1,.18),node]):
   cfg.source?[cfg.source===3?kernel.slot:V(-4.31,3.54,.21),V(-3.79,3.01,.22),V(-3.78,2.48,.24),stalkTip]:
    [routes[0][0],left,routes[0][2],node];
  if(part<3)u.position.copy(along(start,part/3));
  else if(part<4)u.position.copy(along([start.at(-1),stalkTip,paths[0],paths[1]],part-3));
  else u.position.copy(along([paths[1],paths[2],paths[3]],(part-4)/2));
  const size=clamp((part-4.45)/1.55);
  kernel.fill(n?.74:.22+.78*size,n?.11+size*.87:.38);
  amylo.visible=!n&&size>.1;
  amylo.scale.setScalar(.09+size*.23);
  for(const ring of rings){ring.visible=amylo.visible;ring.scale.setScalar(size)}
  if(last!==k){
   title.textContent=sequence()[k][0];info.textContent=sequence()[k][1];stage.value=k;last=k
  }
  bar(f);s.redraw()
 }
 const choose=n=>{c.label=n?'N':'C';last=-1;api.refresh()};
 return {
  title:'Две метки в зерновке',
  build(){
   last=-1;
   panel.append(switcher(['Углерод ¹³C','Азот ¹⁵N'],+label(),choose));
   if(!label()){
    panel.append(select(['Флаговый лист','Ость','Колосковая чешуя','Повторная фиксация CO₂'].map((v,i)=>[i,v]),cfg.source,x=>{cfg.source=+x;c.fill=0;api.refresh()},'Источник углерода'),
     check('Через дневной крахмал',cfg.starch,v=>{cfg.starch=v;api.refresh()}))
   }else panel.append(check('С ремобилизацией из листа',cfg.remob,v=>{cfg.remob=v;api.refresh()}));
   stage=select(sequence().map(([n],i)=>[i,(i+1)+' · '+n]),0,n=>{api.stop();move(n/6)},'Этап пути');
   title=sub('');info=text('');
   panel.append(stage,box(title,info));
   api.next('Следующая остановка',()=>{api.stop();move(last===6?0:(last+1)/6)});
   api.tag('Материнские ткани',V(.52,-1.56,.64),()=>{api.stop();move(4/6)});
   api.tag('Эндосперм',V(2.92,1.32,.83),()=>{api.stop();move(1)});
   api.tag('Зародыш',V(4.09,-2.66,.47));
   api.legend(['Крахмал','#f6e8cb'],['Белковые тела',lilac],['Алейроновый слой',gold]);
   panel.append(hint('Показан возможный путь атома. Между целым растением и срезом зерновки меняется масштаб. Для оценки вклада нужны данные мечения.'));
   if(label()){
    api.link('Механизм NAM-B1',()=>api.go('breeding',2));
    api.link('Синтез полипептида',()=>api.open({gene:'translation',part:'ribosome'}))
   }else{
    api.link('Войти через устьице',()=>api.trail('carbon13'));
    api.link('В цикл Кальвина',()=>api.open({part:'chloroplast',path:'calvin',trace:27}))
   }
   api.link('Измерить поле',()=>api.go('field',0));
   bar=api.scrub('Путь метки',1,c.fill,move,n=>Math.min(7,1+Math.floor(n*6+.13))+' / 7',.001);
   move(c.fill)
  },
  tick(dt){if(c.fill>=1)return false;move(Math.min(1,c.fill+dt*.058));if(c.fill>=1)api.stop();return true},
  pick(x,y){const k=pick(s,x,y,kernel.contents);if(k){api.stop();c.fill=1;choose(k==='N'?1:0)}},
  reset(){c.fill=0},
  advance(){move(Math.min(1,(last+1)/6))}
 }
}
