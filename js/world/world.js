// Dunia Kita: jalan berdua di dunia 3D, hias rumah, berkebun, mancing.
import { db, ref, onSnapshot, setDoc, getDoc, runTransaction } from '../core/firebase.js';
import { h, run, form, toast, modal, confirmBox } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { pet } from '../universe/pet.js';
import { petBoxes } from './creatures.js';
import { houseBoxes, blocked, inside, HOUSE } from './house.js';
import { actionBoxes } from './actions.js';
import { createEngine } from './engine.js';
import { heightAt, clampLand, PLACES, RIDE_TIME, landBoxes, blockedLand, nearSea, seaTarget, ridePos, gondola, heartSpots, WHEEL, HILL, SWING, swingSeat, BED, sleepBoxes } from './land.js';
import { createSky } from './stargaze.js';
import { startTalk } from './talk.js';
import { worldBoxes, avatarBoxes, sitBoxes, lookNumber, heart, LIGHTS, phaseOf, FOUNTAIN, SPOTS, POND, FURNITURE, LOOKS } from './scene.js';

const FISH = [['🐟 Ikan kecil', 5, 45], ['🐠 Ikan badut', 10, 25], ['🐡 Ikan buntal', 15, 15], ['🦐 Udang', 8, 8], ['🐙 Gurita', 30, 5], ['🦈 Hiu mini', 60, 2], ['👢 Sepatu bekas', 1, 6]];
const FLOWERS = ['🌷 Tulip', '🌻 Matahari', '💐 Lavender', '🌹 Mawar', '🌸 Sakura', '🤍 Melati', '🪻 Anggrek'];
const fresh = () => ({ coins: 30, furn: {}, plots: {}, bag: {}, look: {} });

