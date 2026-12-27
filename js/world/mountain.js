// Gunung kemah: jalan zig-zag naik (~30 detik) sampai puncak yang dikelilingi pohon.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';

const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];
export const TOP = 30;
export const TRAILHEAD = [-45, 0];      // gerbang di pulau
export const START = [289, 30];         // awal tanjakan
export const SUMMIT = [300, -24];
export const DOWN = [291.5, -18.8];     // tempat tombol turun di puncak
export const onZone = (x) => x > 250;

// jalur zig-zag: 6 lajur, lalu masuk puncak
const PTS = [[287, 30], [313, 30], [313, 23], [287, 23], [287, 16], [313, 16], [313, 9], [287, 9], [287, 2], [313, 2], [313, -5], [287, -5], [287, -13], [291, -18.5]];
const SEG = PTS.slice(1).map(([bx, bz], i) => { const [ax, az] = PTS[i]; return { ax, az, dx: bx - ax, dz: bz - az, len: Math.hypot(bx - ax, bz - az) }; });
SEG.reduce((s, g) => { g.from = s; return s + g.len; }, 0);
export const LENGTH = SEG.at(-1).from + SEG.at(-1).len;
function nearest(x, z) {
  let best = { d: 1e9, s: 0 };
  for (const g of SEG) {
    const k = Math.max(0, Math.min(1, ((x - g.ax) * g.dx + (z - g.az) * g.dz) / (g.len * g.len)));
    const d = Math.hypot(x - g.ax - g.dx * k, z - g.az - g.dz * k);
    if (d < best.d) best = { d, s: g.from + g.len * k };
  }
  return best;
}
const onTop = (x, z) => Math.hypot(x - SUMMIT[0], z - SUMMIT[1]) < 11;
export const mountHeight = (x, z) => (onTop(x, z) ? TOP : (TOP * nearest(x, z).s) / LENGTH);
export const mountWalkable = (x, z) => onTop(x, z) || nearest(x, z).d < 2;

