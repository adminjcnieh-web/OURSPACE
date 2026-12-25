// Voice note: rekam (MediaRecorder), waveform, preview, pemutar dengan kecepatan.
import { h, fmtDur, toast, run } from '../core/utils.js';
import { download } from '../media/drive.js';

const BARS = 40;
const normalize = (samples) => {
  if (!samples.length) return Array(BARS).fill(0.1);
  const max = Math.max(...samples, 0.01);
  return Array.from({ length: BARS }, (_, i) =>
    Math.round(Math.max(0.08, samples[Math.floor((i / BARS) * samples.length)] / max) * 100) / 100);
};

// Menampilkan panel rekam di dalam `host`; onSend({blob,duration,peaks}).
export async function recordVoice(host, onSend) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Browser ini tidak mendukung rekaman.', 'error');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true }); // browser meminta izin di sini
  } catch {
    return toast('Izin mikrofon ditolak. Aktifkan di pengaturan browser.', 'error');
  }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : {});
  const chunks = [], samples = [];
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  ctx.resume();
  const buf = new Uint8Array(analyser.fftSize);
  let seconds = 0;
  const timeEl = h('span.rec-time', {}, '0:00');
  const meter = h('div.rec-meter', {}, h('i'));
  const timer = setInterval(() => {
    if (rec.state !== 'recording') return;
    analyser.getByteTimeDomainData(buf);
    const peak = Math.max(...buf.map((v) => Math.abs(v - 128))) / 128;
    samples.push(peak);
    meter.firstChild.style.width = `${Math.min(100, peak * 180)}%`;
    seconds += 0.1;
    timeEl.textContent = fmtDur(seconds);
    if (seconds >= 240) stop();
  }, 100);

  const release = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); if (ctx.state !== 'closed') ctx.close(); };
  const exit = () => { if (rec.state !== 'inactive') { rec.onstop = null; rec.stop(); } release(); host.replaceChildren(); };

  const pauseBtn = h('button.icon', {
    type: 'button',
    onclick: () => {
      if (rec.state === 'recording') { rec.pause(); pauseBtn.textContent = '▶️'; }
      else if (rec.state === 'paused') { rec.resume(); pauseBtn.textContent = '⏸️'; }
    },
  }, '⏸️');
  let sendNow = false;
  const stop = () => { if (rec.state !== 'inactive') rec.stop(); };

  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    release();
    const blob = new Blob(chunks, { type: rec.mimeType.split(';')[0] });
    if (sendNow) { host.replaceChildren(); return onSend({ blob, duration: seconds, peaks: normalize(samples) }); }
    const url = URL.createObjectURL(blob);
    const done = () => { URL.revokeObjectURL(url); host.replaceChildren(); };
    host.replaceChildren(h('div.rec-bar', {},
      h('audio', { src: url, controls: true }),
      h('button.ghost', { type: 'button', onclick: done }, 'Batal'),
      h('button.primary', { type: 'button', onclick: () => { done(); onSend({ blob, duration: seconds, peaks: normalize(samples) }); } }, 'Kirim')));
  };
  host.replaceChildren(h('div.rec-bar', {},
    h('span.rec-dot'), timeEl, meter, pauseBtn,
    h('button.ghost', { type: 'button', onclick: exit }, 'Batal'),
    h('button.ghost', { type: 'button', onclick: stop }, 'Dengar'),
    h('button.primary', { type: 'button', onclick: () => { sendNow = true; stop(); } }, 'Kirim')));
  rec.start(250);
}

let playing = null;

export function voicePlayer(v) {
  let audio = null, speed = 1;
  const bars = (v.peaks || []).map((p) => h('i', { style: `height:${Math.round(p * 100)}%` }));
  const time = h('span.v-time', {}, fmtDur(v.duration || 0));
  const playBtn = h('button.v-play', { type: 'button', onclick: () => run(toggle) }, '▶');
  const speedBtn = h('button.v-speed', {
    type: 'button',
    onclick: () => { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; speedBtn.textContent = `${speed}×`; if (audio) audio.playbackRate = speed; },
  }, '1×');
  const wave = h('div.wave', {
    onclick: (e) => {
      if (!audio) return;
      const r = wave.getBoundingClientRect();
      audio.currentTime = ((e.clientX - r.left) / r.width) * (v.duration || 0);
    },
  }, bars);

  async function toggle() {
    if (!audio) {
      playBtn.textContent = '…';
      try {
        const blob = await download(v.driveId, v.mime);
        audio = new Audio(URL.createObjectURL(blob));
      } catch (e) { playBtn.textContent = '▶'; throw e; }
      audio.onpause = () => { playBtn.textContent = '▶'; };
      audio.onplay = () => { playBtn.textContent = '❚❚'; };
      audio.ontimeupdate = () => {
        const done = (audio.currentTime / (v.duration || 1)) * bars.length;
        bars.forEach((b, i) => b.classList.toggle('on', i < done));
        time.textContent = fmtDur(audio.currentTime);
      };
    }
    audio.playbackRate = speed;
    if (audio.paused) { if (playing !== audio) playing?.pause(); playing = audio; await audio.play(); }
    else audio.pause();
  }
  return h('div.voice', {}, playBtn, wave, time, speedBtn);
}
