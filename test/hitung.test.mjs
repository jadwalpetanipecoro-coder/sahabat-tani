import assert from 'node:assert/strict';
import { KOLOM, bacaCsv, periksa } from '../www/js/csv.js';
import { buatXlsx, bacaXlsx } from '../www/js/xlsx.js';
import { selisih, angkaDari, rupiah, esc, kegiatan, tonggak, ringkas, bagianSewa, sewaSiklus, rp, tgl, usia, rataKegiatan, tambahHari, senin, rencana, rencanaTambahan, cuacaKe, slotCuaca, polaSiklus, halamanPanen, bulanTahun, sebarKeg, sqlKeg } from '../www/js/hitung.js';

assert.equal(selisih('2026-02-27', '2026-03-02'), 3);
assert.equal(selisih('2026-12-12', '2026-12-12'), 0);

assert.equal(angkaDari('2.500'), 2500);
assert.equal(angkaDari('2,5'), 2.5);
assert.equal(angkaDari('0.5'), 0.5);
assert.equal(angkaDari('12.000,5'), 12000.5);
for (const s of ['', 'abc', '-1', '1,2,3', '1e3']) assert.ok(Number.isNaN(angkaDari(s)), s);

assert.equal(rupiah(0), '0');
assert.equal(rupiah(850), '850');
assert.equal(rupiah(1500), '2 rb');
assert.equal(rupiah(1250000), '1,3 jt');
assert.equal(rupiah(2000000), '2 jt');
assert.equal(rupiah(-3400000), '-3,4 jt');
assert.equal(rupiah(999600), '1 jt');

assert.equal(esc(`<b a="x">&'`), '&lt;b a=&quot;x&quot;&gt;&amp;&#39;');

