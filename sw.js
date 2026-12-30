// Service worker: cache kerangka aplikasi + terima push.
const CACHE = 'ourspace-shell-v32';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('ourspace-shell') && k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

// Buka dari simpanan di HP dulu (cepat), lalu ambil versi baru di belakang untuk pembukaan berikutnya.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = url.origin === location.origin;
  // SDK Firebase dan font: alamatnya berversi, cukup diunduh sekali.
  const fixed = (url.host === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'))
    || url.host === 'fonts.gstatic.com' || url.host === 'fonts.googleapis.com';
  if (!own && !fixed) return;
  if (url.pathname.endsWith('/version.json')) return; // selalu langsung dari server
  const work = (async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request);
    if (e.request.mode === 'navigate') {
      const online = fetch(e.request.url, { cache: 'no-cache' }).then(async (res) => {
        if (res.ok) await cache.put(e.request, res.clone());
        return res;
      }).catch(() => null);
      const quick = await Promise.race([online, new Promise((ok) => setTimeout(ok, saved ? 3000 : 20000))]);
      return { res: (quick?.ok && quick) || saved || await cache.match('./index.html') || quick || Response.error(), update: online };
    }
    const fresh = () => fetch(e.request, own ? { cache: 'no-cache' } : {}).then(async (res) => {
      if (res.ok) await cache.put(e.request, res.clone());
      return res;
    });
    if (saved) return { res: saved, update: own ? fresh().catch(() => {}) : null };
    try {
      return { res: await fresh() };
    } catch {
      return { res: (e.request.mode === 'navigate' && await cache.match('./index.html')) || Response.error() };
    }
  })();
  e.respondWith(work.then((x) => x.res));
  e.waitUntil(work.then((x) => x.update));
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data.json().data || {}; } catch { /* abaikan */ }
  e.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    // ketukan tanpa isi (dari Cloudflare) selalu ditampilkan; pengirim sudah menyaring
    if (e.data && !data.isi && windows.some((w) => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(data.title || 'OURSPACE', {
      body: data.body || 'Ada kabar baru dari kesayanganmu 💜', tag: data.tag || 'ourspace', renotify: true,
      icon: './assets/icons/icon-192.png', badge: './assets/icons/icon-192.png',
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.length) return windows[0].focus();
    return clients.openWindow('./');
  })());
});
