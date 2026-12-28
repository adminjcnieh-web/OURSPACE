// Titik masuk: autentikasi → pairing → aplikasi.
import { auth, roomRef, userRef, onAuthStateChanged, onSnapshot, updateDoc, serverTimestamp } from './core/firebase.js';
import { firebaseConfig } from './config/firebase-config.js';
import { h, $, run, avatar, toast } from './core/utils.js';
import { S, emit, on, track, isOnline } from './core/state.js';
import { showLogin, ensureProfile, pairing } from './auth/auth.js';
import { initChat } from './chat/chat.js';
import { preview } from './chat/composer.js';
import { initGallery } from './gallery/gallery.js';
import { initCalls } from './calls/calls.js';
import { initStories } from './extras/stories.js';
import { initShared, notesView, calendarView, musicView, memoriesView, showFavorites, anniversaryCard } from './extras/shared.js';
import { gamesView } from './extras/games.js';
import { initSettings, applyLook } from './extras/settings.js';
import { initPet, doAction, pet } from './universe/pet.js';
import { initSky } from './universe/sky.js';
import { initUpdate } from './core/update.js';
import { refreshPush } from './notifications/notifications.js';

const NAV = [['chat', '💬', 'Chat'], ['pet', '🐾', 'Pet'], ['sky', '🌌', 'Sky'], ['games', '🎮', 'Games'], ['gallery', '🖼️', 'Galeri'], ['calls', '📞', 'Panggilan'], ['more', '✨', 'Kita'], ['settings', '⚙️', 'Atur']];

applyLook();
initUpdate();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);

if (firebaseConfig.apiKey.startsWith('ISI_')) {
  $('#gate').replaceChildren(h('div.gate-card', {}, h('div.logo', {}, '∞'), h('h1', {}, 'OURSPACE'),
    h('p', {}, 'Aplikasi belum dikonfigurasi.'),
    h('p.muted', {}, 'Isi js/config/firebase-config.js mengikuti docs/SETUP.md.')));
} else {
  onAuthStateChanged(auth, (user) => run(async () => {
    if (!user) return showLogin();
    if (S.user) return;
    S.user = user;
    await ensureProfile(user);
    pairing(user, start);
  }));
}

