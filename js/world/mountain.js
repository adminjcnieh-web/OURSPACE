// Gunung di barat pulau (menyatu, tanpa pindah tempat): permukaan mulus, jalur memutar ~30 detik,
// air terjun dan sungai sampai laut, dua jembatan, dan kemah di puncak.
import { rgb, bake, CUBE, BALL, TUBE, CONE } from './engine.js';

export const PEAK = [-104, 0];
export const TOP = 24;
const [CX, CZ] = PEAK;
const R0 = 40, R1 = 13, TURN = 7, K = (R0 - R1) / TURN, FLAT = 3.3 / (2 * Math.PI * K), TAU = Math.PI * 2;
const FALL = 1.25; // arah air terjun (radian): menghadap pulau
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const polar = (x, z) => { const r = Math.hypot(x - CX, z - CZ), a = Math.atan2(z - CZ, x - CX); return [r, a < 0 ? a + TAU : a]; };
export const around = (r, a) => [CX + Math.cos(a) * r, CZ + Math.sin(a) * r];

// tinggi tanah: di jalur rata melintang, di antaranya lereng halus
function baseHeight(x, z) {
  const [r, th] = polar(x, z);
  if (r >= 44) return 0;
  if (r <= R1) return TOP;
  const u = (R0 - r) / K, a = th + TAU * Math.floor((u - th) / TAU);
  const f = clamp(((u - a) / TAU - FLAT) / (1 - 2 * FLAT), 0, 1), g = f * f * (3 - 2 * f);
  const pa = clamp(a, 0, TURN), pb = clamp(a + TAU, 0, TURN);
  return (TOP * (pa + (pb - pa) * g)) / TURN * clamp((44 - r) / 4, 0, 1);
}
// jembatan melengkung tinggi di atas sungai (satu, di tempat jalur memotong air)
const BP = FALL, BR = R0 - K * BP, SPAN = 6.5, RISE = 2.1;
function bridgeLift(x, z) {
  const [r, th] = polar(x, z), s = (th - BP) * BR;
  return Math.abs(s) < SPAN && Math.abs(r - (R0 - K * th)) < 3.6 ? RISE * .5 * (1 + Math.cos((Math.PI * s) / SPAN)) : 0;
}
export const mountHeight = (x, z) => baseHeight(x, z) + bridgeLift(x, z);
// jarak dari tengah jalur (999 = jauh dari jalur)
function offPath(r, th) {
  let best = 999;
  for (let p = th; p <= TURN + .05; p += TAU) best = Math.min(best, Math.abs(r - (R0 - K * p)));
  return best;
}
const TENTS = [[CX - 6.5, CZ - 3.5], [CX - 5.5, CZ + 6]];
const trunks = [];
export function mountWalkable(x, z) {
  const [r, th] = polar(x, z);
  if (z > 61) return false;
  if (TENTS.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.9) || r < 1) return false;
  if (r >= 43 || r <= R1 + .2 || offPath(r, th) < 3.3) return true; // tanah datar, puncak, jalur
  // selain itu bebas jalan asal tidak terlalu terjal
  const dx = baseHeight(x + .5, z) - baseHeight(x - .5, z), dz = baseHeight(x, z + .5) - baseHeight(x, z - .5);
  return Math.hypot(dx, dz) < .75 && !trunks.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < .5);
}
export const inMountain = (x, z) => Math.hypot(x - CX, z - CZ) < 44;

// ---------- pembuat jaring ----------
const hash = (i) => { const n = Math.sin(i * 57.31) * 43758.5453; return n - Math.floor(n); };
const tri = (out, a, b, c, color) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1);
  n = n.map((x) => x / l);
  for (const p of [a, b, c]) out.push(...p, ...n, ...color);
};
const quad = (out, a, b, c, d, color) => { tri(out, a, b, c, color); tri(out, a, c, d, color); };

