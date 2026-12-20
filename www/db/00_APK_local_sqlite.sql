-- ============================================================
-- DATABASE APK (SQLite di HP, Capacitor + @capacitor-community/sqlite). 6 tabel. Banyak akun di satu HP: lahan milik satu pengguna (lahan.pengguna_id), data lain ikut lewat lahan.
-- Dihitung, bukan disimpan: HST/HSS, jadwal/pengingat, total pengeluaran, bersih, rata-rata, grafik, peringatan hama.
-- Tanggal TEXT 'YYYY-MM-DD'. Rupiah INTEGER. id = INTEGER (rowid).
-- WAJIB tiap koneksi dibuka: PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;
-- Migrasi: naikkan PRAGMA user_version + skrip ALTER (v2 = kolom email, v3 = banyak akun: profil bukan lagi id=1 + tanggal_daftar + lahan.pengguna_id, v4 = tanpa foto_path, lihat db.js). SQLCipher diaktifkan di tahap akhir sebelum build rilis.
-- ============================================================
PRAGMA journal_mode = WAL;
PRAGMA user_version = 4;

CREATE TABLE profil_pengguna (
  id                  INTEGER PRIMARY KEY,
  username            TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash       TEXT NOT NULL,          -- argon2id/PBKDF2 (salt ikut di string hash)
  kode_pemulihan_hash TEXT NULL,              -- "Lupa password?" tanpa server
  nama_pengguna       TEXT NOT NULL,
  wilayah_kode        TEXT NULL CHECK (wilayah_kode IS NULL OR length(wilayah_kode) = 13),  -- desa (adm4), mis. 35.09.08.2001
  wilayah_nama        TEXT NULL,              -- nama desa dari server (/wilayah), ditampilkan di profil
  setuju_kontribusi   INTEGER NOT NULL DEFAULT 0 CHECK (setuju_kontribusi IN (0,1)),
  email               TEXT NULL CHECK (email IS NULL OR (length(email) BETWEEN 5 AND 254 AND email LIKE '%_@_%.__%')),  -- huruf kecil; untuk pemulihan lewat email (v2). NULL = akun lama; unik (indeks di bawah)
  tanggal_daftar      TEXT NULL                -- 'YYYY-MM-DD'; NULL = akun lama (sebelum v3)
);
CREATE UNIQUE INDEX uq_pengguna_email ON profil_pengguna (email);

CREATE TABLE lahan (
  id         INTEGER PRIMARY KEY,
  nama_lahan TEXT NOT NULL,
  luas_m2    REAL NOT NULL CHECK (luas_m2 > 0),
  pengguna_id INTEGER NULL REFERENCES profil_pengguna(id) ON DELETE CASCADE   -- pemilik lahan; kolom terakhir = sama dengan hasil migrasi v3
);
CREATE INDEX idx_lahan_pengguna ON lahan (pengguna_id);

-- 1 lahan bisa ditanam berkali-kali, hanya 1 siklus aktif per lahan.
-- fase_aktif DIKUNCI sesuai konfirmasi petani; tidak pernah berubah otomatis karena umur hari.
CREATE TABLE siklus_tanam (
  id                  INTEGER PRIMARY KEY,
  lahan_id            INTEGER NOT NULL REFERENCES lahan(id) ON DELETE CASCADE,
  tanggal_mulai_semai TEXT NOT NULL,
  jumlah_bibit_kg     REAL NOT NULL CHECK (jumlah_bibit_kg > 0),
  harga_bibit_per_kg  INTEGER NOT NULL CHECK (harga_bibit_per_kg >= 0),
  tanggal_tanam       TEXT NULL,
  tanggal_panen       TEXT NULL,
  status              TEXT NOT NULL DEFAULT 'semai' CHECK (status IN ('semai','tanam','panen')),
  fase_aktif          TEXT NOT NULL DEFAULT 'pra_tanam'
    CHECK (fase_aktif IN ('pra_tanam','pindah_tanam','vegetatif','generatif','pematangan','panen')),
  hasil_kg            REAL NULL CHECK (hasil_kg IS NULL OR hasil_kg >= 0),
  hasil_rp            INTEGER NULL CHECK (hasil_rp IS NULL OR hasil_rp >= 0),
  kontribusi_uuid     TEXT NULL,              -- UUID acak, dibuat saat panen
  kontribusi_status   INTEGER NOT NULL DEFAULT 0 CHECK (kontribusi_status IN (0,1,2)),  -- 0 belum, 1 terkirim, 2 ditolak server
  CHECK (
    (status = 'semai' AND fase_aktif = 'pra_tanam' AND tanggal_tanam IS NULL AND tanggal_panen IS NULL AND hasil_kg IS NULL AND hasil_rp IS NULL) OR
    (status = 'tanam' AND fase_aktif IN ('pindah_tanam','vegetatif','generatif','pematangan') AND tanggal_tanam IS NOT NULL AND tanggal_panen IS NULL AND hasil_kg IS NULL AND hasil_rp IS NULL) OR
    (status = 'panen' AND fase_aktif = 'panen' AND tanggal_tanam IS NOT NULL AND tanggal_panen IS NOT NULL AND hasil_kg IS NOT NULL AND hasil_rp IS NOT NULL)
  ),
  CHECK (tanggal_tanam IS NULL OR tanggal_tanam >= tanggal_mulai_semai),
  CHECK (tanggal_panen IS NULL OR tanggal_panen >= tanggal_tanam)
);
CREATE INDEX        idx_siklus_lahan ON siklus_tanam (lahan_id);
CREATE UNIQUE INDEX uq_siklus_aktif  ON siklus_tanam (lahan_id) WHERE status <> 'panen';

