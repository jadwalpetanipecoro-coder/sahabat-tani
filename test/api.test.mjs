import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { get, post } = await import('../www/js/api.js');
const { VERSION_CODE } = await import('../www/js/config.js');
const resp = (b, status = 200) => async () => new Response(b, { status });

test('sukses: JSON dikembalikan', async () => {
  globalThis.fetch = resp('{"ok":true}');
  assert.deepEqual(await post('/reset/kirim', { email: 'a@b.cc' }), { ok: true });
});
test('detail teks + status', async () => {
  globalThis.fetch = resp('{"detail":"Kode salah"}', 400);
  await assert.rejects(get('/x'), (e) => e.status === 400 && e.message === 'Kode salah');
});
test('detail larik 422 FastAPI', async () => {
  globalThis.fetch = resp('{"detail":[{"msg":"a"},{"msg":"b"}]}', 422);
  await assert.rejects(get('/x'), (e) => e.status === 422 && e.message === 'a; b');
});
test('426 upgrade required: status 426 + pesan tetap', async () => {
  const pesan = 'Versi aplikasi sudah terlalu lama. Perbarui Sahabat Tani untuk melanjutkan.';
  globalThis.fetch = resp('{"detail":"pesan server lain"}', 426);
  await assert.rejects(post('/x', {}), (e) => e.status === 426 && e.message === pesan);
  globalThis.fetch = resp('Upgrade Required', 426);
  await assert.rejects(get('/x'), (e) => e.status === 426 && e.message === pesan);
});
test('CapacitorHttp: kirim X-App-Version + tangani 426 (objek & teks)', async () => {
  const asli = globalThis.window;
  const pesan = 'Versi aplikasi sudah terlalu lama. Perbarui Sahabat Tani untuk melanjutkan.';
  let req;
  const mock = (status, data) => ({
    Capacitor: { Plugins: { CapacitorHttp: { request: async (o) => { req = o; return { status, data }; } } } }
  });
  try {
    globalThis.window = mock(200, { ok: true });
    assert.deepEqual(await post('/x', { a: 1 }), { ok: true });
    assert.equal(req.headers['X-App-Version'], String(VERSION_CODE));
    assert.deepEqual(req.data, { a: 1 });

    globalThis.window = mock(426, { detail: 'pesan lain' });
    await assert.rejects(get('/x'), (e) => e.status === 426 && e.message === pesan);

    globalThis.window = mock(426, 'Upgrade Required');
    await assert.rejects(post('/x', {}), (e) => e.status === 426 && e.message === pesan);
  } finally {
    if (asli === undefined) delete globalThis.window;
    else globalThis.window = asli;
  }
});
test('badan bukan JSON tidak melempar SyntaxError', async () => {
  globalThis.fetch = resp('Internal Server Error', 500);
  await assert.rejects(get('/x'), (e) => e.status === 500 && e.message === 'HTTP 500');
});
test('jaringan mati: status 0', async () => {
  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(get('/x'), (e) => e.status === 0);
});
test('VERSION_CODE sama dengan versionCode di build.gradle', () => {
  const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
  const kode = Number(gradle.match(/^\s*versionCode\s+(\d+)/m)?.[1]);
  assert.ok(Number.isInteger(kode) && kode > 0);
  assert.equal(VERSION_CODE, kode);
});