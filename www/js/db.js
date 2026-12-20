// Plugin dipanggil lewat bridge native Capacitor.Plugins: tanpa bundler, tanpa import npm.
const P = window.Capacitor?.Plugins?.CapacitorSQLite;
const database = 'jtp';
// Akun yang sedang masuk (banyak akun di satu HP). Diisi app.js saat masuk; semua query data memakai sesi.uid.
export const sesi = { uid: 0 };
// Pesan galat bila username/email sudah dipakai akun LAIN (id = akun yang sedang diubah; 0 = akun baru), kalau tidak null.
export async function bentrok(username, email, id = 0) {
  const [r] = await q('SELECT SUM(username = ?) AS u, SUM(email = ?) AS e FROM profil_pengguna WHERE id <> ?', [username, email, id]);
  return r.u ? 'Username sudah dipakai' : r.e ? 'Email sudah dipakai' : null;
}

export const q = async (statement, values = []) =>
  ((await P.query({ database, statement, values })).values ?? []).filter((r) => !r.ios_columns); // iOS: baris pertama = nama kolom
export const run = (statement, values = []) => P.run({ database, statement, values, transaction: true });
// Plugin Android memecah skrip hanya di ";\n"; pernyataan sebaris setelah yang pertama diabaikan diam-diam.
export const exec = (statements, transaction = false) => P.execute({ database, statements: statements.replace(/;\s*/g, ';\n'), transaction });

export async function openDb() {
  if (!P || window.Capacitor.getPlatform() === 'web') throw new Error('SQLite hanya jalan di Android/iOS: npx cap run android|ios');
  try {
    await P.createConnection({ database, version: 1, encrypted: false, mode: 'no-encryption', readonly: false });
  } catch (e) {
    if (!/already exists/i.test(String(e?.message ?? e))) throw e;
  }
  const opened = typeof P.isDBOpen === 'function' ? (await P.isDBOpen({ database })).result : false;
  if (!opened) {
    try {
      await P.open({ database, readonly: false });
    } catch (e) {
      if (!/already open/i.test(String(e?.message ?? e))) throw e;
    }
  }
  await exec('PRAGMA foreign_keys = ON;');
  if ((await q("SELECT 1 AS x FROM sqlite_master WHERE name = 'profil_pengguna'")).length) await migrasi();
  else await buatSkema();
  // Rencana kegiatan di luar jadwal. IF NOT EXISTS = sekaligus migrasi HP lama.
  await exec("CREATE TABLE IF NOT EXISTS rencana_kegiatan (id INTEGER PRIMARY KEY, siklus_id INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE, jenis TEXT NOT NULL CHECK (jenis IN ('pemupukan','penyemprotan','penyiraman')), tanggal TEXT NOT NULL);", true);
  // Jadwal rutin (pola) yang diubah petani.
  await exec('CREATE TABLE IF NOT EXISTS jadwal_ubah (siklus_id INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE, jenis TEXT NOT NULL, masa TEXT NOT NULL, urutan_ke INTEGER NOT NULL, tanggal TEXT NOT NULL, PRIMARY KEY (siklus_id, jenis, masa, urutan_ke));', true);
  // Jadwal rutin (pola) yang dihapus petani.
  await exec('CREATE TABLE IF NOT EXISTS jadwal_hapus (siklus_id INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE, jenis TEXT NOT NULL, masa TEXT NOT NULL, urutan_ke INTEGER NOT NULL, PRIMARY KEY (siklus_id, jenis, masa, urutan_ke));', true);
  // Sewa lahan: biaya untuk rentang tanggal tertentu (bisa melebihi satu siklus); dibagi per hari ke siklus yang tumpang-tindih (bagianSewa di hitung.js).
  await exec("CREATE TABLE IF NOT EXISTS sewa_lahan (id INTEGER PRIMARY KEY, lahan_id INTEGER NOT NULL REFERENCES lahan(id) ON DELETE CASCADE, tanggal_mulai TEXT NOT NULL, tanggal_selesai TEXT NOT NULL, biaya INTEGER NOT NULL CHECK (biaya >= 0), CHECK (tanggal_selesai >= tanggal_mulai));", true);
  // Cache respons server (/cuaca, /rekomendasi, /referensi).
  await exec('CREATE TABLE IF NOT EXISTS cache_server (kunci TEXT PRIMARY KEY, payload_json TEXT NOT NULL, diambil_at TEXT NOT NULL);', true);
  // Lama masa per siklus (hari), NULL = bawaan pola. Berlaku untuk HP baru dan lama.
  // Dicek per kolom: HP yang sempat menjalankan v0.1.36 hanya punya lama_semai.
  for (const k of ['lama_semai', 'lama_tanam']) {
    if (!(await q("SELECT 1 AS x FROM pragma_table_info('siklus_tanam') WHERE name = ?", [k])).length) await exec(`ALTER TABLE siklus_tanam ADD COLUMN ${k} INTEGER NULL;`, true);
  }
  for (const [k, def] of [['fase_aktif', 'TEXT NULL'], ['kontribusi_uuid', 'TEXT NULL'], ['kontribusi_status', 'INTEGER NOT NULL DEFAULT 0']]) {
    if (!(await q("SELECT 1 AS x FROM pragma_table_info('siklus_tanam') WHERE name = ?", [k])).length) await exec(`ALTER TABLE siklus_tanam ADD COLUMN ${k} ${def};`, true);
  }
  if (!(await q("SELECT 1 AS x FROM pragma_table_info('aktivitas_lahan') WHERE name = 'sintetis'")).length) await exec('ALTER TABLE aktivitas_lahan ADD COLUMN sintetis INTEGER NOT NULL DEFAULT 0 CHECK (sintetis IN (0,1));', true);
  await migrasiGangguan();
}

