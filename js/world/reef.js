// Isi laut: wilayah-wilayah, pemandangan diam (dipotong per petak supaya ringan), dan penghuni tambahan.
import { bake, rgb, CUBE, BALL, TUBE, CONE } from './engine.js';
import { rig, orient, Rx } from './swim.js';

export const TOP = 15, R = 108;
export const floorY = (x, z) => Math.sin(x * .11) * 1.1 + Math.cos(z * .09) * 1.2 + Math.sin((x + z) * .23) * .35;
export const hash = (i) => { const n = Math.sin(i * 127.1) * 43758.5453; return n - Math.floor(n); };
export const box = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0, ry = 0, m) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow, 0, m];
export const GARDEN = [0, -32], SHIP = [-30, -18], ARCH = [28, -14], PALACE = [0, -78], CAVE = [-74, 8], FOREST = [72, 18], JELLY = [42, 66], VOLCANO = [-58, -62], KELP = [-44, 62], SUB = [62, -52], PARTY = [0, 30];
export const ZONES = [
  ['⛵', 'Perahu', 0, 4], ['🎉', 'Pesta laut', ...PARTY], ['💗', 'Taman hati', 0, -26], ['🏴‍☠️', 'Kapal karam', -30, -8], ['🌄', 'Lengkung batu', 28, -4],
  ['🏰', 'Istana duyung', 0, -62], ['💎', 'Gua kristal', -61, 8, Math.PI / 2], ['🌈', 'Hutan karang', 64, 18], ['🪼', 'Kebun ubur-ubur', 38, 58], ['🌋', 'Gunung api', -46, -52], ['🌿', 'Hutan rumput', -38, 56], ['🛥️', 'Kapal selam', 54, -44],
];
export const CLAMS = [[8, -6], [-14, 8], [-26, -30], [18, 22], [36, -8], [-38, 6], [2, 36], [24, -36], [-8, -46], [44, 18], [0, -84], [-76, 4], [78, 24], [48, 72], [-64, -52], [-50, 68], [68, -60], [-86, -30], [88, -20], [6, 92]];
const CORAL = ['#fb7185', '#f97316', '#c084fc', '#f472b6', '#facc15', '#22d3ee', '#ef4444', '#4ade80'];

