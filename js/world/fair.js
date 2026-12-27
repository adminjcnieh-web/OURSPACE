// Wahana pasar malam, lapak ikan, meja jajan, taman bunga, dan ayunan.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';

const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];
const tube = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, TUBE, glow);
const ball = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, BALL, glow);
const cone = (x, y, z, sx, sy, hex, glow = 0) => box(x, y, z, sx, sy, sx, hex, CONE, glow);
const COLORS = ['#f43f5e', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#fb923c'];

export const RIDE_SECONDS = 30;
export const RIDES = {
  komidi: { name: 'Komidi putar', icon: '🎠', x: 40, z: -23, door: [40, -17.4] },
  cangkir: { name: 'Cangkir putar', icon: '☕', x: 54, z: -25, door: [54, -19.4] },
  kora: { name: 'Kora-kora', icon: '🏴‍☠️', x: 47, z: -40, door: [47, -35] },
};
export const STALL = [-14, 54]; // lapak ikan di pantai
export const TABLES = [[43.5, 4], [53.5, 3]];
export const GAZEBO = [-12, -47];
export const SWING = [5, -44];
export const inGarden = (x, z) => x > -18 && x < 27 && z < -35 && z > -55;
export const fairBlocked = (x, z) => ['komidi', 'cangkir'].some((id) => Math.hypot(x - RIDES[id].x, z - RIDES[id].z) < 4.4)
  || (Math.abs(x - RIDES.kora.x) < 5 && Math.abs(z - RIDES.kora.z) < 2.2)
  || TABLES.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < .7) || (Math.abs(x - STALL[0]) < 1.9 && Math.abs(z - STALL[1]) < .9);

const boat = (t) => Math.sin(t * 1.5) * .75;
// posisi penumpang tiap wahana (seat = tinggi duduk)
export function funPos(id, time, second) {
  const t = time / 1000, ride = RIDES[id], k = second ? 1 : 0;
  if (id === 'komidi') { const a = t * .8 + k * .5; return { x: ride.x + Math.cos(a) * 3, z: ride.z + Math.sin(a) * 3, r: -a, seat: 1.25 + Math.sin(t * 3 + k * 2) * .3 }; }
  if (id === 'cangkir') { const a = t * .6, spin = t * 2.2 + k * Math.PI; return { x: ride.x + Math.cos(a) * 2.4 + Math.cos(spin) * .5, z: ride.z + Math.sin(a) * 2.4 + Math.sin(spin) * .5, r: -spin - Math.PI / 2, seat: .85 }; }
  const a = boat(t), along = k ? .8 : -.8;
  return { x: ride.x + Math.sin(a) * 4.6 + Math.cos(a) * along, z: ride.z + .5, r: 0, seat: 6.4 - Math.cos(a) * 4.6 + Math.sin(a) * along };
}
export function swingPos(time, second, moving) {
  const a = moving ? Math.sin(time / 560) * .55 : 0;
  return { x: SWING[0] + (second ? .55 : -.55), z: SWING[1] + Math.sin(a) * 3.8, y: 5 - Math.cos(a) * 3.8, a };
}

