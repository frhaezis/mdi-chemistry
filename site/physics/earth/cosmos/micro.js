export function micro(root){
const slider=root.getElementById('micro');
const ctx=root.getElementById('microView').getContext('2d');
const stages=[
  ['Возможная инфляция · гипотеза','Предполагаемая ранняя стадия быстрого расширения. Сетка изображает рост расстояний одновременно по всей области. Точный механизм не установлен.'],
  ['Первые микросекунды · горячая плазма','Кварки и глюоны находятся в горячей среде. Жёлтым отмечены u-кварки, голубым — d-кварки. Здесь прослеживаем только будущие валентные кварки нескольких нуклонов. Глюоны и антикварки опущены.'],
  ['Доли секунды · протоны и нейтроны','При охлаждении кварки связываются в адроны, среди которых протоны и нейтроны. Валентный состав протона p — uud, нейтрона n — udd. Сумма зарядов даёт +1 для протона и 0 для нейтрона в единицах элементарного заряда.'],
  ['Первые минуты · лёгкие ядра','Протоны и нейтроны образуют лёгкие ядра. В выделенной группе гелия-4 два протона и два нейтрона. Ещё двенадцать протонов остались ядрами водорода. В этом примере гелий содержит 4 из 16 нуклонов, около четверти массы. Промежуточные стадии через дейтерий опущены.']
];
function dot(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const sites=[[218,55],[422,64],[232,164],[401,175],[45,48],[129,35],[114,111],[47,159],[173,193],[309,25],[343,200],[493,184],[577,178],[541,104],[491,45],[595,47]];
function nucleon(x,y,r,neutron,opacity){
  ctx.save();
  ctx.globalAlpha=opacity;
  const g=ctx.createRadialGradient(x-r*.35,y-r*.4,1,x,y,r);
  g.addColorStop(0,neutron?'#e4faff':'#fff0c1');
  g.addColorStop(.66,neutron?'#92caef':'#ffc273');
  g.addColorStop(1,neutron?'#4278aa':'#cb602e');
  dot(x,y,r,g);
  ctx.fillStyle='#211834';ctx.font='bold 24px system-ui';ctx.textAlign='center';
  ctx.fillText(neutron?'n':'p',x,y+7);
  ctx.restore();
}
function drawMicro(){
  const p=Number(slider.value)/100, index=Math.min(3,Math.floor(p+.5));
  root.getElementById('microTitle').textContent=stages[index][0];root.getElementById('microText').textContent=stages[index][1];
  slider.setAttribute('aria-valuetext',stages[index][0]);
  ctx.fillStyle='#171323';ctx.fillRect(0,0,640,230);
  if(p<.5){
    const gap=25+100*p;
    ctx.strokeStyle='#7d678c';ctx.lineWidth=1.2;ctx.beginPath();
    for(let x=307%gap;x<650;x+=gap){ctx.moveTo(x,0);ctx.lineTo(x,230);}
    for(let y=116%gap;y<245;y+=gap){ctx.moveTo(0,y);ctx.lineTo(640,y);}
    ctx.stroke();
    for(let x=307%gap;x<650;x+=gap)for(let y=116%gap;y<245;y+=gap)dot(x,y,2.4,'#ecc582');
  }else{
    const bind=smooth((p-1)/.9),group=smooth((p-2.1)/.9);
    const field=ctx.createRadialGradient(320,105,5,320,115,360);
    field.addColorStop(0,'#583455');field.addColorStop(1,'#191324');
    ctx.fillStyle=field;ctx.fillRect(0,0,640,230);
    if(group){
      ctx.strokeStyle='rgba(255,222,152,'+group+')';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(320,113,60,0,Math.PI*2);ctx.stroke();
    }
    for(const [i,[startX,startY]] of sites.entries()){
      const n=i===1||i===2,core=i<4;
      const x=core?startX+(320+(i%2?21:-21)-startX)*group:startX;
      const y=core?startY+(113+(i<2?-21:21)-startY)*group:startY;
      if(bind<1){
        ctx.strokeStyle='rgba(220,209,255,'+bind+')';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(x,y,24,0,Math.PI*2);ctx.stroke();
        for(let j=0;j<3;j++){
          const a=i+j*2*Math.PI/3+p*.8,r=10+(1-bind)*(15+((i*j+3)%10));
          dot(x+Math.cos(a)*r,y+Math.sin(a)*r,6,j<(n?1:2)?'#ffcd72':'#83d8ff');
        }
      }
      nucleon(x,y,core?22:18,n,smooth((p-1.6)/.45));
    }
  }
}
slider.addEventListener('input',drawMicro);
 return drawMicro
}
