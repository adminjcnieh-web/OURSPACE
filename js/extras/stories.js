// Stories 24 jam.
import { col, ref, query, where, onSnapshot, addDoc, deleteDoc, updateDoc, serverTimestamp, Timestamp } from '../core/firebase.js';
import { h, run, form, modal, toast, safeImg, fmtTime, confirmBox } from '../core/utils.js';
import { S, nameOf, track } from '../core/state.js';
import { validate, upload, download, removeFile } from '../media/drive.js';
import { imageData, videoData } from '../media/processing.js';

let stories = [], box;

export function initStories() {
  box = h('div.stories');
  track(onSnapshot(query(col('stories'), where('expiresAt', '>', Timestamp.now())), (s) => {
    stories = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    draw();
  }));
  cleanup();
  setInterval(draw, 60000);
  return box;
}

// Hapus story milik sendiri yang sudah lewat 24 jam (dokumen + file Drive).
function cleanup() {
  const unsub = onSnapshot(query(col('stories'), where('expiresAt', '<=', Timestamp.now())), (s) => {
    unsub();
    s.docs.filter((d) => d.data().from === S.user.uid).forEach(async (d) => {
      try { if (d.data().driveId) await removeFile(d.data().driveId); await deleteDoc(d.ref); } catch (e) { console.warn(e); }
    });
  });
}

function draw() {
  const live = stories.filter((s) => s.expiresAt.toMillis() > Date.now()).sort((a, b) => a.expiresAt.toMillis() - b.expiresAt.toMillis());
  box.replaceChildren(
    h('button.story.add', { onclick: () => run(add) }, h('span', {}, '＋'), h('small', {}, 'Story')),
    ...live.map((s) => h('button.story', { class: s.from !== S.user.uid && !s.seen ? 'new' : '', onclick: () => run(() => view(s)) },
      h('span', {}, safeImg(s.thumb) ? h('img', { src: s.thumb, alt: '' }) : '💬'),
      h('small', {}, nameOf(s.from)))));
}

const save = (data) => addDoc(col('stories'), {
  from: S.user.uid, createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 864e5), seen: false, ...data,
});

function add() {
  const file = h('input', {
    type: 'file', accept: 'image/*,video/mp4,video/webm,video/quicktime',
    onchange: () => run(async () => {
      const f = file.files[0];
      if (!f) return;
      const kind = validate(f);
      m.close();
      toast('Mengunggah story…');
      const driveId = await upload(f, f.name);
      await save({ kind, driveId, mime: f.type, thumb: kind === 'video' ? await videoData(f) : await imageData(f), text: '' });
      toast('Story dibagikan.');
    }),
  });
  const m = modal('Story baru', h('div.menu', {},
    h('label', {}, 'Foto atau video', file),
    h('button', {
      onclick: async () => {
        m.close();
        const v = await form('Story teks', [{ name: 'text', label: 'Teks', type: 'textarea', required: true }], 'Bagikan');
        if (v) run(() => save({ kind: 'text', text: v.text, thumb: '' }));
      },
    }, '✍️ Story teks')));
}

async function view(s) {
  const mine = s.from === S.user.uid;
  const stage = h('div.story-stage', {}, s.kind === 'text' ? h('p.story-text', {}, s.text) : 'Memuat…');
  let url;
  const m = modal(`${nameOf(s.from)} · ${fmtTime(s.createdAt)}`, h('div', {}, stage,
    mine && h('small.muted', {}, s.seen ? '👁 Sudah dilihat' : 'Belum dilihat'),
    mine && h('button.ghost', {
      onclick: () => run(async () => {
        if (!(await confirmBox('Hapus story ini?', 'Hapus'))) return;
        if (s.driveId) await removeFile(s.driveId);
        await deleteDoc(ref('stories', s.id));
        m.close();
      }),
    }, 'Hapus story')), { wide: true, onClose: () => url && URL.revokeObjectURL(url) });
  if (!mine && !s.seen) updateDoc(ref('stories', s.id), { seen: true }).catch(() => {});
  if (s.kind !== 'text') {
    url = URL.createObjectURL(await download(s.driveId, s.mime));
    stage.replaceChildren(s.kind === 'video' ? h('video', { src: url, controls: true, autoplay: true, playsInline: true }) : h('img', { src: url, alt: 'Story' }));
  }
}
