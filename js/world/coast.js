// Hewan laut hiasan di Pulau Cinta: lumba-lumba pink & hiu besar, kelihatan dari pantai/dermaga.
// Dibangun pakai rig yang sama dengan animasi renang (tubuh melengkung, bukan kotak kaku).
import { rgb, CUBE, BALL, CONE } from './engine.js';
import { rig, orient, Rz } from './swim.js';
import { FISH, MUTS } from './fishing.js';

const box = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0) => [x, y, z, sx, sy, sz, rgb(hex), 0, shape, glow];
const CENTER = [10, 74]; // dekat ujung dermaga, biar sering kelihatan dari pantai
const SEA = -4; // permukaan air laut di sini (lihat heightAt/land.js), bukan 0 — biar renangnya di air, bukan ngambang

// warna & hiasan mutasi (beku/mekar/bara/gugur/cahaya/pelangi/raksasa) — biar bentuk di tangan SAMA kayak yang ditulis di judul/ikon Tas
const RAINBOW = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
const bodyColor = (fish, muts) => (muts.map((m) => MUTS[m][2]).find(Boolean) || fish?.color || '#60a5fa');
function decorateMuts(b, size, t, muts) {
  if (muts.includes('beku')) for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.put([Math.sin(a) * .42 * size, .28 * size + (i % 2) * .07 * size, Math.cos(a) * .32 * size], .06 * size, .2 * size, .06 * size, '#e0f2fe', CONE, .8); }
  if (muts.includes('bara')) for (let i = 0; i < 6; i++) { const p = (t * 2 + i / 6) % 1; b.put([Math.sin(i * 2) * .3 * size, (.1 + p * .5) * size, Math.cos(i * 2) * .2 * size], .09 * (1 - p) * size, .14 * (1 - p) * size, .09 * (1 - p) * size, p > .5 ? '#ef4444' : '#fde047', CONE, 1); }
  if (muts.includes('mekar')) for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.put([Math.sin(a) * .42 * size, .24 * size, Math.cos(a) * .3 * size], .1 * size, .06 * size, .1 * size, '#fbcfe8'); b.put([Math.sin(a) * .42 * size, .29 * size, Math.cos(a) * .3 * size], .04 * size, .04 * size, .04 * size, '#fde047', BALL, 1); }
  if (muts.includes('gugur')) for (let i = 0; i < 5; i++) { const p = (t * .6 + i / 5) % 1; b.put([Math.sin(i * 2.4) * .4 * size, (.42 - p * .72) * size, Math.cos(i * 2.4) * .25 * size], .1 * size, .03 * size, .07 * size, i % 2 ? '#d97706' : '#b91c1c'); }
  if (muts.includes('cahaya') || muts.includes('pelangi')) for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 3; b.put([Math.cos(a) * .46 * size, Math.sin(a) * .3 * size + .1 * size, 0], .045 * size, .045 * size, .045 * size, muts.includes('pelangi') ? RAINBOW[(i + Math.floor(t * 6)) % 6] : '#fde047', BALL, 1); }
}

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