// sungai: dari mata air di puncak, turun jadi air terjun, lalu ke laut
const sand = (z) => (z <= 47 ? 0 : -4);
export const RIVER = [];
for (let r = 9; r <= 44; r += 1) { const [x, z] = around(r, FALL + Math.sin(r * .35) * .035); RIVER.push([x, baseHeight(x, z) - .12, z, 2.6 + r * .05]); }
{
  const end = RIVER.at(-1);
  for (let i = 1; i <= 8; i++) { const z = end[2] + (47 - end[2]) * (i / 8); RIVER.push([end[0] + Math.sin(i) * .7, 0, z, 5]); }
  RIVER.push([end[0], -4, 47.6, 5.6]);
  for (let i = 1; i <= 9; i++) RIVER.push([end[0] + Math.sin(i * .8) * 1.5, -4, 47.6 + i * 1.9, 5.6 + i * .4]);
}
const nearRiver = (x, z, pad = 0) => RIVER.some(([rx, , rz, w]) => Math.hypot(x - rx, z - rz) < w / 2 + pad);
function ribbon(out, extra, lift, color) {
  const edge = (i) => {
    const [x, y, z, w] = RIVER[i], [ax, , az] = RIVER[Math.max(0, i - 1)], [bx, , bz] = RIVER[Math.min(RIVER.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, h = (w + extra) / 2;
    return [[x + nx * h, y + lift, z + nz * h], [x, y + lift + .06, z], [x - nx * h, y + lift, z - nz * h]];
  };
  for (let i = 0; i + 1 < RIVER.length; i++) {
    const a = edge(i), b = edge(i + 1);
    quad(out, a[0], b[0], b[1], a[1], color(i)); quad(out, a[1], b[1], b[2], a[2], color(i + 1));
  }
}

// ---------- benda dekorasi ----------
const items = [];
const add = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => items.push([x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow]);
const pine = (x, y, z, s) => {
  add(x, y + .5 * s, z, .4 * s, s, .4 * s, '#78350f', TUBE);
  add(x, y + 1.5 * s, z, 2.2 * s, 1.6 * s, 2.2 * s, '#14633a', CONE);
  add(x, y + 2.35 * s, z, 1.75 * s, 1.5 * s, 1.75 * s, '#178048', CONE);
  add(x, y + 3.2 * s, z, 1.15 * s, 1.35 * s, 1.15 * s, '#1fa35a', CONE);
};
const bush = (x, y, z, s, hex) => { add(x, y + .25 * s, z, s, .65 * s, s, '#2f9e44', BALL); for (let i = 0; i < 4; i++) add(x + Math.cos(i * 1.7) * s * .35, y + .55 * s, z + Math.sin(i * 1.7) * s * .35, .2 * s, .2 * s, .2 * s, hex, BALL, .4); };
const BLOOM = ['#f472b6', '#fde047', '#ffffff', '#c4b5fd', '#fb7185'];
const sakura = (x, y, z, s) => {
  add(x, y + .9 * s, z, .42 * s, 1.8 * s, .42 * s, '#6b3f2a', TUBE);
  [[0, 2.9, 0, 2.4], [-1, 2.3, .3, 1.6], [1, 2.4, -.3, 1.7]].forEach(([dx, dy, dz, w], i) => add(x + dx * s, y + dy * s, z + dz * s, w * s, w * .8 * s, w * s, i % 2 ? '#f9a8d4' : '#fbcfe8', BALL, .15));
};

// pohon dan semak di lereng (tidak menutup jalur)
for (let i = 0, gx = -46; gx <= 46; gx += 3.4) for (let gz = -44; gz <= 44; gz += 3.4, i++) {
  const x = CX + gx + (hash(i) - .5) * 2.4, z = CZ + gz + (hash(i + 500) - .5) * 2.4, [r, th] = polar(x, z);
  if (r > 45 || r < R1 + 2 || offPath(r, th) < 4 || nearRiver(x, z, 1.6) || (x > -68 && Math.abs(z) < 7)) continue;
  const y = mountHeight(x, z) - .25;
  if (hash(i + 9) < .2) bush(x, y + .1, z, 1.2 + hash(i) * .8, BLOOM[i % 5]);
  else {
    trunks.push([x, z]);
    if (hash(i + 31) < .16) sakura(x, y, z, .8 + hash(i + 77) * .4);
    else pine(x, y, z, .6 + hash(i + 77) * .55);
  }
}
// batu di tepi air (jalur dan jembatan dibiarkan bersih)
RIVER.forEach(([x, , z, w], i) => {
  if (i % 2) return;
  for (const side of [-1, 1]) {
    const rx = x + side * (w / 2 + .5) * .95, rz = z - side * (w / 2 + .5) * .32, [r, th] = polar(rx, rz);
    if (offPath(r, th) < 4.8 || r < R1 + 1.5) continue;
    add(rx, baseHeight(rx, rz) + .05, rz, 1 + hash(i + side) * .8, .6 + hash(i) * .45, 1.1, hash(i + side * 3) > .5 ? '#9aa0aa' : '#bdb6ae', BALL);
  }
});
// kolam mata air
{ const [x, y, z] = RIVER[0]; add(x, y + .05, z, 4.4, .06, 4.4, '#38bdf8', TUBE, .4); for (let i = 0; i < 11; i++) { const a = i * .57; if (Math.abs(a - FALL) > .5) add(x + Math.cos(a) * 2.3, y + .2, z + Math.sin(a) * 2.3, .8, .55, .8, '#9ca3af', BALL); } }
// bunga dan lentera sepanjang jalur
for (let i = 0, p = .25; p < TURN - .2; p += .09, i++) {
  const r = R0 - K * p;
  for (const side of [-2.95, 2.95]) {
    const [x, z] = around(r + side, p);
    if (nearRiver(x, z, .6) || r + side < R1 + .5) continue;
    const y = mountHeight(x, z);
    if (i % 5 === 0 && side > 0) { add(x, y + .65, z, .14, 1.3, .14, '#78350f', TUBE); add(x, y + 1.45, z, .38, .46, .38, '#fde68a', BALL, 1); }
    else if (hash(i * 3 + side) > .45) { add(x, y + .2, z, .08, .4, .08, '#166534', TUBE); add(x, y + .46, z, .34, .2, .34, BLOOM[(i + (side > 0)) % 5], BALL, .35); }
  }
}
// jembatan kayu melengkung, tinggi di atas air
{
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const a = BP - SPAN / BR + (i / n) * (2 * SPAN / BR), rr = R0 - K * a, [x, z] = around(rr, a), y = mountHeight(x, z) + .08;
    add(x, y, z, 5.6, .18, (2 * SPAN) / n + .12, i % 2 ? '#a16207' : '#c2842a', CUBE, 0, -a);
    for (const side of [-2.75, 2.75]) {
      const [px, pz] = around(rr + side, a);
      add(px, y + 1.05, pz, .16, .14, (2 * SPAN) / n + .15, '#92400e', CUBE, 0, -a);
      if (i % 3 === 0) add(px, y + .52, pz, .18, 1.1, .18, '#7c2d12', TUBE);
      if (i === 0 || i === n || i === n / 2) add(px, y + 1.35, pz, .36, .42, .36, '#fde68a', BALL, 1);
    }
  }
}
// tepi jalur berbatu, pagar di sisi luar
for (let p = .12, i = 0; p < TURN - .05; i++) {
  const r = R0 - K * p;
  for (const side of [-2.45, 2.45]) {
    const [x, z] = around(r + side, p);
    if (r + side < R1 + .6 || nearRiver(x, z, .5)) continue;
    add(x, baseHeight(x, z) + .08, z, .42, .2, .5, i % 2 ? '#e7e5e4' : '#c7c2bd', CUBE, .1, -p);
  }
  const [fx, fz] = around(r + 3.45, p);
  if (Math.abs(p - BP) * r > SPAN && p > .3 && r + 3.45 > R1 + 1.5) {
    const y = baseHeight(...around(r + 2.7, p));
    if (i % 4 === 0) add(fx, y + .45, fz, .2, 1.1, .2, '#8b5a2b', TUBE);
    add(fx, y + .8, fz, .1, .12, .9, '#a9713c', CUBE, 0, -p);
  }
  p += 1.1 / r;
}
// dek kayu dengan bangku untuk menikmati air terjun
export const DECK = [-83, 41];
{
  const [x, z] = DECK;
  for (let i = -4; i <= 4; i++) add(x + i * .72, .08, z, .66, .14, 4.6, i % 2 ? '#a16207' : '#b7791f');
  add(x, .5, z + .9, 3.2, .18, .8, '#92400e'); add(x, .95, z + 1.3, 3.2, .7, .14, '#b45309');
  for (const d of [-3.2, 3.2]) { add(x + d, .9, z + 2, .18, 1.8, .18, '#7c2d12', TUBE); add(x + d, 1.95, z + 2, .42, .5, .42, '#fde68a', BALL, 1); add(x + d * .8, .45, z - 1.8, .8, .8, .8, '#2f9e44', BALL); add(x + d * .8, .95, z - 1.8, .3, .3, .3, '#f472b6', BALL, .4); }
}
// daun teratai di muara
RIVER.slice(-9).forEach(([x, y, z, w], i) => { const d = (i % 2 ? 1 : -1) * w * .28; add(x + d, y + .22, z, 1, .05, 1, '#16a34a', TUBE, .2); if (i % 3 === 0) add(x + d, y + .34, z, .36, .24, .36, '#f9a8d4', BALL, .5); });

// gerbang di kaki gunung
{
  const x = -63, y = 0;
  for (const d of [-3, 3]) { add(x, y + 1.8, CZ + d, .34, 3.6, .34, '#7c2d12', TUBE); add(x, y + 3.85, CZ + d, .55, .6, .55, '#fde68a', BALL, 1); }
  add(x, y + 3.4, CZ, .4, .6, 6.6, '#b45309'); add(x + .24, y + 3.4, CZ, .06, .32, 3.4, '#fef3c7', CUBE, .6);
  for (let i = 0; i < 14; i++) add(x, y + 3.85 + (i % 2) * .12, CZ - 3 + i * .46, .4, .34, .4, BLOOM[i % 5], BALL, .3);
}

// ---------- kemah di puncak ----------
const tent = [];
{
  const y = TOP;
  const aframe = ([x, z], dir, canvas, trim) => {
    const s = Math.sin(dir), c = Math.cos(dir), P = (dx, py, dz) => [x + dx * c + dz * s, y + py, z - dx * s + dz * c];
    for (const side of [-1, 1]) {
      quad(tent, P(side * 2.1, .05, -2), P(side * 2.1, .05, 2), P(0, 2.9, 2), P(0, 2.9, -2), rgb(canvas));
      tri(tent, P(side * 2.1, .06, 2.02), P(side * 1.15, .06, 2.02), P(0, 2.9, 2.02), rgb(trim)); // tirai dibuka
    }
    tri(tent, P(-2.1, .05, -2), P(2.1, .05, -2), P(0, 2.9, -2), rgb(trim));
    quad(tent, P(-2.1, .07, -2), P(2.1, .07, -2), P(2.1, .07, 2.6), P(-2.1, .07, 2.6), rgb('#7c3f58'));
    for (const [dx, hex] of [[-.55, '#fbcfe8'], [.55, '#bfdbfe']]) { const q = P(dx, .2, -.3); add(q[0], q[1], q[2], .85, .22, 2.3, hex, CUBE, .2, dir); const h = P(dx, .36, -1.2); add(h[0], h[1], h[2], .65, .24, .4, '#ffffff', BALL, .3, dir); }
    const lamp = P(0, 2.2, 1.3); add(lamp[0], lamp[1], lamp[2], .3, .36, .3, '#fde68a', BALL, 1);
    for (const dz of [-2, 2]) { const a = P(0, 1.5, dz); add(a[0], a[1], a[2], .14, 2.9, .14, '#78350f', TUBE); const f = P(.32, 3.2, dz); add(f[0], f[1], f[2], .6, .34, .06, trim, CUBE, .4, dir); }
  };
  aframe(TENTS[0], Math.atan2(CX - TENTS[0][0], CZ - TENTS[0][1]), '#f472b6', '#fdf2f8');
  aframe(TENTS[1], Math.atan2(CX - TENTS[1][0], CZ - TENTS[1][1]), '#fef3c7', '#8b5cf6');
  // karpet api unggun, lingkaran batu, batang kayu
  add(CX, y + .02, CZ, 8, .05, 8, '#c49a6c', TUBE);
  for (let i = 0; i < 12; i++) add(CX + Math.cos(i * .524) * .95, y + .18, CZ + Math.sin(i * .524) * .95, .5, .36, .5, i % 2 ? '#78716c' : '#a8a29e', BALL);
  for (let i = 0; i < 4; i++) add(CX, y + .16, CZ, 1.5, .2, .24, '#451a03', CUBE, 0, i * .79);
  for (const d of [-2.4, 2.4]) { add(CX - .6, y + .3, CZ + d, 2.6, .55, .6, '#92400e'); for (const e of [-1.9, .7]) add(CX + e, y + .3, CZ + d, .12, .6, .6, '#e7c590', BALL); add(CX - .6, y + .62, CZ + d, 2.2, .12, .55, '#dc2626'); }
  // panci di atas tiang tiga
  for (const a of [0, 2.1, 4.2]) add(CX + 2 + Math.cos(a) * .45, y + .8, CZ - 2.6 + Math.sin(a) * .45, .09, 1.7, .09, '#44403c', TUBE);
  add(CX + 2, y + .75, CZ - 2.6, .85, .55, .85, '#1f2937', BALL); add(CX + 2, y + 1.02, CZ - 2.6, .65, .06, .65, '#f59e0b', TUBE, .4);
  // tikar piknik kotak-kotak dengan bekal
  const bx = CX - 1.8, bz = CZ + 6.4;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) quad(tent, [bx - 1.8 + i * .6, y + .06, bz - 1.25 + j * .5], [bx - 1.2 + i * .6, y + .06, bz - 1.25 + j * .5], [bx - 1.2 + i * .6, y + .06, bz - .75 + j * .5], [bx - 1.8 + i * .6, y + .06, bz - .75 + j * .5], rgb((i + j) % 2 ? '#ef4444' : '#fff7ed'));
  add(bx - .8, y + .3, bz, .7, .45, .5, '#a16207'); add(bx + .2, y + .2, bz - .3, .5, .2, .5, '#fde68a', TUBE); add(bx + .2, y + .38, bz - .3, .16, .16, .16, '#ef4444', BALL);
  add(bx + .9, y + .3, bz + .4, .22, .45, .22, '#38bdf8', TUBE); add(bx + .5, y + .3, bz + .5, .22, .45, .22, '#f472b6', TUBE);
  // gitar bersandar
  add(CX - 3.4, y + .5, CZ + 2.6, .75, .9, .2, '#d97706', BALL); add(CX - 3.4, y + 1.2, CZ + 2.6, .16, .9, .12, '#78350f'); add(CX - 3.4, y + .55, CZ + 2.72, .24, .24, .05, '#1f2937', BALL);
  // dek pandang menghadap pulau, dengan teropong
  const [vx, vz] = around(10.4, 5.75), vr = -5.75;
  for (let i = -3; i <= 3; i++) { const [x, z] = [vx - Math.sin(5.75) * i * .7, vz + Math.cos(5.75) * i * .7]; add(x, y + .06, z, 3.4, .14, .66, i % 2 ? '#a16207' : '#b7791f', CUBE, 0, vr); }
  for (let i = -5; i <= 5; i++) { const a = 5.75 + i * .045, [x, z] = around(12.5, a); add(x, y + .65, z, .14, 1.2, .14, '#7c2d12', TUBE); add(x, y + 1.2, z, .14, .14, .6, '#92400e', CUBE, 0, -a); }
  const [tx, tz] = around(11.4, 5.5);
  add(tx, y + .6, tz, .12, 1.2, .12, '#374151', TUBE); add(tx, y + 1.3, tz, .9, .3, .3, '#e5e7eb', CUBE, 0, -5.5); add(...around(11.9, 5.5).flatMap((v, i) => (i ? [v] : [v, y + 1.3])), .12, .4, .4, '#38bdf8', BALL, .5);
  // tempat tidur gantung
  for (const d of [-2.2, 2.2]) add(CX + d, y + 1.1, CZ - 8.6, .26, 2.3, .26, '#78350f', TUBE);
  for (let i = 0; i <= 12; i++) { const k = i / 12; add(CX - 2 + k * 4, y + 1.5 - Math.sin(k * Math.PI) * .9, CZ - 8.6, .36, .1, 1.1, i % 2 ? '#22c55e' : '#fef08a'); }
  // tiang lampu gantung mengelilingi kemah
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; add(CX + Math.cos(a) * 8.2, y + 1.6, CZ + Math.sin(a) * 8.2, .18, 3.2, .18, '#78350f', TUBE); }
  // hati dari bunga, dan pohon di tepi puncak (dek pandang dan jalan masuk dibiarkan terbuka)
  for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU, x = CX + 5.4 + .11 * 16 * Math.sin(a) ** 3, z = CZ + 1.6 - .1 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); add(x, y + .22, z, .36, .3, .36, i % 2 ? '#f43f5e' : '#ec4899', BALL, .5); }
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU, r = 12 + (i % 2) * .7, [x, z] = around(r, a);
    if ((a > 5.2 && a < 6.28) || (a > .25 && a < 1.9) || nearRiver(x, z, 1)) continue;
    pine(x, y - .1, z, .7 + hash(i) * .5);
  }
  for (let i = 0; i < 40; i++) { const [x, z] = around(4 + hash(i) * 8.5, hash(i + 40) * TAU); if (!nearRiver(x, z, .5) && offPath(...polar(x, z)) > 2) { add(x, y + .12, z, .07, .25, .07, '#3f8f2f', CONE); add(x, y + .26, z, .18, .12, .18, BLOOM[i % 5], BALL, .4); } }
}

