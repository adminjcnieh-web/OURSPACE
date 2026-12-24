/**
 * OURSPACE — server media & push (Google Apps Script).
 * Berjalan sebagai akun Google PEMILIK. Token OAuth tidak pernah dikirim ke browser.
 * Setiap permintaan wajib membawa Firebase ID token milik salah satu dari 2 UID.
 *
 * Script Properties yang wajib diisi:
 *   FIREBASE_API_KEY, FIREBASE_PROJECT_ID, ALLOWED_UIDS (uid1,uid2)
 */
const LIMIT_MB = { image: 25, video: 100, audio: 20 };
const MIME = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  audio: ['audio/webm', 'audio/mp4', 'audio/ogg'],
};
const DOWNLOAD_CHUNK = 3 * 1024 * 1024;
const DRIVE = 'https://www.googleapis.com/drive/v3/files';

const props = () => PropertiesService.getScriptProperties();
const prop = (k) => {
  const v = props().getProperty(k);
  if (!v) throw new Error('Script Property belum diisi: ' + k);
  return v;
};

function doGet() {
  return json({ ok: true, service: 'OURSPACE media' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const uid = verify(req.idToken);
    const handlers = { startUpload, uploadChunk, download, delete: deleteFile, registerToken, removeToken, notify, setReminder, deleteReminder };
    if (!Object.prototype.hasOwnProperty.call(handlers, req.action)) throw new Error('Aksi tidak dikenal.');
    return json(Object.assign({ ok: true }, handlers[req.action](req, uid)));
  } catch (err) {
    return json({ ok: false, error: String(err.message || err) });
  }
}

const json = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/** Verifikasi ID token ke Google Identity Toolkit, lalu cocokkan dengan allowlist. */
function verify(idToken) {
  if (!idToken) throw new Error('Belum login.');
  const cache = CacheService.getScriptCache();
  const key = 'tk_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken));
  let uid = cache.get(key);
  if (!uid) {
    const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + prop('FIREBASE_API_KEY'), {
      method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken }), muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) throw new Error('Token login tidak valid.');
    uid = JSON.parse(res.getContentText()).users[0].localId;
    cache.put(key, uid, 300);
  }
  const allowed = prop('ALLOWED_UIDS').split(',').map((s) => s.trim());
  if (allowed.indexOf(uid) === -1) throw new Error('Akun ini tidak diizinkan.');
  return uid;
}

/** Panggilan REST dengan token pemilik (hanya di server). */
function google(url, options) {
  const o = Object.assign({ muteHttpExceptions: true }, options || {});
  o.headers = Object.assign({ Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, o.headers || {});
  return UrlFetchApp.fetch(url, o);
}
function expect(res, label) {
  if (res.getResponseCode() >= 300) throw new Error(label + ' gagal (' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 200));
  return res;
}

function folderId() {
  const saved = props().getProperty('FOLDER_ID');
  if (saved) return saved;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let id = props().getProperty('FOLDER_ID');
    if (!id) {
      const res = expect(google(DRIVE, {
        method: 'post', contentType: 'application/json',
        payload: JSON.stringify({ name: 'OURSPACE', mimeType: 'application/vnd.google-apps.folder' }),
      }), 'Membuat folder');
      id = JSON.parse(res.getContentText()).id;
      props().setProperty('FOLDER_ID', id);
    }
    return id;
  } finally {
    lock.releaseLock();
  }
}

function startUpload(req, uid) {
  const mime = String(req.mime);
  const size = Number(req.size);
  const kind = Object.keys(MIME).filter((k) => MIME[k].indexOf(mime) !== -1)[0];
  if (!kind) throw new Error('Tipe berkas tidak diizinkan.');
  if (!(size > 0 && size <= LIMIT_MB[kind] * 1048576)) throw new Error('Ukuran berkas melebihi batas.');
  const res = expect(google('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
    method: 'post', contentType: 'application/json; charset=UTF-8',
    headers: { 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) },
    payload: JSON.stringify({ name: String(req.name).slice(0, 150), parents: [folderId()], appProperties: { uploader: uid } }),
  }), 'Memulai unggahan');
  const headers = res.getAllHeaders();
  const session = headers.Location || headers.location;
  if (!session) throw new Error('Drive tidak memberi sesi unggah.');
  const uploadId = Utilities.getUuid();
  // URL sesi disimpan di server, tidak dikirim ke browser
  CacheService.getScriptCache().put('up_' + uploadId, JSON.stringify({ session, size, mime, uid }), 21600);
  return { uploadId };
}

function uploadChunk(req, uid) {
  const raw = CacheService.getScriptCache().get('up_' + req.uploadId);
  if (!raw) throw new Error('Sesi unggah kedaluwarsa.');
  const up = JSON.parse(raw);
  if (up.uid !== uid) throw new Error('Sesi unggah milik akun lain.');
  const bytes = Utilities.base64Decode(req.data);
  const start = Number(req.offset);
  const end = start + bytes.length - 1;
  if (end >= up.size) throw new Error('Potongan melebihi ukuran berkas.');
  const res = google(up.session, {
    method: 'put', contentType: up.mime, payload: bytes, followRedirects: false,
    headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + up.size },
  });
  const code = res.getResponseCode();
  if (code === 308) return { done: false };
  expect(res, 'Unggah');
  return { done: true, fileId: JSON.parse(res.getContentText()).id };
}

