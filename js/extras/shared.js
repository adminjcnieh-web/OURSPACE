// Catatan, kalender + pengingat, anniversary, musik, memories, favorit.
import { col, ref, roomRef, query, orderBy, where, onSnapshot, addDoc, updateDoc, deleteDoc, getDocs, serverTimestamp } from '../core/firebase.js';
import { h, run, form, confirmBox, toast, fmtDate, safeUrl, safeImg, dayKey, modal } from '../core/utils.js';
import { S, nameOf, track, on } from '../core/state.js';
import { api, hasServer } from '../media/drive.js';
import { showLocalNotification } from '../notifications/notifications.js';
import { allMedia } from '../gallery/gallery.js';
import { listMessages } from '../chat/chat.js';
import { openViewer } from '../media/viewer.js';

const data = { notes: [], events: [], music: [], memories: [] };
const views = {};

const watch = (name, field, dir = 'desc') => track(onSnapshot(query(col(name), orderBy(field, dir)), (s) => {
  data[name] = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  views[name]?.();
  if (name === 'events') scheduleLocal();
}));

const create = (name, v) => addDoc(col(name), { ...v, from: S.user.uid, createdAt: serverTimestamp() });
const del = async (name, id) => { if (await confirmBox('Hapus item ini?', 'Hapus')) await deleteDoc(ref(name, id)); };

export function initShared() {
  watch('notes', 'createdAt');
  watch('events', 'date', 'asc');
  watch('music', 'createdAt');
  watch('memories', 'date');
  on('room', () => views.events?.());
}

function panel(title, name, addLabel, onAdd, renderItems) {
  const list = h('div.list-body');
  const draw = () => list.replaceChildren(...renderItems(data[name]));
  views[name] = draw;
  draw();
  return h('div', {}, h('div.row.between', {}, h('h2', {}, title), h('button.primary', { onclick: () => run(onAdd) }, addLabel)), list);
}
const empty = (text) => [h('div.empty', {}, text)];

// ---------- Catatan ----------
async function editNote(n) {
  const v = await form(n ? 'Edit catatan' : 'Catatan baru', [
    { name: 'title', label: 'Judul', value: n?.title, required: true },
    { name: 'body', label: 'Isi', type: 'textarea', value: n?.body },
  ]);
  if (!v) return;
  if (n) await updateDoc(ref('notes', n.id), v); else await create('notes', v);
}
export const notesView = () => panel('Catatan bersama', 'notes', '＋ Catatan', () => editNote(), (items) =>
  (items.length ? items.map((n) => h('div.card', {},
    h('h4', {}, n.title), h('p.pre', {}, n.body),
    h('div.row.end', {}, h('button.ghost', { onclick: () => run(() => editNote(n)) }, 'Edit'),
      h('button.ghost', { onclick: () => run(() => del('notes', n.id)) }, 'Hapus')))) : empty('Belum ada catatan.')));

// ---------- Kalender & anniversary ----------
export function countdown(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), m - 1, d);
  if (next < today) next = new Date(today.getFullYear() + 1, m - 1, d);
  return {
    together: Math.floor((today - new Date(y, m - 1, d)) / 864e5),
    left: Math.round((next - today) / 864e5),
    years: next.getFullYear() - y,
  };
}

async function setAnniversary() {
  const v = await form('Tanggal jadian', [{ name: 'anniversary', label: 'Tanggal', type: 'date', value: S.room.anniversary, required: true }]);
  if (v) await updateDoc(roomRef(), v);
}

export function anniversaryCard() {
  const c = countdown(S.room?.anniversary);
  return h('button.card.anniv', { onclick: () => run(setAnniversary) }, c
    ? [h('small', {}, 'Bersama selama'), h('strong', {}, `${c.together} hari`),
      h('span', {}, c.left === 0 ? `🎉 Selamat anniversary ke-${c.years}!` : `${c.left} hari lagi menuju anniversary ke-${c.years}`)]
    : h('span', {}, '💞 Atur tanggal jadian'));
}

async function addEvent(date) {
  const v = await form('Acara baru', [
    { name: 'title', label: 'Judul', required: true },
    { name: 'date', label: 'Tanggal', type: 'date', value: date || dayKey(new Date()), required: true },
    { name: 'time', label: 'Jam', type: 'time', value: '09:00', required: true },
    { name: 'remind', label: 'Pengingat', options: [['0', 'Tepat waktu'], ['15', '15 menit sebelumnya'], ['60', '1 jam sebelumnya'], ['1440', '1 hari sebelumnya'], ['-1', 'Tanpa pengingat']] },
  ]);
  if (!v) return;
  const at = new Date(`${v.date}T${v.time}`).getTime();
  const remindAt = v.remind === '-1' ? null : at - Number(v.remind) * 60000;
  const doc = await create('events', { title: v.title, date: v.date, time: v.time, remindAt });
  if (remindAt > Date.now() && hasServer()) {
    api('setReminder', { id: doc.id, at: remindAt, title: v.title }).catch((e) => toast(`Pengingat push gagal dijadwalkan: ${e.message}`, 'error'));
  }
}

const timers = new Map();
function scheduleLocal() {
  timers.forEach(clearTimeout);
  timers.clear();
  data.events.forEach((e) => {
    const wait = e.remindAt - Date.now();
    if (e.remindAt && wait > 0 && wait < 864e5) {
      timers.set(e.id, setTimeout(() => {
        toast(`⏰ ${e.title}`);
        showLocalNotification('⏰ Pengingat', e.title, `rem-${e.id}`);
      }, wait));
    }
  });
}

