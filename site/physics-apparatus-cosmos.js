import {apparatus,f,ice,gold,lilac,mint,dim,paper} from './physics-apparatus.js';

export function cosmos(m,x,y){
  const {root,el,paint,path,line,rect,dot,label,arrow,steel,water,orb}=apparatus(m,x,y);
  const a=(x-m.min)/(m.max-m.min);
  const star=(cx,cy,r,c=gold)=>{
    dot(cx,cy,r*1.6,c).setAttribute('opacity',.055);
    dot(cx,cy,r*1.18,c).setAttribute('opacity',.16);
    dot(cx,cy,r,paint(['#fffcea',c,'#9b6150'],true));
  };
  if(!['cosmos-wien','cosmos-doppler','cosmos-background'].includes(m.id)){
    for(let i=0;i<100;i++)dot(14+i*37%451,37+i*83%157,.32+.67*(i%4)/3,dim);
  }
  switch(m.id){
    case 'cosmos-orbit':{
      const R=21+68*a;
      dot(151,119,R,'none',dim);star(151,119,10);
      line(151,119,151+R,119,ice);dot(151+R,119,7,water,ice);
      const angle=Math.PI*2*Math.min(1,1/y);
      if(y>1)path('M'+(151+R)+' 119 A'+R+' '+R+' 0 '+Number(angle>Math.PI)+' 0 '+(151+R*Math.cos(angle))+' '+(119-R*Math.sin(angle)),gold,3);
      else dot(151,119,R,'none',gold);
      label(351,76,'За земной год');label(351,109,'Обороты · '+f(1/y),gold);label(352,157,'Период '+f(y)+' г.',ice);break;
    }
    case 'cosmos-parallax':{
      const d=65+285*a,h=26;
      line(63,121,63+d,121,dim,1,{'stroke-dasharray':'4 5'});star(63,121,8);
      for(const sign of [-1,1]){
        line(63,121+h*sign,63+d,121,ice);dot(63,121+h*sign,5,water,ice);
      }
      star(63+d,121,6,paper);
      label(240,29,'Положения Земли через полгода');
      label(240,196,'Параллакс '+f(y)+'″',gold);label(240,220,'Угол сильно увеличен');break;
    }
    case 'cosmos-flux':{
      const d=36+31*x;
      star(58,122,17);
      for(let i=-5;i<=5;i++)line(58,122,58+d,122+i*d*.045,gold,1);
      rect(58+d,107,9,30,steel);label(240,26,'Приёмник одной и той же площади');
      label(240,226,'Поток относительно 1 а. е. · '+f(y)+' %',ice);break;
    }
    case 'cosmos-doppler':case 'cosmos-background':{
      const cmb=m.id==='cosmos-background',factor=cmb?x+1:y/500;
      for(const [h,scale] of [[74,1],[166,factor]]){
        const points=Array.from({length:401},(_,i)=>[40+i,h-22*Math.sin(2*Math.PI*i/(43*scale))]);
        path('M'+points.join('L'),h===74?ice:gold,2.4);
      }
      label(240,29,cmb?'При красном смещении z = '+f(x):'У источника 500 нм',ice);
      label(240,127,cmb?'Сегодня волна длиннее в '+f(factor)+' раз':'У наблюдателя '+f(y)+' нм',gold);
      label(240,222,cmb?'Температура сегодня 2,725 К':'Источник удаляется');break;
    }
    case 'cosmos-wien':{
      const px=nm=>35+nm*.29,peak=px(y);
      for(let i=380;i<751;i+=5)rect(px(i),47,1.6,130,'hsl('+((750-i)*.73)+' 88% 55%)','none',0).setAttribute('opacity',.38);
      const planck=nm=>Math.pow(y/nm,5)*Math.expm1(4.9651)/Math.expm1(4.9651*y/nm);
      path('M'+Array.from({length:299},(_,i)=>[px(10+i*5),177-116*planck(10+i*5)]).join('L'),paper,2.3);
      line(peak,61,peak,180,gold,1.5);dot(peak,61,5,orb);
      label(240,28,'Максимум спектра '+f(y)+' нм',gold);
      label(95,207,'УФ');label(202,207,'Видимый');label(379,207,'ИК');break;
    }
    case 'cosmos-luminosity':{
      star(128,113,51);star(352,113,51,a<.2?'#ff8b45':a<.45?'#ffe9b6':ice);
      for(let j=0;j<20;j++){
        const angle=Math.PI*j/10,c=Math.cos(angle),s=Math.sin(angle);
        line(352+57*c,113+57*s,352+(57+Math.log2(1+y)*5)*c,113+(57+Math.log2(1+y)*5)*s,ice,1.6);
      }
      label(128,214,'Солнце');label(352,214,f(y)+' L☉',ice);label(240,23,'Радиусы одинаковы');break;
    }
    case 'cosmos-telescope-photons':
      for(const [cx,d] of [[127,10],[345,x]]){
        dot(cx,115,d*.83,water,paper);
        for(let i=0;i<d*d/75;i++){
          const r=.8*Math.sqrt(i*75);dot(cx+r*Math.cos(i*2.4),115+r*Math.sin(i*2.4),1.85,gold);
        }
        label(cx,218,'D = '+f(d)+' см');
      }
      label(240,23,'Отношение площадей '+f(y),gold);break;
    case 'cosmos-hubble':{
      const u=90+283*a;
      for(const cx of [56,u])for(let i=0;i<70;i++){
        const r=i*.26,t=i*.19+i%2*Math.PI;dot(cx+r*Math.cos(t),119+r*.5*Math.sin(t),1,i<20?paper:lilac);
      }
      line(56,162,u,162,ice);arrow(u,88,u+x*.47,88);
      label(240,56,'Скорость удаления '+f(y)+' км/с',gold);
      label(240,201,'Расстояние '+f(x)+' Мпк',ice);break;
    }
    default:return null;
  }
  return root;
}
