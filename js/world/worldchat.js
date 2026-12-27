// Chat dari dalam Pulau Cinta: pesannya sama dengan tab Chat.
import { col, ref, query, orderBy, limit, onSnapshot, addDoc, updateDoc, serverTimestamp } from '../core/firebase.js';
import { h, run } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { baseMessage, preview } from '../chat/composer.js';
import { sendPush } from '../notifications/notifications.js';
import { sfx } from './sound.js';

export function createWorldChat() {
  const me = S.user.uid, bubbles = {}, opened = Date.now();
  let messages = [], unread = 0, seenId = null;
  const badge = h('b', { hidden: true });
  const button = h('button.icon.w-chatbtn', { 'aria-label': 'Chat', onclick: () => toggle() }, '💬', badge);
  const list = h('div.list');
  const input = h('input', { type: 'text', placeholder: 'Tulis buat dia…', maxLength: 500, enterKeyHint: 'send', autocomplete: 'off' });
  // kotak ketik di atas supaya tidak tertutup keyboard
  const form = h('form', { onsubmit: (e) => { e.preventDefault(); run(send); } }, input, h('button.primary', { type: 'submit' }, '➤'),
    h('button.icon', { type: 'button', 'aria-label': 'Tutup chat', onclick: () => toggle(false) }, '✕'));
  const panel = h('div.w-chat', { hidden: true }, form, list);
  for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => { e.stopPropagation(); if (e.key === 'Escape') toggle(false); }); // huruf tidak menggerakkan karakter

  async function send() {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    addDoc(col('messages'), baseMessage({ text })).catch(() => { input.value = text; });
    bubbles[me] = { text, until: Date.now() + 7000 };
    sendPush('message', text);
  }
  function read() {
    unread = 0; badge.hidden = true;
    for (const m of messages) if (m.from !== me && !m.readAt && m.id) updateDoc(ref('messages', m.id), { deliveredAt: serverTimestamp(), readAt: serverTimestamp() }).catch(() => {});
  }
  function paint() {
    list.replaceChildren(...(messages.length ? messages.map((m) => h(`p${m.from === me ? '.mine' : ''}`, {}, m.from === me ? '' : h('small', {}, nameOf(m.from)), preview(m)))
      : [h('p', {}, 'Belum ada pesan. Sapa dia 💕')]));
    list.scrollTop = list.scrollHeight;
  }
  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    if (open) { paint(); read(); } else input.blur();
  }
  const off = onSnapshot(query(col('messages'), orderBy('createdAt', 'desc'), limit(15)), (snap) => {
    messages = (snap.docs || []).map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).reverse();
    const last = messages.at(-1);
    if (last && last.id !== seenId) {
      const fresh = seenId !== null && Date.now() - opened > 1500;
      seenId = last.id;
      if (fresh && last.from !== me) {
        bubbles[last.from] = { text: preview(last), until: Date.now() + 9000 };
        navigator.vibrate?.(80); sfx('pesan');
        if (panel.hidden) { unread++; badge.textContent = unread; badge.hidden = false; }
      }
    } else if (seenId === null) seenId = '';
    if (!panel.hidden) { paint(); read(); }
  });
  return {
    button, panel, toggle,
    say: (uid) => (bubbles[uid]?.until > Date.now() ? bubbles[uid].text : ''),
    destroy: () => off(),
  };
}
