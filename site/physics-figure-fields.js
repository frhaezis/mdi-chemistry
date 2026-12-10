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

const figures = {
  'field-coulomb': coulomb,
  'field-capacitor-gap': capacitor,
  'field-proton-radius': proton
};

export function draw(m, x, y) {
  const paint = figures[m.id];
  if (!paint) return null;
  const diagram = svg('svg', {viewBox: '0 0 440 210', role: 'img', 'aria-label':
    m.title + '. ' + m.variable + ' ' + number(x) + ' ' + m.unit + '. ' +
    m.result + ' ' + number(y) + ' ' + m.resultUnit});
  paint(diagram, x, y);
  return diagram;
}
