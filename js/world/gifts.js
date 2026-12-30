// Kado romantis, lapak jual ikan, dan jajan.
import { h, run, toast } from '../core/utils.js';
import { modal, form } from '../core/utils.js';
import { S, nameOf } from '../core/state.js';
import { sendPush } from '../notifications/notifications.js';
import { FISH, fishSVG, fishTitle } from './fishing.js';
import { FOODS } from './fair.js';
import { sfx } from './sound.js';

// [ikon, nama, harga koin]
export const GIFTS = { mawar: ['🌹', 'Setangkai mawar', 10], buket: ['💐', 'Buket bunga', 30], coklat: ['🍫', 'Coklat', 15], boneka: ['🧸', 'Boneka beruang', 60], balon: ['🎈', 'Balon hati', 20], cincin: ['💍', 'Cincin', 500], surat: ['💌', 'Surat cinta', 0] };
const fishOf = (item) => FISH.find((f) => f.id === item.id) || FISH[0];
const art = (item) => { const el = h('div.art'); el.innerHTML = fishSVG(fishOf(item), item.m); return el; };

export function createGifts({ root, change, getState, love }) {
  const me = S.user.uid, partner = S.partnerId, shown = new Set();

  // kirim kado; take(s) mengambil koin/barang, mengembalikan false kalau tidak bisa
  async function send(gift, take) {
    let done = false;
    await change((s) => {
      done = false;
      if (take(s) === false) return false;
      s.gifts = [...(s.gifts || []), { ...gift, from: me, to: partner, at: Date.now(), seen: false }].slice(-30);
      done = true;
      return `${gift.icon} ${gift.name} terkirim ke ${nameOf(partner)} 💕`;
    });
    if (!done) return;
    love(); sfx('peluk');
    sendPush('message', `${gift.icon} ngasih kamu ${gift.name}. Buka di Pulau Cinta!`);
  }
  const pay = (cost) => (s) => {
    if (s.coins < cost) { toast('Koin kurang. Jual ikan atau panen dulu!'); return false; }
    s.coins -= cost;
    return true;
  };

  function menu() {
    const s = getState();
    const entries = [];
    for (const [kind, [icon, name, cost]] of Object.entries(GIFTS)) entries.push(h('button', {
      onclick: () => run(async () => {
        m.close();
        if (kind !== 'surat') return send({ kind, icon, name }, pay(cost));
        const v = await form('💌 Surat cinta', [{ name: 'text', label: 'Tulis untuk dia', type: 'textarea', required: true }], 'Kirim');
        if (v) return send({ kind, icon, name, text: v.text.slice(0, 300) }, () => true);
      }),
    }, `${icon} ${name} — ${cost ? `${cost} 🪙` : 'gratis'}`));
    for (const [flower, n] of Object.entries(s.bag || {})) entries.push(h('button', {
      onclick: () => run(() => { m.close(); return send({ kind: 'bunga', icon: flower.split(' ')[0], name: flower.split(' ').slice(1).join(' ') }, (st) => {
        if (!st.bag?.[flower]) return false;
        st.bag = { ...st.bag, [flower]: st.bag[flower] - 1 };
        if (!st.bag[flower]) delete st.bag[flower];
        return true;
      }); }),
    }, `${flower} dari kebunku (${n})`));
    (s.fish || []).slice(-6).forEach((item) => entries.push(h('button', {
      onclick: () => run(() => { m.close(); return send({ kind: 'ikan', icon: '🐟', name: fishTitle(fishOf(item), item.m), fish: { id: item.id, m: item.m } }, (st) => take(st, item)); }),
    }, `🐟 ${fishTitle(fishOf(item), item.m)} (hasil mancing)`)));
    const m = modal(`💝 Kasih hadiah ke ${nameOf(partner)}`, h('div.menu', {}, entries));
  }
  const take = (s, item) => {
    const i = (s.fish || []).findIndex((f) => f.t === item.t);
    if (i < 0) return false;
    s.fish = s.fish.filter((_, n) => n !== i);
    return true;
  };

  // munculkan kado yang belum dibuka
  function check(state) {
    const gift = (state.gifts || []).find((g) => g.to === me && !g.seen && !shown.has(g.at));
    if (!gift || root.querySelector('.w-gift')) return;
    shown.add(gift.at);
    let closing = false;
    const markSeen = () => {
      if (closing) return; closing = true;
      change((s) => { s.gifts = (s.gifts || []).map((g) => (g.at === gift.at && g.to === me ? { ...g, seen: true } : g)); return ''; }).catch(() => {});
    };
    const card = h('div.w-catch.w-gift.mitos', { onclick: (e) => { if (e.target === card) { card.remove(); markSeen(); } } },
      h('button.w-gift-x', { 'aria-label': 'Tutup', onclick: () => { card.remove(); markSeen(); } }, '✕'),
      h('small', {}, `HADIAH DARI ${nameOf(gift.from).toUpperCase()}`),
      gift.fish ? art(gift.fish) : h('div.big', {}, gift.icon), h('b', {}, gift.name), gift.text ? h('p', {}, gift.text) : '',
      h('button.primary', { onclick: () => { card.remove(); markSeen(); } }, 'Terima 💕'));
    root.append(card);
    sfx('hadiah');
    navigator.vibrate?.([100, 80, 100, 80, 250]);
    // jaga-jaga: kalau gak disentuh sama sekali, ilang sendiri (gak nyangkut nutupin layar terus)
    setTimeout(() => { if (card.isConnected) { card.remove(); markSeen(); } }, gift.text ? 20000 : 8000);
  }

  function sell() {
    const list = h('div.menu');
    const paint = () => {
      const fish = getState().fish || [], total = fish.reduce((n, f) => n + f.p, 0);
      list.replaceChildren(...(fish.length ? [
        h('button.primary', { onclick: () => run(() => sellItems(fish)) }, `💰 Jual semua (${fish.length}) = ${total} 🪙`),
        ...[...fish].reverse().map((item) => h('button.fish-row', { onclick: () => run(() => sellItems([item])) }, art(item), h('span', {}, `${fishTitle(fishOf(item), item.m)} · ${item.kg} kg`), h('b', {}, `${item.p} 🪙`))),
      ] : [h('p.muted', {}, 'Keranjang kosong. Mancing dulu yuk! 🎣')]));
    };
    const sellItems = async (items) => {
      await change((s) => {
        let got = 0;
        for (const item of items) if (take(s, item)) got += item.p;
        if (!got) return false;
        s.coins += got; sfx('koin');
        return `Laku! +${got} 🪙`;
      });
      paint();
    };
    paint();
    modal('🐟 Lapak ikan', list);
  }

  function food(eat) {
    const m = modal('🍢 Jajan di pasar malam', h('div.menu', {}, Object.entries(FOODS).flatMap(([id, [icon, name, cost]]) => [
      h('button', { onclick: () => run(async () => {
        m.close();
        let ok = false;
        await change((s) => { ok = pay(cost)(s); return ok && `${icon} Nyam! ${name}`; });
        if (ok) { eat(id); sfx('makan'); }
      }) }, `${icon} ${name} — ${cost} 🪙`),
      h('button.ghost', { onclick: () => run(() => { m.close(); return send({ kind: 'jajan', icon, name }, pay(cost)); }) }, `${icon} Traktir ${nameOf(partner)}`),
    ])));
  }
  return { menu, check, sell, food };
}
