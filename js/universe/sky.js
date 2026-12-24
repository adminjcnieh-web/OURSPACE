// OUR SKY: langit mengikuti waktu, bintang kenangan, dan konstelasi.
import { ref, col, onSnapshot, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp } from '../core/firebase.js';
import { h, run, form, modal, toast, fmtDate, toDate, confirmBox, dayKey } from '../core/utils.js';
import { S, on, track, nameOf } from '../core/state.js';
import { countdown } from '../extras/shared.js';
import { levelOf } from './data.js';
import { doAction, pet } from './pet.js';

let root, stars = [], loaded = false, petData = null;
const ICONS = ['⭐', '🌟', '💫', '💜', '🌙', '🌸', '🎂', '✈️', '🍜', '🎵'];
const made = new Set();

export function initSky(el) {
  root = el;
  track(onSnapshot(col('stars'), (s) => {
    const next = s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).sort((a, b) => toDate(a.createdAt) - toDate(b.createdAt));
    const fresh = loaded ? next.filter((x) => !stars.some((y) => y.id === x.id)) : [];
    stars = next; loaded = true;
    fresh.forEach(celebrate);
    draw(); autoStars();
  }, () => { root.replaceChildren(h('div.empty', {}, 'OUR SKY belum bisa dibuka. Publish dulu rules yang baru.')); }));
  on('pet', (p) => { petData = p; autoStars(); if (S.view === 'sky') draw(); });
  on('view', (v) => { if (v === 'sky') { draw(); autoStars(); } });
  on('room', () => { if (S.view === 'sky') draw(); });
}

// Beberapa bintang yang datang bersamaan dirayakan sekali saja supaya tidak ramai.
let queue = [], queueTimer;
function celebrate(star) {
  queue.push(star);
  clearTimeout(queueTimer);
  queueTimer = setTimeout(() => {
    toast(queue.length > 1 ? `✨ ${queue.length} bintang baru di OUR SKY` : `✨ Bintang baru: ${queue[0].title}`);
    for (let i = 0; i < 10; i++) {
      const e = h('i.firework', { style: `left:${5 + Math.random() * 90}%;top:${30 + Math.random() * 40}%;animation-delay:${Math.random() / 2}s` }, queue[i % queue.length].icon);
      document.body.append(e);
      setTimeout(() => e.remove(), 2200);
    }
    queue = [];
  }, 900);
}

// Bintang otomatis memakai ID tetap, sehingga tidak bisa diklaim dua kali.
function autoStars() {
  if (!loaded) return;
  const p = petData;
  const total = p ? Object.values(p.total).reduce((a, b) => a + b, 0) : 0;
  const goals = [
    ['room', true, 'Ruang kita dimulai', 'Hari pertama room kita dibuat.', '🏠'],
    ['adopt', !!p, 'Keluarga kecil', 'Hari pertama kita mengadopsi hewan.', '🐣'],
    ['care50', total >= 50, 'Orang tua yang rajin', 'Sudah 50 kali merawat bersama.', '🤝'],
    ['streak3', p?.streak >= 3, 'Tiga hari tanpa putus', 'Membuka langit aurora.', '🔥'],
    ['streak7', p?.streak >= 7, 'Seminggu penuh cinta', 'Merawat 7 hari berturut-turut.', '🌟'],
    ['level3', p && levelOf(p.xp) >= 3, 'Tumbuh bersama', 'Hewan kita mencapai level 3.', '🌱'],
    ['level5', p && levelOf(p.xp) >= 5, 'Bintang jatuh', 'Level 5, membuka hujan meteor.', '🌠'],
    ['level10', p && levelOf(p.xp) >= 10, 'Semesta kita', 'Hewan kita mencapai level 10.', '🪐'],
    ['quest', p && (p.claimed.length || p.weekClaimed.length), 'Misi pertama', 'Menyelesaikan quest bersama.', '🎯'],
  ];
  if (S.room?.anniversary && S.room.anniversary.slice(5) === dayKey(new Date()).slice(5)) {
    goals.push([`anniv${new Date().getFullYear()}`, true, 'Happy anniversary', 'Satu putaran matahari lagi bersamamu.', '💞']);
  }
  goals.forEach(([key, done, title, desc, icon]) => {
    const id = `auto_${key}`;
    if (!done || made.has(id) || stars.some((s) => s.id === id)) return;
    made.add(id);
    setDoc(ref('stars', id), { from: S.user.uid, kind: 'auto', title, desc, icon, date: dayKey(new Date()), notes: {}, createdAt: serverTimestamp() }).catch((e) => console.warn(e));
  });
}

async function newStar(kind) {
  const v = await form(kind === 'gift' ? `Kirim bintang untuk ${S.partner?.name || 'dia'}` : 'Bintang kenangan', [
    { name: 'title', label: kind === 'gift' ? 'Judul' : 'Nama kenangan', required: true },
    { name: 'desc', label: kind === 'gift' ? 'Pesanmu' : 'Cerita', type: 'textarea', required: true },
    { name: 'date', label: 'Tanggal', type: 'date', value: dayKey(new Date()), required: true },
    { name: 'icon', label: 'Ikon', options: ICONS.map((x) => [x, x]), value: '⭐' },
  ], kind === 'gift' ? 'Kirim' : 'Simpan');
  if (!v) return;
  await addDoc(col('stars'), { from: S.user.uid, kind, title: v.title.slice(0, 80), desc: v.desc.slice(0, 1000), date: v.date, icon: v.icon, notes: {}, createdAt: serverTimestamp() });
}

