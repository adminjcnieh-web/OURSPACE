// Suara Pulau Cinta, dibuat langsung di HP (tanpa file, tidak makan kuota).
let ac = null, master, noise, loops = {}, timers = {};
let on = true;
try { on = localStorage.getItem('pulau-suara') !== 'off'; } catch { /* tidak apa-apa */ }
const volume = () => (on && !document.hidden ? .9 : 0);

function start() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  ac = new Ctx(); master = ac.createGain(); master.gain.value = volume(); master.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (const [name, type, freq, q] of [['ombak', 'lowpass', 500, .6], ['air', 'bandpass', 1100, .5], ['angin', 'lowpass', 260, .5]]) {
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    src.buffer = noise; src.loop = true; filter.type = type; filter.frequency.value = freq; filter.Q.value = q; gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master); src.start(0, Math.random());
    loops[name] = gain;
  }
  return true;
}
function tone(freq, dur = .12, { type = 'sine', vol = .12, to = freq, at = 0 } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
}
function hiss(dur, freq, vol, at = 0, type = 'bandpass') {
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + .02);
}
const notes = (list, gap = .11, opt = {}) => list.forEach((f, i) => tone(f, .22, { at: i * gap, type: 'triangle', ...opt }));

const FX = {
  gelembung: () => [0, .09, .2].forEach((at) => tone(280 + Math.random() * 220, .1, { to: 900, vol: .07, at: at + Math.random() * .04 })),
  lumba: () => [0, .16, .3].forEach((at) => tone(1500, .13, { to: 3100, vol: .06, at })),
  klik: () => tone(620, .07, { to: 900, vol: .07 }),
  langkah: () => hiss(.07, 380 + Math.random() * 160, .09, 0, 'lowpass'),
  kayu: () => tone(150 + Math.random() * 30, .07, { to: 90, type: 'triangle', vol: .12 }),
  lompat: () => tone(280, .2, { to: 640, vol: .1 }),
  lempar: () => { hiss(.35, 2200, .12); tone(700, .3, { to: 240, vol: .06 }); },
  cebur: () => { hiss(.45, 900, .28, 0, 'lowpass'); tone(320, .18, { to: 90, vol: .12 }); },
  gigit: () => notes([988, 1319, 988, 1319], .09, { vol: .16 }),
  ikan: () => notes([523, 659, 784, 1047]),
  langka: () => notes([523, 659, 784, 1047, 784, 1047, 1319, 1568], .1, { vol: .16 }),
  lepas: () => notes([330, 262], .16),
  koin: () => notes([988, 1319], .07, { type: 'square', vol: .05 }),
  hadiah: () => notes([659, 831, 988, 1319, 988, 1319], .13),
  pesan: () => notes([784, 1175], .09, { type: 'sine' }),
  peluk: () => notes([440, 554, 659, 880], .14, { type: 'sine' }),
  makan: () => [0, .14, .28].forEach((at) => hiss(.08, 1500, .14, at)),
  naik: () => notes([392, 523, 659], .1),
  tabrak: () => { hiss(.25, 300, .3, 0, 'lowpass'); tone(160, .2, { to: 50, type: 'square', vol: .08 }); },
};
export function sfx(name) { if (on && start()) FX[name]?.(); }

// musik pendek buatan sendiri untuk komidi putar dan cangkir
const TUNE = [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 784, 659, 587, 523, 392];
const due = (key, seconds) => {
  const now = ac.currentTime;
  if (now < (timers[key] || 0)) return false;
  timers[key] = now + seconds;
  return true;
};
let beat = 0;
// dipanggil tiap frame: seberapa dekat ke laut, air terjun, api, dan sedang apa
export function ambience({ sea = 0, fall = 0, high = 0, fire = 0, night = false, ride = false, quiet = false, deep = false }) {
  if (!on || !ac || ac.state !== 'running') return;
  master.gain.setTargetAtTime(volume() * (quiet ? .25 : 1), ac.currentTime, .2);
  if (deep) { // gemuruh dalam laut + gelembung sesekali
    loops.ombak.gain.setTargetAtTime(.2 + .05 * Math.sin(ac.currentTime * .5), ac.currentTime, .4);
    loops.angin.gain.setTargetAtTime(.1, ac.currentTime, .4); loops.air.gain.setTargetAtTime(0, ac.currentTime, .2);
    if (due('blub', .8 + Math.random() * 2.5)) tone(180 + Math.random() * 260, .12, { to: 700, vol: .04 });
    if (due('paus', 14 + Math.random() * 12)) tone(130, 2.4, { to: 280, vol: .05 });
    return;
  }
  loops.ombak.gain.setTargetAtTime(sea * (.14 + .1 * Math.sin(ac.currentTime * .9)), ac.currentTime, .25);
  loops.air.gain.setTargetAtTime(fall * .3, ac.currentTime, .25);
  loops.angin.gain.setTargetAtTime(.02 + high * .12, ac.currentTime, .4);
  if (fire > 0 && due('api', .06 + Math.random() * .22)) hiss(.04, 1200 + Math.random() * 2600, .12 * fire);
  if (night && due('jangkrik', .9 + Math.random())) [0, .07, .14].forEach((at) => tone(4300, .045, { vol: .018, at }));
  if (!night && due('burung', 2.5 + Math.random() * 4)) {
    const f = 2000 + Math.random() * 1200;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(f, .09, { to: f * 1.35, vol: .035, at: i * .13 });
  }
  if (ride && due('musik', .27)) tone(TUNE[beat++ % TUNE.length], .25, { type: 'triangle', vol: .08 });
}
// deru mesin buggy
let motor = null;
export function engineSound(speed) {
  if (speed === null) { motor?.o.stop(); motor = null; return; }
  if (!on || !start()) return;
  if (!motor) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
    o.connect(f).connect(g).connect(master); o.start();
    motor = { o, g };
  }
  motor.o.frequency.setTargetAtTime(48 + speed * 3.4, ac.currentTime, .08);
  motor.g.gain.setTargetAtTime(speed > .5 ? .06 : .02, ac.currentTime, .1);
}
export const soundOn = () => on;
export function toggleSound() {
  on = !on;
  try { localStorage.setItem('pulau-suara', on ? 'on' : 'off'); } catch { /* tidak apa-apa */ }
  if (start()) master.gain.value = volume();
  return on;
}
export const soundStart = () => { if (on) start(); };
export function soundStop() {
  engineSound(null);
  if (ac) for (const g of Object.values(loops)) g.gain.value = 0;
  ac?.suspend();
}
document.addEventListener('visibilitychange', () => { if (ac) master.gain.value = volume(); });
