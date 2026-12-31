// Dunia Kita: jalan berdua di dunia 3D, hias rumah, berkebun, mancing.
import { db, ref, onSnapshot, setDoc, getDoc, runTransaction } from '../core/firebase.js';
import { h, run, form, toast, modal, confirmBox } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { pet } from '../universe/pet.js';
import { petBoxes } from './creatures.js';
import { houseBoxes, blocked, inside, HOUSE } from './house.js';
import { actionBoxes } from './actions.js';
import { createEngine } from './engine.js';
import { heightAt, clampLand, PLACES, RIDE_TIME, landBoxes, blockedLand, nearSea, nearPierPost, ridePos, gondola, heartSpots, blocksView, farBoxes, WHEEL, HILL, SWING, BED, sleepBoxes } from './land.js';
import { inPool, SLIDE, BAG, POOL, parkBoxes, swimmerBoxes, slidePos, splash, bagBoxes } from './fun.js';
import { sendPush } from '../notifications/notifications.js';
import { openRace, startPost } from './race.js';
import { RIDES, RIDE_SECONDS, STALL, TABLES, GAZEBO, fairBoxes, fairBlocked, funPos, swingPos, inGarden, foodBoxes } from './fair.js';
import { createGifts } from './gifts.js';
import { PEAK, DECK, around, mountainScenery, mountainBoxes } from './mountain.js';
import { createWorldChat } from './worldchat.js';
import { season, rollFish, powerName, fishTitle, fishSVG, FISH, MUTS } from './fishing.js';
import { openSea } from './sea.js';
import { KHAI, khaiId, khaiKnown, khaiActive } from './khai.js';
import { openMap } from './map.js';
import { sfx, ambience, soundStart, soundStop, soundOn, toggleSound } from './sound.js';
import { createSky } from './stargaze.js';
import { startTalk } from './talk.js';
import { worldBoxes, avatarBoxes, sitBoxes, lookNumber, heart, LIGHTS, phaseOf, FOUNTAIN, SPOTS, POND, FURNITURE, LOOKS } from './scene.js';
import { coastBoxes, heldFishBoxes, dolphinNear, dolphinAt } from './coast.js';
import { nyeNPCs, fireworksBoxes } from './newyear.js';

const GATE = [20, 52]; // gerbang balap di pantai
const FLOWERS = ['🌷 Tulip', '🌻 Matahari', '💐 Lavender', '🌹 Mawar', '🌸 Sakura', '🤍 Melati', '🪻 Anggrek'];
const fresh = () => ({ coins: 30, furn: {}, plots: {}, bag: {}, look: {}, dex: {}, fish: [], gifts: [], noPet: {} });

