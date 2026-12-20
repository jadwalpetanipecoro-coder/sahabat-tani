// Elemen UI bersama (app.js + home.js). Aturan: kolom form baru wajib lewat field(): ikon + placeholder.
import { esc, rp, angka, tgl, sewaSiklus } from './hitung.js';
import { bagikan, impor } from './cadangan.js';
import { q, run, sesi, bentrok } from './db.js';
import { hash, verify, MIN, EMAIL, cekPass } from './auth.js';
import { cariWilayah, namaWilayahDariKode, RE_ADM4, lewatiRiwayat } from './sinkron.js';

const inisial = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const app = document.getElementById('app');
export const ico = (d, s = 20, c = '#4f842d') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const IKON = {
  kartu: ico('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.4-1.4 1.4-2 2.5-2s2.1.6 2.5 2M14 10h3.5M14 13h3.5"/>'),
  user: ico('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>'),
  mail: ico('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>'),
  lock: ico('<rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1" fill="#4f842d"/>'),
  key: ico('<circle cx="8" cy="15" r="3.5"/><path d="m10.5 12.5 8-8M15.5 7.5l2.5 2.5M13 10l2 2"/>'),
  shield: ico('<path d="M12 3.5 5 6v5.5c0 4.2 2.9 7.4 7 9 4.1-1.6 7-4.8 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'),
  lahan: ico('<path d="M3.5 18.5 7 8h10l3.5 10.5z"/><path d="M5.2 13.5h13.6M12 8v10.5"/>'),
  kalender: ico('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v3M15.5 3.5v3"/>'),
  luas: ico('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  bibit: ico('<path d="M12 20v-8"/><path d="M12 12c0-3.5-2.5-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5zM12 14c0-3 2.2-5 5.5-5 0 3-2.2 5-5.5 5z"/>'),
  salin: ico('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/>', 22),
  centang: ico('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 22),
  mata: ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', 22),
  mataX: ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>', 22),
  unduh: ico('<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14"/>'),
  unggah: ico('<path d="M12 15.5v-11M7.5 9 12 4.5 16.5 9M5 19.5h14"/>'),
  uang: ico('<circle cx="12" cy="12" r="8.5"/><path d="M9.5 16V8.5h3a2 2 0 0 1 0 4h-3M12.5 12.5 15 16"/>'),
};
// Notifikasi lonceng dipakai bersama Home, Data, Hitung: Home mengisi bagiNotif.daftar tiap tampil(); id yang sudah dibuka disimpan di localStorage.
export const bagiNotif = { daftar: [] };
const sudahBaca = () => { try { return new Set(JSON.parse(localStorage.getItem('notif_baca')) ?? []); } catch { return new Set(); } };
const PERISAI = ico('<g transform="translate(0 1.75)"><path d="M12 3 4 6v6c0 4.5 3.4 7.7 8 9 4.6-1.3 8-4.5 8-9V6z"/><path d="M12 8v5M12 16h.01"/></g>', 22, '#fff'); // digeser 1,75 agar pusat ikon sama dengan lonceng (y 5-22,5)
const LONCENG = ico('<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>', 22, '#fff');
// Konten website (GET /konten-beranda) yang disimpan Home di cache_server 'konten_beranda'; peringatan dini dari cache 'cuaca'. Dipakai tombol Himbauan & Jadwal di header semua layar.
export const bacaKonten = async () => {
  try {
    const v = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'konten_beranda'"))[0]?.j ?? '{}');
    return { opt: Array.isArray(v.opt) ? v.opt : [], jadwal: Array.isArray(v.jadwal) ? v.jadwal : [] };
  } catch { return { opt: [], jadwal: [] }; }
};
async function bacaDini() {
  try {
    const [u] = await q('SELECT wilayah_kode AS w FROM profil_pengguna WHERE id = ?', [sesi.uid]);
    const c = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'cuaca'"))[0]?.j ?? '{}');
    return (!u?.w || !c.adm4 || c.adm4 === u.w) && Array.isArray(c.peringatan_dini) ? c.peringatan_dini : [];
  } catch { return []; }
}
// Badge tombol Himbauan & Jadwal: jumlah item baru/berubah dari website (diisi muatKonten di home.js), hilang setelah dialog dibuka.
const kontenBaru = () => { try { return Number(localStorage.getItem('konten_baru')) || 0; } catch { return 0; } };
export const hum = (s) => String(s ?? '').replace(/_/g, ' ').replace(/,\s*/g, ', ').replace(/\b\w/g, (c) => c.toUpperCase());
// Ringkasan gangguan wilayah dari cache_server (diisi muatGangguan di home.js); null bila belum ada atau wilayah profil sudah berganti.
export const bacaGangguan = async () => {
  try {
    const v = JSON.parse((await q("SELECT payload_json AS j FROM cache_server WHERE kunci = 'gangguan_wilayah'"))[0]?.j ?? 'null');
    const [u] = await q('SELECT wilayah_kode AS w FROM profil_pengguna WHERE id = ?', [sesi.uid]);
    return v?.adm4 === u?.w && Array.isArray(v.gangguan) ? v : null;
  } catch { return null; }
};
function isiHimbauan(dini, opt, jadwal, G = null) {
  const t = G?.terkini?.length ? '<h3 style="margin-top:10px">Bulan Ini di Kecamatan Anda</h3>' + G.terkini.map((x) => `<div class="him-d"><b>${esc(hum(x.jenis))}</b><small>${angka(x.bulan_ini)} laporan bulan ini · bulan lalu ${angka(x.bulan_lalu)}</small></div>`).join('') : '';
  const ak = (j) => { const a = G?.gangguan.find((x) => x.jenis === j)?.akurasi; return a == null ? '' : ` · Terbukti ${Math.round(a * 100)}% di wilayah Anda`; };
  const g = G ? `<h3 style="margin-top:10px">Gangguan di ${G.tingkat === 'desa' ? 'Desa' : 'Kecamatan'} Anda</h3>` + (G.gangguan.length
    ? G.gangguan.map((x) => `<div class="him-d"><b>${esc(hum(x.jenis))}</b><small>${x.jumlah_laporan ? `${angka(x.jumlah_laporan)} laporan · keparahan rata-rata ${String(x.rata_keparahan).replace('.', ',')} dari 5` : 'Belum cukup laporan kejadian'}</small>${x.akurasi != null ? `<p>Peringatan terbukti ${Math.round(x.akurasi * 100)}% dari ${angka(x.jumlah_feedback)} tanggapan petani.</p>` : ''}</div>`).join('')
    : '<p class="kosong">Belum cukup laporan petani di wilayah Anda. Lapor Gangguan membantu petani sekitar.</p>') : '';
  const d = dini.map((x) => `<div class="him-d"><b>${esc(x.nama)}</b><small>Fase rentan: ${esc(hum(x.fase_rentan) || '-')}${ak(x.jenis)}</small><p>${esc(x.rekomendasi_aksi ?? '')}</p></div>`).join('');
  const o = opt.map((x) => `<details class="him-o"><summary><span><b>${esc(x.nama)}</b><small>${esc([x.kategori, x.fase].filter(Boolean).map(hum).join(' · '))}</small></span></summary><p><b>Gejala:</b> ${esc(x.gejala)}</p><p><b>Aksi:</b> ${esc(x.aksi)}</p></details>`).join('');
  const tg = ['mulai_semai', 'pindah_tanam', 'panen'];
  const j = [...jadwal].sort((a, b) => (a.masa === b.masa ? 0 : a.masa === 'semai' ? -1 : 1) || a.hari_rekomendasi - b.hari_rekomendasi || a.urutan_ke - b.urutan_ke)
    .map((x, i) => `<details class="him-o"><summary><span><b>${i + 1}. ${esc(nm(x.jenis) !== x.jenis ? nm(x.jenis) : hum(x.jenis))}${x.urutan_ke > 0 && !tg.includes(x.jenis) ? ` ke-${x.urutan_ke}` : ''}</b><small>${x.masa === 'semai' ? 'Semai' : 'Tanam'} · hari ke-${angka(x.hari_rekomendasi)}</small></span></summary>${x.catatan || x.sumber ? `<p>${esc([x.catatan, x.sumber && `Sumber: ${x.sumber}`].filter(Boolean).join(' · '))}</p>` : ''}</details>`).join('');
  return '<h2>Himbauan &amp; Jadwal</h2><div class="notif him"><h3>Himbauan Hama &amp; Penyakit</h3>'
    + (d || '<p class="kosong">Tidak ada peringatan dini.</p>')
    + g
    + t
    + (opt.length ? `<details class="him-l"><summary>Daftar hama &amp; penyakit (${opt.length})</summary><div class="him-s">${o}</div></details>` : '')
    + '<h3 style="margin-top:10px">Urutan Jadwal Budidaya Padi</h3>'
    + (j ? `<div class="him-s">${j}</div>` : '<p class="kosong">Belum ada data. Sambungkan internet lalu tarik layar Home ke bawah.</p>') + '</div>';
}
export const logo = '<div class="logo"><img src="assets/logo.svg" alt="Sahabat Tani"></div>';
// field(label, id, placeholder, ikon, jenis input, autocomplete, atribut tambahan).
export const field = (label, id, ph, ikon, type = 'text', auto = 'off', attr = '') =>
  `<label for="${id}">${label}</label><div class="in">${IKON[ikon]}<input id="${id}" type="${type}" placeholder="${ph}" autocomplete="${auto}" ${type === 'password' ? 'autocapitalize="off" ' : ''}${attr} required>${type === 'password' ? `<button type="button" class="ikon mata" aria-label="Tampilkan Password">${IKON.mata}</button>` : ''}</div>`;
// Kolom pilihan (select) dengan tampilan sama seperti field(). opsi = [[nilai, teks]]; dibaca modal() lewat id.
export const pilihan = (label, id, ikon, opsi, pilih) =>
  `<label for="${id}">${label}</label><div class="in">${IKON[ikon]}<select id="${id}">${opsi.map(([v, n]) => `<option value="${esc(v)}"${pilih != null && String(v) === String(pilih) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
// Satu hasil cari wilayah (Daftar dan Profil): nama desa tebal, kecamatan/kabupaten di bawahnya.
export const itemWilayah = (x) => `<button type="button" class="ikon w-item" data-kode="${esc(x.kode)}" data-nama="${esc(x.nama)}"><b>${esc(x.nama)}</b><small>${esc([x.kecamatan, x.kabupaten].filter(Boolean).join(', ') || x.kode)}</small></button>`;
// Tarik ke bawah di puncak `main` untuk muat ulang. fn = async; satu proses sekaligus, tahan min. 300 ms. Geser mendatar (slider) dan dialog terbuka diabaikan.
let sibuk = false;
export function tarik(main, fn) {
  const root = main.parentElement, ov = document.createElement('div'), pil = document.createElement('i');
  ov.className = 'ptr';
  ov.style.top = `${main.offsetTop}px`;
  pil.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><circle class="trek" cx="12" cy="12" r="9"/><circle class="busur" cx="12" cy="12" r="9"/></svg>';
  const busur = pil.querySelector('.busur');
  ov.append(pil);
  root.append(ov);
  let x0 = 0, y0 = null, d = 0;
  // Karet: linear sampai ambang 64 px (jari 80 px), lalu meredam mendekati 92 px.
  const redam = (dy) => (dy < 80 ? dy * 0.8 : 64 + 28 * (1 - Math.exp(-(dy - 80) / 60)));
  const taruh = (v, o = Math.min(1, v / 36)) => {
    const p = Math.min(1, v / 64);
    pil.style.transform = `translateY(${v - 44}px) scale(${0.6 + 0.4 * p})`;
    pil.style.opacity = o;
    busur.style.strokeDashoffset = 56.55 * (1 - p);
    pil.classList.toggle('siap', v >= 64);
  };
  main.addEventListener('touchstart', (e) => {
    y0 = !sibuk && e.touches.length === 1 && main.scrollTop <= 0 && !root.querySelector('.scrim') ? e.touches[0].clientY : null;
    x0 = e.touches[0].clientX;
    d = 0;
    pil.classList.remove('lepas');
  }, { passive: true });
  main.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
    if (!d && Math.abs(dx) + Math.abs(dy) < 10) return;
    if ((!d && Math.abs(dx) > Math.abs(dy)) || main.scrollTop > 0) { y0 = null; return; }
    d = dy > 0 ? redam(dy) : 0;
    if (e.cancelable && d) e.preventDefault();
    taruh(d);
  }, { passive: false });
  const lepas = async () => {
    const jarak = d;
    if (y0 === null) return;
    y0 = null;
    d = 0;
    pil.classList.add('lepas');
    if (jarak < 64) return taruh(0, 0);
    sibuk = true;
    pil.classList.add('muat');
    taruh(56, 1);
    try { await Promise.all([fn(), new Promise((r) => setTimeout(r, 300))]); } catch { /* fn menampilkan galatnya sendiri */ }
    sibuk = false;
    taruh(0, 0);
    setTimeout(() => pil.classList.remove('muat'), 300); // spinner berhenti setelah pil hilang
  };
  main.addEventListener('touchend', lepas);
  main.addEventListener('touchcancel', lepas);
}
// Notifikasi singkat di dasar layar.
// jenis: '' (info) | 'ok' | 'salah'. Satu toast sekaligus: yang baru menggantikan yang lama.
export function toast(teks, jenis = '') {
  document.querySelector('.toast')?.remove();
  const t = Object.assign(document.createElement('div'), { className: `toast ${jenis}`.trim(), textContent: teks });
  t.setAttribute('role', jenis === 'salah' ? 'alert' : 'status');
  app.append(t);
  setTimeout(() => t.remove(), 2200);
}
// Salin ke papan klip: Clipboard API, cadangan execCommand untuk WebView lama (tanpa plugin).
async function salin(teks) {
  try { await navigator.clipboard.writeText(teks); return true; } catch { /* lanjut ke cara lama */ }
  const a = Object.assign(document.createElement('textarea'), { value: teks });
  a.style.cssText = 'position:fixed;opacity:0';
  document.body.append(a);
  a.select();
  const ok = document.execCommand('copy');
  a.remove();
  return ok;
}
// Tombol ikon (satu pendengar untuk semua layar): .mata = lihat/sembunyikan password di kolom sebelahnya; lainnya = salin data-k.
document.addEventListener('mousedown', (e) => { if (e.target.closest('.mata')) e.preventDefault(); }); // keyboard tetap terbuka
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.ikon');
  if (!b || b.classList.contains('bel')) return; // lonceng dipasang sendiri oleh Home
  const ganti = (ikon) => { b.classList.add('pop'); b.innerHTML = ikon; };
  if (b.classList.contains('mata')) {
    const i = b.parentNode.querySelector('input'), lihat = i.type === 'password';
    i.type = lihat ? 'text' : 'password';
    ganti(lihat ? IKON.mataX : IKON.mata);
    b.setAttribute('aria-label', lihat ? 'Sembunyikan Password' : 'Tampilkan Password');
    return;
  }
  clearTimeout(b.t);
  const ok = await salin(b.dataset.k);
  toast(ok ? 'Kode Tersalin' : 'Gagal Menyalin, Catat Manual', ok ? 'ok' : 'salah');
  if (!ok) return;
  b.classList.add('ok');
  ganti(IKON.centang);
  b.t = setTimeout(() => { b.classList.remove('ok'); ganti(IKON.salin); }, 2000);
});
export const nm = (j) => ({ pemupukan: 'Pemupukan', penyemprotan: 'Penyemprotan', penyiraman: 'Penyiraman', mulai_semai: 'Mulai Semai', pindah_tanam: 'Pindah Tanam', panen: 'Panen' }[j] ?? j);
export const salah = (m) => Object.assign(new Error(m), { pesan: m });

