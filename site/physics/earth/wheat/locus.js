import {V,tau,text,readout,hint,sub,select,box,switcher,table} from './widgets.js';
import {T,bundle,ball,emit,pick} from './geometry.js';
import {chromatid,tones} from './inheritance.js';
import {chromosomes,markers,perChr} from './trials.js';
import {fmt,pct,mint,gold,blue} from './plot.js';
import {haplotypes} from './association.js';

const steps=['Хромосома','Область сцепления','Нуклеотид'];
export function locus(api,run){
 const {s,panel,config:c}=api;
 const cfg=c.locus??={stage:0,allele:0,copy:1};
 const layout=bundle(s.group,1890,()=>{},2);
 const nucleus=ball(s.group,V(-2.51,.01,-.86),V(3.47,3.52,2.38),0x6daaa3,.14,{side:T.BackSide});
 const spot=emit(s.group,0xffcf61,.107);
 const position=m=>V(1.42+3.89*(m.id%perChr)/18,0,.39);
 function stage(n){cfg.stage=n;s.reset();api.refresh(true)}
 function choose(m){run.set(m);api.refresh()}
 function render(){
  const m=run.current();
  s.frame(13.46,8.35);
  nucleus.visible=cfg.stage===0;
  spot.visible=true;
  const b=layout;b.begin();
  const cat=chromosomes.indexOf(m.chr);
  if(cfg.stage===0){
   for(let j=0;j<21;j++){
    const ring=j<7?1.31:2.61,a=tau*(j<7?j/7:(j-7)/14);
    const p=V(-2.51+ring*Math.cos(a),ring*Math.sin(a),.31*Math.sin(j));
    const col=new T.Color(tones[j%3]).multiplyScalar(j===cat?1.51:.47);
    for(const dir of [-1,1])for(const side of [-1,1])chromatid(b,p.clone().add(V(.186*side,.06*dir,.18)),.422,dir,col,'chr-'+j);
    if(j===cat){
     b.rod(p,V(.74,2.46,.52),.013,0xffd480);
     b.rod(V(.74,2.46,.52),V(1.52,1.51,.59),.013,0xffd480);
     b.ball(p,.113,0xffd780,'next')
    }
   }
   for(const n of [-1,1]){
    const center=V(3.08,.41*n,0);
    for(const side of [-1,1]){
     const p=center.clone().add(V(side*2.35,n*.2,0));
     b.rod(center,p,.329,tones[cat%3],'next');b.ball(p,.329,tones[cat%3],'next')
    }
    b.ball(center,.339,0xe9c87a,'next')
   }
   for(const t of markers.slice(cat*perChr,(cat+1)*perChr)){
    const pos=position(t);
    b.rod(pos.clone().add(V(0,-1.11,0)),pos.clone().add(V(0,1.08,0)),m.id===t.id?.054:.014,t.id===m.id?0xffdb65:0xc2ded9,t.id)
   }
   spot.position.copy(position(m)).y=.51;
   api.tag(m.chr,V(3.21,2.79,0));
   api.tag(m.name,V(position(m).x,-1.66,.35),()=>stage(1),'hot')
  }else if(cfg.stage===1){
   const {list,scores}=haplotypes(run.scan.data,m.id);
   const p=i=>V((i-.5*(list.length-1))*2.4,.74,0);
   b.rod(V(-5.83,.74,0),V(5.83,.74,0),.063,0x71acbd);
   for(const [i,t] of list.entries()){
    const origin=p(i);
    const color=new T.Color(0x507491).lerp(new T.Color(0xfbbc56),scores[i]);
    b.ball(origin,.141+scores[i]*.169,color,t.id);
    b.rod(origin,origin.clone().add(V(0,scores[i]*1.35+.2,0)),.061,color,t.id);
    api.tag('r² '+fmt(scores[i],2),origin.clone().add(V(0,2.06,0)),()=>choose(t.id),m.id===t.id?'hot':'');
    if(t.id===m.id)spot.position.copy(origin).z+=.29
   }
   for(let g=0;g<3;g++){
    const base=V(-4.18+g*4.18,-1.48,.06);
    const id='gene-'+g;
    const reg=base.clone().add(V(-1.56,0,0));
    b.rod(reg,reg.clone().add(V(.62,0,0)),.135,0xdfad5c,id);
    b.rod(base.clone().add(V(-.94,0,0)),base.clone().add(V(1.54,0,0)),.051,0x769694,id);
    for(let n=0;n<3;n++){
     const a=base.clone().add(V(-.83+n*.91,0,0));
     b.rod(a,a.clone().add(V(.46,.005,0)),.211,g===cfg.copy?0x69e4b7:0x6799ba,id)
    }
    api.tag('Ген '+(g+1),base.clone().add(V(0,-.96,0)),()=>{cfg.copy=g;api.refresh()},g===cfg.copy?'hot':'')
   }
  }else{
   const center=V();
   for(let j=0;j<26;j++){
    const coord=(index,sign)=>{
     const x=.44*(index-12),theta=(index-12)*tau/10.5;
     return V(x,sign*.91*Math.cos(theta),sign*.91*Math.sin(theta))
    };
    const base=j===12?[0x73ddbd,0xdaa553]:[0x63849c,0x818899];
    for(const side of [-1,1]){
     const pos=coord(j,side),id=j===12?'snp':null;
     const color=base[j===12?cfg.allele:(j%2)];
     if(j<25)b.rod(pos,coord(j+1,side),.085,0x8db7ce);
     b.ball(pos,.125,0x9dacc1);
     b.rod(pos,coord(j,side).multiplyScalar(1).setX(pos.x).lerp(V(pos.x,0,0),.86),.128,color,id)
    }
   }
   api.tag(cfg.allele?'T':'C',V(0,1.68,.17),()=>{cfg.allele=1-cfg.allele;api.refresh()},'hot');
   api.tag(cfg.allele?'A':'G',V(0,-1.75,.17));
   spot.position.copy(center);spot.visible=false
  }
  b.end();s.redraw()
 }
 return {
  title:'От пика к нуклеотиду',
  build(){
   const marker=run.current(),{data,cross}=run.scan;
   const {counts,list}=haplotypes(data,marker.id);
   panel.append(sub(marker.name+' · '+(cross?'семейство':'панель')),
    select(steps.map((v,i)=>[i,v]),cfg.stage,v=>stage(+v),'Уровень локуса'));
   render();
   if(cfg.stage===0){
    readout(panel,[['Хромосома',marker.chr],['Субгеном',marker.chr.at(-1)],['Карта',marker.cm+' сМ'],['Координата',marker.mb+' Мб']]);
    panel.append(hint('Выберите другую пару или один из штрихов карты. Координаты условные. Для обзора все пары показаны конденсированными.'));
    api.next('Увеличить локус',()=>stage(1))
   }else if(cfg.stage===1){
    api.legend(['Регуляторный участок',gold],['Экзон',mint],['Интрон',blue]);
    panel.append(hint('Высота штриха и цвет отражают r² с выбранным маркером. Показаны ближайшие маркеры. Гены и порядок экзонов иллюстративны.'),
     box(sub('Ген '+(cfg.copy+1)+' · кандидат'),text(['Близость к пику даёт основание для проверки. Установить функцию по расстоянию нельзя.','Регуляторные варианты могут влиять на экспрессию. Нужны данные о транскриптах и независимая проверка.','Экзоны могут содержать кодирующие и некодирующие области. Место корреляции не указывает, какой ген меняет признак.'][cfg.copy])));
    api.next('Рассмотреть SNP',()=>stage(2));
    panel.append(sub('Частые гаплотипы'));
    table(panel,['Гаплотип','Линий','Доля'],counts.slice(0,5).map(([pattern,n])=>[pattern,String(n),pct(n/data.length)]));
    panel.append(hint('Маркеры слева направо — '+list.map(m=>m.name).join(', ')+'.'))
   }else{
    panel.append(switcher(['C · G','T · A'],cfg.allele,v=>{cfg.allele=v;api.refresh()}),
     text('Одна замена на гомологичной позиции. Сравните группы линий, несущих разные аллели.'),hint('Буквы C/T кодируют два состояния учебного маркера. Спираль передаёт геометрию, соседняя последовательность не задана.'));
    api.next('Сравнить группы',()=>api.change(3));api.link('Модель ДНК',()=>api.open({part:'nucleus',gene:'dna'}))
   }
   api.link('Назад к '+(cross?'профилю QTL':'GWAS'),()=>api.change(cross?1:0));
   api.caption(cfg.stage===1?'Сцепление с выбранным SNP · r²':cfg.stage===2?'Замена пары оснований':'Генетическая карта · '+marker.chr)
  },
  pick(x,y){
   const k=pick(s,x,y,layout);
   if(typeof k==='number')choose(k);
   else if(k?.startsWith('chr-'))choose(+k.slice(4)*perChr+run.current().id%perChr);
   else if(k?.startsWith('gene-')){cfg.copy=+k.slice(5);api.refresh()}
   else if(k==='snp'){cfg.allele=1-cfg.allele;api.refresh()}
   else if(k==='next')stage(1)
  },
  advance(){if(cfg.stage<2)stage(cfg.stage+1);else api.change(3)},
  out(){if(cfg.stage>0){stage(cfg.stage-1);return true}},
  reset(){cfg.stage=0}
 }
}
