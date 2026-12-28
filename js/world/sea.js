// Dunia Bawah Laut: menyelam berdua, mutiara, lumba-lumba, penyu, kapal karam.
import { db, ref, onSnapshot, setDoc, runTransaction } from '../core/firebase.js';
import { h, toast } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { createEngine, bake, rgb, CUBE, BALL, TUBE, CONE } from './engine.js';
import { lookNumber, sitBoxes } from './scene.js';
import { KHAI, khaiId, khaiActive } from './khai.js';
import { swimmer, rig, orient, Rx } from './swim.js';
import { createWorldChat } from './worldchat.js';
import { sfx, ambience, soundStart, soundStop, soundOn, toggleSound } from './sound.js';

const TOP = 15, R = 58;
const floorY = (x, z) => Math.sin(x * .11) * 1.1 + Math.cos(z * .09) * 1.2 + Math.sin((x + z) * .23) * .35;
const hash = (i) => { const n = Math.sin(i * 127.1) * 43758.5453; return n - Math.floor(n); };
const box = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0, ry = 0, m) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow, 0, m];
const GARDEN = [0, -32], SHIP = [-30, -18], ARCH = [28, -14];
const CLAMS = [[8, -6], [-14, 8], [-26, -30], [18, 22], [36, -8], [-38, 6], [2, 36], [24, -36], [-8, -46], [44, 18]];
// tempat duduk: di kerang taman hati, dan di puncak lengkung batu untuk melihat pemandangan
const SPOTS = [
  { x: GARDEN[0], z: GARDEN[1] + .5, y: () => floorY(...GARDEN) + .8, gap: 1.5, name: '🐚 Duduk di kerang' },
  { x: ARCH[0], z: ARCH[1], y: () => floorY(...ARCH) + 7.05, gap: .65, name: '🌄 Duduk lihat pemandangan' },
];
const side = (i, two) => ({ x: SPOTS[i].x + (two ? SPOTS[i].gap : -SPOTS[i].gap), y: SPOTS[i].y(), z: SPOTS[i].z, r: 0 });
const CORAL = ['#fb7185', '#f97316', '#c084fc', '#f472b6', '#facc15', '#22d3ee', '#ef4444'];

