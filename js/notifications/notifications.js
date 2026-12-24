// Notifikasi browser (app terbuka) + push FCM (app tertutup).
import { app } from '../core/firebase.js';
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
  if (supported() && Notification.permission === 'granted') register().catch(console.warn);
};

export async function removePush() {
  if (token) await api('removeToken', { token });
}

// Isi pesan sengaja tidak disertakan dalam push.
export const sendPush = (kind) => { api('notify', { kind }).catch((e) => console.warn('push:', e.message)); };