const pola = [
  { jenis: 'penyiraman', masa: 'semai', urutan_ke: 1, hari_target: 7 },
  { jenis: 'penyiraman', masa: 'semai', urutan_ke: 2, hari_target: 14 },
  { jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_target: 14 },
];
const semai = { status: 'semai', ms: '2026-12-01', tt: null };
const k = (s, akt, today) => kegiatan(s, akt, pola, today);
// belum jatuh tempo
let r = k(semai, [], '2026-12-05');
assert.equal(r.u, 4); assert.equal(r.tiba, null); assert.equal(r.nanti.urutan_ke, 1);
// tepat jatuh tempo, lalu terlambat
r = k(semai, [], '2026-12-08');
assert.equal(r.tiba.urutan_ke, 1); assert.equal(r.telat, 0);
r = k(semai, [], '2026-12-10');
assert.equal(r.telat, 2);
// ke-1 dicatat -> ke-2 belum jatuh tempo; kegiatan masa tanam tidak ikut
const a1 = { jenis: 'penyiraman', masa: 'semai', urutan_ke: 1 };
r = k(semai, [a1], '2026-12-10');
assert.equal(r.tiba, null); assert.equal(r.nanti.urutan_ke, 2); assert.equal(r.terakhir, a1);
// dua-duanya lewat: yang paling awal dulu
r = k(semai, [], '2026-12-20');
assert.equal(r.tiba.urutan_ke, 1); assert.equal(r.telat, 12);
// masa tanam memakai tanggal_tanam, bukan semai
r = k({ status: 'tanam', ms: '2026-11-01', tt: '2026-12-01' }, [], '2026-12-15');
assert.equal(r.u, 14); assert.equal(r.tiba.jenis, 'pemupukan');
// semua selesai
r = k({ status: 'tanam', ms: '2026-11-01', tt: '2026-12-01' }, [{ jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1 }], '2026-12-30');
assert.equal(r.tiba, null); assert.equal(r.nanti, null);
// tonggak jatuh tempo didahulukan walau kegiatan rutin tertunda; sebelum jatuh tempo, urutan biasa
const pola2 = [...pola, { jenis: 'pindah_tanam', masa: 'semai', urutan_ke: 1, hari_target: 21 }];
assert.equal(kegiatan(semai, [], pola2, '2026-12-10').tiba.jenis, 'penyiraman');
r = kegiatan(semai, [], pola2, '2026-12-25');
assert.equal(r.tiba.jenis, 'pindah_tanam'); assert.equal(r.telat, 3);
assert.equal(tonggak(r.tiba), true); assert.equal(tonggak(pola[0]), false);
// keuangan: hanya siklus panen yang dihitung; total = bibit + kegiatan; bersih = kotor - total
assert.equal(rp(1250000), 'Rp 1.250.000'); assert.equal(rp(-500), '-Rp 500'); assert.equal(rp(0), 'Rp 0'); assert.equal(tgl('2026-12-07'), '07/12/26');
const S = [{ id: 1, bibit: 300000, kg: 1000, rp: 6000000 }, { id: 2, bibit: 200000, kg: 500, rp: 3000000 }];
const A = [
  { sid: 1, jenis: 'penyiraman', masa: 'semai', rp: 10000 }, { sid: 1, jenis: 'pemupukan', masa: 'tanam', rp: 400000 },
  { sid: 2, jenis: 'penyemprotan', masa: 'tanam', rp: 90000 }, { sid: 9, jenis: 'pemupukan', masa: 'tanam', rp: 777 }, // siklus belum panen: diabaikan
];
const f = ringkas(S, A);
assert.equal(f.n, 2); assert.equal(f.semai.bibit, 500000); assert.equal(f.sm, 510000); assert.equal(f.tn, 490000);
assert.equal(f.total, 1000000); assert.equal(f.kotor, 9000000); assert.equal(f.bersih, 8000000); assert.equal(f.kg, 1500);
assert.deepEqual(ringkas([], A), { n: 0, semai: { bibit: 0, penyiraman: 0, penyemprotan: 0, pemupukan: 0 }, tanam: { penyiraman: 0, penyemprotan: 0, pemupukan: 0 }, sm: 0, tn: 0, sewa: 0, total: 0, kotor: 0, bersih: 0, kg: 0 });
// usia: semai berjalan, tanam berjalan, panen (total = semai + tanam)
assert.deepEqual(usia({ ms: '2026-12-01', tt: null, tp: null }, '2026-12-10'), { sm: 9, tn: null, total: null });
assert.deepEqual(usia({ ms: '2026-12-01', tt: '2026-12-05', tp: null }, '2026-12-10'), { sm: 4, tn: 5, total: null });
assert.deepEqual(usia({ ms: '2026-12-01', tt: '2026-12-05', tp: '2027-03-05' }, '2027-06-01'), { sm: 4, tn: 90, total: 94 });
// rata-rata per panen; siklus lain (sid 9) diabaikan
const RS = [{ id: 1, us: 10, ut: 100 }, { id: 2, us: 20, ut: 80 }];
const RA = [
  { sid: 1, jenis: 'penyiraman', masa: 'semai' }, { sid: 1, jenis: 'penyiraman', masa: 'semai' }, { sid: 2, jenis: 'penyiraman', masa: 'semai' },
  { sid: 1, jenis: 'pemupukan', masa: 'tanam' }, { sid: 9, jenis: 'pemupukan', masa: 'tanam' },
];
const rk = rataKegiatan(RS, RA);
assert.equal(rk.n, 2); assert.equal(rk.semai.penyiraman, 1.5); assert.equal(rk.tanam.pemupukan, 0.5); assert.equal(rk.tanam.penyiraman, 0); assert.equal(rk.us, 15); assert.equal(rk.ut, 90);
assert.equal(rataKegiatan([], RA).n, 0); assert.equal(rataKegiatan([], RA).us, 0);
console.log('hitung: ok');
assert.equal(tambahHari('2026-12-30', 3), '2027-01-02'); assert.equal(tambahHari('2026-03-01', -1), '2026-02-28');
assert.equal(senin('2026-12-12'), '2026-12-07'); assert.equal(senin('2026-12-07'), '2026-12-07'); assert.equal(senin('2026-12-13'), '2026-12-07');
const RL = [{ sid: 1, nama: 'A', status: 'semai', ms: '2026-12-05' }, { sid: null, nama: 'B' }];
const RP = [{ jenis: 'penyiraman', masa: 'semai', urutan_ke: 1, hari_target: 7 }, { jenis: 'penyiraman', masa: 'semai', urutan_ke: 2, hari_target: 14 }, { jenis: 'pindah_tanam', masa: 'semai', urutan_ke: 1, hari_target: 21 }, { jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_target: 14 }];
const RA2 = [{ siklus_id: 1, jenis: 'penyiraman', masa: 'semai', urutan_ke: 1 }];
assert.deepEqual(rencana(RL, RA2, RP, '2026-12-12').map((x) => [x.t, x.jenis, x.telat]), [['2026-12-19', 'penyiraman', 0], ['2026-12-26', 'pindah_tanam', 0], ['2027-01-09', 'pemupukan', 0]]); // tanam diproyeksi: pindah tanam 12-26 + 14
assert.deepEqual(rencana(RL, RA2, RP, '2026-12-30').map((x) => [x.t, x.telat]), [['2026-12-19', 11], ['2026-12-30', 11], ['2026-12-26', 4], ['2026-12-30', 4], ['2027-01-13', 0]]); // pindah tanam telat -> mulai tanam hari ini
const RT = [{ sid: 2, nama: 'C', status: 'tanam', tt: '2026-12-01' }];
assert.deepEqual(rencana(RT, [], RP, '2026-12-12').map((x) => [x.t, x.jenis, x.telat]), [['2026-12-15', 'pemupukan', 0]]); // masa tanam nyata: tanpa proyeksi
const CW = [{ t: '2026-12-12T16:00', suhu: 29 }, { t: '2026-12-12T18:00', suhu: 27 }, { t: '2026-12-13T09:00', suhu: 31 }];
const jam15 = new Date('2026-12-12T15:00');
assert.equal(cuacaKe(CW, jam15, 0).suhu, 29); // terdekat dari sekarang
assert.equal(cuacaKe(CW, jam15, 3).suhu, 27); // >= 18:00
assert.equal(cuacaKe(CW, jam15, 24), null); // di luar data
assert.equal(cuacaKe([], jam15, 1), null);

