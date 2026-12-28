// Peta Pulau Cinta: gambar dari atas, ketuk tempat untuk pindah, titik kalian berdua ikut bergerak.
import { h } from '../core/utils.js';
import { PEAK, TOP, around, RIVER } from './mountain.js';

const X1 = -150, X2 = 64, Z1 = -62, Z2 = 76;
const px = (x) => ((x - X1) / (X2 - X1)) * 100, pz = (z) => ((z - Z1) / (Z2 - Z1)) * 100;
// letak ikon (digeser sedikit supaya tidak bertumpuk)
const PINS = {
  rumah: [0, -5, 'Rumah'], samsak: [14, 7, 'Samsak'], pantai: [-2, 52, 'Pantai'], lapak: [-24, 55, 'Lapak ikan'], balap: [24, 52, 'Balap'],
  pasar: [50, 6, 'Pasar malam'], wahana: [48, -27, 'Wahana'], air: [34, 24, 'Waterpark'], bunga: [8, -45, 'Taman'], gazebo: [-12, -47, 'Gazebo'],
  bintang: [-34, -34, 'Bukit bintang'], hutan: [-60, -5, 'Kaki gunung'], puncak: [-104, -3, 'Kemah puncak'], terjun: [-84, 42, 'Air terjun'],
};

function paint(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const X = (x) => (px(x) / 100) * W, Z = (z) => (pz(z) / 100) * H, u = W / (X2 - X1);
  const rect = (x1, z1, x2, z2, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(X(x1), Z(z1), X(x2) - X(x1), Z(z2) - Z(z1), 5 * u); g.fill(); };
  const disc = (x, z, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(X(x), Z(z), r * u, 0, 7); g.fill(); };
  const line = (pts, w, color) => { g.strokeStyle = color; g.lineWidth = w * u; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); };
  g.fillStyle = '#2b9fd6'; g.fillRect(0, 0, W, H);
  rect(-148, 34, 64, 63, '#f8e2a8'); rect(-148, -58, 64, 45, '#5cc46c'); rect(-60, 38, 64, 47, '#f8e2a8'); rect(-6, 36, 6, 48, '#d9b27a');
  rect(7.5, 56, 10.5, 70, '#a16207');
  ['#4a9e47', '#5aac4a', '#8a9a62', '#8f7f6b'].forEach((col, i) => disc(PEAK[0], PEAK[1], 43 - i * 8.5, col));
  disc(PEAK[0], PEAK[1], 13, '#7cc556');
  const trail = []; for (let p = 0; p <= 7; p += .1) trail.push(around(40 - (27 / 7) * p, p));
  line([[-58, 0], ...trail], 2.6, '#e8bd85');
  line(RIVER.map(([x, , z]) => [x, z]), 4.2, '#7dd3fc');
  for (const route of [[[0, 6], [-3, 18], [3, 28], [0, 38]], [[0, 1], [-27, -2], [-58, 0]], [[2, 1], [28, -2], [42, 2]], [[0, -10], [-2, -22], [0, -40]], [[-2, -23], [-33, -34]]]) line(route, 1.6, '#f3dcb0');
  disc(48, -1, 10, '#c4b5fd'); rect(26, 16, 42, 30, '#38bdf8'); disc(-34, -36, 9, '#86d38e'); disc(PEAK[0], PEAK[1], 3, '#fb923c');
  g.font = `${5 * u}px serif`; g.textAlign = 'center';
  for (let i = 0; i < 70; i++) { const x = -55 + ((i * 37) % 112), z = i % 2 ? 16 + ((i * 7) % 20) : -55 + ((i * 11) % 14); if (Math.abs(x) > 6) g.fillText('🌲', X(x), Z(z)); }
}

// you() / partner() -> { x, z, live } atau null
export function openMap(root, places, { you, partner, partnerName, go, race, sea }) {
  const canvas = h('canvas', { width: 1070, height: 690 });
  const dot = (cls, label) => h(`div.dot.${cls}`, {}, h('b'), h('span', {}, label));
  const mine = dot('me', 'Kamu'), theirs = dot('her', partnerName);
  const board = h('div.board', {}, canvas, Object.entries(PINS).filter(([k]) => places[k]).map(([k, [x, z, name]]) => h('button.pin', {
    style: `left:${px(x)}%;top:${pz(z)}%`, 'aria-label': places[k][0], onclick: () => { close(); go(places[k]); },
  }, h('i', {}, places[k][0].split(' ')[0]), h('span', {}, name))), h('button.pin', { style: `left:${px(9)}%;top:${pz(71)}%`, 'aria-label': 'Bawah laut', onclick: () => { close(); sea(); } }, h('i', {}, '🤿'), h('span', {}, 'Bawah laut')), mine, theirs);
  const note = h('small');
  const view = h('div.w-map', {}, h('header', {}, h('b', {}, '🗺️ Ketuk tempat untuk pindah'), note, h('button', { onclick: () => { close(); sea(); } }, '🤿 Nyelam'), h('button', { onclick: () => { close(); race(); } }, '🏁 Balap'), h('button', { 'aria-label': 'Tutup peta', onclick: () => close() }, '✕')), h('div.fit', {}, board));
  const place = (el, p) => {
    el.hidden = !p;
    if (p) { el.style.left = `${Math.max(1, Math.min(99, px(p.x)))}%`; el.style.top = `${Math.max(2, Math.min(98, pz(p.z)))}%`; }
  };
  const update = () => {
    const her = partner();
    place(mine, you()); place(theirs, her);
    theirs.classList.toggle('old', !!her && !her.live);
    note.textContent = !her ? `${partnerName} belum pernah masuk` : her.sea ? `${partnerName} lagi nyelam 🤿` : her.live ? `${partnerName} lagi di pulau 💕` : `titik abu = tempat terakhir ${partnerName}`;
  };
  const timer = setInterval(update, 400);
  function close() { clearInterval(timer); view.remove(); }
  root.append(view);
  paint(canvas); update();
  return close;
}
