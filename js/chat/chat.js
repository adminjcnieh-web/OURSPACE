// Percakapan real-time: status kirim/terbaca, reaksi, pin, favorit, forward, pencarian, unread.
import {
  col, ref, query, orderBy, limit, where, onSnapshot, getDocs, updateDoc, addDoc, arrayUnion, arrayRemove,
  serverTimestamp, deleteField, writeBatch, db, deleteDoc,
} from '../core/firebase.js';
import { h, $, run, actions, modal, confirmBox, toast, fmtTime, fmtDate, dayKey, dayLabel, avatar, safeImg, toDate } from '../core/utils.js';
import { S, on, emit, nameOf, isOnline, track } from '../core/state.js';
import { createComposer, preview, baseMessage } from './composer.js';
import { voicePlayer } from './voice.js';
import { openViewer } from '../media/viewer.js';
import { removeFile } from '../media/drive.js';
import { showLocalNotification, sendPush } from '../notifications/notifications.js';

const REACTIONS = ['❤️', '😂', '😮', '😢', '🙏', '👍'];
let messages = [], pinned = [], pageSize = 80, unsubMessages = null, composer, list, header, pinBar, firstLoad = true;
const nodes = new Map(); // id → {sig, el}

const visible = () => document.visibilityState === 'visible' && S.view === 'chat'
  && (innerWidth > 800 || document.body.classList.contains('chat-open'));

export function initChat(root) {
  composer = createComposer();
  list = h('div.messages');
  header = h('header.chat-head');
  pinBar = h('div.pin-bar');
  root.replaceChildren(header, pinBar, list, composer.el);
  root.addEventListener('dragover', (e) => e.preventDefault());
  root.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) composer.drop([...e.dataTransfer.files]); });

  subscribe();
  track(onSnapshot(query(col('messages'), where('pinned', '==', true)), (s) => {
    pinned = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    drawPins();
  }));
  on('presence', drawHeader);
  on('view', markRead);
  document.addEventListener('visibilitychange', markRead);
  setInterval(drawHeader, 2000);
  drawHeader();
}

function subscribe() {
  unsubMessages?.();
  const q = query(col('messages'), orderBy('createdAt', 'desc'), limit(pageSize));
  unsubMessages = onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
    const count = messages.length; const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
    const prevHeight = list.scrollHeight;
    messages = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }), pending: d.metadata.hasPendingWrites })).reverse();
    if (!firstLoad) {
      snap.docChanges().forEach((c) => {
        const m = c.doc.data({ serverTimestamps: 'estimate' });
        if (c.type === 'added' && m.from !== S.user.uid && Date.now() - toDate(m.createdAt) < 60000 && !visible()) {
          showLocalNotification(nameOf(m.from), m.type === 'text' ? 'Pesan baru 💌' : preview(m), 'chat');
        }
      });
    }
    render();
    if (atBottom || firstLoad) list.scrollTop = list.scrollHeight;
    else if (messages.length > count + 5) list.scrollTop += list.scrollHeight - prevHeight;
    firstLoad = false;
    markDelivered();
    markRead();
    emit('messages', messages);
  }, (e) => toast(`Gagal memuat chat: ${e.message}`, 'error'));
}

function markIncoming(field, items) {
  if (!items.length) return;
  const batch = writeBatch(db);
  items.slice(-400).forEach((m) => batch.update(ref('messages', m.id), { [field]: serverTimestamp() }));
  batch.commit().catch(console.error);
}
const incoming = () => messages.filter((m) => m.from !== S.user.uid && !m.pending);
const markDelivered = () => markIncoming('deliveredAt', incoming().filter((m) => !m.deliveredAt));
function markRead() { if (visible()) markIncoming('readAt', incoming().filter((m) => !m.readAt)); }

const statusIcon = (m) => (m.pending ? ['🕓', 'Mengirim'] : m.readAt ? ['✓✓', 'Dibaca'] : m.deliveredAt ? ['✓✓', 'Terkirim ke perangkat'] : ['✓', 'Terkirim']);

function drawHeader() {
  if (!header) return;
  const p = S.partner;
  const typing = p?.typingAt?.toMillis && Date.now() - p.typingAt.toMillis() < 5000;
  const sub = typing ? 'sedang mengetik…' : isOnline(p) ? ['online', p.status && (p.mood || '') + ' ' + p.status].filter(Boolean).join(' · ')
    : p?.lastSeen ? `terakhir dilihat ${fmtDate(p.lastSeen, { day: 'numeric', month: 'short' })} ${fmtTime(p.lastSeen)}` : '';
  const key = `${p?.name}|${p?.photo?.length}|${sub}`;
  if (header.dataset.key === key) return;
  header.dataset.key = key;
  header.replaceChildren(
    h('button.icon.back', { onclick: () => { document.body.classList.remove('chat-open'); } }, '‹'),
    avatar(p),
    h('div.who', {}, h('b', {}, p?.name || '…'), h('small', { class: typing ? 'typing' : '' }, sub)),
    h('button.icon', { 'aria-label': 'Panggilan suara', onclick: () => emit('call', 'voice') }, '📞'),
    h('button.icon', { 'aria-label': 'Panggilan video', onclick: () => emit('call', 'video') }, '📹'),
    h('button.icon', { 'aria-label': 'Cari pesan', onclick: () => run(searchMessages) }, '🔍'));
}

