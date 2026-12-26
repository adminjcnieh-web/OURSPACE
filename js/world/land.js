// Pulau besar: pantai, hutan kemah, pasar malam (bianglala), padang bunga, dan hati tersembunyi.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';

export const EDGE = 32;
const SEA = { x: 0, z: 27.5, rx: 9, rz: 3.6 };
export const WHEEL = { x: 23, z: -3, y: 6, r: 5 };
export const RIDE_TIME = 24;
export const PLACES = {
  rumah: ['🏡 Rumah & kebun', 0, 2], pantai: ['🏖️ Pantai', 0, 20], hutan: ['🏕️ Hutan kemah', -18, 2],
  pasar: ['🎡 Pasar malam', 21, 2], bunga: ['🌸 Padang bunga', 0, -18],
  bintang: ['🌠 Bukit Bintang', -18, -17],
};

const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];
const tube = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, TUBE, glow);
const ball = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, BALL, glow);
const cone = (x, y, z, sx, sy, hex, glow = 0) => box(x, y, z, sx, sy, sx, hex, CONE, glow);

const seaDist = (x, z) => Math.hypot((x - SEA.x) / SEA.rx, (z - SEA.z) / SEA.rz);
export const nearSea = (x, z) => seaDist(x, z) < 1.4;
export const seaTarget = (x, z) => [x + (SEA.x - x) * .45, Math.max(SEA.z - 1.5, z + 2.2)];
export const blockedLand = (x, z) => seaDist(x, z) < 1 || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 1.6 || Math.hypot(x + 23, z - 1) < 1;

// ---------- benda diam (dibuat sekali saja) ----------
const still = [
  tube(0, .006, 23, 27, .01, 14, '#fde7b0'), // pasir
  tube(SEA.x, .03, SEA.z, SEA.rx * 2 + 1.2, .03, SEA.rz * 2 + 1, '#ffffff', .4),
  tube(SEA.x, .06, SEA.z, SEA.rx * 2, .05, SEA.rz * 2, '#22d3ee', .2),
  tube(-22, .012, 0, 18, .01, 20, '#2f9e5b'), // lantai hutan
  tube(23, .012, -1, 17, .01, 18, '#c4b5fd'), // lantai pasar malam
  tube(0, .012, -23, 20, .01, 13, '#86efac'),
];
for (let i = 0; i < 12; i++) { // jalan ke tiap tempat
  still.push(tube(Math.sin(i) * .3, .03, 9 + i * .95, 1.3, .03, 1.3, '#f3dcb0'));
  still.push(tube(-2.5 - i * 1.3, .034, 1 + Math.sin(i) * .3, 1.3, .03, 1.3, '#f3dcb0'));
  still.push(tube(2.5 + i * 1.35, .038, 1.6 + Math.sin(i) * .3, 1.3, .03, 1.3, '#f3dcb0'));
  still.push(tube(Math.sin(i) * .3, .042, -10.5 - i * .9, 1.3, .03, 1.3, '#f3dcb0'));
}
const pine = (x, z, s) => still.push(tube(x, .5 * s, z, .4 * s, s, .4 * s, '#78350f'),
  cone(x, 1.5 * s, z, 2.3 * s, 1.6 * s, '#166534'), cone(x, 2.4 * s, z, 1.8 * s, 1.5 * s, '#15803d'), cone(x, 3.2 * s, z, 1.2 * s, 1.3 * s, '#16a34a'));
