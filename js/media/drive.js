// Klien penyimpanan Google Drive (lewat Apps Script). Tidak ada token Drive di browser:
// yang dikirim hanya Firebase ID token pengguna, lalu diverifikasi di server.
import { APPS_SCRIPT_URL, LIMITS } from '../config/firebase-config.js';
import { auth, ref, getDoc, setDoc, deleteDoc, doc, col, Bytes } from '../core/firebase.js';

const CHUNK = 4 * 1024 * 1024; // wajib kelipatan 256 KB
const TYPES = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  audio: ['audio/webm', 'audio/mp4', 'audio/ogg'],
};

export const kindOf = (mime) =>
  Object.keys(TYPES).find((k) => TYPES[k].includes((mime || '').split(';')[0])) || null;

export function validate(file) {
  const kind = kindOf(file.type);
  if (!kind) throw new Error(`Tipe berkas tidak didukung: ${file.type || file.name}`);
  if (!file.size) throw new Error('Berkas kosong.');
  if (file.size > LIMITS[kind] * 1048576) throw new Error(`Maksimal ${LIMITS[kind]} MB untuk ${kind}.`);
  return kind;
}

export const hasServer = () => APPS_SCRIPT_URL.startsWith('https://');

export async function api(action, payload = {}) {
  if (!hasServer()) throw new Error('Foto, video, dan voice note belum diaktifkan (Apps Script belum dipasang).');
  const idToken = await auth.currentUser.getIdToken();
  // Body string → Content-Type text/plain → tanpa preflight CORS (dibutuhkan Apps Script).
  const res = await fetch(APPS_SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action, idToken, ...payload }) });
  if (!res.ok) throw new Error(`Server media: HTTP ${res.status}`);
  const json = await res.json().catch(() => { throw new Error('Respons server media tidak valid. Periksa URL deployment.'); });
  if (!json.ok) throw new Error(json.error || 'Server media menolak permintaan.');
  return json;
}

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

// ---------- Mode tanpa Apps Script: foto & voice note disimpan di Firestore ----------
// Satu dokumen maksimal 1 MB, jadi foto dikecilkan dulu dan video tidak didukung.
// Disimpan di rooms/main/games/blob_* agar security rules yang sudah di-Publish tidak perlu diubah.
const DB_MAX = 900 * 1024;

async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('Format foto ini tidak bisa dibaca. Kirim sebagai JPG.'); });
  for (const [side, quality] of [[1600, 0.82], [1600, 0.65], [1280, 0.65], [1024, 0.6], [800, 0.55]]) {
    const scale = Math.min(1, side / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (out && out.size <= DB_MAX) return out;
  }
  throw new Error('Foto terlalu besar.');
}

// Video dipotong-potong menjadi beberapa dokumen: "dbm:<id>:<jumlah potongan>".
const VIDEO_MAX = 10 * 1024 * 1024;
const partRef = (id, i) => ref('games', `${id}_${i}`);

async function uploadVideo(blob, onProgress) {
  if (blob.size > VIDEO_MAX) throw new Error('Video terlalu besar. Maksimal 10 MB, potong atau kompres dulu.');
  const id = 'blob_' + doc(col('games')).id;
  const count = Math.ceil(blob.size / DB_MAX);
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(await blob.slice(i * DB_MAX, (i + 1) * DB_MAX).arrayBuffer());
    await setDoc(partRef(id, i), { data: Bytes.fromUint8Array(bytes), from: auth.currentUser.uid });
    onProgress((i + 1) / count);
  }
  return `dbm:${id}:${count}`;
}

async function uploadToDb(blob, onProgress) {
  const kind = validate(blob);
  if (kind === 'video') return uploadVideo(blob, onProgress);
  const data = kind === 'image' && blob.size > DB_MAX ? await shrink(blob) : blob;
  if (data.size > DB_MAX) throw new Error('Voice note terlalu panjang. Maksimal sekitar 1,5 menit.');
  const id = 'blob_' + doc(col('games')).id;
  await setDoc(ref('games', id), { data: Bytes.fromUint8Array(new Uint8Array(await data.arrayBuffer())), from: auth.currentUser.uid });
  onProgress(1);
  return 'db:' + id;
}

// Mengembalikan fileId HANYA jika Drive benar-benar mengonfirmasi file lengkap.
export async function upload(blob, name, onProgress = () => {}) {
  if (!hasServer()) return uploadToDb(blob, onProgress);
  validate(blob);
  const mime = blob.type.split(';')[0];
  const { uploadId } = await api('startUpload', { name, mime, size: blob.size });
  let fileId = null;
  for (let offset = 0; offset < blob.size; offset += CHUNK) {
    const data = await toBase64(blob.slice(offset, offset + CHUNK));
    let res;
    for (let attempt = 1; ; attempt++) {
      try { res = await api('uploadChunk', { uploadId, offset, data }); break; }
      catch (e) {
        if (attempt >= 3) throw e;
        await new Promise((r) => setTimeout(r, attempt * 1500));
      }
    }
    onProgress(Math.min(1, (offset + CHUNK) / blob.size));
    if (res.done) fileId = res.fileId;
  }
  if (!fileId) throw new Error('Unggahan tidak dikonfirmasi oleh Google Drive.');
  return fileId;
}

const fromBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const pending = new Map();

export function download(fileId, mime, onProgress = () => {}) {
  if (pending.has(fileId)) return pending.get(fileId);
  const job = (async () => {
    const cache = await caches.open('ourspace-media').catch(() => null);
    const key = `/_media/${fileId}`;
    const hit = await cache?.match(key);
    if (hit) return hit.blob();
    if (fileId.startsWith('dbm:')) {
      const [, id, count] = fileId.split(':');
      const chunks = [];
      for (let i = 0; i < Number(count); i++) {
        const snap = await getDoc(partRef(id, i));
        if (!snap.exists()) throw new Error('Berkas sudah dihapus.');
        chunks.push(snap.data().data.toUint8Array());
        onProgress((i + 1) / Number(count));
      }
      const video = new Blob(chunks, { type: mime });
      await cache?.put(key, new Response(video)).catch(() => {});
      return video;
    }
    if (fileId.startsWith('db:')) {
      const snap = await getDoc(ref('games', fileId.slice(3)));
      if (!snap.exists()) throw new Error('Berkas sudah dihapus.');
      const stored = new Blob([snap.data().data.toUint8Array()], { type: mime });
      await cache?.put(key, new Response(stored)).catch(() => {});
      onProgress(1);
      return stored;
    }
    const parts = [];
    let offset = 0, total = 1;
    while (offset < total) {
      const r = await api('download', { fileId, offset });
      const bytes = fromBase64(r.data);
      if (!bytes.length) throw new Error('Unduhan terputus.');
      parts.push(bytes);
      offset += bytes.length;
      total = r.total;
      onProgress(offset / total);
    }
    const blob = new Blob(parts, { type: mime });
    await cache?.put(key, new Response(blob)).catch(() => {});
    return blob;
  })().finally(() => pending.delete(fileId));
  pending.set(fileId, job);
  return job;
}

export async function removeFile(fileId) {
  if (fileId.startsWith('dbm:')) {
    const [, id, count] = fileId.split(':');
    for (let i = 0; i < Number(count); i++) await deleteDoc(partRef(id, i));
  } else if (fileId.startsWith('db:')) await deleteDoc(ref('games', fileId.slice(3)));
  else await api('delete', { fileId });
  const cache = await caches.open('ourspace-media').catch(() => null);
  await cache?.delete(`/_media/${fileId}`);
}