// ---------- jaring tanah ----------
function terrain() {
  const out = [], A = 108, radii = [0, 3, 6, 9, 12, R1, R1 + .01];
  for (let r = 14; r <= 44; r++) radii.push(r);
  const point = (r, i) => {
    const a = (i % A) / A * TAU + 1e-4, [x, z] = around(r, a);
    let y = baseHeight(x, z) + .03;
    if (nearRiver(x, z, .2) && offPath(r, a) > 2.4) y -= .45;
    return [x, y, z];
  };
  const paint = (r, i, pts, n) => {
    const a = ((i + .5) % A) / A * TAU, off = offPath(r, a), rise = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
    const shade = .93 + hash(n) * .12;
    let hex = r <= R1 ? '#69b84a' : rise > 1.25 ? '#8f7f6b' : rise > .7 ? '#4f8f3c' : '#5aa844';
    if (off < 2.3 && r > R1) hex = off < 1.7 ? '#d3a872' : '#b98d5f';
    if (nearRiver(...around(r, a), .5) && r > 9 && off > 2.4) hex = '#5f6b73';
    return rgb(hex).map((c) => c * shade);
  };
  let n = 0;
  for (let j = 0; j + 1 < radii.length; j++) for (let i = 0; i < A; i++, n++) {
    const a = point(radii[j], i), b = point(radii[j + 1], i), c = point(radii[j + 1], i + 1), d = point(radii[j], i + 1);
    quad(out, a, b, c, d, paint((radii[j] + radii[j + 1]) / 2, i, [a, b, c, d], n));
  }
  return out;
}

