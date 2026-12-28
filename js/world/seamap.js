// Peta laut: ketuk wilayah untuk meluncur ke sana; titik kamu dan pasangan ikut bergerak.
import { h } from '../core/utils.js';
import { R, ZONES } from './reef.js';

const pos = (v) => 50 + (v / (R + 6)) * 50;
export function openSeaMap(root, { you, partner, partnerName, go }) {
  const dot = (cls, label) => h(`div.dot.${cls}`, {}, h('b'), h('span', {}, label));
  const mine = dot('me', 'Kamu'), theirs = dot('her', partnerName);
  const board = h('div.board.sea-board', {}, ZONES.map(([icon, name, x, z, face = 0]) => h('button.pin', { style: `left:${pos(x)}%;top:${pos(z)}%`, 'aria-label': name, onclick: () => { close(); go(x, z, face); } }, h('i', {}, icon), h('span', {}, name))), mine, theirs);
  const view = h('div.w-map', {}, h('header', {}, h('b', {}, '🗺️ Peta bawah laut'), h('small', {}, 'ketuk tempat untuk meluncur'), h('button', { 'aria-label': 'Tutup peta', onclick: () => close() }, '✕')), h('div.fit', {}, board));
  const update = () => [[mine, you()], [theirs, partner()]].forEach(([el, p]) => { el.hidden = !p; if (p) { el.style.left = `${pos(p.x)}%`; el.style.top = `${pos(p.z)}%`; } });
  const timer = setInterval(update, 300);
  function close() { clearInterval(timer); view.remove(); }
  root.append(view); update();
  return close;
}