function drawPins() {
  const sorted = [...pinned].sort((a, b) => toDate(b.createdAt) - toDate(a.createdAt));
  if (!sorted.length) return pinBar.replaceChildren();
  pinBar.replaceChildren(h('button', {
    onclick: () => listMessages('Pesan disematkan', sorted),
  }, `📌 ${preview(sorted[0]).slice(0, 70)}${sorted.length > 1 ? `  (+${sorted.length - 1})` : ''}`));
}

export function listMessages(title, items) {
  const m = modal(title, h('div.result-list', {}, items.length ? items.map((x) =>
    h('button', { onclick: () => { m.close(); jump(x.id); if (!messages.some((y) => y.id === x.id)) toast(preview(x)); } },
      h('small', {}, `${nameOf(x.from)} · ${fmtDate(x.createdAt)} ${fmtTime(x.createdAt)}`), h('span', {}, preview(x))))
    : h('p.muted', {}, 'Belum ada.')), { wide: true });
}

function jump(id) {
  const n = nodes.get(id)?.el;
  if (!n?.isConnected) return;
  n.scrollIntoView({ behavior: 'smooth', block: 'center' });
  n.classList.add('flash');
  setTimeout(() => n.classList.remove('flash'), 1600);
}

async function searchMessages() {
  const input = h('input', { placeholder: 'Cari di seluruh percakapan…', type: 'search' });
  const out = h('div.result-list', {}, h('p.muted', {}, 'Memuat…'));
  const m = modal('Cari pesan', h('div', {}, input, out), { wide: true });
  const all = (await getDocs(query(col('messages'), orderBy('createdAt', 'desc')))).docs
    .map((d) => ({ id: d.id, ...d.data() })).filter((x) => !x.deleted && x.text);
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const found = q ? all.filter((x) => x.text.toLowerCase().includes(q)).slice(0, 100) : [];
    out.replaceChildren(...(found.length ? found.map((x) => h('button', {
      onclick: () => {
        m.close();
        const index = all.findIndex((y) => y.id === x.id);
        if (index >= pageSize) { pageSize = index + 20; subscribe(); setTimeout(() => jump(x.id), 900); }
        else jump(x.id);
      },
    }, h('small', {}, `${nameOf(x.from)} · ${fmtDate(x.createdAt)}`), h('span', {}, x.text)))
      : [h('p.muted', {}, q ? 'Tidak ditemukan.' : 'Ketik kata kunci.')]));
  };
  input.addEventListener('input', draw);
  draw();
  input.focus();
}

function render() {
  const frag = [];
  if (messages.length >= pageSize) frag.push(h('button.load-more', { onclick: () => { pageSize += 100; subscribe(); } }, 'Muat pesan lebih lama'));
  if (!messages.length) frag.push(h('div.empty', {}, h('div.logo', {}, '💜'), 'Kirim pesan pertama untuk memulai cerita kalian.'));
  const firstUnread = messages.find((m) => m.from !== S.user.uid && !m.readAt)?.id;
  let day = null;
  for (const m of messages) {
    if (dayKey(m.createdAt) !== day) { day = dayKey(m.createdAt); frag.push(h('div.date-sep', {}, dayLabel(m.createdAt))); }
    if (m.id === firstUnread) frag.push(h('div.unread-sep', {}, 'Belum dibaca'));
    const sig = JSON.stringify([m.text, m.deleted, m.editedAt, m.pinned, m.reactions, m.favBy, statusIcon(m), m.media?.length]);
    let n = nodes.get(m.id);
    if (!n || n.sig !== sig) { n = { sig, el: bubble(m) }; nodes.set(m.id, n); }
    frag.push(n.el);
  }
  patch(frag);
}

