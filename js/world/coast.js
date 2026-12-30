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
  b.put([0, 0, 0], .88, .92, 2.1, '#fbcfe8'); b.put([0, -.18, .12], .74, .6, 1.8, '#fdf2f8');
  b.put([0, .08, 1.28], .72, .74, .8, '#fbcfe8'); b.put([0, -.05, 1.78], .24, .2, .62, '#fce7f3'); // kepala digedein, lebih chubby/lucu
  b.put([0, .55, -.1], .1, .5, .44, '#f9a8d4', CONE);
  for (const s of [-1, 1]) {
    b.put([s * .34, .18, 1.5], .17, .17, .1, '#ffffff'); // mata gede & bulat biar lucu
    b.put([s * .36, .18, 1.56], .1, .1, .06, '#1f2937');
    b.put([s * .39, .22, 1.59], .035, .035, .03, '#ffffff'); // kilau mata
    b.put([s * .44, -.02, 1.3], .13, .08, .04, '#f472b6'); // pipi blush
    b.put([s * .55, -.26, .35], .6, .09, .32, '#f9a8d4');
  }
  b.put([0, beat * .14, -1.2], .42, .42, .82, '#fbcfe8'); b.put([0, beat * .36, -1.7], 1.1, .09, .4, '#f9a8d4');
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

function whaleAt(t) {
  const a = t * .045;
  return [CENTER[0] + Math.cos(a) * 60, SEA - .3 + Math.sin(t * .25) * .6, CENTER[1] + 55 + Math.sin(a) * 30];
}
function blueWhale(list, t) {
  const p = whaleAt(t), q = whaleAt(t + .3);
  const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
  const b = rig(list, p[0], p[1], p[2], orient(yaw, 0)), w = Math.sin(t * .7);
  b.put([0, -.2, .3], 2.6, 2.3, 6.8, '#3b82f6'); b.put([0, -1.1, .4], 2.1, 1.3, 6.1, '#bfdbfe');
  b.put([0, .3, 4.3], 1.5, 1.4, 1.5, '#3b82f6'); // kepala bulat besar
  b.put([0, 1.3, -.3], .18, 1.1, 1.6, '#2563eb', CONE); // sirip punggung kecil
  b.put([w * .3, -.15, -4.2], 1.3, 1.2, 2.6, '#3b82f6'); b.put([w * .5, 0, -6.2], .2, 2.6, 1.3, '#2563eb', CONE);
  for (const s of [-1, 1]) {
    b.put([s * 1.8, -.3, 1], 2.2, .22, 1, '#2563eb');
    b.put([s * .5, .55, 4.9], .14, .14, .09, '#0f172a');
  }
  b.put([0, 1.5, 4.5], .35, .35, .4, '#e0f2fe', CONE); // semburan air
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
  blueWhale(list, t);
  return list;
}

export function dolphinNear(x, z, now) {
  const p = dolphinAt(now / 1000);
  return Math.hypot(x - p[0], z - p[2]) < 15; // digedein biar gampang manggil naik, gak perlu pas-pasan nunggu lewat
}
export { dolphinAt };
