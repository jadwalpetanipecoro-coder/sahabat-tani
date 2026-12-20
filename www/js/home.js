import { q, run, exec, sesi } from './db.js';
import { ico, field, pilihan, nm, salah, rangka, pasang, geser, tarik, urut, toast, bagiNotif, bacaKonten, bacaGangguan, hum, info, modal as dialog } from './ui.js';
import { jadwalkanHp } from './notif.js';
import { get } from './api.js';
import { data } from './data.js';
import { keuangan } from './keuangan.js';
import { tambahLahan } from './lahan.js';
import { POLA_AWAL } from './config.js';
import { hariIni, angkaDari, kegiatan, tonggak, rupiah, angka, esc, rp as fmt, tambahHari, senin, rencana, rencanaTambahan, sewaSiklus, slotCuaca, tgl, polaSiklus, selisih, kunciKeg, halamanPanen, statusSewa, faseSewa } from './hitung.js';
import { sinkronBeranda, kirimKontribusiSiklus, kirimKontribusiGangguan, sinkronAntrean, namaWilayahDariKode } from './sinkron.js';

const app = document.getElementById('app');
const lbl = (x) => (tonggak(x) ? nm(x.jenis) : x.urutan_ke > 100 ? `${nm(x.jenis)} tambahan` : `${nm(x.jenis)} ke-${x.urutan_ke}`);
let halGr = 0; // halaman grafik panen: 0 = 6 panen terbaru, 1 = 6 sebelumnya, dst.; kembali ke 0 tiap tab Home dibuka
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const PLUS = ico('<path d="M12 5v14M5 12h14"/>', 28, 'currentColor').replace('stroke-width="1.8"', 'stroke-width="2.6"');
const modal = (isi, tombol, onSubmit) => dialog(isi, tombol, onSubmit, () => tampil(true));

let keluar;
// Satu pintu pindah tab; layar lain menerimanya lewat callback ke (tanpa impor melingkar).
const pergi = (n) => ({ Home: tampil, Data: () => data({ keluar, ke: pergi }), Hitung: () => keuangan({ keluar, ke: pergi }) })[n]();
let onlineTerpasang = false;
export async function beranda(onKeluar) {
  keluar = onKeluar;
  if (!onlineTerpasang) { // satu pendengar saja, walau beranda() dipanggil tiap login
    onlineTerpasang = true;
    window.addEventListener('online', () => { if (sesi.uid) sinkronAntrean(sesi.uid).catch(() => {}); });
  }
  await tampil();
}

// Grafik batang SVG sederhana (tanpa pustaka). d = [{l: label, v: nilai}]; nilai negatif turun dari garis nol.
function grafik(d, fmt) {
  if (!d.length) return '<p class="kosong">Belum ada panen.</p>';
  const W = 320, H = 160, top = 24, bot = 36, n = d.length, w = W / n, bw = Math.min(36, w * 0.6);
  const mx = Math.max(0, ...d.map((x) => x.v)), mn = Math.min(0, ...d.map((x) => x.v)), span = mx - mn || 1;
  const y = (v) => top + ((mx - v) / span) * (H - top - bot), y0 = y(0);
  const bar = ({ l, v }, i) => {
    const x = i * w + (w - bw) / 2, t = Math.min(y(v), y0), h = Math.max(Math.abs(y(v) - y0), 1), c = x + bw / 2;
    return `<rect class="${v < 0 ? 'neg' : 'bar'}" x="${x}" y="${t}" width="${bw}" height="${h}" rx="4"/><text x="${c}" y="${v < 0 ? t + h + 12 : t - 5}" text-anchor="middle">${fmt(v)}</text><text x="${c}" y="${H - 6}" text-anchor="middle">${l}</text>`;
  };
  return `<svg viewBox="0 0 ${W} ${H}" role="img"><line class="nol" x1="0" x2="${W}" y1="${y0}" y2="${y0}"/>${d.map(bar).join('')}</svg>`;
}

// Kalender kegiatan: strip 1 pekan; panah ganti pekan tanpa batas ke depan/belakang, hari kosong = "Belum ada rencana". E = {tanggal: [{jenis, urutan_ke, rp, nama, rencana?, telat?}]}.
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], SGK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
let kalPilih = null; // tanggal terpilih; null = hari ini (tidak disimpan setelah app ditutup)
const judul = (e) => (e.urutan_ke && !tonggak(e) ? lbl(e) : nm(e.jenis));

function kalender(el, E, today, onTambah, onJadwal) {
  const pilih = () => kalPilih ?? today;
  const daftar = () => {
    const t = pilih(), L = E[t] ?? [];
    return '<div class="kal-bar">' + `<h3 class="kal-t">${HARI[new Date(t).getUTCDay()]}, ${+t.slice(8)} ${BLN[+t.slice(5, 7) - 1]}${t === today ? ' (Hari Ini)' : t > today ? ' (Rencana)' : ''}</h3>` + (t === today ? '' : '<button class="kal-i" data-ini>Hari Ini</button>') + '</div>'
      + (L.length ? L.map((e, i) => `<div class="ev${e.rencana ? ' rcn' : ''}${e.telat ? ' tlt' : ''}" data-j="${e.jenis}"${e.id ? ` data-k="${e.k ?? (e.urutan_ke ? 'a' : 's')}" data-id="${e.id}"` : e.nyata ? ` data-r="${i}"` : ''} style="--i:${i}"><div><b>${judul(e)}</b><small>${esc(e.nama)}</small></div>${e.rencana ? `<span${e.telat ? ' class="tl"' : ''}>${e.telat ? `Terlambat ${e.telat} hari` : 'Rencana'}</span>` : e.rp > 0 ? `<span>${fmt(e.rp)}</span>` : ''}</div>`).join('') : `<p class="kosong">${t > today ? 'Belum ada rencana kegiatan.' : 'Belum ada catatan kegiatan.'}</p>`)
      + (L.some((e) => e.id || e.nyata) ? '<small class="cat">Ketuk catatan untuk mengubah atau menghapus</small>' : '')
      + (onTambah ? `<button class="kal-add" data-add>${ico('<path d="M12 5v14M5 12h14"/>', 18, 'currentColor')}Tambah Kegiatan</button>` : '');
  };
  const titik = (x) => (E[x] ? (E[x].some((e) => e.telat) ? ' class="telat"' : E[x].some((e) => e.rencana) ? ' class="rcn"' : ' class="ada"') : ''); // merah terlambat, kuning belum, hijau selesai
  const gambar = () => {
    const t = pilih(), s = senin(t), hr = [...Array(7)].map((_, i) => tambahHari(s, i));
    const pan = (d, a) => `<button class="kal-b" data-p="${d}" aria-label="${a}">${ico(d < 0 ? '<path d="m15 6-6 6 6 6"/>' : '<path d="m9 6 6 6-6 6"/>', 18, 'currentColor')}</button>`;
    el.innerHTML = `<div class="kal-h"><h3>Kalender Kegiatan</h3><div class="kal-n">${pan(-1, 'Pekan sebelumnya')}<b>${BLN[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}</b>${pan(1, 'Pekan berikutnya')}</div></div>`
      + `<div class="kal-w">${hr.map((x, i) => `<button class="hr" data-t="${x}" aria-pressed="${x === t}"${x === today ? ' data-h' : ''} style="--i:${i}" aria-label="${+x.slice(8)} ${BLN[+x.slice(5, 7) - 1]}"><small>${SGK[i]}</small><b>${+x.slice(8)}</b><i${titik(x)}></i></button>`).join('')}</div>`
      + `<div class="kal-l">${daftar()}</div>`;
  };
  el.onclick = (e) => {
    const ev = e.target.closest('.ev[data-id]');
    if (ev) return ubahCatatan(ev.dataset.k, +ev.dataset.id, ev.dataset.j, today);
    const r = e.target.closest('.ev[data-r]');
    if (r) return onJadwal(E[pilih()][+r.dataset.r]);
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.p) { kalPilih = tambahHari(pilih(), 7 * +b.dataset.p); gambar(); } // pindah pekan: hari yang sama di pekan itu
    else if ('ini' in b.dataset) { kalPilih = null; gambar(); }
    else if ('add' in b.dataset) onTambah(pilih());
    else if (b.dataset.t) {
      kalPilih = b.dataset.t;
      el.querySelectorAll('.hr').forEach((h) => h.setAttribute('aria-pressed', String(h === b)));
      el.querySelector('.kal-l').innerHTML = daftar();
    }
  };
  gambar();
}

