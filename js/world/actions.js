// Alat dan efek saat menanam, menyiram, memanen, dan memancing.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';
import { fishBoxes } from './fishing.js';
import { foodBoxes, RIDE_SECONDS } from './fair.js';

export const ACTION_TIME = { jump: .8, dance: 3, love: 3, plant: 2.4, water: 2.8, harvest: 2.4, fish: 30, catch: 3.6, ride: 30, sit: 900, hug: 4, punch: .4, slide: 3.4, eat: 7, wahana: RIDE_SECONDS };

export function actionBoxes(a, time) {
  const e = a.emote;
  const age = e ? (Date.now() - e.at) / 1000 : 99;
  if (!e || age > ACTION_TIME[e.k]) return [];
  const list = [], s = Math.sin(a.r), c = Math.cos(a.r), t = time / 1000;
  const world = (x, y, z) => [a.x + x * c + z * s, y, a.z - x * s + z * c];
  const add = (p, sx, sy, sz, hex, shape = BALL, glow = 0, ry = a.r) => list.push([p[0], p[1], p[2], sx, sy, sz, rgb(hex), ry, shape, glow]);
  const line = (from, to, n, size, hex, sag = 0) => {
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      add([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * sag, from[2] + (to[2] - from[2]) * k], size, size, size, hex, CUBE);
    }
  };

  if (e.k === 'eat') list.push(...foodBoxes(a, e.food, time));
  else if (e.k === 'plant') {
    const dig = Math.abs(Math.sin(age * 6));
    const hand = world(.25, .75 + dig * .35, .55), tip = world(.15, .2 + dig * .45, .95);
    line(hand, tip, 8, .08, '#92400e'); add(tip, .3, .1, .36, '#94a3b8', CUBE);
    for (let i = 0; i < 8; i++) { const p = (age * 2 + i / 8) % 1; add(world(Math.sin(i * 2.4) * .6 * p, .2 + Math.sin(p * Math.PI) * .7, .95 + Math.cos(i * 2.4) * .5 * p), .13, .11, .13, '#7c4a24'); }
  } else if (e.k === 'water') {
    const tilt = Math.min(1, age * 2);
    add(world(.2, 1.05, .65), .5, .42, .5, '#38bdf8', TUBE); add(world(.2, 1.3, .65), .4, .08, .1, '#0284c7', CUBE);
    line(world(.2, 1.05, .88), world(.2, 1.22 - tilt * .3, 1.25), 5, .1, '#0284c7');
    if (age > .4) for (let i = 0; i < 18; i++) { const p = (age * 1.8 + i / 18) % 1; add(world(.2 + Math.sin(i * 2.4) * .3 * p, .9 - p * p * .75, 1.28 + p * .35), .08, .12, .08, '#7dd3fc', BALL, .7); }
  } else if (e.k === 'harvest') {
    const colors = ['#f472b6', '#facc15', '#a78bfa', '#38bdf8'];
    for (let i = 0; i < 14; i++) {
      const p = Math.min(1, age / 1.6), angle = i * 2.4 + t * 2;
      add(world(Math.cos(angle) * (.4 + p * .6), .4 + p * 2.2 + Math.sin(i) * .3, .5 + Math.sin(angle) * (.4 + p * .4)), .18, .14, .18, colors[i % 4], BALL, .8);
    }
    add(world(0, 2.75 + Math.sin(t * 6) * .06, .1), .5, .34, .5, colors[0], BALL, .3); add(world(0, 2.96, .1), .2, .12, .2, '#fff7ae', BALL, .6);
  } else if (e.k === 'fish' || e.k === 'catch') {
    const water = [e.x, .16, e.z], hand = world(.2, 1.05, .5);
    const lift = e.k === 'catch' ? .7 : e.bite ? .3 + Math.sin(t * 22) * .12 : 0;
    const tip = world(.15, 2.05 + lift, 1.35 - lift * .5);
    line(hand, tip, 12, .07, '#a16207');
    if (e.k === 'fish') {
      const far = Math.hypot(water[0] - a.x, water[2] - a.z), big = 1 + far / 14;
      const fly = Math.min(1, age / (.5 + far / 22)); // pelampung melayang ke air, makin jauh makin tinggi
      const bob = fly < 1 ? [tip[0] + (water[0] - tip[0]) * fly, tip[1] + (water[1] - tip[1]) * fly + Math.sin(fly * Math.PI) * (1 + far * .2), tip[2] + (water[2] - tip[2]) * fly]
        : [water[0], e.bite ? .06 : .2 + Math.sin(t * 3) * .05, water[2]];
      line(tip, bob, 14, .028, '#f8fafc', fly < 1 ? 0 : .3);
      add(bob, .26 * big, .26 * big, .26 * big, '#ef4444', BALL, .6); add([bob[0], bob[1] + .14 * big, bob[2]], .14 * big, .12 * big, .14 * big, '#ffffff', BALL, .6);
      if (fly >= 1) for (let ring = 0; ring < 2; ring++) {
        const p = (t * (e.bite ? 2.2 : .7) + ring / 2) % 1;
        for (let i = 0; i < 12; i++) add([water[0] + Math.cos(i * .524) * (.2 + p) * big, .14, water[2] + Math.sin(i * .524) * (.2 + p) * big], .08 * (1 - p) * big, .03, .08 * (1 - p) * big, '#ffffff', BALL, .9);
      }
      if (e.bite) for (let i = 0; i < 10; i++) { const p = (t * 2.5 + i / 10) % 1; add([water[0] + Math.sin(i * 2.4) * .6 * p, .15 + Math.sin(p * Math.PI) * .9, water[2] + Math.cos(i * 2.4) * .6 * p], .11, .14, .11, '#e0f2fe', BALL, .8); }
    } else {
      const p = Math.min(1, age / 1.1), head = world(0, 2.75, .2);
      const fish = [water[0] + (head[0] - water[0]) * p, water[1] + (head[1] - water[1]) * p + Math.sin(p * Math.PI) * 1.8, water[2] + (head[2] - water[2]) * p];
      line(tip, fish, 10, .028, '#f8fafc');
      list.push(...fishBoxes(e.f, e.m || [], fish, a.r + (p >= 1 ? Math.sin(t * 2) * .5 : 0), time));
      if (p >= 1) for (let i = 0; i < 8; i++) add([head[0] + Math.cos(i * .785 + t * 3) * .8, head[1] + Math.sin(i * .785 + t * 3) * .5, head[2]], .1, .1, .1, '#fde047', BALL, 1);
    }
  }
  return list;
}
