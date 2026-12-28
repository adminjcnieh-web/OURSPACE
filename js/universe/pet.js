// OUR PET: satu hewan bersama, realtime, dengan quest, toko, dan pencapaian.
import { db, ref, onSnapshot, setDoc, updateDoc, runTransaction, serverTimestamp } from '../core/firebase.js';
import { h, run, form, toast } from '../core/utils.js';
import { S, nameOf, track, emit } from '../core/state.js';
import { ACTIONS, DAILY, WEEKLY, SHOP, SPECIES, STAT_NAMES, DURATION, DOING, dayNo, weekNo, levelOf, current } from './data.js';
import { petSvg } from './art.js';
import { pleaActive, nextPlea } from './plea.js';
import { khaiId } from '../world/khai.js';

export let pet = null;
let root, tab = 'care', lastSeen = 0, anim = null, animTimer, loaded = false;
let worldState = {};
const amPapah = () => khaiId(worldState) === S.user.uid;
const petRef = () => ref('pet', 'state');
const who = (id) => (id === S.user.uid ? S.me?.name || 'Kamu' : S.partner?.name || 'Pasanganmu');
const denied = (e) => (e.code === 'permission-denied'
  ? new Error('Ditolak Firebase. Pastikan rules baru sudah di-Publish, atau tunggu jedanya habis.') : e);

export function initPet(el) {
  root = el;
  track(onSnapshot(ref('games', 'world'), (s) => { worldState = s.data() || {}; }, () => {}));
  // celoteh berganti tiap beberapa detik selama halaman pet terbuka
  setInterval(() => {
    const bubble = S.view === 'pet' && pleaActive() && root.querySelector('.pet-say');
    if (bubble) bubble.textContent = nextPlea(amPapah());
  }, 6000);
  track(onSnapshot(petRef(), (s) => {
    const data = s.data({ serverTimestamps: 'estimate' }) || null;
    const at = data?.last?.at?.toMillis?.() || 0;
    if (at > lastSeen && Date.now() - at < 8000 && data.last.a === 'pet') {
      anim = data.last.a;
      clearTimeout(animTimer);
      animTimer = setTimeout(() => { anim = null; draw(); }, 6000);
    }
    lastSeen = Math.max(lastSeen, at);
    if (loaded && pet && data && levelOf(data.xp) > levelOf(pet.xp)) toast(`🎉 ${data.name} naik ke level ${levelOf(data.xp)}!`);
    loaded = true;
    pet = data;
    emit('pet', pet);
    draw();
  }, (e) => { root.replaceChildren(h('div.empty', {}, denied(e).message)); }));
  setInterval(() => { if (S.view === 'pet') draw(); }, 30000);
}

async function adopt() {
  const v = await form('Adopsi hewan bersama', [
    { name: 'species', label: 'Jenis', options: Object.entries(SPECIES), value: 'cat' },
    { name: 'name', label: 'Nama', value: 'Mochi', required: true },
  ], 'Adopsi');
  if (!v) return;
  await setDoc(petRef(), {
    species: v.species, name: v.name.trim().slice(0, 20), born: serverTimestamp(), xp: 0, coins: 20,
    stats: { full: 70, happy: 70, energy: 70, clean: 70, love: 50 }, statsAt: serverTimestamp(),
    last: { a: 'adopt', by: S.user.uid, at: serverTimestamp() }, cd: {}, day: 0, daily: {}, claimed: [],
    week: 0, weekly: {}, weekClaimed: [], total: {}, by: {}, streak: 0, streakDay: 0, owned: [], wear: {}, log: [],
  }).catch((e) => { throw denied(e); });
}

// Selama satu kegiatan berjalan, yang lain menunggu. Elus boleh, kecuali saat tidur.
function blockedBy(p, a) {
  if (a === 'visit' || a === 'memory') return null;
  const now = doing(p);
  return now && (a !== 'pet' || now.a === 'sleep') ? now : null;
}
const busyText = (now) => `${DOING[now.a].replace('Lagi', 'Masih')}, tunggu ${Math.ceil(now.left / 60000)} menit lagi ya.`;

