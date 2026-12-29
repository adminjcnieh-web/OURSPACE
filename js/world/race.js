// Balap buggy 3D keliling Pulau Cinta: pasir, laut, lompatan, dan goa. Gas otomatis, cukup belok.
import { db, ref, onSnapshot, setDoc } from '../core/firebase.js';
import { h, toast } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { createEngine, rgb, CUBE, BALL, TUBE, CONE } from './engine.js';
import { LIGHTS, lookNumber, phaseOf, worldBoxes } from './scene.js';
import { heightAt, landBoxes, blocksView, farBoxes } from './land.js';
import { mountainScenery, mountainBoxes } from './mountain.js';
import { sfx, engineSound, soundStop } from './sound.js';
import { parkBoxes } from './fun.js';

const LAPS = 2, HALF = 4.5;
const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];

// ---------- lintasan: keliling Pulau Cinta (pantai -> barat -> utara lewat goa -> timur) ----------
const PTS = [];
const line = (x1, z1, x2, z2) => { const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.2); for (let i = 0; i < n; i++) PTS.push([x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n]); };
const bend = (cx, cz, from) => { for (let i = 0; i < 18; i++) { const a = from + (i / 18) * (Math.PI / 2); PTS.push([cx + 14 * Math.cos(a), cz + 14 * Math.sin(a)]); } };
// sisi selatan lewat jembatan di atas laut, supaya pantainya bebas buat santai
line(20, 76, -144, 76); bend(-144, 62, Math.PI / 2);
line(-158, 62, -158, -46); bend(-144, -46, Math.PI);
line(-144, -60, 54, -60); bend(54, -46, -Math.PI / 2);
line(68, -46, 68, 62); bend(54, 62, 0);
line(54, 76, 20, 76);
const N = PTS.length;
const DIST = PTS.reduce((list, p, i) => (i ? [...list, list[i - 1] + Math.hypot(p[0] - PTS[i - 1][0], p[1] - PTS[i - 1][1])] : [0]), []);
export const LENGTH = DIST[N - 1] + Math.hypot(PTS[0][0] - PTS[N - 1][0], PTS[0][1] - PTS[N - 1][1]);
// posisi pada jarak s, geser d ke kanan
export function at(s, d = 0) {
  const u = ((s % LENGTH) + LENGTH) % LENGTH;
  let lo = 0, hi = N - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (DIST[m] <= u) lo = m; else hi = m - 1; }
  const [ax, az] = PTS[lo], [bx, bz] = PTS[(lo + 1) % N], seg = (lo === N - 1 ? LENGTH : DIST[lo + 1]) - DIST[lo], k = (u - DIST[lo]) / seg;
  const dir = Math.atan2(bx - ax, bz - az);
  return { x: ax + (bx - ax) * k - Math.cos(dir) * d, z: az + (bz - az) * k + Math.sin(dir) * d, dir };
}
const along = (x, z) => DIST[PTS.reduce((best, q, i) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(PTS[best][0] - x, PTS[best][1] - z) ? i : best), 0)];
const CAVE = [along(-158, -6), along(-158, -44)]; // goa di sisi barat, di balik gunung
const RAMPS = [along(-158, 5), along(68, 5)];
const BOOSTS = [[LENGTH * .12, 0], [LENGTH * .46, -2.4], [LENGTH * .64, 2], [LENGTH * .8, 2.4]];
const ROCKS = [[.08, 2.5], [.17, -2.8], [.23, 1], [.37, -1.5], [.42, 2.8], [.52, 0], [.6, -2.5], [.68, 2.6], [.76, -.5], [.92, -2.6], [.96, 2]].map(([k, d]) => [LENGTH * k, d]);
const COINS = Array.from({ length: 30 }, (_, i) => [LENGTH * (.05 + i * .031), Math.sin(i * .9) * 3]);