export function openWorld() {
  const me = S.user.uid, partner = S.partnerId, second = S.room.memberIds[1] === me;
  const canvas = h('canvas'), stick = h('div.w-stick', {}, h('i')), actions = h('div.w-actions'), coins = h('b.w-coins');
  const tags = [h('span.w-tag'), h('span.w-tag')], note = h('div.w-note');
  const emotes = h('div.w-emotes', {}, [['jump', '⤴️'], ['dance', '💃'], ['love', '💗']].map(([k, icon]) => h('button', {
    'aria-label': k, onclick: () => { if (asleep(me) || self.emote?.k === 'sit') return; self.emote = { k, at: Date.now() }; sentAt = 0; sent = ''; navigator.vibrate?.(30); },
  }, icon)));
  const root = h('div.viewer.world', {}, canvas, ...tags, stick, actions, note, emotes,
    h('div.w-top', {}, h('button.icon', { 'aria-label': 'Tutup', onclick: close }, '✕'), coins,
      h('button.icon', { 'aria-label': 'Peta', onclick: travel }, '🗺️'), h('button.icon', { onclick: () => run(wardrobe) }, '👕'), h('button.icon', { onclick: bag }, '🎒')));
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
  let phase = '', door = 0, claiming = -1, talk = null, pitch = 0, moveYaw = 0;
  const asleep = (id) => (state.sleep?.[id]?.until > Date.now() ? state.sleep[id] : null);
  const today = () => new Date().toLocaleDateString('sv');
  const found = () => (state.found?.day === today() ? state.found.ids : {});
  const label = () => { coins.textContent = `🪙 ${state.coins}  💗 ${Object.keys(found()).length}/10`; };

  const change = (fn) => runTransaction(db, async (tx) => {
    const s = { ...fresh(), ...(await tx.get(stateRef)).data() };
    const message = fn(s);
    if (message === false) return null;
    tx.set(stateRef, s);
    return message;
  }).then((message) => message && toast(message));

  const offs = [
    onSnapshot(stateRef, (s) => { state = { ...fresh(), ...s.data() }; label(); }),
    onSnapshot(posRef(partner), (s) => {
      const p = s.data();
      if (!p) return;
      other.tx = p.x; other.tz = p.z; other.r = p.r; other.seen = p.at;
      if (!p.e) { other.emote = null; other.stamp = ''; }
      // pakai jam HP ini supaya animasi pasangan tetap jalan walau jam kedua HP beda
      const stamp = p.e && `${p.e.at}${p.e.k}${p.e.bite || ''}`;
      if (stamp && stamp !== other.stamp) {
        other.stamp = stamp;
        if (Date.now() - p.e.at < 60000) other.emote = { ...p.e, at: Date.now() };
      }
    }),
  ];
  label();

  const sky = createSky(root);
  // ---------- kontrol ----------
  let stickId = null, lookId = null, lookX = 0, lookY = 0;
  const knob = (x, y) => { stick.firstChild.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  const drag = (e) => {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.x - r.width / 2) / 40, y = (e.clientY - r.y - r.height / 2) / 40;
    const l = Math.max(1, Math.hypot(x, y));
    move.x = x / l; move.y = y / l; knob(move.x, move.y);
  };
  stick.onpointerdown = (e) => { moveYaw = yaw; stickId = e.pointerId; stick.setPointerCapture(e.pointerId); drag(e); };
  stick.onpointermove = (e) => e.pointerId === stickId && drag(e);
  stick.onpointerup = stick.onpointercancel = () => { stickId = null; move.x = move.y = 0; knob(0, 0); };
  canvas.onpointerdown = (e) => { lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { // geser ke samping: putar, geser ke atas/bawah: dongak/nunduk
    if (e.pointerId !== lookId) return;
    const turn = (e.clientX - lookX) * .01;
    yaw -= turn; moveYaw -= turn;
    pitch = Math.max(-.45, Math.min(.9, pitch - (e.clientY - lookY) * .004));
    lookX = e.clientX; lookY = e.clientY;
  };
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

  const riding = (a) => (a.emote?.k === 'ride' && (Date.now() - a.emote.at) / 1000 < RIDE_TIME ? (Date.now() - a.emote.at) / 1000 : -1);
  function ride() {
    animate('ride');
    self.x = WHEEL.x; self.z = WHEEL.z + 2.6; self.r = 0; yaw = 0; pitch = -.1;
    note.textContent = '🎡 Geser layar untuk melihat sekeliling';
    setTimeout(() => { if (note.textContent.startsWith('🎡')) note.textContent = ''; }, 4000);
  }
  function travel() {
    if (asleep(me)) return toast('Sstt… kamu lagi tidur 😴');
    const m = modal('🗺️ Mau ke mana?', h('div.menu', {}, Object.values(PLACES).map(([text, x, z]) => h('button', {
      onclick: () => {
        clearTimeout(fishing?.timer); fishing = null; self.emote = null; note.textContent = '';
        self.x = x + (second ? 1 : -1); self.z = z; yaw = moveYaw = z > 40 ? Math.PI : 0; pitch = 0; buddy.x = self.x - 1.8; buddy.z = z - .6; sentAt = 0; sent = '';
        m.close();
      },
    }, text))));
  }
  // ambil hati tersembunyi (sekali per hati per hari, dibagi berdua)
  function claim(i) {
    claiming = i;
    run(() => change((s) => {
      const ids = s.found?.day === today() ? s.found.ids : {};
      if (ids[i]) return false;
      const next = { ...ids, [i]: me }, all = Object.keys(next).length === 10;
      s.found = { day: today(), ids: next };
      s.coins += all ? 55 : 5;
      return all ? '🎉 Semua hati ketemu! Bonus +50 🪙' : `💗 Hati ditemukan! +5 🪙 (${Object.keys(next).length}/10)`;
    })).finally(() => { claiming = -1; });
  }

  // ---------- tidur ----------
  const clock = (ms) => new Date(ms).toLocaleTimeString('id', { hour: '2-digit', minute: '2-digit' });
  async function sleep() {
    const hour = new Date().getHours(), night = hour >= 18 || hour < 4;
    if (night && !await confirmBox('Tidur malam? Avatarmu tidak bisa digerakkan sampai jam 04.00.', 'Tidur 😴')) return;
    const wake = new Date();
    if (night) { if (hour >= 18) wake.setDate(wake.getDate() + 1); wake.setHours(4, 0, 0, 0); }
    else wake.setTime(Date.now() + 5 * 60000);
    self.emote = null; move.x = move.y = 0; yaw = 0;
    await change((s) => { s.sleep = { ...s.sleep, [me]: { until: wake.getTime(), night } }; return night ? '🌙 Selamat tidur…' : '😴 Tidur siang 5 menit'; });
  }
  // ---------- duduk ----------
  function sit(x, z, r, seat, extra = {}) {
    self.x = x; self.z = z; self.r = r;
    animate('sit', { seat, ...extra });
  }
  function stand() { self.emote = null; pitch = 0; sentAt = 0; sent = ''; }
  function gaze() {
    sit(HILL[0], HILL[1], Math.PI, .25, { gaze: true });
    yaw = 0; pitch = .12; sky.soon();
    if (phase !== 'malam') toast('Bintang jatuhnya muncul malam, mulai jam 6 sore 🌙');
  }
  const hidden_ = () => { if (document.hidden && self.emote?.fire) stand(), talk?.(), talk = null; };
  document.addEventListener('visibilitychange', hidden_);
  const SEATS = [ // [dekat di sini, tombol, x, z, arah, tinggi, tambahan, syarat]
    [[-4.6, -7.4], '🛋️ Duduk di sofa', -4.6, -7.75, 0, .65, {}, 'sofa'],
    [[-4.6, -4.8], '🍰 Makan kue', -4.6, -4.75, Math.PI, .6, { food: true }, 'table'],
    [[-45.6, -2.4], '🔥 Duduk & ngobrol', -45.6, -2.4, 0, .6, { fire: true }], [[-45.6, 2.4], '🔥 Duduk & ngobrol', -45.6, 2.4, Math.PI, .6, { fire: true }],
    [[-3.3, 53.4], '🏖️ Duduk santai', -3.3, 53.4, 0, .2], [[5.7, 54.4], '🏖️ Duduk santai', 5.7, 54.4, 0, .2],
    [SWING, '🌸 Main ayunan', SWING[0], SWING[1], 0, .8, { swing: true }],
  ];

  function choices() {
    if (asleep(me)) return [];
    if (self.emote?.k === 'sit') return [...(self.emote.gaze ? [['✍️ Tulis harapan', () => sky.write()]] : []), ['🧍 Berdiri', stand]];
    if (near(HILL, 3.2)) return [['🔭 Duduk lihat bintang', gaze]];
    const seat = SEATS.find(([at, , , , , , , need]) => near(at, 1.2) && (!need || state.furn[need]));
    if (seat) return [[seat[7] === 'sofa' && state.furn.tv ? '📺 Nonton TV berdua' : seat[1], () => sit(...seat.slice(2, 7))], ...(inside(self) ? [['🛒 Hias rumah', shop]] : [])];
    if (inside(self) && near(BED, 1.8)) return [['😴 Tidur', sleep], ['🛒 Hias rumah', shop]];
    if (riding(self) >= 0) return [['⬇️ Turun', () => { self.emote = null; sentAt = 0; sent = ''; note.textContent = ''; }]];
    if (Math.hypot(self.x - WHEEL.x, self.z - WHEEL.z) < 4) return [['🎡 Naik bianglala', ride]];
    if (nearSea(self.x, self.z) && !fishing) return [['🎣 Mancing di laut', cast]];
    if (fishing) return [[fishing.bite ? '❗ TARIK!' : '… tunggu', pull, fishing.bite ? 'bite' : '']];
    if (nearPond()) return [['🎣 Lempar kail', cast]];
    const i = SPOTS.plots.findIndex((p) => near(p, 1.3));
    if (i >= 0) {
      if (busy()) return [];
      const spot = SPOTS.plots[i];
      const plot = state.plots[i];
      if (!plot) return [['🌱 Tanam bunga (5 🪙)', () => pickFlower(i, spot)]];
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

  function pickFlower(i, spot) {
    if (state.coins < 5) return toast('Koin kurang. Mancing dulu!');
    const m = modal('🌱 Mau tanam bunga apa?', h('div.menu', {}, FLOWERS.map((name, kind) => h('button', {
      onclick: () => run(async () => {
        m.close(); face(spot); animate('plant');
        await change((s) => {
          if (s.plots[i] || s.coins < 5) return false;
          s.coins -= 5; s.plots = { ...s.plots, [i]: { kind, by: me, watered: 0, wait: 3600000 } };
          return `${name} ditanam. Siram ya!`;
        });
      }),
    }, name))));
  }

  function cast() {
    const clamp = (v, mid, half) => Math.max(mid - half, Math.min(mid + half, v));
    const [x, z] = nearSea(self.x, self.z) ? seaTarget(self.x, self.z)
      : [clamp(self.x + (POND.x - self.x) * .6, POND.x, POND.w / 2 - .7), clamp(self.z + (POND.z - self.z) * .6, POND.z, POND.d / 2 - .7)];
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
    const bed = asleep(me);
    if (bed) { self.x = BED[0] + (second ? .9 : -.3); self.z = -5; self.emote = null; }
    self.moving = !bed && Math.hypot(ix, iy) > .15;
    if (self.moving) {
      if (stickId === null && !Object.values(keys).some(Boolean)) moveYaw = yaw;
      const vx = ix * Math.cos(moveYaw) + iy * Math.sin(moveYaw), vz = -ix * Math.sin(moveYaw) + iy * Math.cos(moveYaw);
      let x = self.x + vx * 6.2 * dt, z = self.z + vz * 6.2 * dt;
      [x, z] = clampLand(x, z);
      const wet = (a, b) => Math.abs(a - POND.x) < POND.w / 2 && Math.abs(b - POND.z) < POND.d / 2;
      const wall = (a, b) => blocked(a, b) || blockedLand(a, b) || Math.hypot(a - FOUNTAIN[0], b - FOUNTAIN[1]) < 1.5;
      if (!wet(x, self.z) && !wall(x, self.z)) self.x = x;
      if (!wet(self.x, z) && !wall(self.x, z)) self.z = z;
      self.r = Math.atan2(vx, vz);
      // kamera pelan-pelan ikut ke arah jalan
      if (lookId === null && !inside(self)) {
        const turn = Math.atan2(Math.sin(self.r + Math.PI - yaw), Math.cos(self.r + Math.PI - yaw));
        yaw += turn * Math.min(1, dt * 1.3);
      }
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
    const up = riding(self) >= 0 ? ridePos(riding(self), second) : null;
    if (bed) { yaw = 0; note.textContent = bed.night ? `🌙 Tidur sampai ${clock(bed.until)}` : `😴 Tidur siang, bangun ${clock(bed.until)}`; }
    else if (/^(🌙 Tidur|😴 Tidur siang)/.test(note.textContent)) note.textContent = '';
    const seated = self.emote?.k === 'sit';
    const big = !up && Math.hypot(self.x - WHEEL.x, self.z - WHEEL.z) < 13; // dekat bianglala: mundur & dongak
    const reach = home ? 5.6 : up ? 9 : big ? 10 : 6.8;
    const focus = up || (bed ? { x: -8, y: 0, z: -8.6 } : { x: self.x, y: heightAt(self.z), z: self.z });
    const high = home ? 6.8 : up ? 3 : seated ? 2.8 : 4.2;
    const tilt = bed ? 0 : big ? pitch + .2 : pitch, rise = home ? 1.3 : 1.8;
    const eye = [focus.x + Math.sin(yaw) * reach, focus.y + Math.max(.9, high - Math.max(0, tilt) * 2.6 - Math.min(0, tilt) * 6), focus.z + Math.cos(yaw) * reach];
    const target = [focus.x, focus.y + rise + tilt * reach, focus.z];
    // rumah menutupi pemain? (dicek di garis antara kamera dan pemain)
    const hidden = home || [.15, .3, .45, .6, .75].some((k) => inside({ x: self.x + (eye[0] - self.x) * k, z: self.z + (eye[2] - self.z) * k }));
    const atDoor = [self, ...(online ? [other] : [])].some((a) => Math.hypot(a.x - HOUSE.door, a.z - HOUSE.z2) < 2);
    door += ((atDoor ? 1 : 0) - door) * Math.min(1, dt * 6);
    // hanya gambar yang dekat pemain supaya tetap ringan (benda besar selalu digambar)
    const night = phase === 'malam';
    let boxes = [...worldBoxes(state, now, night, focus), ...landBoxes(now, night), ...houseBoxes(hidden, eye, door, night)]
      .filter((b) => b[1] > 7 || b[3] > 8 || b[5] > 8 || Math.hypot(b[0] - focus.x, b[2] - focus.z) < 36);
    const at_ = (list, z) => { const y = heightAt(z); return y ? list.map((b) => [b[0], b[1] + y, ...b.slice(2)]) : list; };
    const person = (a, look, isSecond) => {
      if (a.emote?.k === 'sit') {
        const e = a.emote, sway = e.swing ? Math.sin(now / 450) : 0;
        const at = { ...a, z: a.z + sway * 1.1 }, seat = e.seat + Math.abs(sway) * .35;
        if (e.swing) boxes.push(...swingSeat(at.z, seat - .12));
        if (e.food) boxes.push(...heart(a.x, 2.7 + Math.sin(now / 250) * .1, a.z, .3));
        return boxes.push(...at_(sitBoxes(at, look, isSecond, now, seat), a.z));
      }
      const age = riding(a);
      if (age < 0) return boxes.push(...at_([...avatarBoxes(a, look, isSecond, now), ...actionBoxes(a, now)], a.z));
      const p = ridePos(age, isSecond);
      boxes.push(...gondola(p), ...sitBoxes({ ...a, x: p.x, z: p.z, r: 0 }, look, isSecond, now, p.y + 1.05));
    };
    // yang tidur tetap kelihatan di kasur, walaupun sedang tidak membuka dunia
    const rest = (id, isSecond) => boxes.push(...sleepBoxes(isSecond, lookNumber(state.look[id], 'shirt', Number(isSecond)), lookNumber(state.look[id], 'hair', Number(isSecond)), state.furn.bed, now));
    if (bed) rest(me, second); else person(self, state.look[me], second);
    if (asleep(partner)) rest(partner, !second); else if (online) person(other, state.look[partner], !second);
    if (bed && asleep(partner)) for (let i = 0; i < 3; i++) { const p = (now / 2200 + i / 3) % 1; boxes.push(...heart(-8 + Math.sin(now / 500 + i) * .2, 1.4 + p * 1.4, -7.6, .45 * (1 - p))); }
    heartSpots(today()).forEach(([x, z], i) => {
      if (found()[i]) return;
      if (claiming < 0 && !up && Math.hypot(self.x - x, self.z - z) < 1.2) claim(i);
      if (Math.hypot(x - focus.x, z - focus.z) < 36) boxes.push(...heart(x, heightAt(z) + 1 + Math.sin(now / 350 + i) * .18, z, .7));
    });
    if (pet) { // hewan kita ikut jalan, masuk rumah lewat pintu
      const goal = inside(buddy) === home ? self : { x: HOUSE.door, z: HOUSE.z2 + (home ? -.9 : .9) };
      const through = Math.abs(buddy.x - HOUSE.door) < .5 && Math.abs(buddy.z - HOUSE.z2) < 1.2 && inside(buddy) !== home;
      let tx = through ? HOUSE.door : goal.x, tz = through ? HOUSE.z2 + (home ? -1.4 : 1.4) : goal.z;
      const side = goal === self && self.emote?.k === 'sit'; // saat duduk, pet minggir supaya tidak menutupi
      if (side) { tx = self.x + Math.cos(self.r) * 1.9; tz = self.z - Math.sin(self.r) * 1.9; }
      const dx = tx - buddy.x, dz = tz - buddy.z, gap = Math.hypot(dx, dz), keep = goal === self && self.emote?.k !== 'sit' ? 1.6 : 0;
      buddy.moving = gap > keep + .05;
      if (buddy.moving) { const go = Math.min(gap - keep, 6.2 * dt); buddy.x += (dx / gap) * go; buddy.z += (dz / gap) * go; buddy.r = Math.atan2(dx, dz); }
      boxes.push(...at_(petBoxes(buddy, pet.species, pet.wear, now), buddy.z));
    }
    if (online && !bed && Math.hypot(self.x - other.x, self.z - other.z) < 2.2) { // berdekatan: muncul hati
      for (let i = 0; i < 3; i++) {
        const p = (now / 1800 + i / 3) % 1;
        boxes.push(...heart((self.x + other.x) / 2 + Math.sin(now / 400 + i) * .3, heightAt(self.z) + 2.6 + p * 1.5, (self.z + other.z) / 2, .5 * (1 - p)));
      }
    }
    boxes = boxes.concat(sky.boxes(now, eye, focus, yaw, Math.atan2(target[1] - eye[1], reach), !!self.emote?.gaze, night));
    // mic nyala otomatis selama duduk di api unggun
    if (self.emote?.fire && !talk) talk = startTalk(root, me, partner, !second, nameOf(partner));
    else if (!self.emote?.fire && talk) { talk(); talk = null; }
    engine.render(boxes, eye, target, LIGHTS[phase]);
    const napping = asleep(partner);
    [[self, bed ? 'Kamu 💤' : 'Kamu', true, bed && (second ? -7.45 : -8.55)], [other, `${nameOf(partner)}${napping ? ' 💤' : ''}`, online || !!napping, napping && (second ? -8.55 : -7.45)]].forEach(([a, name, show, pillow], i) => {
      const at = riding(a) >= 0 ? ridePos(riding(a), (i === 0) === second) : { x: a.x, y: heightAt(a.z), z: a.z };
      const p = show && (pillow ? engine.project(pillow, 1.9, -7.9) : engine.project(at.x, at.y + (riding(a) >= 0 ? 3.3 : 2.85), at.z));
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
    talk?.(); sky.close();
    document.removeEventListener('visibilitychange', hidden_);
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
  h('p.muted', {}, 'Pulau luas: pantai, hutan kemah, bianglala, padang bunga, cari 10 hati, lihat bintang jatuh, tidur berdua, hias rumah, berkebun, dan mancing. Pasanganmu muncul kalau dia juga sedang masuk.'),
  h('button.primary', { onclick: openWorld }, 'Masuk dunia'));
