import {matter} from './physics-apparatus-matter.js';
import {svg} from './substance-ui.js';

const ice = '#a6e2fc';
const gold = '#ffd98a';
const textColor = '#e6e9ff';
const outline = '#8588a8';
const decimal = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});

function label(x, y, text, anchor = 'start', color = textColor, size = 14) {
  return svg('text', {x,y,'text-anchor':anchor,fill:color,'font-size':size}, text);
}

function base(description) {
  const panel = svg('svg', {
    viewBox:'0 0 440 210',width:'100%',role:'img','aria-label':description,
    style:'display:block;max-height:320px;background:#141829;border-radius:12px',
  });
  panel.append(svg('title', {}, description));
  return panel;
}

function piston(m, x, volume) {
  const maxVolume = Math.max(m.calculate(m.min), m.calculate(m.max));
  const inside = 272 * volume / maxVolume;
  const left = 42, top = 51, height = 94, pistonX = left + inside;
  const panel = base('Газ занимает '+decimal.format(volume)+' л слева от поршня. Положение поршня пропорционально объёму.');
  panel.append(
    label(left,29,'Газ под поршнем', 'start', ice, 16),
    label(400,29,'V = '+decimal.format(volume)+' л','end',gold),
    svg('rect',{x:left,y:top,width:inside,height,fill:'#254155'}),
    svg('path',{d:'M327 48 H38 V148 H327',stroke:outline,'stroke-width':5,fill:'none','stroke-linejoin':'round'}),
    svg('rect',{x:pistonX+3,y:94,width:409-pistonX,height:9,rx:3,fill:'#777996'}),
    svg('rect',{x:pistonX-2,y:top,width:8,height,rx:2,fill:'#ffd98a'}),
  );
  // A sealed sample keeps its particle count. Adding gas also increases that count.
  const count = m.id === 'matter-molar-volume' ? Math.round(32*x/m.max) : 25;
  for (let i=0; i<count; i++) {
    const u=((i*43+11)%97 + 0.5)/97, v=((i*61+5)%89 + 0.5)/89;
    panel.append(svg('circle',{
      cx:left+3+u*Math.max(0,inside-7), cy:top+5+v*(height-10),
      r:Math.min(2.4,inside/6), fill:ice,
    }));
  }
  panel.append(svg('path',{d:'M42 161 H314',stroke:outline,fill:'none'}));
  for (let i=0; i<=4; i++) {
    const xTick=left+68*i;
    panel.append(svg('path',{d:'M'+xTick+' 158 v8',stroke:outline}));
  }
  panel.append(label(left,186,'0','middle'),label(314,186,decimal.format(maxVolume)+' л','middle'));
  return panel;
}

function melting(mass) {
  const fraction = Math.max(0,Math.min(1,mass/1000));
  const panel = base('При 0 °C растаяло '+decimal.format(mass)+' г льда из одного килограмма.');
  const x = 56, y=57, width=328, height=60;
  const boundary = x + width*(1-fraction);
  panel.append(label(220,28,'Состав 1 кг вещества при 0 °C','middle',textColor,16),
    svg('rect',{x,y,width,height,fill:'#16577b'}),
    svg('rect',{x,y,width:boundary-x,height,fill:'#9ed8ed'}),
    svg('rect',{x,y,width,height,fill:'none',stroke:'#c4deec','stroke-width':2}));
  for (let dx=7; x+dx+3<boundary; dx+=13) {
    for(let dy=10;dy<height-2;dy+=16) {
      panel.append(svg('path',{d:'M'+(x+dx-2)+' '+(y+dy)+' l2 -2 2 2 -2 2 Z',fill:'#517d9b'}));
    }
  }
  for (let cx=boundary+8;cx<x+width-7;cx+=18) {
    panel.append(svg('path',{d:'M'+cx+' 80 q3 -4 6 0 t6 0',fill:'none',stroke:'#8ad7fc','stroke-width':1.5}));
  }
  panel.append(label(x,145,'Лёд','start',ice),label(x,170,decimal.format(1000-mass)+' г'),
    label(x+width,145,'Вода','end','#81d5ff'),label(x+width,170,decimal.format(mass)+' г','end'),
    label(220,197,'Длина участка показывает долю по массе','middle','#aeb6d0',13));
  return panel;
}

function horizontalArrow(panel, x1, x2, y, width, color) {
  const edge=x2-10, half=width/2;
  panel.append(svg('path',{d:'M'+x1+' '+(y-half)+' H'+edge+' v-4 L'+x2+' '+y+' L'+edge+' '+(y+half+4)+' v-4 H'+x1+' Z',fill:color}));
}

function engine(rejected) {
  const work=1000-rejected;
  const panel=base('За цикл двигатель получает 1000 Дж, отдаёт холодильнику '+rejected+' Дж и совершает '+work+' Дж работы.');
  panel.append(label(16,28,'Энергия за один цикл','start',textColor,16),
    svg('rect',{x:15,y:82,width:72,height:56,rx:8,fill:'#624b3c',stroke:gold}),
    label(51,105,'Нагре-','middle',gold,13),label(51,123,'ватель','middle',gold,13),
    svg('rect',{x:159,y:76,width:78,height:68,rx:10,fill:'#332d4b',stroke:'#b8a5e8'}),
    svg('circle',{cx:198,cy:100,r:12,stroke:'#b8a5e8',fill:'none','stroke-width':3}),
    svg('path',{d:'M198 100 l8 -7',stroke:'#b8a5e8','stroke-width':3}),
    label(198,130,'Двигатель','middle',textColor,12),
    label(122,76,'1000 Дж','middle',gold,13));
  horizontalArrow(panel,90,156,110,24,gold);
  const wasteWidth=24*rejected/1000, workWidth=24*work/1000;
  panel.append(svg('path',{d:'M237 100 Q259 100 266 71 T293 53',stroke:'#b3a5f4','stroke-width':workWidth,fill:'none'}),
    svg('path',{d:'M237 120 Q259 120 266 144 T293 164',stroke:ice,'stroke-width':wasteWidth,fill:'none'}));
  horizontalArrow(panel,292,326,53,workWidth,'#b3a5f4');
  horizontalArrow(panel,292,326,164,wasteWidth,ice);
  panel.append(label(333,49,'Работа','start','#cfc0ff'),label(333,70,work+' Дж'),
    label(333,160,'Холодильник','start',ice,13),label(333,181,rejected+' Дж'));
  return panel;
}

export function draw(m, x, y) {
  if (['matter-isotherm','matter-isobar','matter-molar-volume'].includes(m.id)) return piston(m,x,y);
  if (m.id==='matter-melting') return melting(y);
  if (m.id==='matter-engine-efficiency') return engine(x);
  return matter(m,x,y);
}