function openStar(s) {
  if (pet) doAction('memory', true);
  const m = modal(`${s.icon} ${s.title}`, h('div', {},
    h('small.muted', {}, `${fmtDate(`${s.date}T00:00`)} · ${s.kind === 'auto' ? 'Pencapaian' : `dari ${nameOf(s.from)}`}`),
    h('p.pre', {}, s.desc),
    Object.entries(s.notes || {}).map(([id, text]) => h('p.card.pre', {}, `${nameOf(id)}: ${text}`)),
    h('button.primary', {
      onclick: () => run(async () => {
        const v = await form('Pesan di bintang ini', [{ name: 'text', label: 'Pesanmu', value: s.notes?.[S.user.uid], required: true }]);
        if (!v) return;
        await updateDoc(ref('stars', s.id), { [`notes.${S.user.uid}`]: v.text.slice(0, 300) });
        m.close();
      }),
    }, '💌 Tulis pesan'),
    s.from === S.user.uid && s.kind !== 'auto' && h('button.ghost', {
      onclick: () => run(async () => { if (await confirmBox('Hapus bintang ini?', 'Hapus')) { await deleteDoc(ref('stars', s.id)); m.close(); } }),
    }, 'Hapus')));
}

const hash = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
// posisi tetap: tiap 5 bintang membentuk satu konstelasi
const spot = (s, i) => {
  const group = Math.floor(i / 5), n = hash(s.id);
  return [8 + (group % 3) * 29 + (n % 24), 8 + (Math.floor(group / 3) % 3) * 22 + ((n >> 8) % 18)];
};

function skyBox() {
  const hour = new Date().getHours();
  const phase = hour >= 5 && hour < 10 ? 'pagi' : hour >= 10 && hour < 15 ? 'siang' : hour >= 15 && hour < 18 ? 'sore' : 'malam';
  const aurora = petData?.streak >= 3, meteor = petData && levelOf(petData.xp) >= 5;
  const pts = stars.map(spot);
  const lines = pts.map((p, i) => (i % 5 ? `M${pts[i - 1][0]} ${pts[i - 1][1]}L${p[0]} ${p[1]}` : '')).join('');
  const svg = h('div.lines');
  svg.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${lines}" fill="none" stroke="#fff8" stroke-width=".25"/></svg>`; // hanya angka
  return h('div.sky', { class: `${phase}${aurora ? ' aurora' : ''}` },
    h('div.orb'), [1, 2, 3].map((i) => h(`div.cloud.c${i}`)),
    phase === 'malam' && Array.from({ length: 30 }, (_, i) => h('i.twinkle', { style: `left:${(i * 37) % 100}%;top:${(i * 53) % 85}%;animation-delay:${(i % 7) / 3}s` })),
    meteor && h('div.meteor'), svg,
    stars.map((s, i) => h('button.star', { style: `left:${pts[i][0]}%;top:${pts[i][1]}%`, onclick: () => openStar(s), 'aria-label': s.title }, s.icon)),
    h('div.sky-label', {}, `Selamat ${phase} 💜`));
}

function draw() {
  if (!root || !loaded) return;
  const scroll = root.querySelector('.scroll')?.scrollTop || 0;
  const born = S.room?.createdAt ? Math.floor((Date.now() - toDate(S.room.createdAt)) / 864e5) + 1 : 1;
  const c = countdown(S.room?.anniversary);
  const care = petData ? Object.values(petData.total).reduce((a, b) => a + b, 0) : 0;
  const body = h('div.scroll', {}, skyBox(),
    h('div.row', {}, h('button.primary', { onclick: () => run(() => newStar('gift')) }, '💫 Kirim bintang'), h('button.ghost', { onclick: () => run(() => newStar('memory')) }, '＋ Kenangan')),
    h('div.card', {}, h('h4', {}, 'Waktu bersama'), h('p', {}, `Room ini sudah berumur ${born} hari`),
      c ? [h('p', {}, `Bersama ${c.together} hari`), h('p', {}, c.left ? `${c.left} hari lagi menuju anniversary ke-${c.years}` : '🎉 Hari ini anniversary kalian!')]
        : h('small.muted', {}, 'Atur tanggal jadian di ✨ Kita → Kalender.'),
      h('small.muted', {}, `${stars.length} bintang · ${Math.floor(stars.length / 5)} konstelasi lengkap · ${care} kali merawat`)),
    h('div.card', {}, h('h4', {}, 'Daftar bintang'), stars.length ? [...stars].reverse().map((s) => h('button.star-row', { onclick: () => openStar(s) }, `${s.icon} ${s.title}`)) : h('small.muted', {}, 'Belum ada bintang.')));
  root.replaceChildren(h('header.page-head', {}, h('h2', {}, '🌌 Our Sky')), body);
  body.scrollTop = scroll;
}