// ---------- benda diam ----------
const still = [];
const hash = (i) => { const n = Math.sin(i * 57.3) * 43758.5453; return n - Math.floor(n); };
const pine = (x, y, z, s) => {
  still.push(box(x, y + .5 * s, z, .4 * s, s, .4 * s, '#78350f', TUBE), box(x, y + 1.5 * s, z, 2.1 * s, 1.6 * s, 2.1 * s, '#166534', CONE),
    box(x, y + 2.4 * s, z, 1.6 * s, 1.5 * s, 1.6 * s, '#15803d', CONE), box(x, y + 3.2 * s, z, 1.1 * s, 1.3 * s, 1.1 * s, '#16a34a', CONE));
  for (const b of still.slice(-4)) b[10] = 1;
};
const slab = (x, top, z, sx, sz, hex, ry = 0) => box(x, (top - 3) / 2, z, sx, top + 3, sz, hex, CUBE, 0, ry);
still.push(box(300, -3.5, 0, 90, 1, 100, '#3f8f46'));
SEG.forEach((g, n) => {
  const ux = g.dx / g.len, uz = g.dz / g.len, ry = Math.atan2(ux, uz), side = Math.abs(ux) > .9;
  for (let i = 0, s = .65; s < g.len; i++, s += 1.3) {
    const x = g.ax + ux * s, z = g.az + uz * s, h = (TOP * (g.from + s)) / LENGTH;
    still.push(slab(x, h - .05, z, side ? 6.9 : 4.4, 1.32, (i + n) % 2 ? '#4a7c35' : '#52853a', ry));
    still.push(box(x, h - .02, z, 3.6, .08, 1.32, i % 2 ? '#c49a6c' : '#b98d5f', CUBE, 0, ry));
    if (side && i % 3 === 1 && s > 3 && s < g.len - 3) for (const k of [-2.9, 2.9]) pine(x + hash(i + n + k), h - .2, z + k, .65 + hash(i * n + k) * .35);
    if (i % 9 === 4) still.push(box(x - uz * 2, h + .5, z + ux * 2, .12, 1, .12, '#78350f', TUBE), box(x - uz * 2, h + 1.15, z + ux * 2, .38, .45, .38, '#fde68a', BALL, 1));
  }
});
// puncak
{
  const [cx, cz] = SUMMIT, y = TOP;
  still.push(box(cx, (y - 3) / 2, cz, 25, y + 3, 25, '#4a7c35', TUBE), box(cx, y + .01, cz, 22, .06, 22, '#65a30d', TUBE));
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, r = 11.3 + (i % 2) * .9, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.hypot(x - DOWN[0], z - DOWN[1]) > 3.6) pine(x, y - .1, z, .85 + hash(i) * .5);
  }
  still.push(box(cx - 4.5, y + 1.2, cz + 1, 3.2, 2.4, 3.2, '#f97316', CONE), box(cx + 4.5, y + 1.1, cz - 2, 2.8, 2.2, 2.8, '#8b5cf6', CONE),
    box(cx - .6, y + .28, cz - 2.4, 2.2, .5, .5, '#92400e', TUBE), box(cx - .6, y + .28, cz + 2.4, 2.2, .5, .5, '#92400e', TUBE));
  for (let i = 0; i < 16; i++) { const a = i * .39; still.push(box(cx + Math.cos(a) * 7.5, y + 2.6 - (i % 2) * .15, cz + Math.sin(a) * 7.5, .2, .26, .2, '#fde68a', BALL, 1)); }
}
for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 28 + hash(i) * 14; pine(300 + Math.cos(a) * r, -3, Math.sin(a) * r, 1.3 + hash(i + 3)); }
// gerbang di ujung bawah
for (const x of [286.2]) still.push(box(x, 1.6, 27.8, .25, 3.4, .25, '#92400e', TUBE), box(x, 1.6, 32.2, .25, 3.4, .25, '#92400e', TUBE), box(x, 3.4, 30, .3, .4, 4.8, '#b45309'));

export function mountainBoxes(time, night) {
  const t = time / 1000, list = still.slice(), [cx, cz] = SUMMIT;
  list.push(box(cx, TOP + .14, cz, 1.3, .2, 1.3, '#57534e', TUBE));
  for (let i = 0; i < 6; i++) { const p = (t * 1.3 + i / 6) % 1; list.push(box(cx + Math.sin(i * 2.4) * .25, TOP + .35 + p * 1.1, cz + Math.cos(i * 2.4) * .25, .55 * (1 - p), .7 * (1 - p), .55 * (1 - p), i % 2 ? '#fb923c' : '#facc15', CONE, 1)); }
  for (let i = 0; i < 12; i++) { // awan di bawah puncak
    const a = i * .524 + t * .02, x = 300 + Math.cos(a) * 30, z = Math.sin(a) * 34;
    for (const [dx, s] of [[0, 1], [2.6, .7], [-2.4, .65]]) list.push(box(x + dx, 15 + (i % 3) * 3, z, 5 * s, 1.6 * s, 3.4 * s, night ? '#a5b4fc' : '#ffffff', BALL, .7));
  }
  return list;
}

// gerbang di pulau, tempat mulai mendaki
export function trailGate() {
  const [x, z] = TRAILHEAD, list = [];
  for (const d of [-2.2, 2.2]) list.push(box(x, 1.7, z + d, .3, 3.4, .3, '#92400e', TUBE), box(x, 3.7, z + d, .5, .55, .5, '#fde68a', BALL, 1));
  list.push(box(x, 3.2, z, .35, .7, 4.8, '#b45309'));
  for (let i = 0; i < 5; i++) list.push(box(x - 3 - i * 1.6, .8 + i * 1.1, z, 7 - i, 1.8 + i * 2.2, 8 - i, i % 2 ? '#3f8f46' : '#4a7c35', CONE));
  return list;
}
