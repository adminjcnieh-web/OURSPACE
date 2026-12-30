// Hewan laut hiasan di Pulau Cinta: lumba-lumba pink & hiu besar, kelihatan dari pantai/dermaga.
// Dibangun pakai rig yang sama dengan animasi renang (tubuh melengkung, bukan kotak kaku).
import { rgb, CUBE, BALL, CONE } from './engine.js';
import { rig, orient, Rz } from './swim.js';
import { FISH } from './fishing.js';

const box = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0) => [x, y, z, sx, sy, sz, rgb(hex), 0, shape, glow];
const CENTER = [10, 74]; // dekat ujung dermaga, biar sering kelihatan dari pantai
const SEA = -4; // permukaan air laut di sini (lihat heightAt/land.js), bukan 0 — biar renangnya di air, bukan ngambang

function dolphinAt(t) {
  const jump = Math.max(0, Math.sin(t * .9)); // 0 pas nyelam, loncat ke atas air sesekali
  return [CENTER[0] + Math.sin(t * .3) * 22, SEA + .4 + jump * 2.6, CENTER[1] + Math.sin(t * .14) * 7];
}
function pinkDolphin(list, t) {
  const p = dolphinAt(t), q = dolphinAt(t + .15);
  const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), pitch = Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]));
  const b = rig(list, p[0], p[1], p[2], orient(yaw, pitch)), beat = Math.sin(t * 5);
  b.put([0, 0, 0], .9, .95, 2.3, '#fbcfe8'); b.put([0, -.18, .12], .76, .62, 1.95, '#fdf2f8');
  b.put([0, .05, 1.2], .62, .64, .72, '#fbcfe8'); b.put([0, -.08, 1.65], .2, .18, .6, '#fce7f3');
  b.put([0, .6, -.1], .1, .58, .48, '#f9a8d4', CONE);
  for (const s of [-1, 1]) { b.put([s * .3, .12, 1.38], .11, .11, .11, '#1f2937'); b.put([s * .55, -.26, .35], .62, .09, .32, '#f9a8d4'); }
  b.put([0, beat * .14, -1.28], .44, .44, .88, '#fbcfe8'); b.put([0, beat * .36, -1.8], 1.15, .09, .42, '#f9a8d4');
}

function sharkAt(t) {
  return [CENTER[0] + Math.sin(t * .09) * 40, SEA + .5 + Math.sin(t * .4) * .3, CENTER[1] + 20 + Math.sin(t * .05) * 12];
}
function bigShark(list, t) {
  const p = sharkAt(t), q = sharkAt(t + .2);
  const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
  const b = rig(list, p[0], p[1], p[2], orient(yaw, 0)), w = Math.sin(t * 2.4);
  b.put([0, -.3, .2], 2.1, 1.9, 5.3, '#94a3b8'); b.put([0, -.75, .3], 1.8, 1.1, 4.7, '#f1f5f9');
  b.put([0, .75, -.5], .22, 1.7, 1.3, '#64748b', CONE); // sirip punggung besar
  b.put([w * .4, -.3, -3.1], .9, .9, 2.1, '#94a3b8'); b.put([w * .8, -.1, -4.3], .16, 2, .95, '#64748b', CONE);
  for (const s of [-1, 1]) { b.put([s * 1.3, -.55, .6], 1.7, .18, .82, '#64748b'); b.put([s * .64, .1, 2.2], .3, .34, .22, '#0f172a'); b.put([s * .62, -.22, 2.2], .34, .16, .18, '#f8fafc'); }
  b.put([0, -.42, 2.5], .72, .14, .2, '#1e293b');
}

// ikan yang baru ditangkap, dipegang di tangan sebentar (organik, bukan kotak kaku kayak emoji dulu)
export function heldFishBoxes(holder, groundY, now) {
  const hold = holder.hold;
  if (!hold || (!hold.pinned && Date.now() > hold.until)) return [];
  const t = now / 1000, r = holder.r || 0;
  const hx = holder.x + Math.sin(r) * .55 + Math.cos(r) * .4, hz = holder.z + Math.cos(r) * .55 - Math.sin(r) * .4;
  const hy = groundY + 1.15 + Math.sin(t * 2) * .03;
  const size = Math.max(.55, Math.min(1.5, .5 + hold.kg / 6));
  const list = [];
  const b = rig(list, hx, hy, hz, orient(r + Math.PI / 2, .25, Math.sin(t * 6) * .12));
  const col = FISH.find((f) => f.id === hold.id)?.color || '#60a5fa';
  b.bone([0, 0, .5 * size], [0, 0, -.35 * size], .26 * size, col);
  b.put([0, 0, .55 * size], .3 * size, .28 * size, .32 * size, col);
  for (const s of [-1, 1]) b.put([s * .14 * size, .05 * size, .68 * size], .05 * size, .05 * size, .04 * size, '#111827');
  b.put([0, .22 * size, -.1 * size], .04 * size, .2 * size, .3 * size, col, CUBE);
  const wag = Math.sin(t * 7) * .4; // masih meronta-ronta di tangan, hidup kesannya
  b.put([0, 0, -.52 * size], .06 * size, .36 * size, .3 * size, col, CUBE, 0, Rz(wag));
  return list;
}

// hanya dihitung kalau kamera lumayan dekat area ini, biar ringan
export function coastBoxes(now, focus) {
  const t = now / 1000, list = [];
  if (Math.hypot(focus.x - CENTER[0], focus.z - CENTER[1]) > 90) return list;
  pinkDolphin(list, t);
  bigShark(list, t);
  return list;
}
