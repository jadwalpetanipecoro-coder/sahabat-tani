// Data dummy Sahabat Tani. Tempel di Console chrome://inspect (lihat dummy.md). HAPUS = true untuk membuang.
(async () => {
  const HAPUS = false;
  const uid = Number(localStorage.getItem('uid')) || 1; // lahan demo milik akun yang sedang masuk
  const db = window.Capacitor.Plugins.CapacitorSQLite;
  const p2 = (n) => String(n).padStart(2, '0');
  const ymd = (x) => `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`;
  const d = (lalu) => { const x = new Date(); x.setDate(x.getDate() - lalu); return `'${ymd(x)}'`; }; // lalu < 0 = hari depan

  // Hanya lahan id 9001-9003 yang disentuh; data asli aman.
  const L = 'lahan_id BETWEEN 9001 AND 9003', S = `SELECT id FROM siklus_tanam WHERE ${L}`;
  let sql = ['rencana_kegiatan', 'jadwal_ubah', 'jadwal_hapus', 'kejadian_gangguan', 'aktivitas_lahan'].map((t) => `DELETE FROM ${t} WHERE siklus_id IN (${S});`).join('')
    + `DELETE FROM siklus_tanam WHERE ${L}; DELETE FROM sewa_lahan WHERE ${L}; DELETE FROM lahan WHERE id BETWEEN 9001 AND 9003; DELETE FROM cache_server WHERE kunci = 'cuaca';`;

  if (!HAPUS) {
    sql += `INSERT INTO lahan (id, nama_lahan, luas_m2, pengguna_id) VALUES (9001, 'Demo Utara', 2500, ${uid}), (9002, 'Demo Timur', 1800, ${uid}), (9003, 'Demo Selatan', 3000, ${uid});`;
    const keg = (sid, jenis, masa, ke, lalu, rp) => { sql += `INSERT INTO aktivitas_lahan (siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran) VALUES (${sid}, '${jenis}', '${masa}', ${ke}, ${d(lalu)}, ${rp});`; };

    // Sudah panen: [id, lahan, semai (hari lalu), lama semai, lama tanam, bibit kg, hasil kg, hasil Rp]. 9016 sengaja rugi.
    for (const [id, l, a, us, ut, bibit, kg, rp] of [
      [9011, 9001, 500, 21, 95, 15, 1450, 9400000], [9012, 9001, 370, 23, 92, 15, 1620, 11300000], [9013, 9001, 240, 20, 98, 16, 1780, 12800000],
      [9014, 9002, 480, 22, 90, 11, 980, 6400000], [9015, 9002, 350, 21, 94, 11, 1150, 8100000], [9016, 9002, 220, 24, 96, 12, 180, 1100000],
      [9017, 9003, 150, 21, 93, 18, 2100, 15200000]]) {
      sql += `INSERT INTO siklus_tanam (id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg, tanggal_tanam, tanggal_panen, status, fase_aktif, hasil_kg, hasil_rp) VALUES (${id}, ${l}, ${d(a)}, ${bibit}, 14000, ${d(a - us)}, ${d(a - us - ut)}, 'panen', 'panen', ${kg}, ${rp});`;
      const f = 1 + (id % 5) / 10; // biaya beda tiap siklus
      const biaya = (x) => Math.round(x * f);
      [7, 14].forEach((h, i) => keg(id, 'penyiraman', 'semai', i + 1, a - h, biaya(20000)));
      keg(id, 'pemupukan', 'semai', 1, a - 10, biaya(75000));
      keg(id, 'penyemprotan', 'semai', 1, a - 16, biaya(40000));
      [14, 35, 55].forEach((h, i) => keg(id, 'pemupukan', 'tanam', i + 1, a - us - h, biaya(350000)));
      [21, 45].forEach((h, i) => keg(id, 'penyemprotan', 'tanam', i + 1, a - us - h, biaya(120000)));
      [7, 28, 49, 70].forEach((h, i) => keg(id, 'penyiraman', 'tanam', i + 1, a - us - h, biaya(50000)));
    }

    // Aktif: Utara masa tanam 20 HST (pemupukan terlambat), Timur masa semai 10 HSS. Selatan kosong.
    sql += `INSERT INTO siklus_tanam (id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg, tanggal_tanam, status, fase_aktif) VALUES (9021, 9001, ${d(41)}, 15, 14000, ${d(20)}, 'tanam', 'vegetatif');`;
    sql += `INSERT INTO siklus_tanam (id, lahan_id, tanggal_mulai_semai, jumlah_bibit_kg, harga_bibit_per_kg) VALUES (9022, 9002, ${d(10)}, 11, 14000);`;
    keg(9021, 'penyiraman', 'semai', 1, 34, 20000);
    keg(9021, 'penyiraman', 'semai', 2, 27, 20000);
    keg(9021, 'penyiraman', 'tanam', 101, 2, 45000);
    keg(9022, 'penyiraman', 'semai', 1, 3, 15000);
    keg(9022, 'penyemprotan', 'semai', 101, 0, 35000);
    sql += `INSERT INTO rencana_kegiatan (siklus_id, jenis, tanggal) VALUES (9021, 'penyemprotan', ${d(-2)}), (9022, 'pemupukan', ${d(-5)});`;

    // Sewa contoh Demo Utara: dua tahun, melewati beberapa siklus (dibagi per hari ke tiap siklus).
    sql += `INSERT INTO sewa_lahan (lahan_id, tanggal_mulai, tanggal_selesai, biaya) VALUES (9001, ${d(540)}, ${d(-190)}, 9000000);`;

    // Cuaca contoh: tiap jam selama 7 hari.
    const slot = [...Array(168)].map((_, i) => { const x = new Date(Date.now() + (i * 36e5) + 18e5); return { t: `${ymd(x)}T${p2(x.getHours())}:${p2(x.getMinutes())}`, suhu: 25 + ((x.getHours() + 18) % 24 < 12 ? 5 : 1) + (i % 3), cuaca: ['Cerah', 'Berawan', 'Hujan Ringan'][Math.floor(i / 3) % 3] }; });
    sql += `INSERT INTO cache_server (kunci, payload_json, diambil_at) VALUES ('cuaca', '${JSON.stringify({ slot })}', ${d(0)});`;
  }

  await db.execute({ database: 'jtp', statements: sql.replace(/;\s*/g, ';\n'), transaction: true });
  console.log(HAPUS ? 'Data dummy dihapus' : 'Data dummy masuk');
  location.reload();
})();