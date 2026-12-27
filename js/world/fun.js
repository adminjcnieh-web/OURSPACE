// Waterpark (renang + seluncuran), samsak "MANTAN".
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';

const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];
const tube = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, TUBE, glow);
const ball = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, BALL, glow);

export const POOL = { x1: 26, x2: 42, z1: 16, z2: 30 };
export const inPool = (x, z) => x > POOL.x1 && x < POOL.x2 && z > POOL.z1 && z < POOL.z2;
export const SLIDE = { ladder: [44, 18], top: [43.5, 5, 18], end: [34, 0, 24], time: 3.4 };
export const BAG = [6, -1];
export const SINK = .85; // badan di bawah air

const still = [
  box(34, .02, 23, 22, .03, 19, '#fde7b0'),
  box(34, .07, 23, 16, .08, 14, '#38bdf8', CUBE, .3),
  box(34, .12, 15.7, 16.8, .24, .6, '#ffffff'), box(34, .12, 30.3, 16.8, .24, .6, '#ffffff'),
  box(25.7, .12, 23, .6, .24, 14, '#ffffff'), box(42.3, .12, 23, .6, .24, 14, '#ffffff'),
];
// menara dan seluncuran berwarna
for (const dx of [-.8, .8]) for (const dz of [-.8, .8]) still.push(tube(44 + dx, 2.4, 18 + dz, .24, 4.8, .24, '#e2e8f0'));
still.push(box(44, 4.85, 18, 2.2, .2, 2.2, '#f43f5e'), box(44, 7, 18, 2.8, .2, 2.8, '#facc15'), tube(45, 6, 18, .14, 2, .14, '#e2e8f0'));
for (let i = 0; i < 9; i++) still.push(box(45.3, .45 + i * .5, 18, .12, .12, 1, '#92400e'));
const curve = (k) => {
  const [ax, ay, az] = SLIDE.top, [bx, by, bz] = SLIDE.end;
  return [ax + (bx - ax) * k, by + .35 + (ay - by) * (1 - k) * (1 - k), az + (bz - az) * k + Math.sin(k * Math.PI * 2) * 2.2];
};
for (let i = 0; i <= 40; i++) {
  const [x, y, z] = curve(i / 40), color = ['#f472b6', '#a78bfa', '#38bdf8', '#4ade80'][Math.floor(i / 3) % 4];
  still.push(tube(x, y - .28, z, 1.25, .2, 1.25, color), ball(x, y - .05, z - .68, .34, .34, .34, color), ball(x, y - .05, z + .68, .34, .34, .34, color));
  if (i % 8 === 4 && y > 1) still.push(tube(x, y / 2 - .2, z, .2, y - .5, .2, '#94a3b8'));
}
// payung air jamur, kursi santai
still.push(tube(28.5, 1.4, 27.5, .4, 2.8, .4, '#fbbf24'), ball(28.5, 2.9, 27.5, 3, 1, 3, '#fb7185'));
for (const [x, z, c] of [[24, 18, '#8b5cf6'], [24, 22, '#f43f5e'], [24, 26, '#22c55e']]) still.push(box(x, .35, z, 2, .2, .9, c), box(x - .9, .7, z, .3, .7, .9, c));