export function doAction(a, quiet = false) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(petRef())).data();
    if (!p) return;
    const [, , xp, coins, wait, effect] = ACTIONS[a];
    const left = (p.cd[a]?.toMillis?.() || 0) + wait * 60000 - Date.now();
    if (left > 0) { if (quiet) return; throw new Error(`Tunggu ${Math.ceil(left / 60000)} menit lagi ya.`); }
    const busy = blockedBy(p, a);
    if (busy) throw new Error(busyText(busy));
    const stats = current(p);
    for (const [k, v] of Object.entries(effect)) stats[k] = Math.max(10, Math.min(100, stats[k] + v));
    const day = dayNo(), week = weekNo(day), sameDay = p.day === day, sameWeek = p.week === week;
    const log = [{ a, by: S.user.uid, ms: Date.now() }, ...(p.log || [])].slice(0, 8);
    tx.update(petRef(), {
      stats, statsAt: serverTimestamp(), last: { a, by: S.user.uid, at: serverTimestamp() },
      [`cd.${a}`]: serverTimestamp(), xp: p.xp + xp, coins: p.coins + coins,
      day, daily: sameDay ? { ...p.daily, [a]: (p.daily[a] || 0) + 1 } : { [a]: 1 }, claimed: sameDay ? p.claimed : [],
      week, weekly: sameWeek ? { ...p.weekly, [a]: (p.weekly[a] || 0) + 1 } : { [a]: 1 }, weekClaimed: sameWeek ? p.weekClaimed : [],
      [`total.${a}`]: (p.total[a] || 0) + 1, [`by.${S.user.uid}`]: (p.by[S.user.uid] || 0) + 1,
      streakDay: day, streak: sameDay ? p.streak : p.streakDay === day - 1 ? p.streak + 1 : 1,
      log: a === 'visit' ? p.log : log,
    });
  }).catch((e) => { if (!quiet) throw denied(e); console.warn(e); });
}

const claim = (id, weekly) => runTransaction(db, async (tx) => {
  const p = (await tx.get(petRef())).data();
  const [a, goal, xp, coins] = (weekly ? WEEKLY : DAILY)[id];
  const field = weekly ? 'weekClaimed' : 'claimed';
  const progress = weekly ? p.weekly : p.daily;
  if ((progress[a] || 0) < goal || p[field].includes(id)) return;
  tx.update(petRef(), { [field]: [...p[field], id], xp: p.xp + xp, coins: p.coins + coins, last: { a: 'claim', q: id, by: S.user.uid, at: serverTimestamp() } });
}).then(() => toast('🎁 Hadiah quest diambil!')).catch((e) => { throw denied(e); });

const shopAction = (id) => runTransaction(db, async (tx) => {
  const p = (await tx.get(petRef())).data();
  const [slot, , , price] = SHOP[id];
  if (p.owned.includes(id)) {
    tx.update(petRef(), { [`wear.${slot}`]: p.wear[slot] === id ? '' : id });
  } else {
    if (p.coins < price) throw new Error('Koin belum cukup.');
    tx.update(petRef(), { owned: [...p.owned, id], coins: p.coins - price, last: { a: 'buy', q: id, by: S.user.uid, at: serverTimestamp() } });
  }
}).catch((e) => { throw denied(e); });

// Kegiatan yang sedang berlangsung dihitung dari waktu server, jadi sama di kedua HP.
function doing(p = pet) {
  let best = null;
  for (const [a, minutes] of Object.entries(DURATION)) {
    const start = p.cd[a]?.toMillis?.();
    const left = start ? start + minutes * 60000 - Date.now() : 0;
    if (left > 0 && (!best || start > best.start)) best = { a, start, left };
  }
  return best;
}

function moodOf(stats, activity) {
  if (activity) return { feed: 'eat', drink: 'eat', sleep: 'sleep' }[activity] || 'happy';
  const low = Object.values(stats).filter((v) => v < 25).length;
  if (low >= 3) return 'sick';
  if (stats.energy < 25) return 'sleep';
  if (stats.full < 30 || stats.happy < 30) return 'sad';
  return 'normal';
}

function stage() {
  const stats = current(pet);
  const now = doing();
  const activity = anim || now?.a || '';
  const mood = moodOf(stats, activity);
  const icon = (slot) => SHOP[pet.wear[slot]]?.[1];
  const art = h('button.pet-art', { class: activity ? `do-${activity}` : `is-${mood}`, onclick: () => run(() => doAction('pet')), 'aria-label': 'Elus' });
  art.innerHTML = petSvg(pet.species, mood, pet.wear, activity, icon('food'), icon('toy')); // SVG buatan aplikasi, tanpa teks pengguna
  const recent = pet.last && ACTIONS[pet.last.a];
  const say = activity ? '' : mood === 'sick' ? 'Aku nggak enak badan… rawat aku ya' : stats.full < 30 ? 'Aku lapar 🥺' : stats.energy < 25 ? 'Ngantuk…' : stats.clean < 30 ? 'Aku kotor nih' : stats.happy > 75 ? 'Aku senang banget! 💜' : 'Main sama aku, yuk';
  return h('div.pet-stage', { class: activity === 'walk' ? 'walking' : '' },
    h('div.pet-say', {}, pleaActive() ? nextPlea(amPapah()) : now ? `${DOING[now.a]} · ${Math.ceil(now.left / 60000)} mnt lagi` : say),
    art,
    h('p.pet-log', {}, recent ? `${who(pet.last.by)} ${ACTIONS[pet.last.a][6]} ${pet.last.a === 'memory' ? '' : pet.name}` : `${who(pet.last?.by)} merawat ${pet.name}`));
}

