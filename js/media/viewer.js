// Penampil layar penuh: zoom (scroll, cubit, ketuk ganda), geser antar media, video, unduh, hapus.
import { deleteDoc } from '../core/firebase.js';
import { ref } from '../core/firebase.js';
import { h, run, saveBlob, fmtDate, fmtTime, confirmBox, toast, safeImg } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { download, removeFile } from './drive.js';

export function openViewer(items, index = 0) {
  let i = index, scale = 1, x = 0, y = 0, objectUrl = null;
  const stage = h('div.stage');
  const caption = h('div.caption');
  const delBtn = h('button.icon', { 'aria-label': 'Hapus media', onclick: () => run(remove) }, '🗑️');
  const root = h('div.viewer', { tabIndex: 0 },
    h('header', {}, caption,
      h('button.icon', { 'aria-label': 'Unduh', onclick: () => run(save) }, '⬇️'), delBtn,
      h('button.icon', { 'aria-label': 'Tutup', onclick: close }, '✕')),
    stage,
    items.length > 1 && h('button.nav.prev', { onclick: () => go(-1) }, '‹'),
    items.length > 1 && h('button.nav.next', { onclick: () => go(1) }, '›'));

  function close() { if (objectUrl) URL.revokeObjectURL(objectUrl); root.remove(); }
  function go(d) { i = (i + d + items.length) % items.length; show(); }
  const apply = () => {
    const img = stage.querySelector('img');
    if (img) img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  const zoom = (s) => { scale = Math.min(6, Math.max(1, s)); if (scale === 1) x = y = 0; apply(); };

  async function show() {
    const m = items[i];
    scale = 1; x = y = 0;
    caption.textContent = `${nameOf(m.from)} · ${fmtDate(m.createdAt)} ${fmtTime(m.createdAt)}`;
    delBtn.hidden = m.from !== S.user.uid;
    const progress = h('div.loading', {}, 'Memuat…');
    stage.replaceChildren(safeImg(m.thumb) ? h('img.blur', { src: m.thumb, alt: '' }) : '', progress);
    try {
      const blob = await download(m.driveId, m.mime, (p) => { progress.textContent = `Memuat ${Math.round(p * 100)}%`; });
      if (items[i] !== m || !root.isConnected) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      stage.replaceChildren(m.kind === 'video'
        ? h('video', { src: objectUrl, controls: true, autoplay: true, playsInline: true })
        : h('img', { src: objectUrl, alt: m.name, draggable: false }));
    } catch (e) {
      if (items[i] === m) progress.textContent = `Gagal memuat: ${e.message}`;
    }
  }

  async function save() {
    const m = items[i];
    saveBlob(await download(m.driveId, m.mime), m.name);
  }

  async function remove() {
    const m = items[i];
    if (!(await confirmBox('Hapus media ini dari Drive dan Galeri untuk kalian berdua?', 'Hapus'))) return;
    await removeFile(m.driveId);
    await deleteDoc(ref('media', m.id));
    toast('Media dihapus.');
    close();
  }

  // gesture
  const points = new Map();
  let last = 0, startX = 0, pinch = 0;
  const dist = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom(scale - e.deltaY * 0.003); }, { passive: false });
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.tagName === 'VIDEO') return;
    stage.setPointerCapture(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startX = e.clientX;
    if (points.size === 2) pinch = dist();
  });
  stage.addEventListener('pointermove', (e) => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 2) { const d = dist(); if (pinch) zoom(scale * d / pinch); pinch = d; }
    else if (scale > 1) { x += dx; y += dy; apply(); }
  });
  const up = (e) => {
    if (!points.delete(e.pointerId) || points.size) return;
    const moved = e.clientX - startX;
    if (scale === 1 && Math.abs(moved) > 70 && items.length > 1) return go(moved < 0 ? 1 : -1);
    const now = Date.now();
    if (Math.abs(moved) < 8 && now - last < 300) zoom(scale > 1 ? 1 : 2.5);
    last = now;
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', (e) => points.delete(e.pointerId));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });

  document.body.append(root);
  root.focus();
  show();
}
