// Rumah lengkap: dinding, pintu, jendela, atap. Dinding yang menghalangi kamera direndahkan.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';

export const HOUSE = { x1: -9.8, x2: -2.2, z1: -9, z2: -3, door: -6 };
export const inside = (a) => a.x > HOUSE.x1 && a.x < HOUSE.x2 && a.z > HOUSE.z1 && a.z < HOUSE.z2;

export function blocked(x, z) {
  const { x1, x2, z1, z2, door } = HOUSE, near = (v, w) => Math.abs(v - w) < .38;
  if (x > x1 - .3 && x < x2 + .3 && (near(z, z1) || (near(z, z2) && Math.abs(x - door) > .75))) return true;
  return z > z1 - .3 && z < z2 + .3 && (near(x, x1) || near(x, x2));
}

const box = (x, y, z, sx, sy, sz, hex, shape = CUBE, glow = 0, ry = 0) => [x, y, z, sx, sy, sz, rgb(hex), ry, shape, glow];

// cut = pemain di dalam rumah (atau rumah menutupi pemain); open = 0..1 bukaan pintu
export function houseBoxes(cut, eye, open, night) {
  const { x1, x2, z1, z2, door } = HOUSE, wall = '#ffe9d2', trim = '#c2410c';
  const glass = night ? '#fde68a' : '#7dd3fc';
  const list = [box(-6, .04, -6, 7.6, .08, 6, '#d6a56b')];
  for (let i = 0; i < 7; i++) list.push(box(-6, .085, z1 + .45 + i * .85, 7.5, .01, .04, '#b7854d')); // papan lantai
  const low = { back: cut && eye[2] < z1, front: cut && eye[2] > z2, left: cut && eye[0] < x1, right: cut && eye[0] > x2 };
  const piece = (x, z, sx, sz, isLow, h = 3, y = 0, hex = wall) => list.push(box(x, y + (isLow ? .2 : h / 2), z, sx, isLow ? .4 : h, sz, hex));
  const window_ = (x, z, along, isLow) => {
    if (isLow) return;
    const [w, d] = along ? [1.2, .36] : [.36, 1.2];
    list.push(box(x, 1.7, z, w, 1.1, d, '#ffffff'), box(x, 1.7, z, along ? 1 : .4, .9, along ? .4 : 1, glass, CUBE, night ? 1 : .15),
      box(x, 1.7, z, along ? .08 : .42, .9, along ? .42 : .08, '#ffffff'), box(x, 1.05, z, along ? 1.4 : .5, .12, along ? .5 : 1.4, trim));
  };
  piece(-6, z1, 7.85, .3, low.back);
  piece(x1, -6, .3, 6, low.left);
  piece(x2, -6, .3, 6, low.right);
  // dinding depan dengan lubang pintu
  piece((x1 + door - .9) / 2, z2, door - .9 - x1, .3, low.front);
  piece((x2 + door + .9) / 2, z2, x2 - door - .9, .3, low.front);
  if (!low.front) piece(door, z2, 1.8, .3, false, .6, 2.4);
  window_(-8.2, z2, true, low.front); window_(-3.8, z2, true, low.front);
  window_(-3.4, z1, true, low.back); window_(x1, -6, false, low.left); window_(x2, -6, false, low.right);
  // kusen dan daun pintu yang mengayun ke dalam
  if (!low.front) {
    list.push(box(door - .92, 1.2, z2, .12, 2.4, .42, trim), box(door + .92, 1.2, z2, .12, 2.4, .42, trim), box(door, 2.42, z2, 1.96, .14, .42, trim));
  }
  const angle = open * 1.6, height = low.front ? .4 : 2.3;
  const cx = door - .86 + Math.cos(angle) * .85, cz = z2 - Math.sin(angle) * .85;
  list.push(box(cx, height / 2 + .02, cz, 1.7, height, .12, '#9a3412', CUBE, 0, angle));
  if (!low.front) list.push(box(door - .86 + Math.cos(angle) * 1.45, 1.15, z2 - Math.sin(angle) * 1.45, .14, .14, .24, '#facc15', BALL, .4, angle),
    box(cx, 1.75, cz, .5, .5, .15, glass, BALL, .3, angle));
  list.push(box(door, .06, z2 + .55, 2.2, .1, .8, '#e2e8f0'), box(door, .12, z2 + .45, 1.3, .04, .5, '#f472b6')); // teras & keset
  for (const x of [door - 1.35, door + 1.35]) list.push(box(x, .3, z2 + .45, .42, .45, .42, '#b45309', TUBE), box(x, .72, z2 + .45, .6, .55, .6, '#16a34a', BALL), box(x + .08, .95, z2 + .55, .18, .18, .18, '#f472b6', BALL));
  if (!cut) {
    for (let i = 0; i < 7; i++) list.push(box(-6, 3.15 + i * .28, -6, 8.4, .3, 7 - i * 1.02, i % 2 ? '#dc2626' : '#ef4444')); // atap pelana
    list.push(box(-6, 5.12, -6, 8.5, .18, .4, '#991b1b', CUBE), box(-8.2, 4.7, -6.6, .6, 1.4, .6, '#b45309'), box(-8.2, 5.45, -6.6, .75, .15, .75, '#7c2d12'));
    for (let i = 0; i < 4; i++) { const p = (performance.now() / 3000 + i / 4) % 1; list.push(box(-8.2 + p * .8, 5.7 + p * 1.8, -6.6, .25 + p * .5, .22 + p * .4, .25 + p * .5, '#f1f5f9', BALL, .6)); }
    list.push(box(door, 2.72, z2 + .2, .7, .22, .12, '#f472b6'), box(door, 2.1, z2 + .45, .2, .2, .2, night ? '#fde68a' : '#fff7ed', BALL, night ? 1 : .3));
  }
  list.push(box(-9, .5, -3.6, .1, .1, .1, wall, CONE));
  return list;
}
