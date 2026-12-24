// Shared Gallery: membaca SELURUH koleksi media (tidak dibatasi pesan terbaru).
import { col, query, orderBy, onSnapshot } from '../core/firebase.js';
import { h, fmtDate, fmtTime, dayKey, safeImg, run, saveBlob } from '../core/utils.js';
import { nameOf, track, emit } from '../core/state.js';
import { openViewer } from '../media/viewer.js';
import { download } from '../media/drive.js';

let all = [], filter = 'all', term = '', shown = 120, body;

export function initGallery(root) {
  body = h('div.scroll');
  const tabs = h('div.chips', {}, [['all', 'Semua'], ['image', 'Foto'], ['video', 'Video']].map(([k, l]) =>
    h('button', {
      class: k === filter ? 'on' : '',
      onclick: (e) => {
        filter = k; shown = 120;
        [...tabs.children].forEach((c) => c.classList.toggle('on', c === e.target));
        render();
      },
    }, l)));
  root.replaceChildren(
    h('header.page-head', {}, h('h2', {}, 'Shared Gallery'),
      h('input', { type: 'search', placeholder: 'Cari nama, pengirim, tanggal…', oninput: (e) => { term = e.target.value.toLowerCase(); render(); } }),
      tabs),
    body);
  track(onSnapshot(query(col('media'), orderBy('createdAt', 'desc')), (s) => {
    all = s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    render();
    emit('media', all);
  }, (e) => { body.replaceChildren(h('p.empty', {}, `Gagal memuat galeri: ${e.message}`)); }));
}

function render() {
  const items = all.filter((m) => (filter === 'all' || m.kind === filter)
    && (!term || `${m.name} ${m.caption || ''} ${nameOf(m.from)} ${fmtDate(m.createdAt)}`.toLowerCase().includes(term)));
  if (!items.length) return body.replaceChildren(h('div.empty', {}, h('div.logo', {}, '🖼️'), 'Belum ada media.'));
  const out = [h('p.muted', {}, `${items.length} media`)];
  let month = '', day = '', grid;
  for (const [i, m] of items.slice(0, shown).entries()) {
    const mk = fmtDate(m.createdAt, { month: 'long', year: 'numeric' });
    if (mk !== month) { month = mk; out.push(h('h3.month', {}, mk)); }
    if (dayKey(m.createdAt) !== day) {
      day = dayKey(m.createdAt);
      grid = h('div.gallery-grid');
      out.push(h('h4', {}, fmtDate(m.createdAt, { weekday: 'long', day: 'numeric', month: 'long' })), grid);
    }
    grid.append(h('figure', {},
      h('button.thumb', { onclick: () => openViewer(items, i) },
        safeImg(m.thumb) ? h('img', { src: m.thumb, alt: m.name, loading: 'lazy' }) : h('span.noimg', {}, m.name),
        m.kind === 'video' && h('i.play', {}, '▶')),
      h('figcaption', {}, h('span', {}, `${nameOf(m.from)} · ${fmtTime(m.createdAt)}`),
        h('button', { 'aria-label': 'Unduh', onclick: () => run(async () => saveBlob(await download(m.driveId, m.mime), m.name)) }, '⬇'))));
  }
  if (items.length > shown) out.push(h('button.load-more', { onclick: () => { shown += 120; render(); } }, 'Tampilkan lebih banyak'));
  body.replaceChildren(...out);
}

export const allMedia = () => all;
