import { q, exec, sesi } from './db.js';
import { ubahLahan } from './lahan.js';
import { sewaLahan } from './sewa.js';
import { rangka, pasang, geser, nm, donat, baris, chip, urut, hero, navigasi, hum, modal as dialog } from './ui.js';
import { hariIni, usia, rataKegiatan, angka, esc, bulanTahun, statusSewa, tgl } from './hitung.js';

const app = document.getElementById('app');
const JENIS = ['pemupukan', 'penyemprotan', 'penyiraman'];
const MASA = [['semai', 'Semai'], ['tanam', 'Tanam']];
const FASE = { pra_tanam: 'Pra-Tanam', pindah_tanam: 'Pindah Tanam', vegetatif: 'Vegetatif', generatif: 'Generatif', pematangan: 'Pematangan', panen: 'Panen' };
const STATUS = { semai: 'Semai', tanam: 'Tanam', panen: 'Panen' };
const JG = { wereng: 'Wereng', virus: 'Virus', walang_sangit: 'Walang Sangit', tikus: 'Tikus', padi_ambruk: 'Padi Ambruk' };
const hari = (h) => (h == null ? '—' : `${angka(h)} hari`);
const kali = (n) => `${angka(n)} kali`;
let mundur = 0; // siklus lahan terpilih: 0 = terbaru (berjalan/terakhir panen), 1 = sebelumnya, dst.
let pilih = null; // lahan terpilih; null = Semua (tidak disimpan, kembali ke "Semua" tiap app dibuka)

// Semua lahan: rata-rata per siklus yang sudah panen. Donat geser: kegiatan per masa | usia semai-tanam.
function keseluruhan(P, A, nL) {
  const r = rataKegiatan(P, A), kepala = hero('Rata-rata per panen', 'Keseluruhan Lahan', r.n ? `<span class="pil">${angka(r.n)} Panen · ${angka(nL)} Lahan</span>` : '');
  if (!r.n) return `${kepala}<p class="kosong">Belum ada panen. Data muncul setelah satu siklus dipanen.</p>`;
  const slide = (j, d, t) => `<div class="slide"><h3>${j}</h3>${donat(d, undefined, t)}</div>`;
  const keg = MASA.flatMap(([m, t]) => JENIS.map((j) => [`${nm(j)} ${t}`, r[m][j]]));
  const total = keg.reduce((t, [, v]) => t + v, 0);
  return `${kepala}<small class="cat">Geser grafik untuk melihat usia semai-tanam</small>`
    + `<div class="slides" tabindex="0" role="region" aria-label="Grafik">${slide('Rata-Rata Kegiatan per Panen', keg, [angka(total), 'kali'])}${slide('Rata-Rata Usia Semai dan Tanam', [['Usia Semai', r.us], ['Usia Tanam', r.ut]], [angka(r.us + r.ut), 'hari'])}</div>`
    + '<div class="titik"><i class="on"></i><i></i></div><div class="rinci">'
    + baris('Rata-Rata Panen per Lahan', kali(r.n / nL))
    + keg.map(([n, v]) => baris(`Rata-Rata ${n}`, kali(v))).join('')
    + baris('Rata-Rata Usia Saat Semai', hari(r.us)) + baris('Rata-Rata Usia Saat Tanam (Panen)', hari(r.ut))
    + '</div>';
}

const AKSI = '<div class="aksi"><button class="u" data-a="ubah">Ubah Lahan</button><button class="u" data-a="sewa">Sewa</button><button class="h" data-a="hapus">Hapus</button></div>';

