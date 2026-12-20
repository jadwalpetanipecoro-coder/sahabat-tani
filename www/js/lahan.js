// Tambah lahan dan ubah lahan secara rinci: tahap, tanggal, bibit, lama masa, dan kegiatan (jumlah kali + total harga) yang sudah dilakukan / lupa dicatat.
import { q, run, exec, sesi } from './db.js';
import { field, pilihan, nm, salah, modal } from './ui.js';
import { POLA_AWAL } from './config.js';
import { hariIni, angkaDari, sqlKeg, esc } from './hitung.js';
import { medanSewa, bacaSewa, hidupkan, sewaLahan } from './sewa.js';

const TGL = /^\d{4}-\d{2}-\d{2}$/, AWAL = '2000-01-01', JENIS = ['penyiraman', 'pemupukan', 'penyemprotan'];
const bawaan = (j) => POLA_AWAL.find((x) => x.jenis === j).hari_target; // pindah_tanam = lama semai, panen = lama tanam
const dec = (x) => String(x).replace('.', ',');
const kal = (label, id, min, max, v) => field(label, id, 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${min}" max="${max}" value="${v}"`);
const lama = (id, masa, v) => field(`Lama Masa ${masa} (Hari, Bawaan ${bawaan(masa === 'Semai' ? 'pindah_tanam' : 'panen')})`, id, 'Isi Hari', 'kalender', 'text', 'off', `inputmode="numeric" value="${v}"`);
const blok = (m, judul, ada = {}) => `<p class="sub">${judul} Masa ${m === 'semai' ? 'Semai' : 'Tanam'}</p>`
  + JENIS.map((j) => `<p class="jns">${nm(j)}${ada[j] ? `<small>Sudah ${ada[j]} kali</small>` : ''}</p><div class="dua"><div>${field('Kali', `${m}-${j}-n`, 'Kali', 'kalender', 'text', 'off', 'inputmode="numeric" value="0"')}</div><div>${field('Harga Total (Rp)', `${m}-${j}-r`, 'Rp', 'uang', 'text', 'off', 'inputmode="numeric" value="0"')}</div></div>`).join('');

// Tampil/sembunyikan bagian berdasarkan id pembungkus; kolom tersembunyi dimatikan agar tidak ikut validasi form.
const atur = (f, peta) => {
  for (const [id, on] of Object.entries(peta)) {
    const e = f.querySelector('#' + id);
    if (!e) continue;
    e.hidden = !on;
    e.querySelectorAll('input').forEach((i) => { i.disabled = !on; });
  }
};

// Isian siklus. s = baris siklus (ubah) atau null (lahan baru). ada = jumlah kegiatan yang sudah tercatat per masa dan jenis.
function bagianSiklus({ s, t, min, ada }) {
  const sem = !s || s.status === 'semai', pan = s?.status === 'panen', ms = s?.ms ?? t;
  return (sem ? pilihan('Tahap Sekarang', 'st', 'bibit', [['semai', 'Masih Semai'], ['tanam', s ? 'Pindah ke Tanam' : 'Sudah Tanam']]) : '')
    + kal('Tanggal Mulai Semai', 'ts', min, t, ms)
    + `<div id="bt">${kal('Tanggal Tanam', 'tt', ms, t, s?.tt ?? t)}</div>`
    + (pan ? `<div id="bp">${kal('Tanggal Panen', 'tp', s.tt, t, s.tp)}${field('Hasil Panen (kg)', 'kg', 'Contoh: 1500', 'bibit', 'text', 'off', `inputmode="decimal" value="${dec(s.kg)}"`)}${field('Hasil Panen (Rp)', 'rp', 'Contoh: 9000000', 'uang', 'text', 'off', `inputmode="numeric" value="${s.rp}"`)}</div>` : '')
    + field('Jumlah Bibit (kg)', 'jb', 'Contoh: 25', 'bibit', 'text', 'off', `inputmode="decimal" value="${s ? dec(s.jb) : ''}"`)
    + field('Harga Bibit (Rp/kg)', 'hb', 'Contoh: 12000', 'uang', 'text', 'off', `inputmode="numeric" value="${s?.hb ?? ''}"`)
    + (pan ? '' : `<div id="bs">${lama('ls', 'Semai', s?.ls ?? bawaan('pindah_tanam'))}</div><div id="bl">${lama('lt', 'Tanam', s?.lt ?? bawaan('panen'))}</div>`)
    + `<p class="info">${s ? 'Tambah kegiatan yang belum tercatat. Isi 0 bila tidak ada.' : 'Isi kegiatan yang sudah dilakukan. Isi 0 bila belum.'} Tanggalnya dibagi rata sepanjang masa dan bisa diubah lewat kalender.</p>`
    + blok('semai', s ? 'Tambah Kegiatan' : 'Kegiatan', ada?.semai) + `<div id="bn">${blok('tanam', s ? 'Tambah Kegiatan' : 'Kegiatan', ada?.tanam)}</div>`;
}
// Sambungkan pilihan tahap dan batas tanggal pada dialog yang baru dibuka.
function pasang(sem) {
  const f = [...document.querySelectorAll('.modal')].pop(), st = f.querySelector('#st'), ts = f.querySelector('#ts'), tt = f.querySelector('#tt');
  const tampil = () => { const tn = !sem || st.value === 'tanam'; atur(f, { bt: tn, bn: tn, bl: tn, bs: !tn }); };
  const kp = f.querySelector('#kp');
  if (kp) { kp.onchange = () => atur(f, { bw: kp.value === 'sewa' }); atur(f, { bw: kp.value === 'sewa' }); } // status lahan: Sewa memunculkan kolom sewa
  hidupkan(f);
  if (st) st.onchange = tampil;
  ts.onchange = () => { tt.min = ts.value; };
  tampil();
}
const L = (v, id, j) => {
  const n = angkaDari(v[id]), b = bawaan(j);
  if (!Number.isInteger(n) || n < 1 || n > 365) throw salah('Lama masa: isi 1 sampai 365 hari');
  return n === b ? null : n; // sama dengan bawaan = NULL
};
function bacaSiklus(v, s, t, min) {
  const sem = !s || s.status === 'semai', pan = s?.status === 'panen', tn = !sem || v.st === 'tanam', jb = angkaDari(v.jb), hb = angkaDari(v.hb);
  if (!TGL.test(v.ts) || v.ts < min || v.ts > t) throw salah('Tanggal mulai semai tidak valid');
  if (tn && (!TGL.test(v.tt) || v.tt < v.ts || v.tt > t)) throw salah('Tanggal tanam harus setelah mulai semai dan tidak lewat hari ini');
  if (!(jb > 0)) throw salah('Jumlah bibit harus lebih dari 0');
  if (!Number.isInteger(hb)) throw salah('Harga bibit: angka rupiah tanpa desimal');
  const x = { sem, pan, tn, jb, hb };
  if (pan) {
    x.kg = angkaDari(v.kg);
    x.rp = angkaDari(v.rp);
    if (!TGL.test(v.tp) || v.tp < v.tt || v.tp > t) throw salah('Tanggal panen tidak valid');
    if (!(x.kg >= 0)) throw salah('Hasil panen (kg): isi angka, mis. 1500');
    if (!Number.isInteger(x.rp)) throw salah('Hasil panen (Rp): angka rupiah tanpa desimal');
  } else if (tn) x.lt = L(v, 'lt', 'panen');
  else x.ls = L(v, 'ls', 'pindah_tanam');
  return x;
}
function bacaKeg(v, m) {
  const out = [];
  for (const j of JENIS) {
    const n = angkaDari(v[`${m}-${j}-n`]), r = angkaDari(v[`${m}-${j}-r`]);
    if (!Number.isInteger(n) || n < 0 || n > 60) throw salah(`${nm(j)}: jumlah kali 0 sampai 60`);
    if (!Number.isInteger(r)) throw salah(`${nm(j)}: harga total angka rupiah, 0 bila tidak ada`);
    if (n) out.push([j, n, r]);
    else if (r) throw salah(`${nm(j)}: isi jumlah kali dulu`);
  }
  return out;
}
// SQL kegiatan kedua masa: semai dari mulai semai sampai tanam (atau hari ini), tanam dari tanam sampai panen (atau hari ini).
const sqlSemuaKeg = (sid, v, x, t, ks, kt) => sqlKeg(sid, 'semai', ks, v.ts, x.tn ? v.tt : t) + (x.tn ? sqlKeg(sid, 'tanam', kt, v.tt, x.pan ? v.tp : t) : '');

export function tambahLahan(muat) {
  const t = hariIni();
  modal('<h2>Tambah Lahan</h2>'
    + field('Nama Lahan', 'nl', 'Contoh: Sawah Depan', 'lahan', 'text', 'off', 'maxlength="60"')
    + field('Luas Lahan (m²)', 'lu', 'Contoh: 2500', 'luas', 'text', 'off', 'inputmode="decimal"')
    + pilihan('Status Lahan', 'kp', 'lahan', [['milik', 'Milik Sendiri'], ['sewa', 'Sewa']])
    + `<div id="bw"><p class="sub tengah">Data Sewa</p>${medanSewa(null, t)}<hr class="tutup"></div>`
    + bagianSiklus({ s: null, t, min: AWAL }), 'Tambah', async (v) => {
    const luas = angkaDari(v.lu);
    if (!v.nl) throw salah('Nama lahan wajib diisi');
    if (!(luas > 0)) throw salah('Luas lahan harus lebih dari 0');
    const x = bacaSiklus(v, null, t, AWAL), ks = bacaKeg(v, 'semai'), kt = x.tn ? bacaKeg(v, 'tanam') : [], sw = v.kp === 'sewa' ? bacaSewa(v) : null;
    await run('INSERT INTO lahan (nama_lahan, luas_m2, pengguna_id) VALUES (?, ?, ?)', [v.nl, luas, sesi.uid]);
    try {
      // shortcut: MAX(id) = baris yang baru dimasukkan (satu sesi pada satu HP, tombol dikunci saat simpan); ganti executeSet bila sudah teruji di HP.
      await run('INSERT INTO siklus_tanam (lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg, tanggal_tanam, status, fase_aktif, lama_semai, lama_tanam) VALUES ((SELECT MAX(id) FROM lahan), ?, ?, ?, ?, ?, ?, ?, ?)',
        [v.ts, x.jb, x.hb, x.tn ? v.tt : null, x.tn ? 'tanam' : 'semai', x.tn ? 'pindah_tanam' : 'pra_tanam', x.ls ?? null, x.lt ?? null]);
      if (sw) await run('INSERT INTO sewa_lahan (lahan_id, tanggal_mulai, tanggal_selesai, biaya) VALUES ((SELECT MAX(id) FROM lahan), ?, ?, ?)', [sw.m, sw.s, sw.b]);
      const sql = sqlSemuaKeg((await q('SELECT MAX(id) AS sid FROM siklus_tanam'))[0].sid, v, x, t, ks, kt);
      if (sql) await exec(sql, true);
    } catch (e) {
      await exec('DELETE FROM sewa_lahan WHERE lahan_id = (SELECT MAX(id) FROM lahan); DELETE FROM aktivitas_lahan WHERE siklus_id IN (SELECT id FROM siklus_tanam WHERE lahan_id = (SELECT MAX(id) FROM lahan)); DELETE FROM siklus_tanam WHERE lahan_id = (SELECT MAX(id) FROM lahan); DELETE FROM lahan WHERE id = (SELECT MAX(id) FROM lahan);', true);
      throw e;
    }
  }, muat);
  pasang(true);
}

// l = {id, nama, luas}; sid = siklus yang sedang tampil di layar Data (boleh kosong bila lahan belum punya siklus).
export async function ubahLahan(l, sid, muat) {
  const t = hariIni(), ada = { semai: {}, tanam: {} };
  const [s] = sid ? await q('SELECT s.status, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt, s.tanggal_panen AS tp, s.jumlah_bibit_kg AS jb, s.harga_bibit_per_kg AS hb, s.hasil_kg AS kg, s.hasil_rp AS rp, s.lama_semai AS ls, s.lama_tanam AS lt, (SELECT MAX(tanggal_panen) FROM siklus_tanam x WHERE x.lahan_id = s.lahan_id AND x.id < s.id) AS lalu FROM siklus_tanam s WHERE s.id = ?', [sid]) : [];
  if (s) for (const r of await q('SELECT masa, jenis, COUNT(*) AS n FROM aktivitas_lahan WHERE siklus_id = ? GROUP BY masa, jenis', [sid])) ada[r.masa][r.jenis] = r.n;
  const min = s?.lalu ?? AWAL; // tidak boleh mundur melewati panen sebelumnya
  const nSewa = (await q('SELECT COUNT(*) AS n FROM sewa_lahan WHERE lahan_id = ?', [l.id]))[0].n;
  modal('<h2>Ubah Lahan</h2>'
    + field('Nama Lahan', 'nl', 'Contoh: Sawah Depan', 'lahan', 'text', 'off', `maxlength="60" value="${esc(l.nama)}"`)
    + field('Luas Lahan (m²)', 'lu', 'Contoh: 2500', 'luas', 'text', 'off', `inputmode="decimal" value="${dec(l.luas)}"`)
    + (s ? bagianSiklus({ s, t, min, ada }) : '')
    + `<div class="sw-baris"><div><b>${nSewa ? 'Lahan ini disewa' : 'Lahan sewa?'}</b><small>${nSewa ? 'Atur masa dan biaya sewa' : 'Catat masa dan biaya sewa'}</small></div><a href="#" id="asw">${nSewa ? `Atur Sewa<b class="lencana">${nSewa}</b>` : 'Tambah Sewa'}</a></div>`, 'Simpan', async (v) => {
    const luas = angkaDari(v.lu);
    if (!v.nl) throw salah('Nama lahan wajib diisi');
    if (!(luas > 0)) throw salah('Luas lahan harus lebih dari 0');
    if (!s) return run('UPDATE lahan SET nama_lahan = ?, luas_m2 = ? WHERE id = ?', [v.nl, luas, l.id]);
    const x = bacaSiklus(v, s, t, min), ks = bacaKeg(v, 'semai'), kt = x.tn ? bacaKeg(v, 'tanam') : [];
    // shortcut: tanggal kegiatan lama tidak dicek terhadap tanggal tanam/panen yang baru; ubah lewat kalender bila ada yang janggal.
    const set = ['tanggal_mulai_semai = ?', 'jumlah_bibit_kg = ?', 'harga_bibit_per_kg = ?'], arg = [v.ts, x.jb, x.hb];
    if (x.tn) {
      set.push('tanggal_tanam = ?');
      arg.push(v.tt);
      if (s.status === 'semai') set.push("status = 'tanam'", "fase_aktif = 'pindah_tanam'");
    }
    if (x.pan) { set.push('tanggal_panen = ?', 'hasil_kg = ?', 'hasil_rp = ?'); arg.push(v.tp, x.kg, x.rp); }
    else { set.push(x.tn ? 'lama_tanam = ?' : 'lama_semai = ?'); arg.push(x.tn ? x.lt : x.ls); }
    await run('UPDATE lahan SET nama_lahan = ?, luas_m2 = ? WHERE id = ?', [v.nl, luas, l.id]);
    await run(`UPDATE siklus_tanam SET ${set.join(', ')} WHERE id = ?`, [...arg, sid]);
    const sql = sqlSemuaKeg(sid, v, x, t, ks, kt);
    if (sql) await exec(sql, true);
  }, muat);
  if (s) pasang(s.status === 'semai');
  document.querySelector('#asw').onclick = (e) => { e.preventDefault(); e.target.closest('.scrim').remove(); sewaLahan(l, muat); };
}