export function openWorld(place) {
  const me = S.user.uid, partner = S.partnerId, second = S.room.memberIds[1] === me;
  const canvas = h('canvas'), stick = h('div.w-stick', {}, h('i')), actions = h('div.w-actions'), coins = h('b.w-coins');
  const talkBox = createWorldChat();
  const tags = [h('span.w-tag'), h('span.w-tag')], khaiTags = [h('span.w-tag', {}, KHAI), h('span.w-tag', {}, KHAI)], bagTag = h('span.w-tag', {}, 'MANTAN'), note = h('div.w-note');
  const emotes = h('div.w-emotes', {}, [['hug', '🤗'], ['jump', '⤴️'], ['dance', '💃'], ['love', '💗'], ['gift', '💝']].map(([k, icon]) => h('button', {
    'aria-label': k, onclick: () => { if (k === 'gift') return gifts.menu(); if (asleep(me) || self.emote?.k === 'sit' || self.emote?.k === 'wahana' || sliding() >= 0) return; if (k === 'jump') sfx('lompat'); if (k === 'hug') return hug(); self.emote = { k, at: Date.now() }; sentAt = 0; sent = ''; navigator.vibrate?.(30); },
  }, icon)));
  const root = h('div.viewer.world', {}, canvas, ...tags, ...khaiTags, bagTag, stick, actions, note, emotes,
    h('div.w-top', {}, h('button.icon', { 'aria-label': 'Tutup', onclick: close }, '✕'), coins,
      h('button.icon', { 'aria-label': 'Peta', onclick: travel }, '🗺️'), h('button.icon', { onclick: () => run(wardrobe) }, '👕'), talkBox.button, h('button.icon', { 'aria-label': 'Suara', onclick: (e) => { e.currentTarget.textContent = toggleSound() ? '🔊' : '🔇'; } }, soundOn() ? '🔊' : '🔇'), h('button.icon', { onclick: bag }, '🎒'), h('button.icon', { 'aria-label': 'Pet', onclick: () => run(togglePet) }, '🐾')));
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
  let state = fresh(), yaw = 0, raf = 0, last = 0, sentAt = 0, sent = '', buttons = '', fishing = null, closed = false, bagSort = 'berat', bagQuery = '';
  const self = { x: second ? 1 : -1, z: 2, r: Math.PI, moving: false };
  const other = { x: second ? -1 : 1, z: 2, r: Math.PI, moving: false, tx: null, seen: 0 };
  const move = { x: 0, y: 0 };
  if (typeof place === 'string') { self.x = PLACES[place][1]; self.z = PLACES[place][2]; }
  const buddy = { x: self.x + 1, z: 3, r: Math.PI, moving: false };
  let phase = '', door = 0, claiming = -1, hitAt = -1e9, hits = 0, talk = null, pitch = 0, moveYaw = 0;
  if (typeof place === 'string') yaw = moveYaw = PLACES[place][3] ?? 0;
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

  let gifts = null, picked = 0;
  const offs = [
    onSnapshot(stateRef, (s) => { state = { ...fresh(), ...s.data() }; label(); gifts?.check(state); refreshHotbar(); }),
    onSnapshot(ref('games', `sea_${partner}`), (s) => { const p = s.data(); diving = p && !p.gone ? p.at : 0; }),
    onSnapshot(posRef(partner), (s) => {
      const p = s.data();
      if (!p) return;
      other.tx = p.x; other.tz = p.z; other.r = p.r; other.seen = p.at;
      other.hold = p.h ? { id: p.h.id, kg: p.h.kg, m: p.h.m || [], pinned: true } : null;
      if (!p.e) { other.emote = null; other.stamp = ''; }
      // pakai jam HP ini supaya animasi pasangan tetap jalan walau jam kedua HP beda
      const stamp = p.e && `${p.e.at}${p.e.k}${p.e.bite || ''}`;
      if (stamp && stamp !== other.stamp) {
        other.stamp = stamp;
        if (Date.now() - p.e.at < 60000) other.emote = { ...p.e, at: Date.now() };
        // dipeluk: avatarku ikut membalas pelukan
        const free = !asleep(me) && self.emote?.k !== 'sit' && !(self.emote?.k === 'hug' && Date.now() - self.emote.at < 6000);
        if (p.e.k === 'hug' && Date.now() - p.e.at < 8000 && free) {
          self.r = Math.atan2(p.x - self.x, p.z - self.z);
          animate('hug');
          toast(`🤗 ${nameOf(partner)} memelukmu`);
          navigator.vibrate?.([80, 60, 200]);
        }
      }
    }),
  ];
  label();

  soundStart();
  root.addEventListener('pointerdown', soundStart);
  root.addEventListener('click', (e) => { if (e.target.closest?.('button')) sfx('klik'); });
  let stepped = 0, heard = 0;
  const sky = createSky(root);
  const stepping = (a, speed, dt) => {
    a.stride = (a.stride || 0) + (Math.min(1, speed) - (a.stride || 0)) * Math.min(1, dt * 10);
    a.phase = ((a.phase || 0) + dt * 10.5 * Math.min(1, speed)) % (Math.PI * 2);
    if (a === self && speed > .4 && !inPool(a.x, a.z)) { // bunyi tiap telapak menyentuh tanah
      const beat = Math.floor((a.phase + Math.PI / 2) / Math.PI);
      if (beat !== stepped) { stepped = beat; sfx(a.x > 7.5 && a.x < 10.5 && a.z > 56 ? 'kayu' : 'langkah'); }
    }
  };
  root.append(talkBox.panel);
  gifts = createGifts({ root, change, getState: () => state, love: () => animate('love') });
  gifts.check(state);
  const togglePet = () => change((s) => {
    s.noPet = { ...s.noPet, [me]: !s.noPet?.[me] };
    return s.noPet[me] ? '🏡 Pet disimpan di rumah' : '🐾 Pet ikut jalan lagi';
  });
  // ---------- wahana, jajan, bunga ----------
  const onFun = (a) => (a.emote?.k === 'wahana' && (Date.now() - a.emote.at) / 1000 < RIDE_SECONDS ? a.emote.id : null);
  function board(id) {
    self.x = RIDES[id].door[0]; self.z = RIDES[id].door[1]; yaw = moveYaw = 0; pitch = -.05;
    animate('wahana', { id });
    navigator.vibrate?.(60);
  }
  function getOff() { self.emote = null; sentAt = 0; sent = ''; pitch = 0; }
  function eat(food) {
    if (self.emote?.k === 'sit') self.emote = { ...self.emote, snack: food, at: Date.now() };
    else animate('eat', { food });
    sentAt = 0; sent = '';
  }
  function pickBloom() {
    if (Date.now() - picked < 8000) return toast('Sabar, bunganya tumbuh dulu 🌱');
    picked = Date.now();
    const name = FLOWERS[Math.floor(Math.random() * FLOWERS.length)];
    face([self.x + Math.sin(self.r), self.z + Math.cos(self.r)]);
    animate('harvest');
    return change((s) => { s.bag = { ...s.bag, [name]: (s.bag[name] || 0) + 1 }; return `${name} dipetik. Tekan 💝 buat kasih ke dia`; });
  }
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
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => { lookId = null; };
  root.addEventListener('contextmenu', (e) => e.preventDefault()); // cegah menu klik-kanan browser nyangkut pas puter kamera
  // laptop: WASD / panah jalan, Spasi lompat, E tombol aksi, M peta, C chat
  const keys = {};
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  const key = (e) => {
    const down = e.type === 'keydown';
    if (down && (typing() || e.ctrlKey || e.metaKey || e.altKey)) return;
    if (/^(Key[WASD]|Arrow)/.test(e.code)) { keys[e.code] = down; if (down) e.preventDefault(); return; }
    if (!down || e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); emotes.children[1].click(); }
    else if (e.code === 'KeyE') actions.querySelector('button')?.click();
    else if (e.code === 'KeyM') { if (root.querySelector('.w-map')) closeMap(); else travel(); }
    else if (e.code === 'Escape') { closeMap?.(); talkBox.toggle(false); }
    else if (e.code === 'KeyC') { e.preventDefault(); talkBox.toggle(true); lift(); talkBox.panel.querySelector('input').focus(); }
  };
  const lift = () => { for (const k in keys) keys[k] = false; };
  addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', lift);
  if (matchMedia('(pointer:fine)').matches) setTimeout(() => toast('⌨️ WASD jalan · Spasi lompat · E aksi · M peta · C chat'), 900);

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
  let closeMap = null;
  function jumpTo([, x, z, view, tilt]) {
    endFish(); self.emote = null; note.textContent = '';
    self.x = x + (second ? 1 : -1); self.z = z; self.vx = self.vz = 0; yaw = moveYaw = view ?? (z > 40 ? Math.PI : 0); pitch = tilt ?? 0; buddy.x = self.x - 1.8; buddy.z = z - .6; sentAt = 0; sent = '';
    sfx('naik');
  }
  function travel() {
    if (asleep(me)) return toast('Sstt… kamu lagi tidur 😴');
    closeMap?.();
    closeMap = openMap(root, PLACES, {
      you: () => self,
      partner: () => (Date.now() - diving < 15000 ? { x: 9, z: 72, live: true, sea: true } : other.seen ? { x: other.tx ?? other.x, z: other.tz ?? other.z, live: Date.now() - other.seen < 45000 } : null),
      partnerName: nameOf(partner), go: jumpTo, race, sea: goSea,
    });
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

  // ---------- peluk, seluncur, samsak ----------
  const sliding = () => (self.emote?.k === 'slide' ? (Date.now() - self.emote.at) / 1000 : -1);
  function hug() {
    if (Date.now() - other.seen > 45000 || asleep(partner)) {
      sendPush('message', '🤗 memelukmu');
      animate('hug');
      return toast(`${nameOf(partner)} lagi nggak di dunia. Peluknya dikirim lewat notif 🤗`);
    }
    // hampiri lalu peluk
    const dx = self.x - other.x, dz = self.z - other.z, d = Math.hypot(dx, dz) || 1;
    self.x = other.x + (dx / d) * .62; self.z = other.z + (dz / d) * .62; self.r = Math.atan2(-dx, -dz);
    animate('hug'); sfx('peluk');
    navigator.vibrate?.(120);
  }
  function punch() {
    face(BAG);
    animate('punch');
    hitAt = performance.now(); hits++; sfx('tabrak');
    navigator.vibrate?.(40);
    note.textContent = `${['BUGH!', 'DUAR!', 'PLAK!', 'JEDER!'][hits % 4]} 🥊 ${hits} pukulan`;
  }
  function slide() {
    animate('slide'); sfx('lompat');
    self.x = SLIDE.ladder[0]; self.z = SLIDE.ladder[1]; yaw = moveYaw = 2.2; pitch = 0;
  }
  // ---------- kolam ----------
  const poolEdge = () => Math.hypot(Math.max(POOL.x1 - self.x, 0, self.x - POOL.x2), Math.max(POOL.z1 - self.z, 0, self.z - POOL.z2));
  function dive() {
    const x = Math.max(POOL.x1 + 1, Math.min(POOL.x2 - 1, self.x)), z = Math.max(POOL.z1 + 1, Math.min(POOL.z2 - 1, self.z));
    self.r = Math.atan2(x - self.x, z - self.z); self.x = x; self.z = z; self.emote = null; sentAt = 0; sent = '';
    navigator.vibrate?.(80);
    sfx('cebur'); note.textContent = '🏊 Byur! Gerakkan bulatan untuk berenang';
    setTimeout(() => { if (note.textContent.startsWith('🏊')) note.textContent = ''; }, 3500);
  }
  function climb() { // keluar di tepi terdekat
    const sides = [[self.x - POOL.x1, POOL.x1 - 1, self.z], [POOL.x2 - self.x, POOL.x2 + 1, self.z], [self.z - POOL.z1, self.x, POOL.z1 - 1], [POOL.z2 - self.z, self.x, POOL.z2 + 1]];
    const [, x, z] = sides.sort((a, b) => a[0] - b[0])[0];
    self.x = x; self.z = z; sentAt = 0; sent = '';
  }
  function race() { close(); openRace(() => openWorld('balap')); }
  function goSea() { close(); openSea(() => openWorld('pantai')); }
  let diving = 0;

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
    sit(HILL[0] + (second ? .8 : -.8), HILL[1] + .6, Math.PI, .4, { gaze: true });
    yaw = 0; pitch = .12; sky.soon();
    if (phase !== 'malam') toast('Bintang jatuhnya muncul malam, mulai jam 6 sore 🌙');
  }
  const hidden_ = () => { if (document.hidden && self.emote?.fire) stand(), talk?.(), talk = null; };
  document.addEventListener('visibilitychange', hidden_);
  const SEATS = [ // [dekat di sini, tombol, x, z, arah, tinggi, tambahan, syarat]
    [[-4.6, -7.4], '🛋️ Duduk di sofa', -4.6, -7.75, 0, .65, {}, 'sofa'],
    [[-4.6, -4.8], '🍰 Makan kue', -4.6, -4.75, Math.PI, .6, { food: true }, 'table'],
    ...[-1, 1].map((k) => [[PEAK[0] - .6, PEAK[1] + k * 2.4], '🔥 Duduk & ngobrol', PEAK[0] - .6, PEAK[1] + k * 2.4, k < 0 ? 0 : Math.PI, .65, { fire: true }]),
    [[PEAK[0], PEAK[1] - 8], '🛏️ Santai di tempat tidur gantung', PEAK[0] + (second ? .8 : -.8), PEAK[1] - 8.6, 0, .75, {}],
    [[DECK[0], DECK[1] + .6], '💦 Duduk lihat air terjun', DECK[0] + (second ? .8 : -.8), DECK[1] + .8, Math.PI, .62, {}],
    [around(10.4, 5.75), '🌄 Duduk lihat pemandangan', ...around(10.6, 5.75 + (second ? .09 : -.09)), Math.PI / 2 - 5.75, .55, {}],
    [[-3.3, 53.4], '🏖️ Duduk santai', -3.3, 53.4, 0, .2], [[5.7, 54.4], '🏖️ Duduk santai', 5.7, 54.4, 0, .2],
    [SWING, '🌸 Main ayunan', SWING[0] + (second ? .55 : -.55), SWING[1], 0, .9, { swing: true }],
    ...TABLES.flatMap(([x, z]) => [[[x, z + 1.1], '🪑 Duduk di meja', x, z + 1.1, Math.PI, .65, { table: true }], [[x, z - 1.1], '🪑 Duduk di meja', x, z - 1.1, 0, .65, { table: true }]]),
    [[GAZEBO[0], GAZEBO[1] - .5], '💞 Duduk di gazebo', GAZEBO[0] + (second ? .55 : -.55), GAZEBO[1] - .8, 0, .65, { food: false }],
  ];

  function khaiSpots() {
    const two = S.room.memberIds[1] === khaiId(state);
    const [vx, vz] = around(10.6, 5.75 + (two ? .09 : -.09));
    return [{ x: HILL[0] + (two ? .8 : -.8), z: HILL[1] + .6, r: Math.PI, seat: .4 }, { x: vx, z: vz, r: Math.PI / 2 - 5.75, seat: .55 }];
  }
  // hilang selama Khai sendiri ada di pulau ini (atau tidur), dan setelah batas waktunya
  function khaiShown() {
    const id = khaiId(state);
    return khaiActive() && id !== me && !asleep(id) && !(Date.now() - other.seen < 45000);
  }

  function choices() {
    if (asleep(me)) return [];
    if (sliding() >= 0) return [];
    if (self.dride) return [['✋ Turun dari lumba-lumba', () => { self.dride = null; sentAt = 0; sent = ''; }]];
    if (nearSea(self.x, self.z) && dolphinNear(self.x, self.z, Date.now()) && !fishing) {
      return [['🐬 Naik lumba-lumba', () => { self.dride = { until: Date.now() + 18000 }; sentAt = 0; sent = ''; sfx('lumba'); }]];
    }
    if (near(BAG, 2.6)) return [['🥊 Pukul mantan', punch]];
    if (inPool(self.x, self.z)) return [['🪜 Naik dari kolam', climb]];
    if (near(SLIDE.ladder, 3)) return [['🛝 Meluncur!', slide], ...(poolEdge() < 2.4 ? [['🏊 Renang', dive]] : [])];
    if (poolEdge() < 2.4) return [['🏊 Renang', dive]];
    if (near(GATE, 3)) return [['🏁 Balap buggy', race]];
    if (onFun(self)) return [['⬇️ Turun', getOff]];
    if (self.emote?.k === 'sit' && self.emote.fire) return [['🍡 Bakar marshmallow', () => eat('marshmallow')], ['🧍 Berdiri', stand]];
    if (self.emote?.k === 'sit' && self.emote.table) return [['🍢 Jajan', () => gifts.food(eat)], ['🧍 Berdiri', stand]];
    if (self.emote?.k === 'sit') return [...(self.emote.gaze ? [['✍️ Tulis harapan', () => sky.write()]] : []), ['🧍 Berdiri', stand]];
    if (near(HILL, 9)) return [['🔭 Duduk lihat bintang', gaze]];
    const dist = ([x, z]) => Math.hypot(self.x - x, self.z - z);
    if (!khaiKnown(state) && khaiSpots().some((p) => Math.hypot(self.x - p.x, self.z - p.z) < 3 && khaiShown(p)) && khaiId(state) !== me) {
      return [['🧸 Ini patungku (aku Khai)', () => change((s) => { s.khai = me; return 'Sip, patungnya sekarang kamu'; })], ['🔭 Duduk di samping', () => (near(HILL, 9) ? gaze() : sit(...((v) => [v[0], v[1], Math.PI / 2 - 5.75, .55, {}])(around(10.6, 5.75 + (second ? .09 : -.09)))))]];
    }
    const seat = SEATS.filter(([at, , , , , , , need]) => dist(at) < 2.3 && (!need || state.furn[need])).sort((a, b) => dist(a[0]) - dist(b[0]))[0];
    if (seat) return [[seat[7] === 'sofa' && state.furn.tv ? '📺 Nonton TV berdua' : seat[1], () => sit(...seat.slice(2, 7))], ...(inside(self) ? [['🛒 Hias rumah', shop]] : [])];
    if (inside(self) && near(BED, 1.8)) return [['😴 Tidur', sleep], ['🛒 Hias rumah', shop]];
    if (riding(self) >= 0) return [['⬇️ Turun', () => { self.emote = null; sentAt = 0; sent = ''; note.textContent = ''; }]];
    if (Math.hypot(self.x - WHEEL.x, self.z - WHEEL.z) < 4) return [['🎡 Naik bianglala', ride]];
    const ride_ = Object.entries(RIDES).find(([, r]) => near(r.door, 2.6));
    if (ride_) return [[`${ride_[1].icon} Naik ${ride_[1].name}`, () => board(ride_[0])]];
    if (near(STALL, 4.6)) return [['💰 Jual ikan', gifts.sell]];
    if ([[17, -7], [15, 9], [27, 9]].some(([x, z]) => near([x + 25, z], 3.4))) return [['🍢 Jajan', () => gifts.food(eat)]];
    if (inGarden(self.x, self.z) && !busy()) return [['💐 Petik bunga', pickBloom]];
    if (self.z > 63 && Math.abs(self.x - 9) < 2.5 && !fishing) return [['🤿 Nyelam ke bawah laut', goSea], ['🎣 Mancing di laut', cast]];
    if (nearSea(self.x, self.z) && !fishing) return [['🎣 Mancing di laut', cast]];
    if (fishing?.meter) return [['🎯 LEMPAR!', throwLine]];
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

  // bar hoki naik-turun -> lempar -> tunggu -> tarik
  function endFish(text = '') {
    if (!fishing) return;
    clearTimeout(fishing.timer); fishing.meter?.remove(); fishing = null; note.textContent = text;
  }
  function cast() {
    const now = season();
    const fill = h('i'), meter = h('div.w-meter', {}, h('small', {}, `${now.name} · ${now.left} mnt`), h('div.bar', {}, h('b'), fill), h('small', {}, 'Tekan LEMPAR!'));
    root.append(meter);
    fishing = { meter, fill, power: 0, t0: performance.now() };
    note.textContent = '';
  }
  function throwLine() {
    const power = fishing.power, clamp = (v, mid, half) => Math.max(mid - half, Math.min(mid + half, v));
    const sea = nearSea(self.x, self.z);
    const [x, z] = sea ? [self.x, Math.max(self.z + 5, 66) + power * 20]
      : [clamp(self.x + (POND.x - self.x) * .6, POND.x, POND.w / 2 - .7), clamp(self.z + (POND.z - self.z) * .6, POND.z, POND.d / 2 - .7)];
    face([x, z]);
    if (sea) { yaw = moveYaw = Math.PI + .45; pitch = -.16; } // agak serong supaya pelampung tidak tertutup badan
    animate('fish', { x, z }); sfx('lempar'); setTimeout(() => { if (fishing && !closed) sfx('cebur'); }, sea ? 1100 : 600);
    fishing.meter.remove();
    fishing = { bite: false, power };
    note.textContent = `${powerName(power)} Lemparan ${Math.round(Math.hypot(x - self.x, z - self.z))} meter`;
    fishing.timer = setTimeout(() => {
      if (!fishing) return;
      fishing.bite = true; note.textContent = '❗ Ada ikan! Cepat tarik!'; sfx('gigit');
      self.emote = { ...self.emote, bite: true }; sentAt = 0; sent = '';
      navigator.vibrate?.(200);
      fishing.timer = setTimeout(() => { self.emote = null; endFish('Yah, lepas 😅'); sfx('lepas'); }, 1800);
    }, 1500 + Math.random() * (4500 - power * 2000));
  }
  function pull() {
    const { bite, power } = fishing || {}, spot = self.emote;
    endFish();
    if (!bite) { self.emote = null; note.textContent = 'Kecepetan, ikannya kabur'; sfx('lepas'); return; }
    const got = rollFish(power, phase === 'malam'), { fish, muts, price, kg } = got;
    animate('catch', { x: spot.x, z: spot.z, f: fish.id, m: muts });
    self.hold = { id: fish.id, kg, m: muts, until: Date.now() + 3200 }; sentAt = 0; sent = '';
    setTimeout(() => { if (!closed) showCatch(got); }, 1400); // lihat ikannya terbang dulu
    run(() => change((s) => {
      const old = s.dex?.[fish.id] || { n: 0, kg: 0, muts: [] };
      if ((s.fish || []).length >= 60) s.coins += price; // keranjang penuh: langsung terjual
      else s.fish = [...(s.fish || []), { id: fish.id, m: muts, p: price, kg, t: Date.now() + Math.random() }];
      s.dex = { ...s.dex, [fish.id]: { n: old.n + 1, kg: Math.max(old.kg, kg), muts: [...new Set([...old.muts, ...muts])] } };
      return '';
    }));
  }
  const rankOf = (fish) => (fish.odds >= 10000 ? 'mitos' : fish.odds >= 500 ? 'legenda' : fish.odds >= 60 ? 'langka' : 'biasa');
  // Tas = ikan yang BENERAN masih ada (belum dijual), bukan catatan permanen — begitu kejual/abis, ilang dari sini.
  // (Buku Ikan tetap pakai state.dex: itu memang ensiklopedia permanen, beda tujuan sama Tas.)
  const ownedDex = () => (state.fish || []).reduce((acc, f) => {
    const o = acc[f.id] || { n: 0, kg: 0, muts: [] };
    acc[f.id] = { n: o.n + 1, kg: Math.max(o.kg, f.kg), muts: [...new Set([...o.muts, ...(f.m || [])])] };
    return acc;
  }, {});
  function showCatch({ fish, muts, price, kg }) {
    root.querySelector('.w-catch:not(.w-gift)')?.remove();
    const rank = rankOf(fish);
    const art = h('div.art'); art.innerHTML = fishSVG(fish, muts);
    const card = h('div.w-catch', { class: rank, onclick: () => card.remove() }, h('small', {}, rank.toUpperCase()), art,
      h('b', {}, `${muts.map((m) => MUTS[m][3]).join('')} ${fishTitle(fish, muts)}`),
      h('span', {}, `1 dari ${fish.odds.toLocaleString('id')} · ${kg} kg`), h('strong', {}, `Harga ${price} 🪙`), h('small', {}, 'Masuk keranjang. Jual di 🐟 Lapak'));
    root.append(card);
    sfx(rank === 'biasa' ? 'ikan' : 'langka');
    navigator.vibrate?.(rank === 'biasa' ? 60 : [120, 60, 120, 60, 200]);
    setTimeout(() => card.remove(), rank === 'biasa' ? 3500 : 7000);
  }

  function toggleHold(fish, d) {
    const already = self.hold?.pinned && self.hold.id === fish.id;
    self.hold = already ? null : { id: fish.id, kg: d.kg, m: d.muts || [], pinned: true };
    sentAt = 0; sent = '';
    sfx(already ? 'lepas' : 'ikan');
    navigator.vibrate?.(already ? 20 : 50);
    refreshHotbar();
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
  // 📖 Buku Ikan: ensiklopedia semua jenis ikan (termasuk yang belum ketangkap, tanda "???"). Cuma info, gak bisa dipegang dari sini.
  function fishBook() {
    const dex = state.dex || {}, now = season();
    const cards = FISH.map((fish) => {
      const d = dex[fish.id], art = h('div.art'); art.innerHTML = fishSVG(fish, d?.muts || [], !d);
      return h('div.dex', {}, art, h('b', {}, d ? fish.name : '???'), h('small', {}, `1 dari ${fish.odds.toLocaleString('id')}`),
        d ? h('small', {}, `×${d.n} · ${d.kg} kg ${d.muts.map((m) => MUTS[m][3]).join('')}`) : '');
    });
    modal('📖 Buku Ikan', h('div', {}, h('p', {}, `Terkumpul ${Object.keys(dex).length}/${FISH.length}`),
      h('p.muted', {}, `${now.name}: ikan bisa jadi ${MUTS[now.mut][0]} (${now.left} menit lagi ganti musim)`), h('div.dex-grid', {}, cards)));
  }
  // 🎒 Tas: cuma yang BENERAN kita punya — ikan hasil tangkapan (bisa dipegang) + barang (bisa dibuang).
  // Kartu dikasih warna sesuai rarity, bisa dicari/diurutin, + hotbar 1-5 buat ganti pegangan cepat tanpa buka Tas.
  function bag() {
    const items = Object.entries(state.bag), dex = ownedDex(), total = (state.fish || []).length;
    let mine = FISH.filter((fish) => dex[fish.id] && fish.name.toLowerCase().includes(bagQuery.toLowerCase()));
    if (bagSort === 'berat') mine = [...mine].sort((a, b) => dex[b.id].kg - dex[a.id].kg);
    const isHeld = (fish) => self.hold?.pinned && self.hold.id === fish.id;
    const card = (fish) => {
      const d = dex[fish.id], art = h('div.art'); art.innerHTML = fishSVG(fish, d.muts || []);
      const held = isHeld(fish);
      return h('div.dex', { class: `${rankOf(fish)}${held ? ' held' : ''}`, onclick: () => { toggleHold(fish, d); m.close(); } },
        art, h('b', {}, fish.name), h('small', {}, `${d.kg} kg`), h('small', {}, `×${d.n} ${d.muts.map((mm) => MUTS[mm][3]).join('')}${held ? ' · 🖐️' : ''}`));
    };
    const cards = mine.map(card);
    const m = modal('🎒 Tas berdua', h('div', {},
      h('div.bag-tools', {},
        h('button', { class: bagSort === 'berat' ? 'on' : '', onclick: () => { bagSort = 'berat'; m.close(); bag(); } }, 'Berat'),
        h('button', { class: bagSort === 'semua' ? 'on' : '', onclick: () => { bagSort = 'semua'; m.close(); bag(); } }, 'Semua'),
        h('input', { placeholder: 'pencarian', value: bagQuery, oninput: (e) => { bagQuery = e.target.value; }, onchange: () => { m.close(); bag(); } })),
      h('p.muted', {}, total ? `Ikan di tas: ${total} ekor · pencet ikan buat pegang/taruh · kejual/abis = ilang dari sini` : 'Tas ikan kosong. Mancing atau cek 🐟 Lapak kalau abis dijual semua'),
      h('div.dex-grid', {}, cards),
      items.length ? h('div.bag-items', {}, items.map(([name, n]) => h('p', {}, h('span', {}, `${name} × ${n}`),
        h('button.bag-del', {
          'aria-label': `Buang ${name}`, onclick: () => run(async () => {
            await change((s) => {
              if (!s.bag?.[name]) return false;
              s.bag = { ...s.bag }; delete s.bag[name];
              return `${name} dibuang`;
            });
            m.close(); bag(); // buka ulang biar daftarnya langsung ke-update
          }),
        }, '🗑️')))) : '',
      h('button.menu-link', { onclick: () => { m.close(); fishBook(); } }, `📖 Lihat Buku Ikan (ensiklopedia) · ${Object.keys(state.dex || {}).length}/${FISH.length}`)));
  }
  // hotbar 1-5 di bawah layar (selalu kelihatan selagi main, gak perlu buka Tas): ganti ikan yang dipegang sekali pencet
  // juga ngelepas pegangan otomatis kalau ikan yang lagi dipegang itu udah kejual/abis duluan
  function refreshHotbar() {
    root.querySelector('.w-hotbar')?.remove();
    const dex = ownedDex();
    if (self.hold?.pinned && !dex[self.hold.id]) self.hold = null;
    let mine = FISH.filter((fish) => dex[fish.id]);
    if (bagSort === 'berat') mine = [...mine].sort((a, b) => dex[b.id].kg - dex[a.id].kg);
    const slots = mine.slice(0, 5);
    if (!slots.length) return;
    root.append(h('div.w-hotbar', {}, slots.map((fish, i) => {
      const d = dex[fish.id], held = self.hold?.pinned && self.hold.id === fish.id, art = h('div.art');
      art.innerHTML = fishSVG(fish, []);
      return h('button', { class: `${rankOf(fish)}${held ? ' on' : ''}`, onclick: () => toggleHold(fish, d) }, h('small', {}, i + 1), art);
    })));
  }
  async function wardrobe() {
    const mine = state.look[me] || {};
    const names = {
      gender: ['Cowok', 'Cewek'],
      shirt: ['Pink', 'Biru', 'Hijau', 'Ungu', 'Oranye', 'Hitam', 'Putih', 'Merah', 'Toska', 'Kuning', 'Hijau tosca', 'Indigo', 'Salem', 'Cokelat'],
      hair: ['Cokelat', 'Hitam', 'Pirang', 'Merah', 'Ungu', 'Pink', 'Putih', 'Abu', 'Biru', 'Hijau'],
      pants: ['Biru tua', 'Abu', 'Cokelat', 'Pink tua', 'Hitam', 'Hijau tua', 'Krem', 'Ungu'],
      hat: LOOKS.hat,
    };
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
    const press = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    const ix = move.x + press('KeyD', 'ArrowRight') - press('KeyA', 'ArrowLeft'), iy = move.y + press('KeyS', 'ArrowDown') - press('KeyW', 'ArrowUp');
    const bed = asleep(me);
    if (bed) { self.x = BED[0] + (second ? .9 : -.3); self.z = -5; self.emote = null; }
    if (sliding() >= SLIDE.time) { // mendarat di kolam
      self.emote = null; self.x = SLIDE.end[0]; self.z = SLIDE.end[2]; sentAt = 0; sent = '';
    }
    if (self.dride && Date.now() > self.dride.until) self.dride = null; // waktu naik lumba-lumba habis, turun otomatis
    self.moving = !bed && !self.dride && sliding() < 0 && Math.hypot(ix, iy) > .15;
    let wx = 0, wz = 0; // arah yang diminta joystick
    if (self.moving) {
      if (stickId === null && !Object.values(keys).some(Boolean)) moveYaw = yaw;
      wx = ix * Math.cos(moveYaw) + iy * Math.sin(moveYaw); wz = -ix * Math.sin(moveYaw) + iy * Math.cos(moveYaw);
    }
    // percepatan halus: tidak langsung lari, tidak langsung berhenti
    const soft = Math.min(1, dt * (self.moving ? 9 : 14));
    self.vx = (self.vx || 0) + (wx - (self.vx || 0)) * soft; self.vz = (self.vz || 0) + (wz - (self.vz || 0)) * soft;
    stepping(self, Math.hypot(self.vx, self.vz), dt);
    if (self.moving) {
      const vx = self.vx, vz = self.vz;
      let x = self.x + vx * (inPool(self.x, self.z) ? 3.6 : 6.2) * dt, z = self.z + vz * (inPool(self.x, self.z) ? 3.6 : 6.2) * dt;
      [x, z] = clampLand(x, z);
      // lompat (spasi/tombol ⤴️): badan terangkat tinggi sebentar, bisa lewatin tiang dermaga selagi di udara
      const jumpAge = self.emote?.k === 'jump' ? (Date.now() - self.emote.at) / 1000 : 99;
      const airborne = jumpAge < .8 ? Math.sin((jumpAge / .8) * Math.PI) * 2.3 : 0;
      const wet = (a, b) => Math.abs(a - POND.x) < POND.w / 2 && Math.abs(b - POND.z) < POND.d / 2;
      const wall = (a, b) => blocked(a, b) || blockedLand(a, b) || fairBlocked(a, b) || inPool(a, b) !== inPool(self.x, self.z) || Math.hypot(a - FOUNTAIN[0], b - FOUNTAIN[1]) < 1.5 || (nearPierPost(a, b) && airborne < 1.1);
      // di gunung: tidak bisa memanjat tebing
      const cliff = (a, b) => (a < -60 || self.x < -60) && Math.abs(heightAt(a, b) - heightAt(self.x, self.z)) > .8;
      if (!wet(x, self.z) && !wall(x, self.z) && !cliff(x, self.z)) self.x = x;
      if (!wet(self.x, z) && !wall(self.x, z) && !cliff(self.x, z)) self.z = z;
      const want = Math.atan2(wx, wz);
      self.r += Math.atan2(Math.sin(want - self.r), Math.cos(want - self.r)) * Math.min(1, dt * 12); // badan berputar halus
      // kamera pelan-pelan ikut ke arah jalan
      if (lookId === null && !inside(self) && iy < .5) { // jalan mundur: kamera diam
        const turn = Math.atan2(Math.sin(self.r + Math.PI - yaw), Math.cos(self.r + Math.PI - yaw));
        yaw += turn * Math.min(1, dt * 1.3);
      }
      // dekat pintu: bantu geser ke tengah supaya tidak nyangkut di dinding
      if (Math.abs(self.z - HOUSE.z2) < .75 && Math.abs(self.x - HOUSE.door) < 1.7 && Math.abs(vz) > .5) {
        self.x += Math.max(-3 * dt, Math.min(3 * dt, HOUSE.door - self.x));
      }
      endFish();
      if (self.emote && !['jump', 'dance', 'love'].includes(self.emote.k)) self.emote = null;
    }
    // kirim posisi paling sering sekali per detik, hanya kalau berubah (hemat kuota)
    const spot = `${self.x.toFixed(1)},${self.z.toFixed(1)}`;
    if ((spot !== sent && now - sentAt > 700) || now - sentAt > 20000) {
      sent = spot; sentAt = now;
      setDoc(posRef(me), { x: +self.x.toFixed(2), z: +self.z.toFixed(2), r: +self.r.toFixed(2), at: Date.now(), ...(self.emote && { e: self.emote }), ...(self.hold?.pinned && { h: { id: self.hold.id, kg: self.hold.kg, m: self.hold.m || [] } }) }).catch(() => {});
    }
    const online = Date.now() - other.seen < 45000;
    if (online && other.tx !== null) {
      const dx = other.tx - other.x, dz = other.tz - other.z, gap = Math.hypot(dx, dz);
      if (gap > 30) { other.x = other.tx; other.z = other.tz; }
      else if (gap > .03) { // jalan dengan kecepatan rata, tidak tersendat antar kiriman posisi
        const k = Math.min(1, (Math.max(3, gap * 1.6) * dt) / gap);
        other.x += dx * k; other.z += dz * k;
      }
      other.moving = gap > .15;
      stepping(other, other.moving ? 1 : 0, dt);
    }
    const next = phaseOf(new Date().getHours());
    if (next !== phase) { phase = next; root.style.background = LIGHTS[phase].css; }
    const home = inside(self);
    const dp = self.dride ? dolphinAt(now / 1000) : null;
    const up = riding(self) >= 0 ? ridePos(riding(self), second) : (dp ? { x: dp[0], y: dp[1] + 1, z: dp[2] } : null);
    if (bed) { yaw = 0; note.textContent = bed.night ? `🌙 Tidur sampai ${clock(bed.until)}` : `😴 Tidur siang, bangun ${clock(bed.until)}`; }
    else if (/^(🌙 Tidur|😴 Tidur siang)/.test(note.textContent)) note.textContent = '';
    const seated = self.emote?.k === 'sit';
    const big = !up && Math.hypot(self.x - WHEEL.x, self.z - WHEEL.z) < 13; // dekat bianglala: mundur & dongak
    const fid = onFun(self), fq = fid ? funPos(fid, now, second) : null;
    const reach = self.emote?.k === 'fish' && self.z > 55 ? 9 : home ? 5.6 : up ? 9 : fq ? 8.5 : big ? 10 : 6.8;
    const chute = sliding() >= 0 ? slidePos(sliding()) : null;
    const focus = (fq && { x: fq.x, y: fq.seat - 1, z: fq.z }) || up || chute || (bed ? { x: -8, y: 0, z: -8.6 } : { x: self.x, y: heightAt(self.x, self.z), z: self.z });
    const high = home ? 6.8 : up ? 3 : seated ? 2.8 : 4.2;
    const tilt = bed ? 0 : big ? pitch + .2 : pitch, rise = home ? 1.3 : 1.8;
    const eye = [focus.x + Math.sin(yaw) * reach, focus.y + Math.max(.9, high - Math.max(0, tilt) * 2.6 - Math.min(0, tilt) * 6), focus.z + Math.cos(yaw) * reach];
    // kamera tidak menembus lereng gunung
    if (focus.x < -56) for (const k of [1, .66, .4]) eye[1] = Math.max(eye[1], focus.y + 1 + (heightAt(focus.x + (eye[0] - focus.x) * k, focus.z + (eye[2] - focus.z) * k) + 1.3 - focus.y - 1) / k);
    const target = [focus.x, focus.y + rise + tilt * reach, focus.z];
    // rumah menutupi pemain? (dicek di garis antara kamera dan pemain)
    const hidden = home || [.15, .3, .45, .6, .75].some((k) => inside({ x: self.x + (eye[0] - self.x) * k, z: self.z + (eye[2] - self.z) * k }));
    const atDoor = [self, ...(online ? [other] : [])].some((a) => Math.hypot(a.x - HOUSE.door, a.z - HOUSE.z2) < 2);
    door += ((atDoor ? 1 : 0) - door) * Math.min(1, dt * 6);
    // hanya gambar yang dekat pemain supaya tetap ringan (benda besar selalu digambar)
    const night = phase === 'malam';
    let boxes = [...worldBoxes(state, now, night, focus), ...landBoxes(now, night), ...houseBoxes(hidden, eye, door, night), ...parkBoxes(now), ...startPost(), ...fairBoxes(now, night, [self, ...(online ? [other] : [])].some((a) => a.emote?.swing)), ...bagBoxes(hitAt, now), ...mountainBoxes(now, night, focus), ...coastBoxes(now, focus), ...heldFishBoxes(self, heightAt(self.x, self.z), now), ...(online ? heldFishBoxes(other, heightAt(other.x, other.z), now) : []), ...fireworksBoxes(now)]
      .filter((b) => b[1] > 7 || b[3] > 8 || b[5] > 8 || Math.hypot(b[0] - focus.x, b[2] - focus.z) < 36)
      .filter((b) => !blocksView(b, eye, focus)).concat(farBoxes(focus, night));
    const at_ = (list, x, z) => { const y = heightAt(x, z); return y ? list.map((b) => [b[0], b[1] + y, ...b.slice(2)]) : list; };
    const person = (a, look, isSecond) => {
      if (a.emote?.k === 'slide') { // duduk meluncur
        const age = (Date.now() - a.emote.at) / 1000;
        if (age < SLIDE.time) {
          const p = slidePos(age);
          boxes.push(...splash(age));
          return boxes.push(...sitBoxes({ ...a, x: p.x, z: p.z, r: -Math.PI / 2 + .5 }, look, isSecond, now, p.y + (p.done ? -.5 : .15)));
        }
      }
      if (inPool(a.x, a.z) && riding(a) < 0 && a.emote?.k !== 'sit') { // berenang
        return boxes.push(...swimmerBoxes(a, lookNumber(look, 'shirt', Number(isSecond)), lookNumber(look, 'hair', Number(isSecond)), !(look?.gender ?? (isSecond ? 1 : 0)), now));
      }
      const fun = onFun(a);
      if (fun) { const q = funPos(fun, now, isSecond); return boxes.push(...sitBoxes({ ...a, x: q.x, z: q.z, r: q.r }, look, isSecond, now, q.seat)); }
      if (a.emote?.k === 'sit') {
        const e = a.emote, q = e.swing ? swingPos(now, isSecond, true) : null;
        const at = q ? { ...a, x: q.x, z: q.z } : a, seat = q ? q.y : e.seat;
        if (e.food) boxes.push(...heart(a.x, 2.7 + Math.sin(now / 250) * .1, a.z, .3));
        const snack = e.snack && Date.now() - e.at < 20000 ? foodBoxes(at, e.snack, now, .25) : [];
        return boxes.push(...at_([...sitBoxes(at, look, isSecond, now, seat), ...snack], a.x, a.z));
      }
      if (a.dride) { // naik lumba-lumba pink di pantai
        const p = dolphinAt(now / 1000), yaw = Math.atan2(dolphinAt(now / 1000 + .15)[0] - p[0], dolphinAt(now / 1000 + .15)[2] - p[2]);
        return boxes.push(...sitBoxes({ ...a, x: p[0], z: p[2], r: yaw }, look, isSecond, now, p[1] + .85));
      }
      const age = riding(a);
      if (age < 0) return boxes.push(...at_([...avatarBoxes(a, look, isSecond, now), ...actionBoxes(a, now)], a.x, a.z));
      const p = ridePos(age, isSecond);
      boxes.push(...gondola(p), ...sitBoxes({ ...a, x: p.x, z: p.z, r: 0 }, look, isSecond, now, p.y + 1.05));
    };
    const kid = khaiId(state), kl = state.look[kid], kTwo = S.room.memberIds[1] === kid;
    const statues = khaiSpots().map((p) => (khaiShown(p) && Math.hypot(p.x - focus.x, p.z - focus.z) < 40 ? p : null));
    for (const p of statues) if (p) boxes.push(...at_(sitBoxes({ x: p.x, z: p.z, r: p.r }, kl, kTwo, now, p.seat), p.x, p.z));
    // warga tahun baru: jalan ke puncak kemah & ngumpul mulai 23:30, joget pas lewat tengah malam
    for (const npc of nyeNPCs(now, focus)) boxes.push(...at_(avatarBoxes(npc.a, npc.look, false, now), npc.a.x, npc.a.z));
    // yang tidur tetap kelihatan di kasur, walaupun sedang tidak membuka dunia
    const rest = (id, isSecond) => boxes.push(...sleepBoxes(isSecond, lookNumber(state.look[id], 'shirt', Number(isSecond)), lookNumber(state.look[id], 'hair', Number(isSecond)), state.furn.bed, now));
    if (bed) rest(me, second); else person(self, state.look[me], second);
    if (asleep(partner)) rest(partner, !second); else if (online) person(other, state.look[partner], !second);
    if (bed && asleep(partner)) for (let i = 0; i < 3; i++) { const p = (now / 2200 + i / 3) % 1; boxes.push(...heart(-8 + Math.sin(now / 500 + i) * .2, 1.4 + p * 1.4, -7.6, .45 * (1 - p))); }
    heartSpots(today()).forEach(([x, z], i) => {
      if (found()[i]) return;
      if (claiming < 0 && !up && Math.hypot(self.x - x, self.z - z) < 1.2) claim(i);
      if (Math.hypot(x - focus.x, z - focus.z) < 36) boxes.push(...heart(x, heightAt(x, z) + 1 + Math.sin(now / 350 + i) * .18, z, .7));
    });
    if (pet && Math.hypot(buddy.x - self.x, buddy.z - self.z) > 40 && !state.noPet?.[me]) { buddy.x = self.x; buddy.z = self.z; }
    if (pet) { // hewan kita ikut jalan, masuk rumah lewat pintu
      const stored = state.noPet?.[me];
      const goal = stored ? (inside(buddy) ? { x: -2.5, z: -6.5 } : { x: HOUSE.door, z: HOUSE.z2 - .9 }) : inside(buddy) === home ? self : { x: HOUSE.door, z: HOUSE.z2 + (home ? -.9 : .9) };
      const through = !stored && Math.abs(buddy.x - HOUSE.door) < .5 && Math.abs(buddy.z - HOUSE.z2) < 1.2 && inside(buddy) !== home;
      if (stored && !inside(buddy)) { buddy.x = -2.5; buddy.z = -6.5; } // langsung pulang
      let tx = through ? HOUSE.door : goal.x, tz = through ? HOUSE.z2 + (home ? -1.4 : 1.4) : goal.z;
      const side = goal === self && (self.emote?.k === 'sit' || self.emote?.k === 'wahana'); // saat duduk, pet minggir supaya tidak menutupi
      if (inPool(tx, tz)) { tx = 24.6; tz = Math.max(17, Math.min(29, self.z)); } // pet tunggu di pinggir kolam
      if (side) { tx = self.x + Math.cos(self.r) * 1.9; tz = self.z - Math.sin(self.r) * 1.9; }
      const dx = tx - buddy.x, dz = tz - buddy.z, gap = Math.hypot(dx, dz), keep = goal === self && self.emote?.k !== 'sit' ? 1.6 : 0;
      buddy.moving = gap > keep + .05;
      if (buddy.moving) { const go = Math.min(gap - keep, 6.2 * dt); buddy.x += (dx / gap) * go; buddy.z += (dz / gap) * go; buddy.r = Math.atan2(dx, dz); }
      boxes.push(...at_(petBoxes(buddy, pet.species, pet.wear, now), buddy.x, buddy.z));
    }
    if (online && !bed && Math.hypot(self.x - other.x, self.z - other.z) < 2.2) { // berdekatan: muncul hati
      for (let i = 0; i < 3; i++) {
        const p = (now / 1800 + i / 3) % 1;
        boxes.push(...heart((self.x + other.x) / 2 + Math.sin(now / 400 + i) * .3, heightAt(self.x, self.z) + 2.6 + p * 1.5, (self.z + other.z) / 2, .5 * (1 - p)));
      }
    }
    boxes = boxes.concat(sky.boxes(now, eye, focus, yaw, Math.atan2(target[1] - eye[1], reach), !!self.emote?.gaze, night, near(HILL, 10)));
    // mic nyala otomatis selama duduk di api unggun
    if (self.emote?.fire && !talk) talk = startTalk(root, me, partner, !second, nameOf(partner));
    else if (!self.emote?.fire && talk) { talk(); talk = null; }
    if (now - heard > 90) { // suara mengikuti tempat
      heard = now;
      const far = (x, z, max) => Math.max(0, 1 - Math.hypot(self.x - x, self.z - z) / max);
      ambience({
        sea: Math.max(0, Math.min(1, (self.z - 34) / 22)),
        fall: Math.max(far(...around(24, 1.25), 30), far(...around(36, 1.25), 24), far(...around(10, 1.25), 14)),
        high: Math.min(1, heightAt(self.x, self.z) / 24), fire: far(...PEAK, 14), night,
        ride: !!onFun(self) || riding(self) >= 0, quiet: !!self.emote?.fire,
      });
    }
    engine.render(boxes, eye, target, LIGHTS[phase], mountainScenery());
    const sign = Math.hypot(self.x - BAG[0], self.z - BAG[1]) < 16 && engine.project(BAG[0], 2.75, BAG[1]);
    bagTag.hidden = !sign;
    if (sign) bagTag.style.transform = `translate(${sign[0]}px, ${sign[1]}px) translate(-50%, -100%)`;
    khaiSpots().forEach((p, i) => {
      const xy = statues[i] && Math.hypot(p.x - self.x, p.z - self.z) < 26 && engine.project(p.x, heightAt(p.x, p.z) + p.seat + 2, p.z);
      khaiTags[i].hidden = !xy;
      if (xy) khaiTags[i].style.transform = `translate(${xy[0]}px,${xy[1]}px) translate(-50%,-100%)`;
    });
    const napping = asleep(partner);
    [[self, bed ? 'Kamu 💤' : 'Kamu', true, bed && (second ? -7.45 : -8.55)], [other, `${nameOf(partner)}${napping ? ' 💤' : ''}`, online || !!napping, napping && (second ? -8.55 : -7.45)]].forEach(([a, name, show, pillow], i) => {
      const q = onFun(a) && funPos(onFun(a), now, (i === 0) === second);
      const at = q ? { x: q.x, y: q.seat - .6, z: q.z } : i === 0 && chute ? chute : riding(a) >= 0 ? ridePos(riding(a), (i === 0) === second) : { x: a.x, y: heightAt(a.x, a.z), z: a.z };
      const p = show && (pillow ? engine.project(pillow, 1.9, -7.9) : engine.project(at.x, at.y + (riding(a) >= 0 ? 3.3 : 2.85), at.z));
      tags[i].hidden = !p;
      const said = talkBox.say(i === 0 ? me : partner); // gelembung chat di atas kepala
      if (p) { tags[i].textContent = said || name; tags[i].classList.toggle('w-say', !!said); tags[i].style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -100%)`; }
    });
    if (fishing?.meter) { // bar naik-turun
      const k = ((now - fishing.t0) / 900) % 2;
      fishing.power = Math.max(0, Math.min(1, k < 1 ? k : 2 - k));
      fishing.fill.style.height = `${fishing.power * 100}%`;
    }
    const list = choices(), signature = list.map((c) => c[0]).join('|') + SPOTS.plots.findIndex((q) => near(q, 1.3)); // beda petak, beda tombol
    if (signature !== buttons) {
      buttons = signature;
      actions.replaceChildren(...list.map(([text, fn, cls]) => h('button.primary', { class: cls || '', onclick: () => run(async () => fn()) }, text)));
    }
  }

  function close() {
    closed = true;
    cancelAnimationFrame(raf);
    endFish(); talkBox.destroy(); closeMap?.(); soundStop();
    talk?.(); sky.close();
    document.removeEventListener('visibilitychange', hidden_);
    offs.forEach((off) => off());
    removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', lift);
    setDoc(posRef(me), { x: self.x, z: self.z, r: self.r, at: 0 }).catch(() => {});
    engine?.destroy();
    leaveFull();
    root.remove();
  }
  // pertama kali masuk: pilih karakter dulu
  getDoc(stateRef).then((s) => { if (!closed && s.data()?.look?.[me]?.gender === undefined) run(wardrobe); });
  note.textContent = new Date().getHours() >= 18 || new Date().getHours() < 5 ? '💞 Pulau Cinta. Mau lihat bintang? 🗺️ lalu Bukit Bintang' : '💞 Selamat datang di Pulau Cinta';
  setTimeout(() => { if (/^💞/.test(note.textContent)) note.textContent = ''; }, 6000);
  raf = requestAnimationFrame(frame);
}

export const worldCard = () => h('div.card', {}, h('h4', {}, '💞 Pulau Cinta (3D)'),
  h('p.muted', {}, 'Pulau kalian berdua: balap buggy, pantai, kemah di puncak gunung, bianglala, padang bunga, wahana, jajan, kado romantis, jual ikan, cari 10 hati, waterpark, samsak, peluk, lihat bintang jatuh, tidur berdua, hias rumah, berkebun, dan mancing. Pasanganmu muncul kalau dia juga sedang masuk.'),
  h('button.primary', { onclick: () => openWorld() }, 'Masuk Pulau Cinta'));
