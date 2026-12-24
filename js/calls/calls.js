// Panggilan suara & video WebRTC, signaling lewat Firestore.
import {
  col, ref, doc, addDoc, setDoc, updateDoc, getDoc, onSnapshot, query, where, orderBy, limit, collection,
  serverTimestamp, runTransaction, db,
} from '../core/firebase.js';
import { ICE_SERVERS } from '../config/firebase-config.js';
import { h, run, toast, avatar, fmtDate, fmtTime, fmtDur, toDate } from '../core/utils.js';
import { S, on, track } from '../core/state.js';
import { showLocalNotification, sendPush } from '../notifications/notifications.js';

let active = null; // {id, pc, stream, unsubs, ui}
const handled = new Set();

export function initCalls(historyRoot) {
  on('call', (type) => run(() => startCall(type)));
  track(onSnapshot(query(col('calls'), where('status', '==', 'ringing')), (s) => {
    s.docs.forEach((d) => {
      const c = d.data({ serverTimestamps: 'estimate' });
      if (c.from !== S.user.uid && !handled.has(d.id) && !active && Date.now() - toDate(c.createdAt) < 60000) {
        handled.add(d.id);
        incoming(d.id, c);
      }
    });
  }));
  track(onSnapshot(query(col('calls'), orderBy('createdAt', 'desc'), limit(50)), (s) => {
    const rows = s.docs.map((d) => d.data({ serverTimestamps: 'estimate' }));
    historyRoot.replaceChildren(
      h('header.page-head', {}, h('h2', {}, 'Panggilan'),
        h('div.row', {},
          h('button.primary', { onclick: () => run(() => startCall('voice')) }, '📞 Suara'),
          h('button.primary', { onclick: () => run(() => startCall('video')) }, '📹 Video'))),
      h('div.scroll', {}, rows.length ? rows.map((c) => {
        const out = c.from === S.user.uid;
        const dur = c.answeredAt && c.endedAt ? fmtDur(Math.max(0, (toDate(c.endedAt) - toDate(c.answeredAt)) / 1000)) : null;
        const label = dur || { missed: 'Tak terjawab', rejected: 'Ditolak', ringing: 'Berdering', accepted: 'Berlangsung', ended: 'Dibatalkan' }[c.status];
        return h('div.card.line', {}, h('span', {}, c.type === 'video' ? '📹' : '📞'),
          h('div', {}, h('b', {}, out ? 'Keluar' : 'Masuk'), h('small', {}, `${fmtDate(c.createdAt)} ${fmtTime(c.createdAt)}`)),
          h('span.muted', {}, label));
      }) : h('div.empty', {}, 'Belum ada riwayat panggilan.')));
  }));
  addEventListener('pagehide', () => { if (active) hangup(); });
}

const media = (type) => {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Perangkat ini tidak mendukung panggilan.');
  return navigator.mediaDevices.getUserMedia({ audio: true, video: type === 'video' ? { facingMode: 'user' } : false })
    .catch(() => { throw new Error('Izin mikrofon/kamera ditolak.'); });
};

function callUI(type) {
  const remote = h('video.remote', { autoplay: true, playsInline: true });
  const local = h('video.local', { autoplay: true, playsInline: true, muted: true });
  const status = h('p', {}, 'Memanggil…');
  const toggle = (kind, btn, onIcon, offIcon) => {
    const t = active?.stream.getTracks().find((x) => x.kind === kind);
    if (!t) return;
    t.enabled = !t.enabled;
    btn.textContent = t.enabled ? onIcon : offIcon;
    btn.classList.toggle('off', !t.enabled);
  };
  const mute = h('button', { onclick: () => toggle('audio', mute, '🎙️', '🔇'), 'aria-label': 'Bisukan' }, '🎙️');
  const cam = h('button', { onclick: () => toggle('video', cam, '📹', '🚫'), 'aria-label': 'Kamera' }, '📹');
  const root = h('div.call', { class: type },
    remote, local,
    h('div.call-info', {}, avatar(S.partner, 'big'), h('h2', {}, S.partner?.name || ''), status),
    h('div.call-controls', {}, mute, type === 'video' && cam,
      h('button.hang', { onclick: () => run(hangup), 'aria-label': 'Akhiri' }, '✕')));
  document.body.append(root);
  return { root, remote, local, status };
}