// ---------- benda diam ----------
const still = [];
const flat = (x, z, sx, sz, hex, y) => still.push(tube(x, y, z, sx, .01, sz, hex));
flat(47, -30, 28, 30, '#c4b5fd', .02);
// taman bunga luas: barisan warna, hamparan berbentuk hati, pergola, dan gazebo
flat(3, -45, 48, 22, '#86efac', .022);
const bloom = (x, z, hex, tall = .3) => still.push(tube(x, tall / 2, z, .07, tall, .07, '#15803d'), ball(x, tall + .1, z, .42, .28, .42, hex), ball(x, tall + .22, z, .15, .12, .15, '#fde047'));
for (let row = 0; row < 3; row++) for (let i = 0; i < 17; i++) {
  bloom(10 + i, -38 - row * 1.3, ['#f43f5e', '#fde047', '#c4b5fd'][row], .3);
  if (i % 2 === 0) bloom(10 + i, -50 - row * 1.4, ['#fb923c', '#f9a8d4', '#ffffff'][row], .4 + row * .2);
}
for (let i = 0; i < 34; i++) { // hati dari bunga
  const a = (i / 34) * Math.PI * 2;
  bloom(18 + .27 * 16 * Math.sin(a) ** 3, -45.5 - .24 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), i % 2 ? '#f43f5e' : '#ec4899');
}
for (let n = 0; n < 6; n++) { // lorong lengkung bunga
  const x = -6 + n * .02, z = -37 - n * 1.6;
  if (n < 3) for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; still.push(ball(x + Math.cos(a) * 1.7, Math.sin(a) * 2.8 + .2, z - n * .8, .45, .45, .45, i % 2 ? '#f9a8d4' : '#f472b6', .3)); }
}
{
  const [x, z] = GAZEBO;
  still.push(tube(x, .08, z, 5.4, .16, 5.4, '#e7c590'), cone(x, 4.2, z, 6.4, 1.8, '#f472b6'), ball(x, 5.2, z, .4, .4, .4, '#fde047', 1));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + .52; still.push(tube(x + Math.cos(a) * 2.5, 1.7, z + Math.sin(a) * 2.5, .18, 3.3, .18, '#ffffff')); still[still.length - 1][10] = 1; }
  still.push(box(x, .5, z - .9, 2.4, .2, .8, '#b45309'), box(x, 1, z - 1.3, 2.4, .7, .15, '#92400e'));
}
// meja jajan di pasar malam
for (const [x, z] of TABLES) {
  still.push(tube(x, .5, z, .18, 1, .18, '#92400e'), tube(x, 1.02, z, 1.7, .1, 1.7, '#fde68a'), tube(x, 2, z, .08, 2, .08, '#e5e7eb'), cone(x, 3.2, z, 2.8, .7, '#38bdf8'));
  still[still.length - 1][10] = 1;
  for (const d of [-1.1, 1.1]) still.push(tube(x, .25, z + d, .3, .5, .3, '#92400e'), tube(x, .54, z + d, .8, .1, .8, '#f472b6'));
  still.push(ball(x - .35, 1.18, z, .34, .22, .34, '#fb923c'), tube(x + .35, 1.22, z, .2, .32, .2, '#f43f5e'));
}
// lapak ikan
{
  const [x, z] = STALL, y = -4;
  still.push(box(x, y + .55, z, 3.4, 1.1, 1.1, '#0e7490'), box(x, y + 1.16, z, 3.6, .12, 1.3, '#e0f2fe'),
    box(x, y + 3.1, z, 4, .25, 2, '#f59e0b'), box(x, y + 3.5, z, 2.4, .55, .15, '#1f2937'));
  for (const d of [-1.7, 1.7]) still.push(tube(x + d, y + 2, z, .14, 2.1, .14, '#ffffff'));
  ['#93c5fd', '#fb923c', '#a855f7', '#22c55e'].forEach((c, i) => still.push(ball(x - 1.2 + i * .8, y + 1.34, z, .6, .24, .32, c), box(x - 1.55 + i * .8, y + 1.34, z, .14, .24, .06, c)));
  still.push(ball(x, y + 3.52, z - .12, 1, .34, .1, '#38bdf8', .7), box(x + .65, y + 3.52, z - .12, .3, .34, .08, '#38bdf8', CUBE, .7));
}
// pergola ayunan penuh bunga
{
  const [x, z] = SWING;
  for (const k of [-1.9, 1.9]) for (const d of [-1.2, 1.2]) still.push(box(x + k, 2.6, z + d * (1 - .5), .2, 5.3, .2, '#ffffff'));
  still.push(box(x, 5.25, z, 4.4, .25, 1.6, '#ffffff'));
  for (let i = 0; i < 22; i++) still.push(ball(x - 2.1 + i * .2, 5.4 + (i % 2) * .12, z + (i % 3 - 1) * .55, .42, .36, .42, ['#f9a8d4', '#f472b6', '#86efac'][i % 3], .25));
  for (const k of [-1.9, 1.9]) for (let i = 0; i < 6; i++) still.push(ball(x + k, .6 + i * .75, z + (i % 2 ? .62 : -.62), .3, .3, .3, i % 2 ? '#f472b6' : '#fde047', .2));
}

