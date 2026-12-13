import {fields} from './physics-apparatus-fields.js';
import {svg} from './substance-ui.js';

const gold = '#ffd183';
const blue = '#98cfff';
const pale = '#e6e9fa';
const dimension = '#a8afd1';
const number = value => value.toLocaleString('ru-RU', {maximumFractionDigits: 2});

function line(x1, y1, x2, y2, stroke, width = 2, extra = {}) {
  return svg('line', {x1, y1, x2, y2, stroke, 'stroke-width': width, ...extra});
}

function label(x, y, value, fill = pale, extra = {}) {
  return svg('text', {x, y, fill, 'font-family': 'system-ui, sans-serif',
    'font-size': 14, 'text-anchor': 'middle', ...extra}, value);
}

function arrow(parent, x1, y, x2, color) {
  const facing = Math.sign(x2 - x1);
  parent.append(line(x1, y, x2, y, color, 2.5), svg('path', {
    d: `M${x2 - 7 * facing} ${y - 4} L${x2} ${y} L${x2 - 7 * facing} ${y + 4}`,
    fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linecap': 'round'
  }));
}

function measure(parent, left, right, y, text) {
  parent.append(line(left, y, right, y, dimension, 1),
    line(left, y - 5, left, y + 5, dimension), line(right, y - 5, right, y + 5, dimension),
    label((left + right) / 2, y + 22, text));
}

function coulomb(parent, x, y) {
  const left = 220 - 7 * x;
  const right = 220 + 7 * x;
  parent.append(label(220, 32, 'Одинаковые положительные заряды', pale));
  arrow(parent, left - 11, 99, left - 51, gold);
  arrow(parent, right + 11, 99, right + 51, gold);
  for (const center of [left, right]) {
    parent.append(svg('circle', {cx: center, cy: 99, r: 11, fill: '#674d32', stroke: gold, 'stroke-width': 2}),
      label(center, 104, '+', gold, {'font-weight': 750}),
      line(center, 113, center, 138, dimension, 1, {'stroke-dasharray': '3 4'}));
  }
  measure(parent, left, right, 141, number(x) + ' см');
  parent.append(label(220, 193, 'Модуль каждой силы ' + number(y) + ' мкН', gold));
}

function capacitor(parent, x, y) {
  const left = 220 - x * 14;
  const right = 220 + x * 14;
  parent.append(label(220, 31, 'Параллельные металлические пластины'),
    line(54, 91, left - 6, 91, dimension, 3), line(right + 6, 91, 386, 91, dimension, 3));
  for (const [center, color] of [[left, blue], [right, gold]]) {
    parent.append(svg('rect', {x: center - 3, y: 48, width: 6, height: 85, rx: 2,
      fill: color}), line(center, 135, center, 145, dimension, 1, {'stroke-dasharray': '2 3'}));
  }
  measure(parent, left, right, 148, number(x) + ' мм');
  parent.append(label(220, 196, 'Ёмкость ' + number(y) + ' пФ', blue));
}

function proton(parent, x, y) {
  const radius = 3.8 * y;
  const startX = 217;
  const startY = 162;
  const centerY = startY - radius;
  for (let col = 0; col < 10; col++) {
    for (let row = 0; row < 4; row++) {
      const px = 47 + 38 * col;
      const py = 44 + 32 * row;
      parent.append(svg('path', {d: `M${px - 2} ${py - 2} l4 4 m0 -4 l-4 4`,
        fill: 'none', stroke: '#8fa5d1', 'stroke-width': 1.2, opacity: 0.62}));
    }
  }
  parent.append(label(220, 21, '×  Поле направлено за плоскость рисунка', blue),
    svg('circle', {cx: startX, cy: centerY, r: radius, stroke: gold, fill: 'none', 'stroke-width': 2.4}),
    line(startX, centerY, startX - radius, centerY, dimension, 1.5, {'stroke-dasharray': '3 2'}),
    svg('circle', {cx: startX, cy: centerY, r: 2, fill: dimension}),
    svg('circle', {cx: startX, cy: startY, r: 5, fill: gold}));
  arrow(parent, startX + 6, startY, startX + 44, blue);
  parent.append(label(startX + 59, startY + 4, 'v', blue, {'font-style': 'italic'}),
    label(220, 195, 'Индукция ' + number(x) + ' мТл · радиус ' + number(y) + ' см'));
}

function resistor(root, x, y, width, tag) {
  root.append(svg('rect',{x:x-width/2,y:y-8,width,height:16,fill:'#2b384e',stroke:gold,'stroke-width':2}));
  if(tag)root.append(label(x,y-15,tag,gold));
}
function circuit(root, voltage, current, count = 1) {
  const x1=49,lo=147,hi=75, wire='#91a5bd';
  root.append(svg('path',{d:'M49 103V75H388V147H49V116',fill:'none',stroke:wire,'stroke-width':2.5}),
    line(x1-13,103,x1+13,103,blue,3),line(x1-7,116,x1+7,116,blue,3),
    label(x1+24,116,number(voltage)+' В',blue,{'text-anchor':'start'}));
  for(let n=0;n<count;n++){
    const step=260/count, center=89+(n+.5)*step;
    resistor(root,center,hi,Math.min(68,step*.68),'');
  }
  root.append(svg('circle',{cx:265,cy:lo,r:17,stroke:blue,fill:'#152336','stroke-width':2}),
    label(265,lo+5,'A',blue),label(210,30,count===1?'Источник, резистор и амперметр':'Последовательная цепь'),
    label(220,192,'Амперметр: '+number(current)+' А',blue));
}
function parallel(root, resistance, equivalent) {
  const common='#93aac4';
  root.append(label(220,28,'Сопротивление между выводами A и B'),
    line(38,109,91,109,common,2),line(91,70,91,148,common,2),
    line(91,70,350,70,common,2),line(91,148,350,148,common,2),
    line(350,70,350,148,common,2),line(350,109,403,109,common,2));
  for(const cx of [91,350])root.append(svg('circle',{cx,cy:109,r:4,fill:blue}));
  resistor(root,220,70,85,'6 Ом');resistor(root,220,148,85,number(resistance)+' Ом');
  root.append(label(33,101,'A',blue),label(406,101,'B',blue),label(220,194,'R = '+number(equivalent)+' Ом',gold));
}

const figures = {
  'field-coulomb': coulomb,
  'field-ohm': (root,voltage,current)=>circuit(root,voltage,current),
  'field-series-build': (root,n,current)=>circuit(root,12,current,n),
  'field-parallel': parallel,
  'field-capacitor-gap': capacitor,
  'field-proton-radius': proton
};

export function draw(m, x, y) {
  const paint = figures[m.id];
  if (!paint) return fields(m,x,y);
  const diagram = svg('svg', {viewBox: '0 0 440 210', role: 'img', 'aria-label':
    m.title + '. ' + m.variable + ' ' + number(x) + ' ' + m.unit + '. ' +
    m.result + ' ' + number(y) + ' ' + m.resultUnit});
  paint(diagram, x, y);
  return diagram;
}