// Lahan tanpa siklus aktif: ringkasan panen terakhir (p) + tombol siklus baru.
function kartuKosong(l, p, i) {
  const isi = p
    ? `<b>${esc(l.nama)} (${selisih(p.tt, p.tp)} HST)</b><p>Panen selesai ${tgl(p.tp)}</p><small class="ket">${angka(p.kg)} kg · Kotor ${rupiah(p.rp)} · Bersih ${rupiah(p.bersih)}</small><div class="prog" role="img" aria-label="Siklus selesai 100%"><i style="width:100%"></i></div>`
    : `<b>${esc(l.nama)}</b><p>Belum ada siklus</p>`;
  return `<article class="k kt"><span class="tab off">${p ? 'PANEN' : 'KOSONG'}</span><div>${isi}<div class="aksi"><button class="pjg" data-baru="${i}">Mulai Siklus Baru</button>${p ? `<button class="pjg gg" data-g="${i}">Lapor Gangguan</button>` : ''}</div></div></article>`;
}

function kartuLahan({ l, k, p }, i, pola) {
  if (!k) return kartuKosong(l, p, i);
  const judul = `<b>${esc(l.nama)} (${k.u} ${l.status === 'semai' ? 'HSS' : 'HST'})</b>`;
  const nanti = k.nanti ? `Berikutnya: ${lbl(k.nanti)}, hari ke-${k.nanti.hari_target}` : 'Tidak ada jadwal lagi';
  // Kemajuan menuju tonggak masa ini (pindah tanam / panen), dari pola.
  const T = polaSiklus(pola, l).find((x) => tonggak(x) && x.masa === l.status)?.hari_target;
  const prog = T ? `<div class="prog" role="img" aria-label="${k.u} dari ${T} hari"><i style="width:${Math.min(100, Math.round((k.u / T) * 100))}%"></i></div>` : '';
  const atur = T ? `<button class="pjg" data-p="${i}" aria-label="Atur masa ${nm(l.status === 'semai' ? 'Semai' : 'Tanam')} ${T} hari">Masa ${nm(l.status === 'semai' ? 'Semai' : 'Tanam')} ${T} Hari</button>` : '';
  const aksi = `<div class="aksi">${atur}<button class="pjg gg" data-g="${i}">Lapor Gangguan</button></div>`;
  if (k.tiba) {
    const { jenis } = k.tiba;
    return `<article class="k kt"><button class="tab" data-i="${i}" aria-label="Selesaikan ${nm(jenis)} ${esc(l.nama)}">KLIK</button><div>${judul}<p>${lbl(k.tiba)}</p><small class="ket${k.telat ? ' telat' : ''}">${k.telat ? `Terlambat ${k.telat} hari` : 'Jadwal hari ini'}</small>${prog}${aksi}</div></article>`;
  }
  const t = k.terakhir;
  return `<article class="k kt"><span class="tab off">SELESAI</span><div>${judul}<p>${t ? `${lbl(t)} selesai` : 'Belum ada kegiatan'}</p><small class="ket">${nanti}</small>${prog}${aksi}</div></article>`;
}

// Konten website (GET /konten-beranda) disimpan di cache_server 'konten_beranda' (dibaca lewat bacaKonten di ui.js); offline memakai salinan terakhir.
async function muatKonten() { // true bila isinya berubah
  const k = await get('/konten-beranda');
  if (!Array.isArray(k.opt) || !Array.isArray(k.jadwal)) throw new Error('Konten beranda tidak valid');
  const j = JSON.stringify({ opt: k.opt, jadwal: k.jadwal });
  const [lama] = await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'konten_beranda'");
  if (lama?.j === j) return false;
  if (lama) { // pembaruan (bukan unduhan pertama): hitung item baru/berubah untuk badge tombol Himbauan & Jadwal
    try {
      const o = JSON.parse(lama.j), ada = new Set([...o.opt, ...o.jadwal].map((x) => JSON.stringify(x)));
      const n = [...k.opt, ...k.jadwal].filter((x) => !ada.has(JSON.stringify(x))).length;
      if (n) localStorage.setItem('konten_baru', String((Number(localStorage.getItem('konten_baru')) || 0) + n));
    } catch { /* tanpa badge */ }
  }
  await run('INSERT OR REPLACE INTO cache_server (kunci, payload_json, diambil_at) VALUES (?, ?, ?)', ['konten_beranda', j, new Date().toISOString()]);
  return true;
}
// Ringkasan gangguan wilayah (GET /gangguan-wilayah) -> cache_server 'gangguan_wilayah', dibaca dialog Himbauan (ui.js); offline memakai salinan terakhir.
async function muatGangguan(kode) {
  if (!kode) return;
  const g = await get(`/gangguan-wilayah?adm4=${encodeURIComponent(kode)}`);
  if (!Array.isArray(g.gangguan)) throw new Error('Data gangguan wilayah tidak valid');
  await run('INSERT OR REPLACE INTO cache_server (kunci, payload_json, diambil_at) VALUES (?, ?, ?)', ['gangguan_wilayah', JSON.stringify({ adm4: kode, ...g }), new Date().toISOString()]);
}
// jadwal_budidaya (website) -> pola {jenis, masa, urutan_ke, hari_target}. Dipakai hanya bila lengkap (ada pindah tanam semai + panen tanam); selain itu null.
const JENIS_POLA = ['penyiraman', 'penyemprotan', 'pemupukan', 'pindah_tanam', 'panen'];
const polaWeb = (j) => {
  const p = j.map((x) => ({ jenis: x.jenis, masa: x.masa, urutan_ke: Number(x.urutan_ke), hari_target: Number(x.hari_rekomendasi) }))
    .filter((x) => JENIS_POLA.includes(x.jenis) && (x.masa === 'semai' || x.masa === 'tanam') && Number.isInteger(x.urutan_ke) && x.urutan_ke >= 1 && x.hari_target > 0);
  return p.some((x) => x.jenis === 'pindah_tanam' && x.masa === 'semai') && p.some((x) => x.jenis === 'panen' && x.masa === 'tanam') ? p : null;
};

