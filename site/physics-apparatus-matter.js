import {apparatus,f,ice,gold,lilac,mint,dim,paper} from './physics-apparatus.js';

export function matter(m,x,y){
  const {root,paint,path,line,rect,dot,label,arrow,steel,water,orb}=apparatus(m,x,y);
  const a=(x-m.min)/(m.max-m.min);
  const vessel=(cx,w,h,t)=>{
    rect(cx-w/2,179-h,w,h,water);
    path('M'+(cx-w/2)+' 39 v140 h'+w+' v-140',ice,3);
    if(t!=null){
      line(cx,31,cx,157,paper,12);dot(cx,157,12,paper);
      line(cx,157,cx,157-1.2*t,'#ec6749',6);dot(cx,157,9,'#ec6749');
      label(cx,209,f(t)+' °C');
    }
  };
  switch(m.id){
    case 'matter-water-heating':case 'matter-boiling':{
      const boil=m.id==='matter-boiling',volume=boil?500-y:500;
      vessel(146,162,volume*.21,boil?null:x);
      if(boil){
        for(let i=0;i<Math.floor(42*a);i++)dot(80+i*47%134,68-i*23%56,2,ice);
        label(146,209,volume>0?'100 °C':'Вода выкипела');
        label(342,65,'Пар '+f(y)+' г',ice);label(342,147,'Вода '+f(volume)+' г');
      }else{
        arrow(395,133,395-136*a,133);
        label(346,105,'Передано '+f(y)+' кДж',gold);label(346,177,'Масса 500 г');
      }
      break;
    }
    case 'matter-mixing':
      vessel(83,88,23,null);vessel(220,88,x*.23,null);vessel(391,88,(x+100)*.23,null);
      label(83,210,'80 °C',gold);label(220,210,'20 °C',ice);label(391,210,f(y)+' °C',mint);
      label(151,115,'+');arrow(279,110,322,110);
      label(84,23,'100 г',gold);label(220,23,f(x)+' г',ice);label(391,23,f(x+100)+' г',mint);break;
    case 'matter-humidity':case 'matter-condensation':{
      const cond=m.id==='matter-condensation',frac=cond?Math.min(x/9.4,1):a;
      rect(34,49,412,136,'#182c49',ice);
      for(let i=0;i<Math.round(95*frac);i++)dot(46+i*67%387,63+i*73%109,2.4,ice);
      if(cond)for(let i=0;i<Math.round(y*3);i++)dot(42+i*8.6,180-i%2*4,4,water,ice);
      label(240,29,cond?'Водяной пар '+f(Math.min(9.4,x))+' г':'Водяной пар при 20 °C');
      label(240,217,cond?'Конденсат '+f(y)+' г':'До насыщения ещё '+f(2.34-x)+' кПа',mint);break;
    }
    case 'matter-gas-work':{
      const u=50+x*47;
      rect(48,73,356,93,'#09162c',dim);rect(50,76,x*47,87,water);rect(u,75,10,89,steel);rect(u+10,115,450-u-10,10,steel);
      line(191,55,191,176,lilac,2,{'stroke-dasharray':'4 4'});arrow(191,52,u,52);
      label(240,29,'Давление 120 кПа');label(240,200,y===0?'Начальный объём 3 л':y>0?'Газ совершает работу':'Работа совершается над газом',gold);break;
    }
    case 'matter-first-law':case 'matter-carnot':{
      const heat=m.id==='matter-carnot',out=heat?y/100:x/400;
      label(240,26,heat?'Нагреватель '+f(x)+' К':'Теплота 400 Дж',gold);
      rect(136,44,208,27,gold);rect(136,91,208*Math.min(1,out),27,mint);
      if(out>1)rect(344,91,208*(out-1),27,lilac);
      if(out<1)rect(136+208*out,91,208*(1-out),27,lilac);
      label(240,147,'Работа '+(heat?f(y)+' %':f(x)+' Дж'),mint);
      label(240,183,heat?'Холодильнику при 300 К достанется '+f(100-y)+' %':'Изменение внутренней энергии '+f(y)+' Дж',lilac);
      if(out>1)label(240,209,'Часть работы идёт за счёт энергии газа');break;
    }
    case 'matter-elasticity':case 'matter-expansion':{
      const wire=m.id==='matter-elasticity',end=310+y*(wire?110:12);
      rect(41,58,14,100,steel);rect(55,100,end-55,wire?5:27,steel);
      line(310,55,310,167,dim,1,{'stroke-dasharray':'4 4'});
      arrow(310,67,end,67);if(wire)arrow(end,103,end+x,103,ice);
      label(231,31,'Изменение длины показано увеличенным');
      label(240,192,'ΔL = '+f(y)+' мм',gold);break;
    }
    case 'matter-diffusion':{
      rect(25,36,430,155,water,ice);
      for(let i=1;i<=180;i++){
        const z=Math.sqrt(-2*Math.log((i+.5)/181))*Math.cos(i*2.4);
        dot(240+z*y*45,46+i*47%136,2.3,lilac);
      }
      line(240,32,240,192,paper,1,{'stroke-dasharray':'2 4'});
      arrow(240,24,240+y*45,24);
      label(240,220,'Среднеквадратичное смещение '+f(y)+' мм',gold);break;
    }
    case 'matter-conduction':{
      const half=x*6;
      rect(240-half,37,2*half,144,paint(['#726685','#554661']),dim);
      rect(228-half,37,12,144,'#ed8651');rect(240+half,37,12,144,ice);
      for(let i=0;i<4;i++)arrow(72,58+i*33,408,58+i*33,gold,1+y*.135);
      label(240,24,'Разность температур 20 К');label(240,215,'Толщина панели '+f(x)+' см');break;
    }
    case 'matter-film':{
      const width=x*16;
      rect(240-width/2,59,width,114,paint(['#956fad','#6ea2c1','#499c8f']),paper);
      rect(233-width/2,169,width+14,9,steel);
      for(let i=0;i<Math.ceil(x/2);i++)arrow(240-width/2+8+32*i,165,240-width/2+8+32*i,121);
      label(240,30,'Две поверхности плёнки');label(240,210,'Сила натяжения '+f(y)+' мН',gold);break;
    }
    case 'matter-capillary':{
      const h=172-y*.96,r=x*27;
      rect(40,172,400,40,water);line(40,172,440,172,ice);
      path('M'+(185-r)+' '+(h-5)+' q'+r+' 10 '+2*r+' 0 V190 h'+(-2*r)+'Z','none',0,water);
      for(const s of [-1,1])line(185+s*r,13,185+s*r,195,paper,2);
      line(226,h,270,h,dim);arrow(259,172,259,h);
      label(358,98,'h = '+f(y)+' мм',gold);label(358,131,'r = '+f(x)+' мм');break;
    }
    default:return null;
  }
  return root;
}
