// Pemeriksaan isi cadangan + pembaca CSV (tanpa DOM/SQLite, bisa diuji di Node). Bentuk baku: satu baris per catatan, kolom `tabel` menentukan jenisnya.
// CSV hanya untuk berkas lama (v0.1.55) dan hasil edit tangan; berkas ekspor sekarang .xlsx (xlsx.js).
// kunci = id lama catatan, induk = id lama pemiliknya (lahan untuk siklus, siklus untuk kegiatan/jadwal). Data akun tidak ikut.
import { angkaDari } from './hitung.js';

export const KOLOM = ['tabel', 'kunci', 'induk', 'nama_lahan', 'luas_m2', 'tanggal_mulai_semai', 'jumlah_bibit_kg', 'harga_bibit_per_kg', 'tanggal_tanam', 'tanggal_panen', 'status', 'fase_aktif', 'hasil_kg', 'hasil_rp', 'lama_semai', 'lama_tanam', 'jenis', 'masa', 'urutan_ke', 'tanggal', 'pengeluaran', 'tanggal_mulai', 'tanggal_selesai', 'biaya'];
const KOLOM_LAMA = KOLOM.slice(0, 21); // berkas sebelum ada sewa (v0.1.55-58) tetap bisa diimpor
const TGL = /^\d{4}-\d{2}-\d{2}$/, JENIS = ['pemupukan', 'penyemprotan', 'penyiraman'], MASA = ['semai', 'tanam'], FASE_TANAM = ['pindah_tanam', 'vegetatif', 'generatif', 'pematangan'];

// Teks CSV -> baris. Pemisah koma, atau titik koma bila baris pertama memakainya (Excel berlokal Indonesia).
export function bacaCsv(teks) {
  teks = teks.replace(/^\uFEFF/, '');
  const kepala = teks.split(/\r?\n/, 1)[0], pisah = kepala.includes(';') && !kepala.includes(',') ? ';' : ',';
  const out = [];
  let r = [], f = '', kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c !== '"') f += c;
      else if (teks[i + 1] === '"') { f += '"'; i++; } else kutip = false;
    } else if (c === '"') kutip = true;
    else if (c === pisah) { r.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && teks[i + 1] === '\n') i++;
      r.push(f); out.push(r); r = []; f = '';
    } else f += c;
  }
  if (f || r.length) { r.push(f); out.push(r); }
  return out.filter((x) => x.some((y) => y !== ''));
}

