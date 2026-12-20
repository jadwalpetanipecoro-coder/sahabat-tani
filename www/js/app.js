import { openDb, q, run, sesi, bentrok } from './db.js';
import { hariIni, esc } from './hitung.js';
import { hash, verify, kodePemulihan, norm, MIN, EMAIL, cekPass, sesiAktif } from './auth.js';
import { post } from './api.js';
import { cariWilayah, RE_ADM4 } from './sinkron.js';
import { logo, field, IKON, itemWilayah } from './ui.js';
import { beranda } from './home.js';

const app = document.getElementById('app');
const galat = (s, salah) => ({ 0: 'Tidak bisa menghubungi server. Periksa internet.', 400: salah, 422: salah, 429: 'Terlalu sering. Coba lagi nanti.', 503: 'Layanan email sedang tidak tersedia.' }[s] ?? `Terjadi kesalahan (${s})`);

function screen(html, onSubmit) {
  app.innerHTML = `<main class="screen"><img class="wheat" src="assets/wheat.png" alt=""><div class="col">${html}</div><img class="hills" src="assets/hills.png" alt=""></main>`;
  const f = app.querySelector('form');
  if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries([...f.querySelectorAll('input')].map((i) => [i.id, i.value.trim()]));
    try { await onSubmit(v); } catch (err) { f.querySelector('.err').textContent = err.message; }
  };
}
// POST ke server; galat dipetakan lewat galat() memakai e.status.
const panggil = async (path, body, salah) => { try { await post(path, body); } catch (e) { if (e.status === 426) throw e; throw new Error(galat(e.status ?? 0, salah)); } };
const link = (id, fn) => { const a = app.querySelector('#' + id); a.onclick = (e) => { e.preventDefault(); fn(); }; };
const form = (judul, isi, tombol, info = '') => `${logo}<h1>${judul}</h1>${info ? `<p class="info">${info}</p>` : ''}<form>${isi}<button>${tombol}</button><p class="err" role="alert"></p>`;

// Sesi: hanya waktu terakhir aktif yang disimpan (localStorage, bertahan walau app ditutup). Tombol Keluar menghapusnya.
let diDalam = false;
const perpanjangSesi = () => localStorage.setItem('sesi', Date.now());
const masihMasuk = () => sesiAktif(Number(localStorage.getItem('sesi')), Date.now());
async function masuk(id) {
  diDalam = true;
  sesi.uid = id;
  localStorage.setItem('uid', id);
  perpanjangSesi();
  await beranda(keluar);
}
function keluar() {
  diDalam = false;
  sesi.uid = 0;
  localStorage.removeItem('sesi');
  localStorage.removeItem('uid');
  login();
}
document.addEventListener('visibilitychange', () => {
  if (diDalam) masihMasuk() ? perpanjangSesi() : keluar();
});

function login(info = '') {
  screen(form('Masuk', field('Username', 'u', 'Masukkan Username', 'user', 'text', 'username') + field('Password', 'p', 'Masukkan Password', 'lock', 'password', 'current-password'), 'Masuk', info) + '<a href="#" id="lupa">Lupa Password?</a><a href="#" id="baru">Buat Akun Baru? Daftar</a></form>', async ({ u, p }) => {
    const [r] = await q('SELECT id, password_hash FROM profil_pengguna WHERE username = ?', [u]);
    // shortcut: tanpa pembatasan percobaan, data hanya di perangkat; tambah jeda bila ada tuntutan keamanan.
    if (!r || !(await verify(p, r.password_hash))) throw new Error('Username atau password salah');
    await masuk(r.id); // await: galat Home tampil di form, bukan diam di layar Masuk
  });
  link('lupa', lupa);
  link('baru', daftar);
}

