// Celoteh pet selama Mamah Papah lagi marahan, sampai Rabu 30 Des 2026 berakhir (WIB).
const UNTIL = Date.parse('2026-12-31T00:00:00+07:00');

// dibaca Nanat (Mamah), pet menanyakan Papah
const MAH = [
  'Mah, Papah ke mana? Lagi marahan ya? 🥺',
  'Mah, cepet baikan sama Papah ya 🤍',
  'Mah… rumah sepi kalau Papah nggak ada',
  'Mah, Papah kok nggak main sama aku?',
  'Mah, aku kangen kita bertiga',
  'Mah, Mamah udah makan belum? Aku udah, kenyang banget',
  'Mah, jangan sedih ya, aku temenin',
  'Mah, peluk aku dulu sini 🤗',
  'Mah, Mamah sama Papah baik-baik aja kan?',
  'Mah, aku simpenin tempat buat Papah di sebelahku',
  'Mah, kalau capek marahnya, istirahat dulu yaa',
  'Mah, aku nggak pilih siapa-siapa, aku sayang dua-duanya',
  'Mah, nanti kalau udah baikan kita jalan-jalan lagi ya?',
  'Mah, Papah juga kangen nggak ya sama kita?',
  'Mah, tadi aku nungguin Papah di depan pintu 🚪',
  'Mah, senyum dikit dong, buat aku aja',
  'Mah, kalau masih kesel nggak papa, pelan-pelan aja',
  'Mah, aku gambar kita bertiga lho 🖍️',
  'Mah, jangan tidur sambil nangis ya',
  'Mah, Mamah jangan lupa minum 🥛',
  'Mah, aku doain Mamah sama Papah cepet baikan',
  'Mah, boneka aku aja bisa baikan, Mamah Papah juga bisa 🧸',
  'Mah, aku janji nggak nakal, asal Mamah Papah akur',
  'Mah, ceritain dong, aku dengerin kok 👂',
  'Mah, kalau kangen bilang aja, aku nggak ketawain',
  'Mah, bintang di Pulau Cinta lagi bagus, sayang kalau dilihat sendirian ✨',
  'Mah, aku bikinin teh anget ya (pura-pura) ☕',
  'Mah, Mamah hebat, hari ini udah bertahan',
  'Mah, ada aku di sini, nggak sendirian kok',
  'Mah, marahnya jangan lama-lama yaa… 🥹',
];
// dibaca Khai (Papah), pet menanyakan Mamah
const PAH = [
  'Pah, Mamah ke mana? Lagi marahan ya? 🥺',
  'Pah, cepet baikan sama Mamah ya 🤍',
  'Pah… sepi banget nggak ada ketawa Mamah',
  'Pah, Mamah kok belum jenguk aku?',
  'Pah, aku kangen kita bertiga',
  'Pah, Papah udah makan belum? Jangan skip ya',
  'Pah, jangan sedih ya, aku temenin',
  'Pah, sini aku peluk 🤗',
  'Pah, Papah nggak papa?',
  'Pah, tempat di sebelahku masih buat Mamah',
  'Pah, kalau kepala lagi panas, tarik napas dulu ya',
  'Pah, aku sayang Papah sama Mamah sama banyaknya',
  'Pah, nanti kalau udah baikan kita nyelam bareng ya? 🤿',
  'Pah, Mamah juga kangen nggak ya?',
  'Pah, aku jagain rumah, Papah istirahat aja',
  'Pah, senyum dikit dong 😊',
  'Pah, pelan-pelan aja, nggak usah dipaksa hari ini',
  'Pah, jangan begadang gara-gara kepikiran ya',
  'Pah, minum dulu, nanti pusing 🥛',
  'Pah, aku doain Papah sama Mamah cepet baikan',
  'Pah, kalau mau cerita, aku jago simpan rahasia 🤫',
  'Pah, kalau kangen Mamah, bilang baik-baik aja yaa',
  'Pah, aku janji jadi anak baik, asal Papah Mamah akur',
  'Pah, ava Papah duduk terus di bukit bintang, nungguin siapa hayo ✨',
  'Pah, Papah hebat kok, nggak apa-apa capek',
  'Pah, ada aku di sini, Papah nggak sendirian',
  'Pah, marahnya jangan lama-lama yaa… 🥹',
];

export const pleaActive = () => Date.now() < UNTIL;
const bags = {};
let last = '';
// diacak seperti kocokan kartu: semua kalimat keluar dulu sebelum ada yang berulang
export function nextPlea(papah) {
  const key = papah ? 'pah' : 'mah', all = papah ? PAH : MAH;
  if (!bags[key]?.length) bags[key] = all.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  let line = bags[key].pop();
  if (line === last && bags[key].length) { bags[key].unshift(line); line = bags[key].pop(); }
  return (last = line);
}
