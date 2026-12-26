// OURSPACE: penerus notifikasi. Dipasang di Cloudflare Workers.
// Tidak menyimpan apa pun dan tidak berisi kunci rahasia. Isi notif lewat sini hanya dalam bentuk terenkripsi.
const ASAL = 'https://adminjcnieh-web.github.io'; // alamat web OURSPACE
const LAYANAN = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];

export default {
  async fetch(request) {
    const cors = { 'Access-Control-Allow-Origin': ASAL };
    const reply = (text, status = 200) => new Response(text, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });
    if (request.method === 'GET') return reply('Notif OURSPACE siap ✅ v2');
    if (request.method !== 'POST' || request.headers.get('Origin') !== ASAL) return reply('Ditolak', 403);
    let endpoint, auth, body, url;
    try {
      ({ endpoint, auth, body } = await request.json());
      url = new URL(endpoint);
    } catch {
      return reply('Data salah', 400);
    }
    if (url.protocol !== 'https:' || !LAYANAN.includes(url.hostname) || !String(auth).startsWith('vapid ')) return reply('Tujuan ditolak', 400);
    const headers = { Authorization: auth, TTL: '86400', Urgency: 'high' };
    let payload;
    if (body) {
      if (typeof body !== 'string' || body.length > 5500) return reply('Data salah', 400);
      try { payload = Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); } catch { return reply('Data salah', 400); }
      headers['Content-Encoding'] = 'aes128gcm';
      headers['Content-Type'] = 'application/octet-stream';
    }
    const res = await fetch(url, { method: 'POST', headers, body: payload });
    return reply(res.ok ? 'terkirim' : `gagal ${res.status}`, res.ok ? 200 : 502);
  },
};
