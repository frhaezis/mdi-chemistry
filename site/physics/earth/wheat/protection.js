import {V,tau,btn,text,range,readout,hint,sub,check,row,select} from './widgets.js';
import {T,ball,rod,emit,bilayer,protein,bundle,rotation,mesh,tube,pick,at} from './geometry.js';
import {deposit,names,formulas} from './pigments.js';
import {fmt,pct,gold,rose,blue,clamp} from './plot.js';
import {flagLeaf} from './botany.js';
import {fates} from './photochemistry.js';

export function shadow(api,exp){
 const {s,panel}=api;
 const blade=flagLeaf(s.group);
 s.frame(11,5.7);
 const patch=mesh(s.group,new T.TorusGeometry(.44,.022,10,64),0xe2ffd3,1,{emissive:0x427e3a});
 patch.position.copy(blade.curve(.49,0)).z+=.15;
 const pulse=emit(s.group,0xe34943,.082);pulse.position.copy(patch.position);pulse.position.z+=.08;
 const ends=[V(-3.52,3.8,2.1),V(3.43,3.25,2.2)],beams=[];
 const view=patch.position.clone();
 for(const [i,p] of ends.entries()){
  const normal=p.clone().sub(view);
  const lens=mesh(s.group,new T.CylinderGeometry(.13,.22,normal.length(),32),i?0xe3665d:0x7ccbf3,.21);
  lens.position.copy(at(p,view,.5));lens.quaternion.setFromUnitVectors(V(0,1,0),normal.normalize());beams.push(lens)
 }
 let display,tag,last;
 return {
  title:'Тень уходит',
  build(){
   tag=api.tag('Область PAM',()=>view.clone().add(V(0,-.96,.28)),()=>api.change(4),'light');
   api.tag('Свет',V(-2.16,1.96,1.15),()=>api.change(1));
   display=readout(panel,[['Свет, мкмоль м⁻² с⁻¹'],['pH люмена'],['Y(II)'],['NPQ'],['PRI'],['NDVI']]);
   panel.append(hint('Первые 30 секунд лист в темноте. После включения света тень соседнего листа уходит за семь секунд. Выберите момент на кривой.'),
    row(btn('Тень',()=>exp.seek(40)),btn('На свету',()=>exp.seek(64)),btn('В темноте',()=>exp.seek(exp.run.relax+15))));
   api.next('К PsbS и ксантофиллам',()=>api.change(1));
   exp.controls();
   api.link('Изображение HSI',()=>api.go('optics',2))
  },
  update(p,h){
   const b=clamp((p.time-42)/7);
   const v=b*(2-b)*9;
   if(last!==v){last=v;blade.shadow(v)}
   beams[0].visible=p.active;beams[0].material.opacity=.06+.27*p.I;
   beams[1].visible=exp.c.measuring;beams[1].material.opacity=.08+p.f*.53;
   pulse.visible=exp.c.measuring;pulse.scale.setScalar(.6+p.f*2);
   tag.textContent=p.time<30?'Темнота':!p.active?'Релаксация':b<.42?'Тень':'На свету';
   display(Math.round(1000*p.I),fmt(p.lumen),fmt(p.yII,3),fmt(p.npq),fmt(h.pri,3),fmt(h.ndvi,3))
  }
 }
}
const dyes=['XAT','QDL','5X6'];
export function cycle(api,exp){
 const {s,panel}=api,c=exp.c;
 const displays=[],parts=[];
 s.frame(12.4,6.65);
 const sensor=new T.Group();s.group.add(sensor);
 bundle(sensor,550,b=>{
  bilayer(b,5.85,.56,-.92,.17,[[-1.71,-.43]]);
  for(let i=0;i<4;i++){
   const x=-1.05+(i-1.5)*.255;
   b.ball(V(x,0,-.43),V(.23,.94,.25),0x6daaa3,null,rotation(.01,0,.2*(i%2?1:-1)));
   b.ball(V(x,-.78,-.41),.176,0xd78e55)
  }
 });
 sensor.position.set(-2.95,.34,0);
 const vde=ball(sensor,V(.5,-1.62,0),V(.56,.36,.4),0xc78766);
 const protons=Array.from({length:12},(_,i)=>ball(sensor,V(-2.5+.43*i,-1.6-.13*Math.sin(i),0),.087,0xff8572));
 for(let k=0;k<3;k++){
  const group=new T.Group();s.group.add(group);
  const m=deposit(group,dyes[k]);
  let a=m.coords[0],b=a;
  for(const p of m.coords)for(const q of m.coords)if(p.distanceToSquared(q)>a.distanceToSquared(b)){a=p;b=q}
  group.quaternion.setFromUnitVectors(a.clone().sub(b).normalize(),V(1,0,0));
  group.scale.setScalar(2.16/m.radius);
  group.position.set(3.12,2.06-k*1.94,.04);
  const background=rod(s.group,V(.95,1.56-k*1.94,0),V(5.18,1.56-k*1.94,0),.035,0x405e60);
  const fill=rod(s.group,V(.95,1.56-k*1.94,.045),V(5.18,1.56-k*1.94,.045),.048,[0xff985b,0xffc15e,0xff725b][k]);
  parts.push({group,m,background,fill})
 }
 const focus=k=>{
  c.dye=k;
  s.focus(k<0?V():parts[k].group.position,k<0?1:2.08);
  api.refresh()
 };
 let show;
 return {
  title:'Ксантофилловый цикл',
  build(){
   api.tag('PsbS',V(-4,1.78,0),()=>focus(-1));
   api.tag('VDE',()=>vde.getWorldPosition(V()).applyMatrix4(s.group.matrixWorld.clone().invert()).add(V(0,-.62,0)));
   dyes.forEach((key,i)=>displays[i]=api.tag(names[key],V(3.12,2.76-i*1.94,0),()=>focus(i)));
   panel.append(select([[-1,'Весь цикл'],...dyes.map((key,i)=>[i,names[key]])],c.dye,n=>focus(+n),'Ксантофилл'));
   if(c.dye>=0){
    const key=dyes[c.dye];
    panel.append(sub(formulas[key]),hint(['Две эпоксидные группы.','После первого шага остаётся одна эпоксидная группа.','Обе эпоксидные группы удалены.'][c.dye]+' Координаты wwPDB CCD · '+key+'. Без атомов водорода.'))
   }
   show=readout(panel,[['pH люмена'],['PsbS с H⁺'],['qE, отн. ед.'],['Время жизни'],['Выход флуоресценции']]);
   panel.append(check('Вклад PsbS в qE',c.qE,v=>exp.set('qE',v)),
    check('Деэпоксидаза VDE',c.vde,v=>exp.set('vde',v)),
    hint('Закисление люмена включает VDE. Слабый свет даёт время обратному превращению с участием ZEP. PsbS теряет протон быстрее, чем исчезает зеаксантин.'));
   api.next('Посмотреть судьбу возбуждения',()=>api.go('systems',0));
   exp.controls();
   api.link('К миграции LHCII',()=>api.change(2))
  },
  update(p){
   const pool=[1-p.A-p.Z,p.A,p.Z];
   pool.forEach((q,i)=>{
    const fill=parts[i].fill;
    fill.scale.y=Math.max(.001,q);fill.position.x=.95+2.115*q;
    displays[i].textContent=names[dyes[i]]+' · '+pct(q)
   });
   vde.position.y=-1.81+(c.vde?.81:0)*p.psbs;
   protons.forEach((o,i)=>{
    o.visible=i<2+(7.45-p.lumen)*4.7;
    o.position.y=i<4&&p.psbs>(i+1)*.19?-.88:-1.45-.5*Math.sin(i*8+p.time*.08);
    o.position.x=i<4&&p.psbs>(i+1)*.19?-1.42+.25*i:-2.5+.43*i
   });
   const f=fates({qE:p.quick,damage:p.damage,open:p.qL});
   show(fmt(p.lumen),pct(p.psbs),fmt(p.quick),fmt(f.lifetime*1000,0)+' пс',pct(f.fluor,1))
  },
  pick(x,y){const i=parts.findIndex(p=>pick(s,x,y,p.m.br)!=null);if(i>=0)focus(i)},
  out(){if(c.dye>=0){focus(-1);return true}},
  reset(){c.dye=-1}
 }
}
function antenna(parent){
 return bundle(parent,48,b=>{
  for(let i=0;i<3;i++)for(let j=0;j<6;j++){
   const phi=tau*i/3,theta=tau*j/6;
   const p=V(.51*Math.cos(phi)+.23*Math.cos(theta),0,.51*Math.sin(phi)+.23*Math.sin(theta));
   b.ball(p,V(.182,.73,.182),j%2?0xa9d24a:0x50955f,1,rotation(0,theta,.12))
  }
 },2)
}
export function redistribution(api,exp){
 const {s,panel}=api,c=exp.c;
 s.frame(12.4,6.45);
 const moving=new T.Group();s.group.add(moving);
 const movable=antenna(moving);
 const phosphate=ball(moving,V(-.21,.87,0),.161,0xffb345);
 const core=bundle(s.group,1150,b=>{
  bilayer(b,12,.51,-1,.18,[[-5,-2.8],[-1.15,1.08],[2.99,5]]);
  protein(b,'ps2',V(-4,0,0),.165,0,0);protein(b,'b6f',V(0,0,-.52),.158,0,2);
  protein(b,'ps1',V(3.98,0,0),.166,0,3)
 });
 const kinase=ball(s.group,V(-.91,.91,.03),V(.5,.32,.38),0xa177bf);
 const pool=Array.from({length:10},(_,i)=>ball(s.group,V(-1.44+i*.32,-1.81,.16),.101,0x6aa9ab));
 let update,verb,movingTag;
 return {
  title:'Переходы состояний',
  build(){
   api.tag('ФСII',V(-4,1.87,0),()=>api.go('systems',0));api.tag('ФСI',V(4,1.86,0));
   api.tag('b₆f',V(0,1.9,-.51),()=>api.go('systems',2));api.tag('Пул PQ',V(0,-2.44,0));
   movingTag=api.tag('LHCII',()=>moving.position.clone().add(V(0,-1.37,.19)));
   update=readout(panel,[['Доля PQH₂'],['Подвижная LHCII у ФСI']]);
   verb=text('');panel.append(verb,
    range('Баланс возбуждения',-1,1,c.balance,.05,v=>exp.set('balance',v),v=>v===0?'Поровну':(v>0?'ФСII +':'ФСI +')+pct(Math.abs(v))),
    check('Подвижная антенна',c.mobile,v=>exp.set('mobile',v)),
    hint('Сравните баланс при одной и той же освещённости. Фосфорилируется лишь часть LHCII. Одна перемещающаяся антенна показывает положение равновесия ансамбля.'));
   api.legend(['PQH₂',gold],['PQ',blue],['Фосфат',rose]);
   exp.controls();api.link('К ремонту D1',()=>api.change(3))
  },
  update(p){
   const active=p.redox>.4&&p.active&&c.mobile;
   kinase.material.color.setHex(active?0xf9aa59:0x835fb9);
   phosphate.visible=p.LHC>.16;
   pool.forEach((o,i)=>o.material.color.setHex(i<p.redox*10-.5?0xffba57:0x7eb8ed));
   moving.position.set(-2.27+p.LHC*4.54,.18,1.26+.26*Math.sin(Math.PI*p.LHC));
   movingTag.textContent=phosphate.visible?'P–LHCII':'LHCII';
   update(pct(p.redox),pct(p.LHC));
   verb.textContent=!c.mobile?'Перенос антенны отключён в модели.':active?
    'Окисление PQH₂ у b₆f связано с активацией STN7. Часть LHCII уходит к ФСI.':
    'При окисленном пуле PQ фосфатаза PPH1/TAP38 снимает фосфат. Антенна возвращается к ФСII.'
  },
  pick(x,y){
   const hit=pick(s,x,y,core,movable);
   if(hit===2)api.go('systems',2);if(hit===1||hit===0)api.go('systems',0)
  }
 }
}

