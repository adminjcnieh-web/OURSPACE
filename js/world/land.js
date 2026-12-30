// Daratan luas: rumah di tengah, hutan di selatan yang turun ke pantai, kemah di barat,
// pasar malam di timur, padang bunga dan Bukit Bintang di utara.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';
import { SWING } from './fair.js';
import { inMountain, mountHeight, mountWalkable } from './mountain.js';
export { SWING };

export const WHEEL = { x: 48, z: -3, y: 6, r: 5 };
export const RIDE_TIME = 30;
export const PLACES = {
  rumah: ['🏡 Rumah & kebun', 0, 2], pantai: ['🏖️ Pantai', 0, 51], hutan: ['⛰️ Kaki gunung (jalur naik)', -57, 0, 1.57], puncak: ['🏕️ Kemah di puncak', -97, 4, .9], terjun: ['🌊 Air terjun & sungai', -81, 45, .55, .14],
  pasar: ['🎡 Pasar malam', 48, .5], bunga: ['🌸 Padang bunga', 0, -38], bintang: ['🌠 Bukit Bintang', -34, -32],
  balap: ['🚙 Gerbang balap (pantai)', 20, 50, Math.PI],
  air: ['🏊 Waterpark', 45, 15.5, 2.36], samsak: ['🥊 Samsak mantan', 6, 1],
  wahana: ['🎠 Wahana (komidi, cangkir, kora-kora)', 47, -17, 0], lapak: ['🐟 Lapak jual ikan', -14, 50.5, Math.PI], gazebo: ['⛲ Gazebo taman', -12, -42, 0],
};
// tinggi tanah: dataran di atas, tangga turun (z 38..47), lalu pantai
export const HILL = [-34, -36];
// Bukit Bintang: bukit bertingkat setinggi 3, puncaknya datar
export const heightAt = (x, z) => {
  if (z <= 47 && (x < -60 || inMountain(x, z))) return mountHeight(x, z);
  if (z > 38) return z >= 47 ? -4 : (-4 * (z - 38)) / 9;
  return Math.max(0, Math.min(3, (12 - Math.hypot(x - HILL[0], z - HILL[1])) / 2));
};
export const PIER = 9; // dermaga kayu di pantai (x), sampai z 70
const onPier = (x, z) => Math.abs(x - PIER) < 1.3 && z > 56;
export const clampLand = (x, z) => (x < -60 || (inMountain(x, z) && z <= 45) ? [Math.max(-146, x), Math.max(-55, Math.min(61, z))] : [Math.max(-60, Math.min(60, x)), Math.max(-55, Math.min(onPier(x, z) ? 69.5 : 62, z))]);
// tiang lampion di dermaga: sekarang benar2 solid (dulu bisa ditembus), lompat (spasi) buat lewatin
export const PIER_POSTS = [0, 1, 2, 3].flatMap((i) => [-1.55, 1.55].map((d) => [PIER + d, 60 + i * 3.3]));
export const nearPierPost = (x, z) => PIER_POSTS.some(([px, pz]) => Math.hypot(x - px, z - pz) < .65);
export const nearSea = (x, z) => x > -62 && z > 57.5;
export const seaTarget = (x, z) => [x, 64.5];
export const blockedLand = (x, z) => (x < -60 ? !mountWalkable(x, z) : (z > 61 && !onPier(x, z)) || (z > 37.6 && z < 47 && Math.abs(x) > 5.6)
  || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 1.6 || false);

const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];
const tube = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, TUBE, glow);
const ball = (x, y, z, sx, sy, sz, hex, glow = 0) => box(x, y, z, sx, sy, sz, hex, BALL, glow);
const cone = (x, y, z, sx, sy, hex, glow = 0) => box(x, y, z, sx, sy, sx, hex, CONE, glow);

