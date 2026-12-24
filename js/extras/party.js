// Hiasan meriah: hati melayang, ledakan hati, dan warna cerah. Hanya transform/opacity agar ringan.
const css = `
.fx { position: fixed; z-index: 2; pointer-events: none; font-style: normal; }
.fx.float { bottom: -40px; opacity: .45; animation: fx-float linear infinite; }
.fx.burst { animation: fx-burst .9s ease-out forwards; }
@keyframes fx-float { to { transform: translate(30px, -110vh) rotate(40deg); } }
@keyframes fx-burst { to { transform: translate(var(--x), var(--y)) scale(1.5); opacity: 0; } }
.mine .bubble { background: linear-gradient(135deg, #ec4899, #8b5cf6 55%, #3b82f6); }
.theirs .bubble { border-color: #f9a8d466; box-shadow: 0 4px 16px #ec489933; }
.send, .primary, .rail button.on { background: linear-gradient(135deg, #f472b6, #a855f7, #38bdf8); }
.chat-head, .page-head { background: linear-gradient(90deg, #ec489926, #8b5cf626, #38bdf826); }
.avatar { box-shadow: 0 0 0 2px #f9a8d4, 0 0 14px #ec489988; }
.date-sep::before, .date-sep::after { content: ' ✨ '; }
.wordmark { background: linear-gradient(90deg, #f9a8d4, #c084fc, #7dd3fc); -webkit-background-clip: text; background-clip: text; color: transparent; }
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const icons = ['💜', '💖', '✨', '🌸', '💕', '⭐'];

function add(cls, style) {
  const el = Object.assign(document.createElement('i'), { className: `fx ${cls}`, textContent: pick(icons) });
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = style;
  document.body.append(el);
  return el;
}

for (let i = 0; i < 9; i++) {
  add('float', `left:${i * 11 + Math.random() * 6}%;font-size:${12 + Math.random() * 14}px;animation-duration:${10 + Math.random() * 10}s;animation-delay:-${Math.random() * 15}s`);
}

function burst(x, y) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const el = add('burst', `left:${x - 8}px;top:${y - 8}px;--x:${Math.cos(a) * 70}px;--y:${Math.sin(a) * 70 - 30}px`);
    setTimeout(() => el.remove(), 950);
  }
}

// ledakan hati saat menekan Kirim, atau mengetuk gelembung dua kali
document.addEventListener('click', (e) => {
  if (e.target.closest('.send:not(.mic)') || (e.detail === 2 && e.target.closest('.bubble'))) burst(e.clientX, e.clientY);
}, true);