function setView(view) {
  S.view = view;
  document.body.dataset.view = view;
  if (view !== 'chat') document.body.classList.remove('chat-open');
  document.querySelectorAll('.rail button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
  emit('view', view);
}

// Tombol kembali HP mundur satu langkah di dalam aplikasi, bukan langsung keluar.
function backButton() {
  let leaving = 0;
  const guard = () => { if (!history.state?.guard) history.pushState({ guard: true }, ''); };
  document.addEventListener('click', guard, true); // Chrome butuh sentuhan pengguna
  guard();
  addEventListener('popstate', () => {
    const layer = [...document.querySelectorAll('.backdrop, .viewer')].at(-1);
    if (layer) layer.querySelector('[aria-label="Tutup"]')?.click();
    else if (document.querySelector('.call')) { /* panggilan tetap berjalan */ }
    else if (S.view !== 'chat') setView('chat');
    else if (document.body.classList.contains('chat-open') && innerWidth <= 800) document.body.classList.remove('chat-open');
    else if (Date.now() - leaving > 2500) { leaving = Date.now(); toast('Tekan kembali sekali lagi untuk keluar'); }
    else return history.back();
    guard();
  });
}

function start() {
  $('#gate').hidden = true;
  $('#app').hidden = false;
  S.partnerId = S.room.memberIds.find((id) => id !== S.user.uid);

  $('#rail').replaceChildren(...NAV.map(([view, icon, label]) =>
    h('button', { 'data-view': view, onclick: () => setView(view) }, h('span', {}, icon), h('small', {}, label), view === 'chat' && h('b.badge', { id: 'badge', hidden: true }))));

  buildList();
  initChat($('#view-chat'));
  initGallery($('#view-gallery'));
  initCalls($('#view-calls'));
  initSky($('#view-sky'));
  initPet($('#view-pet'));
  on('view', (v) => { if (v === 'pet' && pet) doAction('visit', true); });
  initShared();
  buildMore($('#view-more'));
  let gamesBuilt = false; // dibuat saat pertama dibuka
  on('view', (v) => {
    if (v !== 'games' || gamesBuilt) return;
    gamesBuilt = true;
    $('#view-games').replaceChildren(h('header.page-head', {}, h('h2', {}, '🎮 Games')), h('div.scroll', {}, gamesView()));
  });
  initSettings($('#view-settings'));
  setView('chat');
  backButton();
  presence();

  track(onSnapshot(userRef(S.user.uid), (s) => { S.me = s.data(); emit('me'); }));
  track(onSnapshot(userRef(S.partnerId), (s) => { S.partner = s.data(); emit('presence'); drawInfo(); }));
  track(onSnapshot(roomRef(), (s) => { S.room = s.data(); emit('room'); drawInfo(); }));
  refreshPush();
}

function buildList() {
  const row = h('button.conversation', { onclick: () => { document.body.classList.add('chat-open'); setView('chat'); } });
  let last = [];
  const draw = () => {
    const m = last.at(-1);
    const unread = last.filter((x) => x.from !== S.user.uid && !x.readAt).length;
    row.replaceChildren(avatar(S.partner, isOnline(S.partner) ? 'online' : ''),
      h('div', {}, h('b', {}, S.partner?.name || 'Pasanganmu'), h('small', {}, m ? preview(m) : 'Belum ada pesan')),
      unread ? h('span.badge', {}, unread > 99 ? '99+' : String(unread)) : '');
    const badge = $('#badge');
    badge.hidden = !unread;
    badge.textContent = unread > 99 ? '99+' : String(unread);
    document.title = unread ? `(${unread}) OURSPACE` : 'OURSPACE';
  };
  $('#list').replaceChildren(h('header.page-head', {}, h('h1.wordmark', {}, 'OURSPACE')), initStories(), row);
  on('messages', (m) => { last = m; draw(); });
  on('presence', draw);
}

function buildMore(root) {
  const content = h('div.scroll');
  const items = [['📝', 'Catatan', notesView], ['📅', 'Kalender', calendarView], ['🎵', 'Lagu', musicView], ['💞', 'Kenangan', memoriesView]];
  const cache = new Map(); // view dibuat sekali agar listener tidak berlipat
  const tabs = h('div.chips', {}, items.map(([icon, label, make], i) => h('button', {
    class: i === 0 ? 'on' : '',
    onclick: (e) => {
      [...tabs.children].forEach((c) => c.classList.toggle('on', c === e.currentTarget));
      if (!cache.has(label)) cache.set(label, make());
      content.replaceChildren(cache.get(label));
    },
  }, `${icon} ${label}`)), h('button', { onclick: () => run(showFavorites) }, '⭐ Favorit'));
  root.replaceChildren(h('header.page-head', {}, h('h2', {}, 'Kita'), tabs), content);
  setTimeout(() => tabs.firstChild.click(), 0);
}

function drawInfo() {
  const p = S.partner;
  $('#info').replaceChildren(
    h('div.card.profile', {}, avatar(p, 'big'), h('h3', {}, p?.name || '…'),
      h('p.muted', {}, isOnline(p) ? '● Online' : 'Offline'),
      h('p', {}, `${p?.mood || ''} ${p?.status || ''}`)),
    anniversaryCard(),
    h('button.ghost', { onclick: () => setView('gallery') }, '🖼️ Buka Shared Gallery'),
    h('button.ghost', { onclick: () => run(showFavorites) }, '⭐ Pesan favorit'));
}

function presence() {
  const set = (online) => updateDoc(userRef(S.user.uid), { online, lastSeen: serverTimestamp() }).catch(() => {});
  const sync = () => set(document.visibilityState === 'visible');
  sync();
  setInterval(() => { if (document.visibilityState === 'visible') set(true); emit('presence'); }, 30000);
  document.addEventListener('visibilitychange', sync);
  addEventListener('pagehide', () => set(false));
}