// slotCuaca: prakiraan.cuaca 2D BMKG -> datar, buang kosong, maks 8 (sama dengan web); larik datar tersimpan lolos.
const sc = (i) => ({ t: i });
const dua = [0, 1, 2, 3].map((g) => [0, 1, 2].map((i) => sc(g * 3 + i)));
assert.deepEqual(slotCuaca([]), []);
assert.deepEqual(slotCuaca(undefined), []);
assert.deepEqual(slotCuaca([[sc(0)]]), [sc(0)]);
assert.equal(slotCuaca([[sc(0), null, sc(1)], [sc(2), sc(3), sc(4)]]).length, 5);
assert.equal(slotCuaca(dua).length, 8);
assert.equal(slotCuaca(dua)[7].t, 7);
assert.deepEqual(slotCuaca([sc(0), sc(1)]), [sc(0), sc(1)]);
console.log('kalender: ok');
assert.deepEqual(rencanaTambahan([{ t: '2026-12-17' }, { t: '2026-12-10' }], '2026-12-12').map((x) => [x.t, x.telat, x.k]), [['2026-12-17', 0, 'r'], ['2026-12-10', 2, 'r'], ['2026-12-12', 2, 'r']]);
console.log('rencana tambahan: ok');
// perpanjang masa: tonggak bergeser, kegiatan rutin tetap, proyeksi tanam ikut bergeser
assert.deepEqual(polaSiklus(RP, { ls: 28 }).map((x) => x.hari_target), [7, 14, 28, 14]);
assert.equal(polaSiklus(RP, { ls: null })[2].hari_target, 21);
assert.equal(kegiatan({ ...semai, ls: 28 }, [], pola2, '2026-12-25').tiba.jenis, 'penyiraman');
assert.deepEqual(rencana([{ ...RL[0], ls: 28 }], RA2, RP, '2026-12-12').map((x) => x.t), ['2026-12-19', '2027-01-02', '2027-01-16']);
console.log('perpanjang: ok');
// jadwal digeser petani: kartu dan kalender ikut
const geser = { 'penyiraman|semai|1': '2026-12-20' };
assert.equal(kegiatan({ ...semai, geser }, [], pola, '2026-12-10').tiba, null);
assert.deepEqual(rencana([{ ...RL[0], geser: { 'penyiraman|semai|2': '2026-12-28' } }], RA2, RP, '2026-12-12').map((x) => x.t)[0], '2026-12-28');
console.log('geser jadwal: ok');
// jadwal bawaan dihapus petani: hilang dari pola, kartu, dan kalender
const PH = [{ jenis: 'penyiraman', masa: 'semai', urutan_ke: 1, hari_target: 7 }, { jenis: 'pindah_tanam', masa: 'semai', urutan_ke: 1, hari_target: 21 }];
const hps = { 'penyiraman|semai|1': 1 };
assert.deepEqual(polaSiklus(PH, { hapus: hps }).map((x) => x.jenis), ['pindah_tanam']);
assert.equal(polaSiklus(PH, {}).length, 2);
assert.equal(rencana([{ sid: 1, nama: 'A', status: 'semai', ms: '2026-12-12', hapus: hps }], [], PH, '2026-12-12').some((x) => x.jenis === 'penyiraman'), false);
console.log('hapus jadwal: ok');

