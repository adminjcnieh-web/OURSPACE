// Pet 3D: tiap jenis punya bentuk sendiri. Naga terbang.
import { rgb, CUBE, BALL, TUBE, CONE } from './engine.js';

export function petBoxes(p, species, wear, time) {
  const t = time / 1000;
  const s = Math.sin(p.r), c = Math.cos(p.r);
  const flying = species === 'dragon';
  const hop = flying ? 1.25 + Math.sin(t * 3) * .18 : p.moving ? Math.abs(Math.sin(time / (species === 'bunny' ? 150 : 110))) * (species === 'bunny' ? .5 : .18) : 0;
  const list = [[p.x, .08, p.z, flying ? .55 : .8, .02, flying ? .55 : .8, rgb('#2f9e5b'), 0, TUBE]];
  // posisi relatif terhadap badan: kanan(x), atas(y), depan(z)
  const at = (x, y, z, sx, sy, sz, hex, shape = BALL, glow = 0) => list.push([p.x + x * c + z * s, y + hop, p.z - x * s + z * c, sx, sy, sz, rgb(hex), p.r, shape, glow]);
  const both = (fn) => [-1, 1].forEach(fn);
  const face = (y, z, gap) => both((k) => { at(k * gap, y, z, .11, .15, .06, '#1f1147'); at(k * gap + .02, y + .03, z + .035, .04, .045, .03, '#ffffff', BALL, 1); at(k * (gap + .12), y - .12, z - .03, .11, .06, .05, '#fb7185'); });
  const legs = (hex, paw) => both((k) => [-.22, .2].forEach((z, i) => {
    const step = p.moving ? Math.sin(time / 90 + (i ? 0 : 3) + k) * .1 : 0;
    at(k * .2, .2, z + step, .17, .32, .17, hex, TUBE); at(k * .2, .07, z + step + .03, .2, .13, .24, paw);
  }));
  let head = [0, .82, .34];

  if (species === 'cat') {
    const fur = '#fbbf77', dark = '#d9893f';
    legs(fur, '#fff7ed');
    at(0, .46, -.02, .56, .48, .8, fur); [-.2, .02, .24].forEach((z) => at(0, .7, z - .1, .36, .07, .08, dark));
    at(0, .84, .34, .64, .56, .56, fur); at(0, .72, .56, .3, .2, .2, '#fff7ed'); at(0, .77, .66, .08, .06, .05, '#fb7185');
    both((k) => { at(k * .21, 1.17, .3, .24, .3, .18, fur, CONE); at(k * .21, 1.15, .35, .12, .18, .1, '#fbcfe8', CONE);
      [-.02, .05].forEach((dy) => at(k * .34, .73 + dy, .55, .26, .012, .012, '#ffffff', CUBE, .6)); });
    for (let i = 0; i < 8; i++) at(Math.sin(t * 2.5 + i * .4) * .03 * i, .55 + i * .11, -.42 - Math.sin(i * .45) * .2, .15, .15, .15, i > 5 ? '#fff7ed' : i % 2 ? dark : fur);
    face(.88, .6, .14);
  } else if (species === 'dog') {
    const fur = '#d5a276', dark = '#8a5a35';
    legs(fur, '#fff7ed');
    at(0, .48, -.04, .6, .52, .86, fur); at(0, .42, .24, .46, .42, .3, '#fff7ed');
    at(0, .86, .36, .62, .58, .56, fur); at(0, .74, .64, .34, .26, .34, '#fff7ed'); at(0, .82, .82, .13, .1, .09, '#1f2937');
    at(0, .62, .7 + Math.sin(t * 8) * .02, .13, .05, .2, '#fb7185');
    both((k) => { at(k * .34, .85, .3, .18, .46, .24, dark); });
    at(0, .62, .3, .46, .09, .42, '#ef4444', TUBE); at(0, .55, .54, .11, .11, .07, '#facc15');
    const wag = Math.sin(t * 14) * .2;
    for (let i = 0; i < 4; i++) at(wag * i / 3, .6 + i * .11, -.48 - i * .06, .15 - i * .015, .15, .15, i === 3 ? '#fff7ed' : fur);
    face(.95, .62, .15);
  } else if (species === 'bunny') {
    const fur = '#f6efff';
    legs(fur, '#ffffff');
    at(0, .46, -.06, .62, .56, .74, fur); at(0, .86, .3, .6, .56, .54, fur); at(0, .76, .57, .09, .07, .05, '#fb7185');
    both((k) => { const flop = Math.sin(t * 2 + k) * .03; at(k * (.15 + flop), 1.38, .22, .17, .68, .12, fur); at(k * (.15 + flop), 1.38, .27, .08, .5, .06, '#ffc9de'); at(k * .045, .66, .57, .07, .09, .03, '#ffffff', CUBE); });
    at(0, .52, -.46, .3, .3, .3, '#ffffff');
    face(.9, .56, .13);
  } else if (species === 'bear') {
    const fur = '#b58463', soft = '#ecd0b0';
    legs(fur, '#7c5238');
    at(0, .52, -.04, .74, .66, .84, fur); at(0, .48, .22, .48, .48, .42, soft);
    at(0, .98, .32, .74, .66, .62, fur); at(0, .86, .63, .34, .24, .22, soft); at(0, .92, .75, .11, .09, .07, '#1f2937');
    both((k) => { at(k * .3, 1.32, .28, .26, .26, .16, fur); at(k * .3, 1.32, .35, .13, .13, .08, soft); });
    at(0, .62, -.47, .2, .2, .2, fur);
    face(1.05, .62, .16); head = [0, 1, .32];
  } else {
    const skin = '#4ade80', dark = '#16a34a', belly = '#fef9c3';
    at(0, .5, -.04, .56, .6, .68, skin); at(0, .46, .2, .38, .46, .3, belly);
    at(0, .98, .3, .66, .58, .56, skin); at(0, .9, .58, .4, .28, .32, skin); at(0, 1.06, .3, .1, .04, .04, dark);
    both((k) => { at(k * .09, .96, .74, .05, .05, .03, dark); at(k * .2, 1.34, .2, .13, .34, .13, '#fde68a', CONE); at(k * .4, 1, .22, .12, .26, .2, dark);
      at(k * .18, .2, .08, .18, .24, .24, skin); at(k * .3, .56, .2, .14, .2, .2, skin);
      const flap = Math.sin(t * 9) * .28; // sayap: tiga ruas yang mengepak
      [[.42, .35, .5], [.66, .7, .42], [.9, 1, .32]].forEach(([x, f, size]) => { const y = .8 + (flap + .24) * f; at(k * x, y, -.14, .32, .34 * size + .1, size + .08, '#a855f7'); at(k * x, y + .2 * size + .08, -.14, .3, .09, .09, '#7e22ce'); }); });
    for (let i = 0; i < 7; i++) {
      const z = -.36 - i * .14, y = .42 - Math.sin(i * .5) * .12 + Math.sin(t * 4 + i * .6) * .04, size = .3 - i * .032;
      at(Math.sin(t * 3 + i * .5) * .02 * i, y, z, size, size, size, skin);
      if (i < 5) at(0, y + size * .62, z, .08, .14, .1, '#fde68a', CONE);
    }
    [-.1, .14].forEach((z, i) => at(0, .86 - i * .02, z - .2, .1, .18, .12, '#fde68a', CONE));
    at(0, .2, -1.4, .2, .22, .2, '#f472b6', CONE);
    face(1.06, .55, .15);
    const puff = (t % 6) / 1.1; // sesekali menyemburkan api kecil
    if (puff < 1) for (let i = 0; i < 4; i++) at(Math.sin(i * 2) * .06 * puff, .88, .8 + puff * .7 + i * .1, .18 * (1 - puff) + .05, .16 * (1 - puff) + .04, .18, i % 2 ? '#fde047' : '#fb923c', BALL, 1);
    head = [0, .98, .3];
  }

  const [, hy, hz] = head, top = hy + (species === 'bear' ? .38 : .34);
  if (wear?.hat === 'crown') { at(0, top, hz, .34, .12, .34, '#facc15', TUBE, .4); both((k) => at(k * .12, top + .12, hz, .1, .18, .1, '#facc15', CONE, .4)); at(0, top + .14, hz, .1, .22, .1, '#facc15', CONE, .4); }
  else if (wear?.hat) at(0, top + .12, hz, .34, .42, .34, { party: '#ec4899', cap: '#2563eb', beanie: '#a855f7', santa: '#dc2626' }[wear.hat] || '#ec4899', CONE);
  if (wear?.outfit) at(0, .46, -.04, species === 'bear' ? .8 : .66, .3, species === 'bear' ? .9 : .86, { shirt: '#3b82f6', hoodie: '#a855f7', dress: '#ec4899', suit: '#111827' }[wear.outfit] || '#ec4899');
  return list;
}
