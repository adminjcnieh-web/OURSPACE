// Register, login, profil, pairing dengan kode undangan, logout.
import {
  auth, roomRef, userRef, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, getDoc, getDocFromCache, setDoc, updateDoc, onSnapshot, serverTimestamp, arrayUnion, Timestamp,
} from '../core/firebase.js';
import { h, $, run, toast } from '../core/utils.js';
import { S } from '../core/state.js';

const screen = () => $('#gate');

const brand = (sub) => [h('div.logo', {}, '∞'), h('h1', {}, 'OURSPACE'), h('p.muted', {}, sub)];

export function showLogin() {
  let register = false;
  const draw = () => {
    screen().replaceChildren(h('div.gate-card', {},
      brand('Ruang pribadi untuk kita berdua.'),
      h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.target));
          const btn = e.submitter; btn.disabled = true;
          run(async () => {
            if (register) {
              sessionStorage.setItem('ourspace-name', f.name.trim());
              await createUserWithEmailAndPassword(auth, f.email, f.password);
            } else await signInWithEmailAndPassword(auth, f.email, f.password);
          }).finally(() => { btn.disabled = false; });
        },
      },
      register && h('input', { name: 'name', placeholder: 'Nama panggilan', required: true, maxLength: 40 }),
      h('input', { name: 'email', type: 'email', placeholder: 'Email', required: true, autocomplete: 'email' }),
      h('input', { name: 'password', type: 'password', placeholder: 'Kata sandi', required: true, minLength: 6,
        autocomplete: register ? 'new-password' : 'current-password' }),
      h('button.primary', { type: 'submit' }, register ? 'Buat akun' : 'Masuk')),
      h('button.link', { onclick: () => { register = !register; draw(); } },
        register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'),
      !register && h('button.link', {
        onclick: () => run(async () => {
          const email = $('input[name=email]', screen()).value;
          if (!email) return toast('Isi email dulu.');
          await sendPasswordResetEmail(auth, email);
          toast('Tautan reset dikirim jika email terdaftar.');
        }),
      }, 'Lupa kata sandi?')));
  };
  draw();
}

export async function ensureProfile(user) {
  const local = await getDocFromCache(userRef(user.uid)).catch(() => null);
  if (local?.exists()) return;
  const snap = await getDoc(userRef(user.uid));
  if (snap.exists()) return;
  await setDoc(userRef(user.uid), {
    name: sessionStorage.getItem('ourspace-name') || user.email.split('@')[0],
    photo: '', status: '', mood: '💜', online: true,
    lastSeen: serverTimestamp(), createdAt: serverTimestamp(),
  });
}

const newCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 karakter, tanpa bias modulo
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => chars[b % 32]).join('');
};
const invite = () => ({ inviteCode: newCode(), inviteExpires: Timestamp.fromMillis(Date.now() + 864e5) });

// Menunggu sampai room berisi dua anggota, lalu memanggil onReady(room).
export function pairing(user, onReady) {
  let unsub = null, done = false;

  const watch = () => {
    unsub?.();
    unsub = onSnapshot(roomRef(), (snap) => {
      const room = snap.data();
      if (!room) return choose();
      if (room.memberIds.length === 2) {
        S.room = room;
        if (!done) { done = true; onReady(); }
      } else waiting(room);
    }, () => choose()); // permission-denied = belum jadi anggota
    S.unsubs.push(unsub);
  };

  const waiting = (room) => {
    const expired = room.inviteExpires.toMillis() < Date.now();
    screen().hidden = false;
    screen().replaceChildren(h('div.gate-card', {},
      brand('Bagikan kode ini hanya kepada pasanganmu.'),
      h('div.code', {}, expired ? 'KEDALUWARSA' : room.inviteCode),
      !expired && h('button.primary', {
        onclick: () => run(async () => { await navigator.clipboard.writeText(room.inviteCode); toast('Kode disalin.'); }),
      }, 'Salin kode'),
      h('button.ghost', { onclick: () => run(() => updateDoc(roomRef(), invite())) }, 'Buat kode baru'),
      h('p.muted', {}, 'Berlaku 24 jam. Halaman ini otomatis lanjut setelah pasangan bergabung.'),
      h('button.link', { onclick: logout }, 'Keluar')));
  };

  const choose = () => {
    screen().hidden = false;
    screen().replaceChildren(h('div.gate-card', {},
      brand('Hubungkan akunmu dengan pasanganmu.'),
      h('button.primary', {
        onclick: () => run(async () => {
          try {
            await setDoc(roomRef(), { memberIds: [user.uid], ...invite(), createdAt: serverTimestamp() });
          } catch (e) {
            if (e.code === 'permission-denied') throw new Error('Room sudah ada atau emailmu tidak diizinkan. Masukkan kode undangan.');
            throw e;
          }
          watch();
        }),
      }, 'Buat room kita'),
      h('p.muted', {}, 'atau masukkan kode dari pasangan'),
      h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const code = new FormData(e.target).get('code').toString().trim().toUpperCase();
          run(async () => {
            try {
              await updateDoc(roomRef(), { memberIds: arrayUnion(user.uid), joinCode: code });
            } catch (err) {
              if (['permission-denied', 'not-found'].includes(err.code)) {
                throw new Error('Kode salah, kedaluwarsa, atau room sudah penuh.');
              }
              throw err;
            }
            watch();
          });
        },
      },
      h('input', { name: 'code', placeholder: 'KODE UNDANGAN', required: true, maxLength: 10, class: 'code-input' }),
      h('button.ghost', { type: 'submit' }, 'Gabung')),
      h('button.link', { onclick: logout }, 'Keluar')));
  };

  watch();
}

export async function logout() {
  await run(async () => {
    if (S.user) await updateDoc(userRef(S.user.uid), { online: false, lastSeen: serverTimestamp() }).catch(() => {});
    const { removePush } = await import('../notifications/notifications.js');
    await removePush().catch(() => {});
    await caches.delete('ourspace-media').catch(() => {});
    await signOut(auth);
    location.reload();
  });
}