// Anak dihapus eksplisit (satu transaksi): tidak bergantung pada PRAGMA foreign_keys/CASCADE di plugin. id dari SQLite (angka), bukan input.
function hapus(l, muat) {
  dialog(`<h2>Hapus Lahan?</h2><p class="info hps">${esc(l.nama)} beserta seluruh siklus dan kegiatannya akan dihapus permanen, termasuk riwayat panen. Tidak bisa dibatalkan.</p>`, 'Hapus', async () => {
    const id = Number(l.id), sk = `SELECT id FROM siklus_tanam WHERE lahan_id = ${id}`;
    await exec(`DELETE FROM rencana_kegiatan WHERE siklus_id IN (${sk}); DELETE FROM jadwal_ubah WHERE siklus_id IN (${sk}); DELETE FROM jadwal_hapus WHERE siklus_id IN (${sk}); DELETE FROM sewa_lahan WHERE lahan_id = ${id}; DELETE FROM kejadian_gangguan WHERE siklus_id IN (${sk}); DELETE FROM aktivitas_lahan WHERE siklus_id IN (${sk}); DELETE FROM siklus_tanam WHERE lahan_id = ${id}; DELETE FROM lahan WHERE id = ${id};`, true);
  }, muat);
}

// Satu lahan: siklus terbaru (yang aktif, atau yang terakhir dipanen).
function kartu(l, A, today, sw = [], gg = []) {
  if (!l.sid) return `${hero('Lahan', esc(l.nama))}<p class="kosong">Belum ada siklus.</p>${AKSI}`;
  const u = usia(l, today), ada = u.tn != null;
  const ubin = (v, k) => `<div><b>${v}</b><small>${k}</small></div>`;
  const masa = (m, t, d) => `<p class="sub">Siklus ${t}</p>`
    + JENIS.map((j) => baris(`Jumlah ${nm(j)}`, kali(A.filter((a) => a.sid === l.sid && a.masa === m && a.jenis === j).length))).join('')
    + baris(`Usia Siklus ${t}`, hari(d));
  const gangguan = '<p class="sub">Gangguan</p>' + (gg.length ? gg.map((x) => baris(`${JG[x.jenis] ?? esc(hum(x.jenis))} · ${FASE[x.fase] ?? esc(x.fase)}`, `${tgl(x.tgl)} · ${x.parah}/5`)).join('') : baris('Jumlah Gangguan', kali(0)));
  return hero('Lahan', esc(l.nama), `<span class="pil" data-s="${l.status}">${l.status === 'panen' ? `Panen ${l.no}` : STATUS[l.status]}</span>`)
    + '<div class="tiles">'
    + ubin(`${angka(l.luas)} m²`, 'Luas Lahan')
    + ubin(l.status === 'semai' ? `${u.sm} HSS` : l.status === 'tanam' ? `${u.tn} HST` : 'Sudah Panen', 'Usia Tanam')
    + ubin(FASE[l.fase], 'Fase Tumbuhan') + '</div>'
    + `<div class="lintas" role="img" aria-label="Usia semai ${u.sm} hari${ada ? `, tanam ${u.tn} hari` : ''}"><i class="a" style="flex:${Math.max(u.sm, 0.01)}"></i>${ada ? `<i class="b" style="flex:${Math.max(u.tn, 0.01)}"></i>` : ''}</div>`
    + `<div class="leg lk"><span><i class="l0"></i>Semai ${hari(u.sm)}</span>${ada ? `<span><i class="l1"></i>Tanam ${hari(u.tn)}</span>` : ''}</div>`
    + '<div class="rinci">' + baris('Status Lahan', statusSewa(sw, today).teks) + masa('semai', 'Semai', u.sm) + masa('tanam', 'Tanam', u.tn)
    + baris('Status', STATUS[l.status]) + baris('Hari Total (Panen)', hari(u.total)) + gangguan + '</div>' + AKSI;
}

