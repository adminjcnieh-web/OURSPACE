// Profil, status, tema, wallpaper, notifikasi, logout.
import { userRef, updateDoc } from '../core/firebase.js';
import { h, run, form, avatar, toast } from '../core/utils.js';
import { S, on } from '../core/state.js';
import { imageData } from '../media/processing.js';
import { enableNotifications, workerUrl, saveWorker, subscribeDevice, testPush } from '../notifications/notifications.js';
import { logout } from '../auth/auth.js';

export const THEMES = { midnight: 'Midnight Purple', rose: 'Soft Rose', ocean: 'Electric Ocean' };
export const WALLPAPERS = { aurora: 'Aurora', stars: 'Bintang', plain: 'Polos', custom: 'Foto sendiri' };

const read = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { toast('Penyimpanan browser penuh.', 'error'); } };

function closedCard() {
  const link = h('input', { type: 'url', placeholder: 'https://....workers.dev', autocomplete: 'off' });
  workerUrl().then((url) => { link.value = url; }).catch(() => {});
  return h('div.card', {}, h('h4', {}, '🔔 Notif saat web ditutup'),
    h('p.muted', {}, 'Link worker cukup diisi sekali oleh salah satu. Tombol "Aktifkan" harus ditekan di kedua HP.'),
    link,
    h('button.ghost', { onclick: () => run(async () => { await saveWorker(link.value); toast('Link disimpan.'); }) }, 'Simpan link'),
    h('button.primary', { onclick: () => run(async () => { await subscribeDevice(); toast('Notif aktif di HP ini.'); }) }, 'Aktifkan di HP ini'),
    h('button.ghost', { onclick: () => run(async () => { await testPush(); toast('Tes dikirim. Cek notifikasimu.'); }) }, 'Tes notif'));
}

export function applyLook() {
  document.documentElement.dataset.theme = read('os-theme', 'midnight');
  const wp = read('os-wallpaper', 'aurora');
  document.documentElement.dataset.wallpaper = wp;
  const img = read('os-wallpaper-img', '');
  document.documentElement.style.setProperty('--wallpaper', wp === 'custom' && img.startsWith('data:image/') ? `url("${img}")` : 'none');
}

export function initSettings(root) {
  const update = (data) => updateDoc(userRef(S.user.uid), data);
  const photo = h('input', {
    type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true,
    onchange: () => run(async () => {
      const data = photo.files[0] && await imageData(photo.files[0], 256, 0.8);
      if (!data) return;
      await update({ photo: data });
      toast('Foto profil diperbarui.');
    }),
  });
  const wall = h('input', {
    type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true,
    onchange: () => run(async () => {
      const data = wall.files[0] && await imageData(wall.files[0], 1400, 0.72);
      if (!data) return;
      write('os-wallpaper-img', data);
      write('os-wallpaper', 'custom');
      applyLook(); draw();
    }),
  });

  const chips = (map, key, def, after) => h('div.chips', {}, Object.entries(map).map(([k, label]) =>
    h('button', {
      class: read(key, def) === k ? 'on' : '',
      onclick: () => { if (k === 'custom') return wall.click(); write(key, k); applyLook(); after(); },
    }, label)));

  function draw() {
    const me = S.me || {};
    root.replaceChildren(h('header.page-head', {}, h('h2', {}, 'Pengaturan')),
      h('div.scroll', {},
        h('div.card.profile', {}, avatar(me, 'big'),
          h('h3', {}, me.name || ''), h('p.muted', {}, `${me.mood || ''} ${me.status || 'Belum ada status'}`), h('small.muted', {}, S.user.email),
          h('div.row', {},
            h('button.ghost', { onclick: () => photo.click() }, 'Ganti foto'),
            h('button.ghost', {
              onclick: () => run(async () => {
                const v = await form('Profil & status', [
                  { name: 'name', label: 'Nama', value: me.name, required: true },
                  { name: 'mood', label: 'Mood', options: ['💜', '😊', '🥰', '😴', '😔', '😤', '🤒', '📚', '💼'].map((e) => [e, e]), value: me.mood },
                  { name: 'status', label: 'Status', value: me.status },
                ]);
                if (v) await update({ name: v.name.slice(0, 40), mood: v.mood, status: v.status.slice(0, 140) });
              }),
            }, 'Edit profil'))),
        h('div.card', {}, h('h4', {}, 'Tema'), chips(THEMES, 'os-theme', 'midnight', draw)),
        h('div.card', {}, h('h4', {}, 'Wallpaper chat'), chips(WALLPAPERS, 'os-wallpaper', 'aurora', draw)),
        h('div.card', {}, h('h4', {}, 'Notifikasi'),
          h('p.muted', {}, 'Pesan, foto, voice note, panggilan, dan pengingat.'),
          h('button.primary', { onclick: () => run(enableNotifications) }, 'Aktifkan notifikasi')),
        closedCard(),
        h('div.card', {}, h('h4', {}, 'Privasi'),
          h('p.muted', {}, 'Koneksi terenkripsi (HTTPS) dan akses dibatasi untuk dua akun. OURSPACE TIDAK menerapkan enkripsi end-to-end: pemilik project Firebase & akun Drive secara teknis dapat melihat data.')),
        h('button.ghost.danger', { onclick: logout }, 'Keluar')),
      photo, wall);
  }
  on('me', draw);
  draw();
}
