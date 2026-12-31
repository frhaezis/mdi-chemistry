import {V,tau,btn,text,range,readout,hint,sub,check,select,note,switcher} from './widgets.js';
import {bundle,ball,rod,at} from './geometry.js';
import {cluster,inflorescence,encounter,markerLeaf,blade,bend,stalk} from './botany.js';
import {karyotype,meiosis} from './inheritance.js';
import {fmt,pct,clamp} from './plot.js';

function anatomy(api){
 const {s,panel,config:c}=api;
 const cfg=c.ear??={node:-1,open:.78,maturity:.64};
 const plant=cluster(s.group,-.72,-2.61,0);
 plant.rotation.z=-.27;plant.rotation.y=-.58;
 const stem=rod(plant,V(0,-5,0),V(),.075,0x7d9438);
 const leaf=markerLeaf(plant,V(0,-1.23,0),-1);
 const ear=inflorescence(plant);
 const home=()=>{cfg.node=-1;s.reset();position();api.refresh()};
 function position(){
  const local=cfg.node>=0;
  ear.open(cfg.node,cfg.open);ear.color(cfg.maturity);
  stem.visible=leaf.visible=!local;
  if(local){
   const {head,base}=ear.units[cfg.node];
   plant.rotation.set(-.45,-head.rotation.y-.16,-head.rotation.z);
   const p=base.clone().add(V(0,.76,0).applyQuaternion(head.quaternion));
   plant.position.copy(p.applyQuaternion(plant.quaternion)).negate();
   s.frame(3.55,3.04)
  }else{
   plant.rotation.set(.053,-.58,-.31);
   plant.position.set(-.85,-2.89,0);
   s.frame(5.36,8.06)
  }
  s.redraw()
 }
 const choose=i=>{cfg.node=i;s.reset();position();api.refresh(true)};
 position();
 return {
  title:'Колос мягкой пшеницы',
  build(){
   panel.append(sub('Triticum aestivum · долина Евфрата'));
   if(cfg.node<0){
    panel.append(text('Вдоль оси чередуются колоски. В каждом несколько цветков. После оплодотворения из завязей формируются зерновки.'),hint('Коснитесь одного колоска или приблизьтесь к середине колоса.'));
    api.next('Рассмотреть колосок',()=>choose(7));
    api.link('К флаговому листу',()=>api.go('optics',0));
    api.scrub('Налив зерна',1,cfg.maturity,v=>{cfg.maturity=v;position()},v=>pct(v),.01,.04)
   }else{
    panel.append(select(ear.units.map((_,i)=>[i,'Колосок '+(i+1)]),cfg.node,n=>choose(+n),'Колосок'),
     text('Две колосковые чешуи у основания охватывают сразу несколько цветков. Ость отходит от наружной цветковой чешуи. Раздвиньте их и поверните модель.'));
    const current=ear.units[cfg.node];
    const location=o=>o.getWorldPosition(V()).applyMatrix4(s.group.matrixWorld.clone().invert());
    api.tag('Зерновка',()=>location(current.fruits[1]).add(V(0,.86,.16)),()=>api.go('season',4),'hot');
    api.tag('Чешуя',()=>location(current.blades[0].blade).add(V(-.9,-.08,.24)));
    api.tag('Ость',()=>location(current.blades[6].blade.children[0]));
    api.scrub('Раздвинуть чешуи',1,cfg.open,v=>{cfg.open=v;position()},v=>pct(v),.01);
    api.next('Внутрь зерновки',()=>api.go('season',4));api.link('Весь колос',home)
   }
   panel.append(note('Сколько углерода даёт колос?',hint('На свету зелёные ости и чешуи ассимилируют углерод и могут повторно фиксировать CO₂, выделяемый при дыхании зерновок. Доля источников меняется с сортом, сроком и орошением.'),
    btn('Выбрать источник ¹³C',()=>api.go('season',4),'lesson-link')));
   api.link('Неолит Плодородного полумесяца',()=>api.change(1));
   api.link('Рост и созревание',()=>api.go('season',0));
   api.link('В посев у Евфрата',()=>api.trail('plant'))
  },
  pick(x,y){
   const n=encounter(s,x,y,ear.root);
   if(n!=null){if(cfg.node<0)choose(n);else api.go('season',4)}
  },
  advance(){if(cfg.node<0)choose(7);else api.go('season',4)},
  out(){if(cfg.node>=0){home();return true}},
  reset(){cfg.node=-1;cfg.maturity=.64;cfg.open=.78;position()}
 }
}
function domestication(api){
 const {s,panel,config:c}=api;
 const cfg=c.shatter??={t:.13,site:0,run:false,a:false,b:false};
 s.frame(10.24,10.22);
 const specimens=[];
 for(let i=0;i<2;i++){
  const group=cluster(s.group,i?2.16:-2.16,-2.55,0);
  group.rotation.set(.03,-.53,(i?-.095:.095));
  const ear=inflorescence(group,{slender:true,kernels:false,count:14,seed:217+i});
  ear.color(1);specimens.push(ear);
  rod(group,V(0,-3.3,0),V(),.077,0xb48432)
 }
 let bar,info;
 function render(){
  specimens[0].shatter(cfg.t,2.25);
  const fixed=!cfg.a&&!cfg.b;
  specimens[1].shatter(fixed?0:cfg.t,2.25);
  info.textContent=fixed?'В этом упрощённом опыте обе копии утратили функцию. Справа ось не распадается, при жатве остаётся больше колосков.':'В опыте справа осталась функциональная копия. Показан возврат к ломкой оси. Точная прочность зависит и от других генов.';
  bar(cfg.t);s.redraw()
 }
 const restart=()=>{cfg.t=0;cfg.run=true;api.play();render()};
 return {
  title:'Когда колос не осыпается',
  build(){
   api.tag('Дикая',V(-2.2,4.54,.18));api.tag('Культурная',V(2.2,4.54,.18));
   panel.append(sub('Неолит · двузернянка AABB'),
    switcher(['Телль-Букрас','Телль-Халула'],cfg.site,n=>{cfg.site=n;api.refresh()}),
    text(cfg.site?'Выше по Евфрату археоботаники изучают набор культур другого поселения. Эту находку нельзя считать единственным очагом одомашнивания.':
     'На правом берегу Евфрата, к юго-востоку от Дейр-эз-Зора, найдены остатки однозернянки и двузернянки. Сравним две формы двузернянки.'),
    hint('Слева и справа реконструкции. Зрелая ось дикой формы распадается на отдельные колоски. Прочная ось сохраняет зерно при сборе.'));
   api.next('Встряхнуть оба колоса',restart);
   info=hint('');
   panel.append(sub('Функциональные копии справа'),
    check('BTR1-A',cfg.a,v=>{cfg.a=v;render()}),check('BTR1-B',cfg.b,v=>{cfg.b=v;render()}),info);
   api.link('Откуда взялся геном D',()=>api.change(2));
   api.link('К дикой двузернянке и NAM-B1',()=>api.go('breeding',2));
   bar=api.scrub('Осыпание',1,cfg.t,x=>{cfg.t=x;cfg.run=false;render()},v=>pct(v),.005);
   render()
  },
  tick(dt){
   if(!cfg.run)return false;
   cfg.t=clamp(cfg.t+dt*.44);
   if(cfg.t===1)cfg.run=false;
   render();return true
  },
  reset(){cfg.t=0;cfg.a=cfg.b=cfg.run=false},
  advance:restart
 }
}
function revolution(api){
 const {s,panel,config:c}=api;
 const cfg=c.rht??={wind:.26,response:1,swap:false};
 const buffers=bundle(s.group,1024,()=>{},2);
 const leaves=Array.from({length:24},()=>blade(s.group));
 Array.from({length:2},(_,i)=>ball(s.group,V(i?2.36:-2.36,-3.39,-.21),V(1.37,.19,1.14),0x6a4830));
 s.frame(11.62,9.43);
 let result,phase=0;
 function render(t){
  const heights=[];
  buffers.begin();
  for(let i=0;i<2;i++){
   const reduced=i===1&&!cfg.swap;
   const h=4.01+cfg.response*(reduced?.41:1.88);
   const stress=cfg.wind*(h/5.91)**2;
   const falling=clamp((stress-.5)*2.1);
   const angle=(.03+.1*stress+1.05*falling)+.078*Math.sin(t*2.7+i)*stress;
   heights.push(falling>.46?'Полегание':fmt(Math.cos(angle)*h/5.91*110,0)+' см');
   for(let j=0;j<3;j++){
    const tilt=(.17*(j-1))+(i===1?1:-1)*angle;
    const base=V((i?2.36:-2.36)+(j-1)*.18,-3.25,j===1?.06:-.31);
    const top=stalk(buffers,base,1.095,j===1?h:h*.91,tilt,0x84b450,0xd4c25a);
    for(let k=0;k<4;k++){
     const v=k*tau*.42+j*1.72;
     const dir=V(Math.cos(v),0,Math.sin(v));
     const p=at(base,top,.26+.19*k);
     bend(leaves[i*12+j*4+k],p,1.85-.1*k,dir,.42+Math.abs(tilt)*.64,1.86,.18)
    }
   }
  }
  buffers.end();result(...heights);s.redraw()
 }
 return {
  title:'Зелёная революция',
  build(){
   api.tag('Rht-B1a',V(-2.34,-3.99,.2));
   api.tag(cfg.swap?'Rht-B1a':'Rht-B1b',V(2.34,-3.99,.2));
   panel.append(sub('XX век · два стеблестоя'),
    text('Гиббереллины способствуют росту междоузлий. Аллель Rht-B1b даёт более устойчивую к удалению форму репрессора DELLA. Стебель слабее реагирует на гормон и остаётся короче.'));
   result=readout(panel,[['Слева'],['Справа']]);
   panel.append(range('Действие гиббереллина',0,1,cfg.response,.01,v=>{cfg.response=v;render(phase)},x=>pct(x)),
    check('Одинаковые аллели',cfg.swap,v=>{cfg.swap=v;api.refresh()}),
    hint('Увеличьте ветер. Изменение высоты здесь показано в условном опыте при одинаковой прочности соломины. Риск полегания зависит также от корней и условий поля.'));
   api.next('К современному полю',()=>api.go('field',0));
   api.link('Проследить сезон',()=>api.go('season',0));
   api.link('Локус на 4B',()=>{c.kary={index:10,species:4};api.change(2)});
   api.scrub('Ветер',1,cfg.wind,v=>{cfg.wind=v;render(phase)},v=>pct(v),.01);
   render(phase)
  },
  tick(dt){phase+=dt;render(phase);return true},
  reset(){cfg.wind=.26;cfg.swap=false;cfg.response=1}
 }
}
export function experiment(api){
 return {
  subtitle:'Евфрат · пшеница',
  tabs:['Колос','Неолит','Геномы','Мейоз','Высота'],
  scene:i=>[anatomy,domestication,karyotype,meiosis,revolution][i](api),
  note:'Сравнительные реконструкции органов, эпох и хромосом. Историю десятков популяций нельзя вывести из одного сирийского поселения или из одной мутации. Размеры хромосом и органов условны.',
  sources:[
   ['Телль-Букрас · раскопки','https://www.cambridge.org/core/journals/proceedings-of-the-prehistoric-society/article/bouqras-revisited-preliminary-report-on-a-project-in-eastern-syria/EEF446CFC06DC9FAD2FD26A27B3D337E'],
   ['Культурная пшеница Евфрата','https://www.persee.fr/doc/paleo_0153-9345_1985_num_11_2_4371'],
   ['Телль-Халула','https://link.springer.com/article/10.1007/BF00189445'],
   ['Гены BTR1 у двузернянки','https://www.sciencedirect.com/science/article/pii/S0168945219303322'],
   ['Rht-B1b и высота растений','https://pmc.ncbi.nlm.nih.gov/articles/PMC9187632/']
  ]
 }
}