-- urutan_ke + UNIQUE: cegah ketukan ganda; app isi MAX(urutan_ke)+1 dalam satu transaksi.
CREATE TABLE aktivitas_lahan (
  id          INTEGER PRIMARY KEY,
  siklus_id   INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE,
  jenis       TEXT NOT NULL CHECK (jenis IN ('pemupukan','penyemprotan','penyiraman')),
  masa        TEXT NOT NULL CHECK (masa IN ('semai','tanam')),
  urutan_ke   INTEGER NOT NULL CHECK (urutan_ke >= 1),
  tanggal     TEXT NOT NULL,
  pengeluaran INTEGER NOT NULL DEFAULT 0 CHECK (pengeluaran >= 0),
  sintetis    INTEGER NOT NULL DEFAULT 0 CHECK (sintetis IN (0,1)),
  UNIQUE (siklus_id, jenis, masa, urutan_ke)
);

-- Laporan hama/padi ambruk + feedback peringatan dini (dari_peringatan=1: petani menjawab peringatan;
-- terbukti=0 berarti peringatan tidak terjadi). Laporan mandiri wajib terbukti=1.
-- jenis tanpa CHECK: kode dari referensi_gangguan, jenis baru tidak perlu migrasi di semua HP.
CREATE TABLE kejadian_gangguan (
  id              INTEGER PRIMARY KEY,
  gangguan_uuid   TEXT NOT NULL UNIQUE,       -- UUID acak; server pakai untuk cegah data ganda
  siklus_id       INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE,
  jenis           TEXT NOT NULL,
  fase_aktif      TEXT NOT NULL CHECK (fase_aktif IN ('pra_tanam','pindah_tanam','vegetatif','generatif','pematangan')),
  tanggal_kejadian TEXT NOT NULL,
  keparahan       INTEGER NOT NULL DEFAULT 1 CHECK (keparahan BETWEEN 1 AND 5),
  dari_peringatan INTEGER NOT NULL DEFAULT 0 CHECK (dari_peringatan IN (0,1)),
  terbukti        INTEGER NOT NULL DEFAULT 1 CHECK (terbukti IN (0,1)),
  kontribusi_status INTEGER NOT NULL DEFAULT 0 CHECK (kontribusi_status IN (0,1,2)),   -- 0 belum, 1 terkirim, 2 ditolak server
  CHECK (dari_peringatan = 1 OR terbukti = 1),
  UNIQUE (siklus_id, jenis, fase_aktif, tanggal_kejadian)
);

-- Data dari API (kunci: 'pola' | 'cuaca' | 'referensi_gangguan'). Bukan data pribadi; boleh dibuang.
CREATE TABLE cache_server (
  kunci        TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  diambil_at   TEXT NOT NULL
) WITHOUT ROWID;

-- ---- Aturan app (tanpa tabel tambahan) ----
-- Fase: saat umur melewati ambang, tampilkan banner "Sudah masuk fase X?"; jika "Belum", fase tetap.
-- Input tanggal: date picker diisi tanggal HARI INI perangkat (min = awal fase, max = hari ini); jadwal target hanya teks acuan.
-- Jadwal: hari_target dari riwayat sendiri (>=2 siklus panen) > cache 'pola' > template server.
--   Tertunda = item pola (jenis,masa,urutan_ke) yang belum ada di aktivitas_lahan; 'pindah_tanam' (HSS) & 'panen' (HST) ikut pola.
-- Peringatan hama (offline): item referensi_gangguan dengan fase_aktif siklus di fase_rentan DAN slot cuaca hu >= min_kelembapan /
--   ws >= min_angin_ws (null = tidak dipakai) -> tampil banner -> jawaban Ya/Tidak disimpan ke kejadian_gangguan (dari_peringatan=1).
-- Total pengeluaran = bibit_kg*harga + SUM(aktivitas.pengeluaran); bersih = hasil_rp - total; usia semai/tanam = selisih tanggal.
-- Kontribusi (setuju_kontribusi=1, status='panen', kontribusi_status=0), TANPA uang/nama/email/foto/koordinat:
--   {kontribusi_uuid, wilayah_kode(13), usia_semai_hari, usia_tanam_hari, tanggal_panen (DIBULATKAN ke tanggal 1 bulan itu),
--    produktivitas_kg_ha = hasil_kg/(luas_m2/10000), kegiatan:[[jenis,masa,urutan_ke,hari_ke],...]}
--   Gangguan: {gangguan_uuid, wilayah_kode, jenis, fase_aktif, tanggal_kejadian (dibulatkan sama), keparahan, dari_peringatan, terbukti}