// Donat SVG tanpa pustaka: satu lingkaran per irisan (stroke-dasharray) + legenda (tanpa label di sekitar donat, jadi irisan kecil tidak bertumpuk).
// d = [[nama, nilai]]; nilai <= 0 dibuang.
export function donat(d, kosong = 'Belum ada data.', tengah = null) {
  d = d.filter(([, v]) => v > 0);
  const tot = d.reduce((t, [, v]) => t + v, 0);
  if (!tot) return `<p class="kosong">${kosong}</p>`;
  const R = 49, C = 2 * Math.PI * R;
  let acc = 0;
  const lingkar = d.map(([, v], i) => {
    const el = `<circle class="d${i % 6}" style="animation-delay:${200 + i * 90}ms" cx="160" cy="70" r="${R}" stroke-dasharray="${(v / tot * C).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc * C).toFixed(2)}" transform="rotate(-90 160 70)"/>`;
    acc += v / tot;
    return el;
  });
  const leg = d.map(([n, v], i) => `<span><i class="l${i % 6}"></i>${esc(n)} ${(v / tot * 100).toFixed(1).replace('.', ',')}%</span>`);
  return `<svg class="donut" viewBox="0 0 320 140" role="img">${lingkar.join('')}${tengah ? `<text class="tg" x="160" y="73" text-anchor="middle">${tengah[0]}</text><text class="tk" x="160" y="87" text-anchor="middle">${tengah[1]}</text>` : ''}</svg><div class="leg">${leg.join('')}</div>`;
}


