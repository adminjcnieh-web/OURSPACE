// Tebak-tebakan: ibu kota, matematika, pengetahuan umum. Soal kalian sama, skornya diadu.
import { ref, onSnapshot, setDoc } from '../core/firebase.js';
import { h, run } from '../core/utils.js';
import { S, nameOf, track } from '../core/state.js';

const CATS = { kota: '🏙️ Ibu kota', mtk: '➗ Matematika', umum: '🧠 Pengetahuan umum' };
const KOTA = `Jepang|Tokyo
Korea Selatan|Seoul
Thailand|Bangkok
Malaysia|Kuala Lumpur
Filipina|Manila
Vietnam|Hanoi
Tiongkok|Beijing
India|New Delhi
Arab Saudi|Riyadh
Turki|Ankara
Mesir|Kairo
Prancis|Paris
Italia|Roma
Jerman|Berlin
Spanyol|Madrid
Inggris|London
Rusia|Moskow
Amerika Serikat|Washington, D.C.
Kanada|Ottawa
Brasil|Brasilia
Australia|Canberra
Belanda|Amsterdam
provinsi Jawa Barat|Bandung
provinsi Jawa Tengah|Semarang
provinsi Jawa Timur|Surabaya
provinsi Sumatera Utara|Medan
provinsi Sumatera Barat|Padang
provinsi Sumatera Selatan|Palembang
provinsi Bali|Denpasar
provinsi Sulawesi Selatan|Makassar
provinsi Kalimantan Timur|Samarinda
provinsi Riau|Pekanbaru
provinsi Lampung|Bandar Lampung
provinsi Aceh|Banda Aceh
provinsi Maluku|Ambon
provinsi Nusa Tenggara Timur|Kupang`.split('\n').map((l) => l.split('|'));
// jawaban pertama = yang benar
const UMUM = `Planet terdekat dari Matahari?|Merkurius|Venus|Mars|Bumi
Planet terbesar di tata surya?|Jupiter|Saturnus|Neptunus|Uranus
Planet yang dijuluki planet merah?|Mars|Venus|Jupiter|Merkurius
Gas yang kita hirup untuk bernapas?|Oksigen|Nitrogen|Karbon dioksida|Helium
Gas yang diserap tumbuhan saat fotosintesis?|Karbon dioksida|Oksigen|Hidrogen|Helium
Rumus kimia air?|H2O|CO2|O2|NaCl
Hewan darat tercepat?|Cheetah|Singa|Kuda|Rusa
Hewan terbesar di dunia?|Paus biru|Gajah Afrika|Hiu paus|Jerapah
Mamalia yang bisa terbang?|Kelelawar|Tupai|Burung unta|Penguin
Tanggal kemerdekaan Indonesia?|17 Agustus 1945|1 Juni 1945|28 Oktober 1928|10 November 1945
Presiden pertama Indonesia?|Soekarno|Soeharto|Mohammad Hatta|B.J. Habibie
Pencipta lagu Indonesia Raya?|W.R. Supratman|Ismail Marzuki|C. Simanjuntak|Ibu Sud
Gunung tertinggi di dunia?|Everest|K2|Kilimanjaro|Fuji
Samudra terluas?|Pasifik|Atlantik|Hindia|Arktik
Candi Buddha terkenal di Magelang?|Borobudur|Prambanan|Penataran|Muara Takus
Danau terbesar di Indonesia?|Danau Toba|Danau Singkarak|Danau Poso|Danau Maninjau
Jumlah provinsi pulau Jawa (termasuk DKI dan DIY)?|6|5|4|7
Alat untuk mengukur suhu?|Termometer|Barometer|Higrometer|Altimeter
Organ yang memompa darah?|Jantung|Paru-paru|Hati|Ginjal
Jumlah warna pelangi yang biasa disebut?|7|5|6|8
Penemu bola lampu pijar yang paling terkenal?|Thomas Edison|Isaac Newton|Albert Einstein|Galileo
Benua terluas?|Asia|Afrika|Amerika|Eropa
Mata uang Jepang?|Yen|Won|Yuan|Ringgit
Negara dengan menara Eiffel?|Prancis|Italia|Inggris|Jerman
Satu abad sama dengan?|100 tahun|10 tahun|1000 tahun|50 tahun
Bagian tumbuhan yang menyerap air dari tanah?|Akar|Daun|Bunga|Buah`.split('\n').map((l) => l.split('|'));

