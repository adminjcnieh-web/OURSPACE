// Mini games real-time (menu pilihan).
import { quizGame } from './quiz.js';
import { punchGame } from './arcade.js';
import { raceCard } from '../world/race.js';
import { boardGame } from './board.js';
import { worldCard } from '../world/world.js';
import { snakes, memoryGame, fourRow, truthDare } from './more.js';
import { ref, onSnapshot, setDoc, runTransaction, db } from '../core/firebase.js';
import { h, run } from '../core/utils.js';
import { S, nameOf, track } from '../core/state.js';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winnerOf = (b) => {
  const line = LINES.find(([a, c, d]) => b[a] !== '-' && b[a] === b[c] && b[a] === b[d]);
  return line ? b[line[0]] : b.includes('-') ? null : 'draw';
};

function ticTacToe() {
  const box = h('div.card');
  const r = ref('games', 'ttt');
  const restart = () => setDoc(r, { board: '---------', turn: S.user.uid, x: S.user.uid });
  let state = null;
  const move = (i) => {
    const g = state;
    if (!g || g.turn !== S.user.uid || g.board[i] !== '-' || winnerOf(g.board)) return;
    const mark = g.x === S.user.uid ? 'X' : 'O';
    return setDoc(r, { ...g, board: g.board.slice(0, i) + mark + g.board.slice(i + 1), turn: S.partnerId });
  };
  track(onSnapshot(r, (s) => {
    const g = s.data();
    state = g;
    const win = g && winnerOf(g.board);
    const status = !g ? 'Belum ada permainan.' : win === 'draw' ? 'Seri!'
      : win ? `${nameOf((win === 'X') === (g.x === S.user.uid) ? S.user.uid : S.partnerId)} menang! 🎉`
      : g.turn === S.user.uid ? 'Giliranmu' : `Giliran ${nameOf(g.turn)}`;
    box.replaceChildren(h('h4', {}, 'Tic-Tac-Toe'), h('p.muted', {}, status),
      g ? h('div.ttt', {}, [...g.board].map((c, i) => h('button', { onclick: () => run(() => move(i)) }, c === '-' ? '' : c))) : '',
      h('button.ghost', { onclick: () => run(restart) }, 'Permainan baru'));
  }));
  return box;
}

function rps() {
  const box = h('div.card');
  const r = ref('games', 'rps');
  const icons = { rock: '✊', paper: '✋', scissors: '✌️' };
  const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  const pick = (choice) => runTransaction(db, async (tx) => {
    const g = (await tx.get(r)).data() || { picks: {}, score: {} };
    let picks = Object.keys(g.picks).length === 2 ? {} : { ...g.picks };
    if (picks[S.user.uid]) return;
    picks[S.user.uid] = choice;
    const score = { ...g.score };
    const other = picks[S.partnerId];
    if (other && other !== choice) {
      const w = beats[choice] === other ? S.user.uid : S.partnerId;
      score[w] = (score[w] || 0) + 1;
    }
    tx.set(r, { picks, score });
  });
  track(onSnapshot(r, (s) => {
    const g = s.data() || { picks: {}, score: {} };
    const mine = g.picks[S.user.uid], theirs = g.picks[S.partnerId], both = mine && theirs;
    const status = both ? `${icons[mine]} vs ${icons[theirs]} — ${mine === theirs ? 'Seri' : beats[mine] === theirs ? 'Kamu menang!' : `${nameOf(S.partnerId)} menang!`}`
      : mine ? 'Menunggu pasanganmu…' : theirs ? `${nameOf(S.partnerId)} sudah memilih. Giliranmu!` : 'Pilih senjatamu.';
    box.replaceChildren(h('h4', {}, 'Batu · Gunting · Kertas'), h('p.muted', {}, status),
      h('div.row', {}, Object.entries(icons).map(([k, v]) => h('button.big-emoji', { disabled: !!mine && !both, onclick: () => run(() => pick(k)) }, v))),
      h('small.muted', {}, `Skor — Kamu ${g.score[S.user.uid] || 0} : ${g.score[S.partnerId] || 0} ${nameOf(S.partnerId)}`));
  }));
  return box;
}

const GAMES = [['💞 Pulau Cinta', worldCard], ['🧩 Tebak-tebakan', quizGame], ['🏁 Balap 3D', raceCard], ['🥊 Samsak', punchGame], ['🎲 Keliling Kota', boardGame], ['🐍 Ular Tangga', snakes], ['🃏 Cocok Kartu', memoryGame], ['🔴 Empat Sebaris', fourRow],
  ['💌 Jujur/Tantangan', truthDare], ['❌ Tic-Tac-Toe', ticTacToe], ['✊ Suit', rps]];

export function gamesView() {
  const stage = h('div'), made = [];
  const chips = h('div.chips.game-menu', {}, GAMES.map(([label], i) => h('button', { onclick: () => show(i) }, label)));
  function show(i) {
    made[i] ||= GAMES[i][1]();
    [...chips.children].forEach((c, n) => c.classList.toggle('on', n === i));
    stage.replaceChildren(made[i]);
  }
  show(0);
  return h('div', {}, chips, stage);
}
