import assert from 'node:assert/strict';
import { hash, verify, kodePemulihan, norm, cekPass, EMAIL, sesiAktif, SESI_HARI } from '../www/js/auth.js';

const h = await hash('rahasia1');
assert.match(h, /^pbkdf2\$210000\$/);
assert.ok(await verify('rahasia1', h));
assert.ok(!(await verify('rahasia2', h)));
assert.notEqual(h, await hash('rahasia1')); // salt acak
const k = kodePemulihan();
assert.match(k, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
assert.ok(await verify(norm(k.toLowerCase()), await hash(norm(k)))); // huruf kecil & tanpa strip tetap cocok
assert.throws(() => cekPass('pendek', 'pendek'), { pesan: 'Password minimal 8 karakter' });
assert.throws(() => cekPass('panjang123', 'panjang124'), { pesan: 'Password tidak sama' });
cekPass('panjang123', 'panjang123');
assert.ok(EMAIL.test('a@b.co') && !EMAIL.test('a@b') && !EMAIL.test('@x.com'));
const kini = Date.now(), HR = 864e5;
assert.ok(sesiAktif(kini - (SESI_HARI - 1) * HR, kini));
assert.ok(!sesiAktif(kini - SESI_HARI * HR, kini));
assert.ok(!sesiAktif(0, kini)); // belum pernah masuk / sudah Keluar
console.log('auth ok');