// ---------- benda diam (dibuat sekali saja) ----------
const still = [
  box(0, -5.2, 0, 460, 1, 460, '#1e90c8'), // laut di sekeliling pulau
  box(8.5, -2.5, -13.5, 133, 5, 103, '#4ade80'), // dataran (z -65..38)
  box(-112, -2.53, -9, 108, 5, 112, '#4ade80'), // dataran barat di bawah gunung (z -65..47)
  box(8.5, -2.6, 38.05, 133, 4.8, .1, '#8b5a2b'),
  box(-40, -4.55, 50, 250, 1.1, 26, '#fde7b0'), // pasir (z 37..63)
  box(0, -4.55, 143, 420, 1.24, 160, '#22a7d8'), // laut sampai cakrawala
  box(-40, -3.9, 63, 250, .06, .8, '#ffffff', CUBE, .5),
];
for (let i = 0; i < 12; i++) { // tangga turun dengan pagar
  const z = 38 + i * .75 + .375, y = -(i + 1) / 3;
  still.push(box(0, (y - 4) / 2, z, 11.6, y + 4, .75, i % 2 ? '#e7c590' : '#d9b27a'));
  if (i % 2 === 0) for (const x of [-5.9, 5.9]) still.push(tube(x, y + .7, z, .18, 1.4, .18, '#92400e'), ball(x, y + 1.45, z, .3, .3, .3, '#fde68a', .9));
}
const patch = (x, z, sx, sz, hex, y = .012) => still.push(tube(x, y, z, sx, .01, sz, hex));
patch(-48, 0, 20, 22, '#2f9e5b'); patch(48, -1, 20, 20, '#c4b5fd'); patch(0, -44, 24, 16, '#86efac');
const path = (points, lift) => points.slice(1).forEach(([x2, z2], i) => {
  const [x1, z1] = points[i], n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.2);
  for (let k = 0; k <= n; k++) still.push(tube(x1 + ((x2 - x1) * k) / n + Math.sin(k) * .25, lift + (k % 2) * .004, z1 + ((z2 - z1) * k) / n, 1.5, .03, 1.5, '#f3dcb0'));
});
path([[0, 8], [-3, 18], [3, 28], [0, 37.5]], .03);
path([[-2.5, 1], [-14, 3], [-27, -2], [-40, 1]], .036);
path([[2.5, 1.5], [15, 3], [28, -2], [41, 2]], .042);
path([[14, 3], [20, 9], [25, 14]], .058);
path([[0, -10.5], [-2, -22], [2, -32], [0, -38]], .048);
path([[-2, -23], [-16, -27], [-26, -31], [-33, -34]], .054);
const pine = (x, z, s) => still.push(tube(x, .5 * s, z, .4 * s, s, .4 * s, '#78350f'),
  cone(x, 1.5 * s, z, 2.3 * s, 1.6 * s, '#166534'), cone(x, 2.4 * s, z, 1.8 * s, 1.5 * s, '#15803d'), cone(x, 3.2 * s, z, 1.2 * s, 1.3 * s, '#16a34a')) && still.slice(-4).forEach((b) => { b[10] = 1; });
