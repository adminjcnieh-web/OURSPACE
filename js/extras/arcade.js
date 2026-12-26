// Balap mobil (kendali kiri/kanan) dan samsak "MANTAN".
import { ref, onSnapshot, setDoc } from '../core/firebase.js';
import { h, run } from '../core/utils.js';
import { S, nameOf, track } from '../core/state.js';

export function raceGame() {
  const canvas = h('canvas.race', { width: 300, height: 420 }), g = canvas.getContext('2d');
  const info = h('p.muted', {}, 'Tekan kiri atau kanan untuk pindah jalur. Jangan tabrakan!');
  const r = ref('games', 'race');
  let best = {}, lane = 1, x = 150, cars = [], score = 0, playing = false, last = 0, spawn = 0, road = 0;
  const LANES = [60, 150, 240];
  const board = () => `Rekor — Kamu ${best[S.user.uid] || 0} · ${nameOf(S.partnerId)} ${best[S.partnerId] || 0}`;
  const records = h('small.muted', {}, board());

  function car(cx, cy, color) {
    g.fillStyle = '#111';
    for (const [dx, dy] of [[-26, -26], [18, -26], [-26, 14], [18, 14]]) g.fillRect(cx + dx, cy + dy, 8, 18);
    g.fillStyle = color; g.beginPath(); g.roundRect(cx - 21, cy - 36, 42, 72, 12); g.fill();
    g.fillStyle = '#bae6fd'; g.fillRect(cx - 15, cy - 16, 30, 16);
    g.fillStyle = '#fff8'; g.fillRect(cx - 15, cy + 10, 30, 10);
  }
  function paint() {
    g.fillStyle = '#4ade80'; g.fillRect(0, 0, 300, 420);
    g.fillStyle = '#475569'; g.fillRect(15, 0, 270, 420);
    g.fillStyle = '#fff';
    for (let y = -40 + (road % 40); y < 420; y += 40) for (const lx of [105, 195]) g.fillRect(lx - 2, y, 4, 22);
    cars.forEach((c) => car(LANES[c.lane], c.y, c.color));
    car(x, 360, '#ec4899');
    g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText(`⭐ ${score}`, 24, 30);
  }
  function loop(now) {
    if (!playing) return;
    if (!canvas.isConnected) { playing = false; start.hidden = false; return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const speed = 150 + Math.min(220, score * 6);
    road += speed * dt; spawn -= speed * dt;
    if (spawn <= 0) { cars.push({ lane: Math.floor(Math.random() * 3), y: -40, color: ['#facc15', '#38bdf8', '#a78bfa', '#fb923c'][score % 4] }); spawn = 190; }
    cars.forEach((c) => { c.y += speed * dt; });
    x += (LANES[lane] - x) * Math.min(1, dt * 14);
    score += cars.filter((c) => c.y > 440).length;
    cars = cars.filter((c) => c.y <= 440);
    paint();
    if (cars.some((c) => Math.abs(c.y - 360) < 66 && Math.abs(LANES[c.lane] - x) < 40)) return crash();
    requestAnimationFrame(loop);
  }
  function crash() {
    playing = false;
    navigator.vibrate?.(200);
    info.textContent = `💥 Nabrak! Skormu ${score}`;
    start.hidden = false; start.textContent = 'Main lagi';
    if (score > (best[S.user.uid] || 0)) run(() => setDoc(r, { best: { [S.user.uid]: score } }, { merge: true }));
  }
  const start = h('button.primary', { onclick: () => {
    cars = []; score = 0; lane = 1; x = 150; spawn = 0; playing = true; start.hidden = true;
    info.textContent = 'Gas! 🏎️';
    canvas.scrollIntoView({ block: 'center' });
    last = performance.now(); requestAnimationFrame(loop);
  } }, '🏁 Mulai');
  const steer = (d) => (e) => { e.preventDefault(); lane = Math.max(0, Math.min(2, lane + d)); };
  canvas.onpointerdown = (e) => steer(e.offsetX < canvas.clientWidth / 2 ? -1 : 1)(e);
  track(onSnapshot(r, (s) => { best = s.data()?.best || {}; records.textContent = board(); }));
  paint();
  return h('div.card', {}, h('h4', {}, '🏎️ Balap Mobil'), info, canvas,
    h('div.race-pad', {}, h('button.ghost', { onpointerdown: steer(-1) }, '◀'), h('button.ghost', { onpointerdown: steer(1) }, '▶')), start, records);
}

export function punchGame() {
  const r = ref('games', 'punch');
  let total = 0, mine = 0;
  const count = h('p.muted', {}, 'Pukul sepuasnya!');
  const words = ['BUGH!', 'DUAR!', 'PLAK!', 'Aduh!', 'Ampun!', 'JEDER!'];
  const bag = h('button.bag', { 'aria-label': 'Pukul samsak', onclick: () => {
    mine++; show();
    navigator.vibrate?.(40);
    const side = mine % 2 ? 1 : -1;
    bag.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${side * 16}deg)` }, { transform: `rotate(${-side * 8}deg)` }, { transform: 'rotate(0)' }], { duration: 450 });
    const pop = h('i.pow', { style: `left:${20 + Math.random() * 60}%;top:${25 + Math.random() * 40}%` }, `🥊 ${words[Math.floor(Math.random() * words.length)]}`);
    stage.append(pop); setTimeout(() => pop.remove(), 600);
    clearTimeout(save); save = setTimeout(flush, 1500);
  } }, h('span', {}, 'MANTAN'), h('b', {}, '😵'));
  const stage = h('div.punch-stage', {}, bag);
  let save, sent = 0;
  const flush = () => { const add = mine - sent; sent = mine; if (add) run(() => setDoc(r, { total: total + add }, { merge: true })); };
  const show = () => { count.textContent = `Pukulanmu: ${mine} · total berdua: ${total + mine - sent}`; };
  track(onSnapshot(r, (s) => { total = s.data()?.total || 0; show(); }));
  return h('div.card', {}, h('h4', {}, '🥊 Samsak Mantan'), count, stage);
}
