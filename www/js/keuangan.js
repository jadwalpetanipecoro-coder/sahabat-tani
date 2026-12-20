import { q, sesi } from './db.js';
import { rangka, pasang, geser, info, nm, donat, baris, chip, urut, hero, navigasi } from './ui.js';
import { ringkas, rp, tgl, angka, esc, rupiah, bulanTahun, bagianSewa, sewaSiklus, selisih } from './hitung.js';

const app = document.getElementById('app');
const JENIS = ['penyiraman', 'penyemprotan', 'pemupukan'];
let nomor = 0; // satu lahan: panen yang dilihat, 0 = terbaru, 1 = sebelumnya, dst.
let pilih = null; // lahan terpilih; null = semua lahan (tidak ikut tersimpan, kembali ke "Semua" tiap app dibuka)

// Rincian masa semai/tanam. Semua lahan: rata-rata per panen. Satu lahan: tiap kegiatan (tanggal + biaya).
function rincian(m, r, lh, S, A) {
  const rata = !lh, id = new Set(S.map((s) => s.id)), bag = (v) => rp(rata ? v / r.n : v);
  let h = `<h2>${rata ? 'Rerata ' : ''}Pengeluaran Masa ${m === 'semai' ? 'Semai' : 'Tanam'}</h2><div class="rinci">`;
  if (m === 'semai') h += baris('Bibit', bag(r.semai.bibit));
  for (const j of JENIS) {
    if (rata) { h += baris(`Rata-Rata Pengeluaran ${nm(j)}`, bag(r[m][j])); continue; }
    const L = A.filter((a) => id.has(a.sid) && a.masa === m && a.jenis === j);
    h += `<p class="sub">${nm(j)}</p>${L.length ? L.map((a) => baris(tgl(a.tgl), rp(a.rp))).join('') : baris('Belum Ada', '—')}`;
  }
  return `${h}<div class="jml"><span>${rata ? 'Rata-Rata Total Pengeluaran' : 'Total Pengeluaran'}</span><b>${bag(r[m === 'semai' ? 'sm' : 'tn'])}</b></div></div>`;
}

// Rincian sewa lahan. Satu lahan: tiap sewa yang tumpang-tindih dengan panen itu (bagiannya). Semua lahan: rata-rata per panen untuk tiap lahan.
function rincianSewa(r, lh, S, d) {
  const rata = !lh;
  let h = `<h2>${rata ? 'Rerata ' : ''}Biaya Sewa Lahan</h2><div class="rinci">`, ada = false;
  if (rata) for (const l of d.lahan) { const v = S.filter((s) => s.lid === l.id).reduce((t, s) => t + s.sewa, 0); if (v) { ada = true; h += baris(esc(l.nama), rp(v / r.n)); } }
  else for (const s of S) for (const w of d.W.filter((x) => x.lid === s.lid)) {
    const v = bagianSewa(w, s.ms, s.tp);
    if (!v) continue;
    ada = true;
    h += baris(`${tgl(w.m)} – ${tgl(w.s)}<small>${selisih(w.m > s.ms ? w.m : s.ms, w.s < s.tp ? w.s : s.tp) + 1} dari ${selisih(w.m, w.s) + 1} hari sewa</small>`, rp(v));
  }
  if (!ada) h += baris('Belum Ada Bagian', '—');
  return `${h}<div class="jml"><span>${rata ? 'Rata-Rata Total Sewa' : 'Total Sewa'}</span><b>${rp(rata ? r.sewa / r.n : r.sewa)}</b></div></div><p class="info">${rata ? 'Rata-rata per panen, dirinci per lahan.' : 'Biaya sewa dibagi rata per hari sewa. Panen ini menanggung hari sewa yang jatuh antara mulai semai dan panen.'}</p>`;
}

