// PBKDF2-SHA256 via WebCrypto (tersedia di Android WebView & iOS WKWebView). Format: pbkdf2$iterasi$salt$hash (base64).
const enc = new TextEncoder(), ITER = 210000;
const b64 = (u) => btoa(String.fromCharCode(...u));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(pw, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
export async function hash(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await derive(pw, salt, ITER))}`;
}
export async function verify(pw, stored) {
  const [, iter, salt, want] = stored.split('$');
  const got = b64(await derive(pw, unb64(salt), +iter));
  return got === want;
}
// 12 karakter tanpa 0/O/1/I; ditampilkan XXXX-XXXX-XXXX, dibandingkan lewat norm().
const ABJAD = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function kodePemulihan() {
  const r = crypto.getRandomValues(new Uint8Array(12));
  return [...r].map((x) => ABJAD[x % ABJAD.length]).join('').replace(/(.{4})(?=.)/g, '$1-');
}
export const norm = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, '');
// Aturan bersama Daftar, Atur Ulang, dan Ubah Password. `pesan` = galat input yang boleh tampil di dialog.
export const MIN = 8, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const cekPass = (p, p2) => {
  const m = p.length < MIN ? `Password minimal ${MIN} karakter` : p !== p2 ? 'Password tidak sama' : null;
  if (m) throw Object.assign(new Error(m), { pesan: m });
};
// Sesi masuk bergeser: diperpanjang tiap app dibuka, habis bila tidak dibuka SESI_HARI hari. t = waktu terakhir aktif (ms).
export const SESI_HARI = 30;
export const sesiAktif = (t, now) => now - t < SESI_HARI * 864e5;