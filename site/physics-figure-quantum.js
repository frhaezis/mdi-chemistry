import {quantum} from './physics-apparatus-quantum.js';
import {svg} from './substance-ui.js';

const ink = '#e5e9f4';
const muted = '#a4b1cf';

function line(x1, y1, x2, y2, stroke = muted, width = 1) {
  return svg('line', {x1, y1, x2, y2, stroke, 'stroke-width': width});
}

function label(x, y, text, anchor = 'start', color = ink) {
  return svg('text', {x, y, fill: color, 'font-size': 14, 'text-anchor': anchor}, text);
}

function arrow(x1, y1, x2, y2, color) {
  const group = svg('g');
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const a = angle + Math.PI / 6, b = angle - Math.PI / 6;
  group.append(line(x1, y1, x2, y2, color, 2), svg('path', {
    d: 'M'+(x2 - 9 * Math.cos(a))+' '+(y2 - 9 * Math.sin(a))+' L'+x2+' '+y2+
       ' L'+(x2 - 9 * Math.cos(b))+' '+(y2 - 9 * Math.sin(b)),
    fill: 'none', stroke: color, 'stroke-width': 2
  }));
  return group;
}

function spectrumColor(nm) {
  if (nm < 380 || nm > 780) return muted;
  if (nm < 450) return '#b596ff';
  if (nm < 490) return '#85b3ff';
  if (nm < 525) return '#72dddf';
  if (nm < 570) return '#90e48d';
  if (nm < 590) return '#f8df83';
  if (nm < 620) return '#ffc086';
  return '#ff9189';
}

function photon(root, wavelength) {
  const color = spectrumColor(wavelength);
  const period = wavelength * 0.16;
  const left = 28, axisY = 108, amplitude = 28;
  const region = wavelength < 380 ? 'Ультрафиолет' : wavelength > 780 ? 'Инфракрасная область' : 'Видимый свет';
  root.append(label(left, 27, region), arrow(left, axisY, 411, axisY, '#70839e'));
  const points = [];
  for (let offset = 0; offset <= 379; offset += 1.5) {
    points.push((left + offset).toFixed(1)+','+(axisY - amplitude * Math.sin(2 * Math.PI * offset / period)).toFixed(2));
  }
  root.append(svg('polyline', {points: points.join(' '), fill: 'none', stroke: color, 'stroke-width': 3}));
  const peak = left + period / 4;
  root.append(line(peak, 63, peak + period, 63, color),
    line(peak, 58, peak, 74, color), line(peak + period, 58, peak + period, 74, color),
    label(peak + period / 2, 55, 'λ', 'middle', color),
    label(left, 165, 'Одинаковый масштаб для всех длин волн', 'start', muted),
    label(left, 188, 'Профиль электрического поля световой волны', 'start', muted));
}

function emission(root, frequency, energy) {
  const surfaceY = 138, originX = 217;
  const color = spectrumColor(299792.458 / frequency);
  const slopeX = 122, slopeY = 69, length = Math.hypot(slopeX, slopeY);
  const periods = 2.8 * frequency / 400;
  const points = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120, wave = 6 * Math.sin(2 * Math.PI * t * periods);
    points.push((originX - slopeX + slopeX * t - slopeY * wave / length).toFixed(2)+','+
      (surfaceY - slopeY + slopeY * t + slopeX * wave / length).toFixed(2));
  }
  root.append(label(29, 33, 'Свет падает на поверхность металла'),
    svg('rect', {x: 25, y: surfaceY, width: 390, height: 50, rx: 4, fill: '#33445e'}),
    line(25, surfaceY, 415, surfaceY, '#aebfce', 2),
    svg('polyline', {points: points.join(' '), fill: 'none', stroke: color, 'stroke-width': 2.4}),
    arrow(originX - 18, surfaceY - 10, originX, surfaceY, color),
    label(40, 170, 'Металл', 'start', '#e3e7ed'));
  if (energy <= 0) {
    root.append(label(240, 104, 'Эмиссии нет', 'start', muted));
  } else {
    // At fixed particle mass the speed of the fastest electron varies as sqrt(K).
    const shaft = 22 + 60 * Math.sqrt(energy);
    const endX = originX + shaft * 0.8, endY = surfaceY - shaft * 0.6;
    root.append(arrow(originX + 2, surfaceY - 2, endX, endY, '#97e8df'),
      label(endX + 8, endY - 3, 'e⁻', 'start', '#97e8df'));
  }
}

function balmer(root, n, wavelength) {
  const scaleY = level => 43 + 470 / (level * level);
  root.append(label(23, 24, 'Уровни водорода'), label(222, 24, 'Спектр излучения'));
  for (let level = 2; level <= 10; level++) {
    const yy = scaleY(level);
    root.append(line(28, yy, 151, yy, level === n ? '#f5cb88' : '#71829d', level === n ? 2 : 1));
  }
  root.append(label(23, 188, 'n = 2'), label(23, 45, 'n = '+n, 'start', '#f5cb88'),
    arrow(107, scaleY(n) + 2, 107, scaleY(2) - 3, '#f5cb88'));
  const left = 221, right = 412;
  const x = nm => left + (nm - 370) * (right - left) / 310;
  root.append(svg('rect', {x: left, y: 76, width: right - left, height: 62, rx: 4, fill: '#101729'}));
  for (let upper = 3; upper <= 10; upper++) {
    const nm = 1 / (0.01096776 * (0.25 - 1 / (upper * upper)));
    root.append(line(x(nm), 80, x(nm), 135, upper === n ? spectrumColor(nm) : '#475573', upper === n ? 3 : 1));
  }
  root.append(label(left, 160, '370 нм', 'start', muted), label(right, 160, '680 нм', 'end', muted),
    label((left + right) / 2, 65, Math.round(wavelength)+' нм', 'middle', spectrumColor(wavelength)));
}

const figures = {
  'quantum-photon-energy': photon,
  'quantum-photoelectric': emission,
  'quantum-hydrogen-spectrum': balmer
};

export function draw(m, x, y) {
  const render = figures[m.id];
  if (!render) return quantum(m,x,y);
  const root = svg('svg', {viewBox: '0 0 440 210', role: 'img', 'aria-label': m.title+', '+x+' '+m.unit,
    width: '100%', preserveAspectRatio: 'xMidYMid meet'});
  root.append(svg('title', {}, m.title));
  render(root, x, y);
  return root;
}