// Navigasi satu item per tampilan (siklus/panen): panah kiri = lebih lama (data-g=1), kanan = lebih baru (data-g=-1). sub = bulan tahun / "Berjalan" (aktif = emas). Dipakai Data dan Hitung.
export const navigasi = (judul, sub, lama, baru, aktif = false) => {
  const b = (g, d, a, ok) => `<button class="kal-b" data-g="${g}" aria-label="${a}"${ok ? '' : ' disabled'}>${ico(d, 18, 'currentColor')}</button>`;
  return `<div class="nav-s">${b(1, '<path d="m15 6-6 6 6 6"/>', 'Lebih lama', lama)}<div class="nav-t"><b>${judul}</b><span class="nav-p${aktif ? ' on' : ''}">${sub}</span></div>${b(-1, '<path d="m9 6 6 6-6 6"/>', 'Lebih baru', baru)}</div>`;
};
export const hero = (kecil, judul, pil = '') => `<div class="hero"><div><small>${kecil}</small><h2>${judul}</h2></div>${pil}</div>`;
export const chip = (id, n) => `<button class="chip" data-l="${id}" aria-pressed="false">${esc(n)}</button>`;
// Beri indeks urutan untuk animasi masuk berjenjang (CSS: --j kartu, --i baris rincian). Panggil setelah innerHTML diisi.
export function urut(root) {
  root.querySelectorAll(':scope > *').forEach((e, i) => e.style.setProperty('--j', Math.min(i, 8)));
  root.querySelectorAll('.rinci > *, .daftar > *').forEach((e, i) => e.style.setProperty('--i', Math.min(i, 14)));
}
export const baris = (l, v, aksi = '') => `<div><span>${l}</span><b>${v}</b>${aksi}</div>`;

