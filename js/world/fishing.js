// Mancing: daftar ikan, peluang, musim, mutasi, dan gambar ikannya (3D dan kartu).
import { rgb, BALL, CONE } from './engine.js';

// [id, nama, peluang "1 dari", harga, bentuk, warna]
export const FISH = [
  ['sarden', 'Sarden', 2, 4, 'fish', '#93c5fd'], ['nila', 'Ikan Nila', 3, 6, 'fish', '#94a3b8'],
  ['badut', 'Ikan Badut', 6, 10, 'fish', '#fb923c'], ['udang', 'Udang', 9, 12, 'shrimp', '#fb7185'],
  ['buntal', 'Ikan Buntal', 12, 16, 'puffer', '#facc15'], ['kepiting', 'Kepiting', 18, 20, 'crab', '#ef4444'],
  ['cumi', 'Cumi-cumi', 30, 28, 'squid', '#f9a8d4'], ['gurita', 'Gurita', 60, 45, 'octopus', '#a855f7'],
  ['pari', 'Ikan Pari', 120, 80, 'ray', '#64748b'], ['hiu', 'Hiu', 250, 140, 'shark', '#7c8aa0'],
  ['penyu', 'Penyu', 500, 220, 'turtle', '#22c55e'], ['todak', 'Ikan Todak', 1200, 400, 'sword', '#2563eb'],
  ['lumba', 'Lumba-lumba', 3000, 700, 'shark', '#38bdf8'], ['hiupaus', 'Hiu Paus', 10000, 1200, 'whale', '#475569'],
  ['paus', 'Paus Biru', 40000, 2000, 'whale', '#3b82f6'], ['duyung', 'Ikan Duyung Emas', 200000, 4000, 'fish', '#fbbf24'],
  ['kraken', 'Kraken', 1000000, 7000, 'octopus', '#be123c'], ['naga', 'Naga Laut Cinta', 4958507, 9999, 'dragon', '#ec4899'],
].map(([id, name, odds, price, shape, color]) => ({ id, name, odds, price, shape, color }));

// musim di dalam game berganti tiap 30 menit
const SEASONS = [['❄️ Musim Dingin', 'beku'], ['🌸 Musim Semi', 'mekar'], ['☀️ Musim Panas', 'bara'], ['🍂 Musim Gugur', 'gugur']];
export const season = (now = Date.now()) => {
  const [name, mut] = SEASONS[Math.floor(now / 1800000) % 4];
  return { name, mut, left: Math.ceil((1800000 - (now % 1800000)) / 60000) };
};
// kali harga
export const MUTS = {
  beku: ['Beku', 3, '#bae6fd', '❄️'], mekar: ['Mekar', 2.5, '#f9a8d4', '🌸'], bara: ['Membara', 3, '#f97316', '🔥'], gugur: ['Gugur', 2.5, '#d97706', '🍂'],
  raksasa: ['Raksasa', 2, null, '💪'], cahaya: ['Bercahaya', 2, '#a7f3d0', '✨'], pelangi: ['Pelangi', 6, '#f472b6', '🌈'],
};

export const powerName = (p) => (p > .93 ? 'SEMPURNA! ✨' : p > .72 ? 'Hebat!' : p > .4 ? 'Bagus' : 'Biasa');

// power 0..1 hanya menambah hoki sedikit: lemparan lemah tetap bisa dapat ikan langka
export function rollFish(power, night, now = Date.now(), random = Math.random) {
  const luck = 1 + power * 1.5;
  let fish = null;
  for (let i = FISH.length - 1; i > 1 && !fish; i--) if (random() < luck / FISH[i].odds) fish = FISH[i];
  fish ||= FISH[random() < .6 ? 0 : 1];
  const muts = [];
  if (random() < .01) muts.push('pelangi');
  else if (random() < .25) muts.push(season(now).mut);
  if (random() < .06) muts.push('raksasa');
  if (night && random() < .15) muts.push('cahaya');
  const price = Math.round(muts.reduce((n, m) => n * MUTS[m][1], fish.price));
  const kg = +(Math.min(9000, fish.price * .08 + .1) * (.6 + random() * .8) * (muts.includes('raksasa') ? 3 : 1)).toFixed(1);
  return { fish, muts, price, kg };
}
export const fishTitle = (fish, muts) => [fish.name, ...muts.map((m) => MUTS[m][0])].join(' ');

