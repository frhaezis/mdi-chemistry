import {apparatus,f,ice,gold,lilac,mint,dim,paper} from './physics-apparatus.js';

export function quantum(m,x,y){
  const {root,el,path,line,rect,dot,label,arrow,steel,block,water,orb}=apparatus(m,x,y);
  const a=(x-m.min)/(m.max-m.min);
  const ray=(start,end,h,period,col)=>path('M'+Array.from({length:Math.abs(end-start)+1},(_,i)=>
    [start+i*Math.sign(end-start),h-9*Math.sin(2*Math.PI*i/period)]).join('L'),col,2);
  const bar=(value,maximum,c)=>rect(47,97,386*value/maximum,39,c);
  switch(m.id){
    case 'quantum-photon-flux':
      rect(28,38,61,163,steel);rect(73,47,19,144,'#19152a');
      for(let i=0;i<Math.round(36*a);i++){
        const u=110+(i*83)%302;
        ray(u,u+27,62+i%6*23,14,gold);
      }
      label(240,26,'Энергия фотона 2 эВ');label(240,222,'Мощность '+f(x)+' мВт',gold);break;
    case 'quantum-de-broglie':{
      const period=.94*y;
      ray(40,440,121,period,lilac);line(40,76,40+period,76,gold,3);
      label(40+period/2,59,'λ',gold);label(240,174,'Длина волны '+f(y)+' пм');
      label(240,211,'Условная волна де Бройля',ice);break;
    }
    case 'quantum-carbon-decay':case 'quantum-decay-activity':case 'quantum-counter-efficiency':case 'quantum-isotope-average':{
      const isotopes=m.id==='quantum-isotope-average',counter=m.id==='quantum-counter-efficiency';
      const fraction=counter||isotopes?x/100:y/m.calculate(0);
      for(let i=0;i<200;i++){
        const active=(i*67)%200<Math.round(fraction*200);
        dot(59+i%20*19,50+Math.floor(i/20)*15,5,active?gold:isotopes?ice:'#354059');
      }
      label(240,27,isotopes?'Золотым отмечен тяжёлый изотоп':counter?'Доля зарегистрированных частиц':'Доля исходных ядер');
      label(240,215,counter?'Ожидается '+f(y)+' из 800':isotopes?'Средняя масса '+f(y)+' а.е.м.':'Осталось '+f(100*fraction)+' %',gold);break;
    }
    case 'quantum-binding-energy':
      label(240,33,'Свободные нуклоны');line(64,55,416,55,ice);
      line(64,74+96*a,416,74+96*a,lilac);
      arrow(105,55,105,74+96*a,gold);
      label(260,97+96*a,'Связанное ядро');
      label(240,229,'Разность энергий '+f(y)+' МэВ',gold);break;
    case 'quantum-compton':{
      const rad=x*Math.PI/180;
      ray(22,198,144,31,ice);
      arrow(198,144,216,144,ice);dot(224,144,8,orb);
      arrow(224,144,224+105*Math.cos(rad),144-105*Math.sin(rad),gold,3);
      label(240,24,'Рассеяние фотона на электроне');
      label(240,190,'Угол '+f(x)+'°',gold);label(240,216,'Увеличение λ на '+f(y)+' пм');break;
    }
    case 'quantum-muon-time':
      for(const [h,t,name,col] of [[74,2.197,'С мюоном',ice],[161,y,'В лаборатории',gold]]){
        rect(41,h,t*25,22,col);label(41,h-13,name+' · '+f(t)+' мкс',paper,'start');
      }
      label(240,214,'Среднее время жизни');break;
    case 'quantum-photoconductivity':case 'quantum-semiconductor-carriers':{
      const photo=m.id==='quantum-photoconductivity';
      rect(33,50,414,134,block,lilac);
      const n=Math.round(36*x/m.max);
      for(let i=0;i<n;i++){
        const cx=55+i*71%360,cy=69+i*37%98;
        dot(cx,cy,6,ice);if(photo)dot(cx+14,cy+8,6,'none',gold);
      }
      label(240,28,photo?'Свет создаёт пары носителей':'Свободные электроны');
      label(240,213,photo?'Голубые — электроны, кольца — дырки':'Концентрация '+f(x)+' × 10²¹ м⁻³');break;
    }
    case 'quantum-band-gap':{
      const h=141-32*x;
      rect(43,173,394,34,water);rect(43,h,394,34,block);
      arrow(166,173,166,h+34);dot(166,190,6,'none',gold);dot(166,h+16,6,ice);
      label(317,h+23,'Зона проводимости');label(317,195,'Валентная зона');
      label(89,230,'E₉ = '+f(x)+' эВ',gold);label(333,230,'λ ≤ '+f(y)+' нм');break;
    }
    case 'quantum-beta-energy':{
      bar(1,1,lilac);bar(x,18.6,ice);
      label(240,51,'Доступная энергия 18,6 кэВ');label(240,169,'Электрон '+f(x)+' кэВ',ice);
      label(240,201,'Антинейтрино '+f(y)+' кэВ',lilac);break;
    }
    case 'quantum-track-momentum':{
      const rad=3.55*x;
      for(let i=0;i<40;i++)label(63+i%10*39,50+Math.floor(i/10)*41,'×',dim);
      dot(135,194,3,paper);line(135,194,135+rad,194,gold,2);
      path('M135 '+(194-rad)+'a'+rad+' '+rad+' 0 0 1 '+rad+' '+rad,ice,3);
      label(240,224,'Радиус трека '+f(x)+' см',gold);break;
    }
    case 'quantum-annihilation':{
      label(240,24,'Равные и противоположные импульсы');
      dot(120,72,17,orb);label(120,77,'e⁺');arrow(141,72,152+77*a,72);
      dot(360,72,17,water);label(360,77,'e⁻');arrow(339,72,328-77*a,72,ice);
      ray(236,44,154,22000/y,gold);ray(244,436,154,22000/y,gold);
      arrow(44,154,26,154);arrow(436,154,454,154);
      label(240,208,'Два фотона по '+f(y)+' кэВ',gold);break;
    }
    default:return null;
  }
  return root;
}