async function tampil(ulang = false) {
  if (!ulang) halGr = 0;
  const today = hariIni();
  const [u] = await q('SELECT nama_pengguna AS nama, email, wilayah_kode, wilayah_nama, setuju_kontribusi FROM profil_pengguna WHERE id = ?', [sesi.uid]);
  let slot = [], bawaan = false, dini = [], diambil = '';
  try {
    const cwCache = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'cuaca'"))[0]?.j ?? '{}');
    if (!u.wilayah_kode || !cwCache.adm4 || cwCache.adm4 === u.wilayah_kode) { slot = slotCuaca(cwCache.slot); bawaan = Boolean(cwCache.bawaan); dini = Array.isArray(cwCache.peringatan_dini) ? cwCache.peringatan_dini : []; diambil = cwCache.diambil_at ?? ''; }
  } catch { /* cache rusak = anggap kosong */ }

  const { opt, jadwal } = await bacaKonten();
  let pola = polaWeb(jadwal) ?? POLA_AWAL; // jadwal_budidaya website; POLA_AWAL hanya cadangan terakhir
  try {
    const plCache = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'pola'"))[0]?.j ?? '{}');
    const targetPola = u.wilayah_kode || 'default';
    if (Array.isArray(plCache.jadwal) && plCache.jadwal.length && (!plCache.adm4 || plCache.adm4 === targetPola)) {
      pola = plCache.jadwal;
    }
  } catch { /* pakai pola website / POLA_AWAL */ }

  const now = new Date(), cw = (c) => (c ? `<p class="ada">${esc(c.suhu)}°C</p><small>${esc(c.cuaca)}</small>${c.hu == null && c.ws == null ? '' : `<small>${esc(c.hu ?? '-')}% · ${esc(c.ws ?? '-')} km/j</small>`}` : '<p>—</p><small>Belum ada data</small>');
  // Kotak kiri: slot ke-2 dst (slot pertama = Cuaca Saat Ini). Kosong/1 slot = satu kartu "Belum ada data"; titik = jumlah kartu.
  const jam = (c) => String(c.waktu || '').slice(11, 16), ke = slot.slice(1);
  const kartuCw = ke.length ? ke.map((c) => `<div class="slide"><h3>${jam(c) ? `Cuaca Pukul ${jam(c)}` : 'Cuaca ke Depan'}</h3>${cw(c)}</div>`) : ['<div class="slide"><h3>Cuaca ke Depan</h3>' + cw(null) + '</div>'];
  // Penanda cuaca lama: offline atau cache lewat TTL 180 menit (sinkron.js mengembalikan cache itu saat gagal).
  const tuaCw = diambil && !Number.isNaN(Date.parse(diambil)) && (!navigator.onLine || Date.now() - Date.parse(diambil) > 180 * 6e4)
    ? `<small class="basi">${navigator.onLine ? 'Data lama' : 'Offline'} · ${new Date(diambil).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small>` : '';
  const uid = sesi.uid, MILIK = 'SELECT id FROM lahan WHERE pengguna_id = ?';
  const [st] = await q(`SELECT COUNT(*) AS n, COALESCE(SUM(luas_m2), 0) AS luas, (SELECT COALESCE(SUM(hasil_kg), 0) FROM siklus_tanam WHERE status = 'panen' AND lahan_id IN (${MILIK})) AS kg FROM lahan WHERE pengguna_id = ?`, [uid, uid]);
  const lahan = await q("SELECT l.id, l.nama_lahan AS nama, l.luas_m2 AS luas, s.id AS sid, s.status, s.fase_aktif, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt, s.lama_semai AS ls, s.lama_tanam AS lt FROM lahan l LEFT JOIN siklus_tanam s ON s.lahan_id = l.id AND s.status <> 'panen' WHERE l.pengguna_id = ? ORDER BY l.id", [uid]);
  const ubahan = await q('SELECT siklus_id AS sid, jenis, masa, urutan_ke, tanggal FROM jadwal_ubah');
  const hapusan = await q('SELECT siklus_id AS sid, jenis, masa, urutan_ke FROM jadwal_hapus');
  for (const l of lahan) {
    l.geser = Object.fromEntries(ubahan.filter((x) => x.sid === l.sid).map((x) => [kunciKeg(x), x.tanggal]));
    l.hapus = Object.fromEntries(hapusan.filter((x) => x.sid === l.sid).map((x) => [kunciKeg(x), 1]));
  }
  const akt = await q("SELECT siklus_id, jenis, masa, urutan_ke FROM aktivitas_lahan WHERE siklus_id IN (SELECT id FROM siklus_tanam WHERE status <> 'panen') ORDER BY id");
  // shortcut: semua panen dimuat ke memori (grafik berhalaman); batasi di SQL bila ribuan siklus.
  const W = await q(`SELECT lahan_id AS lid, tanggal_mulai AS m, tanggal_selesai AS s, biaya AS b FROM sewa_lahan WHERE lahan_id IN (${MILIK})`, [uid]);
  const sewa = (lid, ms, tp) => sewaSiklus(W.filter((w) => w.lid === lid), ms, tp); // bagian sewa lahan pada satu siklus (dibagi per hari)
  const panen = (await q(`SELECT lahan_id AS lid, tanggal_mulai_semai AS ms, tanggal_panen AS t, hasil_kg AS kg, hasil_rp - jumlah_bibit_kg * harga_bibit_per_kg - COALESCE((SELECT SUM(pengeluaran) FROM aktivitas_lahan a WHERE a.siklus_id = s.id), 0) AS bersih FROM siklus_tanam s WHERE status = 'panen' AND lahan_id IN (${MILIK}) ORDER BY tanggal_panen, id`, [uid]))
    .map((r) => ({ l: `${BULAN[+r.t.slice(5, 7) - 1]} ${r.t.slice(2, 4)}`, kg: r.kg, rp: Math.round(r.bersih - sewa(r.lid, r.ms, r.t)), t: r.t }));
  // Panen terakhir per lahan (baris belakangan menimpa).
  const akhir = new Map((await q("SELECT id AS sid, lahan_id AS lid, tanggal_mulai_semai AS ms, tanggal_tanam AS tt, tanggal_panen AS tp, hasil_kg AS kg, hasil_rp AS rp, hasil_rp - jumlah_bibit_kg * harga_bibit_per_kg - COALESCE((SELECT SUM(pengeluaran) FROM aktivitas_lahan a WHERE a.siklus_id = s.id), 0) AS bersih FROM siklus_tanam s WHERE status = 'panen' ORDER BY id")).map((r) => [r.lid, { ...r, bersih: r.bersih - sewa(r.lid, r.ms, r.tp) }]));
  // shortcut: seluruh catatan dimuat ke memori; batasi per pekan di SQL bila ribuan baris.
  const E = {};
  for (const r of await q("SELECT a.tanggal AS t, a.jenis, a.urutan_ke, a.pengeluaran AS rp, l.nama_lahan AS nama, a.id FROM aktivitas_lahan a JOIN siklus_tanam s ON s.id = a.siklus_id JOIN lahan l ON l.id = s.lahan_id AND l.pengguna_id = ? UNION ALL SELECT s.tanggal_mulai_semai, 'mulai_semai', NULL, 0, l.nama_lahan, s.id FROM siklus_tanam s JOIN lahan l ON l.id = s.lahan_id AND l.pengguna_id = ? UNION ALL SELECT s.tanggal_tanam, 'pindah_tanam', NULL, 0, l.nama_lahan, s.id FROM siklus_tanam s JOIN lahan l ON l.id = s.lahan_id AND l.pengguna_id = ? WHERE s.tanggal_tanam IS NOT NULL UNION ALL SELECT s.tanggal_panen, 'panen', NULL, 0, l.nama_lahan, s.id FROM siklus_tanam s JOIN lahan l ON l.id = s.lahan_id AND l.pengguna_id = ? WHERE s.tanggal_panen IS NOT NULL ORDER BY t", [uid, uid, uid, uid])) (E[r.t] ??= []).push(r);
  const tambahan = await q("SELECT r.id, r.jenis, r.tanggal AS t, l.nama_lahan AS nama FROM rencana_kegiatan r JOIN siklus_tanam s ON s.id = r.siklus_id JOIN lahan l ON l.id = s.lahan_id WHERE s.status <> 'panen' AND l.pengguna_id = ? ORDER BY r.tanggal, r.id", [uid]);
  const R = [...rencana(lahan, akt, pola, today), ...rencanaTambahan(tambahan, today)];
  for (const r of R) (E[r.t] ??= []).push(r);
  // Yang sudah jatuh tempo di atas; sort stabil, jadi urutan lahan tetap.
  const kartu = lahan.map((l) => ({ l, p: akhir.get(l.id), k: l.sid ? kegiatan(l, akt.filter((a) => a.siklus_id === l.sid), pola, today) : null }))
    .sort((a, b) => !!b.k?.tiba - !!a.k?.tiba);
  // Gangguan di desa/kecamatan pengguna (cache muatGangguan): hanya jenis yang punya laporan.
  const G = await bacaGangguan(), gl = (G?.gangguan ?? []).filter((x) => x.jumlah_laporan > 0);
  const gw = gl.length ? { judul: `Gangguan di ${G.tingkat === 'desa' ? 'Desa' : 'Kecamatan'} Anda`, isi: gl.map((x) => `${hum(x.jenis)}: ${angka(x.jumlah_laporan)} laporan`).join(' · '), rinci: gl.map((x) => `${hum(x.jenis)}: ${angka(x.jumlah_laporan)} laporan, keparahan rata-rata ${String(x.rata_keparahan).replace('.', ',')} dari 5`).join('\n') } : null;
  // Notifikasi lonceng: disusun dari data yang sudah dimuat di atas. id stabil (jenis:id:tanggal) -> status dibaca di localStorage.
  const notif = [
    ...(gw ? [{ k: 'dini', id: `gw:${today}`, judul: gw.judul, isi: gw.isi }] : []),
    ...dini.slice(0, 3).map((d) => ({ k: 'dini', id: `dini:${d.kode ?? d.nama}:${today}`, judul: `Peringatan: ${d.nama}`, isi: d.rekomendasi_aksi ?? '' })),
    ...R.filter((r) => r.t === today && !r.asal && r.nyata !== false).sort((a, b) => b.telat - a.telat).slice(0, 4).map((r) => ({ k: r.telat ? 'telat' : 'keg', id: `keg:${r.sid ?? `r${r.id}`}:${r.jenis}:${r.urutan_ke}:${today}`, judul: `${lbl(r)} ${r.nama}`, isi: r.telat ? `Terlambat ${r.telat} hari` : 'Jadwal hari ini' })),
    ...lahan.flatMap((l) => {
      const ws = W.filter((w) => w.lid === l.id), usai = statusSewa(ws, today).k === 'selesai'; // sewa lama tidak diingatkan bila sudah ada sewa baru
      return ws.map((w) => [w, faseSewa(w, today)])
        .filter(([w, f]) => (f.k === 'jalan' && selisih(today, w.s) <= 30) || (f.k === 'selesai' && usai && selisih(w.s, today) <= 30))
        .map(([w, f]) => ({ k: 'sewa', id: `sewa:${l.id}:${w.s}`, judul: `Sewa ${l.nama}`, isi: f.teks }));
    }),
    ...(u.email ? [] : [{ k: 'email', id: `email:${uid}`, judul: 'Email belum diisi', isi: 'Isi lewat Profil > Ubah Profil untuk pemulihan akun.' }])
  ];
  bagiNotif.daftar = notif;
  const slide = (judul, svg) => `<div class="slide"><h3>${judul}</h3>${svg}</div>`;

  const y = app.querySelector('.home[data-n="Home"] main')?.scrollTop ?? 0;
  app.innerHTML = rangka({ nama: u.nama, aktif: 'Home', fab: `<button class="fab" id="tambah" aria-label="Tambah Lahan">${PLUS}</button>`, isi: `
${!u.email ? '<p class="sw-pv" style="margin:0">Email belum diisi — buka Profil lalu Ubah Profil untuk pemulihan akun.</p>' : ''}
<div class="stat"><section class="k"><h3>Total Lahan</h3><p class="big">${st.n}</p><small>${angka(st.luas)} m²</small></section><section class="k"><h3>Total Panen</h3><p class="big">${angka(st.kg)}</p><small>kg</small></section></div>
<section class="k cuaca"><div id="cw"><div class="slides" tabindex="0" role="region" aria-label="Cuaca ke depan">${kartuCw.join('')}</div><div class="titik">${kartuCw.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div></div><div><h3>Cuaca Saat Ini</h3>${cw(slot[0])}<span class="tgl-c">${HARI[now.getDay()]}, ${now.getDate()} ${BULAN[now.getMonth()]}${bawaan ? ' · Lokasi bawaan' : ''}</span></div>${tuaCw}</section>
<section class="k grafik"></section>
<section class="k kal" id="kal"></section>
<div class="daftar">${kartu.length ? kartu.map((item, idx) => kartuLahan(item, idx, pola)).join('') : '<p class="k kosong">Belum ada lahan. Ketuk + untuk menambah.</p>'}</div>
` });
  app.querySelector('.home main').scrollTop = y;
  app.querySelector('.home').classList.toggle('ulang', ulang); // muat ulang setelah simpan: tanpa animasi masuk
  urut(app.querySelector('.home main'));
  const aktif = lahan.filter((l) => l.sid);
  kalender(app.querySelector('#kal'), E, today, aktif.length ? (t) => tambahKeg(aktif, t, today) : null, (e) => ubahJadwal(lahan.find((l) => l.sid === e.sid), e, today));
  pasang({ nama: u.nama, email: u.email, keluar, ke: pergi });
  // Notifikasi HP: cuaca tepat pada jam slotnya, kegiatan jadwal pukul 07.00 (7 hari ke depan). Tanpa plugin/izin = dilewati.
  const jamGw = new Date(`${today}T07:30:00`), tglGw = jamGw > now ? today : tambahHari(today, 1); // sekali sehari pukul 07.30
  jadwalkanHp([
    ...(gw ? [{ key: `gw:${tglGw}`, at: new Date(`${tglGw}T07:30:00`), title: gw.judul, body: gw.isi, rinci: gw.rinci }] : []),
    ...slot.slice(1).map((c) => ({ key: `cw:${c.waktu}`, at: new Date(String(c.waktu).replace(' ', 'T')), title: `Cuaca pukul ${jam(c)}`, body: `${c.cuaca}, ${c.suhu}°C${c.hu == null ? '' : ` · ${c.hu}%`}${c.ws == null ? '' : ` · ${c.ws} km/j`}` })),
    ...R.filter((r) => !r.asal && r.nyata !== false && r.t >= today && r.t <= tambahHari(today, 7)).map((r) => ({ key: `keg:${r.sid ?? `r${r.id}`}:${r.jenis}:${r.urutan_ke}:${r.t}`, at: new Date(`${r.t}T07:00:00`), title: `${lbl(r)} ${r.nama}`, body: r.telat ? `Terlambat ${r.telat} hari` : 'Jadwal kegiatan hari ini' }))
  ].filter((x) => !Number.isNaN(x.at.getTime()))).catch(() => {});
  app.querySelector('#tambah').onclick = () => tambahLahan(() => tampil(true));
  app.querySelector('.daftar').onclick = (e) => {
    const b = e.target.closest('button[data-i], button[data-p], button[data-baru], button[data-g]');
    if (!b) return;
    if (b.dataset.baru) siklusBaru(kartu[+b.dataset.baru], today);
    else if (b.dataset.p) perpanjang(kartu[+b.dataset.p].l, pola);
    else if (b.dataset.g) { const { l, k, p } = kartu[+b.dataset.g]; laporGangguan(k ? l : { nama: l.nama, sid: p.sid, ms: p.ms, tp: p.tp, status: 'panen' }, today, u); } // tanpa siklus aktif = siklus panen terakhir
    else selesai(kartu[+b.dataset.i], today, u);
  };
  // Grafik panen: 6 panen per halaman, panah ke yang lebih lama/baru; posisi geser (Rp/kg) dipertahankan saat ganti halaman.
  const gr = app.querySelector('.grafik');
  const bt = (r) => `${BULAN[+r.t.slice(5, 7) - 1]} ${r.t.slice(0, 4)}`, rentang = (d) => (bt(d[0]) === bt(d[d.length - 1]) ? bt(d[0]) : `${bt(d[0])} – ${bt(d[d.length - 1])}`);
  const panah = (g, ikon, a, mati) => `<button class="kal-b" data-g="${g}" aria-label="${a}"${mati ? ' disabled' : ''}>${ico(ikon, 18, 'currentColor')}</button>`;
  const gambarGrafik = () => {
    const { d, hal, maks, dari } = halamanPanen(panen, halGr), sl = gr.querySelector('.slides'), i = sl ? Math.round(sl.scrollLeft / sl.clientWidth) : 0;
    halGr = hal;
    gr.innerHTML = (maks ? `<div class="kal-bar">${panah(1, '<path d="m15 6-6 6 6 6"/>', 'Panen lebih lama', hal >= maks)}<h3 class="kal-t">${rentang(d)}</h3>${panah(-1, '<path d="m9 6 6 6-6 6"/>', 'Panen lebih baru', hal <= 0)}</div>` : '')
      + `<div class="slides" tabindex="0" role="region" aria-label="Grafik">${slide('Penghasilan Bersih per Panen (Rp)', grafik(d.map((r) => ({ l: r.l, v: r.rp })), rupiah))}${slide('Hasil Panen (kg)', grafik(d.map((r) => ({ l: r.l, v: r.kg })), angka))}</div><div class="titik"><i class="on"></i><i></i></div>` + (maks ? `<small class="cat">Panen ke-${dari + 1} sampai ${dari + d.length} dari ${panen.length}</small>` : '');
    geser(gr);
    const n = gr.querySelector('.slides');
    if (i) n.scrollLeft = i * n.clientWidth;
  };
  gr.onclick = (e) => { const b = e.target.closest('button[data-g]'); if (b) { halGr += +b.dataset.g; gambarGrafik(); } };
  gambarGrafik();
  geser(app.querySelector('#cw'));
  // Tarik-segarkan: paksa sinkron (lewati TTL/jeda), lalu muat ulang tampilan; gagal/offline = toast.
  tarik(app.querySelector('main'), async () => {
    const [r] = await Promise.all([sinkronBeranda(u.wilayah_kode, { paksa: true }).catch(() => ({ ok: false })), sinkronAntrean(uid, { paksa: true }).catch(() => {}), muatKonten().catch(() => false), muatGangguan(u.wilayah_kode).catch(() => {})]);
    if (!r.ok) return toast('Gagal memperbarui. Periksa internet.', 'salah');
    await tampil(true);
    toast('Data diperbarui', 'ok');
  });

  if (!ulang) {
    if (u.wilayah_kode && !u.wilayah_nama) {
      namaWilayahDariKode(u.wilayah_kode)
        .then((n) => n && run('UPDATE profil_pengguna SET wilayah_nama = ? WHERE id = ?', [n, uid]))
        .catch(() => {});
    }
    sinkronBeranda(u.wilayah_kode)
      .then((res) => {
        if (res?.berubah && app.querySelector('.home[data-n="Home"]')) tampil(true);
      })
      .catch(() => {});
    muatKonten().then((b) => { if (b && app.querySelector('.home[data-n="Home"]')) tampil(true); }).catch(() => {});
    muatGangguan(u.wilayah_kode).catch(() => {});
    sinkronAntrean(uid).catch(() => {});
  }
}

