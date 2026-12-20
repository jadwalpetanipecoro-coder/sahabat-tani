# PROGRESS — Sahabat Tani (kode proyek: JTP) APK (Capacitor)

Aturan: file ini diperbarui setiap ada perubahan pada proyek (tambah baris di Changelog, sesuaikan Status/Backlog).
Urutan sejarah: v0.1.0 kerangka -> v0.1.1 setup lokal & perbaikan `db.js` (Anda) -> v0.1.2 gambar transparan & ikon baru. Kode di v0.1.1 terjadi SEBELUM perubahan gambar; berkas gambar v0.1.2 menimpa hasil `pnpm run assets` v0.1.1.

## Identitas

* Nama aplikasi **Sahabat Tani** (sebelumnya JTP; `JTP` tetap dipakai sebagai nama kode: database `jtp_*`, folder proyek). `appId: id.jtp.app` TIDAK diubah (mengganti appId = aplikasi baru di HP, data lokal tidak terbawa), `version: 0.1.0` (belum dinaikkan), `webDir: www`.

* HTML/CSS/JS murni, ES Modules (`"type": "module"`), TANPA bundler (tanpa Vite/Webpack/Rollup).

* SQLite lewat `@capacitor-community/sqlite`; skema 6 tabel di `www/db/00_APK_local_sqlite.sql` + `rencana_kegiatan`, `jadwal_ubah`, `jadwal_hapus`, `sewa_lahan`, `cache_server`, kolom `siklus_tanam.lama_semai`/`lama_tanam`/`fase_aktif`/`kontribusi_uuid`/`kontribusi_status`, `profil_pengguna.wilayah_nama`, serta pembuatan/migrasi `kejadian_gangguan` (`migrasiGangguan()`, semuanya dipastikan ada di `db.js`).

* Enkripsi nonaktif (`androidIsEncryption`/`iosIsEncryption: false`); SQLCipher di tahap rilis.

* Lokasi folder proyek bebas (boleh dipindah). Semua perintah di bawah dijalankan dari root proyek, yaitu folder yang berisi `capacitor.config.json`, dan memakai path relatif.

## Status

* Layar: Masuk, Daftar (nama, email, username, password, opsional Desa/Wilayah; peluncuran pertama), Kode pemulihan, Lupa password lewat email (kirim kode -> masukkan kode + password baru), Lupa password lewat kode pemulihan (cadangan), Hitung (v0.1.14, dulu bernama Data: keuangan semua lahan/per lahan, donat geser, rincian Klik; file `keuangan.js`), Data (v0.1.15: kerangka 24-25, rata-rata kegiatan/usia + kartu per lahan), Home (v0.1.13: statistik, cuaca, grafik geser, daftar kegiatan lahan, tambah lahan, Semai Selesai -> tanam, Panen, profil/keluar). Tampilan bergradien dan beranimasi seragam di semua layar, termasuk layar masuk (v0.1.16-v0.1.20, lihat Keputusan Tampilan), serta dikunci selalu terang (`color-scheme: light only`, 2026-12-15).

* Terbaru (2026-12-19):
  - **Celah 1–4 selesai di kode:**
    1. Kontrak `keparahan` disamakan `1–5` di `00_APK_local_sqlite.sql`, `db.js`, `sinkron.js`, `home.js`, dan API.
    2. Proteksi versi app: `api.js` mengirim header `X-App-Version` (`VERSION_CODE = 1` di `config.js`); sisi API (`main.py`) memakai env manual `MIN_APP_VERSION` (bawaan `0` = tidak memblokir, DB `apk_releases` tidak dibaca; header kosong/rusak/lama saat `MIN_APP_VERSION > 0` -> HTTP `426`).
    3. Profil (`ui.js`): menampilkan dan mengubah `Wilayah Desa` (`wilayah_kode` ADM4 + `wilayah_nama` via `cariWilayah`/`RE_ADM4`) serta persetujuan `Berbagi Data Panen Anonim` (`setuju_kontribusi`, wajib pilih desa bila aktif). Perbaikan tambahan: `toast()` dipasang ke `app.append(t)` (bukan `document.body`).
    4. Sinkronisasi & gangguan (`home.js`): `beranda()` memasang satu pendengar `window.addEventListener('online', ...)` (flag `onlineTerpasang`) untuk memicu `sinkronAntrean(sesi.uid)` saat jaringan kembali, melengkapi panggilan `sinkronBeranda()` + `sinkronAntrean()` saat app dibuka. `laporGangguan()` diselaraskan: `GANGGUAN_BAWAAN` ke 5 nilai ENUM TiDB (`wereng`, `virus`, `walang_sangit`, `tikus`, `padi_ambruk`), `faseAwal` saat semai -> `'pra_tanam'`, dan dropdown fase ke 5 nilai kontrak API (`pra_tanam`, `pindah_tanam`, `vegetatif`, `generatif`, `pematangan`).
  - Alur app ↔ web ↔ API yang sudah tersambung:
    - `kontribusi` → csv → worker → ringkasan → `/rekomendasi` → pola di app.
    - Reset password: app → `/reset/kirim` → email → `salin.html#KODE` → app → `/reset/verifikasi`.
  - Sisa celah non-kode / operasional:
    - Jenis gangguan baru di referensi wajib ditambahkan ke ENUM TiDB dulu sebelum mengisi `referensi_gangguan` (hindari `422` -> `kontribusi_status = 2` permanen).
    - `config.js` web dan APK masih terpisah (URL API sama: `https://mitra-tani-api.vercel.app`; tidak kritis).

* v0.1.61: tampilan dan bantuan sewa disempurnakan (ringkasan, kartu per sewa, pratinjau lama + biaya per hari, pilihan lama cepat, status berjalan/akan mulai/berakhir). v0.1.60: status lahan (Milik Sendiri / Sewa) saat Tambah Lahan, tautan Atur Sewa di Ubah Lahan, baris Status Lahan di Data. v0.1.59: Sewa lahan (biaya untuk rentang tanggal, dibagi per hari ke tiap siklus), lama masa boleh dipersingkat, rata-rata Semua lahan memuat jumlah lahan. v0.1.58: layar Masukkan Kode punya tombol Kembali (ke Masuk). v0.1.57: layar Masukkan Kode: Kirim Ulang Kode langsung mengirim (jeda 60 detik, hitung mundur) + tombol Ubah Email. v0.1.56: ekspor jadi Excel .xlsx berwarna tema (impor menerima .xlsx dan .csv), kolom kali + harga di dialog lahan tidak terpotong. v0.1.55: Ekspor/Impor Data di dialog profil. v0.1.54: Tambah Lahan dan Ubah Lahan rinci (`lahan.js`): tahap, tanggal, bibit, lama masa, kegiatan + harga. v0.1.53: pil Hitung satu lahan = "Panen N" (urutan panen yang dilihat); Semua lahan tetap "N Panen". v0.1.52: pil Hitung = total panen lahan (bukan hanya yang dilihat), pil siklus panen di Data = "Panen N". v0.1.51: navigasi siklus/panen dipoles (strip pucat, pil bulan-tahun, panah bulat, isi meluncur). v0.1.50: chip tahun/bulan dihapus; Data (satu lahan) menelusuri siklus lewat panah "Siklus ke-N dari M · Bln Tahun" (siklus berjalan: "Berjalan"), Hitung (satu lahan) menelusuri panen lewat panah "Panen ke-N dari M · Bln Tahun". v0.1.49: Data dan Hitung bisa difilter per tahun/bulan panen, dan Data menampilkan siklus lama lahan lewat panah. v0.1.48: rentang grafik panen memakai bulan + tahun penuh, halaman terlama selalu 6 batang, keterangan "Panen ke-X sampai Y dari N". v0.1.47: grafik panen di Home bisa dilihat ke panen-panen lama (berhalaman, panah), Tanggal Daftar di profil dipindah ke bawah Email. v0.1.46: teks tautan Masuk/Daftar diubah, Kembali di Daftar hanya bila database HP sudah punya akun. v0.1.45: banyak akun di satu HP (skema v3), profil menampilkan Tanggal Daftar (menggantikan Penghasilan Kotor), tombol Daftar di layar Masuk. v0.1.44: kalender berwarna status (hijau/kuning/merah) dan jadwal bawaan bisa dihapus (v0.1.42), tombol salin kode pemulihan + ikon mata di semua kolom password (v0.1.43), posisi tautan dan tombol Daftar dipusatkan (v0.1.44).

* `android/` sudah dibuat (`cap add android`); `ios/` belum.

