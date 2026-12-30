// Bentuk dunia: tanah, rumah, perabot, kebun, kolam, avatar.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';
import { ACTION_TIME } from './actions.js';

const box = (x, y, z, sx, sy, sz, hex, ry = 0, shape = CUBE, glow = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];
const ball = (x, y, z, sx, hex, sy = sx, sz = sx, glow = 0) => box(x, y, z, sx, sy, sz, hex, 0, BALL, glow);
const tube = (x, y, z, sx, sy, hex, sz = sx, glow = 0) => box(x, y, z, sx, sy, sz, hex, 0, TUBE, glow);
const cone = (x, y, z, sx, sy, hex, glow = 0) => box(x, y, z, sx, sy, sx, hex, 0, CONE, glow);

export const LIGHTS = {
  pagi: { css: 'linear-gradient(#a5b4fc, #fbcfe8 55%, #fed7aa)', fog: rgb('#fbcfe8'), sun: [.45, .34, .26], amb: [.68, .64, .7] },
  siang: { css: 'linear-gradient(#2563eb, #7dd3fc 60%, #e0f2fe)', fog: rgb('#bae6fd'), sun: [.42, .38, .28], amb: [.68, .71, .76] },
  sore: { css: 'linear-gradient(#4c1d95, #db2777 55%, #fdba74)', fog: rgb('#f9a8b8'), sun: [.55, .28, .18], amb: [.62, .5, .66] },
  malam: { css: 'linear-gradient(#050316, #1e1b4b 60%, #4c1d95)', fog: rgb('#2a2060'), sun: [.2, .24, .4], amb: [.42, .42, .68] },
};
export const phaseOf = (hour) => (hour >= 5 && hour < 10 ? 'pagi' : hour >= 10 && hour < 15 ? 'siang' : hour >= 15 && hour < 18 ? 'sore' : 'malam');
export const FOUNTAIN = [0, -8.5];

export const SPOTS = { shop: [-6, -4], pond: [6.5, 6], plots: [0, 1, 2, 3, 4, 5].map((i) => [4 + (i % 3) * 2.2, -6 + Math.floor(i / 3) * 2.4]) };
export const POND = { x: 7, z: 7.6, w: 6, d: 4 };

export const FURNITURE = {
  bed: ['🛏️ Kasur', 40], sofa: ['🛋️ Sofa', 35], table: ['🍰 Meja & kue', 25], lamp: ['💡 Lampu', 20],
  tv: ['📺 TV', 60], rug: ['🧶 Karpet', 20], plant: ['🪴 Tanaman', 15], heart: ['💗 Hiasan hati', 50],
};
const PIECES = {
  bed: [[-8, .3, -7, 2.2, .5, 3, '#f472b6'], [-8, .65, -8.1, 1.8, .25, .7, '#ffffff'], [-8, .7, -8.65, 2.2, 1, .2, '#8b5a2b']],
  sofa: [[-4.6, .35, -7.8, 2.6, .5, 1, '#7c3aed'], [-4.6, .9, -8.25, 2.6, .9, .3, '#8b5cf6'], [-5.8, .7, -7.8, .3, .7, 1, '#6d28d9'], [-3.4, .7, -7.8, .3, .7, 1, '#6d28d9']],
  table: [[-4.6, .75, -5.6, 1.6, .15, 1, '#b7791f'], [-4.6, .35, -5.6, .2, .7, .2, '#8b5a2b'], [-4.6, 1, -5.6, .6, .35, .6, '#fbcfe8'], [-4.6, 1.3, -5.6, .08, .25, .08, '#fde047']],
  lamp: [[-9, .9, -4.6, .1, 1.8, .1, '#4b5563'], [-9, 1.9, -4.6, .7, .5, .7, '#fde68a']],
  tv: [[-9.2, 1.4, -6, .15, 1.2, 2, '#111827'], [-9.1, 1.4, -6, .05, 1, 1.8, '#38bdf8'], [-9, .4, -6, .5, .6, 2.2, '#8b5a2b']],
  rug: [[-6, .07, -5.8, 3.4, .05, 2.4, '#fb7185'], [-6, .1, -5.8, 2.4, .04, 1.5, '#fecdd3']],
  plant: [[-2.8, .35, -8.2, .6, .6, .6, '#b45309'], [-2.8, 1.05, -8.2, .9, .9, .9, '#22c55e']],
  heart: [[-6.45, 2.1, -8.75, .6, .6, .1, '#ec4899'], [-5.75, 2.1, -8.75, .6, .6, .1, '#ec4899'], [-6.1, 1.7, -8.75, .7, .7, .1, '#ec4899']],
};

