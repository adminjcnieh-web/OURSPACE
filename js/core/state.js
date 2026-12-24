// State global + event bus sederhana.
export const S = { user: null, me: null, partnerId: null, partner: null, room: null, view: 'chat', unsubs: [] };

const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => bus.addEventListener(name, (e) => fn(e.detail));

export const nameOf = (id) => (id === S.user?.uid ? 'Kamu' : S.partner?.name || 'Pasanganmu');
export const isOnline = (u) => !!u?.online && u.lastSeen?.toMillis && Date.now() - u.lastSeen.toMillis() < 75000;
export const track = (unsub) => S.unsubs.push(unsub);