const rand = (i) => { const n = Math.sin(i * 127.1) * 43758.5453; return n - Math.floor(n); };
// hutan lebat di jalan menuju pantai (dari rumah, pantainya tidak kelihatan)
for (let i = 0; i < 90; i++) {
  const side = i % 2 ? 1 : -1, z = 15 + rand(i) * 21.5, way = z < 18 ? -2 : z < 28 ? -3 + (z - 18) * .6 : 3 - (z - 28) * .31;
  pine(way + side * (3.2 + rand(i + 99) * 17), z, .9 + rand(i + 7) * .6);
}
// pepohonan pembatas di antara tempat-tempat
const clear = [[47, -30, 17], [0, 0, 17], [-48, 0, 12], [48, -1, 12], [0, -44, 13], [-34, -36, 13], [34, 23, 17], [27, 12, 6]];
for (let i = 0; i < 260; i++) {
  const x = -60 + rand(i + 300) * 120, z = -56 + rand(i + 900) * 91;
  const road = (Math.abs(z - 1) < 6 && Math.abs(x) < 46) || (Math.abs(x) < 6) || (z < -18 && z > -40 && x > -34 && x < 3);
  if (!road && Math.abs(z + 60) > 6.5 && !(x > -19 && x < 29 && z < -33) && !clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) pine(x, z, .8 + rand(i) * .7);
}
// jamur di kaki gunung
for (let i = 0; i < 9; i++) {
  const x = -42 - ((i * 5) % 12), z = 5 + (i % 4) * 2;
  still.push(tube(x, .18, z, .16, .36, .16, '#fef3c7'), cone(x, .46, z, .6, .3, '#ef4444'));
}
// pantai (semua di tinggi -4)
const low = still.length;
const palm = (x, z) => {
  const first = still.length;
  for (let i = 0; i < 6; i++) still.push(tube(x + i * i * .03, .3 + i * .55, z, .42 - i * .03, .6, .42 - i * .03, '#a16207'));
  for (let i = 0; i < 6; i++) { const a = i * 1.047; still.push(ball(x + .9 + Math.cos(a) * 1.1, 3.4, z + Math.sin(a) * 1.1, 2.2, .24, .75, '#22c55e')); still[still.length - 1][7] = -a; }
  still.push(ball(x + .75, 3.2, z + .2, .4, .45, .4, '#78350f'), ball(x + 1.1, 3.2, z - .2, .4, .45, .4, '#78350f'));
  for (const b of still.slice(first)) b[10] = 1;
};
[[-10, 49], [-16, 49], [11, 48], [15, 49.5], [-25, 50], [25, 52], [-34, 50], [34, 48]].forEach((p) => palm(...p));
for (const [x, z, color] of [[-4.5, 53, '#f43f5e'], [4.5, 54, '#8b5cf6']]) { // payung & handuk
  still.push(tube(x, 1.1, z, .1, 2.2, .1, '#e5e7eb'), cone(x, 2.35, z, 3, .8, color), box(x + 1.2, .06, z + .4, .9, .05, 1.8, color), box(x + 1.2, .09, z - .2, .8, .05, .4, '#ffffff'));
}
for (let i = 0; i < 30; i++) still.push(ball(-28 + rand(i + 5) * 56, .08, 48 + rand(i + 50) * 13, .28, .14, .24, ['#fbcfe8', '#ffffff', '#fdba74'][i % 3]));
for (let i = low; i < still.length; i++) still[i][1] -= 4;
let from = still.length;
// stan jajanan dan lampion
for (const [x, z, color] of [[17, -7, '#f43f5e'], [15, 9, '#0ea5e9'], [27, 9, '#22c55e']]) {
  still.push(box(x, .55, z, 2.6, 1.1, 1.2, '#b45309'), box(x, 1.15, z, 2.8, .12, 1.4, '#fde68a'),
    tube(x - 1.25, 1.6, z, .12, 1.4, .12, '#ffffff'), tube(x + 1.25, 1.6, z, .12, 1.4, .12, '#ffffff'), cone(x, 2.75, z, 3.4, .9, color),
    ball(x - .6, 1.4, z, .4, .4, .4, '#f9a8d4'), ball(x, 1.4, z, .4, .4, .4, '#fde047'), ball(x + .6, 1.4, z, .4, .4, .4, '#a7f3d0'));
}
for (let i = 0; i < 12; i++) still.push(ball(16 + i * 1.05, 3.3 - Math.sin((i / 11) * Math.PI) * .5, -9, .42, .52, .42, ['#f43f5e', '#facc15', '#38bdf8'][i % 3], 1));
for (const b of still.slice(-12)) b[10] = 1;
still.push(tube(15.6, 1.7, -9, .14, 3.4, .14, '#475569'), tube(28, 1.7, -9, .14, 3.4, .14, '#475569'));
for (const k of [-1, 1]) for (let i = 0; i <= 8; i++) still.push(box(WHEEL.x - 25 + k * 2.2 * (1 - i / 8), WHEEL.y * (i / 8), WHEEL.z - .7, .3, .9, .3, '#64748b'));
for (let i = from; i < still.length; i++) still[i][0] += 25;
from = still.length;
// sakura, bunga, dan gerbang hati
for (const [x, z] of [[-8, -20], [8, -21], [-5, -27], [6, -27], [-11, -25], [11, -16]]) {
  still.push(tube(x, .9, z, .45, 1.8, .45, '#8b5a2b'), ball(x, 2.5, z, 2.6, 2, 2.6, '#f9a8d4'), ball(x + .8, 3, z + .3, 1.6, 1.4, 1.6, '#f472b6'), ball(x - .7, 3.2, z - .2, 1.5, 1.3, 1.5, '#fbcfe8'));
  for (const b of still.slice(-4)) b[10] = 1;
}
for (let i = 0; i < 46; i++) {
  const x = -8.5 + ((i * 5.9) % 17), z = -28 + ((i * 3.7) % 11);
  still.push(ball(x, .3, z, .34, .24, .34, ['#f472b6', '#fde047', '#c4b5fd', '#ffffff', '#fb7185'][i % 5]), tube(x, .14, z, .07, .28, .07, '#15803d'));
}
for (let i = 0; i <= 16; i++) { // lengkung bunga
  const a = (i / 16) * Math.PI;
  still.push(ball(Math.cos(a) * 1.9, Math.sin(a) * 2.6 + .3, -19.5, .55, .55, .55, i % 2 ? '#f43f5e' : '#f9a8d4', .3));
}

