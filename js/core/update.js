// Peringatan update: bandingkan versi yang sedang jalan di HP ini dengan version.json di server.
// Setiap rilis: naikkan angka di sini DAN di version.json.
import { h } from './utils.js';

const VERSION = 25;
let box = null, later = false;

async function refresh(button) {
  button.disabled = true;
  button.textContent = 'Memperbarui…';
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('ourspace-shell')).map((k) => caches.delete(k)));
    await (await navigator.serviceWorker?.getRegistration())?.update();
  } catch { /* lanjut muat ulang saja */ }
  location.reload();
}

async function check() {
  if (box || later) return;
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok || !((await res.json()).v > VERSION) || box) return;
  } catch { return; } // lagi offline
  const button = h('button.primary', { onclick: () => refresh(button) }, '🔄 Perbarui sekarang');
  box = h('div.update-pop', {}, h('div.update-card', {},
    h('div.update-icon', {}, '✨'), h('h3', {}, 'Ada update baru!'),
    h('p', {}, 'Pencet Perbarui. Kalau pop-up ini masih muncul, keluar dari aplikasinya lalu masuk lagi sampai hilang. Kalau sudah hilang, berarti sudah ter-update 💜'),
    button, h('button.update-later', { onclick: () => { later = true; box.remove(); box = null; } }, 'Nanti dulu')));
  document.body.append(box);
}

export function initUpdate() {
  check();
  setInterval(check, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { later = false; check(); } });
}
