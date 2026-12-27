// Samsak "MANTAN".
import { ref, onSnapshot, setDoc } from '../core/firebase.js';
import { h, run } from '../core/utils.js';
import { track } from '../core/state.js';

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
