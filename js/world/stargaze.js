// Lihat bintang jatuh: harapan/pesan yang KALIAN tulis sendiri (bukan bintang otomatis), bergantian terus.
import { col, onSnapshot, addDoc, serverTimestamp } from '../core/firebase.js';
import { h, run, form, toast, dayKey } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';

export function openStargaze(parent) {
  let written = [], queue = [], shown = '', timer;
  const card = h('div.sg-card'), sky = h('div.sg-sky', {},
    Array.from({ length: 45 }, (_, i) => h('i.sg-dot', { style: `left:${(i * 37.7) % 100}%;top:${(i * 53.3) % 78}%;animation-delay:${(i % 9) / 3}s` })));
  const layer = h('div.stargaze', {}, sky, h('div.sg-moon'), card,
    h('div.sg-hill', {}, h('span', {}, '🧑‍🤝‍🧑')),
    h('div.sg-buttons', {},
      h('button.primary', { onclick: () => run(write) }, '✍️ Tulis harapan'),
      h('button.ghost', { onclick: () => next() }, '🌠 Lagi'),
      h('button.ghost', { onclick: close }, 'Pulang')));
  parent.append(layer);

  function next() {
    clearTimeout(timer);
    if (!layer.isConnected) return close();
    if (!written.length) {
      card.replaceChildren(h('p', {}, 'Belum ada bintang tulisan kalian. Tulis harapan dulu ya ✨'));
      return;
    }
    if (!queue.length) { // semua sudah lewat: acak lagi, jangan langsung mengulang yang barusan
      queue = [...written].sort(() => Math.random() - .5);
      if (queue.length > 1 && queue[0].id === shown) queue.push(queue.shift());
    }
    const star = queue.shift();
    shown = star.id;
    card.replaceChildren();
    const streak = h('div.sg-shoot', {}, star.icon || '⭐');
    streak.style.top = `${6 + Math.random() * 18}%`;
    sky.append(streak);
    setTimeout(() => streak.remove(), 1900);
    timer = setTimeout(() => {
      card.replaceChildren(h('div.sg-text', {}, h('b', {}, `${star.icon || '⭐'} ${star.title}`), h('p', {}, star.desc || ''), h('small', {}, `— ${nameOf(star.from)}`)));
      timer = setTimeout(next, 8000);
    }, 1300);
  }

  async function write() {
    clearTimeout(timer);
    const v = await form('Tulis harapan', [
      { name: 'title', label: 'Harapanku', required: true },
      { name: 'desc', label: 'Ceritakan sedikit', type: 'textarea', required: true },
    ], 'Terbangkan');
    if (v) {
      await addDoc(col('stars'), { from: S.user.uid, kind: 'memory', wish: true, title: v.title.slice(0, 80), desc: v.desc.slice(0, 1000), date: dayKey(new Date()), icon: '🌟', notes: {}, createdAt: serverTimestamp() });
      toast('Harapanmu sudah di langit 🌠');
    }
    next();
  }

  let first = true;
  const off = onSnapshot(col('stars'), (s) => {
    written = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => x.kind !== 'auto');
    queue = queue.filter((q) => written.some((w) => w.id === q.id));
    if (first) { first = false; next(); }
  }, () => toast('Langit belum bisa dibuka. Cek rules Firebase.', 'error'));

  function close() {
    clearTimeout(timer);
    off();
    layer.remove();
  }
  return close;
}
