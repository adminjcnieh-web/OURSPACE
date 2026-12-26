// Dunia Kita: jalan berdua di dunia 3D, hias rumah, berkebun, mancing.
import { db, ref, onSnapshot, setDoc, getDoc, runTransaction } from '../core/firebase.js';
import { h, run, form, toast, modal } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { pet } from '../universe/pet.js';
import { petBoxes } from './creatures.js';
import { houseBoxes, blocked, inside, HOUSE } from './house.js';
import { actionBoxes } from './actions.js';
import { createEngine } from './engine.js';
import { worldBoxes, avatarBoxes, heart, LIGHTS, phaseOf, FOUNTAIN, SPOTS, POND, FURNITURE, LOOKS } from './scene.js';

const FISH = [['🐟 Ikan kecil', 5, 45], ['🐠 Ikan badut', 10, 25], ['🐡 Ikan buntal', 15, 15], ['🦐 Udang', 8, 8], ['🐙 Gurita', 30, 5], ['🦈 Hiu mini', 60, 2], ['👢 Sepatu bekas', 1, 6]];
const FLOWERS = ['🌷 Tulip', '🌻 Matahari', '💐 Lavender'];
const fresh = () => ({ coins: 30, furn: {}, plots: {}, bag: {}, look: {} });

export function openWorld() {
  const me = S.user.uid, partner = S.partnerId, second = S.room.memberIds[1] === me;
  const canvas = h('canvas'), stick = h('div.w-stick', {}, h('i')), actions = h('div.w-actions'), coins = h('b.w-coins');
  const tags = [h('span.w-tag'), h('span.w-tag')], note = h('div.w-note');
  const emotes = h('div.w-emotes', {}, [['jump', '⤴️'], ['dance', '💃'], ['love', '💗']].map(([k, icon]) => h('button', {
    'aria-label': k, onclick: () => { self.emote = { k, at: Date.now() }; sentAt = 0; sent = ''; navigator.vibrate?.(30); },
  }, icon)));
  const root = h('div.viewer.world', {}, canvas, ...tags, stick, actions, note, emotes,
    h('div.w-top', {}, h('button.icon', { 'aria-label': 'Tutup', onclick: close }, '✕'), coins,
      h('button.icon', { onclick: () => run(wardrobe) }, '👕'), h('button.icon', { onclick: bag }, '🎒')));
  document.body.append(root);
  // layar penuh + mendatar (halaman utuh yang dibuat penuh, supaya popup tetap kelihatan)
  Promise.resolve(document.documentElement.requestFullscreen?.()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  const leaveFull = () => {
    try { screen.orientation?.unlock?.(); } catch { /* tidak didukung */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  const engine = createEngine(canvas);
  if (!engine) { leaveFull(); root.remove(); return toast('HP ini tidak mendukung 3D (WebGL).', 'error'); }

  const stateRef = ref('games', 'world'), posRef = (id) => ref('games', `pos_${id}`);
  let state = fresh(), yaw = 0, raf = 0, last = 0, sentAt = 0, sent = '', buttons = '', fishing = null, closed = false;
  const self = { x: second ? 1 : -1, z: 2, r: Math.PI, moving: false };
  const other = { x: second ? -1 : 1, z: 2, r: Math.PI, moving: false, tx: null, seen: 0 };
  const move = { x: 0, y: 0 };
  const buddy = { x: self.x + 1, z: 3, r: Math.PI, moving: false };
  let phase = '', door = 0;

  const change = (fn) => runTransaction(db, async (tx) => {
    const s = { ...fresh(), ...(await tx.get(stateRef)).data() };
    const message = fn(s);
    if (message === false) return null;
    tx.set(stateRef, s);
    return message;
  }).then((message) => message && toast(message));

  const offs = [
    onSnapshot(stateRef, (s) => { state = { ...fresh(), ...s.data() }; coins.textContent = `🪙 ${state.coins}`; }),
    onSnapshot(posRef(partner), (s) => {
      const p = s.data();
      if (!p) return;
      other.tx = p.x; other.tz = p.z; other.r = p.r; other.seen = p.at;
      // pakai jam HP ini supaya animasi pasangan tetap jalan walau jam kedua HP beda
      const stamp = p.e && `${p.e.at}${p.e.k}${p.e.bite || ''}`;
      if (stamp && stamp !== other.stamp) {
        other.stamp = stamp;
        if (Date.now() - p.e.at < 60000) other.emote = { ...p.e, at: Date.now() };
      }
    }),
  ];
  coins.textContent = `🪙 ${state.coins}`;

  // ---------- kontrol ----------
  let stickId = null, lookId = null, lookX = 0;
  const knob = (x, y) => { stick.firstChild.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  const drag = (e) => {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.x - r.width / 2) / 40, y = (e.clientY - r.y - r.height / 2) / 40;
    const l = Math.max(1, Math.hypot(x, y));
    move.x = x / l; move.y = y / l; knob(move.x, move.y);
  };
  stick.onpointerdown = (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); drag(e); };
  stick.onpointermove = (e) => e.pointerId === stickId && drag(e);
  stick.onpointerup = stick.onpointercancel = () => { stickId = null; move.x = move.y = 0; knob(0, 0); };
  canvas.onpointerdown = (e) => { lookId = e.pointerId; lookX = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (e.pointerId === lookId) { yaw -= (e.clientX - lookX) * .01; lookX = e.clientX; } };
  canvas.onpointerup = canvas.onpointercancel = () => { lookId = null; };
  const keys = {};
  const key = (e) => { keys[e.key] = e.type === 'keydown'; };
  addEventListener('keydown', key); addEventListener('keyup', key);

  // ---------- kegiatan ----------
  const near = ([x, z], d = 1.5) => Math.hypot(self.x - x, self.z - z) < d;
  const nearPond = () => Math.abs(self.x - POND.x) < POND.w / 2 + 1.3 && Math.abs(self.z - POND.z) < POND.d / 2 + 1.3;

  // jalankan animasi dan kirim ke pasangan
  function animate(k, extra = {}) {
    self.emote = { k, at: Date.now(), ...extra };
    sentAt = 0; sent = '';
  }
  const busy = () => self.emote && ['plant', 'water', 'harvest'].includes(self.emote.k) && Date.now() - self.emote.at < 2400;
  const face = ([x, z]) => { if (Math.hypot(x - self.x, z - self.z) > .25) self.r = Math.atan2(x - self.x, z - self.z); };

  function choices() {
    if (fishing) return [[fishing.bite ? '❗ TARIK!' : '… tunggu', pull, fishing.bite ? 'bite' : '']];
    if (nearPond()) return [['🎣 Lempar kail', cast]];
    const i = SPOTS.plots.findIndex((p) => near(p, 1.3));
    if (i >= 0) {
      if (busy()) return [];
      const spot = SPOTS.plots[i];
      const plot = state.plots[i];
      if (!plot) return [['🌱 Tanam (5 🪙)', () => (state.coins >= 5 && (face(spot), animate('plant')), change((s) => {
        if (s.plots[i] || s.coins < 5) return s.coins < 5 ? (toast('Koin kurang. Mancing dulu!'), false) : false;
        s.coins -= 5; s.plots = { ...s.plots, [i]: { kind: Math.floor(Math.random() * 3), by: me, watered: 0, wait: 3600000 } };
        return '🌱 Sudah ditanam. Siram ya!';
      }))]];
      if (!plot.watered) return [['💧 Siram', () => (face(spot), animate('water'), change((s) => {
        if (!s.plots[i] || s.plots[i].watered) return false;
        const together = s.plots[i].by !== me;
        s.plots = { ...s.plots, [i]: { ...s.plots[i], watered: Date.now(), helper: together } };
        return together ? '💧 Disiram berdua! Panennya dapat bonus' : '💧 Disiram. Mekar 1 jam lagi';
      }))]];
      const left = Math.ceil((plot.watered + plot.wait - Date.now()) / 60000);
      if (left > 0) return [[`⏳ ${left} menit lagi`, () => {}]];
      return [['💐 Panen', () => (face(spot), animate('harvest'), change((s) => {
        const p = s.plots[i];
        if (!p) return false;
        const prize = p.helper ? 30 : 20, name = FLOWERS[p.kind];
        s.coins += prize; s.bag = { ...s.bag, [name]: (s.bag[name] || 0) + 1 };
        s.plots = { ...s.plots }; delete s.plots[i];
        return `${name} dipanen! +${prize} 🪙`;
      }))]];
    }
    if (inside(self)) return [['🛒 Hias rumah', shop]];
    return [];
  }

  function cast() {
    const clamp = (v, mid, half) => Math.max(mid - half, Math.min(mid + half, v));
    const x = clamp(self.x + (POND.x - self.x) * .6, POND.x, POND.w / 2 - .7), z = clamp(self.z + (POND.z - self.z) * .6, POND.z, POND.d / 2 - .7);
    face([x, z]);
    animate('fish', { x, z });
    fishing = { bite: false };
    note.textContent = '🎣 Kail dilempar…';
    fishing.timer = setTimeout(() => {
      if (!fishing) return;
      fishing.bite = true; note.textContent = '❗ Ada ikan! Cepat tarik!';
      self.emote = { ...self.emote, bite: true }; sentAt = 0; sent = '';
      navigator.vibrate?.(200);
      fishing.timer = setTimeout(() => { fishing = null; self.emote = null; note.textContent = 'Yah, lepas 😅'; }, 1500);
    }, 2000 + Math.random() * 4000);
  }
  function pull() {
    const bite = fishing?.bite, spot = self.emote;
    clearTimeout(fishing?.timer); fishing = null;
    if (!bite) { self.emote = null; note.textContent = 'Kecepetan, ikannya kabur'; return; }
    let roll = Math.random() * FISH.reduce((n, f) => n + f[2], 0);
    const [name, prize] = FISH.find((f) => (roll -= f[2]) < 0) || FISH[0];
    const color = prize >= 30 ? '#a855f7' : prize >= 10 ? '#fb923c' : prize <= 1 ? '#92400e' : '#38bdf8';
    animate('catch', { x: spot.x, z: spot.z, color });
    note.textContent = `Dapat ${name}! +${prize} 🪙`;
    run(() => change((s) => { s.coins += prize; s.bag = { ...s.bag, [name]: (s.bag[name] || 0) + 1 }; return ''; }));
  }

  function shop() {
    const m = modal('🛒 Hias rumah', h('div.menu', {}, Object.entries(FURNITURE).map(([id, [label, cost]]) => h('button', {
      onclick: () => run(async () => {
        await change((s) => {
          if (id in s.furn) { s.furn = { ...s.furn, [id]: !s.furn[id] }; return s.furn[id] ? `${label} dipasang` : `${label} disimpan`; }
          if (s.coins < cost) { toast('Koin kurang. Panen atau mancing dulu!'); return false; }
          s.coins -= cost; s.furn = { ...s.furn, [id]: true };
          return `${label} terpasang!`;
        });
        m.close();
      }),
    }, `${label} — ${id in state.furn ? (state.furn[id] ? 'simpan' : 'pasang') : `${cost} 🪙`}`))));
  }
  function bag() {
    const items = Object.entries(state.bag);
    modal('🎒 Koleksi berdua', h('div', {}, items.length ? items.map(([name, n]) => h('p', {}, `${name} × ${n}`)) : h('p.muted', {}, 'Masih kosong. Mancing atau berkebun, yuk!')));
  }
  async function wardrobe() {
    const mine = state.look[me] || {};
    const names = { gender: ['Cowok', 'Cewek'], shirt: ['Pink', 'Biru', 'Hijau', 'Ungu', 'Oranye', 'Hitam', 'Putih'], hair: ['Cokelat', 'Hitam', 'Pirang', 'Merah', 'Ungu', 'Pink'], pants: ['Biru tua', 'Abu', 'Cokelat', 'Pink tua'], hat: LOOKS.hat };
    const label = { gender: 'Karakter', shirt: 'Baju', hair: 'Rambut', pants: 'Celana', hat: 'Aksesori' };
    const v = await form('👕 Dandani avatarmu', Object.keys(label).map((k) => ({
      name: k, label: label[k], options: names[k].map((n, i) => [String(i), n]), value: String(mine[k] ?? (['gender', 'shirt', 'hair'].includes(k) ? Number(second) : 0)),
    })), 'Pakai');
    if (!v) return;
    await change((s) => { s.look = { ...s.look, [me]: Object.fromEntries(Object.keys(label).map((k) => [k, Number(v[k])])) }; return ''; });
  }

  // ---------- putaran gambar (±30 fps) ----------
  function frame(now) {
    if (closed) return;
    if (!root.isConnected) return close();
    raf = requestAnimationFrame(frame);
    if (now - last < 32 || document.hidden) return;
    const dt = Math.min(.08, (now - last) / 1000 || .033);
    last = now;
    const ix = move.x + (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), iy = move.y + (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
    self.moving = Math.hypot(ix, iy) > .15;
    if (self.moving) {
      const vx = ix * Math.cos(yaw) + iy * Math.sin(yaw), vz = -ix * Math.sin(yaw) + iy * Math.cos(yaw);
      let x = self.x + vx * 4.8 * dt, z = self.z + vz * 4.8 * dt;
      const edge = Math.hypot(x, z);
      if (edge > 12.6) { x *= 12.6 / edge; z *= 12.6 / edge; }
      const wet = (a, b) => Math.abs(a - POND.x) < POND.w / 2 && Math.abs(b - POND.z) < POND.d / 2;
      const wall = (a, b) => blocked(a, b) || Math.hypot(a - FOUNTAIN[0], b - FOUNTAIN[1]) < 1.5;
      if (!wet(x, self.z) && !wall(x, self.z)) self.x = x;
      if (!wet(self.x, z) && !wall(self.x, z)) self.z = z;
      self.r = Math.atan2(vx, vz);
      // dekat pintu: bantu geser ke tengah supaya tidak nyangkut di dinding
      if (Math.abs(self.z - HOUSE.z2) < .75 && Math.abs(self.x - HOUSE.door) < 1.7 && Math.abs(vz) > .5) {
        self.x += Math.max(-3 * dt, Math.min(3 * dt, HOUSE.door - self.x));
      }
      if (fishing) { clearTimeout(fishing.timer); fishing = null; note.textContent = ''; }
      if (self.emote && !['jump', 'dance', 'love'].includes(self.emote.k)) self.emote = null;
    }
    // kirim posisi paling sering sekali per detik, hanya kalau berubah (hemat kuota)
    const spot = `${self.x.toFixed(1)},${self.z.toFixed(1)}`;
    if ((spot !== sent && now - sentAt > 1000) || now - sentAt > 20000) {
      sent = spot; sentAt = now;
      setDoc(posRef(me), { x: +self.x.toFixed(2), z: +self.z.toFixed(2), r: +self.r.toFixed(2), at: Date.now(), ...(self.emote && { e: self.emote }) }).catch(() => {});
    }
    const online = Date.now() - other.seen < 45000;
    if (online && other.tx !== null) {
      const dx = other.tx - other.x, dz = other.tz - other.z;
      other.moving = Math.hypot(dx, dz) > .08;
      other.x += dx * Math.min(1, dt * 4); other.z += dz * Math.min(1, dt * 4);
    }
    const next = phaseOf(new Date().getHours());
    if (next !== phase) { phase = next; root.style.background = LIGHTS[phase].css; }
    const home = inside(self);
    const reach = home ? 5.6 : 6.8;
    const eye = [self.x + Math.sin(yaw) * reach, home ? 6.8 : 5, self.z + Math.cos(yaw) * reach];
    // rumah menutupi pemain? (dicek di garis antara kamera dan pemain)
    const hidden = home || [.15, .3, .45, .6, .75].some((k) => inside({ x: self.x + (eye[0] - self.x) * k, z: self.z + (eye[2] - self.z) * k }));
    const atDoor = [self, ...(online ? [other] : [])].some((a) => Math.hypot(a.x - HOUSE.door, a.z - HOUSE.z2) < 2);
    door += ((atDoor ? 1 : 0) - door) * Math.min(1, dt * 6);
    const boxes = [...worldBoxes(state, now, phase === 'malam'), ...houseBoxes(hidden, eye, door, phase === 'malam'),
      ...avatarBoxes(self, state.look[me], second, now), ...actionBoxes(self, now)];
    if (online) boxes.push(...avatarBoxes(other, state.look[partner], !second, now), ...actionBoxes(other, now));
    if (pet) { // hewan kita ikut jalan, masuk rumah lewat pintu
      const goal = inside(buddy) === home ? self : { x: HOUSE.door, z: HOUSE.z2 + (home ? -.9 : .9) };
      const through = Math.abs(buddy.x - HOUSE.door) < .5 && Math.abs(buddy.z - HOUSE.z2) < 1.2 && inside(buddy) !== home;
      const tx = through ? HOUSE.door : goal.x, tz = through ? HOUSE.z2 + (home ? -1.4 : 1.4) : goal.z;
      const dx = tx - buddy.x, dz = tz - buddy.z, gap = Math.hypot(dx, dz), keep = goal === self ? 1.6 : 0;
      buddy.moving = gap > keep + .05;
      if (buddy.moving) { const go = Math.min(gap - keep, 4.8 * dt); buddy.x += (dx / gap) * go; buddy.z += (dz / gap) * go; buddy.r = Math.atan2(dx, dz); }
      boxes.push(...petBoxes(buddy, pet.species, pet.wear, now));
    }
    if (online && Math.hypot(self.x - other.x, self.z - other.z) < 2.2) { // berdekatan: muncul hati
      for (let i = 0; i < 3; i++) {
        const p = (now / 1800 + i / 3) % 1;
        boxes.push(...heart((self.x + other.x) / 2 + Math.sin(now / 400 + i) * .3, 2.6 + p * 1.5, (self.z + other.z) / 2, .5 * (1 - p)));
      }
    }
    engine.render(boxes, eye, [self.x, 1.3, self.z], LIGHTS[phase]);
    [[self, 'Kamu', true], [other, nameOf(partner), online]].forEach(([a, name, show], i) => {
      const p = show && engine.project(a.x, 2.85, a.z);
      tags[i].hidden = !p;
      if (p) { tags[i].textContent = name; tags[i].style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -100%)`; }
    });
    const list = choices(), signature = list.map((c) => c[0]).join('|') + SPOTS.plots.findIndex((q) => near(q, 1.3)); // beda petak, beda tombol
    if (signature !== buttons) {
      buttons = signature;
      actions.replaceChildren(...list.map(([text, fn, cls]) => h('button.primary', { class: cls || '', onclick: () => run(async () => fn()) }, text)));
    }
  }

  function close() {
    closed = true;
    cancelAnimationFrame(raf);
    clearTimeout(fishing?.timer);
    offs.forEach((off) => off());
    removeEventListener('keydown', key); removeEventListener('keyup', key);
    setDoc(posRef(me), { x: self.x, z: self.z, r: self.r, at: 0 }).catch(() => {});
    engine?.destroy();
    leaveFull();
    root.remove();
  }
  // pertama kali masuk: pilih karakter dulu
  getDoc(stateRef).then((s) => { if (!closed && s.data()?.look?.[me]?.gender === undefined) run(wardrobe); });
  note.textContent = 'Geser bulatan untuk jalan. Geser layar untuk memutar kamera.';
  setTimeout(() => { if (note.textContent.startsWith('Geser')) note.textContent = ''; }, 6000);
  raf = requestAnimationFrame(frame);
}

export const worldCard = () => h('div.card', {}, h('h4', {}, '🏡 Dunia Kita (3D)'),
  h('p.muted', {}, 'Punya avatar, jalan bareng, hias rumah, berkebun, dan mancing. Pasanganmu muncul kalau dia juga sedang masuk.'),
  h('button.primary', { onclick: openWorld }, 'Masuk dunia'));
