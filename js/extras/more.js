// Ular Tangga, Cocok Kartu, Empat Sebaris, Jujur atau Tantangan. Semua disimpan di games/*.
import { ref, onSnapshot, setDoc } from '../core/firebase.js';
import { h, run } from '../core/utils.js';
import { S, nameOf, track } from '../core/state.js';
import { recordProof } from './proof.js';

const rand = (n) => Math.floor(Math.random() * n);
const who = (id) => (id === S.user.uid ? 'Kamu' : nameOf(id));
const turnText = (g) => (g.turn === S.user.uid ? 'Giliranmu' : `Giliran ${nameOf(g.turn)}`);

// Kerangka bersama: dengarkan games/<id>, ubah lewat transaksi hanya saat giliran sendiri.
function game(id, title, intro, create, view) {
  const box = h('div.card');
  const r = ref('games', id);
  let state = null;
  const act = (change) => {
    if (!state || state.winner || state.turn !== S.user.uid) return;
    const next = change({ ...state });
    if (next) run(() => setDoc(r, next));
  };
  const restart = () => run(() => setDoc(r, create(S.user.uid, S.partnerId)));
  track(onSnapshot(r, (s) => {
    const g = s.data();
    state = g;
    box.replaceChildren(h('h4', {}, title),
      ...(g ? view(g, act).filter(Boolean) : [h('p.muted', {}, intro)]),
      h(g ? 'button.ghost' : 'button.primary', { onclick: restart }, g ? 'Permainan baru' : 'Mulai main'));
  }));
  return box;
}

// ---------- Ular Tangga ----------
const JUMPS = { 4: 25, 13: 46, 27: 5, 33: 49, 40: 3, 42: 63, 50: 69, 54: 31, 62: 81, 66: 45, 74: 92, 76: 58, 89: 53, 99: 41 };
export const snakes = () => game('snakes', '🐍 Ular Tangga', 'Lempar dadu, naik tangga 🪜, hati-hati ular 🐍. Siapa duluan sampai 100?',
  (a, b) => ({ players: [a, b], pos: { [a]: 1, [b]: 1 }, turn: a, dice: 0, winner: '', log: 'Mulai!' }),
  (g, act) => {
    const roll = () => act((s) => {
      const me = s.turn, other = s.players.find((x) => x !== me), dice = 1 + rand(6);
      const step = Math.min(100, s.pos[me] + dice), end = JUMPS[step] || step;
      return { ...s, dice, pos: { ...s.pos, [me]: end }, turn: dice === 6 ? me : other, winner: end === 100 ? me : '',
        log: end > step ? `🪜 Naik tangga ke ${end}!` : end < step ? `🐍 Digigit ular, turun ke ${end}` : dice === 6 ? 'Dapat 6, jalan lagi!' : `Maju ke ${end}` };
    });
    // baris bolak-balik: 1 di kiri bawah, 100 di kiri atas
    const cells = Array.from({ length: 100 }, (_, i) => {
      const row = Math.floor(i / 10), fromBottom = 9 - row, x = i % 10;
      const n = fromBottom * 10 + (fromBottom % 2 ? 10 - x : x + 1);
      const jump = JUMPS[n];
      const tokens = g.players.map((id, p) => (g.pos[id] === n ? (p ? '🐰' : '🐱') : '')).join('');
      return h('div', { class: jump ? (jump > n ? 'up' : 'down') : '' }, h('small', {}, `${n}`), tokens ? h('b', {}, tokens) : jump ? h('span', {}, jump > n ? '🪜' : '🐍') : '');
    });
    return [h('p.muted', {}, g.winner ? `🏆 ${who(g.winner)} menang!` : `${turnText(g)} · 🎲 ${g.dice || '-'} · ${g.log}`),
      h('div.snakes', {}, cells),
      h('small.muted', {}, g.players.map((id, p) => `${p ? '🐰' : '🐱'} ${who(id)}: ${g.pos[id]}`).join('  ·  ')),
      !g.winner && g.turn === S.user.uid && h('button.primary', { onclick: roll }, '🎲 Lempar dadu')];
  });