[[-18, -8, 1.1], [-22, -9, 1.3], [-26, -6, 1], [-28, -1, 1.4], [-27, 5, 1.1], [-24, 9, 1.3], [-19, 10, 1], [-15, -10, .9], [-14, 9, 1], [-30, 3, .9], [-21, -13, 1], [-17, 14, 1.2], [-25, -12, 1.1], [-23, 14, .9]].forEach((p) => pine(...p));
for (let i = 0; i < 9; i++) { // jamur
  const x = -16 - ((i * 5) % 12), z = -6 + ((i * 7) % 14);
  still.push(tube(x, .18, z, .16, .36, .16, '#fef3c7'), cone(x, .46, z, .6, .3, '#ef4444'));
}
// tenda dan batang duduk
still.push(cone(-23, 1.2, 1, 3.2, 2.4, '#f97316'), box(-22, .5, 1, .5, 1, .9, '#431407'),
  tube(-19.6, .28, -2.4, 2.2, .5, .5, '#92400e'), tube(-19.6, .28, 2.4, 2.2, .5, .5, '#92400e'));
const palm = (x, z) => {
  for (let i = 0; i < 6; i++) still.push(tube(x + i * i * .03, .3 + i * .55, z, .42 - i * .03, .6, .42 - i * .03, '#a16207'));
  for (let i = 0; i < 6; i++) { const a = i * 1.047; still.push(ball(x + .9 + Math.cos(a) * 1.1, 3.4, z + Math.sin(a) * 1.1, 2.2, .24, .75, '#22c55e')); still[still.length - 1][7] = -a; }
  still.push(ball(x + .75, 3.2, z + .2, .4, .45, .4, '#78350f'), ball(x + 1.1, 3.2, z - .2, .4, .45, .4, '#78350f'));
};
[[-10, 20], [-7, 25.5], [10, 19], [8.5, 25.5], [-12, 24]].forEach((p) => palm(...p));
for (const [x, z, color] of [[-4.5, 20.5, '#f43f5e'], [4.5, 21, '#8b5cf6']]) { // payung & handuk
  still.push(tube(x, 1.1, z, .1, 2.2, .1, '#e5e7eb'), cone(x, 2.35, z, 3, .8, color), box(x + 1.2, .06, z + .4, .9, .05, 1.8, color), box(x + 1.2, .09, z - .2, .8, .05, .4, '#ffffff'));
}
for (let i = 0; i < 14; i++) still.push(ball(-11 + ((i * 7.7) % 22), .08, 18 + ((i * 3.3) % 5), .28, .14, .24, ['#fbcfe8', '#ffffff', '#fdba74'][i % 3]));
// stan jajanan dan lampion
for (const [x, z, color] of [[17, -7, '#f43f5e'], [15, 9, '#0ea5e9'], [27, 9, '#22c55e']]) {
  still.push(box(x, .55, z, 2.6, 1.1, 1.2, '#b45309'), box(x, 1.15, z, 2.8, .12, 1.4, '#fde68a'),
    tube(x - 1.25, 1.6, z, .12, 1.4, .12, '#ffffff'), tube(x + 1.25, 1.6, z, .12, 1.4, .12, '#ffffff'), cone(x, 2.75, z, 3.4, .9, color),
    ball(x - .6, 1.4, z, .4, .4, .4, '#f9a8d4'), ball(x, 1.4, z, .4, .4, .4, '#fde047'), ball(x + .6, 1.4, z, .4, .4, .4, '#a7f3d0'));
}
for (let i = 0; i < 12; i++) still.push(ball(16 + i * 1.05, 3.3 - Math.sin((i / 11) * Math.PI) * .5, -9, .42, .52, .42, ['#f43f5e', '#facc15', '#38bdf8'][i % 3], 1));
still.push(tube(15.6, 1.7, -9, .14, 3.4, .14, '#475569'), tube(28, 1.7, -9, .14, 3.4, .14, '#475569'));
for (const k of [-1, 1]) for (let i = 0; i <= 8; i++) still.push(box(WHEEL.x + k * 2.2 * (1 - i / 8), WHEEL.y * (i / 8), WHEEL.z - .7, .3, .9, .3, '#64748b'));
// sakura, bunga, dan gerbang hati
for (const [x, z] of [[-8, -20], [8, -21], [-5, -27], [6, -27], [-11, -25], [11, -16]]) {
  still.push(tube(x, .9, z, .45, 1.8, .45, '#8b5a2b'), ball(x, 2.5, z, 2.6, 2, 2.6, '#f9a8d4'), ball(x + .8, 3, z + .3, 1.6, 1.4, 1.6, '#f472b6'), ball(x - .7, 3.2, z - .2, 1.5, 1.3, 1.5, '#fbcfe8'));
}
for (let i = 0; i < 46; i++) {
  const x = -8.5 + ((i * 5.9) % 17), z = -28 + ((i * 3.7) % 11);
  still.push(ball(x, .3, z, .34, .24, .34, ['#f472b6', '#fde047', '#c4b5fd', '#ffffff', '#fb7185'][i % 5]), tube(x, .14, z, .07, .28, .07, '#15803d'));
}
for (let i = 0; i <= 16; i++) { // lengkung bunga
  const a = (i / 16) * Math.PI;
  still.push(ball(Math.cos(a) * 1.9, Math.sin(a) * 2.6 + .3, -19.5, .55, .55, .55, i % 2 ? '#f43f5e' : '#f9a8d4', .3));
}

