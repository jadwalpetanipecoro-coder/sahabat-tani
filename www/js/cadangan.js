// Ekspor/impor semua data lahan akun yang sedang masuk ke satu berkas Excel (.xlsx). Data akun (profil_pengguna) tidak ikut.
import { q, run, exec, sesi } from './db.js';
import { bacaCsv, periksa } from './csv.js';
import { buatXlsx, bacaXlsx } from './xlsx.js';
import { hariIni } from './hitung.js';

const galat = (m) => Object.assign(new Error(m), { pesan: m });
const SIKLUS = '(SELECT s.id FROM siklus_tanam s JOIN lahan l ON l.id = s.lahan_id WHERE l.pengguna_id = ?)';
// Urutan penting: lahan, siklus, lalu isi siklus (impor membutuhkan induk di atas anaknya).
const KUERI = [
  "SELECT 'lahan' AS tabel, id AS kunci, nama_lahan, luas_m2 FROM lahan WHERE pengguna_id = ? ORDER BY id",
  "SELECT 'siklus' AS tabel, id AS kunci, lahan_id AS induk, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg, tanggal_tanam, tanggal_panen, status, fase_aktif, hasil_kg, hasil_rp, lama_semai, lama_tanam FROM siklus_tanam WHERE lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?) ORDER BY id",
  `SELECT 'aktivitas' AS tabel, id AS kunci, siklus_id AS induk, jenis, masa, urutan_ke, tanggal, pengeluaran FROM aktivitas_lahan WHERE siklus_id IN ${SIKLUS} ORDER BY id`,
  `SELECT 'rencana' AS tabel, id AS kunci, siklus_id AS induk, jenis, tanggal FROM rencana_kegiatan WHERE siklus_id IN ${SIKLUS} ORDER BY id`,
  `SELECT 'jadwal_ubah' AS tabel, siklus_id AS induk, jenis, masa, urutan_ke, tanggal FROM jadwal_ubah WHERE siklus_id IN ${SIKLUS} ORDER BY siklus_id, jenis, masa, urutan_ke`,
  `SELECT 'jadwal_hapus' AS tabel, siklus_id AS induk, jenis, masa, urutan_ke FROM jadwal_hapus WHERE siklus_id IN ${SIKLUS} ORDER BY siklus_id, jenis, masa, urutan_ke`,
  "SELECT 'sewa' AS tabel, id AS kunci, lahan_id AS induk, tanggal_mulai, tanggal_selesai, biaya FROM sewa_lahan WHERE lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?) ORDER BY id",
];

// Isi berkas .xlsx (Uint8Array) berisi semua data lahan akun ini; susunan lembar dan warna di xlsx.js.
export async function ekspor() {
  const baris = [];
  for (const k of KUERI) baris.push(...(await q(k, [sesi.uid])));
  return buatXlsx(baris, hariIni().split('-').reverse().join('/'));
}

const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
// Tulis ke cache lalu buka lembar Bagikan (Drive, WhatsApp, Files, dll.). Plugin lewat bridge native, tanpa import npm.
export async function bagikan() {
  const P = window.Capacitor?.Plugins;
  if (!P?.Filesystem || !P?.Share) throw galat('Plugin Filesystem/Share belum terpasang. Pasang lalu bangun ulang APK.');
  const { uri } = await P.Filesystem.writeFile({ path: `sahabat-tani-${hariIni()}.xlsx`, data: b64(await ekspor()), directory: 'CACHE' });
  try { await P.Share.share({ title: 'Cadangan Sahabat Tani', files: [uri] }); } catch (e) { if (!/cancel/i.test(String(e?.message ?? e))) throw e; }
}

// x = Uint8Array berkas (.xlsx atau .csv lama) atau teks CSV.
async function baca(x) {
  if (typeof x === 'string') return { baris: bacaCsv(x) };
  if (x[0] === 0x50 && x[1] === 0x4b) return bacaXlsx(x); // "PK" = zip
  return { baris: bacaCsv(new TextDecoder().decode(x)) };
}

const v = (x) => (x === null ? 'NULL' : typeof x === 'number' ? String(x) : `'${String(x).replace(/'/g, "''")}'`);
const masuk = (tabel, kolom, rows) => rows.map((r) => `INSERT INTO ${tabel} (${kolom}) VALUES (${r.map(v).join(', ')});`).join('');

// Tambahkan isi berkas ke akun ini dengan id baru (data yang sudah ada tidak disentuh). Mengembalikan jumlah yang masuk.
export async function impor(isi) {
  let d;
  try { const { baris, asal } = await baca(isi); d = periksa(baris, asal); } catch (e) { throw galat(e.message); }
  const baru = {}, dibuat = [];
  try {
    // Nama lahan = teks bebas: lewat parameter. Sisanya hanya angka, tanggal, dan kata baku yang sudah diperiksa, jadi aman disusun jadi satu transaksi.
    for (const l of d.lahan) {
      await run('INSERT INTO lahan (nama_lahan, luas_m2, pengguna_id) VALUES (?, ?, ?)', [l.nama, l.luas, sesi.uid]);
      const id = (await q('SELECT MAX(id) AS id FROM lahan'))[0].id;
      baru[l.kunci] = id;
      dibuat.push(id);
    }
    const dasar = (await q('SELECT COALESCE(MAX(id), 0) AS m FROM siklus_tanam'))[0].m, sk = new Map(d.siklus.map((s, i) => [s.kunci, dasar + i + 1]));
    await exec(
      masuk('siklus_tanam', 'id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg, tanggal_tanam, tanggal_panen, status, fase_aktif, hasil_kg, hasil_rp, lama_semai, lama_tanam',
        d.siklus.map((s) => [sk.get(s.kunci), baru[s.lahan], s.ms, s.jb, s.hb, s.tt, s.tp, s.status, s.fase, s.kg, s.rp, s.ls, s.lt]))
      + masuk('aktivitas_lahan', 'siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran', d.aktivitas.map((a) => [sk.get(a.sid), a.jenis, a.masa, a.urutan, a.tgl, a.rp]))
      + masuk('rencana_kegiatan', 'siklus_id, jenis, tanggal', d.rencana.map((a) => [sk.get(a.sid), a.jenis, a.tgl]))
      + masuk('jadwal_ubah', 'siklus_id, jenis, masa, urutan_ke, tanggal', d.ubah.map((a) => [sk.get(a.sid), a.jenis, a.masa, a.urutan, a.tgl]))
      + masuk('jadwal_hapus', 'siklus_id, jenis, masa, urutan_ke', d.hapus.map((a) => [sk.get(a.sid), a.jenis, a.masa, a.urutan]))
      + masuk('sewa_lahan', 'lahan_id, tanggal_mulai, tanggal_selesai, biaya', d.sewa.map((a) => [baru[a.lahan], a.m, a.s, a.b])), true);
  } catch (e) {
    if (dibuat.length) await exec(`DELETE FROM lahan WHERE id IN (${dibuat.join(', ')});`, true); // transaksi di atas atomik: yang perlu dibuang hanya lahan
    throw e.pesan ? e : galat('Gagal mengimpor. Tidak ada data yang masuk.');
  }
  return { lahan: d.lahan.length, siklus: d.siklus.length, kegiatan: d.aktivitas.length + d.rencana.length + d.ubah.length + d.hapus.length + d.sewa.length };
}