export function worldBoxes(state, time, night, sky) {
  const t = time / 1000;
  const list = [
    // kolam
    tube(POND.x, .02, POND.z, POND.w + .9, .08, '#e2e8f0', POND.d + .9), tube(POND.x, .08, POND.z, POND.w, .08, '#38bdf8', POND.d, .25),
    ball(POND.x + Math.sin(t * 1.1) * 1.8, .14, POND.z + .6, .55, '#fb923c', .14, .24),
    ball(POND.x + Math.cos(t * .8) * 1.4, .14, POND.z - .7, .45, '#f472b6', .12, .2),
    // air mancur
    tube(FOUNTAIN[0], .25, FOUNTAIN[1], 2.4, .5, '#e2e8f0'), tube(FOUNTAIN[0], .5, FOUNTAIN[1], 2, .08, '#38bdf8', 2, .3),
    tube(FOUNTAIN[0], 1, FOUNTAIN[1], .35, 1, '#cbd5e1'), tube(FOUNTAIN[0], 1.55, FOUNTAIN[1], 1, .18, '#e2e8f0'),
    // matahari / bulan
    ball(sky.x - 14, 13, sky.z - 26, 4, night ? '#fef9c3' : '#fde047', 4, 4, 1),
  ];
  for (let i = 0; i < 9; i++) { // jalan setapak
    list.push(tube(Math.sin(i * .9) * .35, .03, 7 - i * 1.55, 1.3, .05, '#f3dcb0'));
  }
  for (let i = 0; i < 12; i++) { // semburan air
    const p = (t * .9 + i / 12) % 1, a = i * 2.4;
    list.push(ball(FOUNTAIN[0] + Math.cos(a) * p * .9, 1.7 + p * 1.6 - p * p * 2.8, FOUNTAIN[1] + Math.sin(a) * p * .9, .13, '#bae6fd', .13, .13, .8));
  }
  for (let i = 0; i < 5; i++) { // awan
    const x = ((t * .5 + i * 9) % 44) - 22, z = -18 + (i % 3) * 3, y = 8 + (i % 2) * 2;
    list.push(ball(sky.x + x, y, sky.z + z, 3.2, '#ffffff', 1.4, 1.8, .55), ball(sky.x + x + 1.4, y + .2, sky.z + z, 2.2, '#ffffff', 1.3, 1.5, .55), ball(sky.x + x - 1.4, y, sky.z + z, 2, '#ffffff', 1, 1.4, .55));
  }
  for (let i = 0; i < 16; i++) { // kelopak sakura berguguran
    const p = (t * .12 + i * .137) % 1;
    list.push(box(-7 + (i % 5) * .7 + Math.sin(t + i) * .5 + p * 2, 3.6 * (1 - p), 4.5 + ((i * 3) % 7) * .4, .14, .03, .1, '#fbcfe8', t * 2 + i, CUBE, .5));
  }
  if (night) {
    for (let i = 0; i < 18; i++) list.push(ball(((i * 5.3) % 20) - 10 + Math.sin(t * .7 + i), .8 + Math.sin(t * 1.3 + i * 2) * .5 + .5, ((i * 7.1) % 20) - 10 + Math.cos(t * .5 + i), .11, '#fef08a', .11, .11, 1));
  } else {
    ['#f472b6', '#facc15', '#a78bfa', '#38bdf8'].forEach((color, i) => { // kupu-kupu
      const x = Math.sin(t * .4 + i * 2) * 7, z = Math.cos(t * .31 + i * 3) * 6, y = 1.6 + Math.sin(t * 3 + i) * .3, flap = .08 + Math.abs(Math.sin(t * 12 + i)) * .2;
      list.push(box(x - flap / 2, y, z, flap, .04, .24, color, .4), box(x + flap / 2, y, z, flap, .04, .24, color, -.4), ball(x, y, z, .08, '#1f2937', .08, .22));
    });
  }
  for (const [x, z] of [[-1.8, 4], [1.8, -.5], [-1.8, -5]]) { // lampu taman
    list.push(tube(x, .9, z, .12, 1.8, '#475569'), ball(x, 1.95, z, .4, night ? '#fde68a' : '#fff7ed', .4, .4, night ? 1 : .2));
    if (night) list.push(tube(x, .04, z, 1.8, .02, '#a3a35a'));
  }
  for (const [id, on] of Object.entries(state.furn || {})) if (on && PIECES[id]) PIECES[id].forEach((p) => list.push(box(...p)));
  SPOTS.plots.forEach(([x, z], i) => {
    const plot = state.plots?.[i];
    list.push(box(x, .1, z, 1.7, .2, 1.7, plot?.watered ? '#5b3a1e' : '#9a6b3f'));
    if (!plot) return;
    const grown = plot.watered ? Math.min(1, (Date.now() - plot.watered) / plot.wait) : 0;
    const color = ['#f472b6', '#facc15', '#a78bfa', '#ef4444', '#fbcfe8', '#ffffff', '#7c3aed'][plot.kind || 0];
    for (const [dx, dz] of [[-.4, -.4], [.4, .1], [-.2, .45]]) {
      const height = .2 + grown * .8;
      list.push(box(x + dx, .2 + height / 2, z + dz, .1, height, .1, '#16a34a'));
      if (grown >= 1) list.push(box(x + dx, .3 + height, z + dz, .38, .28, .38, color), box(x + dx, .47 + height, z + dz, .16, .08, .16, plot.kind === 1 ? '#78350f' : '#fff7ae'));
    }
  });
  for (const [x, z, s, pink] of [[-10, 2, 1], [-11.6, 4.5, 1.1, 1], [-6.5, 11, .9, 1], [8.5, -9, 1.2], [1.8, -11.5, 1], [11.5, 1, 1, 1], [-11.5, -4, 1.1], [1, 11.5, .9]]) {
    const [c1, c2] = pink ? ['#f472b6', '#f9a8d4'] : ['#16a34a', '#22c55e'];
    list.push(tube(x, .03, z, 2.2 * s, .03, '#2f9e5b'), tube(x, s * .8, z, .4 * s, 1.6 * s, '#8b5a2b'),
      ball(x, s * 2.1, z, 2 * s, c1, 1.7 * s, 2 * s), ball(x + .7 * s, s * 2.5, z + .2, 1.3 * s, c2), ball(x - .6 * s, s * 2.7, z - .1, 1.2 * s, c2), ball(x, s * 3.1, z, 1.1 * s, c1));
  }
  for (let i = 0; i < 26; i++) {
    const x = ((i * 7.3) % 20) - 10, z = ((i * 4.9) % 11) - 1;
    if (Math.abs(x) < 1.8 || x > 3 && (z < -2 || z > 5) || (x < -2 && z < -2)) continue;
    list.push(tube(x, .16, z, .07, .32, '#15803d'), ball(x, .37, z, .26, ['#f9a8d4', '#fde047', '#ffffff', '#c4b5fd'][i % 4], .18), ball(x, .44, z, .1, '#f59e0b'));
  }
  return list;
}