export function parkBoxes(time) {
  const t = time / 1000, list = still.slice();
  for (let i = 0; i < 14; i++) { // air mancur jamur
    const p = (t * .8 + i / 14) % 1, a = i * .449;
    list.push(ball(28.5 + Math.cos(a) * 1.5, 2.7 - p * p * 2.6, 27.5 + Math.sin(a) * 1.5, .16, .26, .16, '#bae6fd', .8));
  }
  for (let i = 0; i < 10; i++) { // riak air
    const x = 28 + ((i * 5.3) % 12), z = 18 + ((i * 3.7) % 10);
    list.push(box(x + Math.sin(t * 1.3 + i) * .6, .13, z, 1.1 + Math.sin(t * 2 + i) * .5, .02, .12, '#e0f2fe', CUBE, .8));
  }
  // ban renang dan bebek karet mengapung
  for (const [x, z, c] of [[30, 20, '#f43f5e'], [39, 27, '#facc15']]) {
    for (let i = 0; i < 10; i++) { const a = i * .628 + t * .4; list.push(ball(x + Math.cos(a) * .8 + Math.sin(t * .5) * .6, .22 + Math.sin(t * 2 + i) * .03, z + Math.sin(a) * .8, .55, .4, .55, i % 2 ? '#ffffff' : c)); }
  }
  const dx = 37 + Math.sin(t * .4) * 2, dz = 20 + Math.cos(t * .4) * 1.5, y = .35 + Math.sin(t * 2.4) * .05;
  list.push(ball(dx, y, dz, .9, .6, 1.1, '#fde047'), ball(dx, y + .45, dz + .35, .55, .55, .55, '#fde047'), ball(dx, y + .42, dz + .68, .3, .14, .26, '#fb923c'), ball(dx - .14, y + .55, dz + .58, .09, .1, .06, '#111827'), ball(dx + .14, y + .55, dz + .58, .09, .1, .06, '#111827'));
  return list;
}

// lengan mengayuh dan cipratan saat berenang
export function swimBoxes(a, moving, time) {
  const t = time / 1000, s = Math.sin(a.r), c = Math.cos(a.r), list = [];
  const at = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0) => list.push([a.x + x * c + z * s, y, a.z - x * s + z * c, sx, sy, sz, rgb(hex), a.r, shape, glow]);
  for (const k of [-1, 1]) {
    const w = t * (moving ? 9 : 2.5) + (k > 0 ? Math.PI : 0);
    const y = .3 + Math.max(-.1, Math.sin(w)) * (moving ? .7 : .12), z = Math.cos(w) * (moving ? .7 : .2) + .1;
    at(k * .72, y, z, .24, .24, .34, '#fcd5b5'); at(k * .55, (y + .4) / 2, z * .5, .22, .22, .5, '#fcd5b5');
  }
  for (let i = 0; i < 12; i++) {
    const p = (t * (moving ? 1.4 : .6) + i / 12) % 1, r = .5 + p * 1.1;
    at(Math.cos(i * .524) * r, .15, Math.sin(i * .524) * r, .16 * (1 - p), .03, .16 * (1 - p), '#ffffff', BALL, .9);
  }
  if (moving) for (let i = 0; i < 10; i++) { const p = (t * 2.2 + i / 10) % 1; at(Math.sin(i * 2.4) * .6 * p, .2 + Math.sin(p * Math.PI) * .9, -.5 - p, .13, .18, .13, '#e0f2fe', BALL, .8); }
  return list;
}

// posisi meluncur (0..1) + cipratan besar di ujung
export function slidePos(age) {
  const k = Math.min(1, Math.max(0, age / (SLIDE.time - .6)));
  const [x, y, z] = curve(k * k * (2 - k));
  return { x, y, z, done: k >= 1 };
}
export function splash(age) {
  const p = (age - (SLIDE.time - .6)) / .6, [x, , z] = SLIDE.end, list = [];
  if (p < 0 || p > 1) return list;
  for (let i = 0; i < 22; i++) list.push(ball(x + Math.cos(i * .9) * p * (1 + (i % 3)), .2 + Math.sin(p * Math.PI) * (1 + (i % 4) * .6), z + Math.sin(i * .9) * p * (1 + (i % 3)), .25, .4, .25, '#e0f2fe', .9));
  return list;
}

export function bagBoxes(hitAt, time) {
  const [x, z] = BAG, age = (time - hitAt) / 1000;
  const swing = age < 2 ? Math.sin(age * 12) * Math.exp(-age * 2.4) * .9 : 0;
  const list = [tube(x - 1.1, 1.7, z, .2, 3.4, .2, '#475569'), tube(x + 1.1, 1.7, z, .2, 3.4, .2, '#475569'), box(x, 3.4, z, 2.5, .2, .25, '#475569')];
  for (let i = 0; i < 3; i++) list.push(tube(x, 2.95 - i * .22, z - swing * i * .12, .08, .22, .08, '#94a3b8'));
  list.push(tube(x, 1.5, z - swing, 1, 1.7, 1, '#dc2626'), ball(x, 2.33, z - swing, 1, .4, 1, '#b91c1c'), ball(x, .66, z - swing, 1, .4, 1, '#b91c1c'),
    tube(x, 1.6, z - swing, 1.04, .5, 1.04, '#ffffff'));
  if (age < .35) for (let i = 0; i < 9; i++) list.push(ball(x + Math.cos(i * .7) * age * 4, 1.6 + Math.sin(i * .7) * age * 4, z + .7, .22, .22, .22, '#fde047', 1));
  return list;
}

