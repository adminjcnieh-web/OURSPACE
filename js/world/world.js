// Dunia Kita: jalan berdua di dunia 3D, hias rumah, berkebun, mancing.
import { db, ref, onSnapshot, setDoc, runTransaction } from '../core/firebase.js';
import { h, run, form, toast, modal } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { pet } from '../universe/pet.js';
import { createEngine, rgb, BALL } from './engine.js';
import { worldBoxes, avatarBoxes, petBoxes, heart, LIGHTS, phaseOf, FOUNTAIN, SPOTS, POND, FURNITURE, LOOKS } from './scene.js';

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
  const engine = createEngine(canvas);
  if (!engine) { root.remove(); return toast('HP ini tidak mendukung 3D (WebGL).', 'error'); }

  const stateRef = ref('games', 'world'), posRef = (id) => ref('games', `pos_${id}`);
  let state = fresh(), yaw = 0, raf = 0, last = 0, sentAt = 0, sent = '', buttons = '', fishing = null, closed = false;
  const self = { x: second ? 1 : -1, z: 2, r: Math.PI, moving: false };
  const other = { x: second ? -1 : 1, z: 2, r: Math.PI, moving: false, tx: null, seen: 0 };
  const move = { x: 0, y: 0 };
  const buddy = { x: self.x + 1, z: 3, r: Math.PI, moving: false };
  let phase = '';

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
      if (p.e) other.emote = { k: p.e.k, at: p.e.at };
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

  function choices() {
    if (fishing) return [[fishing.bite ? '❗ TARIK!' : '… tunggu', pull, fishing.bite ? 'bite' : '']];
    if (nearPond()) return [['🎣 Lempar kail', cast]];
    const i = SPOTS.plots.findIndex((p) => near(p, 1.3));
    if (i >= 0) {
      const plot = state.plots[i];
      if (!plot) return [['🌱 Tanam (5 🪙)', () => change((s) => {
        if (s.plots[i] || s.coins < 5) return s.coins < 5 ? (toast('Koin kurang. Mancing dulu!'), false) : false;
        s.coins -= 5; s.plots = { ...s.plots, [i]: { kind: Math.floor(Math.random() * 3), by: me, watered: 0, wait: 3600000 } };
        return '🌱 Sudah ditanam. Siram ya!';
      })]];
      if (!plot.watered) return [['💧 Siram', () => change((s) => {
        if (!s.plots[i] || s.plots[i].watered) return false;
        const together = s.plots[i].by !== me;
        s.plots = { ...s.plots, [i]: { ...s.plots[i], watered: Date.now(), helper: together } };
        return together ? '💧 Disiram berdua! Panennya dapat bonus' : '💧 Disiram. Mekar 1 jam lagi';
      })]];
      const left = Math.ceil((plot.watered + plot.wait - Date.now()) / 60000);
      if (left > 0) return [[`⏳ ${left} menit lagi`, () => {}]];
      return [['💐 Panen', () => change((s) => {
        const p = s.plots[i];
        if (!p) return false;
        const prize = p.helper ? 30 : 20, name = FLOWERS[p.kind];
        s.coins += prize; s.bag = { ...s.bag, [name]: (s.bag[name] || 0) + 1 };
        s.plots = { ...s.plots }; delete s.plots[i];
        return `${name} dipanen! +${prize} 🪙`;
      })]];
    }
    if (self.x < -2.2 && self.z < -3) return [['🛒 Hias rumah', shop]];
    return [];
  }

  function cast() {
    fishing = { bite: false };
    note.textContent = '🎣 Kail dilempar…';
    fishing.timer = setTimeout(() => {
      if (!fishing) return;
      fishing.bite = true; note.textContent = '❗ Ada ikan! Cepat tarik!';
      navigator.vibrate?.(200);
      fishing.timer = setTimeout(() => { fishing = null; note.textContent = 'Yah, lepas 😅'; }, 1500);
    }, 2000 + Math.random() * 4000);
  }
  function pull() {
    const bite = fishing?.bite;
    clearTimeout(fishing?.timer); fishing = null;
    if (!bite) { note.textContent = 'Kecepetan, ikannya kabur'; return; }
    let roll = Math.random() * FISH.reduce((n, f) => n + f[2], 0);
    const [name, prize] = FISH.find((f) => (roll -= f[2]) < 0) || FISH[0];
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
    const names = { shirt: ['Pink', 'Biru', 'Hijau', 'Ungu', 'Oranye', 'Hitam', 'Putih'], hair: ['Cokelat', 'Hitam', 'Pirang', 'Merah', 'Ungu', 'Pink'], pants: ['Biru tua', 'Abu', 'Cokelat', 'Pink tua'], hat: LOOKS.hat };
    const label = { shirt: 'Baju', hair: 'Rambut', pants: 'Celana', hat: 'Aksesori' };
    const v = await form('👕 Dandani avatarmu', Object.keys(label).map((k) => ({
      name: k, label: label[k], options: names[k].map((n, i) => [String(i), n]), value: String(mine[k] ?? (k === 'shirt' || k === 'hair' ? Number(second) : 0)),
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
      const wall = (a, b) => (b < -8.6 && b > -9.4 && a < -2.2) || (a < -9.4 && a > -10.2 && b < -3 && b > -9) || Math.hypot(a - FOUNTAIN[0], b - FOUNTAIN[1]) < 1.5;
      if (!wet(x, self.z) && !wall(x, self.z)) self.x = x;
      if (!wet(self.x, z) && !wall(self.x, z)) self.z = z;
      self.r = Math.atan2(vx, vz);
      if (fishing) { clearTimeout(fishing.timer); fishing = null; note.textContent = ''; }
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
    const boxes = [...worldBoxes(state, now, phase === 'malam'), ...avatarBoxes(self, state.look[me], second, now)];
    if (online) boxes.push(...avatarBoxes(other, state.look[partner], !second, now));
    if (pet) { // hewan kita ikut jalan
      const dx = self.x - buddy.x, dz = self.z - buddy.z, gap = Math.hypot(dx, dz);
      buddy.moving = gap > 1.6;
      if (buddy.moving) { const go = Math.min(gap - 1.6, 4.6 * dt); buddy.x += (dx / gap) * go; buddy.z += (dz / gap) * go; buddy.r = Math.atan2(dx, dz); }
      boxes.push(...petBoxes(buddy, pet.species, now));
    }
    if (online && Math.hypot(self.x - other.x, self.z - other.z) < 2.2) { // berdekatan: muncul hati
      for (let i = 0; i < 3; i++) {
        const p = (now / 1800 + i / 3) % 1;
        boxes.push(...heart((self.x + other.x) / 2 + Math.sin(now / 400 + i) * .3, 2.6 + p * 1.5, (self.z + other.z) / 2, .5 * (1 - p)));
      }
    }
    if (fishing) boxes.push([POND.x - 1, fishing.bite ? .15 : .3 + Math.sin(now / 250) * .05, POND.z - 1, .3, .3, .3, rgb('#ef4444'), 0, BALL, .5]);
    engine.render(boxes, [self.x + Math.sin(yaw) * 6.8, 5, self.z + Math.cos(yaw) * 6.8], [self.x, 1.3, self.z], LIGHTS[phase]);
    [[self, 'Kamu', true], [other, nameOf(partner), online]].forEach(([a, name, show], i) => {
      const p = show && engine.project(a.x, 2.85, a.z);
      tags[i].hidden = !p;
      if (p) { tags[i].textContent = name; tags[i].style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -100%)`; }
    });
    const list = choices(), signature = list.map((c) => c[0]).join('|');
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
    root.remove();
  }
  note.textContent = 'Geser bulatan untuk jalan. Geser layar untuk memutar kamera.';
  setTimeout(() => { if (note.textContent.startsWith('Geser')) note.textContent = ''; }, 6000);
  raf = requestAnimationFrame(frame);
}

export const worldCard = () => h('div.card', {}, h('h4', {}, '🏡 Dunia Kita (3D)'),
  h('p.muted', {}, 'Punya avatar, jalan bareng, hias rumah, berkebun, dan mancing. Pasanganmu muncul kalau dia juga sedang masuk.'),
  h('button.primary', { onclick: openWorld }, 'Masuk dunia'));
