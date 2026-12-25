// Keliling Kota: game papan berdua (jual-beli tempat, sewa, Kartu Cinta). Disimpan di games/board.
import { ref, onSnapshot, setDoc, runTransaction, db } from '../core/firebase.js';
import { h, run, confirmBox } from '../core/utils.js';
import { S, nameOf, track } from '../core/state.js';

// [emoji, nama, harga] untuk tempat; harga 0 untuk petak khusus
const TILES = [
  ['🏁', 'Start', 0], ['🍜', 'Warung Mie', 100], ['🧋', 'Kedai Boba', 120], ['💌', 'Kartu Cinta', 0], ['🍦', 'Es Krim', 140], ['😤', 'Ngambek', 0],
  ['🌻', 'Kebun Bunga', 160], ['🎬', 'Bioskop', 180], ['🛍️', 'Jajan', 0], ['🎡', 'Pasar Malam', 200], ['🌳', 'Taman', 0], ['🐱', 'Kafe Kucing', 220],
  ['📚', 'Toko Buku', 240], ['💌', 'Kartu Cinta', 0], ['🏖️', 'Pantai', 260], ['🎁', 'Hadiah', 0], ['🏔️', 'Gunung', 300], ['🎢', 'Wahana', 320],
  ['💌', 'Kartu Cinta', 0], ['🏰', 'Istana', 400],
];
// [teks, uang]
const CARDS = [
  ['Dapat pelukan virtual, hati jadi kaya', 100], ['Kamu ketiduran pas lagi chat', -60], ['Kirim voice note "aku sayang kamu" ke dia', 150],
  ['Lupa balas chat 3 jam', -100], ['Puji pasanganmu sekarang juga', 120], ['Traktir dia boba', -80], ['Kirim selfie paling lucu', 130],
  ['Nemu uang di saku jaket', 90], ['Ceritakan momen favoritmu bareng dia', 100], ['Kuota habis pas lagi video call', -70],
];
const START = 1000, BONUS = 200, MAX_TURNS = 60;
const price = (i) => TILES[i][2];
const rent = (i, level) => Math.round(price(i) * [0, 0.3, 0.8, 1.6][level]);
const buildCost = (i, level) => (level ? Math.round(price(i) / 2) : price(i));
const worth = (g, id) => g.money[id] + Object.entries(g.own).reduce((n, [i, o]) => n + (o === id ? price(+i) + (g.lvl[i] - 1) * buildCost(+i, 1) : 0), 0);

export function newGame(me, partner) {
  return { players: [me, partner], pos: { [me]: 0, [partner]: 0 }, money: { [me]: START, [partner]: START }, own: {}, lvl: {}, skip: {}, turn: me, phase: 'roll', dice: 0, turns: 0, winner: '', log: 'Permainan dimulai!' };
}

function endTurn(g) {
  const [a, b] = g.players, me = g.turn, other = me === a ? b : a;
  g.phase = 'roll';
  g.turns += 1;
  if (g.money[me] < 0) g.winner = other;
  else if (g.money[other] < 0) g.winner = me;
  else if (g.turns >= MAX_TURNS) g.winner = worth(g, a) === worth(g, b) ? 'draw' : worth(g, a) > worth(g, b) ? a : b;
  if (g.skip[other]) g.skip = { ...g.skip, [other]: false };
  else g.turn = other;
  return g;
}

export function roll(g, dice, card) {
  const me = g.turn, other = g.players.find((x) => x !== me);
  const from = g.pos[me], to = (from + dice) % TILES.length;
  g.dice = dice;
  g.pos = { ...g.pos, [me]: to };
  g.money = { ...g.money };
  if (from + dice >= TILES.length) g.money[me] += BONUS;
  const [icon, name, cost] = TILES[to];
  g.log = `${icon} ${name}`;
  if (name === 'Kartu Cinta') { const [text, money] = CARDS[card]; g.money[me] += money; g.log = `💌 ${text} (${money > 0 ? '+' : ''}${money})`; }
  else if (name === 'Jajan') { g.money[me] -= 100; g.log = '🛍️ Kalap jajan (-100)'; }
  else if (name === 'Hadiah') { g.money[me] += 150; g.log = '🎁 Dapat hadiah (+150)'; }
  else if (name === 'Ngambek') { g.skip = { ...g.skip, [me]: true }; g.log = '😤 Ngambek dulu, lewat satu giliran'; }
  else if (cost) {
    const owner = g.own[to];
    if (owner === other) {
      const pay = rent(to, g.lvl[to]);
      g.money[me] -= pay; g.money[other] += pay;
      g.log = `${icon} Bayar sewa ${name} ${pay}`;
    } else {
      const level = g.lvl[to] || 0;
      if (level < 3 && g.money[me] >= buildCost(to, level)) { g.phase = 'buy'; return g; }
    }
  }
  return endTurn(g);
}