// ---------- pemandangan diam (sekali dikirim ke GPU) ----------
let still;
function scenery() {
  if (still) return still;
  const sand = [], items = [], add = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0, ry = 0) => items.push(box(x, y, z, sx, sy, sz, hex, shape, glow, ry));
  const on = (x, z, up) => floorY(x, z) + up;
  const N = 56, step = 150 / N, pt = (i, j) => { const x = -75 + i * step, z = -75 + j * step; return [x, floorY(x, z), z]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const col = rgb(hash(i * 61 + j) < .25 ? '#dfcb93' : hash(i + j * 77) < .5 ? '#e6d4a0' : '#e3d09b');
    for (const tri of [[pt(i, j), pt(i, j + 1), pt(i + 1, j + 1)], [pt(i, j), pt(i + 1, j + 1), pt(i + 1, j)]]) {
      const [a, b, c] = tri, u = b.map((v, k) => v - a[k]), v = c.map((n, k) => n - a[k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
      for (const p of tri) sand.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col);
    }
  }
  const clear = (x, z) => CLAMS.every(([a, b]) => Math.hypot(x - a, z - b) > 2.6) && Math.hypot(x - GARDEN[0], z - GARDEN[1]) > 7 && Math.hypot(x, z) > 4;
  for (let i = 0; i < 230; i++) { // batu dan karang
    const a = hash(i) * 6.283, d = 5 + Math.sqrt(hash(i + 500)) * (R - 4), x = Math.cos(a) * d, z = Math.sin(a) * d, col = CORAL[i % CORAL.length], s = .6 + hash(i + 9) * .9;
    if (!clear(x, z)) continue;
    const kind = i % 6;
    if (kind === 0) add(x, on(x, z, .3 * s), z, 2.2 * s, 1.2 * s, 1.8 * s, i % 4 ? '#7c8798' : '#94a3b8');
    else if (kind === 1) { add(x, on(x, z, .55 * s), z, 1.5 * s, 1.2 * s, 1.5 * s, col); for (let k = 0; k < 6; k++) add(x + Math.cos(k) * .6 * s, on(x, z, .8 * s), z + Math.sin(k) * .6 * s, .4 * s, .4 * s, .4 * s, col); }
    else if (kind === 2) for (let k = 0; k < 5; k++) { // karang cabang
      const bx = x + Math.cos(k * 1.26) * .5 * s, bz = z + Math.sin(k * 1.26) * .5 * s, ht = (1 + hash(i * 7 + k) * 1.4) * s;
      add(bx, on(x, z, ht / 2), bz, .26 * s, ht, .26 * s, col, TUBE); add(bx, on(x, z, ht), bz, .4 * s, .4 * s, .4 * s, col, BALL, .25);
    } else if (kind === 3) { add(x, on(x, z, 1.1 * s), z, 2.4 * s, 2.2 * s, .24, col, BALL, 0, a); add(x, on(x, z, .3), z, .3, .8, .3, col, TUBE); }
    else if (kind === 4) for (let k = 0; k < 5; k++) add(x + Math.cos(k * 1.256) * .34, on(x, z, .12), z + Math.sin(k * 1.256) * .34, .62, .16, .22, '#f97316', BALL, .15, -k * 1.256);
    else add(x, on(x, z, .14), z, .5, .3, .42, '#fbcfe8');
  }
  { // kapal karam
    const [x, z] = SHIP, y = on(x, z, 1);
    for (let i = -6; i <= 6; i++) {
      const w = 5.4 - Math.abs(i) * Math.abs(i) * .1;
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
  { // taman hati dari karang dan kerang raksasa
    const [x, z] = GARDEN;
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * 6.283, hx = 16 * Math.sin(a) ** 3 * .32, hz = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .32;
      add(x + hx, on(x + hx, z + hz, .4), z + hz, .8, .8, .8, i % 2 ? '#f472b6' : '#fb7185', BALL, .45);
    }
    for (let k = -4; k <= 4; k++) add(x + Math.sin(k * .34) * 2.3, on(x, z, 1.2 + Math.cos(k * .34) * .9), z - 1.6, .9, 2.4, .35, k % 2 ? '#f9a8d4' : '#fbcfe8', BALL, .2, k * .12);
    add(x, on(x, z, .35), z, 4.6, .7, 3, '#fbcfe8'); add(x, on(x, z, 1.1), z, 1.3, 1.3, 1.3, '#ffffff', BALL, .85);
  }
  CLAMS.forEach(([x, z]) => { add(x, on(x, z, .2), z, 1.7, .45, 1.4, '#a78bfa'); add(x, on(x, z, .75), z - .65, 1.7, 1.1, .3, '#c4b5fd'); });
  return (still = [new Float32Array(sand), new Float32Array(bake(items))]);
}

// ---------- makhluk hidup ----------
const fishPath = (g, i, t) => {
  const a = t * (.16 + (g % 3) * .05) * (g % 2 ? 1 : -1) + g * 2 + i * .13, rad = 9 + (g % 4) * 7 + Math.sin(i * 3) * 1.4;
  return [Math.cos(a) * rad + (g % 3 - 1) * 8, 3 + (g % 5) * 1.7 + Math.sin(t * .7 + i) * .6 + Math.sin(i * 7) * .7, Math.sin(a) * rad * .8 + (g % 2 ? 6 : -8)];
};
function fish(list, p, q, size, color, fin, t, i) {
  const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), wag = Math.sin(t * 9 + i) * .45;
  const b = rig(list, p[0], p[1], p[2], orient(yaw));
  b.put([0, 0, 0], .3 * size, .52 * size, .95 * size, color);
  b.put([Math.sin(wag) * .2 * size, 0, -.58 * size], .07 * size, .46 * size, .34 * size, fin, CUBE);
  b.put([0, .3 * size, -.05], .05, .24 * size, .36 * size, fin, CUBE);
  for (const k of [-1, 1]) b.put([k * .14 * size, .08 * size, .3 * size], .09 * size, .09 * size, .09 * size, '#111827');
}
export const dolphinAt = (k, t) => { const a = t * .17 + k * .5; return [Math.cos(a) * (22 + k * 3), 7.5 + Math.sin(t * .8 + k * 2) * 2.2, Math.sin(a) * (22 + k * 3)]; };
function dolphin(list, k, t) {
  const p = dolphinAt(k, t), q = dolphinAt(k, t + .15), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), pitch = Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]));
  const b = rig(list, p[0], p[1], p[2], orient(yaw, pitch)), beat = Math.sin(t * 5 + k);
  b.put([0, 0, 0], 1, 1.05, 2.6, '#60a5fa'); b.put([0, -.22, .15], .86, .7, 2.2, '#e0f2fe');
  b.put([0, .05, 1.35], .7, .72, .8, '#60a5fa'); b.put([0, -.1, 1.85], .24, .2, .7, '#93c5fd');
  b.put([0, .68, -.1], .12, .66, .55, '#3b82f6', CONE);
  for (const s of [-1, 1]) { b.put([s * .34, .14, 1.55], .13, .13, .13, '#0f172a'); b.put([s * .62, -.3, .4], .7, .1, .36, '#3b82f6'); }
  b.put([0, beat * .16, -1.45], .5, .5, 1, '#60a5fa'); b.put([0, beat * .4, -2.05], 1.3, .1, .48, '#3b82f6', BALL, 0, Rx(beat * .45));
}
function turtle(list, t) {
  const at = (s) => { const a = -s * .06; return [Math.cos(a) * 14 + 6, 4 + Math.sin(s * .3) * 1.4, Math.sin(a) * 14 - 8]; };
  const p = at(t), q = at(t + .4), b = rig(list, p[0], p[1], p[2], orient(Math.atan2(q[0] - p[0], q[2] - p[2]))), f = Math.sin(t * 2);
  b.put([0, .1, 0], 1.9, .9, 2.2, '#15803d'); b.put([0, .4, 0], 1.2, .55, 1.5, '#4ade80'); b.put([0, -.2, 0], 1.6, .4, 1.9, '#fef08a');
  b.put([0, .1, 1.35], .66, .6, .8, '#86efac'); for (const s of [-1, 1]) { b.put([s * .24, .24, 1.62], .12, .14, .1, '#111827'); b.put([s * 1.25, f * .4, .55], 1.3, .16, .55, '#86efac'); b.put([s * .85, -f * .15, -.95], .7, .14, .45, '#86efac'); }
}
function whale(list, t) {
  const a = t * .025, x = Math.cos(a) * 44, z = Math.sin(a) * 44, b = rig(list, x, 12 + Math.sin(t * .2), z, orient(Math.atan2(-Math.sin(a), Math.cos(a)))), beat = Math.sin(t * .9);
  b.put([0, 0, 0], 4.6, 4, 11, '#475569'); b.put([0, -1, .6], 4, 2.6, 9.4, '#cbd5e1'); b.put([0, beat * .5, -6.4], 2, 1.8, 3.4, '#475569');
  b.put([0, beat * 1.1, -8.4], 5.4, .35, 1.6, '#334155');
  for (const s of [-1, 1]) { b.put([s * 2.3, .1, 3.6], .4, .4, .4, '#0f172a'); b.put([s * 3, -1.3, 1], 2.8, .3, 1.2, '#334155'); }
}
function life(list, t, eye) {
  const near = (x, z, d) => Math.hypot(x - eye[0], z - eye[2]) < d;
  for (let g = 0; g < 9; g++) {
    const col = ['#f97316', '#facc15', '#38bdf8', '#f472b6', '#a3e635'][g % 5];
    for (let i = 0; i < 7; i++) { const p = fishPath(g, i * 2.3, t); if (near(p[0], p[2], 34)) fish(list, p, fishPath(g, i * 2.3, t + .2), .6 + (i % 3) * .14, col, g % 2 ? '#ffffff' : '#fb7185', t, i); }
  }
  for (let i = 0; i < 90; i++) { // rumput laut bergoyang
    const a = hash(i + 40) * 6.283, d = 6 + hash(i + 80) * (R - 8), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!near(x, z, 30)) continue;
    let from = [0, 0, 0];
    const b = rig(list, x, floorY(x, z), z, orient(a)), col = i % 3 ? '#22c55e' : '#15803d';
    for (let k = 1; k <= 4; k++) { const to = [Math.sin(t * 1.3 + i + k * .7) * .16 * k, k * (.55 + hash(i) * .25), Math.cos(t * 1.1 + i + k) * .08 * k]; b.bone(from, to, .24 - k * .035, col); b.put(to, .34, .14, .2, '#4ade80'); from = to; }
  }
  for (let i = 0; i < 9; i++) { // ubur-ubur menyala
    const x = Math.cos(i * 2.4) * (10 + i * 4), z = Math.sin(i * 2.4) * (10 + i * 4), y = 6 + (i % 4) * 1.6 + Math.sin(t * .6 + i) * 1.2, pulse = 1 + Math.sin(t * 2.4 + i) * .14;
    if (!near(x, z, 34)) continue;
    const col = i % 2 ? '#f0abfc' : '#a5f3fc';
    list.push(box(x, y, z, 1.4 * pulse, .9 / pulse, 1.4 * pulse, col, BALL, .75), box(x, y + .15, z, .8, .5, .8, '#ffffff', BALL, .9));
    for (let k = 0; k < 5; k++) for (let j = 1; j <= 4; j++) list.push(box(x + Math.cos(k * 1.26) * .45 + Math.sin(t * 2 - j + k) * .09 * j, y - .3 - j * .34, z + Math.sin(k * 1.26) * .45, .1, .28, .1, col, BALL, .6));
  }
  for (let v = 0; v < 8; v++) { // sumber gelembung
    const x = Math.cos(v * 2.1) * (12 + v * 5), z = Math.sin(v * 2.1) * (12 + v * 5);
    if (near(x, z, 28)) for (let i = 0; i < 7; i++) { const p = (t * .22 + i / 7 + v * .3) % 1, s = .16 + p * .2; list.push(box(x + Math.sin(t * 3 + i) * .25, floorY(x, z) + p * 11, z, s, s, s, '#e0f2fe', BALL, .8)); }
  }
  for (let i = 0; i < 40; i++) { // kilau permukaan air
    const x = eye[0] + (hash(i) - .5) * 40, z = eye[2] + (hash(i + 7) - .5) * 40;
    list.push(box(x + Math.sin(t + i) * 1.5, TOP + 1.2, z + Math.cos(t * .8 + i) * 1.5, 2.2 + Math.sin(t * 2 + i), .05, .5, '#e0f7ff', BALL, .85, i));
  }
  // perahu dan tali jangkar (tempat naik)
  list.push(box(0, TOP + .7, 0, 3, 1.2, 5.6, '#b45309'), box(0, TOP + 1.3, 0, 2.4, .3, 4.6, '#fde68a', CUBE));
  for (let y = 1; y < TOP; y += 1) list.push(box(Math.sin(y * .4 + t) * .12, floorY(0, 0) + y, 0, .12, 1.05, .12, '#d6d3d1', TUBE));
  turtle(list, t); whale(list, t); dolphin(list, 0, t); dolphin(list, 1, t);
}