const bodyColor = (fish, muts) => (muts.map((m) => MUTS[m][2]).find(Boolean) || fish.color);
const RAINBOW = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];

// ---------- model 3D (kepala menghadap +x lokal) ----------
export function fishBoxes(id, muts, [x, y, z], r, time) {
  const fish = FISH.find((f) => f.id === id) || FISH[0];
  const k = (muts.includes('raksasa') ? 1.7 : 1) * (fish.odds > 5000 ? 1.5 : 1);
  const c = Math.cos(r), s = Math.sin(r), t = time / 1000, glow = muts.includes('cahaya') ? 1 : .25;
  const main = bodyColor(fish, muts), rainbow = muts.includes('pelangi');
  const list = [];
  const add = (dx, dy, dz, sx, sy, sz, hex, shape = BALL, g = glow) => list.push([x + (dx * c + dz * s) * k, y + dy * k, z + (-dx * s + dz * c) * k, sx * k, sy * k, sz * k, rgb(hex), r, shape, g]);
  const tint = (i) => (rainbow ? RAINBOW[(i + Math.floor(t * 6)) % 6] : main);
  const flip = Math.sin(t * 14) * .12;
  const eye = (dx, dy, dz) => add(dx, dy, dz, .09, .1, .07, '#1f1147', BALL, 0);
  if (fish.shape === 'octopus' || fish.shape === 'squid') {
    add(0, .12, 0, .55, fish.shape === 'squid' ? .85 : .6, .5, tint(0));
    for (let i = 0; i < 6; i++) for (let j = 1; j < 4; j++) add(Math.cos(i * 1.047) * (.14 + j * .09), -.12 - j * .14 + Math.sin(t * 8 + i + j) * .04, Math.sin(i * 1.047) * (.14 + j * .09), .12, .14, .12, tint(i));
    eye(.22, .14, .16); eye(.22, .14, -.16);
  } else if (fish.shape === 'crab') {
    add(0, 0, 0, .6, .34, .75, tint(0));
    for (const side of [-1, 1]) { add(.3, .12 + flip, side * .46, .26, .22, .2, tint(1)); for (let i = 0; i < 3; i++) add(-.2 + i * .2, -.2, side * .48, .08, .24, .08, tint(i + 2)); eye(.24, .26, side * .14); }
  } else if (fish.shape === 'turtle') {
    add(0, .05, 0, .8, .38, .68, tint(0)); add(.5, .04, 0, .28, .24, .24, '#86efac'); eye(.6, .08, .09);
    for (const i of [-.26, .26]) for (const j of [-.34, .34]) add(i, -.1 + flip, j, .3, .09, .18, '#86efac');
  } else if (fish.shape === 'ray') {
    add(0, 0, 0, .6, .16, .5, tint(0)); for (const side of [-1, 1]) add(-.04, flip, side * .4, .42, .09, .5, tint(1));
    for (let i = 1; i < 5; i++) add(-.3 - i * .14, 0, 0, .15, .06, .06, tint(i)); eye(.22, .09, .1); eye(.22, .09, -.1);
  } else if (fish.shape === 'dragon') {
    for (let i = 0; i < 9; i++) add(.5 - i * .2, Math.sin(t * 6 - i * .8) * .14, 0, .38 - i * .025, .36 - i * .025, .3 - i * .022, tint(i), BALL, .7);
    for (const side of [-.13, .13]) { add(.55, .3, side, .1, .28, .1, '#fde047', CONE, 1); add(.1, .08 + flip, side * 3, .3, .06, .4, '#f9a8d4'); }
    eye(.66, .06, .13); eye(.66, .06, -.13);
  } else {
    const long = fish.shape === 'sword' || fish.shape === 'shark' || fish.shape === 'whale', round = fish.shape === 'puffer';
    const w = round ? .62 : long ? 1.05 : .72, ht = round ? .6 : fish.shape === 'whale' ? .56 : .42;
    if (fish.shape === 'shrimp') for (let i = 0; i < 5; i++) add(.25 - i * .15, -i * i * .025, 0, .3 - i * .035, .26 - i * .03, .22, tint(i));
    else {
      add(0, 0, 0, w, ht, .32, tint(0));
      add(0, -ht * .18, 0, w * .8, ht * .5, .34, fish.shape === 'whale' || long ? '#e2e8f0' : tint(1));
      add(-w / 2 - .12, flip + .1, 0, .24, .2, .09, tint(2)); add(-w / 2 - .12, flip - .1, 0, .24, .2, .09, tint(3));
      add(-.04, ht / 2 + .08, 0, .26, long ? .3 : .18, .07, tint(4), CONE);
    }
    if (fish.id === 'badut') for (const i of [-.12, .14]) add(i, 0, 0, .09, ht * .98, .35, '#ffffff');
    if (fish.shape === 'sword') add(w / 2 + .3, .02, 0, .65, .05, .05, '#cbd5e1');
    if (round) for (let i = 0; i < 12; i++) add(Math.cos(i * .524) * .33, Math.sin(i * .524) * .32, 0, .1, .14, .08, '#a16207', CONE);
    eye(w * .3, ht * .12, .17); eye(w * .3, ht * .12, -.17);
  }
  // hiasan mutasi
  if (muts.includes('beku')) for (let i = 0; i < 7; i++) add(-.36 + i * .12, .28 + (i % 2) * .06, (i % 3 - 1) * .1, .11, .34, .11, '#e0f2fe', CONE, .8);
  if (muts.includes('bara')) for (let i = 0; i < 9; i++) { const p = (t * 2 + i / 9) % 1; add(-.45 + i * .11, .2 + p * .55, Math.sin(i * 2) * .12, .16 * (1 - p), .26 * (1 - p), .16 * (1 - p), p > .5 ? '#ef4444' : '#fde047', CONE, 1); }
  if (muts.includes('mekar')) for (let i = 0; i < 6; i++) { add(-.3 + i * .12, .27, (i % 2 ? .1 : -.1), .17, .09, .17, '#fbcfe8'); add(-.3 + i * .12, .32, (i % 2 ? .1 : -.1), .07, .07, .07, '#fde047', BALL, 1); }
  if (muts.includes('gugur')) for (let i = 0; i < 6; i++) { const p = (t + i / 6) % 1; add(Math.sin(i * 2.4) * .6, .5 - p, Math.cos(i * 2.4) * .4, .18, .04, .12, i % 2 ? '#d97706' : '#b91c1c'); }
  if (muts.includes('cahaya') || rainbow || fish.odds > 1000) for (let i = 0; i < 8; i++) add(Math.cos(i * .785 + t * 3) * .9, Math.sin(i * .785 + t * 3) * .55, 0, .07, .07, .07, '#fde047', BALL, 1);
  return list;
}

