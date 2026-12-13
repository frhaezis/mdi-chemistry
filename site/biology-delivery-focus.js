import {node} from './explorer-ui.js';
const mint='#89efea',gold='#ffc68a',rose='#ff9fca',violet='#c6baff';
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const moments=[
 ['Полимераза считывает участок ДНК','Растёт цепь пре-мРНК','Копия гена готова к обработке'],
 ['Между экзонами находится интрон','Интрон образует петлю и вырезается','Экзоны соединены'],
 ['Зрелая мРНК в ядре','мРНК проходит через пору','Инструкция поступила в цитоплазму'],
 ['Трансляция начинается в цитоплазме','Сигнал направляет рибосому к каналу','Растущая цепь входит в просвет ЭПР'],
 ['Шаперон связывает цепь','Цепь принимает пространственную форму','Свёрнутый белок готов к переносу'],
 ['Фермент несёт углеводную цепь','В Гольджи формируется метка М6Ф','Рецептор связывает меченый фермент'],
 ['Фермент связан с рецептором','В кислой среде сродство уменьшается','Фермент отделяется от рецептора'],
 ['Субстрат приближается к ферменту','Субстрат связывается в активном центре','Продукты расщепления расходятся']
];
export function focusView(){
  const view=node('canvas','bio-delivery-detail');
  view.width=840;view.height=380;view.setAttribute('role','img');
  const c=view.getContext('2d');c.scale(2,2);
  c.lineCap=c.lineJoin='round';
  function line(points,color,width=3){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.stroke();
  }
  function orb(x,y,w,h,color){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(-.3,-.4,0,0,0,1.1);
    g.addColorStop(0,'#ffffff');g.addColorStop(.28,color);g.addColorStop(1,color+'55');
    c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();
    c.strokeStyle=color;c.lineWidth=.85/w;c.stroke();c.restore();
  }
  function label(x,y,t,col='#d7e5ef'){
    c.fillStyle=col;c.textAlign='center';c.font='600 17px system-ui';c.fillText(t,x,y);
  }
  function membrane(y,gap){
    for(let i=8;i<420;i+=10){
      if(Math.abs(i-210)<gap)continue;
      line([[i,y-6],[i+1,y+6]],'#5a92a4',3);
      for(const d of [-1,1])orb(i,y+7*d,4,4,'#86b7c9');
    }
  }
  function beads(x,y,scale=1){
    c.save();c.translate(x,y);c.scale(scale,scale);
    for(const [u,v] of [[-13,8],[-14,-8],[0,-14],[14,-7],[16,8],[3,12],[0,0]])orb(u,v,12,11,gold);
    c.restore();
  }
  function receptor(x,y){
    line([[x,y-32],[x,y+8]],mint,5);
    line([[x-12,y+23],[x-12,y+12],[x,y+8],[x+12,y+12],[x+12,y+23]],mint,5);
  }
  function paint(i,t){
    const a=ease((t-.1)/.55),b=ease((t-.45)/.45);
    const bg=c.createRadialGradient(215,70,5,220,70,236);
    bg.addColorStop(0,'#223d52');bg.addColorStop(1,'#081724');
    c.fillStyle=bg;c.fillRect(0,0,420,190);
    const caption=moments[i][t<.32?0:t<.68?1:2];
    view.setAttribute('aria-label',caption);
    if(i===0){
      const x=95+t*234;
      for(let j=25;j<400;j+=8){
        const y=15*Math.sin(j/20);
        line([[j,76-y],[j,76+y]],'#9387bf',2);
      }
      for(const d of [-1,1])line(Array.from({length:185},(_,j)=>[25+2*j,76+d*15*Math.sin((25+2*j)/20)]),violet,4);
      orb(x,77,30,26,'#9382b6');
      line(Array.from({length:Math.floor(x-55)},(_,j)=>[x-j,91+42*(1-Math.exp(-j/19))+7*Math.sin(j/11)]),mint,5);
      label(57,30,'ДНК',violet);label(x,45,'Полимераза');label(93,169,'Пре-мРНК',mint);
    }else if(i===1){
      const gap=115*(1-b);
      const left=210-gap/2,right=210+gap/2;
      for(const [x,sign] of [[left,-1],[right,1]]){
        line([[x,116],[x+sign*116,116]],mint,11);
        label(x+sign*58,151,'Экзон',mint);
      }
      c.strokeStyle=rose;c.lineWidth=5;c.beginPath();
      c.moveTo(left,110-35*b);c.bezierCurveTo(95+27*a,96-85*a,325-27*a,96-85*a,right,110-35*b);c.stroke();
      label(210,24,'Интрон',rose);
      if(b>.5)line([[210,107],[210,125]],'#eefff3',2);
    }else if(i===2){
      membrane(83,38);membrane(106,38);
      for(const x of [174,246])orb(x,94,12,29,violet);
      const y=150-110*t;
      line(Array.from({length:72},(_,j)=>[210+12*Math.sin((j+t*16)/9),y+j-36]),mint,5);
      label(90,41,'Цитоплазма');label(74,157,'Ядро',violet);line([[297,57],[253,82]],'#c5e0ee',1.8);label(320,52,'Пора');
    }else if(i===3){
      const dock=ease((t-.45)/.2),x=98+112*ease((t-.08)/.37),y=47+23*dock;
      membrane(110,19);
      for(const dx of [-16,16])orb(210+dx,110,8,17,'#94b1d3');
      line([[x-70,y-5],[x+70,y-5]],mint,5);
      orb(x,y-12,31,16,'#b690b8');orb(x,y+6,37,19,'#9b789b');
      for(let j=0;j<4+Math.floor(10*b);j++){
        const d=j*6;
        orb(x+Math.max(0,d-50),y+19+Math.min(50,d)+3*Math.sin(j),4.4,4.4,gold);
      }
      label(332,42,'мРНК',mint);label(85,169,'Просвет ЭПР');label(320,161,'Белок',gold);
    }else if(i===4){
      const x=210+107*b;
      for(const d of [-1,1]){
        const spread=49+75*(1-a);
        c.save();c.globalAlpha=1-ease((t-.55)/.18);
        line([[210+d*(spread-18),54],[210+d*spread,69],[210+d*spread,121],[210+d*(spread-18),136]],mint,12);c.restore();
      }
      const strand=[];
      for(let j=0;j<22;j++){
        const angle=j*2.39,r=6+Math.sqrt(j)*5;
        strand.push([x+(j-10)*10*(1-a)+a*r*Math.cos(angle),94+16*Math.sin(j*.73)*(1-a)+a*r*Math.sin(angle)]);
      }
      line(strand,gold,3);
      for(const point of strand)orb(...point,7,7,gold);
      if(b>.48){
        c.save();c.globalAlpha=ease((b-.48)/.45);
        for(const radius of [40,45]){
          c.beginPath();c.arc(x,94,radius,0,Math.PI*2);c.strokeStyle='#89ccdb';c.lineWidth=2;c.stroke();
        }
        c.restore();
      }
      if(b<.6)label(210,28,'Шаперон',mint);else label(x,30,'Пузырёк',mint);
      label(x,171,b>.5?'Свёрнутый белок':'Цепь',gold);
    }else if(i===5||i===6){
      const dx=i===5?1-b:a;
      const x=210-93*dx*dx,y=122+24*Math.sqrt(dx);
      membrane(47,0);receptor(210,60);
      label(210,23,'Рецептор',mint);
      beads(x,y);
      line([[x,y-20],[x-6,y-29],[x,y-37]],'#ccd77b',4);
      for(const [u,v] of [[0,-20],[-6,-29],[0,-37]])orb(x+u,y+v,5,5,'#c7da89');
      if(i===6||t>.28){
        orb(x,y-43,6,6,rose);label(x+45,y-37,'М6Ф',rose);
      }
      if(i===6){
        for(let j=0;j<Math.floor(8*a);j++)label(280+j%3*47,90+Math.floor(j/3)*34,'H⁺',violet);
      }else label(314,167,'Гольджи');
    }else{
      const y=54+27*a-27*b;
      for(let j=0;j<9;j++){
        const angle=Math.PI*(.03+j*.118);
        orb(210+43*Math.cos(angle),91+40*Math.sin(angle),17,19,gold);
      }
      for(const d of [-1,1]){
        const x=210+d*(11+99*b);
        orb(x,y+6,12,12,mint);orb(x+18*d,y-4,10,10,mint);
      }
      label(210,26,b>.5?'Продукты':'Субстрат',mint);label(210,174,'Фермент',gold);
    }
    return caption;
  }
  return {view,paint};
}