export function fairBoxes(time, night, swinging) {
  const t = time / 1000, list = still.slice(), lamp = night ? 1 : .45;
  // ayunan
  const sw = swingPos(time, false, swinging), seatY = sw.y - .18;
  list.push(box(SWING[0], seatY, sw.z, 2.3, .14, .75, '#ec4899'), box(SWING[0], seatY + .55, sw.z - .42, 2.3, .6, .1, '#f9a8d4'));
  for (const k of [-1.2, 1.2]) for (let i = 0; i <= 14; i++) { const p = i / 14; list.push(box(SWING[0] + k, 5.1 + (seatY - 5.1) * p, SWING[1] + (sw.z - SWING[1]) * p, .07, .3, .07, '#fde68a', CUBE, .4)); }
  // kupu-kupu
  for (let i = 0; i < 8; i++) {
    const x = -8 + i * 4.3 + Math.sin(t * .8 + i) * 2, z = -45 + Math.cos(t * .6 + i * 2) * 6, y = 1.2 + Math.sin(t * 2 + i) * .5, flap = .12 + Math.abs(Math.sin(t * 12 + i)) * .2;
    for (const d of [-1, 1]) list.push(ball(x + d * flap, y, z, flap * 1.6, .06, .32, COLORS[i % 6], .6));
  }
  // komidi putar
  {
    const { x, z } = RIDES.komidi;
    list.push(tube(x, .15, z, 8.6, .3, 8.6, '#fbcfe8'), tube(x, 2.2, z, .9, 4.1, .9, '#fde68a'), cone(x, 5.2, z, 9.2, 2, '#f43f5e'), ball(x, 6.4, z, .6, .6, .6, '#fde047', 1));
    for (let i = 0; i < 16; i++) { const a = t * .8 + i * .3927; list.push(ball(x + Math.cos(a) * 4.3, 4.2, z + Math.sin(a) * 4.3, .4, .4, .4, COLORS[i % 6], lamp)); }
    for (let i = 0; i < 6; i++) { // kuda
      const a = t * .8 + i * 1.0472 + .5, hx = x + Math.cos(a) * 3, hz = z + Math.sin(a) * 3, y = 1 + Math.sin(t * 3 + i * 2) * .3, c = i % 2 ? '#ffffff' : '#fcd34d';
      const fx = -Math.sin(a), fz = Math.cos(a), r = Math.atan2(fx, fz);
      list.push(tube(hx, 2.3, hz, .1, 3.8, .1, '#e2e8f0'), box(hx, y, hz, .45, .45, 1.2, c, BALL, 0, r), box(hx + fx * .65, y + .42, hz + fz * .65, .3, .6, .3, c, CUBE, 0, r),
        box(hx + fx * .85, y + .72, hz + fz * .85, .3, .3, .55, c, BALL, 0, r), box(hx - fx * .65, y + .1, hz - fz * .65, .16, .5, .16, COLORS[i], CONE, 0, r));
    }
  }
  // cangkir putar
  {
    const { x, z } = RIDES.cangkir;
    list.push(tube(x, .15, z, 8.6, .3, 8.6, '#bae6fd'), tube(x, 1.1, z, 1.2, 1.6, 1.2, '#f9a8d4'), ball(x, 2.3, z, 1.7, 1.3, 1.7, '#ec4899', .2), cone(x + 1, 2.4, z, .5, 1, '#ec4899'));
    for (let i = 0; i < 4; i++) {
      const a = t * .6 + i * Math.PI / 2, cx = x + Math.cos(a) * 2.4, cz = z + Math.sin(a) * 2.4, spin = t * 2.2 + i, c = COLORS[i + 1];
      list.push(tube(cx, .4, cz, 1.9, .12, 1.9, '#ffffff'), tube(cx, .8, cz, 1.6, .7, 1.6, c), tube(cx, 1.17, cz, 1.3, .06, 1.3, '#78350f'));
      list.push(ball(cx + Math.cos(spin) * .95, .85, cz + Math.sin(spin) * .95, .4, .55, .4, c));
    }
  }
  // kora-kora
  {
    const { x, z } = RIDES.kora, a = boat(t), c = Math.cos(a), s = Math.sin(a);
    const on = (dx, dy, sx, sy, sz, hex, dz = 0, shape = CUBE, glow = 0) => { // titik pada perahu yang berayun
      list.push(box(x + s * 4.6 + c * dx - s * dy, 6.4 - c * 4.6 + s * dx + c * dy, z + dz, sx, sy, sz, hex, shape, glow));
    };
    for (let i = -4; i <= 4; i++) { const d = i * .62, up = (i * i) * .085; on(d, up - .35, .7, .5, 1.9, i % 2 ? '#92400e' : '#b45309'); on(d, up + .05, .66, .3, .15, '#facc15', 1); }
    for (const k of [-3, 3]) { on(k, 1.3, .5, 1, .5, '#7c2d12'); on(k, 2, .6, .6, .6, '#facc15', 0, BALL, .4); }
    for (const d of [-1.5, 1.5]) {
      for (let i = 0; i <= 10; i++) { const p = i / 10; list.push(ball(x + s * 4.2 * p, 6.4 - c * 4.2 * p, z + d * .8, .22, .22, .22, '#e2e8f0')); }
      for (let i = 0; i <= 9; i++) for (const k of [-1, 1]) list.push(box(x + k * 4 * (1 - i / 9), 6.4 * (i / 9), z + d, .28, .85, .28, '#64748b'));
    }
    list.push(box(x, 6.45, z, .4, .4, 3.4, '#475569'));
  }
  return list;
}

