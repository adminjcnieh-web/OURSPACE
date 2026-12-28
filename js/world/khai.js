// Ava Khai yang duduk menemani: tampil kalau Khai tidak sedang di dunia itu, sampai Rabu 30 Des 2026.
import { S } from '../core/state.js';

export const KHAI = 'Khai';
// hilang tepat setelah Rabu berakhir (WIB)
const UNTIL = Date.parse('2026-12-31T00:00:00+07:00');
export const khaiActive = () => Date.now() < UNTIL;

const is = (u) => /khai/i.test(u?.name || u?.displayName || '');
const males = (state) => (S.room?.memberIds || []).filter((id) => state?.look?.[id]?.gender === 0);
export const khaiKnown = (state) => is(S.me) || is(S.partner) || !!state?.khai || males(state).length === 1;
// akun Khai: dari nama, pilihan tersimpan, satu-satunya ava cowok, atau pembuat room
export function khaiId(state) {
  if (is(S.me)) return S.user.uid;
  if (is(S.partner)) return S.partnerId;
  if (state?.khai) return state.khai;
  const m = males(state);
  return m.length === 1 ? m[0] : S.room.memberIds[0];
}