export function calendarView() {
  let cursor = new Date();
  cursor.setDate(1);
  const root = h('div');
  const draw = () => {
    const y = cursor.getFullYear(), m = cursor.getMonth();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const cells = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'].map((d) => h('b', {}, d));
    for (let i = 0; i < offset; i++) cells.push(h('span'));
    for (let d = 1; d <= days; d++) {
      const key = dayKey(new Date(y, m, d));
      const has = data.events.some((e) => e.date === key) || S.room.anniversary?.slice(5) === key.slice(5);
      cells.push(h('button', { class: `${has ? 'has' : ''} ${key === dayKey(new Date()) ? 'today' : ''}`, onclick: () => run(() => addEvent(key)) }, String(d)));
    }
    const move = (n) => { cursor = new Date(y, m + n, 1); draw(); };
    const upcoming = data.events.filter((e) => e.date >= dayKey(new Date()));
    root.replaceChildren(
      h('div.row.between', {}, h('h2', {}, 'Kalender bersama'), h('button.primary', { onclick: () => run(() => addEvent()) }, '＋ Acara')),
      anniversaryCard(),
      h('div.row.between', {}, h('button.ghost', { onclick: () => move(-1) }, '‹'),
        h('b', {}, fmtDate(cursor, { month: 'long', year: 'numeric' })), h('button.ghost', { onclick: () => move(1) }, '›')),
      h('div.calendar', {}, cells),
      ...(upcoming.length ? upcoming.map((e) => h('div.card.line', {}, h('span', {}, '📅'),
        h('div', {}, h('b', {}, e.title), h('small', {}, `${fmtDate(e.date + 'T00:00')} · ${e.time}`)),
        h('button.icon', {
          onclick: () => run(async () => {
            await del('events', e.id);
            await api('deleteReminder', { id: e.id }).catch(() => {});
          }),
        }, '🗑️'))) : empty('Belum ada acara mendatang.')));
  };
  views.events = draw;
  draw();
  return root;
}

// ---------- Musik ----------
function embed(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '');
  let src = null;
  const yt = host === 'youtu.be' ? u.pathname.slice(1) : ['youtube.com', 'music.youtube.com'].includes(host) ? u.searchParams.get('v') : null;
  if (yt && /^[\w-]{11}$/.test(yt)) src = `https://www.youtube-nocookie.com/embed/${yt}`;
  if (host === 'open.spotify.com') {
    const match = u.pathname.match(/\/(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
    if (match) src = `https://open.spotify.com/embed/${match[1]}/${match[2]}`;
  }
  return src && h('iframe', { src, loading: 'lazy', allow: 'encrypted-media', height: src.includes('spotify') ? 152 : 200, title: 'Pemutar musik' });
}
export const musicView = () => panel('Lagu kita', 'music', '＋ Lagu', async () => {
  const v = await form('Bagikan lagu', [{ name: 'title', label: 'Judul', required: true }, { name: 'url', label: 'Tautan Spotify / YouTube', type: 'url', required: true }]);
  if (!v) return;
  if (!safeUrl(v.url)) return toast('Tautan tidak valid.', 'error');
  await create('music', v);
}, (items) => (items.length ? items.map((s) => {
  const url = safeUrl(s.url);
  return h('div.card', {}, h('h4', {}, s.title), h('small.muted', {}, `dari ${nameOf(s.from)}`), url && embed(url),
    h('div.row.end', {}, url && h('a.ghost', { href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Buka'),
      h('button.ghost', { onclick: () => run(() => del('music', s.id)) }, 'Hapus')));
}) : empty('Belum ada lagu.')));

// ---------- Memories ----------
function pickPhoto() {
  return new Promise((resolve) => {
    let chosen = null;
    const photos = allMedia().filter((x) => x.kind === 'image').slice(0, 90);
    const m = modal('Pilih foto dari Galeri (opsional)', h('div', {},
      h('div.gallery-grid', {}, photos.map((p) => h('button.thumb', { onclick: () => { chosen = p.id; m.close(); } }, h('img', { src: safeImg(p.thumb), alt: p.name })))),
      h('button.ghost', { onclick: () => m.close() }, 'Tanpa foto')), { wide: true, onClose: () => resolve(chosen) });
  });
}
export const memoriesView = () => panel('Shared memories', 'memories', '＋ Kenangan', async () => {
  const v = await form('Kenangan baru', [
    { name: 'title', label: 'Judul', required: true },
    { name: 'date', label: 'Tanggal', type: 'date', value: dayKey(new Date()), required: true },
    { name: 'story', label: 'Ceritanya', type: 'textarea' },
  ], 'Lanjut');
  if (v) await create('memories', { ...v, mediaId: await pickPhoto() });
}, (items) => (items.length ? items.map((mem) => {
  const photo = allMedia().find((x) => x.id === mem.mediaId);
  return h('div.card.memory', {},
    photo && h('button.thumb.cover', { onclick: () => openViewer([photo]) }, h('img', { src: safeImg(photo.thumb), alt: mem.title })),
    h('small.muted', {}, fmtDate(mem.date + 'T00:00')), h('h4', {}, mem.title), h('p.pre', {}, mem.story),
    h('div.row.end', {}, h('button.ghost', { onclick: () => run(() => del('memories', mem.id)) }, 'Hapus')));
}) : empty('Simpan momen berharga kalian di sini.')));

// ---------- Favorit ----------
export async function showFavorites() {
  const s = await getDocs(query(col('messages'), where('favBy', 'array-contains', S.user.uid)));
  const items = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => !m.deleted)
    .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
  listMessages('⭐ Pesan favorit', items);
}