* Aplikasi sudah terpasang dan berjalan di Samsung Galaxy A26 hingga seri v0.1.5x (perbaikan Bug #2 `db.js` tanpa `isConnection` terbukti berjalan di perangkat). Aplikasi sudah terpasang di Samsung Galaxy A26 (`id.jtp.app`, 2026-12-20): SHA-256 `sinkron.js`, `ui.js`, `app.js`, `api.js` identik di `www/js`, `assets/public`, dan `base.apk`; fitur Lupa Password di HP terkonfirmasi berjalan. Setelah edit Backlog 0 + `toast()` (`app.append`) di `ui.js` & `home.js`, jalankan ulang `pnpm test` -> `pnpm run sync` -> `assembleDebug` -> `adb install -r`.

* Semua gambar transparan; ikon kotak sudut melengkung + ikon adaptif Android di `resources/` (v0.1.2). `pnpm run assets` sudah dijalankan: 61 aset ikon & splash Android terbuat (v0.1.3).

* Skema lokal sekarang v3: `profil_pengguna.email` (NULL = akun lama), `profil_pengguna.tanggal_daftar`, `profil_pengguna.wilayah_nama`, dan `lahan.pengguna_id`. HP versi lama (v1/v2) dimigrasi otomatis saat dibuka.

* Layar reset lewat email sudah ada di app (v0.1.7) dan memanggil `/reset/kirim` + `/reset/verifikasi`. API di Vercel (`https://mitra-tani-api.vercel.app`), tabel `reset_kode` + `reset_batas` di TiDB instance 1, dan pengiriman lewat **SMTP Gmail** (cadangan SendPulse) SUDAH AKTIF dan terkonfirmasi berjalan di HP (2026-12-15); fitur Lupa Password di HP sudah berjalan (tersisa pengingat isi email akun lama, lihat Backlog 0).

## Struktur

| Path | Isi |
| ----- | ----- |
| `capacitor.config.json` | appId `id.jtp.app`, appName `Sahabat Tani`, webDir `www` |
| `package.json`, `.npmrc` | skrip & dependensi (`test` kini mencakup `test/api.test.mjs`); `.npmrc` untuk pnpm (lihat Dependensi) |
| `www/index.html`, `css/style.css` | cangkang + tema (`color-scheme: light only` sejak 2026-12-15 agar tidak dibalik gelap oleh sistem/WebView) |
| `www/manifest.json` | dibuat `capacitor-assets` (PWA); tidak ditautkan dari `index.html`, tidak dipakai aplikasi native |
| `www/js/db.js` | koneksi SQLite lewat bridge native, `q`/`run`/`exec` (`exec` diekspor sejak v0.1.23), pembuatan skema, `migrasi()` (v1->v2->v3 + `wilayah_nama` + v4: buang `foto_path` lewat rebuild tabel), `migrasiGangguan()` (`kejadian_gangguan`, `keparahan` 1–5), `bentrok()`, `sesi`; tabel/kolom tambahan (`rencana_kegiatan`, `jadwal_ubah`, `jadwal_hapus`, `sewa_lahan`, `cache_server`, `lama_*`, `fase_aktif`, `kontribusi_uuid`, `kontribusi_status`). Teks nyasar ujung file dibuang (2026-12-18), lolos `node --check` |
| `www/js/auth.js` | PBKDF2-SHA256 (210.000 iterasi), kode pemulihan 12 karakter `XXXX-XXXX-XXXX`; v0.1.24: `MIN` (8), `EMAIL` (regex), `cekPass` (galat input punya `.pesan`), dipakai `app.js` dan `ui.js`; v0.1.40: `SESI_HARI` (30 hari) (**belum terunggah pada audit 2026-12-18**) |
| `www/js/api.js` | `get(path)` dan `post(path, body)` ke server via `Capacitor.Plugins.CapacitorHttp` (di HP, tanpa CORS) atau `fetch` (di peramban). Mengirim header `X-App-Version` (`VERSION_CODE`), melempar `Error` berisi `.status` (`0` = tidak ada jaringan), `JSON.parse` dalam `try/catch` (badan bukan JSON tidak melempar `SyntaxError`), pesan diambil dari `data.detail` (teks atau larik `422` FastAPI) / `data.error` |
| `www/js/app.js` | layar autentikasi (Masuk, Daftar + pencarian Desa/Wilayah opsional lewat `cariWilayah`/`RE_ADM4` dari `sinkron.js`, Kode Pemulihan, Lupa Password via email/kode); `panggil()` membungkus `post()` dan memetakan `e.status` (termasuk `422`) lewat `galat()` |
| `www/js/sinkron.js` | sinkronisasi ke API (`/cuaca`, `/rekomendasi`, `/referensi`, `/kontribusi`, `/gangguan`, `/wilayah`), `cache_server` (TTL cuaca 180 mnt, ref/pola 24 jam), backoff 5xx bertahap (5 mnt–30 hari) di kunci `gagal_sinkron` + opsi `paksa`, deduplikasi gangguan bulanan lintas sesi, `bulatkanTanggal()`, `bentukPayloadSiklus()`, `bentukPayloadGangguan()` (`keparahan` 1–5); normalisasiReferensi (`kode` -> `jenis`), `statusGagal` (duplikat -> `1`, `400`/`409`/`422` -> `2`), jeda 1 jam `426` (`_v426`), fase cadangan `'semai'` diganti `'pra_tanam'` (2026-12-18) |
| `www/js/ui.js` | `ico`, `IKON`, `logo`, `field()`, `pilihan()`; rangka Home/Data/Hitung: `rangka`, `pasang` (profil + tampil/ubah `wilayah_kode` ADM4 & `setuju_kontribusi` + ekspor/impor + navigasi), `geser`, `modal`, `info`, `nm`, `salah`; `donat`, `baris`, `inisial`, `toast` (`app.append`), ikon `salin`/`centang`/`mata`/`mataX`, tombol ikon `.ikon`, `navigasi` 2026-12-20: tombol Himbauan & Jadwal di header semua layar (`#him`, kelas `ikon bel`, 36x36 sejajar lonceng): `bacaKonten`, `bacaDini`, `isiHimbauan`, `kontenBaru` (badge dari `localStorage` `konten_baru`, hilang setelah dialog dibuka); notifikasi dan dialog Himbauan memakai `.notif` setinggi 62dvh |
| `www/js/hitung.js` | logika murni Home/Data/Hitung/Sewa tanpa DOM/SQLite: `hariIni`, `selisih`, `angkaDari`, `rupiah`, `kegiatan` (jatuh tempo/berikutnya), `ringkas`, `usia`, `rataKegiatan`, `esc`; v0.1.21: `tambahHari`, `senin`, `rencana`; v0.1.42: `polaSiklus`; v0.1.47: `halamanPanen`; v0.1.50: `bulanTahun`, `BULAN_PENDEK`; v0.1.54: `sebarKeg`, `sqlKeg`; v0.1.59-61: `bagianSewa`, `sewaSiklus`, `periksaSewa`, `ringkasSewa`, `akhirSewa`, `lamaTeks`, `faseSewa`, `statusSewa` |
| `www/js/keuangan.js` | layar Hitung (isi lama `data.js` v0.1.14): chip lahan, kartu keuangan, donat geser (3 slide), dialog rincian. Hanya siklus `panen` |
| `www/js/lahan.js` | v0.1.54: `tambahLahan(muat)` (Home, tombol +) dan `ubahLahan(l, sid, muat)` (Data, tombol Ubah Lahan): satu form bersama (`bagianSiklus`, `bacaSiklus`, `bacaKeg`); v0.1.60: pilihan Status Lahan (Milik Sendiri / Sewa) & tautan Atur Sewa |
| `www/js/sewa.js` | v0.1.59-61: daftar sewa satu lahan (tombol Sewa di Data), ringkasan 3 ubin, kartu per sewa berstatus, form tambah/ubah dengan pilihan lama cepat & pratinjau biaya per hari, hapus dengan konfirmasi |
| `www/js/csv.js`, `xlsx.js`, `cadangan.js` | v0.1.55-56: `csv.js` murni (`KOLOM`, `bacaCsv`, `periksa`); `xlsx.js` murni (`LEMBAR`, `buatXlsx`, `bacaXlsx`, zip tanpa kompresi + inflate bawaan WebView); `cadangan.js` (`ekspor`, `bagikan`, `impor`) memakai SQLite dan plugin Filesystem/Share lewat `Capacitor.Plugins` |
| `www/js/data.js` | layar Data (v0.1.15-16, kerangka 24-25): chip Semua/per lahan seperti Hitung. Semua = rata-rata per panen (donat geser: kegiatan per masa / usia semai-tanam + daftar, jumlah lahan). Satu lahan = siklus per tampilan lewat panah: hero, ubin luas/usia/fase, bar semai-tanam, jumlah kegiatan & usia tiap masa, status lahan, hari total; tombol Ubah Lahan, Sewa, dan Hapus; 2026-12-20: blok "Gangguan" di rincian siklus yang tampil (`kejadian_gangguan` terbukti, terbaru dulu) |
| `www/js/home.js` | layar Home: query ringkasan, grafik SVG berhalaman, kartu lahan, dialog Semai Selesai / Panen / Kegiatan Selesai / Atur Lama Masa / Lapor Gangguan (`GANGGUAN_BAWAAN` 5 jenis ENUM TiDB, 5 fase API, `keparahan` 1–5); kalender kegiatan berwarna dengan proyeksi ke depan, tambah/ubah/hapus catatan dan jadwal bawaan; memicu `sinkronBeranda()` + `sinkronAntrean()` saat dibuka dan lewat satu listener `online` di `beranda()` 2026-12-20: kartu Himbauan Hama & Urutan Jadwal Budidaya dicabut dari badan Home; `muatKonten()` mengambil `GET /konten-beranda` ke `cache_server` `konten_beranda` (saat Home dibuka dan tarik-segarkan), `polaWeb()`; urutan notifikasi: peringatan dini, kegiatan, sewa, email |
| `test/*.test.mjs` | uji otomatis (`pnpm test`): `api.test.mjs` (8 tes), `sinkron.test.mjs` (12 tes, termasuk `409` -> `kontribusi_status = 2`), `auth.test.mjs`, `hitung.test.mjs`, `db.test.mjs`, `migrasi.test.mjs` + `test/skema_v2.sql` 2026-12-20: `db.test.mjs` menyemai HP v3 (akun dengan `foto_path`, `lahan`, indeks) dan menegaskan migrasi v4 |
| `www/js/config.js` | `API_URL` (`https://mitra-tani-api.vercel.app`), `VERSION_CODE` (`1`), `POLA_AWAL` (nilai contoh sementara bila pengguna belum memilih wilayah) |
| `www/db/00_APK_local_sqlite.sql` | skema SQLite v4 (tanpa `foto_path`; salinan; ubah skema = salin ulang + naikkan `user_version` + tambah ALTER di fungsi `migrasi()` di `db.js`; `keparahan` disamakan `1–5`) |
| `www/assets/logo.svg` | `1.svg` tanpa latar: `<metadata>` C2PA, `<rect>` putih, dan gambar latar 2000x2000 dibuang (alfa asli, 0,9 MB). Margin kosong dipotong lewat CSS |
| `www/assets/hills.png`, `wheat.png` | RGBA, dirender dari `3.svg` tanpa latar (gandum translusen) |
| `www/assets/icons/icon-*.webp` | ikon kotak sudut melengkung, sudut transparan (48-512) |
| `www/assets/icons/apple-splash-*.png` | transparan, logo saja (hanya PWA/web) |
| `resources/icon-rounded.png` | ikon kotak sudut melengkung 1024, sudut transparan (pratinjau/toko/web) |
| `resources/icon-only.png` | ikon iOS 1024, kotak buram (iOS menolak alfa; OS yang membulatkan sudut) |
| `resources/icon-foreground.png`, `icon-background.png` | ikon adaptif Android: logo transparan (zona aman 66%) + latar `#fefdf9` |
| `resources/splash.png` | 2732, transparan, logo saja |

## Dependensi (pnpm v11.0.8)

`npm install` gagal (`TAR_ENTRY_ERROR ENOENT`) dan jaringan sempat timeout (`EAI_AGAIN`); proyek memakai pnpm penuh.
`.npmrc`:

```
node-linker=hoisted
network-concurrency=4
fetch-retries=5
fetch-retry-mintimeout=20000
fetch-retry-maxtimeout=120000
```

Terpasang: `@capacitor/core|cli|android|ios` 7.6.11, `@capacitor-community/sqlite` 7.0.3, `@capacitor/assets` 3.0.5, `@capacitor/filesystem@^7`, `@capacitor/share@^7`. Build script disetujui: `sharp@0.32.6` (`pnpm approve-builds`).

## Lingkungan build Linux (tanpa Android Studio)

Ubuntu 22.04 / Zorin OS. JDK `openjdk-21-jdk` (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64`). Android command-line tools di `~/Android/Sdk` (`ANDROID_HOME=$HOME/Android/Sdk`) dengan `platform-tools`, `platforms;android-35`, `build-tools;35.0.0`. Variabel sudah di `~/.bashrc`. Ini mengatasi `ERR_SDK_NOT_FOUND` dan Java 11 bawaan.

## Alur kerja

Ubah file di `www/` (`index.html`, `css`, `js`, `db`). Dari root proyek (tanpa `cd` ke subfolder, jadi terminal tetap di root):

```
pnpm test
pnpm run sync
android/gradlew -p android assembleDebug
adb devices                      # pastikan status `device`
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell monkey -p id.jtp.app -c android.intent.category.LAUNCHER 1
```

Jika terminal sudah di dalam `android/`, kembali ke root dulu (`cd ..`); error `cd: android: No such file or directory` berarti terminal tidak di root.
Ganti nama di bawah ikon Android: salin `strings.xml` (isi default Capacitor dengan `app_name` dan `title_activity_main` = Sahabat Tani) ke `android/app/src/main/res/values/strings.xml`, atau jalankan perintah di bawah dari root proyek. Lalu `assembleDebug` dan `adb install -r` (perlu build ulang; `sync` saja tidak mengubahnya). Cek: `grep -n app_name android/app/src/main/res/values/strings.xml`:

```
sed -i 's#<string name="app_name">.*</string>#<string name="app_name">Sahabat Tani</string>#; s#<string name="title_activity_main">.*</string>#<string name="title_activity_main">Sahabat Tani</string>#' android/app/src/main/res/values/strings.xml
```

Setelah mengganti berkas di `resources/`: `pnpm run assets` dulu (menimpa ikon/splash `android/` dan, tanpa flag platform, juga `www/assets/icons/` + `manifest.json`), lalu alur di atas.
Perangkat uji: Samsung Galaxy A26, serial `RRCY603EHEV`; Auto Blocker nonaktif, Developer Options + USB Debugging aktif.
Bila `adb devices` kosong (`adb: no devices/emulators found`): colok ulang kabel atau coba port USB lain, buka kunci layar HP, ketuk Izinkan pada pop-up USB Debugging, set mode USB ke Transfer file (MTP), lalu ulangi `adb devices`.

## Aturan teknis (wajib untuk kode baru di `www/`)

1. Tanpa bare npm import di `www/js/` (`import ... from '@capacitor/core'` dilarang). Hanya path relatif (`./db.js`) dan global `window.Capacitor.Plugins.<NamaPlugin>`.

2. `registerPlugin` tidak ada di global WebView tanpa bundler: jangan dipakai.

3. SQLite hanya lewat metode bridge native: `createConnection`, `open`, `isDBOpen`, `query`, `run`, `execute`. Jangan `isConnection` (hanya ada di wrapper JS plugin).

4. Komentar SQL dan `PRAGMA` dibuang saat skema dimuat (plugin memecah di `;`; PRAGMA tidak boleh di dalam transaksi); `user_version = 4` diset setelah skema dibuat (v4 sejak 2026-12-20, `foto_path` dibuang; v3 sejak v0.1.45; sebelumnya 2).

5. Migrasi memeriksa kolom lewat `SELECT ... FROM pragma_table_info(...)` (bukan `PRAGMA user_version`, yang belum teruji lewat `query` plugin), lalu `ALTER TABLE`.

6. Panggilan ke server hanya lewat `www/js/api.js`. Jika `CapacitorHttp` ternyata tidak tersedia di bridge, `fetch` dipakai dan server harus mengizinkan CORS untuk origin `https://localhost` (Android) dan `capacitor://localhost` (iOS), termasuk preflight `OPTIONS`.

7. Tombol di dalam form yang bukan tombol kirim (mata, salin) wajib `type="button"` dan berkelas `ikon`; `modal()` memilih tombol kirim lewat `button:not(.ikon)`. Selektor CSS-nya `body button.ikon` (menang atas `.col button` dan `.modal button`).

## Tema (dari 3.svg)

Latar `#fefdf9`, judul/label `#264c30`, tombol `#659a30`, tautan `#4f842d`, garis input `#d9dedb`. Font sistem (Helvetica Neue/Arial). Dikunci selalu terang (`<meta name="color-scheme" content="light only">` di `www/index.html` dan `:root { color-scheme: light only }` di `www/css/style.css`) agar WebView/sistem tidak menggelapkan warna secara paksa.

## Keputusan

* Lebar kolom form `min(80vw, 360px)` (SVG 54%) agar area ketuk layak di HP. Sejak v0.1.19 `min(86vw, 380px)` karena form berada di dalam kartu.

* Kode pemulihan tidak diganti setelah dipakai (bisa dipakai berulang). Upgrade bila perlu: terbitkan kode baru saat atur ulang.

* Tanpa pembatasan percobaan login (data hanya di perangkat).

* Ikon bawaan Capacitor terganti lewat `cap add` -> `pnpm run assets`; skrip `assets` memakai `--iconBackgroundColor=#fefdf9 --splashBackgroundColor=#fefdf9` (flag dari ingatan, cocokkan dengan `--help`).

* Splash transparan: warna latar datang dari flag di atas. `apple-splash-*.png` hanya PWA; iOS menampilkannya hitam di bagian transparan.

* Password minimal 8 karakter (v0.1.11), satu konstanta `MIN = 8` di `www/js/auth.js` (Daftar, Atur ulang lewat email, Atur ulang lewat kode pemulihan; label "(Min. 8)"). Masuk tidak memeriksa panjang, jadi akun lama berpassword 6-7 karakter tetap bisa masuk. `reset.py` hanya memverifikasi kode (tidak menyimpan password), jadi tidak ikut berubah.

* Gaya teks (v0.1.11): judul, label, placeholder, tombol, dan tautan memakai Huruf Kapital Tiap Kata (kata sambung `dari` tetap kecil, mis. "Kode dari Email"); tanda tanya tetap ("Punya Kode Pemulihan?"). Placeholder email tetap huruf kecil (`nama@email.com`). Pesan galat dan teks info tetap kalimat biasa.

* Form (v0.1.10): setiap kolom punya ikon (kartu = nama, user = username, mail = email, lock = password, key = kode pemulihan, shield = kode email) dan placeholder abu-abu. Layar Atur ulang (lewat email maupun kode pemulihan) punya 2 kolom password: "Password baru" dan "Ulangi password baru" (`p2`); `cekPass()` menolak < 8 karakter (`MIN`, v0.1.11; semula 6) atau tidak sama, sebelum ke server. Kolom baru wajib lewat `field(label, id, placeholder, ikon, ...)` agar tidak ada kolom tanpa ikon/placeholder.

* Gandum (`wheat.png`) dipasang di dasar layar (`bottom: 10vw`) tepat di belakang puncak bukit, bukan lagi di tengah (`top: 53%`), sehingga tidak menimpa form dan tampak tumbuh dari bukit di semua layar. (v0.1.8 salah: halaman lebih tinggi dari layar, jadi gandum ikut ke dasar halaman di bawah lipatan; diperbaiki di v0.1.9.)

* Layar tanpa gulir (v0.1.9): `.screen` setinggi `100dvh`, `html/body` `overflow: hidden`, ukuran logo/judul/input/tombol memakai `clamp()` berbasis `dvh`, bawah disisakan `17vw` untuk bukit. Gulir (`overflow-y: auto` pada `.screen`) hanya jaring pengaman untuk layar sangat pendek atau keyboard terbuka. Diukur di Chromium tanpa gulir pada 360x640, 360x700, 360x780, 412x915 untuk Daftar, Kode pemulihan, Masuk, Lupa password (email), Lupa password (kode pemulihan), Masukkan kode, dan Beranda.

* Ganti nama: teks yang tampil (`appName`, `<title>`, `alt` logo) jadi "Sahabat Tani". Nama di bawah ikon Android berasal dari `android/app/src/main/res/values/strings.xml` (`app_name`, `title_activity_main`) dan tidak otomatis ikut `capacitor.config.json`: edit manual (lihat Alur kerja).

* Lupa password: tombol utama lewat email. Kode pemulihan 12 karakter tetap sebagai tautan cadangan ("Punya kode pemulihan?") karena akun lama tidak punya email dan alur email butuh internet.

* Cocokkan email dengan `profil_pengguna.email` lokal SEBELUM memanggil server; bila tidak cocok, layar berikutnya tetap sama dan server tidak dipanggil (netral). Batas: galat 429/503/jaringan hanya muncul bila email cocok, jadi secara teori membocorkan kecocokan kepada pemegang HP.

* Password baru diperiksa (min. 8) sebelum `/reset/verifikasi` agar kode sekali pakai tidak terbuang; hash lokal diganti hanya setelah server menjawab 200.

* `manifest.json`: `type` dikoreksi ke `image/webp` dan `purpose` ke `any` (ikon bersudut transparan, bukan maskable). Berkas `manifest.json` yang terakhir diunggah masih `image/png` + `any maskable`: `pnpm run assets` menimpanya lagi, jadi koreksi ulang setiap generate, atau hapus karena tidak dipakai native (Backlog 8).

## Keputusan Home (v0.1.12)

* Rangka dari kerangka 4-10: header (logo, nama aplikasi, nama pengguna, avatar) + garis emas; Total Lahan/Total Panen; kartu cuaca; grafik geser (Penghasilan Bersih per Panen, Hasil Panen kg; 6 panen terakhir); daftar kartu lahan (tab KLIK/SELESAI); FAB +; navigasi Data/Home/Hitung. Header dan navigasi tetap, isi menggulir.

* Warna tetap palet login; emas `#f2b933` (dari logo) hanya aksen: garis header, FAB, tab KLIK, tab aktif nav, garis atas dialog. Kontras teks SELESAI memakai `--tua`. Sejak v0.1.18 header dan FAB bergradien (lihat Keputusan Tampilan).

* Foto profil: belum ada plugin berkas, jadi avatar = inisial nama. Ketuk avatar = dialog profil + Keluar (menggantikan tombol Keluar stub). Sejak v0.1.20 dialog itu menampilkan avatar besar dan rincian akun (lihat Keputusan Tampilan).

* Cuaca: kartu ada. v0.1.28: kotak kiri bisa digeser (1/3/6/12/24 jam kedepan, titik penanda), kotak kanan "Cuaca Saat Ini". Dibaca dari `cache_server 'cuaca'`, diisi oleh `sinkron.js` setelah pengguna memilih wilayah (bila belum memilih wilayah, tetap "—"/"Belum ada data").

* Nav Data/Hitung: nonaktif di v0.1.12; aktif sejak v0.1.14 (Data) dan v0.1.15 (Hitung).

* Kegiatan lahan: `kegiatan()` memakai pola dari `sinkron.js` (bila wilayah sudah dipilih) atau cadangan `POLA_AWAL` di `config.js` (nilai contoh sementara). Kartu: jatuh tempo = KLIK (di atas, terlambat N hari bila lewat); tidak ada = SELESAI + kegiatan terakhir + "Berikutnya". Dialog KLIK menyimpan 1 baris `aktivitas_lahan` (tanggal hari ini, pengeluaran). Ketukan ganda aman (UNIQUE diabaikan).

* Tambah Lahan = 2 INSERT (`lahan` lalu `siklus_tanam` dengan `lahan_id = MAX(id)`), gagal di tahap 2 -> lahan dihapus lagi. Tanggal mulai semai: date picker default hari ini, max hari ini. Angka: `angkaDari` ("2.500" = 2500, "2,5" = 2,5; "1.500" dibaca 1500).

* Grafik tanpa pustaka (SVG inline); nilai negatif turun dari garis nol (merah).

## Keputusan Home (v0.1.13, kerangka 11-17)

* Dua dialog baru di `home.js`: `tanam()` (kerangka 11: tanggal tanam -> `status='tanam'`, `fase_aktif='pindah_tanam'`, HSS berganti HST) dan `panen()` (kerangka 16: tanggal panen, hasil kg, hasil Rp -> `status='panen'`, `fase_aktif='panen'`; masuk grafik dan Total Panen). Kerangka 12-15 dan 17 sudah tercakup kode v0.1.12.

* Tonggak `pindah_tanam` (masa semai) dan `panen` (masa tanam) = item biasa di `POLA_AWAL` (hari_target 21 HSS / 90 HST: NILAI CONTOH SEMENTARA). Tidak ditulis ke `aktivitas_lahan` (CHECK jenis hanya 3 kegiatan); hilang dari daftar karena `status` berubah.

* `kegiatan()`: tonggak yang jatuh tempo didahulukan atas kegiatan rutin yang terlewat, supaya lupa mencatat penyiraman tidak menghalangi pindah tanam/panen. Kegiatan yang terlewat tidak dicatat.

* UPDATE memakai `WHERE status = ...`: ketukan ganda tidak berefek. Tanggal: date picker default hari ini, min = awal fase (`ms`/`tt`), max = hari ini. Hasil kg boleh 0 (gagal panen); Rp bilangan bulat.

* Kerangka 17 tidak menampilkan lahan yang sudah dipanen; app TETAP menampilkan kartu KOSONG (satu-satunya jalan lihat lahan itu sampai layar Data ada). Menyembunyikan = filter `l.sid` di `kartu`.

* `kontribusi_uuid` belum dibuat saat panen (kontribusi belum dibangun, Backlog 6).

## Keputusan Data (v0.1.15, kerangka 24-25)

* "Rata-rata" = jumlah kegiatan per siklus PANEN (bukan rupiah); persen donat dari jumlah itu. Usia = hari semai (mulai semai -> tanam) dan hari tanam (tanam -> panen).

* Kartu lahan memakai siklus terbaru lahan itu. "Usia Tanam" = HSS (semai) / HST (tanam) / "Sudah Panen"; "Hari Total (Panen)" = "—" sampai panen. Fase Tumbuhan = `fase_aktif` apa adanya (belum ada banner fase, jadi tetap "Pindah Tanam" selama tanam).

* Ubah/Hapus lahan (v0.1.23): hanya di tampilan satu lahan. Ubah = nama dan luas (`UPDATE lahan`); data siklus (tanggal semai, bibit) bisa diubah lewat form rinci v0.1.54. Hapus = dialog konfirmasi (tombol merah), lalu satu transaksi `exec` yang menghapus `sewa_lahan`, `jadwal_ubah`, `jadwal_hapus`, `rencana_kegiatan`, `kejadian_gangguan`, `aktivitas_lahan`, `siklus_tanam`, lalu `lahan` secara eksplisit (tidak bergantung pada CASCADE/`PRAGMA foreign_keys` di plugin). Riwayat panen lahan itu ikut hilang, jadi Hitung dan grafik Home berubah. Pilihan chip kembali ke Semua bila lahan terpilih dihapus.

* Riwayat gangguan (2026-12-20): tampilan satu lahan memuat blok "Gangguan" per siklus yang tampil (ikut panah siklus). Sumber `kejadian_gangguan` milik akun yang masuk, hanya `terbukti = 1` (jawaban "Tidak" pada peringatan dini tidak dihitung), urut `tanggal_kejadian` terbaru dulu. Baris = jenis dan fase di kiri, `tgl()` (DD/MM/YY, tanggal asli di HP, bukan yang dibulatkan) dan `keparahan/5` di kanan; tanpa laporan = "Jumlah Gangguan: 0 kali". Label 5 jenis ada di `JG` dalam `data.js` (`nm()` tidak memuatnya). Tampilan Semua tidak berubah. Dimuat bersama data lain (`shortcut:` semua laporan akun ke memori, agregasi di SQL bila ribuan).

## Keputusan Hitung (v0.1.14, kerangka 18-23; dulu disebut Data)

* Layar Data = tab Data di navigasi (Home <-> Data lewat `ke()`; Hitung aktif sejak v0.1.15). Header, profil, navigasi dan dialog dipakai bersama lewat `ui.js` (`rangka`/`pasang`/`modal`); `data.js` tidak mengimpor `home.js` (tanpa impor melingkar, navigasi lewat callback `{ keluar, home }`).

* Kerangka tidak menunjukkan cara pindah Semua <-> Lahan 1: dibuat deretan chip (Semua + tiap lahan) di atas kartu. Pilihan lahan tidak disimpan.

* Hanya siklus `panen` dihitung (kotor/bersih baru ada setelah panen, biar total dan bersih konsisten). Siklus berjalan tidak ikut; pengeluarannya tampil di Home. Data kosong = "Belum ada panen".

* Semua lahan (kerangka 18): rata-rata per panen (jumlah / n); "Penghasilan Bersih" = TOTAL (sesuai kerangka, baris itu tanpa "rata-rata"). Harga/kg = total kotor / total kg. Satu lahan (21): satu panen per tampilan lewat panah navigasi (sejak v0.1.50).

* Biaya bibit masuk masa semai (baris "Bibit" di rincian, tambahan dari kerangka) supaya semai + tanam = total pengeluaran = rumus file SQL.

* Rincian Klik: semua lahan = rata-rata per jenis kegiatan (19, 20); satu lahan = daftar tiap kegiatan `DD/MM/YY : Rp` (22, 23). Tombol "Kembali".

* Donat: 3 slide geser (Pembagian Penghasilan Kotor [Bersih/Semai/Tanam/Sewa], Pengeluaran Masa Semai, Pengeluaran Masa Tanam). Rugi (bersih < 0): irisan Bersih dibuang, judul "Pembagian Pengeluaran (Rugi)". Legenda di bawah donat, bukan label di sekitar donat (label saling tumpuk pada irisan kecil). Warna: hijau, emas, tua, hijau muda.

* Pengaturan angka: `ringkas()`, `rp()`, `tgl()` di `hitung.js` (diuji di `test/hitung.test.mjs`).

## Keputusan Tampilan (v0.1.18-v0.1.25)

Semua gerak hanya `transform`/`opacity` dan mati lewat aturan `prefers-reduced-motion` yang sudah ada. Semua perubahan CSS ada di akhir `www/css/style.css`.

* Header (v0.1.18): `.top` bergradien hijau tua ke hijau dengan sorot emas yang bergerak pelan (`hanyut`), sudut bawah melengkung 22px, garis emas tetap. Avatar emas bercincin putih dan emas. `overflow: hidden` dipakai untuk memotong sorot, jadi cincin avatar bisa terpotong bila padding bawah terlalu kecil (sekarang 12px).

* Chip Semua/lahan (Data, Hitung): putih berbayangan; aktif bergradien dengan garis emas di bawah dan animasi `kenyal`. `.chips` diberi padding dan margin negatif supaya bayangan tidak terpotong oleh `overflow-x: auto`.

* FAB Tambah Lahan: gradien emas, cincin denyut (`denyut`), ikon + berputar saat ditekan.

* Dialog (Tambah Lahan, Profil, Rincian): judul `.modal h2` jadi band hero gradien dengan garis emas; isi masuk berjenjang; latar `.scrim` bergradien; kolom input bersinar hijau saat fokus (berlaku juga di layar masuk); tombol bergradien.

* Layar masuk (v0.1.19; Masuk, Daftar, Lupa Password, Atur Ulang, Kode Pemulihan): judul `h1` jadi band hero, lalu info/kode dan form digabung menjadi satu kartu putih. Tiga elemen itu terpisah di HTML dan hanya disambung oleh CSS, jadi di layar yang punya teks info, sisi kartu bisa tampak berbeda tipis di sambungannya. Logo mengapung, gandum bergoyang, elemen masuk berjenjang, latar punya sorot emas dan hijau tipis. Kartu menambah tinggi, jadi aturan tanpa gulir v0.1.9 belum tentu masih berlaku di layar pendek (pengaman gulir `.screen` tetap ada).

* Logo header (v0.1.20): memakai `assets/logo.svg`, path yang sama dengan layar masuk (`logo` di `ui.js` dan `rangka()` sudah memakai path itu). Kotak putih dari v0.1.18 dihapus; logo transparan dengan halo putih (`drop-shadow`) agar terbaca di atas gradien, tinggi 46px. Bila halo tampak seperti garis tepi, kembalikan header ke latar terang.

* Profil (v0.1.20): dialog menampilkan avatar besar berinisial dan rincian: Username, Email, Tanggal Daftar, Total Lahan (jumlah dan luas m²), Siklus Aktif, Panen Selesai, Total Hasil Panen (kg), Penghasilan Bersih (hasil - bibit - kegiatan - sewa, hanya siklus panen, sama dengan `ringkas()`). Query dijalankan saat avatar diketuk, di dalam `pasang()` (`ui.js`), jadi `home.js`, `data.js`, dan `keuangan.js` tidak berubah. Tombol Keluar merah lewat `.modal:has(.pf-av)`; butuh WebView Android 105 ke atas, di bawah itu tombolnya tetap hijau. Wilayah dan status kontribusi tidak ditampilkan karena belum ada isiannya di app. Foto asli tetap belum ada (Backlog 3).

* Kalender kegiatan (v0.1.21): kartu di Home tepat di bawah grafik. Strip satu pekan (Senin-Minggu), tombol panah ganti pekan, hari terpilih bergradien dengan animasi `kenyal`, hari ini bercincin emas, titik emas di bawah hari yang punya catatan. Sejak v0.1.23 hari ke depan bisa dipilih sampai `batas` = hari ini + 6 hari atau tanggal rencana terjauh. Hari ke depan menampilkan rencana dari `POLA_AWAL` (NILAI CONTOH SEMENTARA) lewat `rencana()` di `hitung.js`: kegiatan masa berjalan yang belum tercatat, jatuh pada awal masa + `hari_target`. Yang sudah lewat jatuh tempo dan belum dicatat ditaruh di hari ini dengan label "Terlambat N hari" (sama dengan kartu Home). Sejak v0.1.26 masa tanam ikut diproyeksikan (lihat Keputusan Kalender). Titik emas penuh = ada catatan, cincin emas = hanya rencana. Isi hari terpilih: tiap baris `aktivitas_lahan` (jenis, lahan, pengeluaran) dan tonggak dari `siklus_tanam` (Mulai Semai, Pindah Tanam, Panen) lewat satu query `UNION ALL`. Pindah pekan memilih hari yang sama di pekan itu (atau hari terjauh yang bisa dipilih bila lewat). Pilihan hari hanya di memori (kembali ke hari ini saat app dibuka). Seluruh catatan dimuat ke memori (`shortcut`, batasi di SQL bila ribuan baris). `.kal` wajib `flex: none` (sama seperti `.data`: tanpa itu `overflow: hidden` membuat kartu menyusut jadi sepotong di dalam `main`, terlihat di A26 pada v0.1.21). Setelah simpan dialog, Home memakai kelas `.ulang` yang mematikan animasi sampai berpindah tab, termasuk animasi kalender.

* Header (v0.1.25): "Sahabat" putih tebal 20px + "Tani" emas (`<span>`), bayangan teks agar terbaca di gradien, masuk dengan `naik`; nama pengguna tebal dengan bayangan tipis.

* Profil (v0.1.25): avatar masuk `naik` lalu mengambang pelan (`apung`); Ubah Profil dan Ubah Password = dua tombol pil sebaris (`.pf-aksi`) berikon user/kunci; celah sebelum Keluar dihapus (`.err` tanpa tinggi minimal di dialog profil). Tautan Hapus di dialog ubah berwarna merah. Foto asli tetap belum ada (Backlog 3).

## Keputusan Ubah/Hapus Data (v0.1.24)

* Kalender Home = pintu ubah semua catatan. Ketuk catatan (bukan rencana) -> dialog ubah; query kalender kini membawa `id` (aktivitas) atau `siklus_tanam.id` (tonggak). `data-k` = `a` (baris `aktivitas_lahan`) | `s` (tonggak siklus).

* Kegiatan: ubah tanggal (dalam rentang masanya, max hari ini) dan pengeluaran; Hapus = permanen, pengeluaran ikut hilang dari hitungan.

* Mulai Semai: ubah tanggal, kg bibit, harga bibit; tanpa Hapus (hapus lahan lewat Data). Pindah Tanam: ubah tanggal; Hapus (hanya saat status `tanam`) = kembali ke `semai`, kegiatan masa tanam ikut dihapus. Panen: ubah tanggal, kg, Rp; Hapus = kembali ke `tanam`, hasil dikosongkan (gagal bila lahan sudah punya siklus aktif lain: indeks `uq_siklus_aktif`; belum mungkin selama belum ada tanam ulang).

* Hapus selalu lewat dialog konfirmasi (tombol merah, kelas `hps`). `exec` multi-pernyataan dalam transaksi; id di SQL = angka dari SQLite.

* Profil (ui.js): Ubah Profil (nama, email, username; akun lama tanpa email bisa mengisi di sini) dan Ubah Password (password lama diverifikasi, lalu `cekPass`). Layar aktif dimuat ulang agar nama di header ikut baru.

* Batas: tanggal tonggak hanya dibatasi satu sama lain, bukan terhadap tanggal kegiatan (menggeser tanggal tanam bisa membuat kegiatan jatuh di luar masanya). Catatan kalender berupa `div` (belum bisa dioperasikan keyboard). Jadwal (`POLA_AWAL`) bukan data pengguna, tidak diubah di app (sejak v0.1.41 tanggalnya bisa digeser per siklus, sejak v0.1.42 jadwal rutin bisa dihapus per siklus; `POLA_AWAL` tetap tidak berubah).

## Keputusan Tambah Kegiatan (v0.1.31, menggantikan v0.1.30)

* Tombol "Tambah Kegiatan" tampil di semua tanggal (selama ada lahan dengan siklus aktif).

* Tanggal sampai hari ini = sudah dikerjakan: masuk `aktivitas_lahan` dengan pengeluaran. Tanggal depan = rencana: masuk tabel `rencana_kegiatan` (tanpa biaya).

* Tambahan memakai `urutan_ke` mulai 101 (label "tambahan"), tidak menandai jadwal `POLA_AWAL` selesai. Catatan lama buatan v0.1.30 tetap memakai nomor lamanya.

* Rencana yang terlewat pindah ke hari ini ("Terlambat N hari"). Ketuk saat jatuh tempo = isi pengeluaran, Selesai (tercatat tanggal hari ini). Ketuk rencana depan = ubah tanggal. Keduanya bisa dihapus.

* `rencana_kegiatan` dibuat di `db.js` (`CREATE TABLE IF NOT EXISTS`, berlaku untuk HP baru dan lama), tidak ada di `00_APK_local_sqlite.sql`; `user_version` tetap 3.

* Belum: jenis kegiatan bebas (hanya penyiraman/penyemprotan/pemupukan), pengulangan, pengingat, rencana tampil di kartu lahan.

## Keputusan Kalender (v0.1.26)

* Panah pekan tanpa batas ke depan dan belakang; hari tanpa data = "Belum ada rencana kegiatan". Tombol emas "Hari Ini" muncul bila hari terpilih bukan hari ini.

* `rencana()`: saat siklus masih semai, kegiatan masa tanam (termasuk Panen) diproyeksikan dengan anggapan pindah tanam tepat jadwalnya (awal semai + `hari_target` pindah_tanam), atau hari ini bila sudah lewat. Proyeksi tidak memberi label "Terlambat". Setelah siklus masuk masa tanam, jadwal dihitung dari tanggal tanam nyata. Proyeksi memakai `POLA_AWAL` (NILAI CONTOH SEMENTARA). Jadwal berhenti di tonggak panen; sesudahnya kosong sampai ada tanam ulang.

## Keputusan Kalender Berwarna dan Hapus Jadwal (v0.1.42)

* Warna kalender (titik hari dan garis kiri catatan): hijau = sudah selesai, kuning = rencana/belum dikerjakan, merah = terlambat. Prioritas titik satu hari: merah (ada entri `telat`), lalu kuning (ada rencana), lalu hijau. Titik merah sekarang juga muncul di hari ini bila ada kegiatan terlambat (sebelumnya hanya di tanggal jadwal asalnya).

* Garis kiri catatan memakai warna status, bukan warna per jenis kegiatan (jenis tetap terbaca dari judul baris). Kelas baris: `rcn` (rencana), `tlt` (terlambat).

* Hapus jadwal bawaan: ketuk jadwal rutin (bukan tonggak) di kalender -> dialog punya tautan Hapus + konfirmasi. Disimpan di tabel `jadwal_hapus (siklus_id, jenis, masa, urutan_ke)` (dibuat di `db.js`). Berlaku per siklus; `polaSiklus` membuang kuncinya sehingga hilang dari kalender dan kartu lahan. Baris `jadwal_ubah` jadwal itu ikut dihapus. Kegiatan yang sudah dicatat tidak terhapus.

* Pindah Tanam dan Panen TIDAK bisa dihapus (penentu pergantian masa dan proyeksi); hanya tanggalnya yang bisa digeser (v0.1.41). Jadwal proyeksi masa tanam saat siklus masih semai belum bisa diketuk, jadi belum bisa dihapus sampai masuk masa tanam.

* Hapus lahan dan batal Pindah Tanam ikut membersihkan `jadwal_hapus`. Tidak ada tombol pulihkan.

* `tools/dummy.js` kini juga membersihkan `jadwal_ubah` dan `jadwal_hapus` milik lahan demo.

## Keputusan Tombol Ikon (v0.1.43)

* Kode pemulihan: ikon salin di sebelah kode. Ketuk = tersalin, notifikasi "Kode Tersalin" (`toast`, 2,2 detik), ikon jadi centang hijau dengan animasi, kembali ke ikon salin setelah 2 detik. Gagal = notifikasi "Gagal Menyalin, Catat Manual", ikon tetap. Salin lewat `navigator.clipboard`, cadangan `document.execCommand('copy')`; tanpa plugin (aturan teknis 1).

* Semua kolom `type="password"` yang dibuat `field()` otomatis punya ikon mata (Masuk, Daftar, Atur Ulang lewat email dan kode, Ubah Password). Ketuk = tampil/sembunyi; ikon berganti mata <-> mata dicoret, `aria-label` ikut berganti, keyboard tidak menutup (`mousedown` dicegah). Kolom password diberi `autocapitalize="off"`.

* Satu pendengar klik di `ui.js` (delegasi) melayani semua tombol `.ikon`; salinan membaca `data-k` pada tombol.

* `modal()` memilih tombol kirim lewat `button:not(.ikon)` (tombol mata kini ada di dalam form dialog Ubah Password).

## Keputusan Tata Letak Layar Masuk (v0.1.44)

* Tautan di bawah tombol (Lupa Password?, Punya Kode Pemulihan?, Kembali, Kirim Ulang Kode) naik sekitar 10px (`.col .err + a { margin-top: 0 }`) dan jarak bawah kartu 12px -> 26px (`.col form:has(a)`), sehingga tautan berada di tengah ruang antara tombol dan tepi kartu. Ruang pesan galat tetap dicadangkan supaya tata letak tidak melompat.

* Tombol Daftar turun sekitar 9px dan jarak bawah kartu 12px -> 3px (`.col form:has(#n)`), jadi jarak ke kolom Password sama dengan jarak ke tepi bawah kartu. Tinggi kartu Daftar praktis tetap. Angka dihitung dari tangkapan layar A26 (360 dp), bukan diukur di HP.

## Keputusan Banyak Akun (v0.1.45)

* Skema v3: `profil_pengguna.id` bukan lagi `CHECK (id = 1)`; `username` unik tanpa beda huruf (`COLLATE NOCASE`); `email` unik (indeks `uq_pengguna_email`); kolom baru `tanggal_daftar` ('YYYY-MM-DD', NULL = akun lama). `lahan.pengguna_id` (pemilik); siklus, kegiatan, jadwal ikut lewat lahan, jadi hanya daftar lahan/siklus yang disaring per akun.

* Migrasi HP lama (`migrasi()` di `db.js`): tabel profil dibangun ulang (SQLite tak bisa membuang CHECK), lahan lama diberikan ke akun lama, indeks dibuat. Dideteksi lewat ada/tidaknya kolom `tanggal_daftar`. Diuji di `test/migrasi.test.mjs` memakai `test/skema_v2.sql` (skema sebelum banyak akun).

* Akun yang sedang masuk = `sesi.uid` (diekspor `db.js`), disimpan juga di `localStorage` kunci `uid` bersama `sesi`. Semua query data memakai `sesi.uid`. Sesi lama tanpa `uid` -> masuk ulang sekali.

* Layar Masuk: tautan "Buat Akun Baru? Daftar"; layar Daftar: tautan "Kembali" ke Masuk, hanya tampil bila tabel `profil_pengguna` sudah berisi akun (dicek di database saat layar dibuka, jadi sisa database setelah pasang ulang juga dihitung; HP tanpa akun langsung ke Daftar tanpa Kembali). Daftar menolak username/email yang sudah dipakai (`bentrok()` di `db.js`, juga dipakai Ubah Profil).

* Lupa Password lewat email: email dicocokkan ke akun pemiliknya, sandi yang diganti milik akun itu. Lupa Password lewat Kode Pemulihan: ditambah kolom Username (kode saja tidak menunjuk akun; hash PBKDF2 tiap akun terlalu lambat bila dicoba satu-satu). Galat sengaja umum: "Username atau kode pemulihan salah".

* Profil: "Penghasilan Kotor" diganti "Tanggal Daftar" (DD/MM/YY; "—" untuk akun lama). Angka profil (lahan, siklus, panen, hasil, bersih) hanya milik akun itu.

* Data tiap akun terpisah di aplikasi saja: satu berkas SQLite tanpa enkripsi (SQLCipher menyusul di tahap akhir), jadi ini pemisahan antarpengguna, bukan jaminan kerahasiaan. Belum ada hapus akun.

* `tools/dummy.js` memberi lahan demo ke akun yang sedang masuk (`localStorage.uid`).

## Keputusan Grafik Panen Berhalaman (v0.1.47)

* Home memuat SEMUA panen akun (urut lama -> baru, tanpa `LIMIT`) dan memotongnya di JS lewat `halamanPanen(panen, hal, 6)`: halaman 0 = 6 panen terbaru, 1 = 6 sebelumnya, dst. Halaman terlama tetap penuh 6 batang: ia menumpang sebagian halaman sebelumnya (mis. 14 panen: 9-14, 3-8, 1-6; sejak v0.1.48).

* Dua grafik (Penghasilan Bersih Rp dan Hasil Panen kg) berbagi halaman yang sama. Bila panen lebih dari 6, muncul baris panah di atas grafik dengan rentang bulan + tahun penuh (mis. "Mar 2026 – Des 2026", satu bulan saja bila sama) dan keterangan "Panen ke-9 sampai 14 dari 14"; panah kiri = lebih lama, kanan = lebih baru, dinonaktifkan di ujungnya. Sampai 6 panen tampilannya sama seperti sebelumnya.

* Label batang kini "Bln YY" (mis. "Mei 26") supaya panen beda tahun terbedakan. Pindah halaman hanya menggambar ulang kartu grafik, dan slide yang sedang dilihat (Rp/kg) dipertahankan. Halaman kembali ke terbaru tiap tab Home dibuka (`tampil(false)`); muat ulang setelah simpan (`tampil(true)`) mempertahankannya.

* Pilihan tahun/bulan langsung belum ada; hanya geser per 6 panen.

* Profil: baris Tanggal Daftar dipindah tepat di bawah Email (kelompok info akun), di atas angka lahan/panen.

## Keputusan Navigasi Panen di Data dan Hitung (v0.1.50, menggantikan chip periode v0.1.49)

* Chip tahun/bulan dihapus (`per`, `periode`, `pilihPeriode` di `ui.js`; `dalamPeriode`, `labelPeriode` di `hitung.js`). Gantinya `navigasi(judul, lama, baru)` di `ui.js` (panah kiri = lebih lama, `data-g="1"`), dipakai Data dan Hitung; judul diberi `bulanTahun(tanggal_panen)` ("Apr 2026").

* Data, satu lahan: satu siklus per tampilan, terbaru dulu. Judul "Siklus ke-N dari M · Apr 2026"; siklus yang belum panen "Siklus ke-N dari M · Berjalan". Panah muncul bila lahan punya lebih dari satu siklus. Semua lahan: rata-rata seluruh panen, tanpa panah.

* Hitung, satu lahan: satu panen per tampilan (`nomor`, 0 = terbaru; panen diurut `tanggal_panen, id`), judul "Panen ke-N dari M · Apr 2026". Angka, donat, dan rincian Klik memakai panen itu saja (sebelumnya jumlah semua panen lahan). Semua lahan: rata-rata seluruh panen, tanpa panah. Pilih lahan lain = kembali ke yang terbaru.

* Pilihan siklus/panen tidak disimpan (kembali ke terbaru tiap layar dibuka).

* Tampilan (v0.1.51): `navigasi(judul, sub, lama, baru, aktif)` = strip pucat `.nav-s` di puncak kartu: panah bulat bergradien (nonaktif = putih berbingkai), judul "Siklus/Panen ke-N dari M" + pil `.nav-p` berisi "Bln Tahun" (siklus berjalan: pil emas "Berjalan"). Tinggi strip tetap, tidak melompat. Ketuk panah: isi kartu meluncur dari sisi data yang dituju (`#kartu[data-sl]` = `l` bila lebih lama, `r` bila lebih baru; `dariKiri`/`dariKanan`, hanya transform/opacity), strip diam, rincian tidak berjenjang. Render lain (ganti chip lahan, buka layar) tetap animasi masuk biasa.

## Keputusan Tambah/Ubah Lahan Rinci (v0.1.54)

* Tambah Lahan (tombol +): nama, luas, Tahap Sekarang (Masih Semai / Sudah Tanam), tanggal mulai semai (boleh lampau), tanggal tanam (tahap tanam), bibit kg + harga, Lama Masa (semai atau tanam, bawaan dari `POLA_AWAL`; sama dengan bawaan disimpan NULL), lalu kegiatan yang sudah dilakukan: per masa dan jenis (penyiraman, pemupukan, penyemprotan) JUMLAH KALI + HARGA TOTAL. Hanya masa yang sudah berjalan yang tampil. Siklus langsung tersimpan berstatus semai/tanam, jadi Home menampilkan sisa jadwal dan keterlambatan sesuai tanggal sebenarnya. Belum ada tahap "sudah panen" di form tambah (catat lewat Panen di Home).

* Ubah Lahan (Data, siklus yang sedang tampil): nama, luas, lalu data siklus itu: mulai semai (tidak boleh mundur melewati panen sebelumnya), pindah ke tanam (hanya bila masih semai), tanggal tanam, tanggal panen + hasil kg/Rp (siklus panen), bibit, harga, lama masa. Kegiatan yang lupa dicatat ditambahkan di bagian bawah: label menunjukkan jumlah yang SUDAH ada ("Kali, Sudah 2"); isian = tambahan, kegiatan lama tidak diubah/hapus (ubah/hapus satuan lewat kalender). Lahan tanpa siklus hanya nama + luas.

* Kegiatan tambahan dibagi rata: tanggal tersebar rata sepanjang masanya (semai: mulai semai sampai tanam atau hari ini; tanam: tanam sampai panen atau hari ini), total harga dibagi rata (sisa ke yang terakhir; `sebarKeg`/`sqlKeg` di `hitung.js`). `urutan_ke` lanjut dari yang ada (<= 100) sehingga jadwal rutin yang sama ikut tercentang, tidak muncul "terlambat". Batas 0-60 kali per jenis; harga tanpa jumlah kali ditolak.

* Penyimpanan: Tambah = `INSERT lahan` + `INSERT siklus` + satu `exec` transaksi untuk semua kegiatan; bila gagal, lahan/siklus yang baru dibuang. Ubah = `UPDATE lahan`, `UPDATE siklus`, `exec` kegiatan (bukan satu transaksi). Dialog lama (`tambah()` di `home.js`, `ubah()` di `data.js`) dihapus.

## Keputusan Ekspor/Impor Data (v0.1.55, format diganti v0.1.56)

* Tombol Ekspor Data dan Impor Data di dialog profil (ketuk avatar). Berkas `sahabat-tani-YYYY-MM-DD.xlsx`.

* v0.1.56: ekspor dari CSV ke **Excel .xlsx** karena CSV tidak bisa memuat warna/tata letak dan terbuka sebagai satu kolom di Excel berlokal Indonesia (pemisah titik koma). Lembar: Petunjuk (kuning), Lahan, Siklus, Kegiatan, Rencana, Jadwal Diubah, Jadwal Dihapus, Sewa (hijau). Gaya sesuai palet: header #264C30 + garis bawah emas #F2B933, baris selang-seling #EEF3E8, garis #D9DEDB, teks #264C30, Arial; tanggal dd/mm/yyyy (nomor seri Excel), rupiah `#,##0`, judul beku + filter, tanpa garis kisi. Kolom turunan "Lahan" di Siklus hanya tampilan. Definisi kolom di satu tempat: `LEMBAR` (`xlsx.js`).

* Isi: HANYA data lahan milik akun yang sedang masuk. Tidak ikut: `profil_pengguna` (username, hash password, kode pemulihan, email, nama, foto), `cache_server`, `kejadian_gangguan` (belum ikut ekspor/impor), `kontribusi_*`.

* Ekspor: tulis ke cache lewat `Filesystem.writeFile` (base64), lalu `Share.share({files:[uri]})`. Plugin lewat `window.Capacitor.Plugins` (tanpa import npm). Memakai `@capacitor/filesystem@^7` dan `@capacitor/share@^7`.

* Impor: `<input type="file">` lalu `arrayBuffer()`; "PK" = .xlsx (dibaca per lembar berdasarkan nama lembar dan judul kolom; nomor seri tanggal Excel dikonversi; sharedStrings/inlineStr didukung, jadi berkas yang disimpan ulang di Excel/Sheets tetap terbaca), selain itu CSV (kolom `KOLOM` di `csv.js`, koma atau titik koma; berkas v0.1.55 tetap bisa diimpor). Semua baris diperiksa dulu (`periksa`: kolom, tanggal, status/fase, satu siklus berjalan per lahan, kegiatan ganda, batas 50.000 baris dan 5 MB) sebelum menyentuh database; pesan galat memuat lembar dan nomor baris.

* Impor MENAMBAHKAN data ke akun yang sedang masuk dengan id baru; data yang sudah ada tidak diubah. Berkas yang sama diimpor dua kali menggandakan data (peringatan ada di dialog). Nama lahan lewat parameter (`run`), sisanya satu transaksi `exec`; bila gagal, lahan yang baru dibuat dibuang.

* Pindah perangkat: pasang app, daftar akun baru (akun TIDAK ikut), masuk, Impor Data.

* Dialog lahan rinci (v0.1.56): tiap jenis kegiatan satu baris (judul + "Sudah N kali", lalu kolom Kali dan Harga Total); `.dua` memakai `minmax(0, ...)` + `min-width: 0` supaya kolom harga tidak terdorong keluar dialog; bagian tahap muncul dengan animasi `bukaBagian`.

## Keputusan Sewa Lahan dan Lama Masa (v0.1.59)

* Tabel `sewa_lahan(id, lahan_id, tanggal_mulai, tanggal_selesai, biaya)`, dibuat di `db.js` (`IF NOT EXISTS`, jadi HP lama ikut). Satu lahan boleh punya banyak sewa, boleh saling tumpang-tindih (bagiannya dijumlahkan). Dihapus eksplisit bersama lahan (`data.js`), ikut ekspor/impor.

* Pembagian: biaya sewa dibagi rata per hari sewa (hari mulai dan selesai ikut); satu siklus menanggung hari yang tumpang-tindih dengan [mulai semai, tanggal panen] (kedua ujung ikut). `bagianSewa` dan `sewaSiklus` di `hitung.js`, dibulatkan per sewa per siklus, jadi jumlah semua bagian bisa selisih beberapa rupiah dari biaya total. Sewa yang melebihi satu siklus otomatis terbagi ke siklus-siklusnya; siklus yang belum panen tidak menanggung apa pun (bagian sewa baru muncul setelah panen, seperti biaya lain di Hitung).

* Sewa dihitung di Hitung sebagai baris sendiri "Pengeluaran Sewa Lahan" (tombol Klik = rincian per sewa), ikut Total Pengeluaran dan mengurangi Penghasilan Bersih, dan jadi irisan "Sewa" di donat pertama. `ringkas()` mengembalikan `sewa` (S boleh tanpa `sewa` = 0). Penghasilan bersih yang sama dipakai konsisten di Home (grafik dan kartu lahan kosong) dan dialog Profil; bersih SQL dikurangi `sewaSiklus` di JS.

* Status lahan (v0.1.60): tidak ada kolom kepemilikan; lahan tanpa baris sewa = Milik Sendiri, lahan dengan satu sewa atau lebih = Sewa (diturunkan, jadi tidak perlu migrasi dan tidak mengubah format cadangan). Tambah Lahan punya pilihan Status Lahan; "Sewa" memunculkan kolom mulai/selesai/biaya yang menjadi sewa pertama (bertambah dalam satu proses dengan lahan, dibatalkan bila gagal). Ubah Lahan punya tautan "Atur Sewa" (atau "Lahan Ini Sewa? Tambah Sewa") ke dialog daftar sewa; Data menampilkan baris Status Lahan. Sewa berbiaya 0 diperbolehkan (pinjam gratis, bagi hasil dicatat di luar app). Satu lahan bisa berganti keadaan (milik, lalu sewa, lalu milik lagi) dengan menambah atau menghapus sewa berentang tanggal. Validasi isian sewa: `periksaSewa` di `hitung.js` (diuji), dipakai Tambah Lahan dan dialog Sewa.

* Bantuan dan tampilan (v0.1.61): dialog Sewa memuat tiga ubin (Status, Total Sewa, Masuk Hitung) dan satu kartu per sewa (tanggal, lama dalam hari dan perkiraan bulan/tahun, biaya per hari, keadaan: Berjalan sisa N hari / Mulai N hari lagi / Berakhir tanggal; garis warna hijau, emas, abu). "Masuk Hitung" = bagian sewa yang jatuh pada siklus yang sudah dipanen; selisihnya dengan Total adalah masa di luar panen (belum dihitung) dan dijelaskan di catatan dialog. Form sewa (Tambah Lahan dan dialog Sewa) punya pilihan lama cepat (6 bulan, 1, 2, 3 tahun; `akhirSewa`, tanggal selesai = sehari sebelum tanggal yang sama bulan ke-n, 29-31 dipangkas ke akhir bulan) dan pratinjau langsung "Lama sewa ... · sekitar Rp ... per hari" (`ringkasSewa`, `lamaTeks`; merah bila selesai sebelum mulai), serta contoh pengisian biaya total. Toast setelah simpan/hapus. Baris Status Lahan di Data memakai `statusSewa` (yang berjalan didahulukan, lalu yang akan mulai terdekat, lalu yang terakhir berakhir). Di Hitung, baris Pengeluaran Sewa Lahan hanya muncul bila ada sewa pada lahan yang dilihat (lahan milik sendiri tidak diberi baris Rp 0); rinciannya menunjukkan "N dari M hari sewa" per sewa dan catatan cara bagi.

* Input: layar Data, satu lahan, tombol Sewa. Mulai dan selesai sewa 2000-01-01 sampai 2099-12-31, selesai tidak boleh sebelum mulai, biaya bulat rupiah.

* Cadangan: kolom baru di ujung `KOLOM` (`tanggal_mulai`, `tanggal_selesai`, `biaya`), lembar Excel "Sewa" di akhir. Berkas lama (21 kolom, v0.1.55-58) tetap bisa diimpor. Hitungan "kegiatan" pada pesan impor ikut menjumlah sewa.

* Lama masa boleh dipersingkat: Home, tombol di kartu lahan kini "Atur" (semula "Perpanjang"), isi 1-365 hari; Tambah/Ubah Lahan juga 1-365 (semula minimum = bawaan pola). Kegiatan rutin yang targetnya lebih dari lama masa baru tidak dibuang: di kalender rencana, kegiatan semai bertarget lewat tanggal pindah tanam tetap tampil di tanggalnya.

* Rata-rata Semua lahan: Data dan Hitung menampilkan "N Panen · M Lahan", baris Jumlah Lahan, dan rata-rata per lahan (Data: panen per lahan; Hitung: bersih dan hasil panen per lahan = total semua panen dibagi jumlah lahan).

## Keputusan email

* Kolom `email TEXT NULL` dengan CHECK (5-254 karakter, pola `%_@_%.__%`); NULL dipertahankan karena akun lama tidak punya email dan SQLite tidak bisa `ADD COLUMN ... NOT NULL` tanpa default. Form Daftar mewajibkan email; disimpan huruf kecil.

* Email adalah data pribadi: TIDAK ikut kontribusi/gangguan ke server (aturan di akhir file SQL diperbarui).

* Rancangan alur reset lewat email (sudah dibangun di app sejak v0.1.7): HP minta server mengirim kode 6 digit ke email tersimpan, HP memverifikasi kode ke server, lalu mengganti hash password lokal. Server tidak menyimpan password dan tidak menyimpan email asli (hanya HMAC).

* Penyedia email di server (`reset.py`, aktif & terkonfirmasi 2026-12-15): pengiriman utama lewat **SMTP Gmail** (`smtplib.SMTP_SSL` port 465 dengan `SMTP_USER` + `SMTP_PASS` App Password), dan **SendPulse** tetap sebagai cadangan otomatis bila `SMTP_*` kosong. API berjalan di Vercel (`https://mitra-tani-api.vercel.app`); tabel `reset_kode` dan `reset_batas` sudah menyatu dalam `01_TiDB_instance1_web.sql` dan aktif di TiDB instance 1. Template email dirancang adaptif untuk mode terang dan gelap Gmail (`gelap1`) serta menyediakan tautan salin cepat `salin.html#KODE` di web (`WEB_URL`).

* Layar Masukkan Kode (v0.1.57): **Kirim Ulang Kode** langsung memanggil `/reset/kirim` (tanpa kembali ke layar email), lalu terkunci 60 detik dengan tulisan "Kirim Ulang Kode (45 dtk)" (`JEDA`, `terakhir`, `emailKirim`, `sisa()` di `app.js`; kelas `.mati`). Jeda juga berlaku sejak kode pertama dikirim dan bila pengguna kembali ke layar email lalu mengirim ke email yang SAMA (tidak mengirim ulang; kode lama masih berlaku); email lain boleh dikirim langsung. **Ubah Email** kembali ke layar email; **Kembali** (v0.1.58, sama seperti di layar Lupa Password) ke layar Masuk. Email yang tidak cocok dengan akun lokal tetap netral: tidak memanggil server, layar dan jeda sama. Galat server tidak memulai jeda; jeda hanya di memori (hilang saat app ditutup; server tetap membatasi lewat 429).

## Kontrak server reset (API di Vercel, `https://mitra-tani-api.vercel.app`)

* `POST /reset/kirim` body `{"email": "..."}`. Server TIDAK tahu email terdaftar atau tidak: app wajib mencocokkan dengan `profil_pengguna.email` lokal SEBELUM memanggil, dan menampilkan pesan netral. Balasan 200 `{"ok":true}`; 429 melebihi batas (tampilkan "coba lagi nanti"); 503 layanan/email tidak tersedia; 400/422 format email salah.

* `POST /reset/verifikasi` body `{"email": "...", "kode": "123456"}`. 200 `{"ok":true}` -> app mengganti hash password lokal; 400/422 kode salah/kedaluwarsa (maks 5 percobaan per kode, kode sekali pakai).

* Email dikirim huruf kecil; kode berlaku 10 menit. App tidak menyimpan kode.

## Sudah diuji

* `pnpm test` (`auth ok`, `api` 8/8, `hitung`, `db`, `migrasi`, `sinkron` 12/12 termasuk tes `409` -> `kontribusi_status = 2`) dan `python3 test/uji_unit.py` (`OK`) lulus (2026-12-20); `python3 test/uji_worker.py` (`SEMUA_OK`, skenario A–F di TiDB) lulus pada putaran sebelumnya.

* `db.js`: lolos `node --check` setelah membuang teks nyasar di ujung file (2026-12-18).

* `test/api.test.mjs` (8 tes, lolos 2026-12-20): sukses JSON, `detail` teks/larik `422`, `426`, `CapacitorHttp` (`X-App-Version`), badan bukan JSON, offline (`status === 0`), kecocokan `VERSION_CODE` dengan `build.gradle`.

* Skema v3 baru & migrasi v1 -> v2 -> v3 lewat `pnpm test` (`test/db.test.mjs`, `test/migrasi.test.mjs`).

* `auth.js`, `hitung.js`, `xlsx.js`, `csv.js`, dan logika `sewa` lewat `pnpm test` (seluruh suite lolos pada v0.1.61).

* Pemasangan dan jalannya aplikasi di Samsung Galaxy A26 hingga seri v0.1.5x (koneksi bridge native `CapacitorSQLite`, Home, Data, Hitung tampil).

* Alur Lupa password di Chromium dengan stub bridge SQLite + server palsu: email salah (server tidak dipanggil, layar sama), email benar (`/reset/kirim` dengan `{email}`), kode bukan 6 angka dan password < 8 ditolak tanpa panggilan server, kode salah (400), kode benar (200) -> hash lokal diganti -> password lama ditolak, password baru masuk ke Beranda; 429, 503, dan jaringan putus menampilkan pesan masing-masing.

* Pengiriman email reset kode 6 digit dari API produksi lewat SMTP Gmail ke Gmail HP (terkonfirmasi 2026-12-15, tampil baik di mode terang maupun mode gelap).

## Belum diuji

* Jalankan ulang `pnpm test`, `pnpm run sync`, build, dan install APK setelah edit Backlog 0 + `toast()` (`app.append`) pada `ui.js` & `home.js`.

* Pengujian `laporGangguan()` (`fase_aktif = 'pra_tanam'`, 5 jenis ENUM), ubah profil wilayah/`setuju_kontribusi`, `toast` di `#app`, dan pemicu `sinkronAntrean()` saat event `online` terhadap API hidup di HP nyata.

* Verifikasi trigger HTTP `426` di API produksi saat env `MIN_APP_VERSION` diset > 0.

* Verifikasi `auth.js` (belum terunggah pada audit).

* Jalur error Lupa password (`422`/kode salah) di HP nyata (alur utama sudah terkonfirmasi berjalan).

* Teks baru (Title Case, label "(Min. 8)"), posisi gandum, ikon mata & salin kode, tanpa gulir saat keyboard terbuka, dan `env(safe-area-inset-*)` di HP nyata.

* Penguncian tema terang (`color-scheme: light only`) di WebView Android saat HP memakai mode gelap sistem.

* Tampilan ikon adaptif baru ("Sahabat Tani" setelah edit `strings.xml` + build ulang) dan splash transparan di launcher HP; `ios/` dan WKWebView iOS.

* Migrasi v2 -> v3 pada database A26 yang sudah ada, serta pemisahan data antar-akun kedua di HP nyata.

* v0.1.47–v0.1.53 di HP nyata: grafik panen berhalaman (> 6 panen), judul + pil navigasi "Siklus/Panen ke-N dari M · Bln Tahun" satu baris di 360 dp, animasi luncur.

* v0.1.54 di HP nyata: dialog Tambah/Ubah Lahan rinci di 360 dp (gulir, kolom kali + harga berdampingan, ganti Tahap).

* v0.1.55–v0.1.56 di HP nyata: lembar Bagikan terbuka dan berkas `.xlsx` sampai ke Drive/WhatsApp (FileProvider cache), terbuka rapi di Excel/Sheets/WPS HP, pemilih berkas Impor di WebView A26 (`onShowFileChooser`), impor ulang berkas yang disimpan dari Excel/Sheets (`sharedStrings`).

* v0.1.57–v0.1.58 di HP nyata: hitung mundur Kirim Ulang Kode 60 detik, Ubah Email, dan tombol Kembali di layar Masukkan Kode.

* v0.1.59–v0.1.61 di HP nyata: tombol Sewa dan dialognya, kartu per sewa berstatus, pilihan lama cepat & pratinjau biaya per hari, baris Pengeluaran Sewa Lahan di Hitung dan rinciannya, bersih Home/Profil yang memperhitungkan sewa, Atur lama masa < bawaan, baris Jumlah Lahan.

## Backlog

(v0.1.13: pindah semai -> tanam -> panen dari Home SUDAH ADA; v0.1.38: tanam ulang di lahan yang sudah dipanen SUDAH ADA; sisa Backlog 2: banner konfirmasi fase dan pola dari server/riwayat.)
0\. Reset password lewat email: server (`reset.py`), tabel TiDB (`reset_kode`, `reset_batas`), env Vercel, SMTP Gmail, rebuild APK, dan fitur Lupa Password di HP SUDAH AKTIF. Pengingat isi email akun lama di Beranda (`home.js`) & Profil (`ui.js`) ditambahkan 2026-12-20 (perlu rebuild & uji di HP).

1. Lahan: tambah/ubah rinci (v0.1.54), hapus (v0.1.23), sewa lahan (v0.1.59-61), serta ubah/hapus kegiatan lewat kalender (v0.1.24) SELESAI.

2. Siklus tanam + fase (banner konfirmasi), pola kegiatan dari server/riwayat (ganti `POLA_AWAL` dengan `GET /rekomendasi` & `GET /referensi`).

3. Foto profil: kolom `foto_path` dibuang (skema v4, 2026-12-20); tetap avatar inisial + rincian akun. Pilih/ubah wilayah ADM4 (`wilayah_kode`/`wilayah_nama`) dan persetujuan kontribusi (`setuju_kontribusi`) sudah tersedia di Profil (`ui.js`, Celah 3 selesai).

4. `cache_server`: cuaca, pola, referensi gangguan (sudah disambungkan `home.js` lewat `sinkron.js`; pola cuaca & kegiatan baru muncul bila pengguna sudah memilih wilayah, selain itu memakai `POLA_AWAL`). Pemicu `sinkronAntrean()` saat app dibuka dan saat jaringan kembali (`online`) sudah terpasang di `home.js` (Celah 4 selesai).

5. Peringatan hama offline (`laporGangguan()` ke `kejadian_gangguan` sudah tersedia di `home.js` dengan 5 jenis ENUM TiDB & 5 fase API).

6. Kirim kontribusi/gangguan (`POST /kontribusi`, `POST /gangguan`; status 0/1/2, tanggal dibulatkan ke tanggal 1). `POST /gangguan`: `fase_aktif` tidak menerima `'semai'`; hanya `'pra_tanam'`, `'pindah_tanam'`, `'vegetatif'`, `'generatif'`, `'pematangan'`. Urutan aman jenis gangguan baru: tambah ENUM di TiDB dulu, baru isi `referensi_gangguan` (hindari `422` -> status `2` permanen).

7. Kontrak `keparahan` `1–5` sudah seragam di `00_APK_local_sqlite.sql`, `db.js`, `sinkron.js`, `home.js`, dan API (Celah 1 selesai).

8. Proteksi versi app (`VERSION_CODE = 1` + `X-App-Version` di `api.js`; `cek_versi_app` via env `MIN_APP_VERSION` di `main.py`, Celah 2 selesai di kode + unit test). Tersisa uji trigger `426` di produksi saat dibutuhkan.

9. Satukan sumber `config.js` web dan APK bila perlu (URL API sudah sama: `https://mitra-tani-api.vercel.app`; tidak kritis).

10. `main.py`, `worker.py`, `sinkron.js`, `home.js`, dan `ui.js` sudah diaudit & diselaraskan (2026-12-20); tersisa audit opsional `auth.js`, `reset.py`, `index.html`, `admin.html` bila diperlukan.

11. SQLCipher sebelum build rilis; hapus akun.

12. Ukuran APK: `www/assets/icons/` (+ `manifest.json`) hanya untuk PWA dan tidak dipakai native; `pnpm run assets` sebelumnya menambah 5,24 MB. Hapus atau batasi generator ke platform bila PWA tidak dipakai.

13. Jadwal bawaan yang sudah dihapus belum bisa dipulihkan (perlu daftar jadwal terhapus + tombol pulihkan); Pindah Tanam/Panen tidak bisa dihapus (disengaja); jadwal proyeksi masa tanam belum bisa diketuk saat siklus masih semai.

## Changelog

* 2026-12-07 v0.1.0 — Kerangka awal: konfigurasi Capacitor, skema SQLite, layar Masuk/Daftar/Pemulihan/Beranda, tema dari SVG, ikon+splash awal, uji auth.

* 2026-12-08 v0.1.1 — Migrasi ke pnpm 11 + `.npmrc`; `cap add android`; `pnpm run assets` (25 file Android, 20 file PWA); lingkungan build CLI Linux (JDK 21, SDK 35); `assembleDebug` sukses; uji di Samsung A26. Perbaikan `db.js`: Bug #1 `registerPlugin is not a function` (pakai `window.Capacitor.Plugins.CapacitorSQLite`), Bug #2 `isConnection is not a function` (`createConnection` dalam try/catch "already exists", `isDBOpen` dicek dulu, `open` dalam try/catch "already open").

* 2026-12-08 v0.1.2 — Semua gambar transparan (logo.svg, hills, wheat, resources, icons webp, apple-splash). Ikon kotak sudut melengkung + ikon adaptif Android + ikon iOS buram. logo.svg 3,4 MB -> 0,9 MB. Skrip `assets` diberi flag warna latar. Penggabungan v0.1.1 ke proyek: `db.js`, `manifest.json` (dikoreksi), `.npmrc`, `.gitignore` (android/build).

* 2026-12-08 v0.1.3 — `pnpm run assets` berhasil dengan `resources/` v0.1.2 (61 aset ikon & splash Android). Dua error setelahnya bukan bug kode: (1) `cd: android: No such file or directory` karena terminal tidak di root proyek; (2) `adb: no devices/emulators found` karena A26 tidak terdeteksi. Alur kerja diubah memakai path relatif dan `android/gradlew -p android` (tanpa `cd` ke subfolder, tanpa path absolut ke folder proyek) agar folder proyek bebas dipindah; ditambah langkah `adb devices` dan panduan pemecahan masalah USB.

* 2026-12-08 v0.1.4 — Daftar menambah kolom Email (validasi format, huruf kecil). Skema v2: `profil_pengguna.email` (NULL, CHECK). `db.js`: `migrasi()` menambah kolom di HP v1 lewat `pragma_table_info` + `ALTER TABLE`, `user_version` 2. Email tidak ikut kontribusi. Pengiriman reset email belum ada. File berubah: `www/js/app.js`, `www/js/db.js`, `www/db/00_APK_local_sqlite.sql`, `PROGRESS.md`.

* 2026-12-08 v0.1.5 — Tanpa perubahan kode app. Keputusan penyedia email (SendPulse) dan rancangan tabel `reset_kode` + `reset_batas` (`04_TiDB_instance1_reset.sql`, belum dijalankan di TiDB).

* 2026-12-08 v0.1.6 — Tanpa perubahan kode app. Server reset password siap di repo API: `reset.py` (`/reset/kirim`, `/reset/verifikasi`), tabel `reset_kode` + `reset_batas` (`04_TiDB_instance1_reset.sql`), panel admin menampilkan kedua tabel, `GET /rekomendasi` menerima `adm4`. Logika diuji dengan DB dan SendPulse palsu; belum diuji end-to-end (TiDB, SendPulse nyata, app).

* 2026-12-08 v0.1.7 — Ganti nama aplikasi ke "Sahabat Tani" (`capacitor.config.json` appName, `index.html`, alt logo; `strings.xml` Android diedit manual, appId tetap). Layar Lupa password lewat email: kirim kode (`/reset/kirim`, dicocokkan dulu dengan email lokal) -> masukkan kode 6 angka + password baru (`/reset/verifikasi`) -> hash lokal diganti; kode pemulihan jadi tautan cadangan. File baru: `www/js/api.js`, `www/js/config.js`. File berubah: `www/js/app.js`, `www/index.html`, `capacitor.config.json`, `PROGRESS.md`. Layar Masuk tidak diubah (sudah ada sejak v0.1.0).

* 2026-12-08 v0.1.8 — Gandum dipindah ke dasar layar di belakang puncak bukit (`.wheat` di `www/css/style.css`). Label ikon masih JTP di HP karena `strings.xml` belum diganti/dibangun ulang: ditambah berkas siap salin `strings.xml`. File berubah: `www/css/style.css`, `PROGRESS.md`; baru: `strings.xml` (ke `android/app/src/main/res/values/`).

* 2026-12-08 v0.1.9 — Semua layar kini satu layar penuh tanpa gulir (`www/css/style.css` ditulis ulang: tinggi `100dvh`, ukuran `clamp()` berbasis `dvh`, `html/body` tanpa gulir). Gandum benar-benar di dasar layar di belakang puncak bukit pada semua layar. File berubah: `www/css/style.css`, `PROGRESS.md`.

* 2026-12-08 v0.1.10 — Ikon + placeholder di semua kolom Masuk, Lupa password, Daftar, Atur ulang; kolom "Ulangi password baru" di Atur ulang (email dan kode pemulihan) dengan pengecekan password sama. File berubah: `www/js/app.js`, `www/css/style.css` (warna placeholder), `PROGRESS.md`.

* 2026-12-08 v0.1.11 — Password minimal 8 karakter (konstanta `MIN`); label Daftar dan Atur ulang memuat "(Min. 8)", placeholder diganti ("Buat Password", "Masukkan Password Baru"). Semua judul/label/placeholder/tombol/tautan jadi Title Case (mis. Lupa Password, Punya Kode Pemulihan?, Atur Ulang, Kode Pemulihan, Password Baru, Kirim Ulang Kode). File berubah: `www/js/app.js`, `PROGRESS.md`.

* 2026-12-12 v0.1.12 — Home sesuai kerangka layout (4-10): header, statistik, kartu cuaca (placeholder), grafik batang geser, daftar kegiatan lahan KLIK/SELESAI, FAB Tambah Lahan, dialog Kegiatan Selesai dan Profil/Keluar, navigasi bawah. `ui.js` dipisah dari `app.js` (ico/IKON/logo/field); stub Beranda dihapus (`beranda(login)`). File baru: `www/js/ui.js`, `www/js/home.js`, `www/js/hitung.js`, `test/hitung.test.mjs`. File berubah: `www/js/app.js`, `www/js/config.js` (`POLA_AWAL`), `www/css/style.css` (bagian Home di akhir), `package.json` (skrip test), `PROGRESS.md`. Diuji di Chromium 360x780 dan 360x640 dengan stub SQLite (Daftar -> Masuk -> Home, KLIK, Tambah Lahan, Profil, kosong); belum di HP.

* 2026-12-12 v0.1.13 — Home melengkapi kerangka 11-17: dialog Semai Selesai (tanggal tanam) dan Panen (tanggal, kg, Rp); tonggak `pindah_tanam`/`panen` di `POLA_AWAL`; `tonggak()` + prioritas tonggak di `kegiatan()`; tes `hitung.test.mjs` ditambah. File berubah: `www/js/home.js`, `www/js/hitung.js`, `www/js/config.js`, `test/hitung.test.mjs`, `PROGRESS.md`. Diuji di Chromium 390x844 dengan stub SQLite (Python): semai -> tanam, panen, validasi, grafik/total; belum di HP.

* 2026-12-12 v0.1.14 — Layar Data sesuai kerangka 18-23: keuangan semua lahan (rata-rata) dan per lahan, donat geser + legenda, dialog rincian semai/tanam. Rangka bersama dipindah ke `ui.js` (`rangka`, `pasang`, `modal`, `info`, `geser`, `nm`, `salah`); `home.js` memakainya; nav Data aktif. File baru: `www/js/data.js`. File berubah: `www/js/ui.js`, `www/js/home.js`, `www/js/hitung.js` (`ringkas`, `rp`, `tgl`), `www/css/style.css` (bagian Data di akhir), `test/hitung.test.mjs`, `PROGRESS.md`. Diuji di Chromium 360x640 dan 390x844 dengan stub SQLite (Python); belum di HP.

* 2026-12-12 v0.1.15 — Kerangka 24-25 = layar **Data** (baru); layar keuangan v0.1.14 (kerangka 18-23) dipindah ke tab **Hitung** (`keuangan.js`, nav Hitung aktif). Data: donat 6 irisan (kegiatan per masa) + donat usia semai/tanam (geser), daftar rata-rata, kartu per lahan. Nav: `pergi()` di `home.js` = satu router 3 tab, layar menerima `{keluar, ke}` (menggantikan `home`). `donat`/`baris` pindah ke `ui.js`; `geser` aman bila tanpa slide; CSS: warna donat 5-6, `.polos` (kemudian diganti nama menjadi `.lurus`). File baru: `www/js/keuangan.js`. File berubah: `data.js` (ditulis ulang), `ui.js`, `home.js`, `hitung.js` (`usia`, `rataKegiatan`), `style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. Diuji di Chromium 390x844 dengan stub SQLite; belum di HP.

* 2026-12-12 v0.1.16 — Data dipisah per chip (Semua / tiap lahan) seperti Hitung; tampilan baru: hero gradien hijau-emas + pil status, ubin ringkas, bar usia semai-tanam, angka di tengah donat. Gerak (hanya transform/opacity, mati bila `prefers-reduced-motion`): kartu & baris masuk berjenjang (`urut()` di `ui.js`), donat menyapu, bar tumbuh, ikon nav melompat, chip menekan. `chip` pindah ke `ui.js` (Data + Hitung); `donat(d, kosong, tengah)`. Catatan: `.data` wajib `flex: none` (tanpa itu `overflow: hidden` membuat kartu menyusut di dalam `main`). File berubah: `www/js/data.js`, `keuangan.js`, `ui.js`, `www/css/style.css`, `PROGRESS.md`. Diuji di Chromium 390x844 dengan stub SQLite; belum di HP.

* 2026-12-12 v0.1.17 — Home dan Hitung disamakan dengan Data. Hitung: hero gradien + pil jumlah panen, angka tengah donat (rata-rata bila Semua). Home: dua kartu statistik bergradien, kartu lahan dengan bar kemajuan menuju tonggak masa itu (pindah tanam/panen, dari `POLA_AWAL`, jadi ikut nilai contoh), bar grafik tumbuh, FAB muncul membal, dialog muncul dengan geser+skala. Animasi masuk berjenjang lewat `urut()` (kini juga `.daftar > *`). `tampil(ulang)`: muat ulang setelah simpan dialog memakai kelas `.ulang` = tanpa animasi masuk. `hero` pindah ke `ui.js`. File berubah: `www/js/home.js`, `keuangan.js`, `data.js`, `ui.js`, `www/css/style.css`, `PROGRESS.md`. Diuji di Chromium 390x844 dengan stub SQLite; belum di HP.

* 2026-12-12 v0.1.18 — Header, chip Semua/lahan, FAB, dan dialog diseragamkan dengan Hitung: gradien hijau-emas, sorot header bergerak, chip aktif bergradien, FAB bercincin denyut, judul dialog jadi band hero dengan isi masuk berjenjang. File berubah: `www/css/style.css`, `PROGRESS.md`. Belum dilihat di Chromium maupun HP.

* 2026-12-12 v0.1.19 — Layar Masuk, Daftar, Lupa Password, Atur Ulang, dan Kode Pemulihan disamakan dengan Home/Data/Hitung: judul band hero + kartu putih untuk form, logo mengapung, gandum bergoyang, masuk berjenjang, kolom `.col` `min(86vw, 380px)`. File berubah: `www/css/style.css`, `PROGRESS.md`. Belum dilihat di Chromium maupun HP.

* 2026-12-12 v0.1.20 — Logo header memakai logo transparan yang sama dengan layar masuk (kotak putih v0.1.18 dihapus, halo putih ditambah, tinggi 46px). Dialog profil menampilkan avatar besar dan rincian akun (username, email, total lahan dan luas, siklus aktif, panen selesai, total hasil, penghasilan bersih); tombol Keluar merah. File berubah: `www/js/ui.js` (impor `db.js`, `inisial`, `pasang`), `www/css/style.css`, `PROGRESS.md`. Hanya `node --check ui.js` yang dijalankan; belum dilihat di Chromium maupun HP.

* 2026-12-12 v0.1.21 — Home: kalender kegiatan di bawah grafik Penghasilan Bersih per Panen (strip pekan, pilih hari, lihat kegiatan dan tonggak yang sudah tercatat). `hitung.js`: `tambahHari`, `senin` + tes di `test/hitung.test.mjs` (`pnpm test`, lolos). `ui.js`: label `mulai_semai` di `nm`. File berubah: `www/js/home.js`, `www/js/hitung.js`, `www/js/ui.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. Query kalender diuji di SQLite Python; belum dilihat di Chromium maupun HP.

* 2026-12-12 v0.1.22 — Perbaikan kalender Home: kartu terpotong setinggi sepotong di A26 karena `.kal` tanpa `flex: none` (kasus yang sama dengan `.data` v0.1.16). File berubah: `www/css/style.css`, `PROGRESS.md`. Belum dilihat ulang di HP.

* 2026-12-12 v0.1.23 — Kalender Home: hari ke depan bisa dipilih (batas = hari ini + 6 atau rencana terjauh) dan menampilkan rencana kegiatan dari pola (`rencana()` di `hitung.js`, diuji di `test/hitung.test.mjs`); rencana terlambat ditaruh di hari ini. Data: tampilan satu lahan punya Ubah Lahan (nama, luas) dan Hapus (konfirmasi, hapus lahan + siklus + kegiatan dalam satu transaksi). `db.js` mengekspor `exec`. File berubah: `www/js/home.js`, `data.js`, `db.js`, `hitung.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. Tes `pnpm test` dan query SQL (kalender, hapus) lolos di Python/Node; belum dilihat di HP.

* 2026-12-12 v0.1.24 — Ubah/hapus data: ketuk catatan di kalender Home -> ubah/hapus kegiatan, Mulai Semai, Pindah Tanam (batal = kembali semai), Panen (batal = kembali tanam). Profil: Ubah Profil (nama, email, username) dan Ubah Password (password lama). `MIN`/`EMAIL`/`cekPass` pindah ke `auth.js`. File berubah: `www/js/home.js`, `ui.js`, `auth.js`, `app.js`, `test/auth.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; dialog belum dilihat di HP.

* 2026-12-12 v0.1.25 — Poles header ("Sahabat" putih + "Tani" emas, bayangan teks) dan profil (avatar mengambang, dua tombol pil berikon, celah dirapatkan); konfirmasi Hapus kalender jadi merah. File berubah: `www/css/style.css`, `www/js/ui.js`, `www/js/home.js`, `PROGRESS.md`. Belum dilihat di HP.

* 2026-12-12 v0.1.26 — Kalender Home tanpa batas ke depan/belakang, tombol "Hari Ini"; `rencana()` memproyeksikan masa tanam (sampai Panen) saat siklus masih semai. File berubah: `www/js/home.js`, `hitung.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum dilihat di HP.

* 2026-12-12 v0.1.27 — Dialog ubah catatan: Hapus jadi tombol pil merah berikon tempat sampah (gaya sama dengan tombol profil), celah ke Simpan dirapatkan. Kalender: judul hari dan tombol "Hari Ini" dalam satu baris flex (`.kal-bar`), bukan `float`, sehingga kotak rencana/catatan kembali selebar kartu. File berubah: `www/js/home.js`, `www/css/style.css`, `PROGRESS.md`. Belum dilihat di HP.

* 2026-12-12 v0.1.28 — "Cuaca Hari Ini" jadi "Cuaca Saat Ini"; kotak cuaca kiri bisa digeser untuk 1/3/6/12/24 jam kedepan (`cuacaKe`, tes ditambah). `geser()` di Home kini dipanggil per kartu (`.grafik`, `#cw`) karena ada dua slider. CSS: `.cuaca > div + div`. File berubah: `www/js/home.js`, `hitung.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum dilihat di HP.

* 2026-12-12 v0.1.29 — Kartu cuaca Home: kolom kiri/kanan sama lebar (`minmax(0, 1fr)`; sebelumnya slider melebarkan kolom kiri dan "Cuaca Saat Ini" terhimpit), suhu 26px, titik slider di dasar kotak kiri dengan jarak seperti kartu grafik. Hanya `www/css/style.css` dan `PROGRESS.md`. Belum dilihat di HP.

* 2026-12-12 v0.1.30 — Tambah Kegiatan di luar jadwal dari kalender Home, tanggal mana pun sampai hari ini (lihat Keputusan Tambah Kegiatan). File berubah: `www/js/home.js`, `ui.js`, `www/css/style.css`, `PROGRESS.md`. Belum dilihat di HP.

* 2026-12-12 v0.1.31 — Tombol Tambah Kegiatan tidak lagi hilang di tanggal depan; bisa menjadwalkan kegiatan tambahan di luar jadwal (tabel `rencana_kegiatan`). Baris PROGRESS yang usang dirapikan. File berubah: `www/js/home.js`, `hitung.js`, `db.js`, `data.js`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; alur jadwal -> selesai diuji di Chromium dengan stub SQLite; belum di HP.

* 2026-12-12 v0.1.32 — Judul "Sahabat Tani" di header diturunkan 5px; kotak "Cuaca Saat Ini" diberi pil hari dan tanggal di bawahnya. File berubah: `www/js/home.js`, `www/css/style.css`, `PROGRESS.md`. Dilihat di Chromium dengan stub SQLite; belum di HP.

* 2026-12-12 v0.1.32 (alat uji, app tidak berubah) — `tools/dummy.js` (+ `tools/dummy.md`): data dummy 3 lahan, 7 panen, kegiatan, rencana, dan cuaca; ditempel lewat `chrome://inspect`, bisa dihapus. Diuji di Chromium dengan stub SQLite; belum di HP.

* 2026-12-12 v0.1.33 — Pil tanggal di kotak "Cuaca Saat Ini" diturunkan 8px agar tengahnya sejajar dengan titik slide. File berubah: `www/css/style.css`, `PROGRESS.md`. Diukur di Chromium; belum di HP.

* 2026-12-12 v0.1.34 — Pil tanggal di kotak "Cuaca Saat Ini" dinaikkan 4px (offset 8px jadi 4px) karena terlihat terlalu bawah di HP. File berubah: `www/css/style.css`, `PROGRESS.md`. Belum dilihat di HP.

* 2026-12-12 v0.1.35 — Badge jumlah panen di Data dan Hitung jadi "N Panen" (huruf P kapital). Dialog profil menampilkan Penghasilan Kotor di atas Penghasilan Bersih. File berubah: `www/js/data.js`, `keuangan.js`, `ui.js`, `PROGRESS.md`. Query profil diuji di SQLite; belum dilihat di HP.

* 2026-12-12 v0.1.36 — Masa Semai/Tanam bisa diperpanjang per siklus dari kartu lahan di Home (beda pertumbuhan tiap daerah). Kolom baru `siklus_tanam.lama_semai`/`lama_tanam` (NULL = bawaan `POLA_AWAL`), ditambah di `db.js` (tidak ada di `00_APK_local_sqlite.sql`; `user_version` tetap 2). `polaSiklus()` di `hitung.js` menggeser tonggak pindah tanam/panen; jadwal kegiatan rutin tidak berubah. File berubah: `www/js/hitung.js`, `home.js`, `db.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum dilihat di Chromium maupun HP.

* 2026-12-12 v0.1.37 — Perbaikan macet di layar Masuk. Sebab: plugin SQLite Android memecah skrip `execute` hanya di `;` + baris baru, jadi dari pernyataan sebaris cuma yang pertama jalan; kolom `lama_tanam` tidak pernah dibuat dan query Home gagal. Galatnya tidak tampil karena `beranda()` tidak di-`await`. Bug yang sama membuat Hapus lahan dan batal Pindah Tanam tidak tuntas. `exec` kini menambahkan baris baru setelah `;` (aturan: jangan taruh `;` di dalam teks SQL yang lewat `exec`), kolom dicek satu per satu. `webContentsDebuggingEnabled` dihapus (bawaan Capacitor: aktif hanya di build debug). File berubah: `www/js/db.js`, `app.js`, `tools/dummy.js`, `capacitor.config.json`, `package.json`, `test/db.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum diuji di HP.

* 2026-12-12 v0.1.38 — Kartu lahan tanpa siklus aktif di Home menampilkan panen terakhir (HST, tanggal, kg, kotor, bersih, bar 100%) dan tombol Mulai Siklus Baru (tanam ulang, semai min = tanggal panen terakhir). Batal panen pada lahan yang sudah ditanam lagi ditolak dengan pesan jelas. File berubah: `www/js/home.js`, `PROGRESS.md`. Diuji di Chromium dengan tiruan SQLite; belum di HP.

* 2026-12-12 v0.1.39 — Kartu lahan sudah panen: kg, kotor, bersih jadi satu baris dengan angka ringkas (`rupiah()`), tinggi sama dengan kartu lahan aktif. File berubah: `www/js/home.js`, `PROGRESS.md`. Diukur di Chromium; belum di HP.

* 2026-12-12 v0.1.40 — Tombol KLIK setinggi kartu (sama dengan tab SELESAI). Sesi masuk: app yang ditutup lalu dibuka lagi langsung ke Home; diperpanjang tiap dibuka, habis setelah 30 hari tidak dibuka (`SESI_HARI` di `auth.js`) atau tombol Keluar. File berubah: `www/css/style.css`, `www/js/auth.js`, `app.js`, `test/auth.test.mjs`, `PROGRESS.md`. Diuji di Chromium dengan tiruan SQLite; belum di HP.

* 2026-12-12 v0.1.41 — Jadwal yang belum dikerjakan (rutin maupun tambahan) bisa diketuk di kalender: ubah tanggal (maju/mundur) atau catat selesai + pengeluaran; pindah tanam/panen hanya ubah tanggal (lewat `lama_semai`/`lama_tanam`). Yang terlambat tetap tampil di tanggal jadwalnya (titik merah) dan juga di hari ini. Tabel baru `jadwal_ubah` (dibuat di `db.js`, `user_version` tetap 2). File berubah: `www/js/hitung.js`, `home.js`, `db.js`, `data.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. Diuji di Chromium dengan tiruan SQLite; belum di HP.

* 2026-12-12 v0.1.42 — Kalender Home berwarna status: hijau = selesai, kuning = rencana, merah = terlambat (titik hari dan garis kiri catatan; titik merah juga di hari ini). Jadwal bawaan (rutin) bisa dihapus per siklus lewat dialog ketuk-jadwal (tabel baru `jadwal_hapus`, dibuat di `db.js`); `polaSiklus` menyaringnya; hapus lahan dan batal Pindah Tanam ikut membersihkan. File berubah: `www/js/home.js`, `hitung.js`, `db.js`, `data.js`, `www/css/style.css`, `test/hitung.test.mjs` (kasus hapus jadwal), `tools/dummy.js`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-12 v0.1.43 — Ikon salin di samping kode pemulihan (tersalin + notifikasi + ikon centang, kembali setelah 2 detik). Ikon mata di semua kolom password (Masuk, Daftar, Atur Ulang, Ubah Password) lewat `field()`. `ui.js`: `toast`, `salin`, ikon baru, satu pendengar klik untuk `.ikon`; `modal()` memilih tombol kirim lewat `button:not(.ikon)`. File berubah: `www/js/ui.js`, `app.js`, `www/css/style.css`, `PROGRESS.md`. Hanya `node --check`; belum di HP.

* 2026-12-12 v0.1.44 — Tata letak layar masuk: tautan di bawah tombol (Masuk, Lupa Password, Atur Ulang, Masukkan Kode) naik dan dipusatkan antara tombol dan tepi kartu; tombol Daftar turun sedikit agar di tengah. Hanya CSS. File berubah: `www/css/style.css`, `PROGRESS.md`. Belum dilihat di HP.

* 2026-12-12 v0.1.45 — Banyak akun di satu HP. Skema v3 (`tanggal_daftar`, `lahan.pengguna_id`, username/email unik, profil tak lagi `id = 1`), migrasi di `db.js`, `sesi.uid`, `bentrok()`. Layar Masuk punya tautan Daftar, layar Daftar punya tautan Masuk; Atur Ulang lewat kode meminta Username; reset email menargetkan akun pemilik email. Profil: Tanggal Daftar menggantikan Penghasilan Kotor. File berubah: `www/js/db.js`, `app.js`, `ui.js`, `home.js`, `data.js`, `keuangan.js`, `www/db/00_APK_local_sqlite.sql`, `www/css/style.css` (aturan Daftar hanya tanpa tautan), `test/db.test.mjs`, `test/migrasi.test.mjs` + `test/skema_v2.sql` (baru), `package.json` (skrip test), `tools/dummy.js`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-12 v0.1.46 — Teks tautan: Masuk "Buat Akun Baru? Daftar", Daftar "Kembali". `daftar()` kini async dan menentukan tampil/tidaknya Kembali dari jumlah akun di database, bukan dari parameter. File berubah: `www/js/app.js`, `PROGRESS.md`. `node --check` lolos; belum di HP.

* 2026-12-12 v0.1.47 — Grafik panen di Home berhalaman: panah ke panen lebih lama/baru (6 per halaman, rentang bulan di tengah), label "Bln YY", semua panen dimuat dan dipotong di JS (`halamanPanen` di `hitung.js`, dengan tes). Tanggal Daftar di profil pindah ke bawah Email. File berubah: `www/js/home.js`, `hitung.js`, `ui.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-12 v0.1.48 — Grafik panen: judul panah menampilkan bulan + tahun penuh ("Mar 2026 – Des 2026"), keterangan "Panen ke-X sampai Y dari N" di bawah grafik, halaman terlama selalu penuh 6 batang (`halamanPanen` mengembalikan juga `dari`). File berubah: `www/js/home.js`, `hitung.js`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-13 v0.1.49 — Data dan Hitung: filter periode panen (tahun lalu bulan) lewat chip; Data satu lahan menampilkan siklus lama dengan panah. `ui.js`: `per`, `periode()`, `pilihPeriode()`; `hitung.js`: `dalamPeriode`, `labelPeriode`, `BULAN_PENDEK` (dengan tes). `data.js` memuat lahan dan siklus terpisah. File berubah: `www/js/data.js`, `keuangan.js`, `ui.js`, `hitung.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-13 v0.1.50 — Chip tahun/bulan di Data dan Hitung dihapus (terlalu rumit). Data (satu lahan): panah siklus dengan judul "Siklus ke-N dari M · Bln Tahun" atau "Berjalan". Hitung (satu lahan): panah per panen "Panen ke-N dari M · Bln Tahun"; angka kini per panen, bukan jumlah semua panen lahan. `ui.js`: `navigasi` baru, `per`/`periode`/`pilihPeriode` dihapus; `hitung.js`: `bulanTahun` menggantikan `dalamPeriode`/`labelPeriode`. File berubah: `www/js/data.js`, `keuangan.js`, `ui.js`, `hitung.js`, `www/css/style.css`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-13 v0.1.51 — Navigasi siklus (Data) dan panen (Hitung): strip pucat, judul dua baris + pil bulan-tahun/Berjalan, panah bulat bergradien, isi meluncur searah panah. File berubah: `www/js/ui.js` (`navigasi`), `data.js`, `keuangan.js`, `www/css/style.css`, `PROGRESS.md`. `node --check` lolos; belum dilihat di HP.

* 2026-12-13 v0.1.52 — Hitung: pil "N Panen" memuat total panen lahan terpilih (semua lahan: total semua). Data: pil siklus yang sudah panen jadi "Panen N" (urutan panen lahan itu, 1 = tertua); siklus berjalan tetap Semai/Tanam. File berubah: `www/js/keuangan.js`, `data.js`, `PROGRESS.md`. `node --check` lolos; belum di HP.

* 2026-12-13 v0.1.53 — Hitung: pil satu lahan jadi "Panen N" (sama dengan nomor di judul navigasi); Semua lahan tetap "N Panen" (jumlah). File berubah: `www/js/keuangan.js`, `PROGRESS.md`. `node --check` lolos; belum di HP.

* 2026-12-13 v0.1.54 — Tambah/Ubah Lahan rinci: `www/js/lahan.js` baru; `home.js` memakai `tambahLahan`, `data.js` memakai `ubahLahan` (dialog lama dihapus); `hitung.js`: `sebarKeg`, `sqlKeg`; `style.css`: `.modal .sub`, `.dua`. Uji: `hitung.test.mjs` (sebar kegiatan), `db.test.mjs` (urutan_ke lanjut, total habis terbagi), dan uji dialog di jsdom + SQLite (tambah tanam/semai, galat, ubah semai→tanam, tambah kegiatan, ubah panen) lolos. Belum di HP.

* 2026-12-13 v0.1.55 — Ekspor/Impor Data CSV: `www/js/csv.js` dan `cadangan.js` baru; `ui.js`: dialog profil + tombol Ekspor/Impor, ikon `unduh`/`unggah`; `package.json`: `@capacitor/filesystem` dan `@capacitor/share`; `tools/dummy.md` diperluas (pasang/hapus). Uji: `hitung.test.mjs` (CSV, periksa), `db.test.mjs` (ekspor akun 1 -> impor akun 2, berkas jelek ditolak tanpa sisa). `pnpm test` lolos; belum di HP.

* 2026-12-14 v0.1.56 — Ekspor jadi .xlsx berwarna tema (`www/js/xlsx.js` baru; `cadangan.js`, `csv.js`, `ui.js` disesuaikan; `buatCsv` dihapus). Dialog lahan: baris per jenis + `minmax(0, ...)` agar kolom harga tidak terpotong, animasi bagian tahap (`lahan.js`, `style.css`). Uji: `hitung.test.mjs` (xlsx tulis-baca), `db.test.mjs` (ekspor akun 1 -> impor akun 2, CSV lama, titik koma, berkas jelek ditolak), hasil dirender di LibreOffice dan dibuka di openpyxl. `pnpm test` lolos; belum di HP.

* 2026-12-14 v0.1.57 — Layar Masukkan Kode: Kirim Ulang Kode mengirim langsung dengan jeda 60 detik dan hitung mundur, tombol Ubah Email. File berubah: `www/js/app.js`, `www/css/style.css` (`a.mati`), `PROGRESS.md`. Diuji di jsdom + SQLite (kirim, terkunci, buka lagi, ubah email, email sama dalam jeda, galat 503); belum di HP.

* 2026-12-14 v0.1.58 — Layar Masukkan Kode: tombol Kembali ke layar Masuk (`www/js/app.js`, `PROGRESS.md`). Diuji di jsdom; belum di HP.

* 2026-12-15 v0.1.59 — Sewa lahan: tabel `sewa_lahan`, `www/js/sewa.js`, tombol Sewa di Data (satu lahan), baris Pengeluaran Sewa Lahan + rincian + irisan donat di Hitung, bersih di Home/Profil memperhitungkan sewa (`bagianSewa`, `sewaSiklus`, `ringkas().sewa`), ikut ekspor/impor (kolom `tanggal_mulai`/`tanggal_selesai`/`biaya`, lembar Sewa; berkas lama tetap bisa diimpor). Lama masa boleh dipersingkat (1-365). Data dan Hitung memuat jumlah lahan dan rata-rata per lahan di tampilan Semua. File berubah: `www/js/{db,hitung,csv,xlsx,cadangan,lahan,ui,home,data,keuangan,sewa}.js`, `tools/dummy.js` + `dummy.md` (sewa contoh), `test/hitung.test.mjs`, `test/db.test.mjs`, `PROGRESS.md`. `pnpm test` (auth, hitung, db, migrasi) lolos; belum di HP.

* 2026-12-15 v0.1.60 — Sewa lahan disesuaikan: pilihan Status Lahan (Milik Sendiri / Sewa) dengan kolom sewa saat Tambah Lahan, tautan Atur Sewa di Ubah Lahan, baris Status Lahan di Data, validasi bersama `periksaSewa`. File berubah: `www/js/sewa.js`, `lahan.js`, `data.js`, `hitung.js`, `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos; belum di HP.

* 2026-12-15 v0.1.61 — Sewa disempurnakan: dialog Sewa dengan ringkasan dan kartu per sewa berstatus, form dengan pilihan lama cepat dan pratinjau biaya per hari, status lahan yang menyebut sisa/mulai/berakhir, baris sewa di Hitung hanya untuk lahan bersewa dengan rincian hari tumpang-tindih. Fungsi murni baru di `hitung.js`: `ringkasSewa`, `akhirSewa`, `lamaTeks`, `faseSewa`, `statusSewa` (diuji). File berubah: `www/js/{sewa,hitung,lahan,data,keuangan}.js`, `www/css/style.css` (blok v0.1.61), `test/hitung.test.mjs`, `PROGRESS.md`. `pnpm test` lolos, query baru dijalankan di SQLite; tampilan belum dilihat di jsdom maupun HP.

* 2026-12-15 v0.1.61+ (tema terang) — Menambahkan `<meta name="color-scheme" content="light only">` di `www/index.html` dan `:root { color-scheme: light only }` di `www/css/style.css` agar tampilan APK tidak dibalik ke mode gelap oleh sistem atau WebView Android (sinkron dengan pembaruan `terang1` di web).

* 2026-12-17 (sinkronisasi API & `api.js`) — Dokumentasi diselaraskan dengan catatan hardening `api.js` (`JSON.parse` dalam `try/catch`, baca `data.detail` string/array `422` FastAPI sebelum `data.error`, pasang `err.status`), koreksi deskripsi perilaku `api.js` (melempar `Error` saat `status >= 400`), dan kontrak `POST /gangguan` (`fase_aktif` tidak menerima `'semai'`; hanya `'pra_tanam'`, `'pindah_tanam'`, `'vegetatif'`, `'generatif'`, `'pematangan'`).

* 2026-12-18 (perbaikan sambungan `api.js` & `app.js`) — `api.js` diperbarui melempar `Error` dengan `.status` (`0` = tidak ada jaringan), `detail` teks/larik `422`, dan `JSON.parse` dalam `try/catch`. `app.js` diperbaiki dari `s !== 200` (yang membuat reset email selalu gagal karena server membalas `{ok:true}`) menjadi `panggil()` yang membaca `e.status` serta memetakan `422`. Menambah `test/api.test.mjs` (5 tes lolos di Node) dan memasukkannya ke skrip `test` di `package.json`. Catatan: `sinkron.js` sudah dipakai `home.js`/`app.js` (cuaca, pola kegiatan, referensi gangguan, antrean kontribusi/gangguan ke `cache_server`), tetapi `sinkron.js` dan `auth.js` belum diverifikasi langsung karena tidak ikut terunggah. Sebelum `api.js` + `app.js` baru dibangun ulang ke APK, reset email di HP masih gagal.

* 2026-12-18 (audit sambungan app ↔ web: `db.js`, `sinkron.js`, `sinkron.test.mjs`) — `db.js`: buang teks nyasar di ujung file (`[cite: 2]` dan catatan "Dilewati...") yang sebelumnya menyebabkan syntax error; kini lolos `node --check`. `sinkron.js`: ganti fase cadangan `'semai'` menjadi `'pra_tanam'` pada query gangguan `sinkronAntrean()` agar tidak ditolak API `422` lalu ditandai `kontribusi_status = 2` permanen; verifikasi TTL, backoff 5xx (5 mnt–30 hari) di `gagal_sinkron`, opsi `paksa`, dan deduplikasi gangguan bulanan lintas sesi. `sinkron.test.mjs`: perbaiki mock tes sinkron (8 tes). Tercatat 6 celah integrasi (`keparahan` 1–3 vs 1–5, `X-App-Version`/426, profil `setuju_kontribusi` & `wilayah_kode`, pemicu `sinkronAntrean()`, urutan ENUM TiDB vs `referensi_gangguan`, duplikasi `config.js`). Belum diuji: `pnpm test` penuh (tes `db` dan `migrasi` dijadwalkan ulang), runtime HP nyata, `pra_tanam` ke API hidup, serta berkas `main.py`, `reset.py`, `worker.py`, `home.js`, `ui.js`, `index.html`, `admin.html`.

* 2026-12-19 (Celah 1–4 & `MIN_APP_VERSION`) — `ui.js`: verifikasi kontrol profil `wilayah_kode`/`wilayah_nama` ADM4 & `setuju_kontribusi` (Celah 3 selesai); `toast()` dipindah dari `document.body.append` ke `app.append`. `home.js`: `beranda()` memasang satu listener `online` (flag `onlineTerpasang`) untuk memicu `sinkronAntrean(sesi.uid)` saat jaringan kembali (Celah 4 selesai); `laporGangguan()` diselaraskan ke 5 jenis ENUM TiDB (`wereng`, `virus`, `walang_sangit`, `tikus`, `padi_ambruk`), `faseAwal` saat semai -> `'pra_tanam'`, dan dropdown fase ke 5 nilai kontrak API (`pra_tanam`, `pindah_tanam`, `vegetatif`, `generatif`, `pematangan`). Sisi API (`main.py` & `test/uji_unit.py`): `cek_versi_app` dialihkan dari baca `apk_releases` (cache 60 dtk) ke env manual `MIN_APP_VERSION` (default `0`, tanpa akses DB, header kosong/rusak/lama -> `426`).

## Pembaruan 2026-12-20 (Audit Tutup & Verifikasi APK)
- **Audit jenis gangguan, worker, 409, 422, 426: TUTUP** (tanpa ubah kode, tanpa `ALTER TABLE` TiDB).
  - `referensi_gangguan` (TiDB 1), `kontribusi_gangguan.jenis` (TiDB 2), `ringkasan_gangguan_wilayah.jenis` (shard), `GET /referensi` live, `KontribusiGangguanIn` (`main.py`), `GANGGUAN_BAWAAN` (`home.js`): semua identik 5 kode (`wereng`, `virus`, `walang_sangit`, `tikus`, `padi_ambruk`), 5 fase (`pra_tanam`, `pindah_tanam`, `vegetatif`, `generatif`, `pematangan`), `keparahan` `1–5`.
  - `worker.py` (`_klaim_batch`, `SELECT *`, `gang_agg`, `INSERT`, `UPDATE`): tanpa filter keras `jenis`/`fase_aktif`.
  - `main.py` (`_insert_unik`): `1062` -> `return 0`, `IntegrityError` lain -> HTTP `409`; `sinkron.js` (`statusGagal`): duplikat -> `1`, `400`/`409`/`422` -> `2`, `426` -> jeda 1 jam (`_v426`) tanpa ubah status.
  - `ui.js`: `pilihan()` (baris 35–36) sudah terima argumen ke-5 `pilih`; `s.setuju` dipetakan (baris 131) dan diisi ke `#sk` (baris 187); temuan audit file penuh: `toast()` baris 42 masih `document.body.append(t)` (diperbaiki ke `app.append(t)`), `s.setuju` dirapikan ke `Number(s.setuju) === 1`, dan pengingat email akun lama (Backlog 0) ditambahkan di `ui.js` & `home.js` (+ penyelarasan `400`/`409`/`422` di `home.js`).
  - Urutan rilis bila tambah jenis gangguan baru nanti: ENUM `kontribusi_gangguan` (csv) & `ringkasan_gangguan_wilayah` (shard) -> `Literal` `KontribusiGangguanIn` (`main.py`) & deploy -> isi `referensi_gangguan` (`worker.py` tetap, APK tidak perlu rebuild).
  - Produksi: `MIN_APP_VERSION = 0` (`HTTP/2 200` untuk `X-App-Version: 1`), `apk_latest: None`.
- **Tes:** `pnpm test` lulus (`auth ok`, `api` 8/8, `hitung`, `db`, `migrasi`, `sinkron` 12/12 termasuk tes `409` -> `kontribusi_status = 2`); `python3 test/uji_unit.py` `OK`.
- **APK debug terpasang (`id.jtp.app`, sebelum edit `ui.js`/`home.js` Backlog 0 & `toast()`):** SHA-256 identik di `www/js`, `android/app/src/main/assets/public/js`, dan `base.apk`:
  - `sinkron.js`: `584d518b1af5aa652b85a20d0268b66aa7b514fee391a7fc74b41803f413713f`
  - `ui.js`: `0af237a3098526a58c87df6000c8b4e4d03bd5a3096f5769d186d6e64abf2197`
  - `app.js`: `627fb903f9649655e01ef559cedb54a557473425cefd2b9c44caecf3d88655e2`
  - `api.js`: `794f3a808d17e27bbe85a546c86837ff3af89f7997adaaa1adce71def8942db9`
- **Status Lupa Password:** berjalan di HP.
- **Belum selesai:** rebuild + install APK untuk edit `ui.js`/`home.js` (Backlog 0, `toast()` `app.append`, `Number(s.setuju) === 1`, `400`/`409`/`422`), uji manual HP nyata (ubah wilayah + `setuju_kontribusi`, `toast`, `laporGangguan()`, `sinkronAntrean()` saat `online`), uji trigger `426` produksi (opsional), Backlog 2 (banner fase + pola server), Backlog 11 (SQLCipher + hapus akun).

## Pembaruan 2026-12-20 (Skema v4 & tombol Himbauan & Jadwal)
- **Skema v4 (`foto_path` dihapus):** `00_APK_local_sqlite.sql` (kolom dibuang, `user_version = 4`), `db.js` (`buatSkema()` set 4; `migrasi()` mendeteksi `foto_path` lewat `pragma_table_info('profil_pengguna')`, lalu membangun ulang `profil_pengguna` lewat `profil_baru`, menyalin semua kolom lain, `uq_pengguna_email` dibuat ulang, `PRAGMA user_version = 4`). `PRAGMA foreign_keys = OFF` dijalankan DI LUAR transaksi dan dipulihkan di `finally`: tanpa itu `DROP TABLE profil_pengguna` men-cascade-hapus `lahan` (kolom `lahan.pengguna_id` kini ada). Blok migrasi v2->v3 tidak diubah (masih membuat `foto_path`, lalu dibuang blok v4 pada pemanggilan yang sama). Tes: `db.test.mjs` (HP v3 disemai, akun/`lahan`/indeks/`COLLATE NOCASE` utuh, `user_version` 4). Hanya bagian skema/migrasi yang dijalankan di harness mini (lulus); `pnpm test` penuh belum dijalankan. Downgrade ke APK lama tidak didukung.
- **Tombol Himbauan & Jadwal:** isi dialog = peringatan dini (cache `cuaca`), daftar hama/penyakit, dan Urutan Jadwal Budidaya Padi dari `GET /konten-beranda` (cache `konten_beranda`, bukan `config.js`). Jadwal website memakai tahap seperti `persiapan_semai` dan `penyiraman_persemaian` (bukan 3 kegiatan APK), jadi tampil dengan nama dirapikan dan tidak bisa menggantikan `POLA_AWAL`; `polaWeb()` hanya aktif bila lengkap (pindah tanam semai + panen tanam), praktis kembali ke pola wilayah/`POLA_AWAL`. `sinkron.js` tidak menyimpan `/konten-beranda` (tidak disentuh), jadi `home.js` mengambilnya sendiri lewat `api.js`.
- **Badge tombol:** angka = jumlah item hama/jadwal baru atau berubah saat pembaruan dari website (bukan unduhan pertama, bukan hapus saja), kunci `localStorage` `konten_baru`; hilang setelah dialog dibuka, tidak lagi menghitung peringatan dini.
- **Tampilan:** `.notif` `max-height` 55 -> 62dvh (3 peringatan + 4 jadwal di Notifikasi, 3 baris jadwal di Himbauan tanpa menggulir; layar pendek tetap menggulir); lonceng dan `#him` 36x36 sejajar, ikon perisai digeser 1,75 agar pusat sama; `#him` `margin-right: -4px` (rapat ke lonceng).
- **Belum selesai:** rebuild + install, uji di HP (posisi tombol 360 dp, tinggi dialog), `pnpm test` penuh; jadwal website belum menggantikan `POLA_AWAL` (butuh padanan nama tahap `jadwal_budidaya` -> kegiatan APK); `lahan.js` masih memakai `POLA_AWAL` untuk lama masa bawaan.

## Pembaruan 2026-12-20 (Himbauan: tautan `opt_padi`, tren kecamatan, riwayat gangguan di Data)
- **`opt_padi.jenis_gangguan`:** kolom ENUM (`wereng`, `virus`, `walang_sangit`, `tikus`, `padi_ambruk`), boleh NULL, ada di `01_TiDB_instance1_web.sql`; `04_migrasi_opt_padi_jenis.sql` = `ALTER` + `UPDATE ... LIKE` nama untuk database yang sudah jalan (daftar nama tebakan; periksa dengan `SELECT id, nama, jenis_gangguan FROM opt_padi`). Jalankan di TiDB 1 SEBELUM men-deploy `main.py` baru: `/konten-beranda` membaca kolom ini. Item tanpa tautan dikirim tanpa kunci agar badge "pembaruan" tidak palsu. `home.js` memakai entri tertaut dulu, lalu pencocokan nama.
- **Tren kecamatan:** `GET /gangguan-wilayah` memuat `terkini` (laporan terbukti se-kecamatan, bulan ini vs bulan lalu, dari baris mentah `kontribusi_gangguan`; jenis dengan total `< MIN_SAMPEL` disembunyikan). Dialog Himbauan menampilkan "Bulan Ini di Kecamatan Anda". Tanpa indeks `(wilayah_kode, tanggal_kejadian)`; tambahkan bila tabel besar.
- **Riwayat gangguan di Data:** lihat Keputusan Data (2026-12-20). File: `www/js/data.js`.
- **Belum selesai:** `main.py`, `home.js`, `ui.js` perubahan ini tidak ikut unggahan saat `data.js` diubah; hanya `node --check` dan query SQLite yang dijalankan, belum diuji di HP. Panel admin (`admin-db.js`) belum memuat kolom `jenis_gangguan` (tambah satu entri enum `opt_padi` di objek `DB`).
- **Kartu cuaca Home (2026-12-21):** teks "Data lama"/"Offline" dipindah dari kolom kanan ke baris sendiri di bawah kedua kolom (`grid-column: 1 / -1`, garis atas), supaya kolom kanan tidak lebih tinggi daripada kiri dan tidak ada ruang kosong di bawah titik slider. File: `www/js/home.js` (`${tuaCw}` setelah `</div>` kolom kanan), `www/css/style.css` (`.cuaca .basi`). Belum dilihat di HP.
- **Notifikasi HP (2026-12-21):** `notif.js` kini membuat kanal `sahabat_tani_v1` (importance 4: bunyi bawaan HP + muncul di atas layar, getar, lampu emas) dan memberi tiap notifikasi `largeBody` (teks lengkap saat dibentangkan), `summaryText` "Sahabat Tani", `iconColor` #264C30, `smallIcon` `ic_stat_sahabat_tani` (siluet putih logo) dan `largeIcon` `ic_large_sahabat_tani` (logo berwarna di latar putih), keduanya dibuat `tools/ikon_notif.mjs` dari `www/assets/logo.svg` ke `android/app/src/main/res/drawable/` (ikon kecil wajib monokrom: Android memakai alfanya saja). Notifikasi baru "Gangguan di Desa/Kecamatan Anda" (ringkasan `cache_server 'gangguan_wilayah'`, hanya jenis ber-laporan): masuk lonceng (`gw:<tanggal>`) dan jadwal HP sekali sehari pukul 07.30; `ui.js` mengekspor `bacaGangguan` dan `hum`. TEMUAN: `@capacitor/local-notifications` belum ada di daftar paket terpasang, jadi notifikasi HP sebelumnya tidak pernah jalan (`notif.js` diam bila plugin tak ada). Perlu: `pnpm add @capacitor/local-notifications@^7`, jalankan `node tools/ikon_notif.mjs`, `pnpm run sync`, build, pasang. Belum diuji di HP.