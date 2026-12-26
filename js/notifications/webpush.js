// Web Push. Isi notif dienkripsi di HP pengirim (RFC 8291), jadi Worker & layanan push cuma melihat sandi.
export const b64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const EC = { name: 'ECDSA', namedCurve: 'P-256' };

export async function makeKeys() {
  const pair = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
  return { publicKey: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}

// Tanda pengenal VAPID (JWT ES256) untuk layanan push.
export async function vapidHeader(keys, endpoint, subject) {
  const text = (o) => b64(new TextEncoder().encode(JSON.stringify(o)));
  const body = `${text({ typ: 'JWT', alg: 'ES256' })}.${text({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: subject })}`;
  const key = await crypto.subtle.importKey('jwk', keys.jwk, EC, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body));
  return `vapid t=${body}.${b64(signature)}, k=${keys.publicKey}`;
}

const enc = new TextEncoder();
const join = (...parts) => new Uint8Array(parts.flatMap((p) => [...new Uint8Array(p)]));
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
const hkdf = async (salt, secret, info, size) => new Uint8Array(await crypto.subtle.deriveBits(
  { name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']), size * 8));

// Kunci HP penerima: { p256dh, auth } dari PushSubscription.
export async function encrypt(to, text) {
  const theirs = unb64(to.p256dh);
  const pair = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const other = await crypto.subtle.importKey('raw', theirs, ECDH, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: other }, pair.privateKey, 256);
  const ikm = await hkdf(unb64(to.auth), shared, join(enc.encode('WebPush: info\0'), theirs, mine), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), [2]));
  return b64(join(salt, [0, 0, 16, 0, mine.length], mine, sealed));
}