function careTab() {
  const stats = current(pet);
  return [
    h('div.stats', {}, Object.entries(STAT_NAMES).map(([k, label]) => h('div.stat', {},
      h('span', {}, label), h('progress', { max: 100, value: stats[k], class: stats[k] < 30 ? 'low' : '' }), h('small', {}, `${stats[k]}`)))),
    h('div.acts', {}, Object.entries(ACTIONS).filter(([k]) => !['visit', 'memory'].includes(k)).map(([k, [icon, label, , , wait]]) => {
      const left = (pet.cd[k]?.toMillis?.() || 0) + wait * 60000 - Date.now();
      const busy = blockedBy(pet, k);
      return h('button', { class: busy || left > 0 ? 'cool' : '', onclick: () => run(() => doAction(k)) }, h('b', {}, icon), label,
        busy ? h('small', {}, busy.a === 'sleep' ? '💤 tidur' : 'sibuk') : left > 0 && h('small', {}, `${Math.ceil(left / 60000)} mnt`));
    })),
    h('div.card', {}, h('h4', {}, 'Aktivitas terbaru'), (pet.log || []).map((l) => h('small.muted', {},
      `${who(l.by)} ${ACTIONS[l.a]?.[6] || ''} · ${new Date(l.ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`))),
  ];
}

function questTab() {
  const today = dayNo();
  const list = (title, quests, weekly) => {
    const same = weekly ? pet.week === weekNo(today) : pet.day === today;
    const progress = same ? (weekly ? pet.weekly : pet.daily) : {};
    const claimed = same ? (weekly ? pet.weekClaimed : pet.claimed) : [];
    return h('div.card', {}, h('h4', {}, title), Object.entries(quests).map(([id, [a, goal, xp, coins, label]]) => {
      const n = Math.min(goal, progress[a] || 0);
      return h('div.quest', {}, h('div', {}, h('b', {}, label), h('small.muted', {}, `${n}/${goal} · +${xp} XP · +${coins} 🪙`), h('progress', { max: goal, value: n })),
        claimed.includes(id) ? h('span', {}, '✅') : h('button.primary', { disabled: n < goal, onclick: () => run(() => claim(id, weekly)) }, 'Ambil'));
    }));
  };
  return [list('Misi harian', DAILY, false), list('Misi mingguan', WEEKLY, true)];
}

const shopTab = () => [h('div.shop', {}, Object.entries(SHOP).map(([id, [slot, icon, name, price]]) => {
  const owned = pet.owned.includes(id), on = pet.wear[slot] === id;
  return h('button.card', { class: on ? 'on' : '', onclick: () => run(() => shopAction(id)) },
    h('b', {}, icon), name, h('small.muted', {}, on ? 'Dipakai' : owned ? 'Pakai' : `${price} 🪙`));
}))];

function statsTab() {
  const total = Object.values(pet.total).reduce((a, b) => a + b, 0);
  const goals = [['🐣', 'Adopsi pertama', true], ['🤝', '10 perawatan', total >= 10], ['💪', '50 perawatan', total >= 50], ['🔥', '3 hari berturut-turut', pet.streak >= 3],
    ['🌟', '7 hari berturut-turut', pet.streak >= 7], ['🏅', 'Level 5', levelOf(pet.xp) >= 5], ['🏆', 'Level 10', levelOf(pet.xp) >= 10]];
  return [h('div.card', {}, h('h4', {}, 'Perawatan bersama'), h('p', {}, `Total ${total} kali · ${pet.streak} hari berturut-turut`),
    Object.entries(pet.by).map(([id, n]) => h('small.muted', {}, `${who(id)}: ${n} kali`))),
  h('div.card', {}, h('h4', {}, 'Pencapaian'), goals.map(([icon, label, done]) => h('div', { class: done ? '' : 'locked' }, `${done ? icon : '🔒'} ${label}`)))];
}

function draw() {
  if (!root || !S.user) return;
  if (!pet) {
    root.replaceChildren(h('div.empty', {}, h('div.logo', {}, '🐾'), h('h2', {}, 'Belum ada hewan'), 'Pilih satu untuk dirawat berdua.',
      h('button.primary', { onclick: () => run(adopt) }, 'Adopsi sekarang')));
    return;
  }
  const scroll = root.querySelector('.scroll')?.scrollTop || 0;
  const level = levelOf(pet.xp);
  const tabs = { care: 'Rawat', quest: 'Quest', shop: 'Koleksi', stats: 'Prestasi' };
  const body = h('div.scroll', {}, stage(),
    h('div.chips', {}, Object.entries(tabs).map(([k, label]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, label))),
    ({ care: careTab, quest: questTab, shop: shopTab, stats: statsTab })[tab]());
  root.replaceChildren(h('header.page-head', {}, h('div.row.between', {}, h('h2', {}, `🐾 ${pet.name}`), h('b', {}, `🪙 ${pet.coins}`)),
    h('small.muted', {}, `Level ${level} · ${pet.xp % 100}/100 XP`), h('progress.xp', { max: 100, value: pet.xp % 100 })), body);
  body.scrollTop = scroll;
}
