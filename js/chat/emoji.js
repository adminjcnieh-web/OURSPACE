import { h } from '../core/utils.js';

const list = (s) => s.split(' ');
export const EMOJI = {
  '😀': list('😀 😁 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😗 😋 😜 🤪 🤗 🤭 🤔 😐 😏 😒 🙄 😌 😔 😴 🤒 🥵 🥶 🥺 😢 😭 😤 😠 🤯 😳 😱 🤩 🥳 😎 🫠 🫣 🫡'),
  '❤️': list('❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🤍 🖤 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💌 💋 💍 🌹 🌷 🌸 🫶 🤝 👫 💑 💏'),
  '👍': list('👍 👎 👌 ✌️ 🤞 🫰 🤟 🤙 👈 👉 👆 👇 ☝️ ✋ 👋 👏 🙌 🤲 🙏 💪 👀 ✨ 🔥 🎉'),
  '🍜': list('🐱 🐶 🐻 🐼 🐰 🦊 🐣 🦋 🌙 ⭐ ☀️ 🌧️ 🌈 🍜 🍕 🍔 🍟 🍣 🍰 🍫 🍓 ☕ 🧋 🎂 🎁 🎵 🎮 ✈️ 🏠 📍'),
};

export function emojiPicker(onPick) {
  const grid = h('div.emoji-grid');
  const fill = (k) => grid.replaceChildren(...EMOJI[k].map((e) => h('button', { type: 'button', onclick: () => onPick(e) }, e)));
  const tabs = h('div.emoji-tabs', {}, Object.keys(EMOJI).map((k) => h('button', { type: 'button', onclick: () => fill(k) }, k)));
  fill('😀');
  return h('div.emoji-picker', {}, tabs, grid);
}