const CELL = 45;
let chunks;
function build() {
  const map = new Map();
  const cell = (x, z) => {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    if (!map.has(k)) map.set(k, { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, sand: [], items: [] });
    return map.get(k);
  };
  const add = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0, ry = 0) => cell(x, z).items.push(box(x, y, z, sx, sy, sz, hex, shape, glow, ry));
  const on = (x, z, up) => floorY(x, z) + up;
  // pasir
  const step = 2.8, N = Math.ceil((R + 20) / step);
  const pt = (i, j) => [i * step, floorY(i * step, j * step), j * step];
  for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) {
    if (Math.hypot(i * step, j * step) > R + 22) continue;
    const col = rgb(hash(i * 61 + j) < .25 ? '#dfcb93' : hash(i + j * 77) < .5 ? '#e6d4a0' : '#e3d09b');
    const out = cell(i * step, j * step).sand;
    for (const tri of [[pt(i, j), pt(i, j + 1), pt(i + 1, j + 1)], [pt(i, j), pt(i + 1, j + 1), pt(i + 1, j)]]) {
      const [a, b, c] = tri, u = b.map((v, k) => v - a[k]), v = c.map((n, k) => n - a[k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
      for (const p of tri) out.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col);
    }
  }
  const busy = [[0, 0, 4], [...GARDEN, 7], [...SHIP, 9], [...PALACE, 17], [...CAVE, 12], [...VOLCANO, 14], [...SUB, 8], [...PARTY, 11], ...CLAMS.map((c) => [...c, 2.6])];
  const clear = (x, z) => busy.every(([a, b, r]) => Math.hypot(x - a, z - b) > r);
  const reef = (x, z, i, s) => {
    const col = CORAL[i % CORAL.length], kind = i % 7;
    if (kind === 0) add(x, on(x, z, .3 * s), z, 2.2 * s, 1.2 * s, 1.8 * s, i % 4 ? '#7c8798' : '#94a3b8');
    else if (kind === 1) { add(x, on(x, z, .55 * s), z, 1.5 * s, 1.2 * s, 1.5 * s, col); for (let k = 0; k < 5; k++) add(x + Math.cos(k * 1.26) * .65 * s, on(x, z, .8 * s), z + Math.sin(k * 1.26) * .65 * s, .42 * s, .42 * s, .42 * s, col); }
    else if (kind === 2 || kind === 6) for (let k = 0; k < 4; k++) {
      const bx = x + Math.cos(k * 1.57) * .5 * s, bz = z + Math.sin(k * 1.57) * .5 * s, ht = (1 + hash(i * 7 + k) * 1.5) * s;
      add(bx, on(x, z, ht / 2), bz, .26 * s, ht, .26 * s, col, TUBE); add(bx, on(x, z, ht), bz, .42 * s, .42 * s, .42 * s, col, BALL, .3);
    } else if (kind === 3) { add(x, on(x, z, 1.1 * s), z, 2.4 * s, 2.2 * s, .24, col, BALL, 0, hash(i) * 6); add(x, on(x, z, .3), z, .3, .8, .3, col, TUBE); }
    else if (kind === 4) for (let k = 0; k < 5; k++) add(x + Math.cos(k * 1.256) * .34, on(x, z, .12), z + Math.sin(k * 1.256) * .34, .62, .16, .22, '#f97316', BALL, .15, -k * 1.256);
    else { add(x, on(x, z, .5 * s), z, .4 * s, s, .4 * s, '#fde68a', TUBE); add(x, on(x, z, 1.1 * s), z, 1.6 * s, .6 * s, 1.6 * s, col, BALL, .2); }
  };
  for (let i = 0; i < 500; i++) {
    const a = hash(i) * 6.283, d = 5 + Math.sqrt(hash(i + 500)) * (R - 3), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (clear(x, z)) reef(x, z, i, .6 + hash(i + 9) * .9);
  }
  { // kapal karam dan harta
    const [x, z] = SHIP, y = on(x, z, 1);
    for (let i = -6; i <= 6; i++) {
      const w = 5.4 - i * i * .1;
      add(x + i, y - .5, z, 1.05, .5, w, '#6b3f22', CUBE);
      for (const side of [-1, 1]) add(x + i, y + .6 + (Math.abs(i) > 4 ? .5 : 0), z + side * w / 2, 1.05, i % 3 ? 2 : 1.3, .3, i % 2 ? '#7c4a26' : '#8b5a2b', CUBE);
    }
    for (const [dx, ht] of [[-2.5, 7], [2.5, 5]]) { add(x + dx, y + ht / 2, z, .45, ht, .45, '#5b3418', TUBE); add(x + dx, y + ht * .75, z, .2, .2, 4, '#5b3418', CUBE); add(x + dx + .15, y + ht * .55, z + .9, .1, ht * .3, 1.6, '#cbd5e1', CUBE); }
    add(x + 7.6, y - .2, z + 2, 1.4, .9, 1, '#92400e', CUBE); add(x + 7.6, y + .35, z + 2, 1.5, .3, 1.1, '#facc15', CUBE, .5);
    for (let k = 0; k < 14; k++) add(x + 7.6 + (hash(k) - .5) * 2.6, on(x + 7.6, z + 3, .1), z + 3 + (hash(k + 4) - .5) * 1.6, .28, .1, .28, '#fde047', BALL, .6);
  }
  { // lengkung batu
    const [x, z] = ARCH;
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; add(x + Math.cos(a) * 5, on(x, z, Math.sin(a) * 6), z + Math.sin(i * 2) * .3, 2.3, 2.1, 2.2, i % 2 ? '#64748b' : '#7c8798'); if (i % 3 === 1) add(x + Math.cos(a) * 5, on(x, z, Math.sin(a) * 6 + 1.1), z, .9, .7, .9, CORAL[i % 7], BALL, .2); }
  }
  { // taman hati
    const [x, z] = GARDEN;
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * 6.283, hx = 16 * Math.sin(a) ** 3 * .32, hz = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .32;
      add(x + hx, on(x + hx, z + hz, .4), z + hz, .8, .8, .8, i % 2 ? '#f472b6' : '#fb7185', BALL, .45);
    }
    for (let k = -4; k <= 4; k++) add(x + Math.sin(k * .34) * 2.3, on(x, z, 1.2 + Math.cos(k * .34) * .9), z - 1.6, .9, 2.4, .35, k % 2 ? '#f9a8d4' : '#fbcfe8', BALL, .2, k * .12);
    add(x, on(x, z, .35), z, 4.6, .7, 3, '#fbcfe8'); add(x, on(x, z, 1.1), z, 1.3, 1.3, 1.3, '#ffffff', BALL, .85);
  }
  { // istana putri duyung
    const [x, z] = PALACE, y = floorY(x, z) - .6;
    const tower = (tx, tz, w, ht, roof) => {
      add(tx, y + ht / 2, tz, w, ht, w, '#f5d0fe', TUBE); add(tx, y + ht, tz, w * 1.25, .5, w * 1.25, '#fbbf24', TUBE, .35);
      add(tx, y + ht + w * .9, tz, w * 1.3, w * 1.6, w * 1.3, roof, CONE); add(tx, y + ht + w * 1.9, tz, .5, .5, .5, '#fef08a', BALL, 1);
      for (let k = 2; k < ht - 1; k += 2.2) add(tx, y + k, tz + w / 2, .5, .8, .16, '#fef9c3', BALL, 1);
    };
    add(x, y + 2.8, z, 12, 5.6, 6, '#e9d5ff', CUBE); add(x, y + 6, z, 12.6, .6, 6.6, '#f472b6', CUBE);
    tower(x, z - 1, 4.4, 10, '#22d3ee');
    for (const s of [-1, 1]) { tower(x + s * 7, z + 1.5, 2.8, 7.5, '#c084fc'); tower(x + s * 11.5, z - 1, 2, 5, '#fb7185'); }
    add(x, y + 2, z + 3.05, 3, 3.6, .2, '#4c1d95', CUBE); add(x, y + 3.8, z + 3.05, 3, 3, .22, '#4c1d95', BALL);
    for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI; add(x + Math.cos(a) * 2.1, y + 3.4 + Math.sin(a) * 2.1, z + 3.2, .55, .55, .4, '#fde047', BALL, .7); }
    for (let k = 1; k <= 5; k++) for (const s of [-1, 1]) { const zz = z + 3 + k * 2.6; add(x + s * 3, on(x, zz, 1.1), zz, .3, 2.2, .3, '#fbbf24', TUBE); add(x + s * 3, on(x, zz, 2.5), zz, .8, .8, .8, k % 2 ? '#a5f3fc' : '#f9a8d4', BALL, 1); add(x, on(x, zz, .08), zz, 4, .14, 2.3, k % 2 ? '#f9a8d4' : '#f0abfc', CUBE); }
  }
  { // gua kristal: deretan lengkung batu + kristal menyala
    const [x, z] = CAVE, GEM = ['#67e8f9', '#e879f9', '#a78bfa', '#5eead4'];
    for (let n = 0; n < 5; n++) for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI, px = x - 8 + n * 3.4, pz = z + Math.cos(a) * 7, up = Math.sin(a) * 7.5;
      add(px, on(x, z, up), pz, 3, 2.4, 2.6, (i + n) % 2 ? '#3f3d66' : '#4c4a7a');
      if ((i + n) % 3 === 0) add(px, on(x, z, up - 1.3), pz - Math.cos(a) * 1.2, .5, 1.2, .5, GEM[(i + n) % 4], BALL, 1);
    }
    for (let i = 0; i < 34; i++) { const px = x - 8 + hash(i + 3) * 15, pz = z + (i % 2 ? 1 : -1) * (2.5 + hash(i) * 3), ht = .7 + hash(i + 8) * 2; add(px, on(px, pz, ht / 2), pz, ht * .34, ht, ht * .34, GEM[i % 4], CONE, .85); }
  }
  { // hutan karang raksasa
    const [x, z] = FOREST;
    for (let i = 0; i < 34; i++) {
      const a = hash(i + 61) * 6.283, d = 3 + hash(i + 62) * 17, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, ht = 3 + hash(i + 63) * 5, col = CORAL[i % 8];
      add(px, on(px, pz, ht / 2), pz, .7, ht, .7, col, TUBE);
      if (i % 2) { add(px, on(px, pz, ht), pz, 3.4, 1.1, 3.4, col, BALL, .25); add(px, on(px, pz, ht + .5), pz, 1.6, .7, 1.6, CORAL[(i + 3) % 8], BALL, .4); }
      else for (let k = 0; k < 4; k++) { const bx = px + Math.cos(k * 1.57) * 1.1, bz = pz + Math.sin(k * 1.57) * 1.1; add(bx, on(px, pz, ht - .3 + (k % 2)), bz, .45, 1.8, .45, col, TUBE); add(bx, on(px, pz, ht + .8 + (k % 2)), bz, .8, .8, .8, col, BALL, .4); }
    }
  }
  { // gunung api bawah laut
    const [x, z] = VOLCANO, y = floorY(x, z) - 1;
    for (let i = 0; i < 9; i++) add(x, y + i * .9 + .5, z, 18 - i * 1.7, 1, 18 - i * 1.7, i % 2 ? '#4a3b47' : '#5b4653', TUBE);
    add(x, y + 8.7, z, 3.4, .5, 3.4, '#f97316', TUBE, 1);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, k = hash(i + 90) * 8, rr = (18 - k * 1.7) / 2 + .1; add(x + Math.cos(a) * rr, y + k * .9 + .9, z + Math.sin(a) * rr, .5, 1.1, .5, i % 2 ? '#fb923c' : '#facc15', BALL, 1); }
  }
  { // kapal selam kuning
    const [x, z] = SUB, y = on(x, z, 2);
    add(x, y, z, 9, 3.2, 3.4, '#facc15'); add(x + .6, y + 2, z, 2.4, 1.8, 1.8, '#eab308', TUBE); add(x + .6, y + 3.6, z, .25, 1.6, .25, '#64748b', TUBE); add(x + 1, y + 4.3, z, 1, .3, .3, '#64748b', CUBE);
    for (let k = -2; k <= 2; k++) { add(x + k * 1.5, y + .2, z + 1.66, .9, .9, .2, '#475569'); add(x + k * 1.5, y + .2, z + 1.76, .62, .62, .16, '#bae6fd', BALL, 1); }
    add(x - 4.8, y, z, .7, 2.6, .25, '#ef4444'); add(x - 4.8, y, z, .7, .25, 2.6, '#ef4444');
  }
  { // panggung pesta: lampion, balon, lantai warna-warni
    const [x, z] = PARTY;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) < 3.6) add(x + i * 1.6, on(x, z, -.1), z + j * 1.6, 1.5, .25, 1.5, CORAL[(i + j + 16) % 8], CUBE, .45);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283, px = x + Math.cos(a) * 8, pz = z + Math.sin(a) * 8, b = (k + 1) / 10 * 6.283;
      add(px, on(x, z, 3), pz, .3, 6, .3, '#fbbf24', TUBE); add(px, on(x, z, 6.3), pz, 1, 1.2, 1, CORAL[k % 8], BALL, 1);
      for (let n = 1; n < 6; n++) add(px + (x + Math.cos(b) * 8 - px) * n / 6, on(x, z, 5.8 - Math.sin((n / 6) * Math.PI)), pz + (z + Math.sin(b) * 8 - pz) * n / 6, .35, .42, .35, CORAL[(k + n) % 8], BALL, 1);
    }
  }
  CLAMS.forEach(([x, z]) => { add(x, on(x, z, .2), z, 1.7, .45, 1.4, '#a78bfa'); add(x, on(x, z, .75), z - .65, 1.7, 1.1, .3, '#c4b5fd'); });
  return [...map.values()].map((c) => ({ x: c.x, z: c.z, meshes: [new Float32Array(c.sand), new Float32Array(bake(c.items))].filter((m) => m.length) }));
}
// hanya petak di sekitar kamera yang digambar
export const scenery = (eye) => (chunks ||= build()).filter((c) => Math.hypot(c.x - eye[0], c.z - eye[2]) < 82).flatMap((c) => c.meshes);