function isi(d, arah = 0) {
  if (!d.lahan.some((l) => l.id === pilih)) pilih = null;
  const lh = d.lahan.find((l) => l.id === pilih) ?? null, rata = !lh;
  const semua = lh ? d.S.filter((s) => s.lid === lh.id) : d.S; // urut tanggal panen
  nomor = Math.min(Math.max(nomor, 0), Math.max(semua.length - 1, 0));
  // Satu lahan: satu panen per tampilan (panah). Semua lahan: rata-rata seluruh panen.
  const S = lh && semua.length ? [semua[semua.length - 1 - nomor]] : semua, r = ringkas(S, d.A);
  const nav = lh && semua.length > 1 ? navigasi(`Panen ke-${semua.length - nomor} dari ${semua.length}`, bulanTahun(S[0].tp), nomor < semua.length - 1, nomor > 0) : '';
  const judul = nav + hero('Data Keuangan', lh ? esc(lh.nama) : 'Keseluruhan Lahan', r.n ? `<span class="pil">${lh ? `Panen ${semua.length - nomor}` : `${angka(r.n)} Panen · ${angka(d.lahan.length)} Lahan`}</span>` : '');
  const el = app.querySelector('#kartu');
  el.dataset.sl = arah > 0 ? 'l' : arah < 0 ? 'r' : ''; // arah geser isi saat panah diketuk (CSS)
  app.querySelectorAll('.chip[data-l]').forEach((c) => c.setAttribute('aria-pressed', String(+c.dataset.l === (pilih ?? 0))));
  if (!r.n) { el.innerHTML = `${judul}<p class="kosong">Belum ada panen. Data muncul setelah satu siklus dipanen.</p>`; el.onclick = null; return; }
  const R = rata ? 'Rata-Rata ' : '', b = (v) => rp(rata ? v / r.n : v), klik = (m, l) => `<button class="klik" data-m="${m}" aria-label="Rincian ${l}">Klik</button>`;
  const adaSewa = d.W.some((w) => !lh || w.lid === lh.id), sub = (m) => JENIS.map((j) => [nm(j), r[m][j]]);
  const rugi = r.bersih < 0, slide = (j, x) => `<div class="slide"><h3>${j}</h3>${donat(x, undefined, [rupiah(x.reduce((t, [, v]) => t + Math.max(v, 0), 0) / (rata ? r.n : 1)), 'total'])}</div>`;
  el.innerHTML = `${judul}<div class="rinci">`
    + baris(`${R}Pengeluaran Masa Semai`, b(r.sm), klik('semai', 'Masa Semai'))
    + baris(`${R}Pengeluaran Masa Tanam`, b(r.tn), klik('tanam', 'Masa Tanam'))
    + (adaSewa ? baris(`${R}Pengeluaran Sewa Lahan`, b(r.sewa), klik('sewa', 'Sewa Lahan')) : '') // lahan milik sendiri: tidak ada baris sewa
    + baris(`${R}Total Pengeluaran`, b(r.total))
    + baris(`${R}Penghasilan Kotor`, b(r.kotor))
    + baris('Penghasilan Bersih', rp(r.bersih))
    + baris(`${R}Harga/kg`, r.kg > 0 ? rp(r.kotor / r.kg) : '—')
    + (rata ? baris('Rata-Rata Bersih per Lahan', rp(r.bersih / d.lahan.length)) + baris('Rata-Rata Hasil Panen per Lahan', `${angka(r.kg / d.lahan.length)} kg`) : '')
    + `</div><div class="slides" tabindex="0" role="region" aria-label="Grafik">`
    + slide(rugi ? 'Pembagian Pengeluaran (Rugi)' : 'Pembagian Penghasilan Kotor', [...(rugi ? [] : [['Bersih', r.bersih]]), ['Semai', r.sm], ['Tanam', r.tn], ['Sewa', r.sewa]])
    + slide('Pengeluaran Masa Semai', [['Bibit', r.semai.bibit], ...sub('semai')])
    + slide('Pengeluaran Masa Tanam', sub('tanam'))
    + `</div><div class="titik"><i class="on"></i><i></i><i></i></div><small class="cat">${angka(r.n)} panen${rata ? ', rata-rata per panen' : ''}</small>`;
  el.onclick = (e) => {
    const g = e.target.closest('button[data-g]');
    if (g) { nomor += +g.dataset.g; isi(d, +g.dataset.g); return; }
    const m = e.target.closest('.klik')?.dataset.m; if (m) info(m === 'sewa' ? rincianSewa(r, lh, S, d) : rincian(m, r, lh, S, d.A)); };
  urut(el);
  geser(el);
}

export async function keuangan({ keluar, ke }) {
  const [u] = await q('SELECT nama_pengguna AS nama, email FROM profil_pengguna WHERE id = ?', [sesi.uid]);
  const lahan = await q('SELECT id, nama_lahan AS nama FROM lahan WHERE pengguna_id = ? ORDER BY id', [sesi.uid]);
  // shortcut: seluruh panen dimuat ke memori; batasi/agregasi di SQL bila ribuan siklus.
  const S = await q("SELECT id, lahan_id AS lid, tanggal_mulai_semai AS ms, tanggal_panen AS tp, CAST(ROUND(jumlah_bibit_kg * harga_bibit_per_kg) AS INTEGER) AS bibit, hasil_kg AS kg, hasil_rp AS rp FROM siklus_tanam WHERE status = 'panen' AND lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?) ORDER BY tanggal_panen, id", [sesi.uid]);
  const A = await q("SELECT a.siklus_id AS sid, a.jenis, a.masa, a.tanggal AS tgl, a.pengeluaran AS rp FROM aktivitas_lahan a JOIN siklus_tanam s ON s.id = a.siklus_id WHERE s.status = 'panen' ORDER BY a.tanggal, a.id");
  const W = await q('SELECT lahan_id AS lid, tanggal_mulai AS m, tanggal_selesai AS s, biaya AS b FROM sewa_lahan WHERE lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?)', [sesi.uid]);
  for (const s of S) s.sewa = sewaSiklus(W.filter((w) => w.lid === s.lid), s.ms, s.tp); // bagian sewa tiap panen (dibagi per hari)
  app.innerHTML = rangka({ nama: u.nama, aktif: 'Hitung', isi: `<div class="chips">${chip(0, 'Semua')}${lahan.map((l) => chip(l.id, l.nama)).join('')}</div><section class="k data" id="kartu"></section>` });
  pasang({ nama: u.nama, email: u.email, keluar, ke });
  const d = { lahan, S, A, W };
  app.querySelector('.chips').onclick = (e) => { const c = e.target.closest('.chip'); if (c) { pilih = +c.dataset.l || null; nomor = 0; isi(d); } };
  isi(d);
}