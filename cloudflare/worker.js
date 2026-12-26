// OURSPACE: penerus notifikasi. Tempel SELURUH isi file ini di Cloudflare Workers.
// Tidak menyimpan apa pun dan tidak berisi kunci rahasia. Isi chat tidak pernah lewat sini.
const ASAL = 'https://adminjcnieh-web.github.io'; // alamat web OURSPACE
const LAYANAN = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];

export default {
  async fetch(request) {
    const cors = { 'Access-Control-Allow-Origin': ASAL };
    const reply = (text, status = 200) => new Response(text, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });
    if (request.method === 'GET') return reply('Notif OURSPACE siap ✅');
    if (request.method !== 'POST' || request.headers.get('Origin') !== ASAL) return reply('Ditolak', 403);
    let endpoint, auth, url;
    try {
      ({ endpoint, auth } = await request.json());
      url = new URL(endpoint);
    } catch {
      return reply('Data salah', 400);
    }
    if (url.protocol !== 'https:' || !LAYANAN.includes(url.hostname) || !String(auth).startsWith('vapid ')) return reply('Tujuan ditolak', 400);
    const res = await fetch(url, { method: 'POST', headers: { Authorization: auth, TTL: '86400', Urgency: 'high' } });
    return reply(res.ok ? 'terkirim' : `gagal ${res.status}`, res.ok ? 200 : 502);
  },
};
