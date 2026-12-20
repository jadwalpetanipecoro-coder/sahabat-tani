// Meniru plugin SQLite Android: skrip dipecah hanya di ";\n", dan tiap potongan cuma menjalankan pernyataan pertama.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const sq = new DatabaseSync(':memory:');
sq.exec(readFileSync(new URL('../www/db/00_APK_local_sqlite.sql', import.meta.url), 'utf8'));
// Keadaan HP yang rusak oleh v0.1.36: hanya kolom pertama yang sempat ditambahkan.
sq.exec('ALTER TABLE siklus_tanam ADD COLUMN lama_semai INTEGER NULL');
// Skema baru tanpa foto_path; HP lama (v3) masih punya kolom itu + akun, lahan, indeks yang harus selamat.
const nama = (d) => d.prepare("SELECT name FROM pragma_table_info('profil_pengguna')").all().map((r) => r.name);
assert.ok(!nama(sq).includes('foto_path'));
sq.exec("ALTER TABLE profil_pengguna ADD COLUMN foto_path TEXT NULL; INSERT INTO profil_pengguna (id, username, password_hash, nama_pengguna, foto_path, email, tanggal_daftar) VALUES (9, 'Seed', 'h', 'S', '/f.jpg', 's@x.id', '2026-01-01'); INSERT INTO lahan (id, nama_lahan, luas_m2, pengguna_id) VALUES (90, 'L', 5, 9)");
const P = {
  createConnection: async () => {}, isDBOpen: async () => ({ result: true }), open: async () => {},
  query: async ({ statement, values }) => ({ values: sq.prepare(statement).all(...values) }),
  run: async ({ statement, values }) => sq.prepare(statement).run(...values),
  execute: async ({ statements }) => { for (const s of statements.split(';\n')) if (s.trim()) sq.prepare(s).run(); },
};
globalThis.window = { Capacitor: { Plugins: { CapacitorSQLite: P }, getPlatform: () => 'android' } };
const { openDb, exec, q } = await import('../www/js/db.js');