async function daftar() {
  // Kembali hanya bila database di HP sudah punya akun (termasuk sisa data setelah pasang ulang). Tanpa akun, Daftar satu-satunya layar.
  const adaAkun = (await q('SELECT COUNT(*) AS n FROM profil_pengguna'))[0].n > 0;
  let wilayahKode = null;
  let wilayahNama = null;
  screen(
    form(
      'Daftar',
      field('Nama', 'n', 'Nama Lengkap', 'kartu', 'text', 'name') +
      field('Email', 'e', 'nama@email.com', 'mail', 'email', 'email') +
      field('Username', 'u', 'Pilih Username', 'user', 'text', 'username') +
      field(`Password (Min. ${MIN})`, 'p', 'Buat Password', 'lock', 'password', 'new-password') +
      field('Desa / Wilayah', 'w', 'Ketik Nama Desa (Min. 2 Huruf)', 'lahan', 'text', 'off') +
      '<div class="w-list" id="w-list" hidden></div>',
      'Daftar'
    ) + (adaAkun ? '<a href="#" id="batal">Kembali</a>' : '') + '</form>',
    async ({ n, e, u, p }) => {
      const email = e.toLowerCase();
      if (!EMAIL.test(email)) throw new Error('Format email tidak valid');
      cekPass(p, p); // Daftar tanpa kolom ulang: cukup cek panjang
      if (!RE_ADM4.test(wilayahKode || '')) throw new Error('Pilih desa dari daftar wilayah'); // wajib: cuaca & rekomendasi bergantung pada desa
      const salah = await bentrok(u, email);
      if (salah) throw new Error(salah);
      const kode = kodePemulihan();
      await run(
        'INSERT INTO profil_pengguna (username, password_hash, kode_pemulihan_hash, nama_pengguna, email, wilayah_kode, wilayah_nama, tanggal_daftar) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [u, await hash(p), await hash(norm(kode)), n, email, wilayahKode, wilayahNama, hariIni()]
      );
      screen(`${logo}<h1>Kode Pemulihan</h1><p class="info">Catat kode ini. Hanya kode ini yang bisa mengatur ulang password.</p><p class="kode"><span>${kode}</span><button type="button" class="ikon salin" data-k="${kode}" aria-label="Salin Kode">${IKON.salin}</button></p><form><button>Lanjut</button><p class="err"></p></form>`, async () => login());
    }
  );

  const inpW = app.querySelector('#w');
  const listW = app.querySelector('#w-list');
  let jedaCari = null;
  inpW.oninput = () => {
    wilayahKode = null;
    wilayahNama = null;
    clearTimeout(jedaCari);
    const kata = inpW.value.trim();
    if (kata.length < 2) {
      listW.hidden = true;
      listW.innerHTML = '';
      return;
    }
    jedaCari = setTimeout(async () => {
      try {
        const desa = (await cariWilayah(kata)).filter((x) => RE_ADM4.test(x.kode)).slice(0, 8);
        listW.innerHTML = desa.length
          ? desa.map(itemWilayah).join('')
          : '<p class="info">Desa tidak ditemukan</p>';
      } catch (err) {
        listW.innerHTML = `<p class="info">${esc(err?.status === 426 ? err.message : 'Offline — sambungkan internet untuk memilih desa')}</p>`;
      }
      listW.hidden = false;
    }, 300);
  };
  listW.onclick = (ev) => {
    const btn = ev.target.closest('button[data-kode]');
    if (!btn) return;
    wilayahKode = btn.dataset.kode;
    wilayahNama = btn.dataset.nama;
    inpW.value = btn.dataset.nama;
    listW.hidden = true;
  };

  if (adaAkun) link('batal', login);
}

// Jeda kirim ulang kode reset: 60 detik sejak pengiriman terakhir (ke email yang sama), supaya tombol tidak bisa dipencet beruntun.
const JEDA = 60;
let terakhir = 0, emailKirim = '';
const sisa = () => Math.max(0, Math.ceil(JEDA - (Date.now() - terakhir) / 1000));
async function kirimKode(email) {
  // Server tidak tahu email mana yang terdaftar: cocokkan dulu dengan email lokal (milik satu akun). Tidak cocok -> tetap netral (tidak mengirim, layar sama).
  if ((await q('SELECT 1 AS x FROM profil_pengguna WHERE email = ?', [email])).length) {
    await panggil('/reset/kirim', { email }, 'Format email tidak valid');
  }
  terakhir = Date.now();
  emailKirim = email;
}