export function openSea(back) {
  const me = S.user.uid, partner = S.partnerId, second = S.room.memberIds[1] === me, shift = second ? 1.4 : -1.4;
  const canvas = h('canvas'), stick = h('div.w-stick', {}, h('i')), actions = h('div.w-actions'), note = h('div.w-note'), coins = h('b.w-coins'), where = h('div.sea-where');
  const tags = [h('span.w-tag'), h('span.w-tag')], khaiTags = SPOTS.map(() => h('span.w-tag', {}, KHAI)), talkBox = createWorldChat();
  const hold = { up: false, down: false };
  const pad = (key, icon) => {
    const b = h(`button.sea-pad.${key}`, { 'aria-label': key === 'up' ? 'Naik' : 'Turun' }, icon);
    b.onpointerdown = (e) => { b.setPointerCapture?.(e.pointerId); hold[key] = true; };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { hold[key] = false; };
    return b;
  };
  const root = h('div.viewer.world.sea', {}, canvas, h('div.sea-rays'), ...tags, ...khaiTags, stick, actions, note, where, pad('up', '▲'), pad('down', '▼'),
    h('div.w-top', {}, h('button.icon', { 'aria-label': 'Tutup', onclick: close }, '✕'), coins, talkBox.button,
      h('button.icon', { 'aria-label': 'Suara', onclick: (e) => { e.currentTarget.textContent = toggleSound() ? '🔊' : '🔇'; } }, soundOn() ? '🔊' : '🔇')), talkBox.panel);
  document.body.append(root);
  Promise.resolve(document.documentElement.requestFullscreen?.()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  const leaveFull = () => {
    try { screen.orientation?.unlock?.(); } catch { /* tidak didukung */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  const engine = createEngine(canvas);
  if (!engine) { leaveFull(); root.remove(); toast('HP ini tidak mendukung 3D (WebGL).', 'error'); return back?.(); }
  soundStart(); sfx('cebur');
  root.addEventListener('pointerdown', soundStart);

  const mine = { x: shift, y: TOP - 1.5, z: 3, yaw: Math.PI, pitch: .9, roll: 0, amp: 0, phase: 0, kick: 0, vx: 0, vy: -4, vz: 0 };
  const her = { x: 0, y: 6, z: 0, yaw: 0, pitch: 1.3, roll: 0, amp: 0, phase: .3, kick: 1, seen: 0, to: null, hug: 0, ride: -1 };
  let sat = -1, cam = 0, tilt = .28, raf = 0, last = 0, sentAt = 0, sent = '', stamp, state = { coins: 0, look: {} }, ride = null, hugAt = 0, actKey = '', bubbleAt = 0, busy = false, closed = false;
  const bubbles = [];
  const day = () => new Date().toLocaleDateString('sv');
  const got = () => (state.sea?.day === day() ? state.sea.got || [] : []);

  const offs = [
    onSnapshot(ref('games', 'world'), (s) => { state = { coins: 0, look: {}, ...s.data() }; coins.textContent = `🪙 ${state.coins}  🦪 ${got().length}/${CLAMS.length}`; }),
    onSnapshot(ref('games', `sea_${partner}`), (s) => {
      const p = s.data();
      if (!p || p.at === stamp) return;
      const fresh = stamp !== undefined || Date.now() - p.at < 12000;
      stamp = p.at;
      if (!fresh || p.gone) { her.seen = 0; her.to = null; return; }
      if (!her.seen) { Object.assign(her, { x: p.x, y: p.y, z: p.z }); toast(`🤿 ${nameOf(partner)} ikut menyelam!`); }
      her.seen = Date.now(); her.to = p;
    }),
  ];

  // ---------- kontrol ----------
  const move = { x: 0, y: 0 };
  let stickId = null, dragId = null, from = null;
  const drag = (e) => {
    const r = stick.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.max(1, Math.hypot(dx, dy));
    move.x = dx / l; move.y = dy / l; stick.firstChild.style.transform = `translate(${move.x * 30}px,${move.y * 30}px)`;
  };
  const loose = () => { stickId = null; move.x = move.y = 0; stick.firstChild.style.transform = ''; };
  stick.onpointerdown = (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); drag(e); };
  stick.onpointermove = (e) => { if (e.pointerId === stickId) drag(e); };
  stick.onpointerup = stick.onpointercancel = loose;
  canvas.onpointerdown = (e) => { dragId = e.pointerId; from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== dragId) return;
    cam -= (e.clientX - from[0]) * .007; tilt = Math.max(-.5, Math.min(.9, tilt + (e.clientY - from[1]) * .005)); from = [e.clientX, e.clientY];
  };
  canvas.onpointerup = canvas.onpointercancel = () => { dragId = null; };
  const keys = {};
  const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  const key = (e) => {
    const down = e.type === 'keydown';
    if (down && (typing() || e.ctrlKey || e.metaKey)) return;
    if (/^(Key[WASDQE]|Arrow|Space|Shift)/.test(e.code)) { keys[e.code] = down; if (down) e.preventDefault(); } else if (down && e.code === 'KeyC') { e.preventDefault(); talkBox.toggle(true); talkBox.panel.querySelector('input').focus(); }
  };
  const lift = () => { for (const k in keys) keys[k] = false; };
  addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', lift);

  // ---------- aksi ----------
  const change = (fn) => runTransaction(db, async (tx) => {
    const s = { ...(await tx.get(ref('games', 'world'))).data() };
    const message = fn(s);
    if (!message) return null;
    tx.set(ref('games', 'world'), s);
    return message;
  }).then((m) => m && toast(m)).catch(() => {}).finally(() => { busy = false; });
  const herOnline = () => Date.now() - her.seen < 15000;
  const apart = () => Math.hypot(mine.x - her.x, mine.y - her.y, mine.z - her.z);
  function hearts(list, x, y, z, since) {
    const age = (performance.now() - since) / 1000;
    if (age > 3) return;
    for (let i = 0; i < 9; i++) {
      const p = (age * .55 + i / 9) % 1, s = .3 * (1 - p * .6), hx = x + Math.sin(i * 2.2) * p * 1.6, hy = y + .6 + p * 2.6, hz = z + Math.cos(i * 2.2) * p * 1.6;
      list.push(box(hx - s * .3, hy, hz, s * .7, s * .7, s * .4, '#fb7185', BALL, 1), box(hx + s * .3, hy, hz, s * .7, s * .7, s * .4, '#fb7185', BALL, 1), box(hx, hy - s * .34, hz, s * .6, s * .7, s * .35, '#fb7185', BALL, 1));
    }
  }
  function options() {
    const list = [];
    if (ride) return [['✋ Lepas sirip', () => { ride = null; }]];
    if (sat >= 0) return [['🏊 Berenang lagi', () => { sat = -1; mine.y += 1; sent = ''; sentAt = 0; }]];
    SPOTS.forEach((p, i) => { if (Math.hypot(mine.x - p.x, mine.y - p.y() - .5, mine.z - p.z) < 4.6) list.push([p.name, () => { sat = i; mine.vx = mine.vy = mine.vz = 0; cam = i ? Math.PI : 0; tilt = .2; sent = ''; sentAt = 0; sfx('klik'); }]); });
    for (const k of [0, 1]) { const p = dolphinAt(k, Date.now() / 1000); if (Math.hypot(mine.x - p[0], mine.y - p[1], mine.z - p[2]) < 5.5) { list.push(['🐬 Pegang sirip', () => { ride = { k, until: Date.now() + 25000 }; sfx('lumba'); }]); break; } }
    if (herOnline() && apart() < 3.6) list.push(['🤗 Peluk', () => { hugAt = performance.now(); sentAt = 0; sent = ''; sfx('peluk'); navigator.vibrate?.(100); }]);
    if (mine.y > TOP - 3 && Math.hypot(mine.x, mine.z) < 5) list.push(['⛵ Naik ke perahu', close]);
    return list;
  }
  function rewards() {
    const i = CLAMS.findIndex(([x, z], n) => !got().includes(n) && Math.hypot(mine.x - x, mine.z - z) < 1.6 && mine.y < floorY(x, z) + 3);
    if (i >= 0 && !busy) {
      busy = true; sfx('langka');
      change((s) => {
        const ids = s.sea?.day === day() ? s.sea.got || [] : [];
        if (ids.includes(i)) return null;
        s.sea = { ...(s.sea?.day === day() ? s.sea : {}), day: day(), got: [...ids, i] };
        s.coins = (s.coins || 0) + 3;
        return '🦪 Dapat mutiara! +3 koin';
      });
    }
    const [gx, gz] = GARDEN, inGarden = (p) => Math.hypot(p.x - gx, p.z - gz) < 6 && p.y < 7;
    if (!busy && herOnline() && inGarden(mine) && inGarden(her) && !(state.sea?.day === day() && state.sea.date)) {
      busy = true; hugAt = performance.now(); sfx('hadiah');
      change((s) => {
        if (s.sea?.day === day() && s.sea.date) return null;
        s.sea = { got: [], ...(s.sea?.day === day() ? s.sea : {}), day: day(), date: true };
        s.coins = (s.coins || 0) + 15;
        return '💞 Momen berdua di taman hati! +15 koin';
      });
    }
  }

  // ---------- jalan ----------
  const angle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function animate(s, speed, climb, dt) {
    const want = Math.min(1, speed / 3.2);
    s.amp += (want - s.amp) * Math.min(1, dt * 3);
    s.phase = (s.phase + dt * (.45 + .3 * s.amp) * Math.min(1, s.amp * 2.5)) % 1;
    s.kick += dt * (2.2 + 5.5 * s.amp);
    const flat = Math.atan2(climb, Math.max(speed, 1.5)) * .85;
    const goal = speed > .7 || Math.abs(climb) > 1.5 ? Math.max(-1, Math.min(1.1, flat)) : 1.3; // diam = tegak
    s.pitch += (goal - s.pitch) * Math.min(1, dt * 3.2);
  }
  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const t = Date.now() / 1000;
    const press = (...c) => (c.some((k) => keys[k]) ? 1 : 0);
    const ix = move.x + press('KeyD', 'ArrowRight') - press('KeyA', 'ArrowLeft'), iy = move.y + press('KeyS', 'ArrowDown') - press('KeyW', 'ArrowUp');
    const iv = (hold.up || press('Space', 'KeyE') ? 1 : 0) - (hold.down || press('ShiftLeft', 'ShiftRight', 'KeyQ') ? 1 : 0);
    const len = Math.max(1, Math.hypot(ix, iy));
    const wx = (ix * Math.cos(cam) + iy * Math.sin(cam)) / len, wz = (-ix * Math.sin(cam) + iy * Math.cos(cam)) / len;
    const push = .75 + .5 * Math.max(0, Math.sin(mine.phase * Math.PI * 2 - 1.6)); // dorongan tiap kayuhan
    const ease = Math.min(1, dt * 2.4); // meluncur seperti di air
    mine.vx += (wx * 5.2 * push - mine.vx) * ease; mine.vz += (wz * 5.2 * push - mine.vz) * ease; mine.vy += (iv * 3.6 - mine.vy) * ease;
    const yawBefore = mine.yaw;
    if (sat >= 0 && (Math.hypot(wx, wz) > .4 || iv)) { sat = -1; mine.y += 1; }
    if (ride && t * 1000 > ride.until) ride = null;
    if (sat >= 0) {
      const p = side(sat, second);
      Object.assign(mine, { x: p.x, y: p.y, z: p.z, yaw: 0, amp: 0 });
    } else if (ride) {
      const p = dolphinAt(ride.k, t), q = dolphinAt(ride.k, t + .15), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
      const k = Math.min(1, dt * 6), tx = p[0] - Math.sin(yaw) * .4, tz = p[2] - Math.cos(yaw) * .4;
      mine.x += (tx - mine.x) * k; mine.y += (p[1] + 1.05 - mine.y) * k; mine.z += (tz - mine.z) * k;
      mine.yaw = angle(mine.yaw, yaw, k); mine.pitch += (0 - mine.pitch) * k; mine.amp += (.25 - mine.amp) * k; mine.kick += dt * 4; mine.phase = 0;
      cam = angle(cam, yaw + Math.PI, dt * 1.5);
    } else {
      mine.x += mine.vx * dt; mine.y += mine.vy * dt; mine.z += mine.vz * dt;
      const d = Math.hypot(mine.x, mine.z);
      if (d > R) { mine.x *= R / d; mine.z *= R / d; }
      const low = floorY(mine.x, mine.z) + 1.1;
      if (mine.y < low) { mine.y = low; mine.vy = Math.max(0, mine.vy); }
      if (mine.y > TOP - .4) { mine.y = TOP - .4; mine.vy = Math.min(0, mine.vy); }
      const speed = Math.hypot(mine.vx, mine.vz), trying = Math.hypot(wx, wz) > .15;
      if (trying) mine.yaw = angle(mine.yaw, Math.atan2(wx, wz), Math.min(1, dt * 4.5));
      animate(mine, trying ? Math.max(speed, 2) : speed * .4, trying || iv ? mine.vy : 0, dt);
      // kamera pelan-pelan mengikuti arah renang
      if (trying && dragId === null && iy < .3) cam = angle(cam, mine.yaw + Math.PI, dt * .7 * Math.abs(wx * Math.cos(cam) - wz * Math.sin(cam)));
    }
    const spin = Math.atan2(Math.sin(mine.yaw - yawBefore), Math.cos(mine.yaw - yawBefore)) / dt;
    mine.roll += (Math.max(-.5, Math.min(.5, -spin * .2)) * mine.amp - mine.roll) * Math.min(1, dt * 4); // miring saat belok

    if (her.to) {
      const p = her.to, k = Math.min(1, dt * 5), bx = her.x, by = her.y, bz = her.z, byaw = her.yaw;
      her.x += (p.x - her.x) * k; her.y += (p.y - her.y) * k; her.z += (p.z - her.z) * k; her.yaw = angle(her.yaw, p.r, k);
      animate(her, p.m ? Math.max(2.5, Math.hypot(her.x - bx, her.z - bz) / dt) : 0, p.m ? (her.y - by) / dt : 0, dt);
      her.roll += (Math.max(-.5, Math.min(.5, -(her.yaw - byaw) / dt * .2)) - her.roll) * k;
      if (p.hug && p.hug !== her.hug) { if (her.hug || Date.now() - p.hug < 4000) { her.hugAt = performance.now(); sfx('peluk'); } her.hug = p.hug; }
    }

    if (now - sentAt > 180) {
      const data = { x: +mine.x.toFixed(1), y: +mine.y.toFixed(1), z: +mine.z.toFixed(1), r: +mine.yaw.toFixed(2), m: mine.amp > .25, sit: sat, hug: hugAt ? Math.round(Date.now() - (performance.now() - hugAt)) : 0 };
      const text = `${data.x},${data.y},${data.z},${data.r},${data.m},${sat},${hugAt}`;
      if (text !== sent || now - sentAt > 5000) { sent = text; sentAt = now; setDoc(ref('games', `sea_${me}`), { ...data, at: Date.now() }).catch(() => {}); }
    }

    rewards();
    const opts = options(), sig = opts.map((o) => o[0]).join();
    if (sig !== actKey) { actKey = sig; actions.replaceChildren(...opts.map(([text, run]) => h('button.primary', { onclick: run }, text))); }

    // ---------- gambar ----------
    const flatD = Math.cos(tilt) * 6.4;
    const eye = [mine.x + Math.sin(cam) * flatD, mine.y + 1 + Math.sin(tilt) * 6.4, mine.z + Math.cos(cam) * flatD];
    eye[1] = Math.max(floorY(eye[0], eye[2]) + .8, Math.min(TOP + .6, eye[1]));
    const list = [];
    life(list, t, eye);
    CLAMS.forEach(([x, z], i) => { if (!got().includes(i)) list.push(box(x, floorY(x, z) + .66 + Math.sin(t * 2 + i) * .05, z, .6, .6, .6, '#ffffff', BALL, .9), box(x, floorY(x, z) + 1.6 + Math.sin(t * 3 + i) * .2, z, .12, .12, .12, '#fef08a', BALL, 1)); });
    const look = (id, i) => ({ shirt: lookNumber(state.look?.[id], 'shirt', i), hair: lookNumber(state.look?.[id], 'hair', i), boy: !(state.look?.[id]?.gender ?? i) });
    const hugging = hugAt && performance.now() - hugAt < 2500;
    const sitting = (p, id, two) => list.push(...sitBoxes({ x: p.x, z: p.z, r: 0 }, state.look?.[id], two, Date.now(), p.y));
    const herSat = herOnline() && her.to?.sit >= 0 ? her.to.sit : -1;
    if (sat >= 0) sitting(side(sat, second), me, second); else swimmer(list, mine, look(me, Number(second)), now, ride ? 'ride' : hugging ? 'hug' : '');
    if (herSat >= 0) sitting(side(herSat, !second), partner, !second); else if (herOnline()) swimmer(list, her, look(partner, Number(!second)), now, her.hugAt && performance.now() - her.hugAt < 2500 ? 'hug' : '');
    // Khai yang duduk menemani
    const kid = khaiId(state), kTwo = S.room.memberIds[1] === kid;
    const statues = SPOTS.map((_, i) => {
      const p = side(i, kTwo);
      const shown = khaiActive() && kid !== me && !herOnline();
      if (shown) sitting(p, kid, kTwo);
      return shown ? p : null;
    });
    if (hugAt) hearts(list, mine.x, mine.y, mine.z, hugAt);
    if (her.hugAt && herOnline()) hearts(list, her.x, her.y, her.z, her.hugAt);
    // gelembung napas
    if (now - bubbleAt > 900) {
      bubbleAt = now;
      for (const s of [mine, ...(herOnline() ? [her] : [])]) for (let i = 0; i < 4; i++) bubbles.push({ x: s.x + Math.sin(s.yaw) * 1.1 * Math.cos(s.pitch), y: s.y + 1.1 * Math.sin(s.pitch) + .2, z: s.z + Math.cos(s.yaw) * 1.1 * Math.cos(s.pitch), born: now + i * 90, s: .08 + hash(i + now) * .12 });
    }
    while (bubbles.length && now - bubbles[0].born > 2200) bubbles.shift();
    for (const b of bubbles) { const age = (now - b.born) / 1000; if (age > 0) list.push(box(b.x + Math.sin(age * 7 + b.s * 90) * .14, b.y + age * 1.7, b.z, b.s, b.s, b.s, '#e0f2fe', BALL, .85)); }

    const night = new Date().getHours() >= 18 || new Date().getHours() < 6;
    const clearView = list.filter((b) => !(b[9] > .5 && Math.hypot(b[0] - eye[0], b[1] - eye[1], b[2] - eye[2]) < 3.2));
    engine.render(clearView, eye, [mine.x, mine.y + .5, mine.z], night
      ? { fog: rgb('#06204a'), sun: [.3, .42, .66], amb: [.4, .46, .66] }
      : { fog: rgb('#0b6fa8'), sun: [.55, .68, .7], amb: [.52, .66, .76] }, scenery());
    root.classList.toggle('night', night);

    [[mine, me], [her, partner]].forEach(([s, id], i) => {
      const shown = i === 0 || herOnline();
      const p = shown && engine.project(s.x, s.y + 1.7, s.z);
      tags[i].hidden = !p;
      if (!p) return;
      const said = talkBox.say(id);
      tags[i].textContent = said || (i === 0 ? 'Kamu' : nameOf(partner));
      tags[i].classList.toggle('say', !!said);
      tags[i].style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`;
    });
    statues.forEach((p, i) => {
      const xy = p && Math.hypot(p.x - mine.x, p.z - mine.z) < 24 && engine.project(p.x, p.y + 2, p.z);
      khaiTags[i].hidden = !xy;
      if (xy) khaiTags[i].style.transform = `translate(${xy[0]}px,${xy[1]}px) translate(-50%,-100%)`;
    });
    if (herOnline() && apart() > 9) {
      const side = Math.sin(Math.atan2(her.x - mine.x, her.z - mine.z) - cam - Math.PI);
      where.textContent = `💜 ${nameOf(partner)} ${Math.round(apart())} m ${her.y - mine.y > 3 ? '· di atas' : her.y - mine.y < -3 ? '· di bawah' : side > .35 ? '· di kiri ◀' : side < -.35 ? '· di kanan ▶' : ''}`;
    } else where.textContent = '';
    ambience({ deep: true });
    raf = requestAnimationFrame(step);
  }

  note.textContent = '🤿 Dorong tuas untuk berenang, ▲▼ naik-turun. Cari mutiara, ajak dia ke taman hati 💗';
  setTimeout(() => { note.textContent = ''; }, 7000);
  raf = requestAnimationFrame((t) => { last = t; step(t); });

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    offs.forEach((off) => off()); talkBox.destroy(); soundStop();
    removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', lift);
    setDoc(ref('games', `sea_${me}`), { gone: true, at: Date.now() }).catch(() => {});
    engine.destroy();
    leaveFull();
    root.remove();
    back?.();
  }
}