// bentuk badan beda-beda sesuai kategori asli si hewan (fish.shape), bukan disamain jadi "ikan" semua
function bodyFish(b, size, col, t) {
  b.bone([0, 0, .5 * size], [0, 0, -.35 * size], .26 * size, col);
  b.put([0, 0, .55 * size], .3 * size, .28 * size, .32 * size, col);
  for (const s of [-1, 1]) b.put([s * .14 * size, .05 * size, .68 * size], .05 * size, .05 * size, .04 * size, '#111827');
  b.put([0, .22 * size, -.1 * size], .04 * size, .2 * size, .3 * size, col, CUBE);
  const wag = Math.sin(t * 7) * .4; // masih meronta-ronta di tangan, hidup kesannya
  b.put([0, 0, -.52 * size], .06 * size, .36 * size, .3 * size, col, CUBE, 0, Rz(wag));
}
function bodySword(b, size, col, t) {
  bodyFish(b, size, col, t);
  b.put([0, 0, .95 * size], .035 * size, .035 * size, .42 * size, '#cbd5e1', CONE);
}
function bodyTurtle(b, size, col) {
  b.put([0, 0, 0], .5 * size, .24 * size, .6 * size, col, BALL);
  b.put([0, -.1 * size, 0], .46 * size, .09 * size, .56 * size, '#fde9c8', BALL);
  b.put([0, -.02 * size, .56 * size], .22 * size, .18 * size, .22 * size, col, BALL);
  for (const s of [-1, 1]) {
    b.put([s * .42 * size, -.05 * size, .18 * size], .16 * size, .06 * size, .26 * size, col, BALL);
    b.put([s * .36 * size, -.05 * size, -.32 * size], .13 * size, .06 * size, .2 * size, col, BALL);
  }
  b.put([0, -.02 * size, -.58 * size], .09 * size, .08 * size, .18 * size, col, BALL);
  for (const s of [-1, 1]) b.put([s * .08 * size, .04 * size, .66 * size], .035 * size, .035 * size, .03 * size, '#111827');
}
function bodyCrab(b, size, col, t) {
  const pinch = Math.sin(t * 6) * .2;
  b.put([0, 0, 0], .5 * size, .2 * size, .4 * size, col, BALL);
  for (const s of [-1, 1]) {
    b.put([s * .5 * size, .06 * size, .22 * size], .17 * size, .15 * size, .17 * size, col, BALL, 0, Rz(s * pinch));
    for (let i = 0; i < 3; i++) b.put([s * (.3 + i * .12) * size, -.1 * size, -.08 - i * .1 * size], .05 * size, .04 * size, .17 * size, col);
    b.put([s * .1 * size, .08 * size, .36 * size], .04 * size, .04 * size, .03 * size, '#111827');
  }
}
function bodyShrimp(b, size, col, t) {
  let prev = [0, 0, .38 * size];
  for (let i = 0; i < 5; i++) {
    const s2 = size * (1 - i * .1), p = [Math.sin(t * 5 + i) * .07 * size, Math.cos(i * .5) * .05 * size, .38 * size - i * .18 * size];
    b.bone(prev, p, .13 * s2, col); b.put(p, .14 * s2, .14 * s2, .14 * s2, col); prev = p;
  }
  b.put([0, .04 * size, .52 * size], .08 * size, .08 * size, .1 * size, col);
}
function bodyPuffer(b, size, col, t) {
  const puff = 1 + Math.sin(t * 3) * .04;
  b.put([0, 0, 0], .5 * size * puff, .48 * size * puff, .5 * size * puff, col, BALL);
  for (const a of [0, 60, 120, 180, 240, 300]) {
    const rad = (a * Math.PI) / 180;
    b.put([Math.sin(rad) * .46 * size, Math.cos(rad) * .2 * size, Math.cos(rad) * .3 * size], .05 * size, .05 * size, .17 * size, '#facc15', CONE);
  }
  for (const s of [-1, 1]) b.put([s * .18 * size, .1 * size, .42 * size], .07 * size, .07 * size, .05 * size, '#111827');
}
function bodyTentacles(b, size, col, t, legs) {
  b.put([0, .1 * size, 0], .4 * size, .42 * size, .46 * size, col, BALL);
  for (let i = 0; i < legs; i++) {
    const a = (i / legs) * Math.PI * 2, sway = Math.sin(t * 4 + i) * .18;
    b.bone([Math.sin(a) * .16 * size, -.1 * size, Math.cos(a) * .16 * size], [Math.sin(a + sway) * .42 * size, -.42 * size, Math.cos(a + sway) * .42 * size], .07 * size, col);
  }
  for (const s of [-1, 1]) b.put([s * .14 * size, .18 * size, .3 * size], .07 * size, .07 * size, .05 * size, '#111827');
}
function bodyRay(b, size, col) {
  b.put([0, 0, 0], .58 * size, .08 * size, .5 * size, col, BALL);
  b.put([0, -.02 * size, -.56 * size], .06 * size, .06 * size, .32 * size, col);
  for (const s of [-1, 1]) b.put([s * .1 * size, .03 * size, .4 * size], .04 * size, .04 * size, .03 * size, '#111827');
}
function bodyShark(b, size, col, t) {
  b.bone([0, 0, .5 * size], [0, 0, -.4 * size], .22 * size, col);
  b.put([0, .18 * size, -.05 * size], .08 * size, .22 * size, .18 * size, col, CONE);
  b.put([0, 0, -.55 * size], .05 * size, .26 * size, .22 * size, col, CUBE, 0, Rz(Math.sin(t * 6) * .3));
  for (const s of [-1, 1]) b.put([s * .1 * size, .03 * size, .4 * size], .04 * size, .04 * size, .03 * size, '#111827');
}
function bodyWhale(b, size, col, t) {
  b.put([0, 0, 0], .45 * size, .4 * size, .75 * size, col, BALL);
  b.put([0, -.08 * size, .45 * size], .22 * size, .2 * size, .22 * size, col, BALL);
  b.put([0, 0, -.7 * size], .05 * size, .3 * size, .18 * size, col, CUBE, 0, Rz(Math.sin(t * 4) * .25));
  for (const s of [-1, 1]) b.put([s * .3 * size, -.05 * size, .1 * size], .2 * size, .04 * size, .1 * size, col);
}
function bodyDragon(b, size, col, t) {
  let prev = [0, 0, .4 * size];
  for (let i = 0; i < 6; i++) {
    const p = [Math.sin(t * 2 + i * .6) * .1 * size, Math.sin(i * .8) * .08 * size, .4 * size - i * .18 * size];
    b.bone(prev, p, .12 * size, col); b.put(p, .13 * size, .13 * size, .13 * size, col); prev = p;
  }
  for (const s of [-1, 1]) b.put([s * .22 * size, .15 * size, .1 * size], .02 * size, .18 * size, .14 * size, col, CONE);
  b.put([0, .05 * size, .5 * size], .09 * size, .09 * size, .12 * size, col);
}
const BODIES = {
  shrimp: bodyShrimp, puffer: bodyPuffer, crab: bodyCrab, turtle: bodyTurtle, sword: bodySword, whale: bodyWhale, dragon: bodyDragon,
  squid: (b, size, col, t) => bodyTentacles(b, size, col, t, 2), octopus: (b, size, col, t) => bodyTentacles(b, size, col, t, 8),
  ray: (b, size, col) => bodyRay(b, size, col), shark: bodyShark,
};

// ikan yang baru ditangkap, dipegang di tangan sebentar (bentuknya ngikutin spesies aslinya, bukan disamain semua)
export function heldFishBoxes(holder, groundY, now) {
  const hold = holder.hold;
  if (!hold || (!hold.pinned && Date.now() > hold.until)) return [];
  const t = now / 1000, r = holder.r || 0;
  const hx = holder.x + Math.sin(r) * .55 + Math.cos(r) * .4, hz = holder.z + Math.cos(r) * .55 - Math.sin(r) * .4;
  const hy = groundY + 1.15 + Math.sin(t * 2) * .03;
  const size = Math.max(.55, Math.min(1.5, .5 + hold.kg / 6));
  const list = [];
  const b = rig(list, hx, hy, hz, orient(r + Math.PI / 2, .25, Math.sin(t * 6) * .12));
  const fish = FISH.find((f) => f.id === hold.id);
  const muts = hold.m || [];
  const col = bodyColor(fish, muts);
  const build = BODIES[fish?.shape] || bodyFish;
  build(b, size, col, t);
  decorateMuts(b, size, t, muts);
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