export function buy(g, yes) {
  const me = g.turn, at = g.pos[me], level = g.lvl[at] || 0;
  if (yes) {
    g.money = { ...g.money, [me]: g.money[me] - buildCost(at, level) };
    g.own = { ...g.own, [at]: me };
    g.lvl = { ...g.lvl, [at]: level + 1 };
    g.log = `${TILES[at][0]} ${level ? 'Membangun di' : 'Membeli'} ${TILES[at][1]}`;
  }
  return endTurn(g);
}

// posisi petak di pinggir kisi 6×6
const cell = (i) => (i <= 5 ? [1, i + 1] : i <= 10 ? [i - 4, 6] : i <= 15 ? [6, 16 - i] : [21 - i, 1]);

export function boardGame() {
  const box = h('div.card.board-card');
  const r = ref('games', 'board');
  let g = null, shown = {}, timer = null;
  const act = (change) => runTransaction(db, async (tx) => {
    const state = (await tx.get(r)).data();
    if (!state || state.winner || state.turn !== S.user.uid) return;
    tx.set(r, change(state));
  });
  const start = async () => {
    if (g && !g.winner && !(await confirmBox('Ulangi permainan dari awal?', 'Ulangi'))) return;
    await setDoc(r, newGame(S.user.uid, S.partnerId));
  };
  const token = (id) => (id === g.players[0] ? '🐱' : '🐰');
  const name = (id) => (id === S.user.uid ? 'Kamu' : nameOf(id));

  function draw() {
    if (!g) {
      box.replaceChildren(h('h4', {}, '🎲 Keliling Kota'), h('p.muted', {}, 'Beli tempat lucu, tarik sewa, dan buka Kartu Cinta.'), h('button.primary', { onclick: () => run(start) }, 'Mulai main'));
      return;
    }
    const mine = g.turn === S.user.uid, at = g.pos[g.turn], level = g.lvl[at] || 0;
    const moving = g.players.some((id) => shown[id] !== g.pos[id]);
    const center = h('div.board-mid', {},
      h('div.dice', { class: moving ? 'spin' : '' }, ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][g.dice]),
      h('small', {}, g.log),
      g.winner ? h('b', {}, g.winner === 'draw' ? '🤝 Seri!' : `🏆 ${name(g.winner)} menang!`)
        : moving ? h('b', {}, '…')
          : !mine ? h('b', {}, `Giliran ${nameOf(g.turn)}`)
            : g.phase === 'buy' ? [h('b', {}, `${level ? 'Bangun' : 'Beli'} ${TILES[at][1]}?`),
              h('button.primary', { onclick: () => run(() => act((s) => buy(s, true))) }, `Ya · ${buildCost(at, level)}`),
              h('button.ghost', { onclick: () => run(() => act((s) => buy(s, false))) }, 'Lewati')]
              : h('button.primary', { onclick: () => run(() => act((s) => roll(s, 1 + Math.floor(Math.random() * 6), Math.floor(Math.random() * CARDS.length)))) }, 'Lempar dadu'));
    box.replaceChildren(h('h4', {}, '🎲 Keliling Kota'),
      h('div.board-money', {}, g.players.map((id) => h('span', { class: g.turn === id && !g.winner ? 'on' : '' }, `${token(id)} ${name(id)}: 💰${g.money[id]}`))),
      h('div.board', {}, TILES.map(([icon, label, cost], i) => {
        const [row, column] = cell(i), owner = g.own[i];
        return h('div.tile', { class: owner ? `own${g.players.indexOf(owner)}` : '', style: `grid-area:${row}/${column}`, title: label },
          h('b', {}, icon), h('small', {}, owner ? '🏠'.repeat(g.lvl[i]) : cost || label),
          h('span.tokens', {}, g.players.filter((id) => shown[id] === i).map((id) => h('i', {}, token(id)))));
      }), center),
      h('small.muted', {}, `Lewat Start +${BONUS}. Uang minus = kalah. Setelah ${MAX_TURNS} giliran, yang terkaya menang.`),
      h('button.ghost', { onclick: () => run(start) }, 'Permainan baru'));
  }

  // bidak melompat petak demi petak
  function walk() {
    clearTimeout(timer);
    const behind = g.players.filter((id) => shown[id] !== g.pos[id]);
    behind.forEach((id) => { shown[id] = (shown[id] + 1) % TILES.length; });
    draw();
    if (behind.length) timer = setTimeout(walk, 260);
  }

  track(onSnapshot(r, (s) => {
    const next = s.data() || null;
    if (!next) { g = null; return draw(); }
    const fresh = !g || next.turns === 0;
    g = next;
    if (fresh) shown = { ...g.pos };
    walk();
  }, () => box.replaceChildren(h('p.muted', {}, 'Game belum bisa dibuka.'))));
  return box;
}