function lupa() {
  screen(form('Lupa Password', field('Email', 'e', 'nama@email.com', 'mail', 'email', 'email'), 'Kirim Kode', 'Masukkan email yang Anda daftarkan.') + '<a href="#" id="pakai">Punya Kode Pemulihan?</a><a href="#" id="batal">Kembali</a></form>', async ({ e }) => {
    const email = e.toLowerCase();
    if (!(email === emailKirim && sisa())) await kirimKode(email); // email sama dan masih dalam jeda: kode sebelumnya masih berlaku
    tebus(email);
  });
  link('pakai', lupaKode);
  link('batal', login);
}

function tebus(email) {
  screen(form('Masukkan Kode', field('Kode dari Email', 'c', '6 Angka dari Email', 'shield', 'text', 'one-time-code', 'inputmode="numeric" maxlength="6"') + field(`Password Baru (Min. ${MIN})`, 'p', 'Masukkan Password Baru', 'lock', 'password', 'new-password') + field('Ulangi Password Baru', 'p2', 'Ketik Ulang Password Baru', 'lock', 'password', 'new-password'), 'Atur Ulang', 'Jika email cocok, kode 6 angka sudah dikirim. Berlaku 10 menit.') + '<a href="#" id="ulang"></a><a href="#" id="ubah">Ubah Email</a><a href="#" id="batal">Kembali</a></form>', async ({ c, p, p2 }) => {
    if (!/^\d{6}$/.test(c)) throw new Error('Kode terdiri dari 6 angka');
    cekPass(p, p2); // sebelum ke server: kode sekali pakai tidak terbuang
    await panggil('/reset/verifikasi', { email, kode: c }, 'Kode salah atau kedaluwarsa');
    await run('UPDATE profil_pengguna SET password_hash = ? WHERE email = ?', [await hash(p), email]);
    login('Password diganti. Silakan masuk.');
  });
  // Kirim Ulang Kode: langsung kirim, lalu terkunci 60 detik dengan hitung mundur di tulisannya.
  const a = app.querySelector('#ulang');
  let kirim = false;
  const tik = () => {
    const s = sisa();
    a.textContent = kirim ? 'Mengirim…' : s ? `Kirim Ulang Kode (${s} dtk)` : 'Kirim Ulang Kode';
    a.classList.toggle('mati', kirim || s > 0);
    if (!a.isConnected) clearInterval(waktu);
  };
  const waktu = setInterval(tik, 1000);
  a.onclick = async (ev) => {
    ev.preventDefault();
    if (kirim || sisa()) return;
    kirim = true;
    tik();
    const err = app.querySelector('.err');
    try {
      await kirimKode(email);
      err.textContent = '';
      app.querySelector('.info').textContent = 'Kode baru sudah dikirim. Berlaku 10 menit.';
    } catch (x) { err.textContent = x.message; }
    kirim = false;
    tik();
  };
  tik();
  link('ubah', lupa);
  link('batal', login);
}

function lupaKode() {
  screen(form('Atur Ulang', field('Username', 'u', 'Masukkan Username', 'user', 'text', 'username') + field('Kode Pemulihan', 'k', 'XXXX-XXXX-XXXX', 'key') + field(`Password Baru (Min. ${MIN})`, 'p', 'Masukkan Password Baru', 'lock', 'password', 'new-password') + field('Ulangi Password Baru', 'p2', 'Ketik Ulang Password Baru', 'lock', 'password', 'new-password'), 'Simpan') + '<a href="#" id="batal">Kembali</a></form>', async ({ u, k, p, p2 }) => {
    const [r] = await q('SELECT id, kode_pemulihan_hash FROM profil_pengguna WHERE username = ?', [u]);
    if (!r?.kode_pemulihan_hash || !(await verify(norm(k), r.kode_pemulihan_hash))) throw new Error('Username atau kode pemulihan salah');
    cekPass(p, p2);
    await run('UPDATE profil_pengguna SET password_hash = ? WHERE id = ?', [await hash(p), r.id]);
    login();
  });
  link('batal', lupa);
}

(async () => {
  try {
    await openDb();
    const uid = Number(localStorage.getItem('uid'));
    if (!(await q('SELECT COUNT(*) AS n FROM profil_pengguna'))[0].n) await daftar();
    else if (masihMasuk() && (await q('SELECT 1 AS x FROM profil_pengguna WHERE id = ?', [uid])).length) await masuk(uid);
    else login();
  } catch (e) { app.textContent = e.message; }
})();