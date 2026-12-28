// Angka di sini HARUS sama dengan firestore-baru.rules.
export const ACTIONS = {
  // aksi: [ikon, label, xp, koin, jeda menit, efek pada indikator, kalimat aktivitas]
  feed: ['🍣', 'Makan', 5, 2, 10, { full: 30, happy: 5 }, 'memberi makan'],
  drink: ['🥛', 'Minum', 3, 1, 10, { full: 10, energy: 5 }, 'memberi minum'],
  bath: ['🛁', 'Mandi', 6, 2, 60, { clean: 50, happy: -5 }, 'memandikan'],
  pet: ['🤚', 'Elus', 2, 1, 1, { love: 12, happy: 6 }, 'mengelus'],
  play: ['🎾', 'Main', 8, 3, 5, { happy: 20, energy: -12, full: -6, love: 5 }, 'bermain dengan'],
  sleep: ['🌙', 'Tidur', 4, 1, 60, { energy: 60 }, 'menidurkan'],
  gift: ['🎁', 'Hadiah', 5, 0, 30, { happy: 18, love: 15 }, 'memberi hadiah ke'],
  walk: ['🌳', 'Jalan', 10, 4, 60, { happy: 18, energy: -15, clean: -12, love: 8 }, 'mengajak jalan'],
  visit: ['👀', 'Berkunjung', 0, 0, 1, {}, 'mengunjungi'],
  memory: ['⭐', 'Kenangan', 0, 0, 1, {}, 'membuka kenangan bersama'],
};
// id: [aksi, target, xp, koin, judul]
export const DAILY = {
  d_feed: ['feed', 2, 10, 8, 'Beri makan 2 kali'],
  d_play: ['play', 1, 10, 6, 'Bermain bersama'],
  d_pet: ['pet', 3, 8, 5, 'Elus 3 kali'],
  d_visit: ['visit', 1, 5, 3, 'Kunjungi OUR PET'],
  d_memory: ['memory', 1, 5, 3, 'Buka satu kenangan di OUR SKY'],
};
export const WEEKLY = {
  w_feed: ['feed', 10, 30, 25, 'Beri makan 10 kali'],
  w_walk: ['walk', 3, 30, 20, 'Jalan-jalan 3 kali'],
  w_bath: ['bath', 3, 25, 20, 'Mandikan 3 kali'],
};
// id: [slot, ikon, nama, harga]
export const SHOP = {
  fish: ['food', '🐟', 'Ikan', 10], cake: ['food', '🍰', 'Kue', 20],
  ball: ['toy', '⚽', 'Bola', 15], yarn: ['toy', '🧶', 'Benang', 25],
  party: ['hat', '🥳', 'Topi pesta', 30], crown: ['hat', '👑', 'Mahkota', 80],
  bow: ['acc', '🎀', 'Pita', 25], glasses: ['acc', '👓', 'Kacamata', 40],
  cap: ['hat', '🧢', 'Topi', 35], beanie: ['hat', '🧶', 'Kupluk', 40], santa: ['hat', '🎅', 'Topi Natal', 30],
  shirt: ['outfit', '👕', 'Kaos', 30], hoodie: ['outfit', '🧥', 'Hoodie', 50], dress: ['outfit', '👗', 'Gaun', 60], suit: ['outfit', '🤵', 'Jas', 70],
};
// Lama kegiatan (menit). Elus hanya sebentar.
export const DURATION = { feed: 60, drink: 15, bath: 30, sleep: 120, play: 30, walk: 45, gift: 10 };
export const DOING = { feed: '🍽️ Lagi makan', drink: '🥛 Lagi minum', bath: '🛁 Lagi mandi', sleep: '🌙 Lagi tidur', play: '🎾 Lagi main', walk: '🌳 Lagi jalan-jalan', gift: '🎁 Lagi buka hadiah' };
export const SPECIES = { cat: 'Kucing', dog: 'Anjing', bunny: 'Kelinci', bear: 'Beruang', dragon: 'Naga mini' };

export const STAT_NAMES = { full: 'Kenyang', happy: 'Senang', energy: 'Energi', clean: 'Bersih', love: 'Sayang' };
const DECAY = { full: 4, happy: 3, energy: 3, clean: 2, love: 2 }; // per jam
export const dayNo = (ms = Date.now()) => Math.floor((ms + 25200000) / 86400000); // WIB
export const weekNo = (d) => Math.floor((d + 3) / 7);
export const levelOf = (xp) => Math.floor(xp / 100) + 1;

// Turun seiring waktu, tidak pernah di bawah 10 (hewan tidak bisa mati).
// rawat otomatis: semua bar penuh sampai Rabu 30 Des 2026 berakhir (WIB), lalu turun pelan dari penuh
const AUTO_UNTIL = Date.parse('2026-12-31T00:00:00+07:00');
export function current(pet) {
  const now = Date.now(), at = pet.statsAt?.toMillis?.() ?? now, covered = at < AUTO_UNTIL;
  const hours = Math.max(0, (now - (covered ? AUTO_UNTIL : at)) / 3600000);
  return Object.fromEntries(Object.keys(DECAY).map((k) => [k, Math.round(Math.max(10, (covered ? 100 : pet.stats[k]) - DECAY[k] * hours))]));
}