const gal = (lab, m) => new Error(`${lab}: ${m}`);
// Periksa isi cadangan sebelum menyentuh database. Mengembalikan catatan yang sudah bersih, atau melempar Error berpesan bahasa Indonesia.
export function periksa(baris, asal) {
  const kepala = baris[0]?.map((x) => x.trim()).join();
  if (!baris.length || (kepala !== KOLOM.join() && kepala !== KOLOM_LAMA.join())) throw new Error('Berkas ini bukan cadangan Sahabat Tani (kolom tidak cocok).');
  if (baris.length > 50001) throw new Error('Berkas terlalu besar (maksimal 50.000 baris).');
  const d = { lahan: [], siklus: [], aktivitas: [], rencana: [], ubah: [], hapus: [], sewa: [] }, L = new Set(), S = new Map(), unik = new Set(), aktif = new Set();
  baris.slice(1).forEach((c, i) => {
    const lab = asal?.[i + 1] ?? `Baris ${i + 2}`, r = Object.fromEntries(KOLOM.map((k, j) => [k, (c[j] ?? '').trim()]));
    const tgl = (k) => { if (!TGL.test(r[k]) || Number.isNaN(Date.parse(r[k]))) throw gal(lab, `${k} harus tanggal YYYY-MM-DD`); return r[k]; };
    const int = (k, min = 0, maks = 1e12) => { const n = angkaDari(r[k]); if (!Number.isInteger(n) || n < min || n > maks) throw gal(lab, `${k} harus angka bulat ${min} sampai ${maks}`); return n; };
    const pil = (k, daftar) => { if (!daftar.includes(r[k])) throw gal(lab, `${k} "${r[k]}" tidak dikenal`); return r[k]; };
    const kosong = (...ks) => ks.every((k) => r[k] === '');
    if (r.tabel === 'lahan') {
      const id = int('kunci', 1), luas = angkaDari(r.luas_m2);
      if (L.has(id)) throw gal(lab, 'lahan ganda');
      if (!r.nama_lahan || r.nama_lahan.length > 60) throw gal(lab, 'nama_lahan wajib, maksimal 60 karakter');
      if (!(luas > 0)) throw gal(lab, 'luas_m2 harus lebih dari 0');
      L.add(id);
      d.lahan.push({ kunci: id, nama: r.nama_lahan, luas });
    } else if (r.tabel === 'siklus') {
      const id = int('kunci', 1), lid = int('induk', 1), jb = angkaDari(r.jumlah_bibit_kg);
      if (!L.has(lid)) throw gal(lab, 'lahan induk belum ada (lahan harus di atas siklusnya)');
      if (S.has(id)) throw gal(lab, 'siklus ganda');
      if (!(jb > 0)) throw gal(lab, 'jumlah_bibit_kg harus lebih dari 0');
      const s = { kunci: id, lahan: lid, ms: tgl('tanggal_mulai_semai'), jb, hb: int('harga_bibit_per_kg'), status: pil('status', ['semai', 'tanam', 'panen']), fase: r.fase_aktif, tt: null, tp: null, kg: null, rp: null,
        ls: r.lama_semai === '' ? null : int('lama_semai', 1, 365), lt: r.lama_tanam === '' ? null : int('lama_tanam', 1, 365) };
      if (s.status === 'semai') {
        if (s.fase !== 'pra_tanam' || !kosong('tanggal_tanam', 'tanggal_panen', 'hasil_kg', 'hasil_rp')) throw gal(lab, 'siklus semai tidak boleh berisi tanggal tanam, panen, atau hasil');
      } else {
        s.tt = tgl('tanggal_tanam');
        if (s.tt < s.ms) throw gal(lab, 'tanggal tanam sebelum mulai semai');
        if (s.status === 'tanam') {
          if (!FASE_TANAM.includes(s.fase) || !kosong('tanggal_panen', 'hasil_kg', 'hasil_rp')) throw gal(lab, 'siklus tanam tidak boleh berisi tanggal panen atau hasil, dan fase_aktif harus fase tanam');
        } else {
          if (s.fase !== 'panen') throw gal(lab, 'siklus panen harus berfase_aktif panen');
          s.tp = tgl('tanggal_panen');
          if (s.tp < s.tt) throw gal(lab, 'tanggal panen sebelum tanam');
          s.kg = angkaDari(r.hasil_kg);
          if (!(s.kg >= 0)) throw gal(lab, 'hasil_kg harus angka 0 atau lebih');
          s.rp = int('hasil_rp');
        }
      }
      if (s.status !== 'panen') {
        if (aktif.has(lid)) throw gal(lab, 'satu lahan hanya boleh punya satu siklus yang berjalan');
        aktif.add(lid);
      }
      S.set(id, s);
      d.siklus.push(s);
    } else if (['aktivitas', 'rencana', 'jadwal_ubah', 'jadwal_hapus'].includes(r.tabel)) {
      const sid = int('induk', 1);
      if (!S.has(sid)) throw gal(lab, 'siklus induk belum ada (siklus harus di atas kegiatannya)');
      const e = { sid, jenis: pil('jenis', r.tabel === 'aktivitas' || r.tabel === 'rencana' ? JENIS : [...JENIS, 'pindah_tanam', 'panen']) };
      if (r.tabel !== 'rencana') {
        e.masa = pil('masa', MASA);
        e.urutan = int('urutan_ke', 1, 9999);
        const u = [r.tabel, sid, e.jenis, e.masa, e.urutan].join('|');
        if (unik.has(u)) throw gal(lab, 'kegiatan ganda (jenis, masa, urutan_ke sama)');
        unik.add(u);
      }
      if (r.tabel !== 'jadwal_hapus') e.tgl = tgl('tanggal');
      if (r.tabel === 'aktivitas') e.rp = int('pengeluaran');
      d[{ aktivitas: 'aktivitas', rencana: 'rencana', jadwal_ubah: 'ubah', jadwal_hapus: 'hapus' }[r.tabel]].push(e);
    } else if (r.tabel === 'sewa') {
      const lid = int('induk', 1), m = tgl('tanggal_mulai'), s = tgl('tanggal_selesai');
      if (!L.has(lid)) throw gal(lab, 'lahan induk belum ada (lahan harus di atas sewanya)');
      if (s < m) throw gal(lab, 'tanggal selesai sewa sebelum mulai');
      d.sewa.push({ lahan: lid, m, s, b: int('biaya') });
    } else throw gal(lab, `tabel "${r.tabel}" tidak dikenal`);
  });
  if (!d.lahan.length) throw new Error('Berkas tidak berisi lahan.');
  return d;
}