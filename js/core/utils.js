// Helper DOM aman (tanpa innerHTML untuk data pengguna → mencegah XSS).
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style') el.style.cssText = v;
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const uid = () => crypto.randomUUID().replace(/-/g, '');

// ---------- waktu ----------
export const toDate = (ts) => (ts?.toDate ? ts.toDate() : ts ? new Date(ts) : new Date());
export const fmtTime = (ts) => toDate(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const fmtDate = (ts, opt = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  toDate(ts).toLocaleDateString('id-ID', opt);
export const dayKey = (ts) => {
  const d = toDate(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export function dayLabel(ts) {
  const today = new Date();
  const yest = new Date(Date.now() - 864e5);
  if (dayKey(ts) === dayKey(today)) return 'Hari ini';
  if (dayKey(ts) === dayKey(yest)) return 'Kemarin';
  return fmtDate(ts, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
export const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- UI ----------
export function toast(msg, type = 'info') {
  const el = h('div.toast', { class: type, role: 'status' }, msg);
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 4500);
}

export function errorText(e) {
  const map = {
    'auth/invalid-credential': 'Email atau kata sandi salah.',
    'auth/email-already-in-use': 'Email sudah terdaftar. Silakan masuk.',
    'auth/weak-password': 'Kata sandi minimal 6 karakter.',
    'auth/invalid-email': 'Format email tidak valid.',
    'auth/admin-restricted-operation': 'Pendaftaran sudah ditutup.',
    'permission-denied': 'Akses ditolak.',
    unavailable: 'Tidak ada koneksi.',
  };
  return map[e?.code] || e?.message || String(e);
}

export const run = async (fn) => {
  try { return await fn(); } catch (e) { console.error(e); toast(errorText(e), 'error'); }
};

export function modal(title, body, { wide = false, onClose } = {}) {
  const close = () => { back.remove(); onClose?.(); };
  const back = h('div.backdrop', { onclick: (e) => e.target === back && close() },
    h('div.modal', { class: wide ? 'wide' : '', role: 'dialog', 'aria-label': title },
      h('header', {}, h('h3', {}, title), h('button.icon', { onclick: close, 'aria-label': 'Tutup' }, '✕')),
      h('div.modal-body', {}, body)));
  document.body.append(back);
  return { close, el: back };
}

export function actions(title, list) {
  const m = modal(title, h('div.menu', {}, list.filter(Boolean).map(([label, fn, cls]) =>
    h('button', { class: cls || '', onclick: () => { m.close(); run(fn); } }, label))));
  return m;
}

export function confirmBox(text, yes = 'Ya') {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const m = modal('Konfirmasi', h('div', {},
      h('p', {}, text),
      h('div.row.end', {},
        h('button.ghost', { onclick: () => m.close() }, 'Batal'),
        h('button.primary', { onclick: () => { finish(true); m.close(); } }, yes))),
    { onClose: () => finish(false) });
  });
}

// fields: [{name,label,type,value,required,options}]
export function form(title, fields, submitLabel = 'Simpan') {
  return new Promise((resolve) => {
    let result = null;
    const inputs = fields.map((f) => {
      const el = f.type === 'textarea' ? h('textarea', { rows: 5 })
        : f.options ? h('select', {}, f.options.map(([v, l]) => h('option', { value: v }, l)))
        : h('input', { type: f.type || 'text' });
      Object.assign(el, { name: f.name, required: !!f.required, value: f.value ?? '' });
      if (f.type !== 'date' && !f.options) el.maxLength = f.type === 'textarea' ? 5000 : 300;
      return h('label', {}, f.label, el);
    });
    const m = modal(title, h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        result = Object.fromEntries(new FormData(e.target));
        m.close();
      },
    }, inputs, h('button.primary', { type: 'submit' }, submitLabel)), { onClose: () => resolve(result) });
  });
}

export const safeImg = (src) => (typeof src === 'string' && src.startsWith('data:image/') ? src : '');
export const safeUrl = (u) => {
  try { const x = new URL(u); return ['http:', 'https:'].includes(x.protocol) ? x.href : null; } catch { return null; }
};
export const avatar = (user, cls = '') =>
  h('div.avatar', { class: cls },
    safeImg(user?.photo) ? h('img', { src: user.photo, alt: '' }) : (user?.name || '?').slice(0, 1).toUpperCase());

export function saveBlob(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
