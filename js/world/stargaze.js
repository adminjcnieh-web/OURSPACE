// Bintang jatuh 3D di langit malam, membawa harapan/pesan yang KALIAN tulis sendiri (bukan bintang otomatis).
import { col, onSnapshot, addDoc, serverTimestamp } from '../core/firebase.js';
import { h, form, toast, dayKey } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { rgb, BALL } from './engine.js';

export function createSky(root) {
  let written = [], queue = [], shown = '', star = null, nextAt = performance.now() + 2500, hideAt = 0, inArea = false;
  const caption = h('div.sg-caption', { hidden: true });
  root.append(caption);
  const off = onSnapshot(col('stars'), (s) => {
    written = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => x.kind !== 'auto');
    queue = queue.filter((q) => written.some((w) => w.id === q.id));
  }, () => {});
  const dot = (p, size, hex) => [...p, size, size, size, rgb(hex), 0, BALL, 1];

  function pick() {
    if (!queue.length) { // semua sudah lewat: acak lagi
      queue = [...written].sort(() => Math.random() - .5);
      if (queue.length > 1 && queue[0].id === shown) queue.push(queue.shift());
    }
    return queue.shift();
  }

  return {
    // bintang jauh di langit. heading = arah pandang kamera, up = sudut dongak kamera
    // area = sedang di Bukit Bintang: hanya di situ tulisannya muncul
    boxes(now, eye, focus, yaw, up, watching, night, area) {
      if (area && !inArea) nextAt = Math.min(nextAt, now + 1200);
      inArea = area;
      if (!night) { caption.hidden = true; return []; }
      const list = [];
      for (let i = 0; i < 150; i++) { // kubah bintang di sekeliling
        const a = i * 2.39996, e = .04 + ((i * 37) % 150) / 150 * .9, twinkle = .2 + (Math.sin(now / 500 + i) + 1) * .06;
        list.push(dot([focus.x + Math.cos(a) * Math.cos(e) * 46, focus.y + Math.sin(e) * 46, focus.z + Math.sin(a) * Math.cos(e) * 46], twinkle, '#ffffff'));
      }
      if (now > nextAt) {
        nextAt = now + (area ? 9000 : 7000);
        star = { at: now, yaw: yaw + (Math.random() - .5) * .3, e: up + .2 + Math.random() * .12, data: area && written.length ? pick() : null };
        if (star.data) { shown = star.data.id; hideAt = now + 8000; caption.hidden = true; }
      }
      if (star) {
        const k = (now - star.at) / 2200;
        if (k <= 1) for (let i = 0; i < 16; i++) {
          const p = k - i * .018;
          if (p < 0) break;
          const a = star.yaw + .5 - p, e = star.e + .1 - p * .2, d = 34;
          list.push(dot([eye[0] - Math.sin(a) * Math.cos(e) * d, eye[1] + Math.sin(e) * d, eye[2] - Math.cos(a) * Math.cos(e) * d], .62 * (1 - i / 18), i ? '#fde68a' : '#ffffff'));
        }
        const w = star.data;
        if (w && k > .55 && now < hideAt && caption.hidden) {
          caption.replaceChildren(h('b', {}, `🌠 ${w.title}`), h('p', {}, w.desc || ''), h('small', {}, `— ${nameOf(w.from)}`));
          caption.hidden = false;
        }
      }
      if (now >= hideAt || !area) caption.hidden = true;
      return list;
    },
    soon() { nextAt = performance.now() + 1200; },
    async write() {
      const v = await form('Tulis harapan', [
        { name: 'title', label: 'Harapanku', required: true },
        { name: 'desc', label: 'Ceritakan sedikit', type: 'textarea', required: true },
      ], 'Terbangkan');
      if (!v) return;
      await addDoc(col('stars'), { from: S.user.uid, kind: 'memory', wish: true, title: v.title.slice(0, 80), desc: v.desc.slice(0, 1000), date: dayKey(new Date()), icon: '🌟', notes: {}, createdAt: serverTimestamp() });
      toast('Harapanmu sudah di langit 🌠');
      nextAt = performance.now() + 1500;
    },
    close() { off(); caption.remove(); },
  };
}