// ---- Rangka layar utama (Home, Data, Hitung): header tetap, isi menggulir, navigasi tetap. aktif = 'Data' | 'Home' | 'Hitung'. ----
const nav = (d) => ico(d, 24, 'currentColor');
const NAV = [
  ['Data', nav('<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/>')],
  ['Home', nav('<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>')],
  ['Hitung', nav('<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>')],
];
export function rangka({ nama, aktif, isi, fab = '' }) {
  const ini = inisial(nama), baru = kontenBaru(), bel = bagiNotif.daftar.filter((n) => !sudahBaca().has(n.id)).length;
  return `<div class="home" data-n="${aktif}">
<header class="top"><div class="logo"><img src="assets/logo.svg" alt=""></div><b class="app">Sahabat <span>Tani</span></b><span class="nm">${esc(nama)}</span><button type="button" class="ikon bel" id="him" aria-label="Himbauan hama dan jadwal budidaya${baru ? `, ${baru} pembaruan` : ''}">${PERISAI}${baru ? `<span class="lb">${baru > 9 ? '9+' : baru}</span>` : ''}</button><button type="button" class="ikon bel" id="bel" aria-label="Notifikasi${bel ? `, ${bel} belum dibaca` : ''}">${LONCENG}${bel ? `<span class="lb">${bel > 9 ? '9+' : bel}</span>` : ''}</button><button class="avatar" id="prof" aria-label="Profil ${esc(nama)}">${esc(ini)}</button></header>
<main>${isi}</main>
${fab}<nav class="nav">${NAV.map(([n, i]) => `<button data-n="${n}"${n === aktif ? ' aria-current="page"' : ''}>${i}${n}</button>`).join('')}</nav>
</div>`;
}
// Pasang profil + navigasi. ke(n) dipanggil bila tab lain diketuk.
export function pasang({ nama, email, keluar, ke }) {
  app.querySelector('#him').onclick = async () => { const [k, d, G] = await Promise.all([bacaKonten(), bacaDini(), bacaGangguan()]); info(isiHimbauan(d, k.opt, k.jadwal, G));
    try { localStorage.removeItem('konten_baru'); } catch { /* penyimpanan nonaktif: badge muncul lagi */ }
    app.querySelector('#him .lb')?.remove();
  };
  app.querySelector('#bel').onclick = () => {
    const baca = sudahBaca(), L = bagiNotif.daftar;
    info(`<h2>Notifikasi</h2><div class="notif">${L.length ? L.map((n) => `<div class="nt ${n.k}${baca.has(n.id) ? '' : ' baru'}"><b>${esc(n.judul)}</b><small>${esc(n.isi)}</small></div>`).join('') : '<p class="kosong">Tidak ada notifikasi.</p>'}</div>`);
    try { localStorage.setItem('notif_baca', JSON.stringify(L.map((n) => n.id))); } catch { /* penyimpanan nonaktif: badge muncul lagi */ }
    app.querySelector('#bel .lb')?.remove();
  };
  app.querySelector('#prof').onclick = async () => {
    // Bersih = hasil - bibit - kegiatan, hanya siklus panen (sama dengan ringkas() di hitung.js).
    const [s] = await q("SELECT p.username AS u, p.tanggal_daftar AS daftar, p.wilayah_kode AS wilayah, p.wilayah_nama AS wilayahNama, p.setuju_kontribusi AS setuju, (SELECT COUNT(*) FROM lahan WHERE pengguna_id = p.id) AS lahan, (SELECT COALESCE(SUM(luas_m2), 0) FROM lahan WHERE pengguna_id = p.id) AS luas, (SELECT COUNT(*) FROM siklus_tanam t JOIN lahan l ON l.id = t.lahan_id WHERE l.pengguna_id = p.id AND t.status <> 'panen') AS aktif, (SELECT COUNT(*) FROM siklus_tanam t JOIN lahan l ON l.id = t.lahan_id WHERE l.pengguna_id = p.id AND t.status = 'panen') AS panen, (SELECT COALESCE(SUM(t.hasil_kg), 0) FROM siklus_tanam t JOIN lahan l ON l.id = t.lahan_id WHERE l.pengguna_id = p.id AND t.status = 'panen') AS kg, (SELECT COALESCE(SUM(t.hasil_rp - t.jumlah_bibit_kg * t.harga_bibit_per_kg), 0) FROM siklus_tanam t JOIN lahan l ON l.id = t.lahan_id WHERE l.pengguna_id = p.id AND t.status = 'panen') - (SELECT COALESCE(SUM(a.pengeluaran), 0) FROM aktivitas_lahan a JOIN siklus_tanam t ON t.id = a.siklus_id JOIN lahan l ON l.id = t.lahan_id WHERE l.pengguna_id = p.id AND t.status = 'panen') AS bersih FROM profil_pengguna p WHERE p.id = ?", [sesi.uid]);
    // Sewa lahan yang jatuh pada siklus-siklus yang sudah panen (dibagi per hari), ikut mengurangi bersih.
    const W = await q('SELECT w.lahan_id AS lid, w.tanggal_mulai AS m, w.tanggal_selesai AS s, w.biaya AS b FROM sewa_lahan w JOIN lahan l ON l.id = w.lahan_id WHERE l.pengguna_id = ?', [sesi.uid]);
    const C = await q("SELECT t.lahan_id AS lid, t.tanggal_mulai_semai AS ms, t.tanggal_panen AS tp FROM siklus_tanam t JOIN lahan l ON l.id = t.lahan_id WHERE l.pengguna_id = ? AND t.status = 'panen'", [sesi.uid]);
    s.bersih -= C.reduce((t, c) => t + sewaSiklus(W.filter((w) => w.lid === c.lid), c.ms, c.tp), 0);

    if (s.wilayah && !s.wilayahNama) {
      s.wilayahNama = await namaWilayahDariKode(s.wilayah).catch(() => '');
      if (s.wilayahNama) await run('UPDATE profil_pengguna SET wilayah_nama = ? WHERE id = ?', [s.wilayahNama, sesi.uid]);
    }
    const labelWilayah = s.wilayah ? (s.wilayahNama ? `${s.wilayahNama} (${s.wilayah})` : s.wilayah) : 'Belum Diisi';

    modal(`<h2 class="pf">${esc(nama)}</h2><div class="pf-av">${esc(inisial(nama))}</div><div class="rinci">`
      + baris('Username', esc(s.u)) + baris('Email', esc(email ?? 'Belum Diisi')) + baris('Tanggal Daftar', s.daftar ? tgl(s.daftar) : '—')
      + baris('Wilayah Desa', esc(labelWilayah)) + baris('Berbagi Data Anonim', Number(s.setuju) === 1 ? 'Aktif' : 'Nonaktif')
      + baris('Total Lahan', `${angka(s.lahan)} (${angka(s.luas)} m²)`) + baris('Siklus Aktif', angka(s.aktif))
      + baris('Panen Selesai', angka(s.panen)) + baris('Total Hasil Panen', `${angka(s.kg)} kg`)
      + baris('Penghasilan Bersih', rp(s.bersih)) + `</div>${!email ? '<p class="sw-pv">Email belum diisi — isi lewat Ubah Profil untuk pemulihan akun.</p>' : ''}<div class="pf-aksi"><a href="#" id="u-profil">${IKON.user}Ubah Profil</a><a href="#" id="u-pass">${IKON.lock}Ubah Password</a><a href="#" id="u-ekspor">${IKON.unduh}Ekspor Data</a><a href="#" id="u-impor">${IKON.unggah}Impor Data</a></div>`, 'Keluar', async () => { keluar(); return false; });
    const muat = () => ke(app.querySelector('.home').dataset.n); // muat ulang layar aktif: nama di header ikut baru
    const buka = (id, fn) => { app.querySelector('#' + id).onclick = (e) => { e.preventDefault(); e.target.closest('.scrim').remove(); fn(); }; };
    buka('u-ekspor', async () => { try { await bagikan(); } catch (e) { toast(e.pesan ?? 'Ekspor gagal. Coba lagi.', 'salah'); } });
    buka('u-impor', () => {
      let hasil = '';
      modal('<h2>Impor Data</h2><p class="info">Pilih berkas hasil Ekspor Data (.xlsx; .csv lama juga bisa). Lahan, siklus, dan kegiatannya ditambahkan ke akun ini; data yang sudah ada tidak diubah. Mengimpor berkas yang sama dua kali menggandakan data.</p>'
        + field('Berkas Cadangan', 'fl', 'Pilih Berkas', 'kartu', 'file', 'off', 'accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain"'), 'Impor', async () => {
        const b = document.querySelector('.modal #fl').files[0];
        if (!b) throw salah('Pilih berkasnya dulu');
        if (b.size > 5e6) throw salah('Berkas terlalu besar (maksimal 5 MB)');
        const r = await impor(new Uint8Array(await b.arrayBuffer()));
        hasil = `Masuk: ${angka(r.lahan)} lahan, ${angka(r.siklus)} siklus, ${angka(r.kegiatan)} kegiatan`;
      }, async () => { await muat(); toast(hasil, 'ok'); });
    });
    buka('u-profil', () => {
      modal('<h2>Ubah Profil</h2>'
        + field('Nama', 'n', 'Nama Lengkap', 'kartu', 'text', 'name', `value="${esc(nama)}"`)
        + field('Email', 'e', 'nama@email.com', 'mail', 'email', 'email', `value="${esc(email ?? '')}"`)
        + field('Username', 'u', 'Username', 'user', 'text', 'username', `value="${esc(s.u)}"`)
        + field('Wilayah Desa (Cuaca & Rekomendasi)', 'wq', 'Ketik nama desa, min. 2 huruf', 'lahan', 'text', 'off', `value="${esc(s.wilayahNama || s.wilayah || '')}"`).replace(' required>', '>')
        + `<input id="wk" type="hidden" value="${esc(s.wilayah ?? '')}"><input id="wn" type="hidden" value="${esc(s.wilayahNama ?? '')}"><div id="w-hasil" class="w-list"></div>`
        + pilihan('Berbagi Data Panen Anonim', 'sk', 'shield', [['0', 'Tidak, Simpan di HP Saja'], ['1', 'Ya, Ikut Bantu Rekomendasi Wilayah']]), 'Simpan', async (v) => {
        const em = v.e.toLowerCase();
        if (!v.n || !v.u) throw salah('Nama dan username wajib diisi');
        if (!EMAIL.test(em)) throw salah('Format email tidak valid');
        if (v.wq && !v.wk) throw salah('Pilih desa dari daftar pencarian');
        if (v.wk && !RE_ADM4.test(v.wk)) throw salah('Pilih desa dari daftar pencarian');
        if (v.sk === '1' && !v.wk) throw salah('Pilih wilayah desa dulu untuk berbagi data anonim');
        const b = await bentrok(v.u, em, sesi.uid);
        if (b) throw salah(b);
        const namaDesa = v.wk ? (v.wn || await namaWilayahDariKode(v.wk).catch(() => '') || null) : null;
        // Sebelum UPDATE: bila gagal, persetujuan belum aktif.
        if (v.sk === '1' && Number(s.setuju) !== 1) await lewatiRiwayat(sesi.uid);
        await run(
          'UPDATE profil_pengguna SET nama_pengguna = ?, email = ?, username = ?, wilayah_kode = ?, wilayah_nama = ?, setuju_kontribusi = ? WHERE id = ?',
          [v.n, em, v.u, v.wk || null, namaDesa, v.sk === '1' ? 1 : 0, sesi.uid]
        );
      }, muat);

      const m = app.querySelector('.modal');
      m.querySelector('#sk').value = Number(s.setuju) === 1 ? '1' : '0';
      const inq = m.querySelector('#wq'), inw = m.querySelector('#wk'), inn = m.querySelector('#wn'), box = m.querySelector('#w-hasil');
      let timer = null;
      inq.oninput = () => {
        inw.value = '';
        inn.value = '';
        clearTimeout(timer);
        const kata = inq.value.trim();
        if (kata.length < 2) { box.innerHTML = ''; return; }
        timer = setTimeout(async () => {
          try {
            const desa = (await cariWilayah(kata)).filter((x) => RE_ADM4.test(x.kode));
            box.innerHTML = desa.length
              ? desa.slice(0, 8).map(itemWilayah).join('')
              : '<p class="info">Desa tidak ditemukan atau sedang offline</p>';
          } catch (err) {
            box.innerHTML = `<p class="info">${esc(err?.status === 426 ? err.message : 'Gagal mencari wilayah (offline)')}</p>`;
          }
        }, 300);
      };
      box.onclick = (e) => {
        const btn = e.target.closest('button[data-kode]');
        if (!btn) return;
        inw.value = btn.dataset.kode;
        inn.value = btn.dataset.nama;
        inq.value = btn.dataset.nama;
        box.innerHTML = '';
      };
    });
    buka('u-pass', () => modal('<h2>Ubah Password</h2>'
      + field('Password Lama', 'po', 'Masukkan Password Lama', 'lock', 'password', 'current-password')
      + field(`Password Baru (Min. ${MIN})`, 'p', 'Masukkan Password Baru', 'lock', 'password', 'new-password')
      + field('Ulangi Password Baru', 'p2', 'Ketik Ulang Password Baru', 'lock', 'password', 'new-password'), 'Simpan', async (v) => {
      const [r] = await q('SELECT password_hash FROM profil_pengguna WHERE id = ?', [sesi.uid]);
      if (!(await verify(v.po, r.password_hash))) throw salah('Password lama salah');
      cekPass(v.p, v.p2);
      await run('UPDATE profil_pengguna SET password_hash = ? WHERE id = ?', [await hash(v.p), sesi.uid]);
    }));
  };
  app.querySelector('.nav').onclick = (e) => { const b = e.target.closest('button[data-n]'); if (b && !b.hasAttribute('aria-current')) ke(b.dataset.n); };
}
// Geser grafik: titik penanda mengikuti slide (scroll-snap).
export function geser(root) {
  const sl = root.querySelector('.slides'), dot = [...root.querySelectorAll('.titik i')];
  if (!sl) return;
  sl.onscroll = () => { const i = Math.round(sl.scrollLeft / sl.clientWidth); dot.forEach((d, j) => d.classList.toggle('on', i === j)); };
}