// Bukit Bintang: tikar, teropong
export const HILL = [-18, -19];
still.push(tube(-18, .014, -19, 9, .01, 9, '#3f6212'), tube(-18, .03, -19, 6, .02, 6, '#4d7c0f'), box(-18, .07, -19, 3, .04, 2, '#7c3aed'), box(-18, .1, -19, 3, .04, .3, '#f9a8d4'),
  tube(-20.4, .7, -20, .14, 1.4, .14, '#475569'), box(-20.4, 1.55, -20, .35, .35, 1.4, '#e2e8f0'), ball(-20.4, 1.55, -20.75, .45, .45, .2, '#38bdf8', .5));
for (let i = 0; i < 8; i++) still.push(ball(-18 + Math.cos(i * .785) * 3.6, .25, -19 + Math.sin(i * .785) * 3.6, .3, .3, .3, '#fef08a', 1));
// ayunan di padang bunga
export const SWING = [5, -23];
for (const k of [-1.3, 1.3]) still.push(tube(5 + k, 1.6, -23, .2, 3.2, .2, '#92400e'));
still.push(box(5, 3.2, -23, 2.9, .2, .25, '#92400e'));
export const swingSeat = (z, y) => [box(5, y, z, 1.3, .12, .6, '#f472b6'), box(4.4, (y + 3.2) / 2, (z - 23) / 2, .06, 3.2 - y, .06, '#e5e7eb'), box(5.6, (y + 3.2) / 2, (z - 23) / 2, .06, 3.2 - y, .06, '#e5e7eb')];

// ---------- tidur ----------
export const BED = [-7.6, -6.6];
export function sleepBoxes(second, shirt, hair, hasBed, t) {
  const x = second ? -7.45 : -8.55, breathe = Math.sin(t / 700) * .03;
  return [
    box(x, .72, -8.05, .8, .2, .55, '#ffffff'),
    ball(x, 1.02, -7.95, .7, .62, .66, '#fcd5b5'), ball(x, 1.08, -8.14, .8, .62, .5, hair),
    box(x - .15, 1.28, -7.76, .14, .03, .03, '#1f1147'), box(x + .15, 1.28, -7.76, .14, .03, .03, '#1f1147'),
    box(x, .74 + breathe, -6.75, .98, .34, 1.9, shirt), box(x, .93 + breathe, -7.6, 1, .08, .26, '#ffffff'),
    ...(hasBed ? [] : [box(x, .2, -7, 1.15, .3, 3, '#c4b5fd')]),
  ];
}

