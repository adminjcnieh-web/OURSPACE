// Rekam video bukti tantangan (hemat ukuran) lalu kirim ke chat.
import { col, ref, doc, db, writeBatch, serverTimestamp } from '../core/firebase.js';
import { h, run, modal, toast } from '../core/utils.js';
import { S } from '../core/state.js';
import { upload } from '../media/drive.js';
import { videoData } from '../media/processing.js';
import { baseMessage } from '../chat/composer.js';
import { sendPush } from '../notifications/notifications.js';

export function recordProof(caption) {
  return new Promise((resolve) => {
    let stream, recorder, timer, facing = 'environment', sent = false;
    const view = h('video', { autoplay: true, muted: true, playsInline: true, class: 'proof-view' });
    view.muted = true;
    const info = h('p.muted', {}, 'Maksimal 30 detik.');
    const rec = h('button.primary', { onclick: () => (recorder?.state === 'recording' ? recorder.stop() : start()) }, '⏺️ Rekam');
    const flip = h('button.ghost', { onclick: () => { facing = facing === 'user' ? 'environment' : 'user'; run(open); } }, '🔄 Ganti kamera');
    const m = modal('🎥 Video bukti', h('div', {}, view, info, h('div.row', {}, rec, flip)), {
      onClose: () => { clearInterval(timer); if (recorder?.state === 'recording') { recorder.onstop = null; recorder.stop(); } stream?.getTracks().forEach((t) => t.stop()); if (!sent) resolve(false); },
    });
    async function open() {
      stream?.getTracks().forEach((t) => t.stop());
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } } });
      } catch { return toast('Izinkan kamera dan mikrofon dulu.', 'error'); }
      if (!view.isConnected) return stream.getTracks().forEach((t) => t.stop());
      view.srcObject = stream;
    }
    function start() {
      if (!stream) return;
      const chunks = [];
      recorder = new MediaRecorder(stream, { videoBitsPerSecond: 900000, audioBitsPerSecond: 32000 });
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => run(async () => {
        clearInterval(timer);
        const type = recorder.mimeType.split(';')[0] || 'video/webm';
        const file = new File(chunks, `bukti-${Date.now()}.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type });
        sent = true; m.close();
        toast('Mengirim video…');
        const driveId = await upload(file, file.name);
        const thumb = await videoData(file);
        const batch = writeBatch(db), msg = doc(col('messages')), media = { id: doc(col('media')).id, driveId, kind: 'video', thumb, name: file.name, mime: type };
        batch.set(msg, baseMessage({ type: 'media', text: caption, media: [media], replyTo: null }));
        batch.set(ref('media', media.id), { driveId, kind: 'video', thumb, name: file.name, mime: type, from: S.user.uid, messageId: msg.id, caption, createdAt: serverTimestamp() });
        await batch.commit();
        sendPush('video', caption);
        toast('Video bukti terkirim ke chat ✅');
        resolve(true);
      });
      recorder.start(1000);
      flip.hidden = true;
      rec.textContent = '⏹️ Selesai & kirim';
      let left = 30;
      timer = setInterval(() => { info.textContent = `Merekam… ${--left} detik lagi`; if (left <= 0) recorder.stop(); }, 1000);
    }
    run(open);
  });
}
