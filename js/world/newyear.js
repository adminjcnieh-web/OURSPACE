// Malam Tahun Baru: warga (NPC, bukan bisa diajak ngobrol) jalan ke puncak kemah mulai jam 23:30,
// ngumpul rame-rame (2 orang tiap 5 detik sampai ~20-an orang), terus pas jam 00:00 pesta kembang api + pada joget.
// Jendela acara dihitung dari tanggal asli HP, jadi otomatis balik tiap tahun, bukan cuma sekali doang.
import { rgb, BALL } from './engine.js';

const PEAK = [-97, 4]; // sama kayak PLACES.puncak, lokasi kemah
const FOOT = [-60, -3]; // titik mulai jalan, kira-kira di kaki gunung
export const COUNT = 22; // total warga yang ngumpul (diminta 15-30)
const WALK_SEC = 10; // lama jalan naik ke puncak
const SPAWN_GAP = 5; // detik antar gelombang kemunculan (2 NPC tiap gelombang)

const at = (y, mo, d, h, mi) => new Date(y, mo, d, h, mi, 0, 0).getTime();
// jendela acara: ngumpul dari 23:30 tgl 31 Des, pesta kembang api dari 00:00, selesai 00:20
function window_(now) {
  const d = new Date(now);
  // kalau sekarang awal Januari, patokan "31 Des"-nya itu tahun sebelumnya (acara nyebrang tahun)
  const y = d.getMonth() === 0 && d.getDate() <= 2 ? d.getFullYear() - 1 : d.getFullYear();
  const gatherStart = at(y, 11, 31, 23, 30), midnight = at(y, 11, 31, 24, 0); // jam 24:00 31 Des == 00:00 1 Jan
  return { gatherStart, midnight, partyEnd: midnight + 20 * 60000 };
}
// jalan pintas buat tes kapan aja tanpa perlu ngubah jam HP atau nunggu tengah malam beneran:
// buka websitenya pake "?nye=gather" (lihat NPC jalan & ngumpul) atau "?nye=party" (lihat kembang api + joget)
function testOverride() {
  if (typeof location === 'undefined') return null;
  try {
    const p = new URLSearchParams(location.search).get('nye');
    return p === 'gather' || p === 'party' ? p : null;
  } catch { return null; }
}
export function nyeInfo(now = Date.now()) {
  const test = testOverride();
  if (test === 'gather') return { active: true, party: false, t: 90, partyT: 0 }; // 90 detik: separuh lebih NPC udah nyampe, sisanya masih jalan
  if (test === 'party') return { active: true, party: true, t: 1800, partyT: (now / 1000) % 600 }; // kembang api terus nyala selama dites
  const { gatherStart, midnight, partyEnd } = window_(now);
  if (now < gatherStart || now > partyEnd) return { active: false };
  return { active: true, party: now >= midnight, t: (now - gatherStart) / 1000, partyT: Math.max(0, (now - midnight) / 1000) };
}

const seeded = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
// titik ngumpul di puncak: spiral biar gak numpuk satu titik
const spot = (i) => { const a = i * 2.399963, r = 1.3 + Math.sqrt(i) * .85; return [PEAK[0] + Math.cos(a) * r, PEAK[1] + Math.sin(a) * r]; };

// daftar NPC yang lagi kelihatan, siap digambar pakai avatarBoxes bawaan biar modelnya sama kayak pemain
export function nyeNPCs(now, focus) {
  const info = nyeInfo(now);
  if (!info.active || Math.hypot(focus.x - PEAK[0], focus.z - PEAK[1]) > 140) return [];
  const list = [];
  for (let i = 0; i < COUNT; i++) {
    const spawnAt = Math.floor(i / 2) * SPAWN_GAP;
    if (info.t < spawnAt) continue; // belum gelombangnya
    const [tx, tz] = spot(i), p = Math.min(1, (info.t - spawnAt) / WALK_SEC), walking = p < 1;
    const x = FOOT[0] + (tx - FOOT[0]) * p, z = FOOT[1] + (tz - FOOT[1]) * p;
    const toward = walking ? Math.atan2(tx - x, tz - z) : Math.atan2(PEAK[0] - x, PEAK[1] - z);
    const danceOffset = seeded(i * 7 + 3) * 2.8;
    const look = { shirt: Math.floor(seeded(i) * 14), hair: Math.floor(seeded(i + 50) * 10), pants: Math.floor(seeded(i + 90) * 8), hat: 0, gender: seeded(i + 30) > .5 ? 1 : 0 };
    const a = info.party
      ? { x, z, r: toward, emote: { k: 'dance', at: now - (((now / 1000 + danceOffset) % 2.8) * 1000) }, moving: false, stride: 0 }
      : { x, z, r: toward, moving: walking, stride: walking ? 1 : 0, phase: now / 95 + danceOffset * 10 };
    list.push({ a, look });
  }
  return list;
}

// ---------- kembang api di atas puncak kemah ----------
const PALETTES = [['#f87171', '#fde047'], ['#60a5fa', '#a78bfa'], ['#34d399', '#fde047'], ['#f472b6', '#facc15'], ['#38bdf8', '#ffffff'], ['#fb923c', '#f43f5e']];
const LAUNCH_EVERY = 1.15, SHELL_LIFE = 2.2, LANES = [-10, 0, 10];
const box = (x, y, z, sx, sy, sz, hex, glow = 1) => [x, y, z, sx, sy, sz, rgb(hex), 0, BALL, glow];

function addShell(list, n, laneDx, ht, partyT) {
  const age0 = n * LAUNCH_EVERY, age = partyT - age0;
  if (age < 0 || age > SHELL_LIFE) return;
  const seedBase = n * 97 + laneDx * 13;
  const cx = PEAK[0] + laneDx + (seeded(seedBase) - .5) * 14, cz = PEAK[1] + (seeded(seedBase + 1) - .5) * 14;
  if (age < .55) { list.push(box(cx, ht * (age / .55) + 1, cz, .16, .16, .16, '#fde047')); return; } // meluncur naik
  const burst = age - .55, life = burst / (SHELL_LIFE - .55), size = Math.max(.05, (1 - life) * .34), pal = PALETTES[Math.abs(n) % PALETTES.length];
  for (let i = 0; i < 20; i++) {
    const az = seeded(seedBase + i * 3) * Math.PI * 2, el = (seeded(seedBase + i * 3 + 1) - .5) * Math.PI, speed = 5 + seeded(seedBase + i * 3 + 2) * 4;
    const rad = speed * burst, x = cx + Math.cos(az) * Math.cos(el) * rad, y = ht + Math.sin(el) * rad - burst * burst * 1.4, z = cz + Math.sin(az) * Math.cos(el) * rad;
    list.push(box(x, Math.max(y, .3), z, size, size, size, i % 2 ? pal[0] : pal[1], Math.max(0, 1 - life)));
  }
}
export function fireworksBoxes(now) {
  const info = nyeInfo(now);
  if (!info.active || !info.party) return [];
  const list = [], maxN = Math.floor(info.partyT / LAUNCH_EVERY), minN = Math.max(0, Math.ceil((info.partyT - SHELL_LIFE) / LAUNCH_EVERY));
  for (const laneDx of LANES) { const ht = 14 + Math.abs(laneDx) * .4; for (let n = minN; n <= maxN; n++) addShell(list, n, laneDx, ht, info.partyT); }
  return list;
}