let meshes = null;
export function mountainScenery() {
  if (meshes) return meshes;
  const land = bake(items, terrain().concat(tent));
  const water = [];
  ribbon(water, 1.2, .08, () => rgb('#bae6fd'));
  ribbon(water, 0, .14, (i) => rgb(i % 3 === 0 ? '#3bc4ea' : '#27a9df'));
  meshes = [new Float32Array(land), new Float32Array(water)];
  return meshes;
}

// ---------- benda bergerak: buih, api, lampu, kunang-kunang, awan ----------
const moving = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = .8) => [x, y, z, sx, sy, sz, rgb(hex), 0, shape, glow];
export function mountainBoxes(time, night, focus) {
  const t = time / 1000, list = [], near = Math.hypot(focus.x - CX, focus.z - CZ) < 85;
  if (!near) return list;
  const at = (s) => { const i = Math.min(RIVER.length - 2, Math.floor(s)), k = s - i, a = RIVER[i], b = RIVER[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3]]; };
  for (let i = 0; i < 46; i++) { // buih mengalir turun
    const s = ((t * 5 + i * (RIVER.length - 1) / 46) % (RIVER.length - 1)), [x, y, z, w] = at(s), side = (hash(i) - .5) * w * .75;
    list.push(moving(x + side * .7, y + .3, z - side * .7, .3, .16, .5, i % 3 ? '#e0f2fe' : '#ffffff'));
  }
  for (const s of [23, 44]) { // cipratan di dasar air terjun
    const [x, y, z, w] = at(s);
    for (let i = 0; i < 8; i++) { const p = (t * 1.5 + i / 8) % 1; list.push(moving(x + Math.cos(i * 2.4) * w * .5 * (.4 + p), y + .3 + Math.sin(p * Math.PI) * 1.3, z + Math.sin(i * 2.4) * w * .5 * (.4 + p), .55 * (1 - p), .5 * (1 - p), .55 * (1 - p), '#ffffff')); }
  }
  for (let i = 0; i < 3; i++) { // bebek berenang di muara
    const s = RIVER.length - 9 + 3.5 + Math.sin(t * .25 + i * 2.1) * 3, [x, y, z] = at(s), dx = Math.sin(t * .6 + i * 2) * 1.6, yy = y + .45 + Math.sin(t * 3 + i) * .04;
    list.push(moving(x + dx, yy, z, .8, .5, .6, '#fde047', BALL, .25), moving(x + dx + .34, yy + .4, z, .42, .42, .42, '#fde047', BALL, .25), moving(x + dx + .6, yy + .36, z, .24, .12, .18, '#fb923c', BALL, .25), moving(x + dx + .46, yy + .48, z + .17, .08, .08, .08, '#111827', BALL, 0));
  }
  for (let i = 0; i < 8; i++) { const p = (t * 1.3 + i / 8) % 1; list.push(moving(CX + Math.sin(i * 2.4) * .3, TOP + .35 + p * 1.3, CZ + Math.cos(i * 2.4) * .3, .65 * (1 - p), .8 * (1 - p), .65 * (1 - p), i % 2 ? '#fb923c' : '#facc15', CONE, 1)); }
  for (let i = 0; i < 4; i++) { const p = (t * .25 + i / 4) % 1; list.push(moving(CX + p * 1.2, TOP + 2 + p * 3.5, CZ - p * .6, .25 + p * .5, .25 + p * .4, .25 + p * .5, '#e5e7eb', BALL, .5)); }
  for (let i = 0; i < 40; i++) { // lampu gantung antar tiang
    const k = i / 5, a0 = Math.floor(k) * TAU / 8 + .2, a1 = a0 + TAU / 8, f = k % 1;
    list.push(moving(CX + (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f) * 8.2, TOP + 3.1 - Math.sin(f * Math.PI) * .6, CZ + (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f) * 8.2, .2, .25, .2, ['#fde68a', '#f9a8d4', '#a5f3fc'][i % 3], BALL, night && Math.sin(t * 2 + i) > -.6 ? 1 : .55));
  }
  if (night) for (let i = 0; i < 18; i++) list.push(moving(CX + Math.cos(i * 2.1 + t * .2) * (4 + (i % 6) * 1.4), TOP + 1 + Math.sin(t * 1.4 + i) * .7, CZ + Math.sin(i * 2.1 + t * .2) * (4 + (i % 6) * 1.4), .11, .11, .11, '#d9f99d', BALL, 1));
  for (let i = 0; i < 9; i++) { // awan di bawah puncak
    const a = i * .7 + t * .02, x = CX + Math.cos(a) * 49, z = CZ + Math.sin(a) * 49;
    for (const [dx, s] of [[0, 1], [3, .7], [-2.7, .65]]) list.push(moving(x + dx, 17 + (i % 3) * 3, z, 5 * s, 1.6 * s, 3.4 * s, night ? '#a5b4fc' : '#ffffff', BALL, .7));
  }
  return list;
}