// halaman grafik panen
const PN = Array.from({ length: 14 }, (_, i) => i);
assert.deepEqual(halamanPanen(PN, 0).d, [8, 9, 10, 11, 12, 13]);
assert.deepEqual(halamanPanen(PN, 1).d, [2, 3, 4, 5, 6, 7]);
assert.deepEqual(halamanPanen(PN, 2).d, [0, 1, 2, 3, 4, 5]); // halaman terlama tetap penuh (menumpang halaman sebelumnya)
assert.deepEqual(halamanPanen(PN, 9), { d: [0, 1, 2, 3, 4, 5], hal: 2, maks: 2, dari: 0 }); // dibatasi ke halaman terlama
assert.equal(halamanPanen(PN, 1).dari, 2);
assert.deepEqual(halamanPanen([1, 2, 3], 0), { d: [1, 2, 3], hal: 0, maks: 0, dari: 0 }); // kurang dari satu halaman
assert.equal(halamanPanen(PN, -3).hal, 0);
assert.deepEqual(halamanPanen([], 0), { d: [], hal: 0, maks: 0, dari: 0 });
console.log('halaman panen: ok');

// judul navigasi panen
assert.equal(bulanTahun('2026-04-15'), 'Apr 2026'); assert.equal(bulanTahun('2025-12-01'), 'Des 2025');
console.log('bulan tahun: ok');

// kegiatan lupa dicatat: tanggal tersebar, total habis terbagi
assert.deepEqual(sebarKeg('2026-01-01', '2026-01-31', 2, 100001), [['2026-01-11', 50000], ['2026-01-21', 50001]]);
assert.deepEqual(sebarKeg('2026-01-01', '2026-01-31', 1, 7000), [['2026-01-16', 7000]]);
assert.deepEqual(sebarKeg('2026-01-05', '2026-01-05', 3, 0).map((x) => x[0]), ['2026-01-05', '2026-01-05', '2026-01-05']);
assert.equal(sqlKeg(1, 'semai', [], '2026-01-01', '2026-01-02'), '');
console.log('sebar kegiatan: ok');