async function buatSkema() {
  // Komentar & PRAGMA dibuang: plugin memecah skrip di ';' dan PRAGMA tidak boleh di dalam transaksi.
  const sql = (await (await fetch('db/00_APK_local_sqlite.sql')).text()).replace(/--.*$/gm, '').replace(/^\s*PRAGMA.*$/gm, '');
  await exec(sql, true);
  await exec('PRAGMA user_version = 4;');
}

// Tabel kejadian_gangguan & migrasi skema lama (fase/tanggal/status_kirim -> fase_aktif/tanggal_kejadian/kontribusi_status).
async function migrasiGangguan() {
  await exec(`CREATE TABLE IF NOT EXISTS kejadian_gangguan (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    siklus_id INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE,
    gangguan_uuid TEXT NOT NULL UNIQUE,
    jenis TEXT NOT NULL,
    fase_aktif TEXT NOT NULL,
    tanggal_kejadian TEXT NOT NULL,
    keparahan INTEGER NOT NULL DEFAULT 2 CHECK (keparahan BETWEEN 1 AND 5),
    dari_peringatan INTEGER NOT NULL DEFAULT 0 CHECK (dari_peringatan IN (0, 1)),
    terbukti INTEGER NOT NULL DEFAULT 1 CHECK (terbukti IN (0, 1)),
    kontribusi_status INTEGER NOT NULL DEFAULT 0 CHECK (kontribusi_status IN (0, 1, 2)),
    UNIQUE (siklus_id, jenis, fase_aktif, tanggal_kejadian)
  );`, true);

  const kolG = new Set((await q("SELECT name FROM pragma_table_info('kejadian_gangguan')")).map((r) => r.name));
  const fallbackTgl = "COALESCE((SELECT COALESCE(tanggal_tanam, tanggal_mulai_semai) FROM siklus_tanam s WHERE s.id = kejadian_gangguan.siklus_id), date('now'))";

  if (kolG.has('fase') || kolG.has('tanggal')) {
    const ada = (...k) => k.filter((x) => kolG.has(x));
    const col = (p, ...k) => ada(...k).map((x) => `NULLIF(${p}${x}, '')`);
    const selFase = `COALESCE(${[...col('', 'fase_aktif', 'fase'), "'vegetatif'"].join(', ')})`;
    const rawTgl = `COALESCE(${[...col('', 'tanggal_kejadian', 'tanggal'), 'NULL'].join(', ')})`;
    const rawTglG2 = `COALESCE(${[...col('g2.', 'tanggal_kejadian', 'tanggal'), 'NULL'].join(', ')})`;
    const urutSiklus = `(SELECT COUNT(*) FROM kejadian_gangguan g2 WHERE g2.siklus_id = kejadian_gangguan.siklus_id AND (${rawTglG2} IS NOT NULL OR g2.id < kejadian_gangguan.id))`;
    const tglUnik = `date(${fallbackTgl}, '+' || ${urutSiklus} || ' days')`;
    const selTgl = `COALESCE(${rawTgl}, ${tglUnik})`;
    const selUuid = kolG.has('gangguan_uuid') ? "COALESCE(NULLIF(gangguan_uuid, ''), lower(hex(randomblob(16))))" : 'lower(hex(randomblob(16)))';
    const selStat = kolG.has('kontribusi_status') ? 'COALESCE(kontribusi_status, 0)' : (kolG.has('status_kirim') ? 'COALESCE(status_kirim, 0)' : '0');
    await exec(`CREATE TABLE kejadian_gangguan_baru (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      siklus_id INTEGER NOT NULL REFERENCES siklus_tanam(id) ON DELETE CASCADE,
      gangguan_uuid TEXT NOT NULL UNIQUE,
      jenis TEXT NOT NULL,
      fase_aktif TEXT NOT NULL,
      tanggal_kejadian TEXT NOT NULL,
      keparahan INTEGER NOT NULL DEFAULT 2 CHECK (keparahan BETWEEN 1 AND 5),
      dari_peringatan INTEGER NOT NULL DEFAULT 0 CHECK (dari_peringatan IN (0, 1)),
      terbukti INTEGER NOT NULL DEFAULT 1 CHECK (terbukti IN (0, 1)),
      kontribusi_status INTEGER NOT NULL DEFAULT 0 CHECK (kontribusi_status IN (0, 1, 2)),
      UNIQUE (siklus_id, jenis, fase_aktif, tanggal_kejadian)
    );
    INSERT OR IGNORE INTO kejadian_gangguan_baru (id, siklus_id, gangguan_uuid, jenis, fase_aktif, tanggal_kejadian, keparahan, dari_peringatan, terbukti, kontribusi_status)
      SELECT id, siklus_id, ${selUuid}, jenis, ${selFase}, ${selTgl}, COALESCE(keparahan, 2), COALESCE(dari_peringatan, 0), COALESCE(terbukti, 1), ${selStat}
      FROM kejadian_gangguan
      ORDER BY CASE WHEN ${rawTgl} IS NOT NULL THEN 0 ELSE 1 END, id;
    DROP TABLE kejadian_gangguan;
    ALTER TABLE kejadian_gangguan_baru RENAME TO kejadian_gangguan;`, true);
  } else {
    for (const [k, def] of [
      ['gangguan_uuid', 'TEXT NULL'],
      ['fase_aktif', "TEXT NOT NULL DEFAULT 'vegetatif'"],
      ['tanggal_kejadian', 'TEXT NULL'],
      ['dari_peringatan', 'INTEGER NOT NULL DEFAULT 0'],
      ['terbukti', 'INTEGER NOT NULL DEFAULT 1'],
      ['kontribusi_status', 'INTEGER NOT NULL DEFAULT 0']
    ]) {
      if (!kolG.has(k)) await exec(`ALTER TABLE kejadian_gangguan ADD COLUMN ${k} ${def};`, true);
    }
    const urutSiklus = "(SELECT COUNT(*) FROM kejadian_gangguan g2 WHERE g2.siklus_id = kejadian_gangguan.siklus_id AND (NULLIF(g2.tanggal_kejadian, '') IS NOT NULL OR g2.id < kejadian_gangguan.id))";
    const tglUnik = `date(${fallbackTgl}, '+' || ${urutSiklus} || ' days')`;
    await exec(`UPDATE kejadian_gangguan SET tanggal_kejadian = ${tglUnik} WHERE tanggal_kejadian IS NULL OR tanggal_kejadian = '';`, true);
  }
  await exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_gangguan_uuid ON kejadian_gangguan(gangguan_uuid);', true);
  await exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_gangguan_siklus ON kejadian_gangguan(siklus_id, jenis, fase_aktif, tanggal_kejadian);', true);
  await exec('CREATE INDEX IF NOT EXISTS idx_gangguan_antrean ON kejadian_gangguan(kontribusi_status);', true);
}

