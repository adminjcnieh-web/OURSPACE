// Notifikasi browser (app terbuka) + ntfy.sh (app tertutup, tanpa server sendiri).
import { app, ref, getDoc, setDoc, onSnapshot } from '../core/firebase.js';
import { S, isOnline, track } from '../core/state.js';
import { VAPID_KEY } from '../config/firebase-config.js';
import { api, hasServer } from '../media/drive.js';
import { toast } from '../core/utils.js';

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
  watchTopics();
  if (supported() && Notification.permission === 'granted') register().catch(console.warn);
};

export async function removePush() {
  if (token) await api('removeToken', { token });
}

// ---------- Notif saat app ditutup (ntfy) ----------
// Tiap orang punya "topic" acak sebagai alamat notifnya. Isi chat TIDAK pernah dikirim.
let topics = {}, listening = false;
const lastSent = {};
const topicsRef = () => ref('games', 'ntfy');

export function watchTopics() {
  if (listening) return;
  listening = true;
  track(onSnapshot(topicsRef(), (s) => { topics = s.data() || {}; }, () => {}));
}

export async function myTopic() {
  const saved = (await getDoc(topicsRef())).data() || {};
  if (saved[S.user.uid]) return saved[S.user.uid];
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const topic = 'os-' + Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => chars[b % chars.length]).join('');
  await setDoc(topicsRef(), { [S.user.uid]: topic }, { merge: true });
  return topic;
}

const TEXT = { message: 'Ada pesan baru 💬', photo: 'Ada foto baru 📷', video: 'Ada video baru 🎬', voice: 'Ada voice note 🎤', call: 'Panggilan suara masuk 📞', videocall: 'Video call masuk 📹', test: 'Notif OURSPACE sudah jalan 💜' };

async function publish(topic, kind) {
  const call = kind === 'call' || kind === 'videocall';
  const res = await fetch('https://ntfy.sh/', {
    method: 'POST',
    body: JSON.stringify({ topic, title: 'OURSPACE', message: TEXT[kind] || TEXT.message, priority: call ? 5 : 4, click: location.origin + location.pathname }),
  });
  if (!res.ok) throw new Error(`Layanan notif menolak (${res.status}).`);
}

export async function testPush() {
  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '';
  if (csp && !csp.includes('ntfy.sh')) { // halaman lama masih tersimpan di HP: ambil ulang
    await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    await fetch(location.href, { cache: 'reload' }).catch(() => {});
    location.reload();
    throw new Error('Memuat halaman terbaru… lalu tekan Tes notif lagi.');
  }
  try {
    await publish(await myTopic(), 'test');
  } catch (e) {
    if (e instanceof TypeError) throw new Error('Sambungan ke ntfy.sh gagal. Cek internet, pemblokir iklan, atau DNS pribadi.');
    throw e;
  }
}

export function sendPush(kind) {
  const call = kind === 'call' || kind === 'videocall';
  const topic = topics[S.partnerId];
  if (hasServer()) api('notify', { kind }).catch((e) => console.warn('push:', e.message));
  if (!topic || (!call && isOnline(S.partner))) return; // sedang dibuka: tidak perlu
  if (!call && Date.now() - (lastSent[kind] || 0) < 30000) return; // jangan membanjiri
  lastSent[kind] = Date.now();
  publish(topic, kind).catch((e) => console.warn('push:', e.message));
}