async function setup(id, type, stream, mine, theirs) {
  const ui = callUI(type);
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  active = { id, pc, stream, ui, unsubs: [], answered: false };
  ui.local.srcObject = stream;
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  pc.ontrack = (e) => { ui.remote.srcObject = e.streams[0]; ui.remote.play().catch(() => {}); };
  const callDoc = ref('calls', id);
  pc.onicecandidate = (e) => e.candidate && addDoc(collection(callDoc, mine), { ...e.candidate.toJSON(), from: S.user.uid }).catch(console.error);
  pc.onconnectionstatechange = () => {
    if (active?.pc !== pc) return;
    if (pc.connectionState === 'connected') {
      const start = Date.now();
      ui.root.classList.add('connected');
      clearInterval(active.timer);
      active.timer = setInterval(() => { ui.status.textContent = fmtDur((Date.now() - start) / 1000); }, 1000);
    }
    if (pc.connectionState === 'disconnected') ui.status.textContent = 'Menyambung ulang…';
    if (pc.connectionState === 'failed') { toast('Koneksi gagal. Jaringan ini mungkin memerlukan server TURN.', 'error'); run(hangup); }
  };
  const queue = [];
  const addRemote = (c) => pc.addIceCandidate(c).catch(console.warn);
  active.flush = () => queue.splice(0).forEach(addRemote);
  active.unsubs.push(onSnapshot(collection(callDoc, theirs), (s) => s.docChanges().forEach((ch) => {
    if (ch.type !== 'added') return;
    const { from, ...c } = ch.doc.data();
    pc.remoteDescription ? addRemote(c) : queue.push(c);
  })));
  return pc;
}

async function startCall(type) {
  if (active) return toast('Sedang dalam panggilan.');
  const stream = await media(type);
  const callDoc = doc(col('calls'));
  try {
    const pc = await setup(callDoc.id, type, stream, 'callerCandidates', 'calleeCandidates');
    const offer = await pc.createOffer();
    // offer ditulis bersamaan dengan dokumen, sebelum kandidat ICE mulai dikirim
    await setDoc(callDoc, { from: S.user.uid, type, status: 'ringing', offer: { type: offer.type, sdp: offer.sdp }, createdAt: serverTimestamp() });
    await pc.setLocalDescription(offer);
    sendPush(type === 'video' ? 'videocall' : 'call');
    active.unsubs.push(onSnapshot(callDoc, async (s) => {
      const c = s.data();
      if (!c || active?.id !== callDoc.id) return;
      if (c.answer && !pc.currentRemoteDescription) {
        active.answered = true;
        await pc.setRemoteDescription(c.answer);
        active.flush();
        active.ui.status.textContent = 'Menyambungkan…';
      }
      if (['rejected', 'ended'].includes(c.status)) { toast(c.status === 'rejected' ? 'Panggilan ditolak.' : 'Panggilan berakhir.'); cleanup(); }
    }));
    setTimeout(() => { if (active?.id === callDoc.id && !active.answered) run(() => hangup('missed')); }, 45000);
  } catch (e) {
    cleanup();
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
}

function incoming(id, c) {
  showLocalNotification(S.partner?.name || 'OURSPACE', c.type === 'video' ? 'Panggilan video masuk' : 'Panggilan suara masuk', 'call');
  navigator.vibrate?.([400, 200, 400, 200, 400]);
  let unsub;
  const close = () => { unsub?.(); box.remove(); navigator.vibrate?.(0); };
  const box = h('div.call.incoming', {},
    h('div.call-info', {}, avatar(S.partner, 'big'), h('h2', {}, S.partner?.name || ''),
      h('p', {}, c.type === 'video' ? 'Panggilan video masuk…' : 'Panggilan suara masuk…')),
    h('div.call-controls', {},
      h('button.hang', { onclick: () => { close(); run(() => updateDoc(ref('calls', id), { status: 'rejected', endedAt: serverTimestamp() })); } }, '✕'),
      h('button.accept', { onclick: () => { close(); run(() => accept(id, c.type)); } }, '✓')));
  document.body.append(box);
  unsub = onSnapshot(ref('calls', id), (s) => { if (s.data()?.status !== 'ringing') close(); });
  setTimeout(() => box.isConnected && close(), 45000);
}

async function accept(id, type) {
  const callDoc = ref('calls', id);
  const stream = await media(type);
  try {
    // transaksi mencegah dua perangkat menjawab panggilan yang sama
    await runTransaction(db, async (tx) => {
      const s = await tx.get(callDoc);
      if (s.data()?.status !== 'ringing') throw new Error('Panggilan sudah berakhir atau dijawab di perangkat lain.');
      tx.update(callDoc, { status: 'accepted', answeredAt: serverTimestamp() });
    });
    const offer = (await getDoc(callDoc)).data().offer;
    if (!offer) throw new Error('Data panggilan belum siap, coba lagi.');
    const pc = await setup(id, type, stream, 'calleeCandidates', 'callerCandidates');
    active.answered = true;
    active.ui.status.textContent = 'Menyambungkan…';
    await pc.setRemoteDescription(offer);
    active.flush();
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await updateDoc(callDoc, { answer: { type: answer.type, sdp: answer.sdp } });
    active.unsubs.push(onSnapshot(callDoc, (s) => { if (s.data()?.status === 'ended' && active?.id === id) cleanup(); }));
  } catch (e) {
    cleanup();
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
}

async function hangup(status = 'ended') {
  if (!active) return;
  const { id, answered } = active;
  cleanup();
  await updateDoc(ref('calls', id), { status: answered ? 'ended' : status, endedAt: serverTimestamp() });
}

function cleanup() {
  if (!active) return;
  clearInterval(active.timer);
  active.unsubs.forEach((u) => u());
  active.stream.getTracks().forEach((t) => t.stop());
  active.pc.close();
  active.ui.root.remove();
  active = null;
}