// ---------- penghuni tambahan ----------
const path = (cx, cz, rad, speed, y, phase) => (t) => { const a = t * speed + phase; return [cx + Math.cos(a) * rad, y + Math.sin(t * .5 + phase) * 1.2, cz + Math.sin(a) * rad]; };
const headed = (list, at, t) => { const p = at(t), q = at(t + .2); return rig(list, p[0], p[1], p[2], orient(Math.atan2(q[0] - p[0], q[2] - p[2]))); };
function manta(list, at, t) {
  const b = headed(list, at, t), f = Math.sin(t * 1.8);
  b.put([0, 0, 0], 1.5, .55, 2, '#334155'); b.put([0, -.18, .1], 1.2, .3, 1.7, '#e2e8f0');
  for (const s of [-1, 1]) { b.put([s * 1.3, f * .4, -.1], 1.9, .18, 1.3, '#475569'); b.put([s * 2.5, f * 1.05, -.35], 1.4, .12, .7, '#475569'); b.put([s * .45, 0, 1.15], .22, .2, .55, '#334155'); b.put([s * .5, .18, .7], .16, .16, .16, '#0f172a'); }
  b.put([0, 0, -1.9], .12, .12, 2.2, '#334155');
}
function shark(list, at, t, scale = 1) {
  const b = headed(list, at, t), w = Math.sin(t * 4), s1 = scale;
  const P = (p, sx, sy, sz, hex, shape, glow) => b.put(p.map((v) => v * s1), sx * s1, sy * s1, sz * s1, hex, shape, glow);
  P([0, 0, 0], 1.3, 1.2, 3.4, '#94a3b8'); P([0, -.3, .2], 1.1, .7, 3, '#f8fafc'); P([0, .9, -.1], .16, 1.1, .9, '#64748b', CONE);
  P([w * .3, 0, -2], .6, .6, 1.4, '#94a3b8'); P([w * .6, .25, -2.8], .12, 1.5, .7, '#64748b');
  for (const s of [-1, 1]) { P([s * .85, -.35, .4], 1.1, .12, .55, '#64748b'); P([s * .42, .2, 1.45], .22, .24, .18, '#0f172a'); P([s * .46, .27, 1.52], .08, .08, .08, '#ffffff', BALL, 1); P([s * .42, -.1, 1.45], .24, .14, .14, '#fda4af'); }
  P([0, -.28, 1.66], .5, .1, .16, '#be123c');
}
function octopus(list, x, y, z, hex, t, i) {
  const b = rig(list, x, y + Math.abs(Math.sin(t * 2 + i)) * .5, z, orient(Math.sin(t * .6 + i) * .6));
  b.put([0, 1.4, 0], 1.7, 1.9, 1.7, hex);
  for (const s of [-1, 1]) { b.put([s * .34, 1.35, .76], .4, .46, .2, '#ffffff', BALL, .8); b.put([s * .34, 1.33, .87], .2, .26, .1, '#111827'); }
  b.put([0, .95, .82], .3, .12, .1, '#be123c');
  for (let k = 0; k < 8; k++) {
    const a = k * .785; let from = [Math.cos(a) * .5, .7, Math.sin(a) * .5];
    for (let j = 1; j <= 3; j++) { const to = [Math.cos(a) * (.5 + j * .42), .7 - j * .28 + Math.sin(t * 4 + k + j) * .2 * j, Math.sin(a) * (.5 + j * .42)]; b.bone(from, to, .34 - j * .07, hex); b.put(to, .3 - j * .05, .3 - j * .05, .3 - j * .05, hex); from = to; }
  }
}
function seahorse(list, x, y, z, hex, t, i) {
  const b = rig(list, x + Math.sin(t * .4 + i) * 1.5, y + Math.sin(t * 1.5 + i) * .5, z, orient(Math.sin(t * .3 + i) * 2));
  b.put([0, .6, 0], .42, .42, .46, hex); b.put([0, .54, .34], .14, .14, .4, hex); b.put([0, .2, -.06], .44, .6, .36, hex);
  for (let j = 0; j < 5; j++) { const a = j * .7; b.put([0, -.18 - Math.sin(a) * .3, -.1 + (1 - Math.cos(a)) * .22], .24 - j * .03, .24 - j * .03, .24 - j * .03, hex); }
  for (const s of [-1, 1]) b.put([s * .18, .66, .12], .1, .1, .08, '#111827');
  b.put([0, .24, -.32], .08, .36, .18 + Math.sin(t * 20) * .06, '#fde68a', BALL, .3);
}
function mermaid(list, at, t, hair, tail, i) {
  const p = at(t), q = at(t + .2), b = rig(list, p[0], p[1], p[2], orient(Math.atan2(q[0] - p[0], q[2] - p[2]), Math.sin(t + i) * .15)), skin = '#fcd5b5';
  b.put([0, 0, .35], .55, .42, .8, skin); b.put([0, 0, .42], .6, .46, .28, '#f472b6');
  b.put([0, .16, 1], .6, .56, .58, skin); b.put([0, .32, .92], .68, .42, .64, hair);
  for (const s of [-1, 1]) { b.put([s * .13, .17, 1.28], .09, .11, .07, '#1f1147'); b.bone([s * .3, 0, .6], [s * .72, -.2 + Math.sin(t * 2 + s) * .2, .15], .14, skin); }
  for (const k of [-1, 0, 1]) { let from = [k * .2, .3, .8]; for (let j = 1; j <= 4; j++) { const to = [k * .24 + Math.sin(t * 3 - j + k) * .08 * j, .3 - j * .02, .8 - j * .36]; b.bone(from, to, .28 - j * .04, hair); from = to; } }
  let from = [0, 0, -.05];
  for (let j = 1; j <= 5; j++) { const to = [0, Math.sin(t * 3.5 - j * .7) * .09 * j, -.05 - j * .36]; b.bone(from, to, .48 - j * .065, tail); b.put(to, .46 - j * .065, .46 - j * .065, .3, tail); from = to; }
  for (const s of [-1, 1]) b.put([s * .3, from[1], from[2] - .25], .62, .08, .4, '#f0abfc', BALL, .25);
}
export function residents(list, t, eye) {
  const near = (x, z, d = 46) => Math.hypot(x - eye[0], z - eye[2]) < d;
  const move = (draw, at, ...more) => { const p = at(t); if (near(p[0], p[2])) draw(list, at, t, ...more); };
  move(manta, path(10, 10, 34, .07, 9, 0)); move(manta, path(-30, -46, 20, -.09, 8, 2)); move(manta, path(46, 36, 24, .08, 10, 4));
  move(shark, path(-20, 20, 46, .06, 5, 1)); move(shark, path(30, -40, 30, -.07, 6.5, 3)); move(shark, path(-50, -70, 20, .04, 7, 5), 2.1);
  move(mermaid, path(...PALACE, 17, .16, 5, 0), '#ef4444', '#2dd4bf', 0); move(mermaid, path(...PALACE, 13, -.2, 8, 3), '#7c3aed', '#38bdf8', 1); move(mermaid, path(...GARDEN, 11, .13, 5.5, 2), '#f59e0b', '#a78bfa', 2);
  [[PARTY[0], PARTY[1], '#a855f7'], [-34, 18, '#f97316'], [58, -36, '#ec4899'], [-66, 24, '#14b8a6']].forEach(([x, z, c], i) => { if (near(x, z)) octopus(list, x, floorY(x, z) + .2, z, c, t, i); });
  for (let i = 0; i < 14; i++) { const [cx, cz] = [PARTY, GARDEN, FOREST, KELP][i % 4], x = cx + Math.cos(i * 2.3) * 9, z = cz + Math.sin(i * 2.3) * 9; if (near(x, z, 32)) seahorse(list, x, 3 + (i % 3), z, ['#facc15', '#fb7185', '#f97316', '#c084fc'][i % 4], t, i); }
  if (near(...PARTY)) { // bintang laut menari, gelembung kembang api
    const [x, z] = PARTY;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * .5, px = x + Math.cos(a) * 3.6, pz = z + Math.sin(a) * 3.6, y = floorY(x, z) + .7 + Math.abs(Math.sin(t * 5 + i)) * .8;
      for (let k = 0; k < 5; k++) { const s = k * 1.256 + t * 3; list.push(box(px + Math.cos(s) * .34, y + Math.sin(s) * .34, pz, .34, .34, .2, '#fb923c', BALL, .5)); }
      list.push(box(px, y, pz, .4, .4, .3, '#fdba74', BALL, .5)); }
    for (let f = 0; f < 3; f++) { const p = (t * .35 + f / 3) % 1; for (let k = 0; k < 14; k++) { const a = k * .449, rad = p * 4; list.push(box(x + (f - 1) * 5 + Math.cos(a) * rad, floorY(x, z) + 8 + f + Math.sin(a) * rad - p * p * 2, z, .34 * (1 - p), .34 * (1 - p), .34 * (1 - p), CORAL[(f * 3 + k) % 8], BALL, 1)); } }
  }
  if (near(...VOLCANO, 60)) for (let i = 0; i < 18; i++) { const p = (t * .18 + i / 18) % 1, s = .3 + p * 1.1; list.push(box(VOLCANO[0] + Math.sin(i * 7 + t) * p * 2, floorY(...VOLCANO) + 8 + p * 7, VOLCANO[1] + Math.cos(i * 5 + t) * p * 2, s, s, s, p < .3 ? '#fb923c' : '#94a3b8', BALL, p < .3 ? 1 : .3)); }
  for (let i = 0; i < 110; i++) { // butiran cahaya warna-warni di air
    const x = Math.floor(eye[0] / 40) * 40 + (hash(i + 300) - .25) * 70, z = Math.floor(eye[2] / 40) * 40 + (hash(i + 400) - .25) * 70;
    if (near(x, z, 24)) list.push(box(x + Math.sin(t * .5 + i), 1 + hash(i + 200) * 12 + Math.sin(t + i) * .5, z, .09, .09, .09, ['#fef08a', '#a5f3fc', '#f9a8d4'][i % 3], BALL, 1));
  }
}
