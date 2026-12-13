import {waves} from './physics-apparatus-waves.js';
import {svg} from './substance-ui.js';

const palette = {
  ink: '#f3edff', muted: '#c4b8d5', purple: '#bc9dff',
  gold: '#ffce80', blue: '#83d7ef', guide: '#9485a6'
};
const fmt = value => value.toLocaleString('ru-RU', {maximumFractionDigits: 2});
const line = (x1, y1, x2, y2, stroke, extras = {}) =>
  svg('line', {x1, y1, x2, y2, stroke, 'stroke-width': 2, ...extras});
const label = (x, y, text, fill = palette.ink, anchor = 'start') =>
  svg('text', {x, y, fill, 'font-size': 14, 'text-anchor': anchor}, text);

function arrow(canvas, x1, y1, x2, y2, stroke, size = 8) {
  canvas.append(line(x1, y1, x2, y2, stroke));
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const a = angle + Math.PI * 0.84, b = angle - Math.PI * 0.84;
  const points = [x2 + size * Math.cos(a), y2 + size * Math.sin(a), x2, y2,
    x2 + size * Math.cos(b), y2 + size * Math.sin(b)].join(' ');
  canvas.append(svg('polyline', {points, stroke, 'stroke-width': 2, fill: 'none'}));
}

function pendulum(canvas, length, period) {
  const cx = 126, cy = 27, radius = 73 * length, tilt = 0.12;
  const dx = radius * Math.sin(tilt), dy = radius * Math.cos(tilt);
  canvas.append(
    line(cx - 42, cy - 3, cx + 42, cy - 3, palette.muted, {'stroke-width': 4}),
    line(cx, cy, cx, 190, palette.guide, {'stroke-dasharray': '4 5', 'stroke-width': 1}),
    line(cx, cy, cx - dx, cy + dy, palette.guide, {'stroke-dasharray': '3 4'}),
    svg('path', {d: 'M '+(cx-dx)+' '+(cy+dy)+' A '+radius+' '+radius+
      ' 0 0 0 '+(cx+dx)+' '+(cy+dy), fill: 'none', stroke: palette.gold, 'stroke-width': 2}),
    line(cx, cy, cx + dx, cy + dy, palette.purple),
    svg('circle', {cx: cx + dx, cy: cy + dy, r: 5.5, fill: palette.gold}),
    svg('circle', {cx, cy, r: 3, fill: palette.ink}),
    label(232, 68, 'Длина нити', palette.muted),
    label(232, 91, fmt(length)+' м', palette.gold),
    label(232, 128, 'Полный цикл', palette.muted),
    label(232, 151, fmt(period)+' с', palette.purple)
  );
}

function refraction(canvas, incidence, refractionAngle) {
  const cx = 208, cy = 104;
  const a = incidence * Math.PI / 180, b = refractionAngle * Math.PI / 180;
  const source = [cx - 88 * Math.sin(a), cy - 88 * Math.cos(a)];
  const end = [cx + 91 * Math.sin(b), cy + 91 * Math.cos(b)];
  canvas.append(svg('rect', {x: 0, y: cy, width: 440, height: 106, fill: '#2a536d', opacity: .43}),
    line(0, cy, 440, cy, palette.blue),
    line(cx, 7, cx, 202, palette.guide, {'stroke-dasharray': '5 4', 'stroke-width': 1}),
    label(14, 26, 'Воздух', palette.muted),
    label(14, 189, 'Стекло', palette.blue));
  arrow(canvas, ...source, cx, cy, palette.gold);
  arrow(canvas, cx, cy, ...end, palette.blue);
  canvas.append(svg('circle', {cx, cy, r: 3, fill: palette.ink}),
    label(418, 62, 'α = '+fmt(incidence)+'°', palette.gold, 'end'),
    label(418, 158, 'β = '+fmt(refractionAngle)+'°', palette.blue, 'end'));
}

function lens(canvas, distance, image) {
  const cx = 220, cy = 99, scale = 3.15, focal = 10 * scale;
  const objectX = cx - scale * distance, imageX = cx + scale * image;
  const height = 13, imageY = cy + height * image / distance;
  canvas.append(line(13, cy, 427, cy, palette.guide, {'stroke-width': 1}),
    svg('path', {d: 'M 220 35 Q 234 99 220 163 Q 206 99 220 35 Z',
      fill: '#487584', 'fill-opacity': .6, stroke: palette.blue, 'stroke-width': 1.5}),
    line(objectX, cy-height, cx, cy-height, palette.gold),
    line(cx, cy-height, imageX, imageY, palette.gold),
    line(objectX, cy-height, imageX, imageY, palette.purple));
  arrow(canvas, objectX, cy, objectX, cy-height, palette.ink, 5);
  arrow(canvas, imageX, cy, imageX, imageY, palette.ink, Math.min(5, Math.abs(imageY-cy)));
  for (const fx of [cx - focal, cx + focal]) {
    canvas.append(svg('circle', {cx: fx, cy, r: 2.7, fill: palette.blue}),
      label(fx, cy+21, 'F', palette.blue, 'middle'));
  }
  canvas.append(label(14, 22, 'Предмет слева · изображение справа', palette.muted),
    label(cx, 191, 'a = '+fmt(distance)+' см      b = '+fmt(image)+' см', palette.ink, 'middle'));
}

const figures = {
  'wave-pendulum-length': pendulum,
  'wave-snells-law': refraction,
  'wave-image-distance': lens
};

export function draw(m, x, y) {
  const render = figures[m.id];
  if (!render) return waves(m,x,y);
  const canvas = svg('svg', {viewBox: '0 0 440 210', role: 'img',
    'aria-label': m.title+'. '+m.variable+' '+fmt(x)+' '+m.unit+
      '. '+m.result+' '+fmt(y)+' '+m.resultUnit});
  render(canvas, x, y);
  return canvas;
}