function isi(d, arah = 0) {
  if (!d.lahan.some((l) => l.id === pilih)) pilih = null;
  const lh = d.lahan.find((x) => x.id === pilih), el = app.querySelector('#kartu');
  el.dataset.sl = arah > 0 ? 'l' : arah < 0 ? 'r' : ''; // arah geser isi saat panah diketuk (CSS)
  app.querySelectorAll('.chip[data-l]').forEach((c) => c.setAttribute('aria-pressed', String(+c.dataset.l === (pilih ?? 0))));
  if (!lh) el.innerHTML = keseluruhan(d.P, d.A, d.lahan.length);
  else {
    const L = d.SK.filter((s) => s.lid === lh.id); // urut id: terakhir = terbaru (berjalan atau panen terakhir)
    mundur = Math.min(Math.max(mundur, 0), Math.max(L.length - 1, 0));
    const s = L[L.length - 1 - mundur];
    d.tampil = s; // siklus yang sedang tampil, dipakai tombol Ubah Lahan
    const nav = L.length > 1 ? navigasi(`Siklus ke-${L.length - mundur} dari ${L.length}`, s.status === 'panen' ? bulanTahun(s.tp) : 'Berjalan', mundur < L.length - 1, mundur > 0, s.status !== 'panen') : '';
    el.innerHTML = nav + kartu(s ? { ...lh, ...s, no: L.slice(0, L.length - mundur).filter((x) => x.status === 'panen').length } : lh, d.A, d.today, d.SW[lh.id] ?? [], d.G[s?.sid] ?? []);
  }
  urut(el);
  geser(el);
}

export async function data({ keluar, ke }) {
  const today = hariIni();
  const [u] = await q('SELECT nama_pengguna AS nama, email FROM profil_pengguna WHERE id = ?', [sesi.uid]);
  const lahan = await q('SELECT id, nama_lahan AS nama, luas_m2 AS luas FROM lahan WHERE pengguna_id = ? ORDER BY id', [sesi.uid]);
  // shortcut: seluruh siklus dan kegiatan dimuat ke memori; agregasi di SQL bila ribuan siklus.
  const SK = await q('SELECT s.id AS sid, s.lahan_id AS lid, s.status, s.fase_aktif AS fase, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt, s.tanggal_panen AS tp FROM siklus_tanam s WHERE s.lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?) ORDER BY s.id', [sesi.uid]);
  const P = SK.filter((s) => s.status === 'panen').map((s) => ({ id: s.sid, tp: s.tp, us: usia(s, today).sm, ut: usia(s, today).tn }));
  const A = await q('SELECT siklus_id AS sid, jenis, masa FROM aktivitas_lahan');
  app.innerHTML = rangka({ nama: u.nama, aktif: 'Data', isi: `<div class="chips">${chip(0, 'Semua')}${lahan.map((l) => chip(l.id, l.nama)).join('')}</div><section class="k data lurus" id="kartu"></section>` });
  pasang({ nama: u.nama, email: u.email, keluar, ke });
  // Hanya laporan terbukti (terbukti = 0: peringatan tidak terjadi); terbaru dulu.
  const G = {};
  for (const r of await q('SELECT siklus_id AS sid, jenis, fase_aktif AS fase, tanggal_kejadian AS tgl, keparahan AS parah FROM kejadian_gangguan WHERE terbukti = 1 AND siklus_id IN (SELECT s.id FROM siklus_tanam s WHERE s.lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?)) ORDER BY tanggal_kejadian DESC, id DESC', [sesi.uid])) (G[r.sid] ??= []).push(r);
  const SW = {};
  for (const r of await q('SELECT lahan_id AS lid, tanggal_mulai AS m, tanggal_selesai AS s FROM sewa_lahan WHERE lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?)', [sesi.uid])) (SW[r.lid] ??= []).push(r);
  const d = { lahan, SK, P, A, today, SW, G }, muat = () => data({ keluar, ke });
  app.querySelector('#kartu').onclick = (e) => {
    const g = e.target.closest('button[data-g]');
    if (g) { mundur += +g.dataset.g; isi(d, +g.dataset.g); return; }
    const a = e.target.closest('button[data-a]')?.dataset.a, l = d.lahan.find((x) => x.id === pilih);
    if (a && l) a === 'ubah' ? ubahLahan(l, d.tampil?.sid, muat) : a === 'sewa' ? sewaLahan(l, muat) : hapus(l, muat);
  };
  app.querySelector('.chips').onclick = (e) => { const c = e.target.closest('.chip'); if (c) { pilih = +c.dataset.l || null; mundur = 0; isi(d); } };
  isi(d);
}