for (let i = from; i < still.length; i++) still[i][2] -= 21; // padang bunga digeser ke utara

// Bukit Bintang
for (let i = 0; i < 6; i++) still.push(tube(HILL[0], .25 + i * .5, HILL[1], 23 - i * 2, .5, 23 - i * 2, i % 2 ? '#3f8f46' : '#4aa354'));
{
  const [hx, hz] = HILL, top = 3;
  still.push(tube(hx, top + .02, hz, 9, .03, 9, '#65a30d'));
  for (const k of [-.8, .8]) { // dua bantal duduk, jelas tempatnya
    still.push(tube(hx + k, top + .14, hz + .6, 1.3, .22, 1.3, k < 0 ? '#ec4899' : '#8b5cf6'), tube(hx + k, top + .27, hz + .6, .7, .08, .7, '#fde68a', .4));
  }
  still.push(box(hx, top + .09, hz - .7, 3.4, .06, 1, '#f9a8d4'));
  for (let i = 0; i < 12; i++) { // lingkaran lentera
    const a = (i / 12) * Math.PI * 2 + .26, x = hx + Math.cos(a) * 5.2, z = hz + Math.sin(a) * 5.2;
    still.push(tube(x, top + .4, z, .1, .8, .1, '#78350f'), ball(x, top + .95, z, .36, .42, .36, i % 2 ? '#fde68a' : '#f9a8d4', 1));
  }
  still.push(tube(hx + 3.2, top + .7, hz - 1.5, .14, 1.4, .14, '#475569'), box(hx + 3.2, top + 1.55, hz - 1.5, .35, .35, 1.4, '#e2e8f0'), ball(hx + 3.2, top + 1.55, hz - 2.25, .45, .45, .2, '#38bdf8', .5));
  for (let i = 0; i <= 14; i++) { // gerbang di kaki bukit, ujung jalan
    const a = (i / 14) * Math.PI;
    still.push(ball(hx + 8.6 + Math.cos(a) * 1.4, heightAt(hx + 8.6, hz + 2.4) + Math.sin(a) * 2.8, hz + 2.4 + Math.cos(a) * 1.4, .45, .45, .45, '#fde047', 1));
  }
}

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


