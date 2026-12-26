// Ngobrol di api unggun: suara langsung HP ke HP (WebRTC), perkenalannya lewat games/voice.
import { ref, setDoc, onSnapshot } from '../core/firebase.js';
import { ICE_SERVERS } from '../config/firebase-config.js';
import { h, toast } from '../core/utils.js';

export function startTalk(root, me, partner, caller, partnerName) {
  let stream, pc, off, stopped = false, paired = '';
  const nonce = Math.random().toString(36).slice(2);
  const doc = ref('games', 'voice');
  const save = (data) => setDoc(doc, data, { merge: true }).catch((e) => console.warn('voice:', e.message));
  const audio = h('audio', { autoplay: true });
  const text = h('span', {}, '🎙️ Menyalakan mic…');
  const mute = h('button', { hidden: true, onclick: () => {
    const track = stream.getAudioTracks()[0];
    track.enabled = !track.enabled;
    mute.textContent = track.enabled ? 'Bisukan' : 'Nyalakan';
    text.style.opacity = track.enabled ? 1 : .5;
  } }, 'Bisukan');
  const chip = h('div.w-talk', {}, text, mute, audio);
  root.append(chip);
  const status = (s) => { text.textContent = s; };
  const drop = () => { pc?.close(); pc = null; };

  function connect() {
    drop();
    const next = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    stream.getTracks().forEach((t) => next.addTrack(t, stream));
    next.ontrack = (e) => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
    next.onconnectionstatechange = () => {
      if (next.connectionState === 'connected') status(`🎙️ Ngobrol sama ${partnerName}`);
      if (next.connectionState === 'failed') status('🎙️ Suara gagal tersambung. Berdiri lalu duduk lagi.');
    };
    return (pc = next);
  }
  // tunggu alamat jaringan terkumpul (maks. 3 detik), lalu kirim sekali
  const gathered = (p) => new Promise((ok) => {
    if (p.iceGatheringState === 'complete') return ok();
    p.addEventListener('icegatheringstatechange', () => p.iceGatheringState === 'complete' && ok());
    setTimeout(ok, 3000);
  });

  async function update(data = {}) {
    const peer = data.join?.[partner];
    if (stopped) return;
    if (!peer) { drop(); paired = ''; return status(`🎙️ Mic nyala · menunggu ${partnerName} duduk`); }
    if (caller) {
      if (paired !== peer) {
        paired = peer; status('🎙️ Menyambungkan…');
        const p = connect();
        await p.setLocalDescription(await p.createOffer());
        await gathered(p);
        if (p === pc) save({ offer: { from: nonce, to: peer, sdp: p.localDescription.sdp } });
      } else if (data.answer?.to === nonce && data.answer.from === peer && pc?.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription({ type: 'answer', sdp: data.answer.sdp });
      }
    } else if (data.offer?.to === nonce && data.offer.from === peer && paired !== peer) {
      paired = peer; status('🎙️ Menyambungkan…');
      const p = connect();
      await p.setRemoteDescription({ type: 'offer', sdp: data.offer.sdp });
      await p.setLocalDescription(await p.createAnswer());
      await gathered(p);
      if (p === pc) save({ answer: { from: nonce, to: peer, sdp: p.localDescription.sdp } });
    }
  }

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      status('🎙️ Mic tidak diizinkan');
      return toast('Izinkan mikrofon dulu untuk ngobrol.', 'error');
    }
    if (stopped) return stream.getTracks().forEach((t) => t.stop());
    mute.hidden = false;
    await save({ join: { [me]: nonce } });
    off = onSnapshot(doc, (s) => { update(s.data()).catch((e) => console.warn('voice:', e.message)); });
  })();

  return function stop() {
    stopped = true;
    off?.();
    drop();
    stream?.getTracks().forEach((t) => t.stop());
    chip.remove();
    save({ join: { [me]: null } });
  };
}
