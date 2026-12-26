// Kotak ketik: teks, emoji, lampiran (preview + unggah), voice note, reply, edit, typing.
import { col, ref, userRef, doc, db, writeBatch, addDoc, updateDoc, serverTimestamp } from '../core/firebase.js';
import { h, run, modal, toast, errorText } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { validate, upload, removeFile } from '../media/drive.js';
import { imageData, videoData } from '../media/processing.js';
import { emojiPicker } from './emoji.js';
import { recordVoice } from './voice.js';
import { sendPush } from '../notifications/notifications.js';

export const baseMessage = (extra) => ({
  from: S.user.uid, type: 'text', text: '', createdAt: serverTimestamp(), editedAt: null, deleted: false,
  pinned: false, reactions: {}, favBy: [], deliveredAt: null, readAt: null, replyTo: null, forwarded: false, ...extra,
});

export const preview = (m) => (m.deleted ? 'Pesan dihapus'
  : m.type === 'voice' ? '🎤 Voice note'
  : m.type === 'media' ? `${m.media[0]?.kind === 'video' ? '🎬 Video' : '📷 Foto'}${m.text ? ' · ' + m.text : ''}`
  : m.text);

export function createComposer() {
  let replying = null, editing = null, lastTyping = 0;
  const context = h('div.context');
  const extra = h('div.extra');
  const uploads = h('div.uploads');
  const input = h('textarea', { rows: 1, placeholder: 'Tulis pesan…', maxLength: 4000 });
  const sendBtn = h('button.send', { type: 'submit', 'aria-label': 'Kirim' }, '➤');
  const micBtn = h('button.send.mic', { type: 'button', 'aria-label': 'Rekam voice note', onclick: () => run(() => recordVoice(extra, sendVoice)) }, '🎤');

  const picker = (accept, capture) => {
    const el = h('input', {
      type: 'file', accept, multiple: !capture, hidden: true,
      onchange: () => { const files = [...el.files]; el.value = ''; if (files.length) previewFiles(files); },
    });
    if (capture) el.setAttribute('capture', 'environment');
    return el;
  };
  const gallery = picker('image/*,video/mp4,video/webm,video/quicktime');
  const camera = picker('image/*', true);

  const toggleExtra = (key, node) => {
    if (extra.dataset.key === key && extra.firstChild) { extra.replaceChildren(); return; }
    extra.dataset.key = key;
    extra.replaceChildren(node);
  };
  const attach = () => toggleExtra('attach', h('div.attach-menu', {},
    h('button', { type: 'button', onclick: () => { extra.replaceChildren(); gallery.click(); } }, h('b', {}, '🖼️'), 'Foto & video'),
    h('button', { type: 'button', onclick: () => { extra.replaceChildren(); camera.click(); } }, h('b', {}, '📷'), 'Kamera')));
  const insert = (e) => { input.setRangeText(e, input.selectionStart, input.selectionEnd, 'end'); sync(); };

  const el = h('form.composer', {
    onsubmit: (e) => { e.preventDefault(); run(submit); },
  }, uploads, context, extra,
  h('div.bar', {},
    h('button.icon', { type: 'button', 'aria-label': 'Lampiran', onclick: attach }, '＋'),
    h('button.icon', { type: 'button', 'aria-label': 'Emoji', onclick: () => toggleExtra('emoji', emojiPicker(insert)) }, '🙂'),
    input, micBtn, sendBtn), gallery, camera);

  function sync() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 130) + 'px';
    const has = !!input.value.trim();
    sendBtn.hidden = !has;
    micBtn.hidden = has || !!editing;
  }
  const typing = (value) => updateDoc(userRef(S.user.uid), { typingAt: value }).catch(() => {});
  input.addEventListener('input', () => {
    sync();
    if (input.value && Date.now() - lastTyping > 3000) { lastTyping = Date.now(); typing(serverTimestamp()); }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) {
      e.preventDefault(); el.requestSubmit();
    }
  });
  input.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); previewFiles(files); }
  });

  function setContext(title, text) {
    context.replaceChildren(h('div.quote', {}, h('div', {}, h('b', {}, title), h('span', {}, text)),
      h('button.icon', { type: 'button', onclick: clear }, '✕')));
  }
  function clear() {
    if (editing) input.value = '';
    replying = editing = null;
    context.replaceChildren();
    sync();
  }
  const takeReply = () => {
    const r = replying ? { id: replying.id, from: replying.from, preview: preview(replying).slice(0, 120) } : null;
    replying = null; context.replaceChildren();
    return r;
  };

  async function submit() {
    const text = input.value.trim();
    if (!text) return;
    if (editing) {
      const id = editing.id;
      clear();
      await updateDoc(ref('messages', id), { text, editedAt: serverTimestamp() });
      return;
    }
    const msg = baseMessage({ text, replyTo: takeReply() });
    input.value = ''; sync(); typing(null); lastTyping = 0;
    // tidak di-await agar tetap responsif saat offline; status "🕓" tampil di bubble
    addDoc(col('messages'), msg).then(() => sendPush('message', text)).catch((e) => toast(errorText(e), 'error'));
  }

  // ---------- media ----------
  function previewFiles(files) {
    const valid = [];
    for (const f of files.slice(0, 20)) {
      try { const kind = validate(f); if (kind === 'audio') continue; valid.push({ file: f, kind, url: URL.createObjectURL(f) }); }
      catch (e) { toast(`${f.name}: ${e.message}`, 'error'); }
    }
    if (!valid.length) return;
    const caption = h('input', { placeholder: 'Tambahkan keterangan…', maxLength: 1000 });
    const grid = h('div.preview-grid');
    const draw = () => grid.replaceChildren(...valid.map((v, i) => h('figure', {},
      v.kind === 'video' ? h('video', { src: v.url, controls: true, playsInline: true }) : h('img', { src: v.url, alt: v.file.name }),
      h('button.icon', { type: 'button', onclick: () => { URL.revokeObjectURL(v.url); valid.splice(i, 1); valid.length ? draw() : m.close(); } }, '✕'))));
    const m = modal('Kirim media', h('div', {}, grid, caption,
      h('button.primary', {
        type: 'button',
        onclick: () => {
          const items = valid.splice(0);
          const text = caption.value.trim();
          m.close();
          sendMedia(items, text);
        },
      }, 'Kirim')), { wide: true, onClose: () => valid.forEach((v) => URL.revokeObjectURL(v.url)) });
    draw();
  }

  function uploadRow(label) {
    const bar = h('progress', { max: 1, value: 0 });
    const status = h('span', {}, label);
    const row = h('div.upload', {}, status, bar);
    uploads.append(row);
    return {
      row, bar, status,
      fail(e, retry) {
        row.classList.add('failed');
        status.textContent = `Gagal mengirim: ${errorText(e)}`;
        bar.remove();
        row.append(
          h('button.ghost', { type: 'button', onclick: () => { row.remove(); retry(); } }, 'Coba lagi'),
          h('button.icon', { type: 'button', onclick: () => row.remove() }, '✕'));
      },
    };
  }

  // Pesan hanya dibuat setelah SEMUA file benar-benar tersimpan di Drive.
  async function sendMedia(items, text) {
    const replyTo = takeReply();
    const ui = uploadRow(`Mengunggah ${items.length} media…`);
    const done = [];
    try {
      for (const [i, it] of items.entries()) {
        ui.status.textContent = `Mengunggah ${i + 1}/${items.length}: ${it.file.name}`;
        const driveId = await upload(it.file, it.file.name, (p) => { ui.bar.value = (i + p) / items.length; });
        const thumb = it.kind === 'video' ? await videoData(it.file) : await imageData(it.file);
        done.push({ id: doc(col('media')).id, driveId, kind: it.kind, thumb, name: it.file.name, mime: it.file.type });
      }
      const batch = writeBatch(db);
      const msgRef = doc(col('messages'));
      batch.set(msgRef, baseMessage({ type: 'media', text, media: done, replyTo }));
      done.forEach((m) => batch.set(ref('media', m.id), {
        driveId: m.driveId, kind: m.kind, thumb: m.thumb, name: m.name, mime: m.mime,
        from: S.user.uid, messageId: msgRef.id, caption: text, createdAt: serverTimestamp(),
      }));
      await batch.commit();
      ui.row.remove();
      sendPush(done[0].kind === 'video' ? 'video' : 'photo', text);
    } catch (e) {
      console.error(e);
      done.forEach((m) => removeFile(m.driveId).catch(() => {}));
      ui.fail(e, () => sendMedia(items, text));
    }
  }

  async function sendVoice({ blob, duration, peaks }) {
    const replyTo = takeReply();
    const ui = uploadRow('Mengirim voice note…');
    try {
      const driveId = await upload(blob, `voice-${Date.now()}.${blob.type.includes('mp4') ? 'm4a' : 'webm'}`, (p) => { ui.bar.value = p; });
      await addDoc(col('messages'), baseMessage({ type: 'voice', voice: { driveId, duration, peaks, mime: blob.type }, replyTo }));
      ui.row.remove();
      sendPush('voice');
    } catch (e) {
      console.error(e);
      ui.fail(e, () => sendVoice({ blob, duration, peaks }));
    }
  }

  sync();
  return {
    el,
    reply(m) { clear(); replying = m; setContext(`Membalas ${nameOf(m.from)}`, preview(m).slice(0, 120)); input.focus(); },
    edit(m) { clear(); editing = m; input.value = m.text; setContext('Edit pesan', m.text.slice(0, 120)); sync(); input.focus(); },
    drop: previewFiles,
  };
}