// pohon di antara kamera dan pemain tidak digambar
export function blocksView(b, eye, focus) {
  if (!b[10]) return false;
  const dx = focus.x - eye[0], dz = focus.z - eye[2], len = dx * dx + dz * dz || 1;
  const k = Math.max(0, Math.min(.85, ((b[0] - eye[0]) * dx + (b[2] - eye[2]) * dz) / len));
  return Math.hypot(b[0] - eye[0] - dx * k, b[2] - eye[2] - dz * k) < 2;
}
// dermaga kayu dengan lampion
for (let i = 0; i < 17; i++) still.push(box(PIER, -3.9, 57.4 + i * .8, 3, .16, .72, i % 2 ? '#a16207' : '#b7791f'));
for (let i = 0; i < 4; i++) for (const d of [-1.55, 1.55]) {
  const z = 60 + i * 3.3;
  still.push(tube(PIER + d, -3.7, z, .2, 1.5, .2, '#78350f'), ball(PIER + d, -2.85, z, .3, .36, .3, i % 2 ? '#f9a8d4' : '#fde68a', 1));
}

// pegunungan jauh di utara, timur, dan barat (selatan laut)
export function farBoxes(focus, night) {
  const list = [];
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * .95 + (i / 25) * Math.PI * 1.1, d = 66 + (i % 3) * 7;
    const x = focus.x + Math.cos(a) * d, z = focus.z + Math.sin(a) * d, h = 11 + ((i * 7) % 11);
    list.push(cone(x, h / 2 - 1, z, 20 + (i % 4) * 3, h, night ? '#3b2f7a' : i % 2 ? '#6d8fd6' : '#7ba0e0', .55));
    if (i % 3 === 0) list.push(cone(x, h - 2.4, z, 5.6, 2.9, night ? '#a5b4fc' : '#ffffff', .6));
  }
  return list;
}

export function landBoxes(time, night) {
  const t = time / 1000, list = still.slice();
  for (let i = 0; i < 9; i++) { // ombak
    const p = (t * .18 + i / 9) % 1;
    list.push(tube(Math.sin(i * 2.4) * 22, -3.88, 76 - p * 13, 7 * Math.sin(p * Math.PI), .02, .3, '#ffffff', .8));
  }
  for (let i = 0; i < 2; i++) { // kepiting jalan-jalan
    const x = -2 + i * 7 + Math.sin(t * .7 + i * 3) * 2, z = 56 - i;
    list.push(ball(x, .22 - 4, z, .55, .3, .4, '#ef4444'), ball(x - .36, .28 - 4, z + .12, .2, .2, .2, '#f87171'), ball(x + .36, .28 - 4, z + .12, .2, .2, .2, '#f87171'), ball(x - .1, .42 - 4, z + .1, .08, .1, .08, '#111827'), ball(x + .1, .42 - 4, z + .1, .08, .1, .08, '#111827'));
  }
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
export const gondola = (p) => [box(p.x, p.y + .25, p.z, 1.2, .5, 1.2, '#ec4899'), box(p.x, p.y + 1, p.z - .62, 1.2, 1, .1, '#be185d'), box(p.x - .62, p.y + .75, p.z, .1, .5, 1.2, '#f472b6'), box(p.x + .62, p.y + .75, p.z, .1, .5, 1.2, '#f472b6'), box(p.x, p.y + 2.7, p.z, 1, .14, 1.2, '#f9a8d4')];

// ---------- 10 hati tersembunyi, pindah tempat tiap hari ----------
const SPOTS_HIDDEN = [[-52, 8], [-44, -6], [-40, 8], [-55, -5], [-47, 14], [-20, 50], [22, 55], [0, 59], [-9, 47], [18, 49], [52, -9], [54, 6], [43, -11], [47, 13], [38, -2], [0, -51], [-9, -40], [9, -46], [28, -20], [-22, -20], [-12, 24], [14, 30], [-37, -38], [30, 16]];
export function heartSpots(day) {
  let seed = [...day].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pool = SPOTS_HIDDEN.slice();
  return Array.from({ length: 10 }, () => { seed = (seed * 1103515245 + 12345) >>> 0; return pool.splice((seed >>> 16) % pool.length, 1)[0]; });
}