export const LOOKS = {
  shirt: ['#ec4899', '#3b82f6', '#22c55e', '#a855f7', '#f97316', '#111827', '#ffffff', '#f43f5e', '#06b6d4', '#eab308', '#10b981', '#6366f1', '#fb7185', '#78350f'],
  hair: ['#3b2314', '#111111', '#f59e0b', '#ef4444', '#8b5cf6', '#f9a8d4', '#ffffff', '#6b7280', '#0ea5e9', '#16a34a'],
  pants: ['#1e3a8a', '#374151', '#7c2d12', '#be185d', '#111827', '#065f46', '#78716c', '#9333ea'],
  hat: ['tidak', 'topi', 'mahkota', 'pita', 'kacamata', 'bando bunga', 'topi pantai', 'topi santa'],
};
export const lookNumber = (look, key, fallback) => LOOKS[key][look?.[key] ?? fallback] || LOOKS[key][0];
// geser terang/gelap warna hex, buat aksen kerah/manset biar baju gak polos rata
export const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16) || 0;
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(((n >> 16) & 255) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

export function avatarBoxes(a, look, second, time) {
  const t = time / 1000;
  const age = a.emote ? (Date.now() - a.emote.at) / 1000 : 99;
  const emote = a.emote && age < ACTION_TIME[a.emote.k] ? a.emote.k : '';
  const bend = emote === 'plant' ? .26 + Math.abs(Math.sin(age * 6)) * .12 : emote === 'harvest' && age < .9 ? .34 : 0;
  const reach = ['plant', 'water', 'fish', 'catch'].includes(emote) || bend > 0;
  const lift = emote === 'jump' && age < .8 ? Math.sin((age / .8) * Math.PI) * 2.3 : emote === 'dance' ? Math.abs(Math.sin(age * 9)) * .3 : 0;
  const r = a.r + (emote === 'dance' ? age * 7 : 0);
  const s = Math.sin(r), c = Math.cos(r);
  // langkah: fase mengikuti waktu, ayunan naik-turun halus saat mulai dan berhenti
  const stride = a.stride ?? (a.moving ? 1 : 0), phase = a.phase ?? time / 95;
  const step = Math.sin(phase) * .3 * stride, bob = Math.abs(Math.cos(phase)) * .08 * stride;
  const wave = emote === 'dance' ? .55 : emote === 'love' ? .35 : 0;
  const part = (dx, y, dz, sx, sy, sz, hex, shape = CUBE, glow = 0) => {
    if (reach && Math.abs(dx) > .45) { dz += .3; y += .08; dx *= .75; }
    if (emote === 'hug' && Math.abs(dx) > .45) { dz += .42; y += .12; dx *= .62; }
    if (emote === 'punch' && Math.abs(dx) > .45 && (dx > 0) === (age * 10 % 2 < 1)) { dz += .65; y += .3; dx *= .5; }
    if (y > .7) { y -= bend; dz += bend; }
    return box(a.x + dx * c + dz * s, y + lift + (y > .7 ? bob + Math.sin(t * 2.4) * .02 : 0), a.z - dx * s + dz * c, sx, sy, sz, hex, r, shape, glow);
  };
  const shirt = lookNumber(look, 'shirt', second ? 1 : 0), hair = lookNumber(look, 'hair', second ? 1 : 0), pants = lookNumber(look, 'pants', 0);
  const boy = !(look?.gender ?? (second ? 1 : 0));
  const skin = '#fcd5b5';
  const list = [
    tube(a.x, .09, a.z, 1.1 - lift * .4, .02, '#2f9e5b'),
    ...[-1, 1].flatMap((k) => { // kaki berlutut: pinggul -> lutut -> telapak, lengan berayun dari bahu
      const swing = step * -k, up = Math.max(0, Math.cos(phase) * -k) * .2 * stride, leg = boy ? pants : skin, w = boy ? .29 : .24;
      const limb = [0, 1, 2, 3, 4].map((i) => { const f = i / 4, bend = Math.sin(f * Math.PI) * (.05 + up * .7); return part(k * .18, .68 - f * (.56 - up), swing * f + bend, w - f * .03, .22, w - f * .03, leg, TUBE); });
      const arm = [0, 1, 2, 3].map((i) => { const f = i / 3; return part(k * (.45 + f * .05), 1.24 - f * .54 + wave, -swing * f * .95 + Math.max(0, -swing) * f * f * .25, .2 - f * .02, i ? .24 : .3, .21 - f * .02, shirt, i ? TUBE : BALL); });
      if (a.sitting) return arm.concat([part(k * .5, .62 + wave, -swing, .2, .2, .2, skin, BALL)]);
      return [...limb, part(k * .18, .08 + up, swing + .06, .34, .2, .5, '#ffffff', BALL), ...arm, part(k * .5, .62 + wave + Math.abs(swing) * .12, -swing * 1.05 + Math.max(0, -swing) * .3, .2, .2, .2, skin, BALL)];
    }),
    part(0, 1.8, 0, boy ? .86 : .9, .84, .84, skin, BALL),
    part(-.17, 1.76, .4, .13, boy ? .14 : .2, .08, '#1f1147', BALL), part(.17, 1.76, .4, .13, boy ? .14 : .2, .08, '#1f1147', BALL),
    part(-.145, 1.795, .445, .045, .05, .03, '#ffffff', BALL, 1), part(.195, 1.795, .445, .045, .05, .03, '#ffffff', BALL, 1),
    part(0, 1.55, .41, .18, .06, .06, '#be123c', BALL),
  ];
  const trim = shade(shirt, -45); // warna kerah/manset lebih gelap dikit, biar baju gak polos rata
  if (boy) list.push( // jaket terbuka, kaos putih, rambut jambul
    part(0, .98, 0, .78, .74, .48, shirt), part(0, 1.32, 0, .86, .26, .52, shirt, BALL), part(0, 1.4, 0, .9, .1, .56, trim, BALL),
    part(0, 1, .245, .24, .66, .02, '#ffffff'), part(0, .62, 0, .72, .14, .46, '#111827'),
    part(-.17, 1.9, .41, .2, .05, .05, hair), part(.17, 1.9, .41, .2, .05, .05, hair),
    part(0, 2.08, -.07, .94, .48, .88, hair, BALL), part(0, 1.84, -.24, .88, .6, .52, hair, BALL),
    part(.08, 2.27, .2, .62, .26, .44, hair, BALL), part(.22, 2.34, .28, .34, .2, .3, hair, BALL));
  else list.push( // gaun dan rambut panjang
    part(0, 1, 0, .66, .66, .5, shirt, TUBE), part(0, 1.3, 0, .68, .26, .5, shirt, BALL), part(0, 1.4, 0, .72, .09, .54, trim, BALL), part(0, .66, 0, 1.02, .46, .86, shirt, CONE), part(0, .28, 0, 1.08, .1, .92, trim, CONE),
    part(0, 2.01, -.09, 1.02, .66, .94, hair, BALL), part(0, 1.6, -.27, 1, 1.12, .52, hair, BALL),
    part(-.3, 1.6, .35, .16, .09, .08, '#fb7185', BALL), part(.3, 1.6, .35, .16, .09, .08, '#fb7185', BALL));
  const hat = LOOKS.hat[look?.hat || 0];
  if (hat === 'topi') list.push(part(0, 2.28, -.06, .86, .42, .82, '#2563eb', BALL), part(0, 2.2, .42, .56, .08, .42, '#1d4ed8', TUBE));
  if (hat === 'mahkota') list.push(part(0, 2.34, 0, .56, .18, .56, '#facc15', TUBE, .35), ...[[-.2, 0], [.2, 0], [0, .2], [0, -.2]].map(([x, z]) => part(x, 2.53, z, .18, .26, .18, '#facc15', CONE, .35)));
  if (hat === 'pita') list.push(part(.26, 2.3, .06, .34, .3, .18, '#f43f5e', BALL), part(.55, 2.3, .06, .3, .27, .16, '#fb7185', BALL), part(.4, 2.3, .14, .14, .14, .1, '#ffffff', BALL));
  if (hat === 'kacamata') list.push(part(-.17, 1.79, .46, .17, .13, .03, '#111827', BALL, .2), part(.17, 1.79, .46, .17, .13, .03, '#111827', BALL, .2), part(0, 1.79, .46, .08, .04, .03, '#111827'));
  if (hat === 'bando bunga') for (const [x, z] of [[-.3, .1], [0, .3], [.3, .1], [-.15, -.1], [.15, -.1]]) list.push(part(x, 2.25, z, .14, .14, .1, '#f472b6', BALL, .3), part(x, 2.27, z, .05, .05, .06, '#fde047', BALL));
  if (hat === 'topi pantai') list.push(part(0, 2.22, 0, 1.15, .07, 1.15, '#fde68a', TUBE), part(0, 2.36, -.04, .76, .34, .72, '#fef3c7', BALL), part(0, 2.26, 0, 1.17, .04, 1.17, '#f59e0b', TUBE));
  if (hat === 'topi santa') list.push(part(0, 2.22, -.02, .9, .4, .86, '#dc2626', CONE), part(0, 2.05, -.02, .94, .16, .9, '#ffffff', TUBE), part(.1, 2.58, .22, .2, .2, .2, '#ffffff', BALL));
  if (emote === 'love' || emote === 'hug') for (let i = 0; i < 6; i++) {
    const p = (age * .8 + i / 6) % 1;
    list.push(...heart(a.x + Math.sin(i * 2.1) * .7 * p, 2.5 + p * 1.6, a.z + Math.cos(i * 2.1) * .7 * p, .28 * (1 - p * .5)));
  }
  return list;
}

export const heart = (x, y, z, s) => [ball(x - s * .28, y + s * .18, z, s * .66, '#f43f5e', s * .66, s * .5, .7), ball(x + s * .28, y + s * .18, z, s * .66, '#f43f5e', s * .66, s * .5, .7),
  box(x, y - s * .2, z, s * 1.02, -s * .72, s * .46, '#f43f5e', 0, CONE, 1)];

// Pose duduk: kaki ditekuk ke depan, badan diturunkan ke tinggi dudukan.
export function sitBoxes(a, look, second, time, seat) {
  const all = avatarBoxes({ ...a, moving: false, emote: null, stride: 0, sitting: true }, look, second, time);
  const s = Math.sin(a.r), c = Math.cos(a.r), pants = lookNumber(look, 'pants', 0);
  const part = (dx, y, dz, sx, sy, sz, hex) => box(a.x + dx * c + dz * s, y, a.z - dx * s + dz * c, sx, sy, sz, hex, a.r);
  return [...all.slice(1).map((b) => [b[0], b[1] + seat - .62, ...b.slice(2)]),
    ...[-.2, .2].flatMap((dx) => [part(dx, seat, .34, .3, .24, .72, pants), part(dx, seat - .28, .68, .27, .5, .27, pants), part(dx, seat - .52, .78, .32, .18, .46, '#ffffff')])];
}