// Dialog: isi = HTML kolom; onSubmit(v) menerima {id: nilai}; lempar salah(pesan) untuk galat input.
// onSubmit mengembalikan false = jangan panggil muat() (muat ulang layar pemanggil).
export function modal(isi, tombol, onSubmit, muat) {
  const el = document.createElement('div');
  el.className = 'scrim';
  el.innerHTML = `<form class="modal" role="dialog" aria-modal="true">${isi}<p class="err" role="alert"></p><button>${tombol}</button><a href="#" id="batal">Batal</a></form>`;
  app.querySelector('.home').append(el);
  const f = el.firstChild, tutup = () => el.remove(), b = f.querySelector('button:not(.ikon)');
  el.onclick = (e) => { if (e.target === el) tutup(); };
  el.onkeydown = (e) => { if (e.key === 'Escape') tutup(); };
  f.querySelector('#batal').onclick = (e) => { e.preventDefault(); tutup(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries([...f.querySelectorAll('input, select')].map((i) => [i.id, i.value.trim()]));
    b.disabled = true;
    try {
      const lagi = await onSubmit(v);
      tutup();
      if (lagi !== false) await muat?.();
    } catch (err) {
      if (!err.pesan) console.error(err);
      f.querySelector('.err').textContent = err.pesan ?? 'Gagal menyimpan. Coba lagi.';
      b.disabled = false;
    }
  };
  f.querySelector('input')?.focus();
}
// Dialog baca-saja (satu tombol Kembali).
export function info(isi) {
  const el = document.createElement('div');
  el.className = 'scrim';
  el.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${isi}<button>Kembali</button></div>`;
  app.querySelector('.home').append(el);
  el.onclick = (e) => { if (e.target === el || e.target.closest('button')) el.remove(); };
  el.onkeydown = (e) => { if (e.key === 'Escape') el.remove(); };
  el.querySelector('button').focus();
  return el;
}