import {apparatus,f,ice,gold,lilac,mint,dim,paper} from './physics-apparatus.js';

export function mechanics(m,x,y){
  const {root,el,paint,path,line,rect,dot,label,arrow,coil,steel,block,water,orb}=apparatus(m,x,y);
  const base=(h=167)=>{rect(24,h,432,8,steel);for(let n=0;n<27;n++)line(28+n*16,h+10,22+n*16,h+17,dim,1)};
  const mass=(x,y,w=54,h=41)=>{rect(x-w/2,y-h,w,h,block,lilac);line(x-w/2+6,y-h+5,x+w/2-6,y-h+5,paper,1)};
  const car=(x,h)=>{
    path('M'+(x-22)+' '+(h-10)+' l4 -16 h10 l8 -9 h12 l5 10 8 4 v11 Z',ice,1.5,block);
    for(const d of [-12,14])dot(x+d,h-7,7,steel,paper);
  };
  switch(m.id){
    case 'mech-brake':{
      const end=57+y*3.2;
      base();line(57,153,end,153,gold,5);
      for(let i=0;i<6;i++){
        line(57+64*i,174,57+64*i,184);label(57+64*i,198,f(20*i),ice);
      }
      for(let i=0;i<4;i++){
        const d=57+(end-57)*(1-(1-i/4)**2);
        dot(d,112,3,ice);line(d,109,d,96,ice,1);
      }
      car(end,167);arrow(57,61,57+x*5,61);
      label(25,33,'Начальная скорость '+f(x)+' м/с',gold,'start');
      label(455,84,'Равные интервалы времени',ice,'end');
      label(240,226,'До остановки '+f(y)+' м',gold);break;
    }
    case 'mech-acceleration':{
      base();car(147,167);mass(147,132,64,15+4*x);
      arrow(176,143,306,143,gold);label(260,131,'12 Н',gold);
      arrow(147,48,147+20*y,48,ice);label(144,31,'a = '+f(y)+' м/с²',ice);
      label(145,217,'Масса '+f(x)+' кг');break;
    }
    case 'mech-circle':{
      dot(166,123,86,'none',dim);dot(166,123,3,paper);
      line(166,123,252,123,dim,1);label(201,150,'5 м');
      arrow(252,123,252-3.4*y,123,gold);arrow(252,123,252,123-6*x,ice);
      dot(252,123,8,orb);label(286,62,'v = '+f(x)+' м/с',ice,'start');
      label(286,166,'a = '+f(y)+' м/с²',gold,'start');label(286,192,'к центру',gold,'start');break;
    }
    case 'mech-gravity':{
      const px=71+70*(1+x);
      dot(71,119,70,paint(['#93e4de','#426aa7','#181b39'],true),ice);
      line(71,119,px,119,dim,1);arrow(px,119,px-13*y,119);
      dot(px,119,6,paper);label(71,209,'R');label(245,39,'От центра '+f(x+1)+' R');
      label(304,200,'g = '+f(y)+' м/с²',gold);break;
    }
    case 'mech-spring':{
      const end=182+10*x;
      rect(33,50,12,126,steel);coil(45,109,end);mass(end+25,135,50,52);
      line(182,46,182,193,dim,1,{'stroke-dasharray':'4 5'});
      arrow(end+25,62,end+25-y*22,62);
      label(240,30,'Сила упругости '+f(y)+' Н',gold);
      line(182,184,end,184,ice);label(240,215,'Удлинение '+f(x)+' см',ice);break;
    }
    case 'mech-work':{
      const a=x*Math.PI/180,u=204+106*Math.cos(a),v=151-106*Math.sin(a);
      mass(204,171,56,40);arrow(204,151,420,151,ice);
      line(u,v,u,151,dim,1,{'stroke-dasharray':'3 4'});
      arrow(204,151,u,v);arrow(204,184,u,184,mint);
      label(395,138,'2 м',ice);label(24,30,'F = 10 Н',gold,'start');
      label(455,30,'α = '+f(x)+'°',paper,'end');label(238,220,'Проекция силы '+f(y/2)+' Н   ·   Работа '+f(y)+' Дж',mint);break;
    }
    case 'mech-incline':{
      const angle=Math.asin(1/x),dx=44*Math.sqrt(x*x-1),cx=64+dx*.5;
      line(64,177,64+dx,133,ice,4);line(64,177,442,177,dim);
      line(64+dx,133,64+dx,177,dim,1);label(88+dx,165,'1 м');
      const bx=cx-13*Math.sin(angle),by=155-13*Math.cos(angle);
      rect(bx-14,by-12,28,24,block,lilac).setAttribute('transform','rotate('+(-angle*180/Math.PI)+' '+bx+' '+by+')');
      arrow(bx,by,bx+2.25*y*Math.cos(angle),by-2.25*y*Math.sin(angle));
      label(310,51,'Тяга '+f(y)+' Н',gold);label(240,215,'Длина склона '+f(x)+' м',ice);break;
    }
    case 'mech-hydrostatic':{
      rect(23,51,433,165,water);line(23,51,456,51,ice);
      for(let i=0;i<=12;i++)line(45,51+i*12,i%3?55:65,51+i*12,paper,1);
      const h=51+12*x;
      line(220,19,220,h,steel,4);dot(220,h,11,steel,paper);dot(220,h,5,gold);
      for(const s of [-1,1])arrow(220+s*(17+y*.8),h,220+s*17,h);
      label(24,31,'Глубина '+f(x)+' м',ice,'start');label(455,31,'ρgh = '+f(y)+' кПа',gold,'end');break;
    }
    case 'mech-buoyancy':{
      const h=114+14*x;
      rect(28,114,424,105,water);mass(162,h,88,70);
      rect(118,114,88,h-114,'#71e2fa66',ice,0);line(28,114,452,114,ice);
      arrow(162,h-35,162,h-35-y*2.35);
      label(338,72,'Погружено '+f(x)+' л',ice);label(338,168,'Fₐ = '+f(y)+' Н',gold);break;
    }
    case 'mech-piston':{
      const w=43*Math.sqrt(x/2);
      rect(69,107,43,86,water);rect(69,180,287,19,water);
      rect(340-w/2,107,w,92,water);rect(69,95,43,12,steel);rect(340-w/2,95,w,12,steel);
      arrow(90,52,90,93);arrow(340,92,340,92-67*y/300,ice);
      label(90,37,'15 Н',gold);label(415,55,f(y)+' Н',ice);
      label(90,144,'2 см²');label(340,144,f(x)+' см²');label(240,224,'Одинаковое давление под поршнями');break;
    }
    case 'mech-uniform':{
      const pos=240+15*y;
      arrow(25,164,459,164,ice);
      for(let i=-12;i<=12;i+=3){line(240+15*i,162,240+15*i,171);label(240+15*i,194,f(i))}
      dot(pos,93,13,orb);path('M'+pos+' 107 v31 l-13 22 m13 -22 14 22 M'+(pos-13)+' 133 l13 -17 13 14',lilac,5);
      arrow(pos,59,pos-44,59);label(240,28,'Скорость −1,5 м/с',gold);label(240,221,'Координата '+f(y)+' м',ice);break;
    }
    case 'mech-relative':{
      rect(18,30,444,180,water);for(let i=0;i<6;i++)arrow(35+i*69,54,75+i*69,54,ice,2);
      path('M165 93H235L220 112H180Z',paper,2,block);
      arrow(200,88,200+26*x,88,gold);arrow(200,142,200+26*y,142,mint);
      label(240,20,'Течение +2 м/с →',ice);label(240,178,'Относительно воды '+f(x)+' м/с',gold);
      label(240,199,'Относительно берега '+f(y)+' м/с',mint);break;
    }
    case 'mech-power':case 'mech-efficiency':{
      const efficiency=m.id==='mech-efficiency',h=efficiency?76:168-92/x;
      rect(48,26,118,9,steel);line(107,35,107,h,steel,4);mass(107,h+32,66,32);
      label(107,h+21,efficiency?'10 кг':'20 кг');base(202);
      if(efficiency){
        rect(205,94,x*.47,34,lilac);rect(205,94,94,34,mint);
        label(205,76,'Подведено '+f(x)+' Дж',lilac,'start');
        label(205,155,'Полезно 200 Дж',mint,'start');label(205,182,'Потери '+f(x-200)+' Дж',lilac,'start');
      }else{
        label(202,60,'За первую секунду',ice,'start');
        label(202,95,'Подъём на '+f(3/x)+' м',paper,'start');label(202,130,'Работа '+f(y)+' Дж',gold,'start');
        label(202,165,'Мощность '+f(y)+' Вт',gold,'start');
      }break;
    }
    case 'mech-friction':{
      base();mass(240,167,80,54);label(240,145,'4 кг');arrow(282,141,282+132,141,ice);
      arrow(198,141,198-4.6*y,141);label(350,118,'Скорость',ice);
      label(148,78,'Сила трения '+f(y)+' Н',gold);label(240,214,'Реакция опоры 40 Н');break;
    }
    case 'mech-pulley':{
      rect(126,19,78,11,steel);dot(198,116,33,steel,ice);dot(198,116,10,block);
      path('M165 30V116a33 33 0 0 0 66 0V30',paper,3);line(198,116,198,166,dim,4);
      mass(198,202,72,36);label(198,189,f(x)+' кг');
      for(const a of [165,231])arrow(a,100,a,100-y*.46);
      label(268,66,'Два натяжения',gold,'start');label(268,94,'по '+f(y)+' Н',gold,'start');
      label(268,185,'Вес '+f(10*x)+' Н',paper,'start');break;
    }
    case 'mech-fall':{
      base(210);line(153,26,153,194,dim);
      for(let t=0;t<x;t+=.5)dot(153,34+10.5*t*t,3,ice);
      dot(153,34+10.5*x*x,8,orb);arrow(175,34+10.5*x*x-10*x,175,34+10.5*x*x);
      label(280,70,'Высота '+f(y)+' м');label(280,100,'Скорость '+f(x*10)+' м/с',gold);label(303,152,'След через каждые 0,5 с',ice);break;
    }
    default:return null;
  }
  return root;
}
