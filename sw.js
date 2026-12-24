// Service worker: cache kerangka aplikasi + terima push.
const CACHE = 'ourspace-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('ourspace-shell') && k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

// Network-first: selalu versi terbaru saat online, tetap terbuka saat offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request)) || (await cache.match('./index.html')) || Response.error();
    }
  })());
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data.json().data || {}; } catch { /* abaikan */ }
  e.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.some((w) => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(data.title || 'OURSPACE', {
      body: data.body || 'Ada yang baru 💜', tag: data.tag || 'ourspace', renotify: true,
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