// ---------- jajanan ----------
export const FOODS = { sate: ['🍢', 'Sate', 8], eskrim: ['🍦', 'Es krim', 5], gulali: ['🍭', 'Gulali', 6], jagung: ['🌽', 'Jagung bakar', 7], bakso: ['🍜', 'Bakso', 10] };
export function foodBoxes(a, id, time, drop = 0) {
  const s = Math.sin(a.r), c = Math.cos(a.r), bite = Math.max(0, Math.sin(time / 260));
  const hand = .35 - bite * .28, y = 1.25 + bite * .6 - drop, f = .55 - bite * .1;
  const p = (dx, dy, dz, sx, sy, sz, hex, shape = BALL) => box(a.x + (hand + dx) * c + (f + dz) * s, y + dy, a.z - (hand + dx) * s + (f + dz) * c, sx, sy, sz, hex, shape, .2, a.r);
  if (id === 'marshmallow') return [p(0, -.1, .1, .05, .75, .05, '#78350f', CUBE), p(0, .34, .1, .2, .22, .2, '#fff7ed'), p(0, .5, .1, .16, .12, .16, '#d97706')];
  if (id === 'sate') return [p(0, 0, 0, .04, .7, .04, '#fde68a', CUBE), ...[0, .15, .3].map((k) => p(0, k, 0, .17, .14, .17, '#9a3412'))];
  if (id === 'eskrim') return [box(p(0, 0, 0, 1, 1, 1, '#000000')[0], y, p(0, 0, 0, 1, 1, 1, '#000000')[2], .22, -.38, .22, '#d97706', CONE), p(0, .26, 0, .3, .28, .3, '#f9a8d4'), p(0, .48, 0, .22, .22, .22, '#fef3c7')];
  if (id === 'gulali') return [p(0, 0, 0, .05, .5, .05, '#ffffff', CUBE), p(0, .45, 0, .55, .5, .55, '#f9a8d4'), p(.14, .58, 0, .32, .3, .32, '#fbcfe8')];
  if (id === 'jagung') return [p(0, .1, 0, .2, .55, .2, '#facc15'), p(0, -.2, 0, .12, .2, .12, '#65a30d', CUBE)];
  return [p(0, 0, 0, .42, .2, .42, '#f8fafc', TUBE), p(-.08, .14, 0, .15, .15, .15, '#a8a29e'), p(.09, .14, .04, .15, .15, .15, '#a8a29e'), p(0, .12, 0, .34, .06, .34, '#fbbf24', TUBE)];
}