function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function questions(cat, seed) {
  const rnd = seeded(seed), int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  if (cat === 'kota') return shuffle(KOTA, rnd).slice(0, 10).map(([place, city]) => ({
    q: `Ibu kota ${place}?`, right: city, options: shuffle([city, ...shuffle(KOTA.filter((k) => k[1] !== city), rnd).slice(0, 3).map((k) => k[1])], rnd),
  }));
  if (cat === 'umum') return shuffle(UMUM, rnd).slice(0, 10).map(([q, right, ...wrong]) => ({ q, right, options: shuffle([right, ...wrong], rnd) }));
  return Array.from({ length: 10 }, () => {
    const kind = int(0, 3), a = int(2, 12), b = int(2, 12), c = int(10, 90), d = int(10, 60);
    const [q, n] = kind === 0 ? [`${c} + ${d}`, c + d] : kind === 1 ? [`${c + d} − ${d}`, c] : kind === 2 ? [`${a} × ${b}`, a * b] : [`${a * b} ÷ ${a}`, b];
    const set = new Set([n]);
    while (set.size < 4) set.add(Math.max(0, n + int(-10, 10)));
    return { q: `${q} = ?`, right: String(n), options: shuffle([...set].map(String), rnd) };
  });
}

export function quizGame() {
  const box = h('div.card'), r = ref('games', 'quiz');
  let data = {}, cat = null, picked = null;
  const me = () => S.user.uid;
  const round = () => data[cat];
  const mine = () => round()?.play?.[me()] || { n: 0, score: 0 };
  const start = (key) => run(() => setDoc(r, { ...data, [key]: { seed: Math.floor(Math.random() * 1e9), play: {} } }));

  function answer(q, option) {
    if (picked) return;
    picked = option; draw();
    const current = cat;
    setTimeout(() => run(async () => {
      picked = null;
      const g = data[current], was = g.play[me()] || { n: 0, score: 0 };
      // tulis hanya bagianku supaya jawaban pasangan yang main bersamaan tidak tertimpa
      await setDoc(r, { [current]: { play: { [me()]: { n: was.n + 1, score: was.score + (option === q.right ? 1 : 0) } } } }, { merge: true });
    }), 900);
  }

  function draw() {
    const head = [h('h4', {}, '🧩 Tebak-tebakan'), h('div.chips', {}, Object.entries(CATS).map(([k, label]) =>
      h('button', { class: k === cat ? 'on' : '', onclick: () => { cat = k; picked = null; if (!data[k]) start(k); draw(); } }, label)))];
    if (!cat || !round()) return box.replaceChildren(...head, h('p.muted', {}, 'Pilih kategori. 10 soal, kalian dapat soal yang sama, adu skor!'));
    const my = mine(), theirs = round().play?.[S.partnerId] || { n: 0, score: 0 };
    const list = questions(cat, round().seed), q = list[my.n];
    const score = h('p.muted', {}, `Kamu ${my.score} (${my.n}/10) · ${nameOf(S.partnerId)} ${theirs.score} (${theirs.n}/10)`);
    const again = h('button.ghost', { onclick: () => { picked = null; start(cat); } }, 'Ronde baru');
    if (!q) {
      const result = theirs.n < 10 ? 'Tunggu dia selesai ya…' : my.score === theirs.score ? '🤝 Seri!' : my.score > theirs.score ? '🏆 Kamu menang!' : `🏆 ${nameOf(S.partnerId)} menang!`;
      return box.replaceChildren(...head, h('h3', {}, `Skormu ${my.score}/10`), h('p', {}, result), score, again);
    }
    box.replaceChildren(...head, score, h('small.muted', {}, `Soal ${my.n + 1} dari 10`), h('h3', {}, q.q),
      h('div.quiz-options', {}, q.options.map((o) => h('button.ghost', {
        class: picked ? (o === q.right ? 'right' : o === picked ? 'wrong' : '') : '', onclick: () => answer(q, o),
      }, o))), again);
  }
  track(onSnapshot(r, (s) => { data = s.data() || {}; draw(); }));
  draw();
  return box;
}