// ---------- jalan, pagar, goa (bagian dari pulau, juga kelihatan saat jalan kaki) ----------
const still = [];
const slope = (z) => z > 36 && z < 49;
for (let i = 0, s = 0; s < LENGTH; i++, s += 1.8) {
  const p = at(s), bridge = p.z > 62.5, y = heightAt(p.x, p.z) + (bridge ? .1 : 0), thick = slope(p.z) ? 1.2 : bridge ? .35 : .08;
  if (bridge && i % 6 === 0) for (const side of [-1, 1]) { const t = at(s, side * HALF); still.push(box(t.x, -4.3, t.z, .5, 1, .5, '#78350f', TUBE)); }
  still.push(box(p.x, y + .08 - thick / 2 + (i % 2) * .008, p.z, HALF * 2 + 1.4, thick, 2.3, i % 2 ? '#b9733a' : '#c48146', CUBE, 0, p.dir));
  if (i % 2) continue;
  for (const side of [-1, 1]) {
    const e = at(s, side * (HALF + .9));
    still.push(box(e.x, heightAt(e.x, e.z) + .2, e.z, .6, .45, 1.6, (i / 2 + (side > 0)) % 2 ? '#ef4444' : '#ffffff', CUBE, 0, p.dir));
  }
}
const hash = (i) => { const n = Math.sin(i * 91.7) * 43758.5453; return n - Math.floor(n); };
for (let i = 0; i < 16; i++) {
  const s = (i * LENGTH) / 16 + 9;
  if (s > CAVE[0] - 8 && s < CAVE[1] + 8) continue;
  const p = at(s, HALF + 2.2), y = heightAt(p.x, p.z);
  still.push(box(p.x, y + 1.6, p.z, .15, 3.2, .15, '#e2e8f0', TUBE), box(p.x, y + 3, p.z, 1.4, .8, .1, ['#f43f5e', '#facc15', '#8b5cf6'][i % 3], CUBE, .3, p.dir));
}
// goa: dinding batu, atap, dan kristal menyala
for (let i = 0, s = CAVE[0]; s <= CAVE[1]; i++, s += 2.6) {
  const p = at(s);
  for (const side of [-1, 1]) {
    const w = at(s, side * (HALF + 2.8));
    still.push(box(w.x, 2.4, w.z, 4, 6.2 + hash(i + side) * 1.4, 4, i % 2 ? '#4b4453' : '#3f3a4a', BALL, 0, p.dir));
    if (i % 2 === 0) { const c = at(s, side * (HALF + .8)); still.push(box(c.x, 1.3 + hash(i * side) * 1.6, c.z, .55, 1.1, .55, ['#22d3ee', '#e879f9', '#a3e635'][i % 3], CONE, 1)); }
  }
  still.push(box(p.x, 6.4, p.z, HALF * 2 + 6, 1.4, 2.9, i % 2 ? '#3a3444' : '#453e50', CUBE, 0, p.dir));
  if (i % 3 === 1) still.push(box(p.x, 5.4, p.z, .5, .8, .5, '#fde68a', BALL, 1));
}
for (const s of CAVE) for (const d of [-7.5, -3.7, 0, 3.7, 7.5]) { const p = at(s, d); still.push(box(p.x, 8.2 - Math.abs(d) * .18, p.z, 5.6, 4, 4, '#57534e', BALL, 0, p.dir)); }
for (const s of RAMPS) { const p = at(s); for (let k = 0; k < 4; k++) { const q = at(s - 3 + k); still.push(box(q.x, .12 + k * .12, q.z, HALF * 2 - 1, .16 + k * .2, 1, k % 2 ? '#f59e0b' : '#fbbf24', CUBE, .2, p.dir)); } }
// pos balap di pantai (tempat tombol balap saat jalan kaki)
const postFrom = still.length;
for (const x of [18, 22]) still.push(box(x, -2.4, 53.5, .25, 3.2, .25, '#e2e8f0', TUBE));
still.push(box(20, -.8, 53.5, 4.4, .7, .2, '#ec4899', CUBE, .4));
for (let k = 0; k < 8; k++) still.push(box(18.25 + k * .5, -.8, 53.62, .5, .35, .05, k % 2 ? '#111827' : '#ffffff', CUBE, .3));
const post = still.slice(postFrom);
export const startPost = () => post;
// garis start/finish dan gerbang
{
  const p = at(0), y = heightAt(p.x, p.z);
  for (let k = 0; k < 9; k++) for (let j = 0; j < 2; j++) { const q = at(j - .5, -HALF + .5 + k); still.push(box(q.x, y + .12, q.z, 1, .05, 1, (k + j) % 2 ? '#111827' : '#ffffff', CUBE, .3, p.dir)); }
  for (const d of [-HALF - 1.3, HALF + 1.3]) { const q = at(0, d); still.push(box(q.x, y + 2.6, q.z, .6, 5.2, .6, '#e2e8f0', TUBE)); still[still.length - 1][10] = 1; }
  still.push(box(p.x, y + 5.2, p.z, HALF * 2 + 3.2, 1, .4, '#ec4899', CUBE, .4, p.dir));
}
export const trackBoxes = () => still;

