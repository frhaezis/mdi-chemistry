import {apparatus,f,ice,gold,lilac,mint,dim,paper} from './physics-apparatus.js';

export function fields(m,x,y){
  const {root,el,path,line,rect,dot,label,arrow,steel,orb}=apparatus(m,x,y);
  const a=(x-m.min)/(m.max-m.min),r=x*Math.PI/180;
  const field=()=>{for(let n=0;n<5;n++)arrow(35,51+n*32,438,51+n*32,dim,1.5)};
  const turns=(cx,n)=>{
    for(let i=0;i<n;i++)el('ellipse',{cx,cy:56+128*(i+.5)/n,rx:41,ry:8,stroke:gold,'stroke-width':2,fill:'none'});
  };
  switch(m.id){
    case 'field-capacitor-energy':case 'field-rc':{
      const charged=m.id==='field-rc'?y/8:x/12;
      for(const s of [-1,1]){
        rect(234+86*s,41,12,146,steel);
        line(240+92*s,114,240+190*s,114,paper);
        for(let i=0;i<Math.round(6*charged);i++)label(240+107*s,58+i*23,s<0?'+':'−',s<0?gold:ice);
      }
      for(let i=0;i<5;i++)arrow(175,58+i*28,175+132*charged,58+i*28,lilac);
      label(240,26,m.id==='field-rc'?'Разряд через резистор':'Поле между обкладками');
      label(240,215,f(m.id==='field-rc'?y:x)+' В',ice);break;
    }
    case 'field-work-charge':
      field();line(240,38,240,189,ice,1,{'stroke-dasharray':'4 5'});
      arrow(240,115,240+x*17,115,gold,4);dot(240+x*17,115,14,orb);label(240+x*17,120,'+');
      label(240,26,'Электрическое поле →');label(240,217,'Работа поля '+f(y)+' мкДж',gold);break;
    case 'field-wire':{
      const h=32*Math.sqrt(x);
      rect(53,115-h,318,2*h,steel);
      el('ellipse',{cx:371,cy:115,rx:h*.52,ry:h,fill:'#c79263',stroke:gold});
      label(220,44,'Нихром · длина 2 м');label(285,204,'Сечение '+f(x)+' мм²',gold);break;
    }
    case 'field-load':case 'field-joule':{
      const load=m.id==='field-load',power=load?y/4.5:y/640;
      path('M76 99V55H401V164H76V121',ice,3);line(54,99,98,99,gold,4);line(63,121,89,121,paper,3);
      rect(192,146,120,36,'#413544',paper);
      rect(194,148,116*power,32,'#df793c');
      if(load){rect(170,41,148,27,'#27354c',lilac);label(244,60,'Внутри 2 Ом')}
      else arrow(149,55,149+x*47,55,gold,4);
      label(250,123,load?'Нагрузка '+f(x)+' Ом':'4 Ом · 10 с');
      label(250,213,load?'Мощность '+f(y)+' Вт':'Теплота '+f(y)+' Дж',gold);break;
    }
    case 'field-flux':case 'field-ampere-angle':{
      field();const flux=m.id==='field-flux',c=Math.cos(r),s=Math.sin(r);
      if(flux)line(240-71*s,115-71*c,240+71*s,115+71*c,ice,7);
      else line(240-75*c,115+75*s,240+75*c,115-75*s,ice,7);
      arrow(240,115,240+83*c,115-83*s,gold,3);dot(240,115,4,paper);
      label(240,24,flux?'Золотая стрелка — нормаль к рамке':'Ток в проводнике и поле B →',gold);
      label(240,216,flux?'Поток '+f(y)+' мВб':'Сила Ампера '+f(y)+' мН',ice);break;
    }
    case 'field-faraday':
      turns(103,14);arrow(103,187,103,34,ice,3);
      label(103,214,'50 витков');line(209,178,440,178);line(209,178,209,46);
      line(209,178,209+x,56,gold,3);line(209+x,56,209+x,178,dim,1,{'stroke-dasharray':'3 4'});
      label(304,35,'ΔΦ = 4 мВб',gold);label(308,208,'Δt = '+f(x)+' мс');break;
    case 'field-point-intensity':case 'field-straight-wire':{
      const point=m.id==='field-point-intensity',d=point?6*x:9*x;
      for(let i=0;i<12;i++){
        const u=Math.cos(i*Math.PI/6),v=Math.sin(i*Math.PI/6);
        if(point)arrow(127+12*u,120+12*v,127+94*u,120+94*v,dim,1.5);
        else dot(127,120,7+i*8,'none',dim);
      }
      dot(127,120,12,orb);label(127,125,point?'+':'•');
      if(!point)el('path',{d:'M'+(127+d)+' 120 A'+d+' '+d+' 0 0 0 '+(127+d*Math.cos(.58))+' '+(120-d*Math.sin(.58)),stroke:ice,fill:'none'}).setAttribute('stroke-dasharray','4 3');
      line(127,120,127+d,120,paper,1.4);
      if(point)arrow(127+d,120,127+d+y*.052,120,gold,4);
      else arrow(127+d,120,127+d,120-y,gold,4);
      dot(127+d,120,5,ice);label(365,73,point?'Поле заряда':'Ток к нам');
      label(365,165,'r = '+f(x)+' см',ice);label(365,194,f(y)+' '+m.resultUnit,gold);break;
    }
    case 'field-transformer':
      rect(98,25,284,184,steel);rect(139,52,202,130,'#111728');
      turns(118,10);turns(362,Math.round(x/20));
      label(240,93,'200 → '+f(x));label(240,119,'витков');label(240,157,'12 → '+f(y)+' В',gold);break;
    case 'field-lc-period':case 'field-ac-sine':{
      const ac=m.id==='field-ac-sine',period=ac?20:y,tMax=ac?40:2;
      line(35,123,447,123);const points=[];
      for(let i=0;i<=400;i++)points.push([40+i,123-66*Math.sin(2*Math.PI*i*tMax/400/period)]);
      path('M'+points.join('L'),ice,2);
      if(ac)dot(40+400*a,123-33*y,6,gold);
      else{line(40,42,40+200*period,42,gold,3);label(240,26,'Период '+f(y)+' мс',gold)}
      label(240,221,ac?'Ток '+f(y)+' А   ·   0–40 мс':'Колебания тока   ·   0–2 мс');break;
    }
    default:return null;
  }
  return root;
}
