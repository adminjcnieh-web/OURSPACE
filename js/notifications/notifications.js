// Notifikasi browser (app terbuka) + Web Push (app tertutup).
import { app, db, ref, getDoc, setDoc, onSnapshot, runTransaction } from '../core/firebase.js';
import { S, isOnline, track } from '../core/state.js';
import { VAPID_KEY } from '../config/firebase-config.js';
import { api, hasServer } from '../media/drive.js';
import { toast } from '../core/utils.js';
import { b64, unb64, makeKeys, vapidHeader, encrypt } from './webpush.js';

const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
let token = null;

export async function showLocalNotification(title, body, tag) {
  if (!supported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  reg.showNotification(title, { body, tag, icon: './assets/icons/icon-192.png', badge: './assets/icons/icon-192.png', renotify: true });
}

async function register() {
  if (VAPID_KEY.startsWith('ISI_') || !hasServer()) return;
  const m = await import('https://www.gstatic.com/firebasejs/12.15.0/firebase-messaging.js');
  if (!(await m.isSupported())) return;
  const serviceWorkerRegistration = await navigator.serviceWorker.ready;
  token = await m.getToken(m.getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration });
  if (token) await api('registerToken', { token });
}

// Dipanggil dari tombol (izin harus berasal dari aksi pengguna).
export async function enableNotifications() {
  if (!supported()) throw new Error('Browser tidak mendukung notifikasi. Di iPhone: pasang dulu ke Layar Utama.');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Izin notifikasi ditolak.');
  await register();
  toast('Notifikasi aktif.');
}

export const refreshPush = () => {
  watchPush();
  if (!supported() || Notification.permission !== 'granted') return;
  register().catch(console.warn);
  // alamat push bisa berubah: perbarui diam-diam kalau worker sudah dipasang
  workerUrl().then((url) => url && subscribeDevice()).catch(console.warn);
};

export async function removePush() {
  if (token) await api('removeToken', { token });
}

// ---------- Notif saat app ditutup (Web Push lewat Cloudflare Worker) ----------
// Disimpan di games/webpush: alamat worker, kunci VAPID, dan alamat push tiap HP.
let push = {}, listening = false;
const pushRef = () => ref('games', 'webpush');
const read = async () => (await getDoc(pushRef())).data() || {};

export function watchPush() {
  if (listening) return;
  listening = true;
  track(onSnapshot(pushRef(), (s) => { push = s.data() || {}; }, () => {}));
}

export const workerUrl = async () => (await read()).url || '';

export async function saveWorker(value) {
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('Link tidak valid. Salin dari Cloudflare.'); }
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.workers.dev')) throw new Error('Linknya harus berakhiran .workers.dev');
  await setDoc(pushRef(), { url: url.origin }, { merge: true });
}

const sharedKeys = () => runTransaction(db, async (tx) => {
  const data = (await tx.get(pushRef())).data() || {};
  if (data.keys) return data.keys;
  const keys = await makeKeys();
  tx.set(pushRef(), { ...data, keys });
  return keys;
});

// Daftarkan HP ini sebagai penerima.
export async function subscribeDevice() {
  if (!supported() || !('PushManager' in window)) throw new Error('Browser ini tidak mendukung notifikasi. Pakai Chrome.');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Izin notifikasi ditolak. Izinkan dari pengaturan situs.');
  const keys = await sharedKeys();
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && b64(sub.options.applicationServerKey) !== keys.publicKey) { await sub.unsubscribe(); sub = null; }
  try {
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64(keys.publicKey) });
  } catch {
    throw new Error(navigator.brave ? 'Brave memblokir push. Buka OURSPACE lewat Chrome.' : 'Gagal mendaftar notifikasi. Cek internet lalu coba lagi.');
  }
  const { keys: mine } = sub.toJSON(); // kunci untuk mengenkripsi notif ke HP ini
  await setDoc(pushRef(), { sub: { [S.user.uid]: sub.endpoint }, enc: { [S.user.uid]: mine } }, { merge: true });
}

// Isi notif: nama pengirim + isi pesan, terenkripsi untuk HP penerima.
async function knock(data, uid, text) {
  const endpoint = data.sub[uid];
  const to = data.enc?.[uid]; // belum ada = penerima belum membuka versi baru
  const short = [...text].slice(0, 300).join('');
  const body = to && await encrypt(to, JSON.stringify({ data: { title: S.me?.name || 'OURSPACE', body: short, tag: `os-${Date.now()}`, isi: true } }));
  const auth = await vapidHeader(data.keys, endpoint, location.origin);
  const res = await fetch(data.url, { method: 'POST', body: JSON.stringify({ endpoint, auth, body }) });
  if (!res.ok) throw new Error(`Cloudflare menjawab: ${await res.text()}`);
}

export async function testPush() {
  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '';
  if (csp && !csp.includes('workers.dev')) { // halaman lama masih tersimpan di HP: ambil ulang
    await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    await fetch(location.href, { cache: 'reload' }).catch(() => {});
    location.reload();
    throw new Error('Memuat halaman terbaru… lalu tekan Tes notif lagi.');
  }
  const data = await read();
  if (!data.url) throw new Error('Simpan dulu link worker-nya.');
  await subscribeDevice();
  const fresh = await read();
  try {
    await knock(fresh, S.user.uid, 'Tes notif berhasil 💜');
  } catch (e) {
    if (e instanceof TypeError) throw new Error('Worker tidak bisa dihubungi. Cek link-nya, atau jaringanmu memblokir workers.dev.');
    throw e;
  }
}

const LABEL = { message: 'Pesan baru 💌', photo: '📷 Foto', video: '🎬 Video', voice: '🎤 Pesan suara', call: '📞 Panggilan masuk', videocall: '📹 Panggilan video masuk' };

export function sendPush(kind, text) {
  if (hasServer()) api('notify', { kind }).catch((e) => console.warn('push:', e.message));
  const call = kind === 'call' || kind === 'videocall';
  if (!push.url || !push.keys || !push.sub?.[S.partnerId] || (!call && isOnline(S.partner))) return; // sedang dibuka: tidak perlu
  const note = text ? (kind === 'message' ? text : `${LABEL[kind]}: ${text}`) : LABEL[kind];
  knock(push, S.partnerId, note || LABEL.message).catch((e) => console.warn('push:', e.message));
}
