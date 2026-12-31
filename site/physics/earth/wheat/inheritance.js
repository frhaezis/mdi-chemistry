import {V,btn,text,hint,sub,select,box,table,switcher} from './widgets.js';
import {T,bundle,ball,random,pick} from './geometry.js';
import {chromosomes} from './trials.js';
import {pct,mint,gold,rose,blue} from './plot.js';

export const subgenomes=['A','B','D'],tones=[0x60cda8,0xffbc74,0x83a6f0];
export const originNames=['Предок A','Родство B','Двузернянка','Донор D','Мягкая пшеница'];
const ancestral=[
 ['AA · 2n = 14','Одна из линий, близких к Triticum urartu, дала субгеном A. Культурная однозернянка — родственница этой ветви.'],
 ['BB · 2n = 14','Предок субгенома B близок к Aegilops speltoides. Схема оставляет точный вид предка открытым.'],
 ['AABB · 2n = 28','Объединение двух геномов с последующим удвоением дало тетраплоидную ветвь. К ней относятся двузернянка и твёрдая пшеница.'],
 ['DD · 2n = 14','Дикий злак Aegilops tauschii внёс геном D при гибридизации с тетраплоидной пшеницей.'],
 ['AABBDD · 2n = 6x = 42','У Triticum aestivum семь групп по три пары. Гомологи принадлежат одной паре. Гомеологи — родственные хромосомы разных субгеномов.']
];
const sizes=[.96,1.08,1.03,.86,1.04,.87,.96];
export function chromatid(b,p,size,side,color,id,spread=1){
 const start=p.clone().add(V(side*.12*size,0,.023));
 for(const k of [-1,1]){
  const end=start.clone().add(V(side*.22*size*spread,k*size*(k===1?.83:1.04),0));
  b.rod(start,end,size*.115,color,id);
  b.ball(end,size*.115,color,id)
 }
 b.ball(start,.119*size,0xf5df9d,id)
}
export function karyotype(api){
 const {s,panel,config:c}=api;
 const cfg=c.kary??={species:4,index:9,tree:false};
 const set=([species,chr])=>{cfg.species=species;cfg.index=chr;api.refresh()};
 const groups=[[0],[1],[0,1],[2],[0,1,2]],alts=[0,1,0,2,0];
 s.frame(13.45,8.65);
 let brush;
 const has=i=>groups[cfg.species].includes(i%3);
 const selectChr=i=>set([cfg.species,i]);
 const branch=i=>set([i,Math.floor(cfg.index/3)*3+alts[i]]);
 // Two reticulations, not a ladder of successively improved cultivars.
 const junctions=[V(-4.92,2.4,0),V(-4.92,-2.36,.1),V(-.61,1.58,0),V(-.61,-2.36,.08),V(4.36,.04,0)];
 const captions=['AA','BB*','AABB','DD','AABBDD'];
 function origin(b){
  for(const [from,to] of [[0,2],[1,2],[2,4],[3,4]]){
   const path=new T.CatmullRomCurve3([
    junctions[from].clone().add(V(.91,0,-.4)),
    junctions[from].clone().add(V(1.47,0,-.56)),
    junctions[to].clone().add(V(-1.6,(from%2?-.31:.31),-.44))
   ]);
   for(let j=1;j<=18;j++)b.rod(path.getPoint((j-1)/18),path.getPoint(j/18),.037,0x92b6bb,to);
   const end=path.getPoint(1);
   for(const sign of [-1,1])b.rod(end,end.clone().add(V(-.21,sign*.15,0)),.037,0xa0c9d4,to)
  }
  for(const [i,p] of junctions.entries()){
   const n=groups[i].length;
   for(const [j,g] of groups[i].entries()){
    const color=new T.Color(tones[g]).multiplyScalar(cfg.species===i?1.32:.78);
    for(let k=0;k<7;k++){
     const pos=p.clone().add(V((k-3)*.338,((n-1)*.5-j)*.62,0));
     for(const sign of [-1,1])for(const dir of [-1,1])chromatid(b,pos.clone().add(V(.079*sign,0,0)),sizes[k]*.204,dir,color,i,.47)
    }
   }
  }
 }
 function position(i){
  const n=groups[cfg.species],k=n.indexOf(i%3);
  return V((Math.floor(i/3)-3)*1.69,((n.length-1)*.5-k)*2.34-.18,0)
 }
 function render(){
  const paint=b=>{
   if(cfg.tree)return origin(b);
   for(let i=0;i<21;i++){
    if(!has(i))continue;
    const center=position(i),id=Math.floor(i/3);
    const color=new T.Color(tones[i%3]).multiplyScalar(i===cfg.index?1.32:(id===Math.floor(cfg.index/3)?.9:.58));
    for(const sign of [-1,1])for(const dir of [-1,1])chromatid(b,center.clone().add(V(.397*sign,0,0)),sizes[id]*.78,dir,color,i,.66)
   }
  };
  if(!brush)brush=bundle(s.group,680,paint,2);
  else{brush.begin();paint(brush);brush.end()}
 }
 return {
  title:'Три субгенома',
  build(){
   render();
   panel.append(switcher(['Кариотип','Родство'],+cfg.tree,i=>{cfg.tree=!!i;s.reset();api.refresh()}),
    select(originNames.map((name,i)=>[i,name]),cfg.species,n=>branch(+n),'Ветвь происхождения'),
    sub(ancestral[cfg.species][0]),text(ancestral[cfg.species][1]));
   if(cfg.tree){
    for(const [i,p] of junctions.entries())api.tag(captions[i],p.clone().add(V(0,-.48-groups[i].length*.29,0)),()=>branch(i),i===cfg.species?'hot':'');
    api.legend(['A',mint],['B',gold],['D',blue]);
    panel.append(hint('Два объединения геномов. Каждое связано с гибридизацией и восстановлением парности хромосом. Звёздочка у BB обозначает реконструированную предковую линию.'));
    api.next('Рассмотреть хромосомы',()=>{cfg.tree=false;api.refresh()});
    api.link('Сравнить колосья',()=>api.change(1));
    api.caption('Выберите ветвь родства');
    return
   }
   if(cfg.species!==4){
    api.next('К гексаплоиду AABBDD',()=>set([4,cfg.index]))
   }
   panel.append(select(chromosomes.map((v,i)=>[i,'Пара '+v]).filter(([i])=>has(i)),cfg.index,v=>selectChr(+v),'Пара хромосом'));
   const group=Math.floor(cfg.index/3);
   panel.append(hint('Хромосома '+chromosomes[cfg.index]+'. Две хромосомы в каждой паре показаны после репликации. Сестринские хроматиды соединены в области центромеры.'));
   for(let i=0;i<7;i++)api.tag(String(i+1),V((i-3)*1.69,3.55,0),()=>selectChr(i*3+cfg.index%3),'plain');
   for(const g of groups[cfg.species]){
    api.tag(subgenomes[g],position(g).add(V(-1.06,0,0)),()=>selectChr(group*3+g),'plain')
   }
   api.tag(chromosomes[cfg.index],position(cfg.index).add(V(0,.96,.52)),()=>api.change(3),'hot');
   api.legend(['A',mint],['B',gold],['D',blue]);
   panel.append(box(sub('Копии одного семейства'),
    text('Rht-A1, Rht-B1 и Rht-D1 расположены на 4A, 4B и 4D. Аллели Rht-B1a и Rht-B1b занимают один локус в B.'),
    btn('Выбрать 4B',()=>set([4,10]))));
   api.next('Мейоз и сцепление',()=>api.change(3));
   api.link('Маркеры и QTL',()=>api.go('mapping',1));
   api.caption('По горизонтали — группы 1–7 · по вертикали — субгеномы')
  },
  pick(x,y){const i=pick(s,x,y,brush);if(i!=null)(cfg.tree?branch:selectChr)(i)},
  advance(){api.change(3)},
  reset(){cfg.species=4;cfg.index=9;cfg.tree=false}
 }
}
const stages=[
 ['Гомологи','Один гомолог несёт сочетание AB, второй — ab. Здесь A и B обозначают два маркера на одной паре.'],
 ['Синапсис','В профазе I после репликации сближаются два гомолога. У каждого две сестринские хроматиды.'],
 ['Кроссинговер','Между двумя несестринскими хроматидами происходит взаимный обмен участками. Переместите точку обмена.'],
 ['Первое деление','Гомологи расходятся. Сестринские хроматиды ещё соединены.'],
 ['Второе деление','Сёстры разделяются. Появляются четыре гаплоидных продукта мейоза.'],
 ['Расщепление','Случайное сочетание гамет F₁ даёт поколение F₂. Выборка меняется от посева к посеву.']
];
export function gametes(cut){
 // Two marker positions on a single model bivalent.
 return [0,1,2,3].map((n)=>{
  const allele=t=>(n<2)!==((n===1||n===2)&&t>cut);
  return (allele(.28)?'A':'a')+(allele(.71)?'B':'b')
 })
}
export function meiosis(api){
 const {s,panel,config:c}=api;
 const cfg=c.cross??={stage:2,cut:.47,r:.16,n:96,seed:27};
 const brush=bundle(s.group,460,()=>{},2);
 const tagAt=k=>{
  if(cfg.stage===0&&(k===1||k===2))return null;
  const pair=k<2?-1:1;
  if(cfg.stage===0)return V(pair*2.36,-2.85,.35);
  const x=cfg.stage===3?pair*2.91+(k%2?1:-1)*.58:(k-1.5)*(cfg.stage>=4?2.54:.9);
  return V(x,-2.85,.35)
 };
 const shell=Array.from({length:4},()=>ball(s.group,V(),1,0x63acbe,.07,{side:T.BackSide}));
 s.frame(12.4,8.3);
 const colors=[0x76acd9,0xfc976e];
 let heads=[],info;
 function render(){
  const n=cfg.stage;
  brush.begin();
  const labels=gametes(cfg.cut);
  function point(i,t){
   const k=i===0||i===3;
   const sign=i<2?-1:1;
   let x=sign*(n===0?2.36:n===3?2.91:n>=4?2.54:.73)+sign*(k?1:-1)*(n>=4?1.27:n===3?.48:.35);
   if(n===0)x=sign*2.36;
   if(n===2&&!k)x*=1-2*T.MathUtils.smoothstep(t,cfg.cut-.09,cfg.cut+.09);
   return V(x+.118*Math.sin(7*t+i),2.42-4.91*t,.08*Math.sin(9*t+i))
  }
  for(let i=0;i<4;i++){
   if(!n&&(i===1||i===2)){shell[i].visible=false;continue}
   const exchanged=n>=2&&(i===1||i===2);
   const pieces=Array.from({length:25},(_,j)=>j/24);
   if(exchanged){pieces.push(cfg.cut);pieces.sort((a,b)=>a-b)}
   for(let j=1;j<pieces.length;j++){
    const t=pieces[j-1],end=pieces[j];
    const swapped=exchanged&&t>=cfg.cut;
    const color=colors[+((i>=2)!==swapped)];
    brush.rod(point(i,t),point(i,end),.176,color,i);brush.ball(point(i,t),.176,color,i)
   }
   for(const p of [.28,.71])brush.ball(point(i,p),.227,p===.28?0xffdc87:0x5de9c6);
   const p=point(i,.48);brush.ball(p,.184,0xf6e4cc);
   heads[i].textContent=n>=2?labels[i]:i<2?'AB':'ab';
   const cells=n<=2?1:n===3?2:4;
   shell[i].visible=i<cells;
   shell[i].position.x=(i-(cells-1)*.5)*(cells===2?5.8:2.54);
   shell[i].scale.set(cells===1?4.51:cells===2?2.37:1.19,3.66,1.53)
  }
  const between=cfg.cut>=.28&&cfg.cut<.71;
  info.textContent=n<2?'Для наглядности показана одна пара из 21.':between?'Обмен разделяет метки A и B. Рекомбинантны две хроматиды из четырёх.':'Обе метки унаследованы вместе. Между ними обмена не было.';
  brush.end();s.redraw()
 }
 const choose=i=>{cfg.stage=i;api.refresh()};
 function seed(){
  const rng=random(cfg.seed);
  const a=[0,0,0],hap=[0,0,0,0];let changes=0;
  function gamete(){
   const base=rng()<.5;
   const cross=rng()<cfg.r;
   if(cross)changes++;
   hap[base?cross?1:0:cross?2:3]++;
   return +base
  }
  for(let i=0;i<cfg.n;i++){
   const x=gamete(),y=gamete();a[2-x-y]++
  }
  table(panel,['F₂','AA','Aa','aa'],[['Посев',...a.map(String)],['Ожидание','¼','½','¼']]);
  table(panel,['Гаметы','AB','Ab','aB','ab'],[['Число',...hap.map(String)]]);
  panel.append(hint('Из '+(cfg.n*2)+' гамет '+changes+' рекомбинантны по двум маркерам. Это выборка многих мейозов.'))
 }
 return {
  title:'Мейоз пшеницы',
  build(){
   panel.append(select(stages.map(([k],i)=>[i,(i+1)+' · '+k]),cfg.stage,v=>choose(+v),'Стадия мейоза'),text(stages[cfg.stage][1]));
   info=hint('');panel.append(info);
   heads=Array.from({length:4},(_,i)=>api.tag('',()=>tagAt(i)));
   api.legend(['Мать',blue],['Отец',rose],['A / a',gold],['B / b',mint]);
   if(cfg.stage===5){
    panel.append(select([.01,.05,.16,.3,.5].map(v=>[v,'Рекомбинация '+pct(v)]),cfg.r,v=>{cfg.r=+v;api.refresh()},'Частота рекомбинации'));
    seed();api.next('Повторить посев',()=>{cfg.seed++;api.refresh()})
   }else api.next(stages[cfg.stage+1][0],()=>choose(cfg.stage+1));
   if(cfg.stage>=2&&cfg.stage<5)api.scrub('Точка обмена',.94,cfg.cut,v=>{cfg.cut=v;render()},v=>pct(v),.01,.06);
   else api.caption(cfg.stage===5?'Частота в популяции независима от одной показанной клетки':'Два маркера на одной паре гомологов');
   api.link('К высоте стебля',()=>api.change(4));
   api.link('Потомство для QTL',()=>api.go('mapping',1));
   render()
  },
  advance(){choose((cfg.stage+1)%6)},reset(){cfg.stage=0;cfg.cut=.47}
 }
}