await openDb();
await openDb(); // buka ulang tidak boleh gagal
assert.ok(!nama(sq).includes('foto_path'));
const sd = (await q("SELECT username, email, tanggal_daftar FROM profil_pengguna WHERE id = 9"))[0];
assert.deepEqual([sd.username, sd.email, sd.tanggal_daftar], ['Seed', 's@x.id', '2026-01-01']);
assert.equal((await q("SELECT COUNT(*) AS n FROM profil_pengguna WHERE username = 'seed'"))[0].n, 1); // NOCASE utuh
assert.equal((await q("SELECT COUNT(*) AS n FROM lahan WHERE pengguna_id = 9"))[0].n, 1); // lahan tidak ikut terhapus
assert.equal((await q("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'uq_pengguna_email'"))[0].n, 1);
assert.equal(sq.prepare('PRAGMA user_version').get().user_version, 4);
sq.exec('DELETE FROM profil_pengguna WHERE id = 9'); // bersihkan seed (cascade ke lahan 90)
const kolom = (await q("SELECT name FROM pragma_table_info('siklus_tanam')")).map((r) => r.name);
assert.ok(kolom.includes('lama_semai') && kolom.includes('lama_tanam'));
await exec("INSERT INTO lahan (id, nama_lahan, luas_m2) VALUES (1, 'A', 10); INSERT INTO lahan (id, nama_lahan, luas_m2) VALUES (2, 'B', 10);", true);
await exec('DELETE FROM lahan WHERE id = 1; DELETE FROM lahan WHERE id = 2;', true);
assert.equal((await q('SELECT COUNT(*) AS n FROM lahan'))[0].n, 0);
// kegiatan lupa dicatat: urutan_ke lanjut, total habis terbagi, dua pemanggilan berurutan tidak bentrok
const { sqlKeg } = await import('../www/js/hitung.js');
await exec("INSERT INTO lahan (id, nama_lahan, luas_m2) VALUES (5, 'C', 10); INSERT INTO siklus_tanam (id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg) VALUES (7, 5, '2026-01-01', 1, 1);", true);
await exec(sqlKeg(7, 'semai', [['penyiraman', 3, 90001], ['pemupukan', 1, 5000]], '2026-01-01', '2026-01-21'), true);
await exec(sqlKeg(7, 'semai', [['penyiraman', 2, 100]], '2026-01-01', '2026-01-21'), true);
const ak = await q("SELECT urutan_ke AS u, pengeluaran AS p FROM aktivitas_lahan WHERE siklus_id = 7 AND jenis = 'penyiraman' ORDER BY urutan_ke");
assert.deepEqual(ak.map((r) => r.u), [1, 2, 3, 4, 5]);
assert.equal(ak.slice(0, 3).reduce((t, r) => t + r.p, 0), 90001);
assert.equal((await q('SELECT COUNT(*) AS n FROM aktivitas_lahan WHERE siklus_id = 7'))[0].n, 6);
// ekspor akun 1 lalu impor ke akun 2: id baru, isi sama, akun 1 tidak berubah, berkas jelek ditolak tanpa sisa
const { ekspor, impor } = await import('../www/js/cadangan.js');
const { sesi } = await import('../www/js/db.js');
await exec("INSERT INTO profil_pengguna (id, username, password_hash, nama_pengguna) VALUES (1, 'u1', 'x', 'U1'); INSERT INTO profil_pengguna (id, username, password_hash, nama_pengguna) VALUES (2, 'u2', 'x', 'U2');", true);
sq.prepare('INSERT INTO lahan (id, nama_lahan, luas_m2, pengguna_id) VALUES (?, ?, ?, ?)').run(20, 'Sawah; "Utara", 1', 2500, 1); // nama dengan titik koma lewat parameter, seperti di app
await exec("INSERT INTO siklus_tanam (id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg, tanggal_tanam, tanggal_panen, status, fase_aktif, hasil_kg, hasil_rp, lama_tanam) VALUES (20, 20, '2026-01-01', 10.5, 12000, '2026-01-22', '2026-04-22', 'panen', 'panen', 1500.5, 9000000, 100); INSERT INTO siklus_tanam (id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg) VALUES (21, 20, '2026-05-01', 8, 11000); INSERT INTO aktivitas_lahan (siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran) VALUES (20, 'pemupukan', 'tanam', 1, '2026-02-01', 350000); INSERT INTO rencana_kegiatan (siklus_id, jenis, tanggal) VALUES (21, 'penyemprotan', '2026-05-20'); INSERT INTO jadwal_ubah (siklus_id, jenis, masa, urutan_ke, tanggal) VALUES (21, 'penyiraman', 'semai', 1, '2026-05-09'); INSERT INTO jadwal_hapus (siklus_id, jenis, masa, urutan_ke) VALUES (21, 'penyiraman', 'semai', 2); INSERT INTO sewa_lahan (lahan_id, tanggal_mulai, tanggal_selesai, biaya) VALUES (20, '2026-01-01', '2026-12-31', 3650000);", true);
sesi.uid = 1;
const csv = await ekspor();
assert.ok(!/\bu1\b|\bU1\b|pbkdf2/.test(new TextDecoder().decode(csv))); // data akun tidak ikut
sesi.uid = 2;
const r = await impor(csv);
assert.deepEqual(r, { lahan: 1, siklus: 2, kegiatan: 5 });
const salinan = await q("SELECT l.id, l.nama_lahan, s.id AS sid, s.status, s.hasil_kg, s.lama_tanam FROM lahan l JOIN siklus_tanam s ON s.lahan_id = l.id WHERE l.pengguna_id = 2 ORDER BY s.id");
assert.equal((await q('SELECT biaya FROM sewa_lahan WHERE lahan_id = ?', [salinan[0].id]))[0].biaya, 3650000); // sewa ikut tersalin ke lahan baru
assert.equal(salinan.length, 2); assert.equal(salinan[0].nama_lahan, 'Sawah; "Utara", 1'); assert.notEqual(salinan[0].id, 20);
assert.deepEqual([salinan[0].hasil_kg, salinan[0].lama_tanam, salinan[1].status], [1500.5, 100, 'semai']);
const { bacaXlsx } = await import('../www/js/xlsx.js');
assert.equal((await bacaXlsx(await ekspor())).baris.length, (await bacaXlsx(csv)).baris.length); // akun 2 kini punya isi yang sama banyaknya
assert.equal((await q('SELECT COUNT(*) AS n FROM lahan WHERE pengguna_id = 1'))[0].n, 1);
const lahanSebelum = (await q('SELECT COUNT(*) AS n FROM lahan'))[0].n;
await assert.rejects(() => impor('a,b\r\n1,2\r\n'), /bukan cadangan/);
const { KOLOM } = await import('../www/js/csv.js');
const sel = (o) => KOLOM.map((k) => o[k] ?? '').join(',');
const jelek = [KOLOM.join(','), sel({ tabel: 'lahan', kunci: 1, nama_lahan: 'Z', luas_m2: 5 }), sel({ tabel: 'siklus', kunci: 2, induk: 1, tanggal_mulai_semai: '2026-13-45x', jumlah_bibit_kg: 1, harga_bibit_per_kg: 1, status: 'semai', fase_aktif: 'pra_tanam' })].join('\r\n');
await assert.rejects(() => impor(jelek), /tanggal_mulai_semai/); // CSV lama (teks) tetap bisa dibaca dan diperiksa
const bagus = [KOLOM.join(';'), sel({ tabel: 'lahan', kunci: 1, nama_lahan: 'Z', luas_m2: 5 }).replace(/,/g, ';')].join('\r\n');
assert.equal((await impor(new TextEncoder().encode(bagus))).lahan, 1); // CSV titik koma sebagai byte
await exec('DELETE FROM lahan WHERE nama_lahan = ?'.replace('?', "'Z'"), true);
assert.equal((await q('SELECT COUNT(*) AS n FROM lahan'))[0].n, lahanSebelum);
console.log('cadangan: ok');
console.log('db: ok');