// CSV cadangan: kutip, koma, baris baru, BOM, pemisah titik koma, dan pemeriksaan isi
assert.deepEqual(bacaCsv('\uFEFFa,"b,c","d""e","f\ng",,h\r\n'), [['a', 'b,c', 'd"e', 'f\ng', '', 'h']]);
assert.deepEqual(bacaCsv('x;y\r\n1;2\r\n'), [['x', 'y'], ['1', '2']]);
const rj = (o) => KOLOM.map((k) => String(o[k] ?? ''));
const dasar = [KOLOM, rj({ tabel: 'lahan', kunci: 1, nama_lahan: 'A, "baru"', luas_m2: 2500 }),
  rj({ tabel: 'siklus', kunci: 5, induk: 1, tanggal_mulai_semai: '2026-01-01', jumlah_bibit_kg: 10, harga_bibit_per_kg: 12000, status: 'semai', fase_aktif: 'pra_tanam' }),
  rj({ tabel: 'aktivitas', kunci: 9, induk: 5, jenis: 'penyiraman', masa: 'semai', urutan_ke: 1, tanggal: '2026-01-07', pengeluaran: 20000 })];
const ok = periksa(dasar);
assert.equal(ok.lahan[0].nama, 'A, "baru"'); assert.equal(ok.siklus[0].status, 'semai'); assert.equal(ok.aktivitas[0].rp, 20000);
const gagal = (baris, pola) => assert.throws(() => periksa(baris), pola);
gagal([['x', 'y']], /bukan cadangan/);
gagal([KOLOM, rj({ tabel: 'aneh', kunci: 1 })], /tidak dikenal/);
gagal([KOLOM, dasar[2]], /lahan induk belum ada/);
gagal([...dasar, dasar[3]], /kegiatan ganda/);
gagal([...dasar.slice(0, 2), rj({ tabel: 'siklus', kunci: 6, induk: 1, tanggal_mulai_semai: '2026-02-01', jumlah_bibit_kg: 1, harga_bibit_per_kg: 1, status: 'semai', fase_aktif: 'pra_tanam' }), dasar[2]], /satu siklus yang berjalan/);
gagal([KOLOM, rj({ tabel: 'lahan', kunci: 1, nama_lahan: 'A', luas_m2: 0 })], /luas_m2/);
gagal([...dasar.slice(0, 2), rj({ tabel: 'siklus', kunci: 7, induk: 1, tanggal_mulai_semai: '2026-02-01', jumlah_bibit_kg: 1, harga_bibit_per_kg: 1, status: 'panen', fase_aktif: 'panen', tanggal_tanam: '2026-02-10' })], /tanggal_panen/);
console.log('csv cadangan: ok');