// ---------- Cocok Kartu ----------
const FACES = ['🐱', '🐰', '🍓', '🍩', '🌸', '🌙', '💖', '🧋', '🍜', '🎈'];
export const memoryGame = () => game('pairs', '🃏 Cocok Kartu', 'Buka dua kartu. Kalau sama, dapat poin dan jalan lagi.',
  (a, b) => {
    const deck = [...FACES, ...FACES];
    for (let i = deck.length - 1; i > 0; i--) { const j = rand(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    return { players: [a, b], deck, open: [], done: {}, score: { [a]: 0, [b]: 0 }, turn: a, winner: '' };
  },
  (g, act) => {
    const flip = (i) => act((s) => {
      const open = s.open.length === 2 ? [] : [...s.open];
      if (s.done[i] || open.includes(i)) return null;
      open.push(i);
      const next = { ...s, open };
      if (open.length < 2) return next;
      const me = s.turn, [x, y] = open;
      if (s.deck[x] !== s.deck[y]) return { ...next, turn: s.players.find((id) => id !== me) };
      next.done = { ...s.done, [x]: me, [y]: me };
      next.score = { ...s.score, [me]: s.score[me] + 1 };
      next.open = [];
      if (Object.keys(next.done).length === s.deck.length) {
        const [a, b] = s.players;
        next.winner = next.score[a] === next.score[b] ? 'draw' : next.score[a] > next.score[b] ? a : b;
      }
      return next;
    });
    return [h('p.muted', {}, g.winner ? (g.winner === 'draw' ? '🤝 Seri!' : `🏆 ${who(g.winner)} menang!`) : turnText(g)),
      h('div.pairs', {}, g.deck.map((face, i) => {
        const shown = g.done[i] || g.open.includes(i);
        return h('button', { class: g.done[i] ? 'done' : shown ? 'open' : '', onclick: () => flip(i) }, shown ? face : '💜');
      })),
      h('small.muted', {}, g.players.map((id) => `${who(id)}: ${g.score[id]}`).join('  ·  '))];
  });

// ---------- Empat Sebaris ----------
export function four(b) { // 7 kolom × 6 baris
  for (let i = 0; i < 42; i++) {
    if (b[i] === '-') continue;
    const x = i % 7, y = Math.floor(i / 7);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      if ([1, 2, 3].every((k) => x + dx * k >= 0 && x + dx * k < 7 && y + dy * k < 6 && b[(y + dy * k) * 7 + x + dx * k] === b[i])) return b[i];
    }
  }
  return b.includes('-') ? '' : 'draw';
}
export const fourRow = () => game('four', '🔴 Empat Sebaris', 'Jatuhkan koin. Siapa duluan 4 berderet?',
  (a, b) => ({ players: [a, b], board: '-'.repeat(42), turn: a, winner: '' }),
  (g, act) => {
    const drop = (x) => act((s) => {
      for (let y = 5; y >= 0; y--) {
        const i = y * 7 + x;
        if (s.board[i] !== '-') continue;
        const p = s.players.indexOf(s.turn);
        const board = s.board.slice(0, i) + p + s.board.slice(i + 1);
        const end = four(board);
        return { ...s, board, turn: s.players[1 - p], winner: end === 'draw' ? 'draw' : end ? s.turn : '' };
      }
      return null;
    });
    return [h('p.muted', {}, g.winner ? (g.winner === 'draw' ? '🤝 Seri!' : `🏆 ${who(g.winner)} menang!`) : `${turnText(g)} · kamu ${g.players[0] === S.user.uid ? '🔴' : '🟡'}`),
      h('div.four', {}, [...g.board].map((c, i) => h('button', { onclick: () => drop(i % 7) }, c === '0' ? '🔴' : c === '1' ? '🟡' : '')))];
  });

// ---------- Jujur atau Tantangan ----------
const TRUTH = ['Kenapa kamu sayang aku?', 'Siapa yang paling kamu sayang?', 'Apa yang bikin kamu jatuh cinta sama aku?', 'Hal apa dari aku yang paling kamu kangenin?',
  'Pernah cemburu sama siapa? Ceritain!', 'Masih suka kepikiran mantan nggak? Jujur!', 'Kebiasaanku yang paling nyebelin apa?', 'Apa yang belum berani kamu bilang ke aku?',
  'Pernah bohong apa ke aku?', 'Kalau kita berantem, kamu maunya aku ngapain?', 'Momen sama aku yang paling kamu ingat?', 'Kamu bayangin kita 5 tahun lagi gimana?',
  'Pilih satu: aku, HP, atau makan? Kenapa?', 'Apa yang paling kamu takutin dari hubungan kita?'];
const DARE = ['Pergi ke warung, jajan, terus kasih lihat jajanannya', 'Salim ke orang yang lebih tua di dekatmu', 'Ajak satu orang foto bareng (bilang dulu baik-baik)',
  'Bilang "aku sayang kamu" keras-keras di teras rumah', 'Joget 10 detik tanpa musik', 'Nyanyi satu lagu buat aku', 'Minum segelas air sambil bilang kangen aku',
  'Peluk bantal dan pura-pura itu aku', 'Bantu beres-beres satu hal di rumah', 'Tunjukin muka paling jelek', 'Bilang ke orang rumah "hari ini aku lagi bahagia"',
  'Push up 5 kali sambil sebut namaku', 'Gambar muka aku di kertas', 'Beli atau ambil camilan, terus suapin ke kamera'];
export const truthDare = () => game('tod', '💌 Jujur atau Tantangan', 'Gantian pilih kartu. Jujur dijawab di chat, tantangan dibuktikan pakai video pendek.',
  (a, b) => ({ players: [a, b], turn: a, card: '', kind: '', winner: '' }),
  (g, act) => {
    const mine = g.turn === S.user.uid;
    const pick = (kind, list) => act((s) => ({ ...s, kind, card: list.filter((c) => c !== s.card)[rand(list.length - 1)] }));
    const done = () => act((s) => ({ ...s, card: '', kind: '', turn: s.players.find((id) => id !== s.turn) }));
    const dare = g.kind === 'Tantangan';
    return [h('p.muted', {}, turnText(g)),
      g.card && h('div.card.tod', {}, h('small', {}, g.kind), h('h3', {}, g.card)),
      mine && !g.card && h('div.row', {}, h('button.primary', { onclick: () => pick('Jujur', TRUTH) }, '🤍 Jujur'), h('button.primary', { onclick: () => pick('Tantangan', DARE) }, '🔥 Tantangan')),
      mine && g.card && dare && h('button.primary', { onclick: () => run(async () => { if (await recordProof(`🔥 Tantangan: ${g.card}`)) done(); }) }, '🎥 Rekam bukti'),
      mine && g.card && h('button.ghost', { onclick: done }, dare ? 'Selesai tanpa video' : 'Sudah dijawab ✅'),
      mine && g.card && h('button.ghost', { onclick: () => pick(g.kind, dare ? DARE : TRUTH) }, '🔁 Ganti kartu')];
  });