function buggy(s, d, y, turn, color, shirt, hair, time) {
  const p = at(s, d), r = p.dir - turn, sin = Math.sin(r), cos = Math.cos(r);
  const air = y;
  y += heightAt(p.x, p.z);
  const part = (dx, py, dz, sx, sy, sz, hex, shape = CUBE, glow = 0) => box(p.x + dx * cos + dz * sin, py + y, p.z - dx * sin + dz * cos, sx, sy, sz, hex, shape, glow, r);
  const list = [
    part(0, .7, 0, 1.5, .4, 2.5, color), part(0, .92, .95, 1.2, .3, .8, color), part(0, .62, 1.4, 1.6, .24, .2, '#1f2937'),
    part(0, 1.3, -.3, .7, .7, .5, shirt), part(0, 1.9, -.25, .65, .6, .62, '#fcd5b5', BALL), part(0, 2.08, -.32, .72, .46, .7, hair, BALL),
    part(0, 1.3, .45, .55, .1, .1, '#111827'),
    part(-.66, 1.55, -.85, .1, 1.4, .1, '#e2e8f0', TUBE), part(.66, 1.55, -.85, .1, 1.4, .1, '#e2e8f0', TUBE), part(0, 2.3, -.85, 1.42, .1, .1, '#e2e8f0'),
    part(-.45, 1.05, 1.32, .26, .26, .16, '#fef9c3', BALL, 1), part(.45, 1.05, 1.32, .26, .26, .16, '#fef9c3', BALL, 1),
  ];
  for (const dx of [-.95, .95]) for (const dz of [-.9, .95]) list.push(part(dx, .48, dz, .45, .9, .9, '#111827', BALL), part(dx * 1.18, .48, dz, .12, .42, .42, '#cbd5e1', BALL));
  if (air < .1) for (let i = 0; i < 4; i++) { const k = (time / 260 + i / 4) % 1; list.push(part((i % 2 ? .8 : -.8), .2 + k * .7, -1.5 - k * 2, .5 * (1 - k), .4 * (1 - k), .5 * (1 - k), '#f5deb3', BALL, .5)); }
  return list;
}

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`;

export function openRace(back) {
  const me = S.user.uid, partner = S.partnerId, second = S.room.memberIds[1] === me;
  const canvas = h('canvas'), info = h('b.w-coins'), note = h('div.w-note'), big = h('div.r-count');
  const hold = { left: false, right: false };
  const pad = (key, label, side) => {
    const b = h(`button.r-pad.${side}`, { 'aria-label': side }, label);
    b.onpointerdown = (e) => { b.setPointerCapture?.(e.pointerId); hold[key] = true; };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { hold[key] = false; };
    return b;
  };
  const startButton = h('button.primary.r-start', { onclick: () => {
    const id = Date.now();
    setDoc(ref('games', 'race3d'), { go: { id, by: me } }, { merge: true }).catch(() => {});
    countdown();
  } }, '🏁 Mulai balapan');
  const root = h('div.viewer.world.race3d', {}, canvas, note, big, startButton, pad('left', '◀', 'left'), pad('right', '▶', 'right'),
    h('div.w-top', {}, h('button.icon', { 'aria-label': 'Tutup', onclick: close }, '✕'), info));
  document.body.append(root);
  Promise.resolve(document.documentElement.requestFullscreen?.()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  const engine = createEngine(canvas);
  const leaveFull = () => {
    try { screen.orientation?.unlock?.(); } catch { /* tidak didukung */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  if (!engine) { leaveFull(); root.remove(); return toast('HP ini tidak mendukung 3D (WebGL).', 'error'); }
  const phase = phaseOf(new Date().getHours());
  root.style.background = LIGHTS[phase].css;

  let state = 'idle', startAt = 0, began = 0, raf = 0, last = 0, sentAt = 0, goSeen = null, best = {}, look = {}, coins = 0, island = { furn: {}, plots: {} };
  const lane = second ? 2 : -2;
  const car = { s: -4, d: lane, v: 0, jump: -1, boost: 0, slow: 0, turn: 0, hit: new Set() };
  const friend = { s: -4, d: -lane, v: 0, seen: 0, run: 0 };
  const bot = { s: 1, v: 13.6 };
  note.textContent = 'Gas otomatis. Tahan ◀ ▶ untuk belok, injak panah kuning biar ngebut!';

  const offs = [
    onSnapshot(ref('games', 'race3d'), (snap) => {
      const data = snap.data() || {};
      best = data.record || {};
      const id = data.go?.id || 0;
      if (goSeen !== null && id !== goSeen && data.go.by !== me && state !== 'count' && state !== 'run') { toast(`🏁 ${nameOf(partner)} mulai balapan!`); countdown(); }
      goSeen = id;
    }),
    onSnapshot(ref('games', `race_${partner}`), (snap) => {
      const p = snap.data();
      if (!p || p.at === friend.stamp) return;
      const fresh = friend.stamp !== undefined || Date.now() - p.at < 8000;
      friend.stamp = p.at;
      if (fresh) Object.assign(friend, { s: p.s, d: p.d, v: p.v, seen: performance.now() });
    }),
    onSnapshot(ref('games', 'world'), (snap) => { island = { furn: {}, plots: {}, ...snap.data() }; look = island.look || {}; }),
  ];

  function countdown() {
    Object.assign(car, { s: -4, d: lane, v: 0, jump: -1, boost: 0, slow: 0, turn: 0 });
    car.hit = new Set(); coins = 0; bot.s = 1;
    state = 'count'; startAt = performance.now() + 3000;
    startButton.hidden = true; note.textContent = '';
  }
  function finish(now) {
    state = 'done';
    const time = Math.round(now - began), record = !best[me] || time < best[me];
    const rival = now - friend.seen < 4000 ? nameOf(partner) : 'Si Ngebut';
    const rivalS = now - friend.seen < 4000 ? friend.s : bot.s;
    big.textContent = car.s > rivalS ? '🏆 MENANG!' : `🥈 ${rival} duluan`;
    note.textContent = `Waktu ${clock(time)} · koin ${coins}${record ? ' · REKOR BARU! 🎉' : ''}`;
    if (record) setDoc(ref('games', 'race3d'), { record: { [me]: time } }, { merge: true }).catch(() => {});
    startButton.hidden = false; startButton.textContent = '🔁 Balap lagi';
  }

  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const steer = (hold.right ? 1 : 0) - (hold.left ? 1 : 0);
    car.turn += (steer * .32 - car.turn) * Math.min(1, dt * 8);
    if (state === 'count') {
      const left = Math.ceil((startAt - now) / 1000);
      big.textContent = left > 0 ? String(left) : 'GAS!';
      if (now >= startAt) { state = 'run'; began = now; setTimeout(() => { if (state === 'run') big.textContent = ''; }, 800); }
    }
    if (state === 'run' || state === 'done') {
      const running = state === 'run';
      const edge = Math.abs(car.d) > HALF - 1.05;
      car.boost -= dt; car.slow -= dt;
      const want = !running ? 0 : car.slow > 0 ? 7 : car.boost > 0 ? 27 : edge ? 13 : 18;
      car.v += (want - car.v) * Math.min(1, dt * (want > car.v ? 1.6 : 4));
      const before = car.s;
      car.s += car.v * dt;
      car.d = Math.max(-HALF + 1, Math.min(HALF - 1, car.d + steer * 9 * dt));
      bot.s += (running ? (bot.s < car.s - 25 ? 17 : bot.s > car.s + 25 ? 13 : 16.2) : 0) * dt;
      // benda di lintasan (diulang tiap putaran)
      const lap = Math.floor(before / LENGTH), passed = (s) => before < lap * LENGTH + s && car.s >= lap * LENGTH + s;
      const near = (s, d, r) => Math.abs((((car.s - s) % LENGTH) + LENGTH * 1.5) % LENGTH - LENGTH / 2) < r && Math.abs(car.d - d) < 1.5;
      if (car.jump < 0 && RAMPS.some(passed)) car.jump = 0;
      if (car.jump >= 0) { car.jump += dt; if (car.jump > .9) car.jump = -1; }
      if (car.jump < 0) {
        BOOSTS.forEach(([s, d]) => { if (near(s, d, 1.6)) car.boost = 1.1; });
        ROCKS.forEach(([s, d], i) => { if (car.slow <= -.8 && near(s, d, 1.2)) { car.slow = .7; car.v = 6; sfx('tabrak'); navigator.vibrate?.(150); } });
        COINS.forEach(([s, d], i) => { const key = `${lap}:${i}`; if (!car.hit.has(key) && near(s, d, 1.3)) { car.hit.add(key); coins++; sfx('koin'); } });
      }
      if (running && car.s >= LENGTH * LAPS) finish(now);
    }
    if ((state === 'run' || state === 'count') && now - sentAt > 500) {
      sentAt = now;
      setDoc(ref('games', `race_${me}`), { s: Math.round(car.s * 10) / 10, d: Math.round(car.d * 10) / 10, v: Math.round(car.v), at: Date.now() }).catch(() => {});
    }
    engineSound(state === 'run' ? car.v : 0);
    draw(now, dt);
    raf = requestAnimationFrame(step);
  }

  function draw(now, dt) {
    const y = car.jump >= 0 ? Math.sin((car.jump / .9) * Math.PI) * 2.2 : 0;
    const cave = car.s > 0 && ((car.s % LENGTH) > CAVE[0] - 4 && (car.s % LENGTH) < CAVE[1] + 6);
    const behind = at(car.s - 7.5, car.d * .6), ahead = at(car.s + 6, car.d * .5), me_ = at(car.s, car.d);
    const eye = [behind.x, heightAt(behind.x, behind.z) + (cave ? 3.7 : 4.6 + y * .5), behind.z];
    const target = [ahead.x, heightAt(ahead.x, ahead.z) + 1.1 + y * .5, ahead.z];
    // pemandangan pulau yang sama dengan dunia jalan kaki
    const night = phase === 'malam', focus = { x: me_.x, y: heightAt(me_.x, me_.z), z: me_.z };
    const boxes = [...worldBoxes(island, now, night, focus), ...landBoxes(now, night), ...parkBoxes(now), ...still, ...mountainBoxes(now, night, focus)]
      .filter((b) => b[1] > 7 || b[3] > 8 || b[5] > 8 || Math.hypot(b[0] - me_.x, b[2] - me_.z) < 46)
      .filter((b) => !blocksView(b, eye, focus)).concat(farBoxes(focus, night));
    const lap = Math.max(0, Math.floor(car.s / LENGTH));
    const onGround = (b, q) => { b[1] += heightAt(q.x, q.z); return b; };
    const visible = (s) => { const q = at(s); return Math.hypot(q.x - me_.x, q.z - me_.z) < 45; };
    for (const [s, d] of ROCKS) if (visible(s)) { const q = at(s, d); boxes.push(onGround(box(q.x, .55, q.z, 1.5, 1.2, 1.4, '#78716c', BALL), q), onGround(box(q.x + .4, 1, q.z, .7, .6, .7, '#a8a29e', BALL), q)); }
    for (const [s, d] of BOOSTS) if (visible(s)) for (let k = 0; k < 3; k++) { const q = at(s + k * .9 - .9, d); boxes.push(onGround(box(q.x, .16, q.z, 1.8 - k * .4, .06, .5, (Math.floor(now / 150) + k) % 3 ? '#facc15' : '#fef9c3', CUBE, 1, q.dir), q)); }
    COINS.forEach(([s, d], i) => {
      if (car.hit.has(`${lap}:${i}`) || !visible(s)) return;
      const q = at(s, d);
      boxes.push(onGround(box(q.x, 1.1, q.z, .8, .8, .18, '#fde047', BALL, .7, now / 260 + i), q));
    });
    const style = (id, i) => [lookNumber(look[id], 'shirt', i), lookNumber(look[id], 'hair', i)];
    boxes.push(...buggy(car.s, car.d, y, car.turn, second ? '#8b5cf6' : '#ec4899', ...style(me, Number(second)), now));
    const online = now - friend.seen < 4000;
    if (online) { // gerakkan halus di antara kiriman data
      friend.s += friend.v * dt;
      boxes.push(...buggy(friend.s, friend.d, 0, 0, second ? '#ec4899' : '#8b5cf6', ...style(partner, Number(!second)), now));
    }
    boxes.push(...buggy(bot.s, Math.sin(bot.s / 14) * 2.8, 0, 0, '#22c55e', '#1f2937', '#111827', now));
    engine.render(boxes, eye, target, LIGHTS[cave ? 'malam' : phase], mountainScenery());
    const rank = 1 + [bot.s, ...(online ? [friend.s] : [])].filter((s) => s > car.s).length;
    info.textContent = state === 'run' ? `Putaran ${Math.min(LAPS, lap + 1)}/${LAPS} · #${rank} · ⏱️ ${clock(now - began)} · 🪙 ${coins}`
      : `Rekor: kamu ${best[me] ? clock(best[me]) : '-'} · ${nameOf(partner)} ${best[partner] ? clock(best[partner]) : '-'}`;
  }

  const key = (e) => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') hold.left = e.type === 'keydown'; if (e.code === 'ArrowRight' || e.code === 'KeyD') hold.right = e.type === 'keydown'; };
  const liftRace = () => { hold.left = hold.right = false; };
  addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', liftRace);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  raf = requestAnimationFrame((t) => { last = t; step(t); });
  function close() {
    cancelAnimationFrame(raf);
    offs.forEach((off) => off()); soundStop();
    removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', liftRace);
    engine.destroy();
    leaveFull();
    root.remove();
    if (typeof back === 'function') back();
  }
}

export const raceCard = () => h('div.card', {}, h('h4', {}, '🏁 Balap Buggy Pulau Cinta'),
  h('p.muted', {}, 'Keliling Pulau Cinta 2 putaran, lewat pantai, lompatan, dan goa. Kalau kalian buka bareng, mobilnya kelihatan satu sama lain.'),
  h('button.primary', { onclick: () => openRace() }, 'Ke garis start'));
