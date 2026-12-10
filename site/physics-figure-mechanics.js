import {svg} from './substance-ui.js';

const ink = '#e9e9ff';
const violet = '#aa94ed';
const gold = '#ffd083';
const blue = '#73cde8';
const fmt = value => new Intl.NumberFormat('ru', {maximumFractionDigits: 2}).format(value);

function line(root, x1, y1, x2, y2, stroke, width = 2, extra = {}) {
  root.append(svg('line', {x1, y1, x2, y2, stroke, 'stroke-width': width, ...extra}));
}
function label(root, x, y, text, fill = ink, anchor = 'start') {
  root.append(svg('text', {x, y, fill, 'font-size': 14, 'text-anchor': anchor}, text));
}
function cart(root, x, y, faded = false) {
  const part = svg('g', {transform: 'translate(' + x + ' ' + y + ')', opacity: faded ? 0.4 : 1});
  part.append(svg('path', {d: 'M-19 -22 L12 -22 L20 -13 L20 -7 L-20 -7 Z',
    fill: faded ? 'none' : '#614c97', stroke: violet, 'stroke-width': 2}));
  for (const cx of [-12, 12]) {
    part.append(svg('circle', {cx, cy: -4, r: 4, fill: '#24344b', stroke: ink, 'stroke-width': 2}));
  }
  root.append(part);
}
function travel(root, t, distance) {
  const left = 32, scale = 5.85, rail = 137;
  line(root, left, rail, 419, rail, '#8799b8', 3);
  for (let mark = 0; mark <= 64; mark += 8) {
    const x = left + scale * mark;
    line(root, x, rail+1, x, rail+8, violet, 1);
    label(root, x, rail+26, String(mark), ink, 'middle');
  }
  label(root, 220, rail+52, 'Положение на дорожке, м', ink, 'middle');
  cart(root, left, rail, true);
  const x = left + scale * distance;
  cart(root, x, rail);
  line(root, left, 94, x, 94, gold, 3);
  line(root, left, 88, left, 100, gold);
  line(root, x, 88, x, 100, gold);
  label(root, 22, 29, 'От старта прошло ' + fmt(t) + ' с');
  label(root, 22, 57, 'Пройдено ' + fmt(distance) + ' м', gold);
}
function lever(root, arm, force) {
  const pivot = 129, y = 93, factor = 260;
  const left = pivot - factor * 0.25, right = pivot + factor * arm;
  root.append(svg('path', {d: 'M129 96 l-17 30 h34 z', fill: '#384563', stroke: violet, 'stroke-width': 2}));
  line(root, 104, 127, 154, 127, ink, 2);
  line(root, left - 12, y, right + 12, y, '#b8a1dc', 7);
  root.append(svg('circle', {cx: pivot, cy:y, r:5, fill:ink}));
  function arrow(x, length, color) {
    line(root, x, y+5, x, y+length, color, 3);
    root.append(svg('path', {d:'M'+(x-5)+' '+(y+length-6)+' l5 8 l5 -8', fill:'none', stroke:color, 'stroke-width':3}));
  }
  arrow(left, 31, gold); arrow(right, 12 + force * 1.6, blue);
  label(root, left, 65, '12 Н', gold, 'middle'); label(root, right, 65, fmt(force)+' Н', blue, 'middle');
  line(root, left, 35, pivot, 35, gold); line(root, pivot, 35, right, 35, blue);
  for (const x of [left,pivot,right]) line(root,x,31,x,39,ink,1);
  label(root, (left+pivot)/2, 24, '0,25 м', gold, 'middle');
  label(root, (pivot+right)/2, 24, fmt(arm)+' м', blue, 'middle');
  label(root, 220, 189, 'Моменты сил уравновешены', ink, 'middle');
}
function projectile(root, height, distance) {
  // Axes use separate labelled scales so both range and fall remain legible on a phone.
  const left=54, floor=165, sx=22, sy=3.1, start=floor-sy*height;
  line(root,left,floor,410,floor,ink); line(root,left,floor,left,25,ink);
  for(let h=10;h<=40;h+=10){const y=floor-sy*h;line(root,left-4,y,left+4,y,violet,1);label(root,left-9,y+4,String(h),ink,'end');}
  for(let d=0;d<=15;d+=5){const x=left+sx*d;line(root,x,floor,x,floor+5,violet,1);label(root,x,floor+20,String(d),ink,'middle');}
  label(root,12,22,'h, м',blue); label(root,409,189,'x, м',gold,'end');
  const end=left+sx*distance;
  root.append(svg('path',{d:'M'+left+' '+start+' Q'+((left+end)/2)+' '+start+' '+end+' '+floor,fill:'none',stroke:gold,'stroke-width':3}));
  root.append(svg('circle',{cx:left,cy:start,r:5,fill:blue}),svg('circle',{cx:end,cy:floor,r:5,fill:gold}));
  label(root,420,24,'Дальность '+fmt(distance)+' м',gold,'end');
}

const renderers = {'mech-travel': travel, 'mech-lever': lever, 'mech-projectile': projectile};
export function draw(m, x, y) {
  const render = renderers[m.id];
  if (!render) return null;
  const root = svg('svg', {viewBox:'0 0 440 210', role:'img', 'aria-label':m.title + '. ' + m.result + ' ' + fmt(y) + ' ' + m.resultUnit});
  render(root,x,y);
  return root;
}
