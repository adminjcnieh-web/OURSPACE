// Animasi renang: badan bisa rebahan/tegak/miring, lengan dua ruas mengayuh, kaki berombak dengan sirip lentur.
import { rgb, CUBE, BALL, TUBE } from './engine.js';

const mm = (a, b) => { const o = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
export const Ry = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
export const Rx = (a) => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)]; // a positif: ujung depan naik
export const Rz = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
export const orient = (yaw, pitch = 0, roll = 0) => mm(mm(Ry(yaw), Rx(pitch)), Rz(roll));
const I = Ry(0);

// kerangka: semua titik ditulis relatif terhadap pusat, lalu diputar bersama
export function rig(list, x, y, z, m) {
  const at = (p) => [x + m[0] * p[0] + m[3] * p[1] + m[6] * p[2], y + m[1] * p[0] + m[4] * p[1] + m[7] * p[2], z + m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
  const put = (p, sx, sy, sz, hex, shape = BALL, glow = 0, local = I) => { const w = at(p); list.push([w[0], w[1], w[2], sx, sy, sz, rgb(hex), 0, shape, glow, 0, mm(m, local)]); };
  const bone = (a, b, thick, hex) => { // tabung dari titik a ke b
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || .001, v = d.map((n) => n / len);
    const ref = Math.abs(v[2]) > .9 ? [0, 1, 0] : [0, 0, 1];
    let u = [v[1] * ref[2] - v[2] * ref[1], v[2] * ref[0] - v[0] * ref[2], v[0] * ref[1] - v[1] * ref[0]];
    const l = Math.hypot(...u); u = u.map((n) => n / l);
    const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    put([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], thick, len, thick, hex, TUBE, 0, [...u, ...v, ...w]);
  };
  return { at, put, bone };
}

const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// satu kayuhan: meluncur (tangan lurus ke depan) -> buka -> dorong ke belakang -> tarik ke dada
// [waktu, siku, tangan] untuk sisi kanan
const STROKE = [
  [0, [.3, -.04, 1.06], [.13, -.06, 1.55]],
  [.24, [.34, -.04, 1.04], [.2, -.08, 1.54]],
  [.46, [.82, -.14, .72], [1.18, -.3, 1.02]],
  [.66, [.82, -.22, .22], [.86, -.42, -.18]],
  [.84, [.6, -.34, .28], [.22, -.42, .7]],
];
function stroke(p) {
  let i = STROKE.length - 1;
  while (STROKE[i][0] > p) i--;
  const a = STROKE[i], b = STROKE[(i + 1) % STROKE.length], end = i === STROKE.length - 1 ? 1 : b[0];
  const k = (p - a[0]) / (end - a[0]), e = k * k * (3 - 2 * k);
  return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
}

// s: {x,y,z,yaw,pitch,roll,amp(0 diam..1 renang),phase(0..1),kick}; pose: '', 'hug', 'ride'
export function swimmer(list, s, look, time, pose = '') {
  const t = time / 1000, amp = s.amp, w = s.kick, skin = '#fcd5b5', { shirt, hair, boy } = look;
  const wave = Math.sin(s.phase * Math.PI * 2);
  const m = orient(s.yaw, s.pitch + wave * .07 * amp, s.roll);
  const bob = Math.sin(t * 2.2) * .08 * (1 - amp);
  const b = rig(list, s.x, s.y + bob, s.z, m);
  // badan
  b.put([0, 0, .32], .74, .46, .86, shirt);
  b.put([0, 0, -.02], .6, .4, .7, shirt);
  b.put([0, 0, -.38], .62, .42, .5, '#1e3a8a');
  // tabung oksigen
  b.bone([0, .34, -.06], [0, .34, .56], .24, '#facc15');
  b.put([0, .34, .58], .2, .2, .16, '#94a3b8');
  // lengan
  for (const k of [-1, 1]) {
    const sculling = [[.76, -.16 + Math.sin(t * 2.6) * .06, .24], [1.02 + Math.cos(t * 2.6) * .16, -.34 + Math.sin(t * 2.6 + k) * .14, .2 + Math.sin(t * 2.6) * .16]];
    const [se, sh] = stroke(s.phase);
    let elbow = lerp(sculling[0], se, amp), hand = lerp(sculling[1], sh, amp);
    if (pose === 'hug') { elbow = [.62, -.34, .46]; hand = [.12, -.72, .5]; }
    if (pose === 'ride') { elbow = [.3, -.1, 1.02]; hand = [.14, -.2, 1.45]; }
    const shoulder = [k * .36, 0, .5];
    elbow = [k * elbow[0], elbow[1], elbow[2]]; hand = [k * hand[0], hand[1], hand[2]];
    b.put(shoulder, .28, .26, .28, shirt);
    b.bone(shoulder, elbow, .2, shirt);
    b.put(elbow, .2, .2, .2, skin);
    b.bone(elbow, hand, .17, skin);
    b.put(hand, .24, .14, .26, skin);
  }
  // kaki: ayunan bergantian, lutut menekuk, sirip mengikuti belakangan
  for (const k of [-1, 1]) {
    const o = w + (k > 0 ? Math.PI : 0), a = Math.sin(o) * (.2 + .26 * amp) - (1 - amp) * .1;
    const bend = Math.max(0, Math.cos(o)) * (.5 + (1 - amp) * .35) + .08;
    const hip = [k * .18, 0, -.48], step = (from, ang, len) => [from[0], from[1] + Math.sin(ang) * len, from[2] - Math.cos(ang) * len];
    const knee = step(hip, a, .56), ankle = step(knee, a - bend, .54);
    b.bone(hip, knee, .27, '#1e3a8a'); b.put(knee, .26, .26, .26, skin); b.bone(knee, ankle, .2, skin);
    const fin = a - bend * .5 + Math.sin(o - 1) * .42, mid = step(ankle, fin, .28), tip = step(ankle, fin - .2 * Math.cos(o - 1.4), .6);
    b.put(mid, .24, .09, .6, '#f97316', CUBE, 0, Rx(-fin));
    b.put(tip, .44, .05, .24, '#fdba74', CUBE, 0, Rx(-fin + .2 * Math.cos(o - 1.4)));
  }
  // kepala tetap tegak melihat ke depan
  const c = b.at([0, .12 + .1 * amp, .93]);
  const head = rig(list, c[0], c[1], c[2], orient(s.yaw, s.pitch * .22, s.roll * .5));
  head.put([0, 0, 0], .66, .62, .64, skin);
  head.put([0, .16, -.06], .72, .46, .7, hair);
  for (const k of [-1, 1]) {
    head.put([k * .14, 0, .29], .11, .14, .08, '#1f1147');
    head.put([k * .14 + .02, .03, .33], .04, .04, .03, '#ffffff', BALL, 1);
    head.put([k * .22, -.1, .26], .13, .07, .06, '#fb7185');
  }
  head.put([0, -.14, .3], .14, .05, .05, '#be123c');
  head.put([0, .2, .26], .6, .06, .14, '#0ea5e9', CUBE); // kacamata selam di dahi
  if (!boy) { // rambut panjang melambai di air
    for (const k of [-1, 0, 1]) {
      let from = [k * .2, .06, -.24];
      for (let i = 1; i <= 4; i++) {
        const to = [k * (.2 + i * .03) + Math.sin(t * 3 - i * .9 + k) * .06 * i, .06 - i * .06 * (1 - amp) + Math.sin(t * 4 - i + k * 2) * .05 * i, -.24 - i * (.1 + .16 * amp)];
        if (amp < .5) to[1] -= i * .1;
        head.bone(from, to, .28 - i * .045, hair); from = to;
      }
    }
    head.put([.27, .24, .04], .16, .16, .16, '#f472b6');
  }
}