// ---------- gambar ikan untuk kartu hasil dan buku ikan ----------
export function fishSVG(fish, muts = [], hidden = false) {
  const rainbow = muts.includes('pelangi') && !hidden;
  const col = hidden ? '#4b4668' : rainbow ? 'url(#pl)' : bodyColor(fish, muts);
  const el = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
  const oval = (cx, cy, rx, ry, fill = col) => el('ellipse', { cx, cy, rx, ry, fill });
  const path = (d, fill = col) => el('path', { d, fill });
  const stroke = (d, w, color = col) => el('path', { d, fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' });
  const eye = (x, y) => oval(x, y, 4.5, 4.5, '#fff') + oval(x + 1, y, 2.4, 2.4, '#1f1147');
  let body = '';
  const s = fish.shape;
  if (s === 'octopus' || s === 'squid') {
    for (let i = 0; i < 6; i++) body += stroke(`M${44 + i * 6.5} 50 q${(i - 2.5) * 6} 16 ${(i - 2.5) * 9} 30`, 7);
    body += oval(60, 36, s === 'squid' ? 18 : 26, s === 'squid' ? 30 : 24) + eye(52, 40) + eye(68, 40);
  } else if (s === 'crab') {
    for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) body += stroke(`M${60 + k * 20} ${50 + i * 6} l${k * 20} ${8 + i * 3}`, 5); body += stroke(`M${60 + k * 22} 44 l${k * 16} -14`, 6) + oval(60 + k * 42, 26, 12, 9); }
    body += oval(60, 50, 30, 20) + eye(50, 40) + eye(70, 40);
  } else if (s === 'turtle') {
    body += oval(34, 70, 14, 6, '#86efac') + oval(76, 70, 14, 6, '#86efac') + oval(96, 46, 14, 11, '#86efac') + oval(56, 48, 38, 28) + oval(56, 46, 22, 16, '#ffffff22') + eye(100, 43);
  } else if (s === 'ray') {
    body += stroke('M28 48 L4 62', 4) + path('M24 48 Q58 2 74 30 L108 48 L74 66 Q58 94 24 48Z') + eye(86, 42);
  } else if (s === 'dragon') {
    body += stroke('M10 64 C28 20 44 86 64 52 S92 24 96 40', 18) + oval(96, 38, 18, 15) + path('M90 26 l-4 -20 l12 16z', '#fde047') + path('M102 25 l8 -18 l0 20z', '#fde047') + path('M44 46 l-6 -26 l22 18z', '#f9a8d4') + eye(102, 36);
  } else if (s === 'shrimp') {
    body += stroke('M88 36 C50 18 24 46 46 72', 20) + stroke('M92 34 q18 -20 24 -6', 2.5) + stroke('M92 38 q18 -4 24 10', 2.5) + path('M46 72 l18 4 l-10 12z') + eye(86, 32);
  } else {
    const rx = s === 'puffer' ? 30 : s === 'fish' ? 34 : 42, ry = s === 'puffer' ? 30 : s === 'whale' ? 28 : s === 'fish' ? 22 : 18;
    body += path(`M${62 - rx + 8} 48 L${62 - rx - 16} ${30} Q${62 - rx - 6} 48 ${62 - rx - 16} 66Z`) + path(`M52 ${48 - ry + 6} L60 ${48 - ry - (s === 'fish' ? 12 : 18)} L76 ${48 - ry + 6}Z`);
    if (s === 'puffer') for (let i = 0; i < 12; i++) body += path(`M${62 + Math.cos(i * .524 - .12) * 29} ${48 + Math.sin(i * .524 - .12) * 29} L${62 + Math.cos(i * .524) * 39} ${48 + Math.sin(i * .524) * 39} L${62 + Math.cos(i * .524 + .12) * 29} ${48 + Math.sin(i * .524 + .12) * 29}Z`);
    body += oval(62, 48, rx, ry);
    if (s !== 'fish' && s !== 'puffer') body += oval(66, 48 + ry * .42, rx * .72, ry * .42, '#e2e8f0');
    if (fish.id === 'badut' && !hidden) body += stroke('M50 29 q8 19 0 38', 7, '#fff') + stroke('M72 28 q8 20 0 40', 7, '#fff');
    if (s === 'sword') body += stroke('M100 46 L119 42', 3, '#cbd5e1');
    body += eye(62 + rx * .55, 44);
  }
  let extra = '';
  if (!hidden) {
    if (muts.includes('beku')) for (let i = 0; i < 6; i++) extra += path(`M${24 + i * 15} ${34 - (i % 2) * 8} l5 -20 l6 20z`, '#e0f2fe') + path(`M${30 + i * 14} ${64 + (i % 2) * 6} l3 14 l4 -14z`, '#bae6fd');
    if (muts.includes('bara')) for (let i = 0; i < 5; i++) extra += path(`M${24 + i * 17} 30 q-6 -12 6 -26 q-2 12 8 16 q4 8 -4 12z`, i % 2 ? '#fde047' : '#ef4444');
    if (muts.includes('mekar')) for (let i = 0; i < 5; i++) { const x = 26 + i * 17, y = 26 + (i % 2) * 9; for (let p = 0; p < 5; p++) extra += oval(x + Math.cos(p * 1.257) * 5, y + Math.sin(p * 1.257) * 5, 4, 4, '#fbcfe8'); extra += oval(x, y, 3, 3, '#fde047'); }
    if (muts.includes('gugur')) for (let i = 0; i < 6; i++) extra += el('ellipse', { cx: 16 + i * 19, cy: i % 2 ? 80 : 16, rx: 8, ry: 4, fill: i % 2 ? '#d97706' : '#b91c1c', transform: `rotate(${i * 40} ${16 + i * 19} ${i % 2 ? 80 : 16})` });
    if (muts.includes('cahaya') || fish.odds > 1000) for (let i = 0; i < 7; i++) extra += path(`M${10 + i * 17} ${i % 2 ? 12 : 82} l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z`, '#fde047');
  }
  const grad = rainbow ? `<defs><linearGradient id="pl">${RAINBOW.map((c, i) => `<stop offset="${i / 5}" stop-color="${c}"/>`).join('')}</linearGradient></defs>` : '';
  const size = muts.includes('raksasa') ? '' : ' transform="translate(9 7) scale(.85)"';
  return `<svg viewBox="0 0 122 96" xmlns="http://www.w3.org/2000/svg">${grad}<g${size}>${body}${extra}</g></svg>`;
}