/** Hanya file di folder OURSPACE. */
function fileMeta(fileId) {
  if (!/^[\w-]{10,}$/.test(String(fileId))) throw new Error('ID berkas tidak valid.');
  const res = google(DRIVE + '/' + fileId + '?fields=id,size,parents,trashed,appProperties');
  if (res.getResponseCode() === 404) return null;
  const meta = JSON.parse(expect(res, 'Membaca berkas').getContentText());
  if ((meta.parents || []).indexOf(folderId()) === -1) throw new Error('Akses berkas ditolak.');
  return meta;
}

function download(req) {
  const meta = fileMeta(req.fileId);
  if (!meta || meta.trashed) throw new Error('Berkas sudah dihapus.');
  const total = Number(meta.size);
  const start = Math.max(0, Number(req.offset) || 0);
  const end = Math.min(total, start + DOWNLOAD_CHUNK) - 1;
  const res = expect(google(DRIVE + '/' + meta.id + '?alt=media', { headers: { Range: 'bytes=' + start + '-' + end } }), 'Unduh');
  return { total, data: Utilities.base64Encode(res.getContent()) };
}

/** Hanya pengunggah yang boleh menghapus. File dipindahkan ke Trash (bisa dipulihkan 30 hari). */
function deleteFile(req, uid) {
  const meta = fileMeta(req.fileId);
  if (!meta || meta.trashed) return {};
  if (!meta.appProperties || meta.appProperties.uploader !== uid) throw new Error('Hanya pengirim yang boleh menghapus.');
  expect(google(DRIVE + '/' + meta.id, { method: 'patch', contentType: 'application/json', payload: JSON.stringify({ trashed: true }) }), 'Hapus');
  return {};
}

// ---------------- Push notification (FCM HTTP v1) ----------------
const tokensOf = (uid) => JSON.parse(props().getProperty('tokens_' + uid) || '[]');
const saveTokens = (uid, list) => props().setProperty('tokens_' + uid, JSON.stringify(list.slice(-5)));

function registerToken(req, uid) {
  const token = String(req.token || '');
  if (!token || token.length > 500) throw new Error('Token push tidak valid.');
  prop('ALLOWED_UIDS').split(',').map((s) => s.trim()).forEach((u) => {
    saveTokens(u, tokensOf(u).filter((t) => t !== token));
  });
  saveTokens(uid, tokensOf(uid).concat(token));
  return {};
}
function removeToken(req, uid) {
  saveTokens(uid, tokensOf(uid).filter((t) => t !== req.token));
  return {};
}

const TEXTS = {
  message: 'Pesan baru 💌', photo: 'Foto baru 📷', video: 'Video baru 🎬', voice: 'Voice note baru 🎤',
  call: 'Panggilan suara masuk 📞', videocall: 'Panggilan video masuk 📹',
};

function push(uid, title, body, tag) {
  tokensOf(uid).forEach((token) => {
    const res = google('https://fcm.googleapis.com/v1/projects/' + prop('FIREBASE_PROJECT_ID') + '/messages:send', {
      method: 'post', contentType: 'application/json',
      payload: JSON.stringify({ message: { token, data: { title, body, tag }, webpush: { headers: { Urgency: 'high', TTL: '3600' } } } }),
    });
    if (res.getResponseCode() === 404) saveTokens(uid, tokensOf(uid).filter((t) => t !== token));
    else expect(res, 'Kirim push');
  });
}

function notify(req, uid) {
  if (!Object.prototype.hasOwnProperty.call(TEXTS, req.kind)) throw new Error('Jenis notifikasi tidak dikenal.');
  prop('ALLOWED_UIDS').split(',').map((s) => s.trim()).filter((u) => u !== uid)
    .forEach((u) => push(u, 'OURSPACE', TEXTS[req.kind], req.kind.indexOf('call') !== -1 ? 'call' : 'chat'));
  return {};
}

// ---------------- Pengingat kalender ----------------
function setReminder(req) {
  if (!/^\w{5,40}$/.test(String(req.id)) || !(Number(req.at) > 0)) throw new Error('Pengingat tidak valid.');
  props().setProperty('rem_' + req.id, JSON.stringify({ at: Number(req.at), title: String(req.title).slice(0, 100) }));
  return {};
}
function deleteReminder(req) {
  props().deleteProperty('rem_' + req.id);
  return {};
}

/** Dijalankan trigger tiap 5 menit. */
function sendReminders() {
  const all = props().getProperties();
  Object.keys(all).filter((k) => k.indexOf('rem_') === 0).forEach((k) => {
    const r = JSON.parse(all[k]);
    if (r.at > Date.now()) return;
    prop('ALLOWED_UIDS').split(',').map((s) => s.trim()).forEach((u) => push(u, '⏰ Pengingat', r.title, k));
    props().deleteProperty(k);
  });
}

/** Jalankan SEKALI dari editor: memberi izin, membuat folder, memasang trigger. */
function setup() {
  prop('FIREBASE_API_KEY'); prop('FIREBASE_PROJECT_ID'); prop('ALLOWED_UIDS');
  folderId();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'sendReminders') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendReminders').timeBased().everyMinutes(5).create();
  Logger.log('Siap. Folder OURSPACE dibuat dan trigger pengingat aktif.');
}
