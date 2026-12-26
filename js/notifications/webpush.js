// Web Push tanpa isi pesan. Cloudflare Worker hanya meneruskan "ketukan" ke layanan push.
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