export function landBoxes(time, night) {
  const t = time / 1000, list = still.slice();
  for (let i = 0; i < 4; i++) { // ombak
    const p = (t * .25 + i / 4) % 1;
    list.push(tube(SEA.x + Math.sin(i * 2.4) * 4, .1, SEA.z + 2 - p * 4.4, 3.5 * Math.sin(p * Math.PI), .02, .18, '#ffffff', .8));
  }
  for (let i = 0; i < 2; i++) { // kepiting jalan-jalan
    const x = -2 + i * 7 + Math.sin(t * .7 + i * 3) * 2, z = 22.6 - i;
    list.push(ball(x, .22, z, .55, .3, .4, '#ef4444'), ball(x - .36, .28, z + .12, .2, .2, .2, '#f87171'), ball(x + .36, .28, z + .12, .2, .2, .2, '#f87171'), ball(x - .1, .42, z + .1, .08, .1, .08, '#111827'), ball(x + .1, .42, z + .1, .08, .1, .08, '#111827'));
  }
  // api unggun
  list.push(tube(-19, .14, 0, 1.3, .2, 1.3, '#57534e'));
  for (let i = 0; i < 6; i++) { const p = (t * 1.3 + i / 6) % 1; list.push(cone(-19 + Math.sin(i * 2.4) * .25, .35 + p * 1.1, Math.cos(i * 2.4) * .25, .55 * (1 - p), .7 * (1 - p), i % 2 ? '#fb923c' : '#facc15', 1)); }
  // bianglala berputar
  const spin = t * .25;
  for (let i = 0; i < 24; i++) { const a = spin + i * .2618; list.push(ball(WHEEL.x + Math.cos(a) * WHEEL.r, WHEEL.y + Math.sin(a) * WHEEL.r, WHEEL.z - .4, .34, .34, .34, i % 2 ? '#f9a8d4' : '#fde68a', night ? 1 : .4)); }
  for (let i = 0; i < 6; i++) {
    const a = spin + i * 1.0472, x = WHEEL.x + Math.cos(a) * WHEEL.r, y = WHEEL.y + Math.sin(a) * WHEEL.r;
    for (let k = 1; k < 5; k++) list.push(ball(WHEEL.x + Math.cos(a) * WHEEL.r * k / 5, WHEEL.y + Math.sin(a) * WHEEL.r * k / 5, WHEEL.z - .5, .2, .2, .2, '#e2e8f0'));
    list.push(box(x, y - .55, WHEEL.z - .4, 1, .7, .9, ['#f43f5e', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#fb923c'][i]));
  }
  list.push(ball(WHEEL.x, WHEEL.y, WHEEL.z - .4, 1, 1, .5, '#ec4899', .4));
  return list;
}

// Posisi penumpang: mulai dari bawah, satu putaran penuh.
export function ridePos(age, second) {
  const a = -Math.PI / 2 + (age / RIDE_TIME) * Math.PI * 2;
  return { x: WHEEL.x + Math.cos(a) * WHEEL.r + (second ? .5 : -.5), y: WHEEL.y + Math.sin(a) * WHEEL.r - .8, z: WHEEL.z + .9 };
}
export const gondola = (p) => [box(p.x, p.y + .25, p.z, .9, .5, 1.1, '#ec4899'), box(p.x, p.y + 2.7, p.z, 1, .14, 1.2, '#f9a8d4')];

// ---------- 10 hati tersembunyi, pindah tempat tiap hari ----------
const SPOTS_HIDDEN = [[-28, 8], [-21, -4], [-16, 6], [-29, -5], [-22, 12], [-13, 22], [11, 22], [0, 22.5], [-7, 18.5], [13, 16], [27, -9], [28, 4], [19, -10], [21, 12], [14, -2], [0, -29], [-9, -18], [9, -24], [13, -13], [-13, -15], [-14, 15], [15, 9], [4, 15], [-5, 13]];
export function heartSpots(day) {
  let seed = [...day].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pool = SPOTS_HIDDEN.slice();
  return Array.from({ length: 10 }, () => { seed = (seed * 1103515245 + 12345) >>> 0; return pool.splice((seed >>> 16) % pool.length, 1)[0]; });
}