const TGL = /^\d{4}-\d{2}-\d{2}$/;

// Akhir semai: catat tanggal tanam -> siklus jadi 'tanam' (HSS berganti HST). WHERE status: ketukan ganda tidak berefek.
function tanam(l, today) {
  modal(`<h2>Semai ${esc(l.nama)} Selesai</h2>` + field('Tanggal Tanam', 'tt', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${l.ms}" max="${today}" value="${today}"`), 'OK', async (v) => {
    if (!TGL.test(v.tt) || v.tt < l.ms || v.tt > today) throw salah('Tanggal tidak valid');
    await run("UPDATE siklus_tanam SET tanggal_tanam = ?, status = 'tanam', fase_aktif = 'pindah_tanam' WHERE id = ? AND status = 'semai'", [v.tt, l.sid]);
  });
}

// Akhir tanam: catat panen -> siklus 'panen' (keluar dari daftar aktif, masuk grafik).
function panen(l, today, profil) {
  modal(`<h2>Tanam ${esc(l.nama)} Selesai, Waktunya Panen!</h2>`
    + field('Tanggal Panen', 'tp', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${l.tt}" max="${today}" value="${today}"`)
    + field('Hasil Panen (kg)', 'kg', 'Contoh: 1500', 'bibit', 'text', 'off', 'inputmode="decimal"')
    + field('Hasil Panen (Rp)', 'rp', 'Contoh: 9000000', 'uang', 'text', 'off', 'inputmode="numeric"'), 'OK', async (v) => {
    const kg = angkaDari(v.kg), rp = angkaDari(v.rp);
    if (!TGL.test(v.tp) || v.tp < l.tt || v.tp > today) throw salah('Tanggal tidak valid');
    if (!(kg >= 0)) throw salah('Hasil panen (kg): isi angka, mis. 1500');
    if (!Number.isInteger(rp)) throw salah('Hasil panen (Rp): angka rupiah tanpa desimal');

    const kontribusiUuid = crypto.randomUUID();
    await run(
      "UPDATE siklus_tanam SET tanggal_panen = ?, hasil_kg = ?, hasil_rp = ?, status = 'panen', fase_aktif = 'panen', kontribusi_uuid = ?, kontribusi_status = 0 WHERE id = ? AND status = 'tanam'",
      [v.tp, kg, rp, kontribusiUuid, l.sid]
    );

    if (profil?.setuju_kontribusi && profil?.wilayah_kode) {
      const akt = await q(
        'SELECT jenis, masa, urutan_ke, tanggal FROM aktivitas_lahan WHERE siklus_id = ? AND urutan_ke <= 100 AND sintetis = 0 ORDER BY urutan_ke',
        [l.sid]
      );
      const kegiatan = akt.map((a) => ({
        jenis: a.jenis,
        masa: a.masa,
        urutan_ke: a.urutan_ke,
        hari_ke: selisih(a.masa === 'semai' ? l.ms : l.tt, a.tanggal)
      }));
      try {
        const terkirim = await kirimKontribusiSiklus(
          profil,
          {
            kontribusi_uuid: kontribusiUuid,
            lama_semai: selisih(l.ms, l.tt),
            lama_tanam: selisih(l.tt, v.tp),
            tanggal_panen: v.tp,
            produktivitas_kg_ha: l.luas > 0 ? kg / (l.luas / 10000) : 0
          },
          kegiatan
        );
        if (terkirim) {
          await run('UPDATE siklus_tanam SET kontribusi_status = 1 WHERE id = ?', [l.sid]);
          toast('Panen dicatat & data anonim terkirim', 'ok');
        }
      } catch (err) {
        if (err?.status === 426) toast(err.message, 'salah');
        else if (err?.status === 400 || err?.status === 409 || err?.status === 422 || /\b(400|409|422)\b/.test(String(err?.message ?? ''))) {
          await run('UPDATE siklus_tanam SET kontribusi_status = 2 WHERE id = ?', [l.sid]);
        }
      }
    }
  });
}

// Lapor gangguan hama/penyakit pada siklus aktif -> kejadian_gangguan -> /gangguan.
const GANGGUAN_BAWAAN = [
  ['wereng', 'Wereng'],
  ['virus', 'Virus'],
  ['walang_sangit', 'Walang Sangit'],
  ['tikus', 'Tikus Sawah'],
  ['padi_ambruk', 'Padi Ambruk']
];

// Balasan setelah melapor: penanganan dari referensi_gangguan (kode = jenis) + OPT padi yang namanya memuat jenis + riwayat lahan ini. Semua dari cache/DB HP, jadi jalan offline; '' bila tidak ada isinya.
// opt_padi.jenis_gangguan (diisi admin) dipakai bila ada; entri yang belum ditautkan dicocokkan lewat nama (mis. "Wereng Coklat" memuat "wereng").
async function kartuPenanganan(l, jenis) {
  let ref;
  try { ref = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'referensi_gangguan'"))[0]?.j ?? '[]').find((x) => (x?.jenis ?? x?.kode) === jenis); } catch { /* tanpa referensi */ }
  const kata = jenis.replace(/_/g, ' '), semua = (await bacaKonten()).opt, tertaut = semua.filter((x) => x.jenis_gangguan === jenis);
  const opt = (tertaut.length ? tertaut : semua.filter((x) => !x.jenis_gangguan && String(x.nama).toLowerCase().includes(kata))).slice(0, 2);
  const riw = await q('SELECT s.tanggal_mulai_semai AS ms, k.tanggal_kejadian AS t, s.id = ? AS ini FROM kejadian_gangguan k JOIN siklus_tanam s ON s.id = k.siklus_id WHERE s.lahan_id = (SELECT lahan_id FROM siklus_tanam WHERE id = ?) AND k.jenis = ? AND k.terbukti = 1 ORDER BY k.tanggal_kejadian DESC', [l.sid, l.sid, jenis]);
  const lalu = riw.find((r) => !r.ini);
  if (!ref?.rekomendasi_aksi && !opt.length) return '';
  return `<h2>Penanganan ${esc(ref?.nama ?? kata)}</h2><div class="notif him tangani">`
    + (ref?.rekomendasi_aksi ? `<div class="him-d"><b>Yang bisa dilakukan</b><p>${esc(ref.rekomendasi_aksi)}</p></div>` : '')
    + opt.map((x) => `<div class="him-d"><b>${esc(x.nama)}</b><small>Gejala</small><p>${esc(x.gejala)}</p><small>Aksi</small><p>${esc(x.aksi)}</p></div>`).join('')
    + `<p class="info">Riwayat lahan ini: ${riw.length} kali.${lalu ? ` Siklus sebelumnya muncul hari ke-${selisih(lalu.ms, lalu.t)} sejak semai; waspada di waktu yang sama.` : ''}</p></div>`;
}

async function laporGangguan(l, today, profil) {
  let kartu = ''; // diisi saat Simpan, ditampilkan setelah layar dimuat ulang
  let opsiJenis = GANGGUAN_BAWAAN;
  try {
    const ref = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'referensi_gangguan'"))[0]?.j ?? '[]');
    if (Array.isArray(ref) && ref.length) {
      const daftar = ref.filter((x) => x?.jenis ?? x?.kode).map((x) => { const j = x.jenis ?? x.kode; return [j, x.nama || nm(j)]; }); // cache referensi_gangguan: {jenis, nama}; jenis baru dari website tampil tanpa rebuild (server sudah menerimanya lebih dulu, lihat urutan rilis)
      if (daftar.length) opsiJenis = daftar;
    }
  } catch { /* pakai GANGGUAN_BAWAAN */ }

  const faseAwal = l.status === 'semai' ? 'pra_tanam' : l.status === 'panen' ? 'pematangan' : 'vegetatif', tgAwal = l.tp ?? today; // siklus panen: kejadian default = tanggal panen
  dialog(
    `<h2>Lapor Gangguan · ${esc(l.nama)}</h2>` +
    pilihan('Jenis Hama / Penyakit', 'jn', 'bibit', opsiJenis) +
    pilihan('Fase Tanaman', 'fs', 'lahan', [['pra_tanam', 'Pra-Tanam / Semai'], ['pindah_tanam', 'Pindah Tanam'], ['vegetatif', 'Vegetatif'], ['generatif', 'Generatif'], ['pematangan', 'Pematangan']], faseAwal) +
    pilihan('Tingkat Keparahan', 'kp', 'bibit', [['1', '1 · Ringan'], ['2', '2 · Sedang'], ['3', '3 · Berat'], ['4', '4 · Sangat Berat'], ['5', '5 · Gagal Panen']], '2') +
    field('Tanggal Kejadian', 'tg', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${l.ms}" max="${today}" value="${tgAwal}"`) +
    pilihan('Sumber Laporan', 'dp', 'bibit', [['0', 'Temuan Mandiri di Lahan'], ['1', 'Peringatan Dini, Terbukti Terjadi'], ['2', 'Peringatan Dini, Tidak Terjadi']]),
    'Simpan',
    async (v) => {
      if (!cekTgl(v.tg, l.ms, today)) throw salah('Tanggal kejadian tidak valid');
      const jenis = v.jn;
      const faseAktif = v.fs || faseAwal;
      const tidak = v.dp === '2'; // peringatan tidak terjadi: hanya menghitung akurasi, keparahan diabaikan worker
      const keparahan = tidak ? 1 : Math.min(5, Math.max(1, Math.round(Number(v.kp || 2))));
      const dariPeringatan = v.dp === '0' ? 0 : 1;
      const terbukti = tidak ? 0 : 1; // laporan mandiri (dari_peringatan = 0) wajib terbukti = 1

      const ada = await q(
        'SELECT id FROM kejadian_gangguan WHERE siklus_id = ? AND jenis = ? AND fase_aktif = ? AND tanggal_kejadian = ?',
        [l.sid, jenis, faseAktif, v.tg]
      );
      if (ada.length) throw salah('Gangguan dengan jenis dan tanggal ini sudah tercatat');

      const gangguanUuid = crypto.randomUUID();
      await run(
        'INSERT INTO kejadian_gangguan (siklus_id, gangguan_uuid, jenis, fase_aktif, tanggal_kejadian, keparahan, dari_peringatan, terbukti, kontribusi_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)',
        [l.sid, gangguanUuid, jenis, faseAktif, v.tg, keparahan, dariPeringatan, terbukti]
      );
      if (!tidak) kartu = await kartuPenanganan(l, jenis).catch(() => '');

      if (profil?.setuju_kontribusi && profil?.wilayah_kode) {
        try {
          const terkirim = await kirimKontribusiGangguan(profil, {
            gangguan_uuid: gangguanUuid,
            jenis,
            fase_aktif: faseAktif,
            tanggal_kejadian: v.tg,
            keparahan,
            dari_peringatan: dariPeringatan,
            terbukti
          });
          if (terkirim) {
            await run('UPDATE kejadian_gangguan SET kontribusi_status = 1 WHERE gangguan_uuid = ?', [gangguanUuid]);
            toast('Laporan gangguan tercatat & terkirim', 'ok');
            return;
          }
        } catch (err) {
          if (err?.status === 426) { toast(err.message, 'salah'); return; }
          if (err?.status === 400 || err?.status === 409 || err?.status === 422 || /\b(400|409|422)\b/.test(String(err?.message ?? ''))) {
            await run('UPDATE kejadian_gangguan SET kontribusi_status = 2 WHERE gangguan_uuid = ?', [gangguanUuid]);
          }
        }
      }
      toast('Laporan gangguan tersimpan', 'ok');
    },
    async () => { await tampil(true); if (kartu) info(kartu); }
  );
}

// Tanam ulang di lahan yang sama. Tanggal semai tidak boleh sebelum panen terakhir; indeks uq_siklus_aktif menolak siklus ganda.
function siklusBaru({ l, p }, today) {
  const min = p?.tp ?? AWAL;
  modal(`<h2>Siklus Baru ${esc(l.nama)}</h2>`
    + field('Tanggal Mulai Semai', 'ts', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${min}" max="${today}" value="${today}"`)
    + field('Jumlah Bibit (kg)', 'jb', 'Contoh: 25', 'bibit', 'text', 'off', 'inputmode="decimal"')
    + field('Harga Bibit (Rp/kg)', 'hb', 'Contoh: 12000', 'uang', 'text', 'off', 'inputmode="numeric"'), 'Mulai', async (v) => {
    const bibit = angkaDari(v.jb), harga = angkaDari(v.hb);
    if (!cekTgl(v.ts, min, today)) throw salah('Tanggal tidak valid');
    if (!(bibit > 0)) throw salah('Jumlah bibit harus lebih dari 0');
    if (!Number.isInteger(harga)) throw salah('Harga bibit: angka rupiah tanpa desimal');
    await run('INSERT INTO siklus_tanam (lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg) VALUES (?, ?, ?, ?)', [l.id, v.ts, bibit, harga]);
  });
}

// Atur lama masa yang sedang berjalan: boleh dipersingkat atau diperpanjang (1-365 hari); diisi sama dengan bawaan pola = kembali NULL.
function perpanjang(l, pola = POLA_AWAL) {
  const semai = l.status === 'semai', jenis = semai ? 'pindah_tanam' : 'panen';
  const awal = (pola.find((x) => x.jenis === jenis) ?? POLA_AWAL.find((x) => x.jenis === jenis)).hari_target, masa = semai ? 'Semai' : 'Tanam';
  modal(`<h2>Atur Lama Masa ${masa} ${esc(l.nama)}</h2><p class="info">Lama bawaan ${awal} hari. Boleh dipersingkat atau diperpanjang.</p>`
    + field(`Lama Masa ${masa} (Hari)`, 'hr', 'Isi 1 sampai 365', 'kalender', 'text', 'off', `inputmode="numeric" value="${(semai ? l.ls : l.lt) ?? awal}"`), 'Simpan', async (v) => {
    const n = angkaDari(v.hr);
    if (!Number.isInteger(n) || n < 1 || n > 365) throw salah('Isi 1 sampai 365 hari');
    await run(`UPDATE siklus_tanam SET ${semai ? 'lama_semai' : 'lama_tanam'} = ? WHERE id = ? AND status = ?`, [n === awal ? null : n, l.sid, l.status]);
  });
}

function selesai({ l, k }, today, profil) {
  const p = k.tiba;
  if (p.jenis === 'pindah_tanam') return tanam(l, today);
  if (p.jenis === 'panen') return panen(l, today, profil);
  modal(`<h2>${nm(p.jenis)} ${esc(l.nama)} Selesai</h2>` + field(`Pengeluaran ${nm(p.jenis)} (Rp)`, 'pg', 'Isi 0 bila tidak ada', 'uang', 'text', 'off', 'inputmode="numeric"'), 'OK', async (v) => {
    const rp = angkaDari(v.pg);
    if (!Number.isInteger(rp)) throw salah('Isi angka rupiah, mis. 50000');
    try {
      await run('INSERT INTO aktivitas_lahan (siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran) VALUES (?, ?, ?, ?, ?, ?)', [l.sid, p.jenis, p.masa, p.urutan_ke, today, rp]);
    } catch (e) {
      if (!/UNIQUE/i.test(String(e?.message ?? e))) throw e; // ketukan ganda: sudah tercatat
    }
  });
}
const AWAL = '2000-01-01', cekTgl = (t, min, max) => TGL.test(t) && t >= min && t <= max;

// Dialog ubah + tautan Hapus (konfirmasi dulu). hapus = [pesan, SQL]; id di SQL = angka dari SQLite, bukan input.
function ubahDialog(isi, simpan, hapus, tombol = 'Simpan') {
  modal(isi + (hapus ? `<a href="#" id="hps">${ico('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>', 18, '#b3402a')}Hapus</a>` : ''), tombol, simpan);
  if (!hapus) return;
  app.querySelector('#hps').onclick = (e) => {
    e.preventDefault();
    e.target.closest('.scrim').remove();
    modal(`<h2>Hapus?</h2><p class="info hps">${hapus[0]}</p>`, 'Hapus', () => exec(hapus[1], true).catch((err) => {
      // Batal panen ditolak indeks uq_siklus_aktif bila lahan sudah ditanam lagi.
      throw /UNIQUE/i.test(String(err?.message ?? err)) ? salah('Lahan sudah punya siklus baru, panen ini tidak bisa dibatalkan') : err;
    }));
  };
}

// Ketuk catatan di kalender. k = 'a' (baris aktivitas_lahan) | 'r' (rencana_kegiatan) | 's' (tonggak siklus_tanam: mulai_semai, pindah_tanam, panen).
// shortcut: tanggal tonggak hanya dibatasi satu sama lain, bukan terhadap tanggal kegiatan; cek juga kegiatan bila sering salah.
async function ubahCatatan(k, id, jenis, today) {
  if (k === 'r') return ubahRencana(id, today);
  if (k === 'a') {
    const [a] = await q('SELECT a.jenis, a.masa, a.tanggal AS t, a.pengeluaran AS rp, l.nama_lahan AS nama, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt, s.tanggal_panen AS tp FROM aktivitas_lahan a JOIN siklus_tanam s ON s.id = a.siklus_id JOIN lahan l ON l.id = s.lahan_id WHERE a.id = ?', [id]);
    const min = a.masa === 'semai' ? a.ms : a.tt, max = (a.masa === 'semai' ? a.tt : a.tp) ?? today;
    return ubahDialog(`<h2>Ubah ${nm(a.jenis)} ${esc(a.nama)}</h2>`
      + field('Tanggal', 'tg', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${min}" max="${max}" value="${a.t}"`)
      + field(`Pengeluaran ${nm(a.jenis)} (Rp)`, 'pg', 'Isi 0 bila tidak ada', 'uang', 'text', 'off', `inputmode="numeric" value="${a.rp}"`), async (v) => {
      const rp = angkaDari(v.pg);
      if (!cekTgl(v.tg, min, max)) throw salah('Tanggal tidak valid');
      if (!Number.isInteger(rp)) throw salah('Isi angka rupiah, mis. 50000');
      await run('UPDATE aktivitas_lahan SET tanggal = ?, pengeluaran = ? WHERE id = ?', [v.tg, rp, id]);
    }, ['Kegiatan dihapus permanen, pengeluarannya ikut hilang dari hitungan.', `DELETE FROM aktivitas_lahan WHERE id = ${id}`]);
  }
  const [s] = await q('SELECT s.status, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt, s.tanggal_panen AS tp, s.jumlah_bibit_kg AS jb, s.harga_bibit_per_kg AS hb, s.hasil_kg AS kg, s.hasil_rp AS rp, l.nama_lahan AS nama, (SELECT MAX(tanggal_panen) FROM siklus_tanam x WHERE x.lahan_id = s.lahan_id AND x.id < s.id) AS lalu FROM siklus_tanam s JOIN lahan l ON l.id = s.lahan_id WHERE s.id = ?', [id]);
  const n = esc(s.nama), tg = (min, max, v) => field('Tanggal', 'tg', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${min}" max="${max}" value="${v}"`);
  const dec = (x) => String(x).replace('.', ',');
  if (jenis === 'mulai_semai') {
    const max = s.tt ?? today, min = s.lalu ?? AWAL; // tidak boleh mundur melewati panen sebelumnya
    return ubahDialog(`<h2>Ubah Mulai Semai ${n}</h2>` + tg(min, max, s.ms)
      + field('Jumlah Bibit (kg)', 'jb', 'Contoh: 25', 'bibit', 'text', 'off', `inputmode="decimal" value="${dec(s.jb)}"`)
      + field('Harga Bibit (Rp/kg)', 'hb', 'Contoh: 12000', 'uang', 'text', 'off', `inputmode="numeric" value="${s.hb}"`), async (v) => {
      const jb = angkaDari(v.jb), hb = angkaDari(v.hb);
      if (!cekTgl(v.tg, min, max)) throw salah('Tanggal tidak valid');
      if (!(jb > 0)) throw salah('Jumlah bibit harus lebih dari 0');
      if (!Number.isInteger(hb)) throw salah('Harga bibit: angka rupiah tanpa desimal');
      await run('UPDATE siklus_tanam SET tanggal_mulai_semai = ?, jumlah_bibit_kg = ?, harga_bibit_per_kg = ? WHERE id = ?', [v.tg, jb, hb, id]);
    }); // tanpa Hapus: hapus lahan lewat layar Data
  }
  if (jenis === 'pindah_tanam') {
    const max = s.tp ?? today;
    return ubahDialog(`<h2>Ubah Tanggal Tanam ${n}</h2>` + tg(s.ms, max, s.tt), async (v) => {
      if (!cekTgl(v.tg, s.ms, max)) throw salah('Tanggal tidak valid');
      await run('UPDATE siklus_tanam SET tanggal_tanam = ? WHERE id = ?', [v.tg, id]);
    }, s.status === 'tanam' && ['Pindah tanam dibatalkan: siklus kembali ke masa semai dan kegiatan masa tanam dihapus permanen.',
      `DELETE FROM aktivitas_lahan WHERE siklus_id = ${id} AND masa = 'tanam'; DELETE FROM jadwal_ubah WHERE siklus_id = ${id} AND masa = 'tanam'; DELETE FROM jadwal_hapus WHERE siklus_id = ${id} AND masa = 'tanam'; UPDATE siklus_tanam SET tanggal_tanam = NULL, status = 'semai', fase_aktif = 'pra_tanam' WHERE id = ${id};`]);
  }
  ubahDialog(`<h2>Ubah Panen ${n}</h2>` + tg(s.tt, today, s.tp)
    + field('Hasil Panen (kg)', 'kg', 'Contoh: 1500', 'bibit', 'text', 'off', `inputmode="decimal" value="${dec(s.kg)}"`)
    + field('Hasil Panen (Rp)', 'rp', 'Contoh: 9000000', 'uang', 'text', 'off', `inputmode="numeric" value="${s.rp}"`), async (v) => {
    const kg = angkaDari(v.kg), rp = angkaDari(v.rp);
    if (!cekTgl(v.tg, s.tt, today)) throw salah('Tanggal tidak valid');
    if (!(kg >= 0)) throw salah('Hasil panen (kg): isi angka, mis. 1500');
    if (!Number.isInteger(rp)) throw salah('Hasil panen (Rp): angka rupiah tanpa desimal');
    await run('UPDATE siklus_tanam SET tanggal_panen = ?, hasil_kg = ?, hasil_rp = ? WHERE id = ?', [v.tg, kg, rp, id]);
  }, ['Panen dibatalkan: hasil kg dan Rp dihapus, siklus kembali ke masa tanam.',
    `UPDATE siklus_tanam SET tanggal_panen = NULL, hasil_kg = NULL, hasil_rp = NULL, status = 'tanam', fase_aktif = 'pindah_tanam' WHERE id = ${id};`]);
}

// Kegiatan di luar jadwal: urutan_ke mulai 101, jadi tidak pernah menandai kegiatan jadwal (pola) sebagai selesai.
const catat = (sid, jenis, masa, t, rp) => ['INSERT INTO aktivitas_lahan (siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran) VALUES (?, ?, ?, (SELECT COALESCE(MAX(urutan_ke), 100) + 1 FROM aktivitas_lahan WHERE siklus_id = ? AND jenis = ? AND masa = ? AND urutan_ke > 100), ?, ?)', [sid, jenis, masa, sid, jenis, masa, t, rp]];
const masaPada = (tt, t) => (tt && t >= tt ? 'tanam' : 'semai');

// Dialog jadwal yang belum dikerjakan: ubah tanggal (maju/mundur) atau catat selesai beserta pengeluaran.
function formJadwal(judul, min, today, simpan, hapus) {
  ubahDialog(`<h2>${judul}</h2>`
    + pilihan('Status', 'st', 'bibit', [['jadwal', 'Belum, Ubah Jadwal'], ['selesai', 'Sudah Dikerjakan']])
    + field('Tanggal', 'tg', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${min}" value="${today}"`)
    + field('Pengeluaran (Rp), bila sudah', 'pg', 'Isi 0 bila tidak ada', 'uang', 'text', 'off', 'inputmode="numeric" value="0"'), async (v) => {
    const selesai = v.st === 'selesai', rp = selesai ? angkaDari(v.pg) : 0;
    if (!cekTgl(v.tg, min, selesai ? today : '9999-12-31')) throw salah(selesai ? `Tanggal selesai antara ${tgl(min)} dan hari ini` : `Tanggal paling awal ${tgl(min)}`);
    if (!Number.isInteger(rp)) throw salah('Isi angka rupiah, mis. 50000');
    await simpan(selesai, v.tg, rp);
    kalPilih = v.tg;
  }, hapus);
}

// Ketuk rencana tambahan.
async function ubahRencana(id, today) {
  const [r] = await q('SELECT r.siklus_id AS sid, r.jenis, l.nama_lahan AS nama, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt FROM rencana_kegiatan r JOIN siklus_tanam s ON s.id = r.siklus_id JOIN lahan l ON l.id = s.lahan_id WHERE r.id = ?', [id]);
  formJadwal(`${nm(r.jenis)} ${esc(r.nama)}`, r.ms, today, async (selesai, t, rp) => {
    if (!selesai) return run('UPDATE rencana_kegiatan SET tanggal = ? WHERE id = ?', [t, id]);
    // shortcut: dua perintah tanpa transaksi; bila hapus gagal, rencana tetap tampil dan bisa dihapus manual.
    await run(...catat(r.sid, r.jenis, masaPada(r.tt, t), t, rp));
    await run('DELETE FROM rencana_kegiatan WHERE id = ?', [id]);
  }, ['Rencana kegiatan ini dihapus.', `DELETE FROM rencana_kegiatan WHERE id = ${id}`]);
}

// Ketuk jadwal dari pola. l = baris lahan, e = entri rencana(). Pindah tanam/panen digeser lewat lama masa; selesainya lewat tombol KLIK.
function ubahJadwal(l, e, today) {
  const semai = e.masa === 'semai', dasar = semai ? l.ms : l.tt, judul = `${lbl(e)} ${esc(l.nama)}`;
  if (tonggak(e)) {
    const min = tambahHari(dasar, 1);
    return modal(`<h2>Ubah Jadwal ${judul}</h2><p class="info">Sudah dikerjakan? Tekan KLIK di kartu lahan.</p>`
      + field('Tanggal', 'tg', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${min}" value="${e.due}"`), 'Simpan', async (v) => {
      if (!cekTgl(v.tg, min, '9999-12-31')) throw salah(`Tanggal paling awal ${tgl(min)}`);
      await run(`UPDATE siklus_tanam SET ${semai ? 'lama_semai' : 'lama_tanam'} = ? WHERE id = ?`, [selisih(dasar, v.tg), l.sid]);
      kalPilih = v.tg;
    });
  }
  formJadwal(judul, dasar, today, async (selesai, t, rp) => {
    const k = [l.sid, e.jenis, e.masa, e.urutan_ke];
    if (!selesai) return run('INSERT OR REPLACE INTO jadwal_ubah (siklus_id, jenis, masa, urutan_ke, tanggal) VALUES (?, ?, ?, ?, ?)', [...k, t]);
    await run('INSERT INTO aktivitas_lahan (siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran) VALUES (?, ?, ?, ?, ?, ?)', [...k, t, rp]);
  }, ['Jadwal ini dihapus dari lahan ini. Kegiatan yang sudah dicatat tidak ikut terhapus.',
    `INSERT OR REPLACE INTO jadwal_hapus (siklus_id, jenis, masa, urutan_ke) VALUES (${l.sid}, '${e.jenis}', '${e.masa}', ${e.urutan_ke}); DELETE FROM jadwal_ubah WHERE siklus_id = ${l.sid} AND jenis = '${e.jenis}' AND masa = '${e.masa}' AND urutan_ke = ${e.urutan_ke};`]);
}

// Tambah kegiatan di luar jadwal. Hari yang dipilih di depan = rencana (belum ada biaya); sampai hari ini = sudah dikerjakan.
function tambahKeg(aktif, t, today) {
  const depan = t > today, besok = tambahHari(today, 1);
  modal(`<h2>${depan ? 'Tambah Jadwal Kegiatan' : 'Tambah Kegiatan'}</h2>`
    + pilihan('Lahan', 'lh', 'lahan', aktif.map((l) => [l.sid, l.nama]))
    + pilihan('Jenis Kegiatan', 'jn', 'bibit', ['penyiraman', 'penyemprotan', 'pemupukan'].map((j) => [j, nm(j)]))
    + field('Tanggal', 'tg', 'Pilih Tanggal', 'kalender', 'date', 'off', `${depan ? `min="${besok}"` : `max="${today}"`} value="${t}"`)
    + (depan ? '' : field('Pengeluaran (Rp)', 'pg', 'Isi 0 bila tidak ada', 'uang', 'text', 'off', 'inputmode="numeric"')), 'Simpan', async (v) => {
    const l = aktif.find((x) => x.sid === +v.lh);
    if (!l || !['penyiraman', 'penyemprotan', 'pemupukan'].includes(v.jn)) throw salah('Pilih lahan dan jenis kegiatan');
    if (depan) {
      if (!TGL.test(v.tg) || v.tg < besok) throw salah('Pilih tanggal setelah hari ini');
      await run('INSERT INTO rencana_kegiatan (siklus_id, jenis, tanggal) VALUES (?, ?, ?)', [l.sid, v.jn, v.tg]);
    } else {
      const rp = angkaDari(v.pg);
      if (!cekTgl(v.tg, l.ms, today)) throw salah(`Tanggal harus antara ${tgl(l.ms)} dan hari ini`);
      if (!Number.isInteger(rp)) throw salah('Isi angka rupiah, mis. 50000');
      await run(...catat(l.sid, v.jn, masaPada(l.tt, v.tg), v.tg, rp));
    }
    kalPilih = v.tg; // tampilkan hari yang baru diisi
  });
}