// HP lama: v1 belum punya kolom email; v2 hanya satu akun (id = 1). Definisi kolom = sama dengan 00_APK_local_sqlite.sql.
async function migrasi() {
  if (!(await q("SELECT 1 AS x FROM pragma_table_info('profil_pengguna') WHERE name = 'email'")).length) {
    await exec("ALTER TABLE profil_pengguna ADD COLUMN email TEXT NULL CHECK (email IS NULL OR (length(email) BETWEEN 5 AND 254 AND email LIKE '%_@_%.__%'));", true);
  }
  if (!(await q("SELECT 1 AS x FROM pragma_table_info('profil_pengguna') WHERE name = 'tanggal_daftar'")).length) {
    // v3: SQLite tidak bisa membuang CHECK (id = 1), jadi tabel dibangun ulang. Lahan lama diberikan ke akun lama (satu-satunya).
    await exec(`CREATE TABLE profil_baru (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, kode_pemulihan_hash TEXT NULL, nama_pengguna TEXT NOT NULL, foto_path TEXT NULL, wilayah_kode TEXT NULL CHECK (wilayah_kode IS NULL OR length(wilayah_kode) = 13), wilayah_nama TEXT NULL, setuju_kontribusi INTEGER NOT NULL DEFAULT 0 CHECK (setuju_kontribusi IN (0,1)), email TEXT NULL CHECK (email IS NULL OR (length(email) BETWEEN 5 AND 254 AND email LIKE '%_@_%.__%')), tanggal_daftar TEXT NULL);
      INSERT INTO profil_baru (id, username, password_hash, kode_pemulihan_hash, nama_pengguna, foto_path, wilayah_kode, setuju_kontribusi, email) SELECT id, username, password_hash, kode_pemulihan_hash, nama_pengguna, foto_path, wilayah_kode, setuju_kontribusi, email FROM profil_pengguna;
      DROP TABLE profil_pengguna;
      ALTER TABLE profil_baru RENAME TO profil_pengguna;
      CREATE UNIQUE INDEX uq_pengguna_email ON profil_pengguna (email);
      ALTER TABLE lahan ADD COLUMN pengguna_id INTEGER NULL REFERENCES profil_pengguna(id) ON DELETE CASCADE;
      UPDATE lahan SET pengguna_id = (SELECT MIN(id) FROM profil_pengguna);
      CREATE INDEX idx_lahan_pengguna ON lahan (pengguna_id);`, true);
    await exec('PRAGMA user_version = 3;');
  }
  if (!(await q("SELECT 1 AS x FROM pragma_table_info('profil_pengguna') WHERE name = 'wilayah_nama'")).length) {
    await exec('ALTER TABLE profil_pengguna ADD COLUMN wilayah_nama TEXT NULL;', true);
  }
  if ((await q("SELECT 1 AS x FROM pragma_table_info('profil_pengguna') WHERE name = 'foto_path'")).length) {
    // v4: buang foto_path lewat rebuild. foreign_keys dimatikan DI LUAR transaksi agar DROP tidak men-cascade-hapus lahan.
    await exec('PRAGMA foreign_keys = OFF;');
    try {
      await exec(`CREATE TABLE profil_baru (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, kode_pemulihan_hash TEXT NULL, nama_pengguna TEXT NOT NULL, wilayah_kode TEXT NULL CHECK (wilayah_kode IS NULL OR length(wilayah_kode) = 13), wilayah_nama TEXT NULL, setuju_kontribusi INTEGER NOT NULL DEFAULT 0 CHECK (setuju_kontribusi IN (0,1)), email TEXT NULL CHECK (email IS NULL OR (length(email) BETWEEN 5 AND 254 AND email LIKE '%_@_%.__%')), tanggal_daftar TEXT NULL);
        INSERT INTO profil_baru (id, username, password_hash, kode_pemulihan_hash, nama_pengguna, wilayah_kode, wilayah_nama, setuju_kontribusi, email, tanggal_daftar) SELECT id, username, password_hash, kode_pemulihan_hash, nama_pengguna, wilayah_kode, wilayah_nama, setuju_kontribusi, email, tanggal_daftar FROM profil_pengguna;
        DROP TABLE profil_pengguna;
        ALTER TABLE profil_baru RENAME TO profil_pengguna;
        CREATE UNIQUE INDEX uq_pengguna_email ON profil_pengguna (email);`, true);
    } finally {
      await exec('PRAGMA foreign_keys = ON;');
    }
    await exec('PRAGMA user_version = 4;');
  }
}