// Renang: badan tengkurap, tangan gaya bebas, kaki mengecipak. Diam = mengapung tegak.
export function swimmerBoxes(a, shirt, hair, boy, time) {
  const t = time / 1000, s = Math.sin(a.r), c = Math.cos(a.r), list = [], skin = '#fcd5b5';
  const put = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0) => list.push([a.x + x * c + z * s, y, a.z - x * s + z * c, sx, sy, sz, rgb(hex), a.r, shape, glow]);
  const head = (y, z) => {
    put(0, y, z, .7, .66, .68, skin);
    put(0, y + .17, z - .08, .76, .46, .74, hair);
    if (!boy) put(0, y + .02, z - .34, .66, .6, .36, hair);
    for (const k of [-.15, .15]) put(k, y + .02, z + .32, .1, .12, .08, '#1f1147');
  };
  const arm = (from, to) => { for (let i = 0; i <= 4; i++) { const k = i / 4; put(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k, i === 4 ? .26 : .22, .2, .26, skin); } };
  if (!a.moving) { // mengapung
    const bob = Math.sin(t * 2.6) * .07;
    head(.78 + bob, 0);
    put(0, .24 + bob, 0, .76, .5, .5, shirt, CUBE);
    for (const k of [-1, 1]) arm([k * .42, .34 + bob, 0], [k * (.95 + Math.sin(t * 3) * .12), .16, .35 + Math.cos(t * 3 + k) * .2]);
    for (let i = 0; i < 14; i++) { const p = (t * .5 + i / 14) % 1, r = .6 + p * .9; put(Math.cos(i * .449) * r, .15, Math.sin(i * .449) * r, .16 * (1 - p), .03, .16 * (1 - p), '#ffffff', BALL, .9); }
    return list;
  }
  const roll = Math.sin(t * 6);
  put(0, .2, .05, .7, .3, 1.05, shirt, CUBE);
  put(0, .2, -.6, .6, .28, .4, '#1d4ed8', CUBE);
  head(.34 + Math.abs(roll) * .05, .82);
  for (const k of [-1, 1]) {
    const w = t * 6 + (k > 0 ? Math.PI : 0);
    // setengah putaran di atas air (ayun ke depan), setengah di dalam (mengayuh ke belakang)
    const hand = [k * (.55 + Math.max(0, Math.sin(w)) * .2), .18 + Math.sin(w) * .72, .45 - Math.cos(w) * .85];
    arm([k * .42, .26, .42], hand);
    if (Math.sin(w) < .25 && Math.cos(w) < -.6) for (let i = 0; i < 5; i++) put(hand[0] + Math.sin(i * 2) * .22, .2 + (i % 3) * .16, hand[2] + Math.cos(i * 2) * .18, .13, .16, .13, '#e0f2fe', BALL, .9);
    const kick = Math.sin(t * 14 + (k > 0 ? Math.PI : 0));
    for (let i = 0; i < 3; i++) put(k * .2, .17 + kick * .08 * i, -.9 - i * .26, .22, .2, .32, skin);
    put(k * .2, .3 + Math.max(0, kick) * .4, -1.75, .2 * Math.max(0, kick), .26 * Math.max(0, kick), .2, '#e0f2fe', BALL, .9);
  }
  for (let i = 0; i < 8; i++) { const p = (t * 1.6 + i / 8) % 1; put((i % 2 ? 1 : -1) * (.3 + p * .9), .15, -.6 - p * 2.4, .3 * (1 - p), .03, .18, '#ffffff', BALL, .9); }
  return list;
}