function bubble(m) {
  const mine = m.from === S.user.uid;
  const body = [];
  if (m.deleted) body.push(h('em.muted', {}, '🚫 Pesan dihapus'));
  else {
    if (m.forwarded) body.push(h('small.fwd', {}, '↪ Diteruskan'));
    if (m.replyTo) body.push(h('button.reply-ref', { onclick: () => jump(m.replyTo.id) },
      h('b', {}, nameOf(m.replyTo.from)), h('span', {}, m.replyTo.preview)));
    if (m.type === 'media') body.push(h('div.media-grid', { class: m.media.length > 1 ? 'multi' : '' }, m.media.map((md, i) =>
      h('button.thumb', {
        onclick: () => openViewer(m.media.map((x) => ({ ...x, from: m.from, createdAt: m.createdAt })), i),
      }, safeImg(md.thumb) ? h('img', { src: md.thumb, alt: md.name, loading: 'lazy' }) : h('span.noimg', {}, md.name),
      md.kind === 'video' && h('i.play', {}, '▶')))));
    if (m.type === 'voice') body.push(voicePlayer(m.voice));
    if (m.text) body.push(h('p', {}, linkify(m.text)));
  }
  const [icon, label] = statusIcon(m);
  const counts = Object.values(m.reactions || {});
  const el = h('article.msg', { class: mine ? 'mine' : 'theirs', tabIndex: 0 },
    h('div.bubble', {}, body,
      h('div.meta', {},
        m.pinned && '📌 ', m.favBy?.includes(S.user.uid) && '⭐ ', m.editedAt && !m.deleted && 'diedit · ',
        fmtTime(m.createdAt), mine && h('span.tick', { class: m.readAt ? 'read' : '', title: label }, ` ${icon}`))),
    !m.deleted && h('button.more', { 'aria-label': 'Menu pesan', onclick: () => menu(m) }, '⋯'),
    counts.length > 0 && h('button.reactions', { onclick: () => menu(m) }, counts.join('')));
  el.addEventListener('contextmenu', (e) => { if (!m.deleted) { e.preventDefault(); menu(m); } });
  return el;
}

function linkify(text) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    (i % 2 ? h('a', { href: part, target: '_blank', rel: 'noopener noreferrer' }, part) : part));
}

function menu(m) {
  const me = S.user.uid, mine = m.from === me, mref = ref('messages', m.id);
  const react = (e) => updateDoc(mref, { [`reactions.${me}`]: m.reactions?.[me] === e ? deleteField() : e });
  const dlg = actions('Pesan', [
    ['↩️ Balas', () => composer.reply(m)],
    m.text && ['📋 Salin', async () => { await navigator.clipboard.writeText(m.text); toast('Disalin.'); }],
    ['↪️ Teruskan', () => forward(m)],
    [m.pinned ? '📌 Lepas sematan' : '📌 Sematkan', () => updateDoc(mref, { pinned: !m.pinned })],
    [m.favBy?.includes(me) ? '☆ Hapus favorit' : '⭐ Favoritkan',
      () => updateDoc(mref, { favBy: m.favBy?.includes(me) ? arrayRemove(me) : arrayUnion(me) })],
    mine && m.type !== 'voice' && ['✏️ Edit', () => composer.edit(m)],
    mine && ['🗑️ Hapus', () => remove(m), 'danger'],
  ]);
  dlg.el.querySelector('.modal-body').prepend(h('div.react-row', {},
    REACTIONS.map((e) => h('button', { class: m.reactions?.[me] === e ? 'on' : '', onclick: () => { dlg.close(); run(() => react(e)); } }, e))));
}

function forward(m) {
  const copy = { type: m.type, text: m.text, forwarded: true, ...(m.media && { media: m.media }), ...(m.voice && { voice: m.voice }) };
  actions('Teruskan ke…', [
    ['💬 Kirim lagi di chat', async () => { await addDoc(col('messages'), baseMessage(copy)); sendPush(copy.type === 'voice' ? 'voice' : copy.type === 'media' ? 'photo' : 'message', copy.text); }],
    m.text && ['📝 Simpan ke Catatan bersama', async () => {
      await addDoc(col('notes'), { title: `Dari ${nameOf(m.from)}`, body: m.text, from: S.user.uid, createdAt: serverTimestamp() });
      toast('Disimpan ke Catatan.');
    }],
    m.text && navigator.share && ['📤 Bagikan ke aplikasi lain', () => navigator.share({ text: m.text }).catch(() => {})],
  ]);
}

async function remove(m) {
  const extra = m.type === 'media' && !m.forwarded ? ' Foto/video terkait juga akan dihapus dari Galeri dan Drive.' : '';
  if (!(await confirmBox(`Hapus pesan ini untuk kalian berdua?${extra}`, 'Hapus'))) return;
  if (!m.forwarded) {
    for (const md of m.media || []) {
      await removeFile(md.driveId);
      await deleteDoc(ref('media', md.id)).catch(() => {}); // mungkin sudah dihapus dari galeri
    }
    if (m.voice) await removeFile(m.voice.driveId);
  }
  await updateDoc(ref('messages', m.id), {
    deleted: true, text: '', pinned: false, replyTo: null,
    ...(m.media && { media: [] }), ...(m.voice && { voice: null }),
  });
}

// Hanya ubah gelembung yang berubah, supaya layar tidak berkedip.
function patch(next) {
  const keep = new Set(next);
  [...list.children].forEach((el) => { if (!keep.has(el)) el.remove(); });
  next.forEach((el, i) => { if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null); });
}