// xlsx: tulis lalu baca kembali sama persis (teks dengan tanda khusus, tanggal jadi nomor seri lalu kembali, angka, kosong), lembar tak dikenal dilewati
const catatan = [
  { tabel: 'lahan', kunci: 1, nama_lahan: 'Sawah <A> & "B", \'C\'', luas_m2: 2500.5 },
  { tabel: 'siklus', kunci: 5, induk: 1, tanggal_mulai_semai: '2026-01-01', jumlah_bibit_kg: 10.5, harga_bibit_per_kg: 12000, tanggal_tanam: '2026-01-22', tanggal_panen: '2026-04-22', status: 'panen', fase_aktif: 'panen', hasil_kg: 1500.5, hasil_rp: 9000000, lama_semai: null, lama_tanam: 100 },
  { tabel: 'aktivitas', induk: 5, jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, tanggal: '2026-02-01', pengeluaran: 350000 },
  { tabel: 'rencana', induk: 5, jenis: 'penyiraman', tanggal: '2026-12-31' },
  { tabel: 'jadwal_ubah', induk: 5, jenis: 'panen', masa: 'tanam', urutan_ke: 1, tanggal: '2026-04-20' },
  { tabel: 'jadwal_hapus', induk: 5, jenis: 'penyiraman', masa: 'semai', urutan_ke: 2 },
  { tabel: 'sewa', induk: 1, tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-31', biaya: 3650000 },
];
const bin = buatXlsx(catatan, '14/12/2026');
assert.equal(String.fromCharCode(bin[0], bin[1]), 'PK');
const { baris: kembali, asal } = await bacaXlsx(bin);
assert.deepEqual(kembali.slice(1).map((r) => r.map((x) => x)), catatan.map((o) => KOLOM.map((k) => (o[k] == null ? '' : String(o[k])))));
assert.equal(asal[2], 'Lembar Siklus baris 2');
assert.equal(periksa(kembali, asal).siklus[0].kg, 1500.5);
await assert.rejects(() => bacaXlsx(new Uint8Array([1, 2, 3, 4])), /bukan Excel/);
console.log('xlsx cadangan: ok');
// sewa lahan: dibagi rata per hari ke siklus yang tumpang-tindih (kedua ujung ikut)
const SW = { m: '2026-01-01', s: '2026-12-31', b: 3650000 }; // 365 hari: Rp 10.000 per hari
assert.equal(bagianSewa(SW, '2026-01-01', '2026-04-10'), 1000000); // 100 hari
assert.equal(bagianSewa(SW, '2025-01-01', '2025-12-31'), 0); // siklus sebelum sewa
assert.equal(bagianSewa(SW, '2026-12-01', '2027-02-01'), 310000); // siklus melewati akhir sewa: hanya 31 hari yang ikut
assert.equal(bagianSewa(SW, '2025-12-01', '2026-01-10'), 100000); // dan melewati awal sewa
assert.equal(bagianSewa({ m: '2026-05-05', s: '2026-05-05', b: 777 }, '2026-05-01', '2026-05-10'), 777); // sewa sehari penuh di dalam siklus
assert.equal(sewaSiklus([SW, { m: '2026-03-01', s: '2026-03-10', b: 500 }], '2026-03-01', '2026-03-10'), 100000 + 500); // dua sewa pada satu siklus
assert.equal(sewaSiklus([], '2026-01-01', '2026-02-01'), 0);
// satu sewa yang melebihi dua siklus terbagi habis (365 = 100 + 265)
assert.equal(bagianSewa(SW, '2026-01-01', '2026-04-10') + bagianSewa(SW, '2026-04-11', '2026-12-31'), 3650000);
const fs = ringkas([{ id: 1, bibit: 300000, kg: 1000, rp: 6000000, sewa: 200000 }], []);
assert.equal(fs.sewa, 200000); assert.equal(fs.total, 500000); assert.equal(fs.bersih, 5500000);
assert.equal(ringkas([{ id: 1, bibit: 300000, kg: 1000, rp: 6000000 }], []).sewa, 0); // tanpa sewa = tidak berubah
// cadangan: berkas lama (21 kolom) tetap diterima, tabel sewa diperiksa
assert.equal(periksa([KOLOM.slice(0, 21), ...dasar.slice(1).map((x) => x.slice(0, 21))]).lahan.length, 1);
const sewaOk = periksa([...dasar, rj({ tabel: 'sewa', induk: 1, tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-31', biaya: 3650000 })]);
assert.deepEqual(sewaOk.sewa, [{ lahan: 1, m: '2026-01-01', s: '2026-12-31', b: 3650000 }]);
assert.throws(() => periksa([...dasar, rj({ tabel: 'sewa', induk: 1, tanggal_mulai: '2026-02-01', tanggal_selesai: '2026-01-01', biaya: 1 })]), /sebelum mulai/);
assert.throws(() => periksa([KOLOM, rj({ tabel: 'sewa', induk: 9, tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-01-02', biaya: 1 })]), /lahan induk belum ada/);
console.log('sewa: ok');

// periksaSewa: isian sewa
import { periksaSewa, ringkasSewa, akhirSewa, lamaTeks, faseSewa, statusSewa } from '../www/js/hitung.js';
assert.deepEqual(periksaSewa('2026-01-01', '2026-12-31', '6.000.000'), { m: '2026-01-01', s: '2026-12-31', b: 6000000 });
assert.deepEqual(periksaSewa('2026-05-05', '2026-05-05', '0'), { m: '2026-05-05', s: '2026-05-05', b: 0 }); // sehari, gratis/bagi hasil
assert.throws(() => periksaSewa('', '2026-01-01', '1'), /tanggal mulai dan selesai/);
assert.throws(() => periksaSewa('2026-13-45', '2026-12-01', '1'), /tanggal mulai dan selesai/);
assert.throws(() => periksaSewa('2026-02-01', '2026-01-01', '1'), /sebelum mulai/);
assert.throws(() => periksaSewa('2026-01-01', '2026-02-01', '1,5'), /tanpa desimal/);
assert.throws(() => periksaSewa('2026-01-01', '2026-02-01', ''), /tanpa desimal/);
console.log('periksa sewa: ok');

// pratinjau, lama cepat, keadaan dan status sewa
assert.deepEqual(ringkasSewa('2026-01-01', '2026-12-31', '3650000'), { hari: 365, perHari: 10000 });
assert.deepEqual(ringkasSewa('2026-01-01', '2026-01-10', ''), { hari: 10, perHari: null });
assert.equal(ringkasSewa('2026-02-01', '2026-01-01', '1'), null); assert.equal(ringkasSewa('', '2026-01-01', '1'), null);
assert.equal(akhirSewa('2026-01-01', 12), '2026-12-31'); assert.equal(akhirSewa('2026-03-15', 6), '2026-09-14');
assert.equal(akhirSewa('2026-01-31', 1), '2026-02-27'); assert.equal(akhirSewa('2026-11-01', 3), '2027-01-31'); assert.equal(akhirSewa('2024-01-31', 1), '2024-02-28');
assert.equal(lamaTeks(20), '20 hari'); assert.equal(lamaTeks(365), '365 hari (± 1 tahun)'); assert.equal(lamaTeks(100), '100 hari (± 3 bulan)'); assert.equal(lamaTeks(450), '450 hari (± 1 tahun 3 bulan)');
const FS = { m: '2026-03-01', s: '2026-03-31' };
assert.deepEqual(faseSewa(FS, '2026-02-20'), { k: 'nanti', teks: 'Mulai 9 hari lagi' });
assert.deepEqual(faseSewa(FS, '2026-03-10'), { k: 'jalan', teks: 'Berjalan · sisa 21 hari' });
assert.deepEqual(faseSewa(FS, '2026-03-31'), { k: 'jalan', teks: 'Berjalan · berakhir hari ini' });
assert.deepEqual(faseSewa(FS, '2026-04-02'), { k: 'selesai', teks: 'Berakhir 31/03/26' });
assert.deepEqual(statusSewa([], '2026-03-10'), { k: 'milik', teks: 'Milik Sendiri' });
assert.equal(statusSewa([FS, { m: '2025-01-01', s: '2025-12-31' }], '2026-03-10').k, 'jalan'); // yang berjalan didahulukan
assert.equal(statusSewa([{ m: '2026-09-01', s: '2026-09-30' }, { m: '2026-06-01', s: '2026-06-30' }], '2026-03-10').teks, 'Sewa · Mulai 83 hari lagi'); // yang terdekat
assert.equal(statusSewa([{ m: '2025-01-01', s: '2025-06-30' }, { m: '2025-07-01', s: '2025-12-31' }], '2026-03-10').teks, 'Sewa · Berakhir 31/12/25'); // yang terakhir berakhir
console.log('status sewa: ok');