const repairSteps=[
 ['Стопка гран','Поток света повреждает часть реакционных центров. Доля доступных центров зависит от скорости ремонта.'],
 ['К краю граны','Мономер ФСII переходит к открытому мембранному участку. Часть антенны и CP43 отделяется.'],
 ['Удаление D1','Протеазы FtsH и Deg участвуют в удалении повреждённого D1. Остальные части комплекса можно использовать повторно.'],
 ['Трансляция psbA','Хлоропластная рибосома 70S считывает мРНК psbA. Новый D1 встраивается в тилакоидную мембрану.'],
 ['Повторная сборка','Возвращаются CP43 и другие субъединицы. Светозависимая сборка кластера Mn₄CaO₅ восстанавливает окисление воды.'],
 ['Снова в гране','После восстановления димер ФСII возвращается в стопку. Медленный ремонт и быстрое снятие qE идут в разных масштабах времени.']
];
export function repair(api,exp){
 const {s,panel}=api,c=exp.c;
 s.frame(13.3,7.8);
 const assembly=new T.Group();s.group.add(assembly);
 const cp=new T.Group();assembly.add(cp);
 bundle(s.group,1430,b=>{
  bilayer(b,14,.5,-1);
  for(const side of [-1,1])for(let i=0;i<2;i++){
   const pos=V(-4.42,side*(1.68+1.25*i),-.91);
   b.ball(pos,V(3.43,.44,1),0x579076);
   b.ball(pos.clone().add(V(0,-.08,.12)),V(3.42,.39,1),0x33564a)
  }
  protein(b,'ps2',V(-4.96,0,0),.145)
 });
 const d1=new T.Group();assembly.add(d1);
 bundle(assembly,68,b=>{
  for(let i=0;i<18;i++){
   const theta=i*tau/18;
   b.ball(V(Math.cos(theta)*.92,.1*Math.cos(theta),Math.sin(theta)*.61),V(.29,.76,.29),
    i%2?0x429870:0x61b28b,null,rotation(.08,0,.1*Math.cos(theta)))
  }
 });
 bundle(cp,12,b=>{
  for(let i=0;i<5;i++)b.ball(V(.83+i*.112,0,.54),V(.25,.78,.28),0x5cb9a6,null,rotation(.12,0,.105))
 });
 const cables=Array.from({length:5},(_,i)=>ball(d1,V(i*.165-.31,.06,.86),V(.103,.77,.1),0xfb7666));
 const enzyme=ball(s.group,V(.75,1.05,0),V(.71,.42,.71),0xbd96cd);
 const ribo=new T.Group();s.group.add(ribo);ribo.position.set(3.35,1.46,0);
 bundle(ribo,62,b=>{
  for(let j=0;j<2;j++)for(let i=0;i<15;i++){
   const a=tau*i/15,r=.56+.065*Math.sin(i*17);
   b.ball(V(Math.cos(a)*r*(j?.86:1),j?.38:-.24,Math.sin(a)*r),V(.35,.34,.33),j?0xe1b15d:0x84b9d1)
  }
  b.ball(V(0,-.23,0),V(.73,.41,.69),0x649bbf);b.ball(V(0,.39,0),V(.65,.39,.61),0xeeb568)
 },2);
 tube(ribo,Array.from({length:16},(_,i)=>V(i*.274-2,.068+.12*Math.sin(i),.14)),.046,0xfdab98);
 const fragments=Array.from({length:12},(_,i)=>ball(s.group,V(),.094,0xff7963));
 let stage,info,status,update;
 function display(){
  const k=c.repairStage,bad=k<=2;
  assembly.position.set([-2.63,-.52,.62,3.38,4.52,-2.62][k],0,.05);
  cp.position.set(k>0&&k<4?.9:0,k>0&&k<4?-.48:0,0);
  cables.forEach((v,i)=>{v.visible=k!==2&&(k!==3||i<3);v.material.color.setHex(bad?0xff7350:0xc2e85d)});
  fragments.forEach((o,i)=>{
   o.visible=k===2||k===3;
   o.position.set(k===2?.18+i*.105:3.22+.13*Math.cos(i),k===2?1.46+.5*Math.sin(i*.39):.1+.078*i,.9)
  });
  enzyme.visible=k===2||k===1;
  stage.value=k;info.textContent=repairSteps[k][1];s.redraw()
 }
 const set=n=>{c.repairStage=n;display()};
 return {
  title:'Ремонт фотосистемы II',
  build(){
   api.tag('Грана',V(-4.79,2.4,.74),()=>set(0));
   api.tag('D1',()=>d1.getWorldPosition(V()).applyMatrix4(s.group.matrixWorld.clone().invert()).add(V(0,-1.34,.9)),()=>set((c.repairStage+1)%6),'hot');
   api.tag('70S · psbA',V(3.33,2.96,0),()=>set(3));api.tag('FtsH',()=>enzyme.visible?V(.46,2.39,.7):null);
   stage=select(repairSteps.map(([n],i)=>[i,(i+1)+' · '+n]),c.repairStage,v=>set(+v),'Стадия ремонта');
   info=hint('');status=hint('');
   panel.append(sub('Судьба одного комплекса'),stage,info);
   api.next('Следующая стадия',()=>set((c.repairStage+1)%6));
   panel.append(sub('Весь участок листа'));
   update=readout(panel,[['ФСII активны'],['Нужна замена D1'],['Идёт сборка'],['Быстрое тушение qE']]);
   panel.append(check('Ремонт в модели',c.repair,v=>exp.set('repair',v)),status,
    hint('Стадии одного комплекса листайте отдельно. По одной кривой PAM нельзя диагностировать разрушение белка D1.'));
   exp.controls();api.link('Открыть запись PAM',()=>api.change(4));
   display()
  },
  update(p){
   update(pct(1-p.damage,1),pct(p.D,1),pct(p.repairing,1),fmt(p.quick,2));
   status.textContent=p.time>=exp.run.relax?'Свет выключен. Сравните скорость исчезновения qE и восстановления ФСII.':'Увеличьте длительность и освещённость, затем сравните с отключённым ремонтом.'
  },
  advance(){set((c.repairStage+1)%6)},reset(){c.repairStage=0}
 }
}
