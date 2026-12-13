import {apparatus,f,ice,gold,lilac,mint,dim,paper} from './physics-apparatus.js';

export function waves(m,x,y){
  const {root,el,path,line,rect,dot,label,arrow,coil,steel,block,water,orb}=apparatus(m,x,y);
  const a=(x-m.min)/(m.max-m.min),r=x*Math.PI/180,pi=Math.PI;
  const trace=(start,len,fn,color=ice)=>path('M'+Array.from({length:len+1},(_,i)=>[start+i,fn(i)]).join('L'),color,2);
  switch(m.id){
    case 'wave-spring-stiffness':case 'wave-harmonic-motion':case 'wave-spring-energy':{
      const motion=m.id==='wave-harmonic-motion',period=m.id==='wave-spring-stiffness';
      const end=period?185:motion?235+31*y:172+4*x;
      rect(33,50,12,126,steel);coil(45,109,end,13,period?8+a*8:11);rect(end,84,45,50,block,lilac);
      if(period){
        trace(249,202,i=>110-37*Math.cos(2*pi*i/101/y));
        label(349,42,'Смещение за 2 с',ice);
      }else line(motion?257:194,41,motion?257:194,165,dim,1,{'stroke-dasharray':'4 4'});
      if(motion){
        label(240,26,'Два периода за 4 с');
        line(56,165,424,165,dim,1.3);
        for(let i=0;i<5;i++)line(56+i*92,161,56+i*92,169,ice,1.5);
        dot(56+x*92,165,5,orb);
      }
      if(!period&&!motion)rect(172,153,200*a*a,9,gold);
      label(240,209,motion?'Смещение '+f(y)+' см':period?'Период '+f(y)+' с':'Полная энергия '+f(y)+' Дж',gold);break;
    }
    case 'wave-sound-wavelength':case 'wave-water-buoy':case 'wave-light-medium':{
      const buoy=m.id==='wave-water-buoy',light=m.id==='wave-light-medium';
      const period=buoy?x*89:light?y*.25:y*110;
      if(light){
        rect(180,40,265,149,water);
        trace(30,150,i=>114-42*Math.sin(2*pi*i/150),gold);
        trace(180,265,i=>114-42*Math.sin(2*pi*i/period),gold);
        label(105,28,'Вакуум');label(320,28,'Среда · n = '+f(x));
      }else{
        const h=i=>120-31*Math.cos(2*pi*i/period);
        trace(40,400,h);
        line(40,54,40+period,54,gold,3);label(40+period/2,36,'λ',gold);
        if(buoy)dot(236,h(196),10,orb);
        else for(let j=0;j<93;j++){
          const d=j*4.25;
          line(40+d+period*.085*Math.sin(2*pi*d/period),157,40+d+period*.085*Math.sin(2*pi*d/period),171,dim,1);
        }
      }
      label(240,218,buoy?'За секунду '+f(y)+' колебаний':'Длина волны '+f(y)+' '+m.resultUnit,ice);break;
    }
    case 'wave-string-fundamental':{
      const len=Math.round(350*x);
      for(const s of [-1,1])trace(30,len,i=>126+s*48*Math.sin(pi*i/len),s===1?ice:lilac);
      for(const u of [30,30+len])dot(u,126,6,orb);
      label(237,35,'Узлы на концах · между ними λ/2');label(240,214,'Длина струны '+f(x)+' м');break;
    }
    case 'wave-echo-ranging':{
      const end=72+360*x;
      rect(end,45,15,148,steel);dot(48,120,14,orb);arrow(61,99,end,99,ice);arrow(end,141,61,141,gold);
      label(240,32,'Путь туда и обратно '+f(y*2)+' м');label(240,219,'До преграды '+f(y)+' м',gold);break;
    }
    case 'wave-sound-beats':{
      for(const sign of [-1,1])trace(28,424,i=>117+sign*64*Math.cos(pi*y*i/424),lilac);
      for(let i=0;i<212;i++){
        const amp=61*Math.abs(Math.cos(pi*y*i/212));
        line(28+i*2,117-amp,28+i*2,117+amp,ice,1);
      }
      label(240,30,'Огибающая за 1 с');label(240,216,y?f(y)+' биений за секунду':'Частоты совпадают',gold);break;
    }
    case 'wave-mirror-turn':{
      line(133,181,347,181,dim,1);line(240-107*Math.cos(r),181+107*Math.sin(r),240+107*Math.cos(r),181-107*Math.sin(r),steel,6);
      arrow(127,68,240,181,ice);line(240,181,353,68,dim,1,{'stroke-dasharray':'4 4'});
      const angle=pi/4+2*r;
      arrow(240,181,240+158*Math.cos(angle),181-158*Math.sin(angle));
      label(408,60,'Поворот');label(408,85,f(y)+'°',gold);break;
    }
    case 'wave-critical-angle':{
      const rad=y*pi/180;
      rect(16,108,448,119,water);line(240,40,240,215,dim,2,{'stroke-dasharray':'4 5'});
      arrow(240-116*Math.sin(rad),108+116*Math.cos(rad),240,108,ice);
      arrow(240,108,436,108,gold);label(352,86,'Вдоль границы',gold);
      label(89,59,'Воздух');label(335,149,'n = '+f(x));label(340,181,'θ = '+f(y)+'°',ice);break;
    }
    case 'wave-young-fringes':{
      const gap=x*33;
      for(let i=0;i<3;i++)line(89,[31,121-gap+2,121+gap+2][i],89,[121-gap-2,121+gap-2,210][i],steel,6);
      for(const sign of [-1,1])for(let i=1;i<=8;i++){
        const cy=121+sign*gap;
        path('M93 '+(cy-33)+' Q'+(95+i*54)+' '+cy+' 93 '+(cy+33),ice,1,'none',{opacity:.52});
      }
      rect(332,21,82,199,'#061212');
      for(let j=-98;j<=98;j++)line(334,121+j,412,121+j,'#69ffd8',1.25,{opacity:Math.cos(j*pi/(y*16))**2});
      label(201,226,'Шаг полос '+f(y)+' мм');break;
    }
    case 'wave-grating-first-order':{
      const tint='hsl('+(270*(1-a))+' 90% 68%)',angle=y*pi/180;
      for(let i=0;i<11;i++)rect(132,39+i*16,9,10,steel);
      arrow(24,121,129,121,tint);arrow(145,121,399,121,dim);
      for(const s of [-1,1])arrow(145,121,401,121+s*256*Math.tan(angle),tint);
      label(229,24,'Первый порядок ±'+f(y)+'°');break;
    }
    case 'wave-polarizers':{
      for(const cx of [118,322]){
        dot(cx,111,72,cx===118?ice:'#07101b',dim);
        if(cx===322)dot(cx,111,71,ice).setAttribute('opacity',y/100);
        for(let i=-5;i<=5;i++){
          const d=Math.sqrt(69**2-(i*12)**2);
          line(cx+i*12,111-d,cx+i*12,111+d,'#293654',3,{transform:'rotate('+(cx===118?0:x)+' '+cx+' 111)'});
        }
      }
      arrow(199,111,239,111);label(118,211,'100 Вт/м²');label(322,211,f(y)+' Вт/м²',ice);break;
    }
    default:return null;
  }
  return root;
}
