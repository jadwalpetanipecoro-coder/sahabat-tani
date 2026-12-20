import { get, post } from './api.js';
import { q, run } from './db.js';
import { POLA_AWAL, VERSION_CODE } from './config.js';
import { slotCuaca } from './hitung.js';

export const RE_ADM4 = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;
const TTL_CUACA_MS = 180 * 60 * 1000;
const TTL_REF_MS = 24 * 60 * 60 * 1000;
const HARI_MS = 24 * 60 * 60 * 1000;
const JEDA_426_MS = 60 * 60 * 1000;
const JEDA_5XX_MS = [5 * 60 * 1000, 30 * 60 * 1000, 2 * 60 * 60 * 1000, 6 * 60 * 60 * 1000, HARI_MS, 7 * HARI_MS, 30 * HARI_MS];

async function bacaCache(kunci) {
  const rows = await q('SELECT payload_json, diambil_at FROM cache_server WHERE kunci = ?', [kunci]);
  if (!rows.length) return null;
  const waktu = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(rows[0].diambil_at)
    ? `${rows[0].diambil_at.replace(' ', 'T')}Z`
    : rows[0].diambil_at;
  return {
    data: JSON.parse(rows[0].payload_json),
    umurMs: Date.now() - new Date(waktu).getTime()
  };
}

async function simpanCache(kunci, data) {
  await run(
    `INSERT INTO cache_server (kunci, payload_json, diambil_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(kunci) DO UPDATE SET payload_json = excluded.payload_json, diambil_at = excluded.diambil_at`,
    [kunci, JSON.stringify(data)]
  );
}

async function bacaGagal() {
  const c = await bacaCache('gagal_sinkron').catch(() => null);
  return c?.data && typeof c.data === 'object' ? { ...c.data } : {};
}

// Cache cuaca lama yang dipakai saat offline/timeout/5xx/426: stale = true, diambil_at tetap waktu pengambilan asli.
const basi = (c) => (c?.data ? { ...c.data, stale: true } : null);

const jeda426Aktif = (gagalMap) => {
  const entri = gagalMap._v426;
  return Boolean(entri && entri.v === VERSION_CODE && Number(entri.nextAt) > Date.now());
};

async function tunda426() {
  const gagalMap = await bacaGagal();
  gagalMap._v426 = { v: VERSION_CODE, nextAt: Date.now() + JEDA_426_MS };
  await simpanCache('gagal_sinkron', gagalMap).catch(() => {});
}

async function hapusHitunganGagal(keys, gagalMap) {
  let ubah = false;
  for (const k of Array.isArray(keys) ? keys : [keys]) {
    if (k in gagalMap) {
      delete gagalMap[k];
      ubah = true;
    }
  }
  if (ubah) await simpanCache('gagal_sinkron', gagalMap).catch(() => {});
}

// Slot disimpan datar: {waktu (local_datetime), suhu, cuaca, hu, ws}. kode '' = lokasi bawaan server (bawaan: true).
function normalisasiCuaca(kode, res) {
  const slot = slotCuaca(res?.prakiraan?.cuaca).map((s) => ({
    waktu: s.local_datetime || s.datetime || '',
    suhu: s.t ?? '-',
    cuaca: s.weather_desc ?? '-',
    hu: s.hu ?? null,
    ws: s.ws ?? null
  }));
  return {
    adm4: kode,
    bawaan: !kode,
    slot,
    peringatan_dini: Array.isArray(res?.peringatan_dini) ? res.peringatan_dini : [],
    diambil_at: res?.diambil_at || new Date().toISOString()
  };
}

export function normalisasiPola(kode, res) {
  const daftar = Array.isArray(res?.jadwal) ? res.jadwal : [];
  const u = res?.usia_panen;
  if (!daftar.length && !u) return { adm4: kode || 'default', jadwal: POLA_AWAL, usia_panen: null };
  // Rata-rata usia komunitas (bila sampel cukup) menggeser tonggak pindah tanam dan panen.
  const usia = { pindah_tanam: Number(u?.rata_usia_semai_hari), panen: Number(u?.rata_usia_tanam_hari) };
  const sumberUsia = u?.tingkat || 'komunitas_wilayah';
  const jadwal = POLA_AWAL.map((awal) => {
    const cocok = daftar.find((x) => x.jenis === awal.jenis && x.masa === awal.masa && Number(x.urutan_ke) === awal.urutan_ke);
    const dasar = cocok ? { ...awal, hari_target: Number(cocok.hari_rekomendasi) || awal.hari_target, sumber: cocok.sumber } : awal;
    const t = Math.round(usia[awal.jenis]);
    return t > 0 ? { ...dasar, hari_target: t, sumber: sumberUsia } : dasar;
  });
  return { adm4: kode || 'default', jadwal, usia_panen: u ?? null };
}

export function normalisasiReferensi(res) {
  const mentah = Array.isArray(res)
    ? res
    : Array.isArray(res?.referensi_gangguan)
      ? res.referensi_gangguan
      : Array.isArray(res?.gangguan)
        ? res.gangguan
        : [];
  return mentah
    .map((x) => {
      if (typeof x === 'string') return { jenis: x, nama: '' };
      if (!x || typeof x !== 'object') return null;
      const jenis = x.jenis ?? x.kode ?? x.slug ?? x.id ?? '';
      const nama = x.nama ?? x.nama_id ?? x.label ?? x.title ?? '';
      return jenis ? { jenis: String(jenis), nama: String(nama), ...(x.rekomendasi_aksi ? { rekomendasi_aksi: String(x.rekomendasi_aksi) } : {}) } : null; // rekomendasi_aksi dipakai kartu penanganan di home.js
    })
    .filter(Boolean);
}

// opt[] dari /konten-beranda: {nama, kategori, fase, gejala, aksi}; teks saja (gejala/aksi boleh berupa larik).
const teks = (v) => (Array.isArray(v) ? v.join('; ') : String(v ?? ''));
export function normalisasiOpt(res) {
  return (Array.isArray(res?.opt) ? res.opt : [])
    .filter((x) => x && typeof x === 'object' && x.nama)
    .map((x) => ({ nama: teks(x.nama), kategori: teks(x.kategori), fase: teks(x.fase), gejala: teks(x.gejala), aksi: teks(x.aksi) }));
}

// jadwal[] dari /konten-beranda (jadwal_budidaya, urut `urutan`): {judul, waktu, catatan}. Nama kolom dibaca longgar (jenis/masa/hari_* seperti template_jadwal, atau kegiatan/hari/keterangan).
export function normalisasiJadwal(res) {
  return (Array.isArray(res?.jadwal) ? [...res.jadwal] : [])
    .sort((a, b) => (Number(a?.urutan) || 0) - (Number(b?.urutan) || 0))
    .map((x) => {
      if (typeof x === 'string') return { judul: x, waktu: '', catatan: '' };
      if (!x || typeof x !== 'object') return null;
      const ambil = (...k) => teks(k.map((n) => x[n]).find((v) => v != null && v !== ''));
      const masa = ambil('masa'), hari = ambil('hari_target', 'hari_rekomendasi', 'hari_ke', 'hari', 'waktu', 'umur', 'periode', 'fase'), angka = /^\d+$/.test(hari);
      return {
        judul: ambil('kegiatan', 'nama', 'judul', 'aktivitas', 'tahap', 'jenis') || teks(Object.values(x).find((v) => typeof v === 'string' && v)),
        waktu: [masa && (masa === 'semai' ? 'Semai' : masa === 'tanam' ? 'Tanam' : masa), hari && `${angka ? 'hari ' : ''}${hari}${angka ? (masa === 'semai' ? ' HSS' : ' HST') : ''}`].filter(Boolean).join(' · '),
        catatan: ambil('keterangan', 'catatan', 'deskripsi', 'aksi')
      };
    })
    .filter((x) => x?.judul);
}

export async function cariWilayah(kata) {
  const bersih = String(kata || '').trim();
  if (bersih.length < 2) return [];
  const res = await get(`/wilayah?q=${encodeURIComponent(bersih)}`);
  await hapusHitunganGagal('_v426', await bacaGagal());
  return Array.isArray(res) ? res : [];
}

export async function namaWilayahDariKode(kode) {
  if (!RE_ADM4.test(String(kode || ''))) return '';
  const res = await get(`/wilayah?parent=${encodeURIComponent(kode.slice(0, 8))}`);
  await hapusHitunganGagal('_v426', await bacaGagal());
  return Array.isArray(res) ? (res.find((x) => x.kode === kode)?.nama ?? '') : '';
}

// paksa = tarik-segarkan manual: lewati TTL cache dan jeda 426. ok = minimal satu permintaan berhasil.
export async function sinkronBeranda(adm4Kode, { paksa = false } = {}) {
  const kode = RE_ADM4.test(String(adm4Kode || '')) ? adm4Kode : '';
  let berubah = false;
  let kena426 = false;
  let adaSukses = false;
  const gagalMap = await bacaGagal();
  const tertahan426 = !paksa && jeda426Aktif(gagalMap);

  const tugasCuaca = async () => {
    const c = await bacaCache('cuaca').catch(() => null);
    if (!paksa && c && c.data?.adm4 === kode && c.umurMs < TTL_CUACA_MS) return c.data;
    if (tertahan426 || kena426) return basi(c);
    try {
      const segar = normalisasiCuaca(kode, await get(kode ? `/cuaca?adm4=${encodeURIComponent(kode)}` : '/cuaca'));
      await simpanCache('cuaca', segar).catch(() => {});
      berubah = true;
      adaSukses = true;
      return segar;
    } catch (err) {
      if (err?.status === 426) kena426 = true;
      return basi(c);
    }
  };

  const tugasPola = async () => {
    const kunciPola = kode || 'default';
    const c = await bacaCache('pola').catch(() => null);
    if (!paksa && c && c.data?.adm4 === kunciPola && c.umurMs < TTL_REF_MS) return c.data;
    if (tertahan426 || kena426) return c?.data ?? { adm4: kunciPola, jadwal: POLA_AWAL, usia_panen: null };
    try {
      const path = kode ? `/rekomendasi?adm4=${encodeURIComponent(kode)}` : '/rekomendasi';
      const segar = normalisasiPola(kunciPola, await get(path));
      await simpanCache('pola', segar).catch(() => {});
      berubah = true;
      adaSukses = true;
      return segar;
    } catch (err) {
      if (err?.status === 426) kena426 = true;
      return c?.data ?? { adm4: kunciPola, jadwal: POLA_AWAL, usia_panen: null };
    }
  };

  const tugasRef = async () => {
    const c = await bacaCache('referensi_gangguan').catch(() => null);
    if (!paksa && c && c.umurMs < TTL_REF_MS) return c.data;
    if (tertahan426 || kena426) return c?.data ?? [];
    try {
      const segar = normalisasiReferensi(await get('/referensi'));
      await simpanCache('referensi_gangguan', segar).catch(() => {});
      adaSukses = true;
      return segar;
    } catch (err) {
      if (err?.status === 426) kena426 = true;
      return c?.data ?? [];
    }
  };

  // Satu permintaan /konten-beranda mengisi dua cache: 'opt' (hama & penyakit) dan 'jadwal_budidaya'.
  const tugasBeranda = async () => {
    const [c, cj] = await Promise.all([bacaCache('opt').catch(() => null), bacaCache('jadwal_budidaya').catch(() => null)]);
    const lama = { opt: c?.data ?? [], jadwal: cj?.data ?? [] };
    if (!paksa && c && cj?.data?.length && c.umurMs < TTL_REF_MS && cj.umurMs < TTL_REF_MS) return lama; // jadwal kosong = coba ambil lagi
    if (tertahan426 || kena426) return lama;
    try {
      const res = await get('/konten-beranda'), segar = { opt: normalisasiOpt(res), jadwal: normalisasiJadwal(res) };
      await Promise.all([simpanCache('opt', segar.opt), simpanCache('jadwal_budidaya', segar.jadwal)].map((p) => p.catch(() => {})));
      berubah = true;
      adaSukses = true;
      return segar;
    } catch (err) {
      if (err?.status === 426) kena426 = true;
      return lama;
    }
  };

  const [cuaca, pola, referensi, { opt, jadwal }] = await Promise.all([tugasCuaca(), tugasPola(), tugasRef(), tugasBeranda()]);
  if (kena426) await tunda426();
  else if (adaSukses && '_v426' in gagalMap) await hapusHitunganGagal('_v426', await bacaGagal());
  return { cuaca, pola, referensi, opt, jadwal, berubah, ok: adaSukses };
}

export function bulatkanTanggal(tanggalIso) {
  const teks = String(tanggalIso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) throw new Error('Format tanggal tidak valid');
  return `${teks.slice(0, 7)}-01`;
}

// Nilai di luar rentang server dibuang, bukan dipotong: pemotongan memiringkan rata-rata komunitas.
const dalam = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;

export function bentukPayloadSiklus(wilayahKode, siklus, aktivitas = []) {
  if (!RE_ADM4.test(String(wilayahKode || ''))) throw new Error('Kode wilayah ADM4 tidak valid');
  const semai = Math.round(Number(siklus.lama_semai)), tanam = Math.round(Number(siklus.lama_tanam)), hasil = Number(siklus.produktivitas_kg_ha);
  if (!dalam(semai, 1, 60) || !dalam(tanam, 40, 200) || !dalam(hasil, 0, 25000)) {
    throw Object.assign(new Error('Data siklus di luar rentang yang diterima server'), { status: 422 }); // statusGagal: 2 = tidak dikirim lagi
  }
  const terlihat = new Set();
  const kegiatan = [];
  for (const a of aktivitas) {
    if (!['pemupukan', 'penyemprotan', 'penyiraman'].includes(a.jenis)) continue;
    const masa = a.masa === 'semai' ? 'semai' : 'tanam';
    const urutanKe = Math.round(Number(a.urutan_ke)), hariKe = Math.round(Number(a.hari_ke));
    if (!dalam(urutanKe, 1, 20) || !dalam(hariKe, 0, 200)) continue;
    const kunci = `${a.jenis}:${masa}:${urutanKe}`;
    if (terlihat.has(kunci)) continue;
    terlihat.add(kunci);
    kegiatan.push({ jenis: a.jenis, masa, urutan_ke: urutanKe, hari_ke: hariKe });
    if (kegiatan.length >= 60) break;
  }
  return {
    kontribusi_uuid: siklus.kontribusi_uuid || crypto.randomUUID(),
    wilayah_kode: wilayahKode,
    usia_semai_hari: semai,
    usia_tanam_hari: tanam,
    tanggal_panen: bulatkanTanggal(siklus.tanggal_panen),
    produktivitas_kg_ha: hasil,
    kegiatan
  };
}

export function bentukPayloadGangguan(wilayahKode, gangguan) {
  if (!RE_ADM4.test(String(wilayahKode || ''))) throw new Error('Kode wilayah ADM4 tidak valid');
  return {
    gangguan_uuid: gangguan.gangguan_uuid || crypto.randomUUID(),
    wilayah_kode: wilayahKode,
    jenis: gangguan.jenis,
    fase_aktif: gangguan.fase_aktif,
    tanggal_kejadian: bulatkanTanggal(gangguan.tanggal_kejadian),
    keparahan: Math.min(5, Math.max(1, Math.round(Number(gangguan.keparahan || 1)))),
    dari_peringatan: gangguan.dari_peringatan ? 1 : 0,
    terbukti: gangguan.terbukti === 0 ? 0 : 1
  };
}

export async function kirimKontribusiSiklus(profil, siklus, aktivitas = []) {
  if (!profil?.setuju_kontribusi || !RE_ADM4.test(String(profil?.wilayah_kode || ''))) return false;
  const payload = bentukPayloadSiklus(profil.wilayah_kode, siklus, aktivitas);
  await post('/kontribusi', payload);
  return true;
}

export async function kirimKontribusiGangguan(profil, gangguan) {
  if (!profil?.setuju_kontribusi || !RE_ADM4.test(String(profil?.wilayah_kode || ''))) return false;
  const payload = bentukPayloadGangguan(profil.wilayah_kode, gangguan);
  await post('/gangguan', payload);
  return true;
}

const selisihHari = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 86400000));
const statusGagal = (err) => {
  const msg = String(err?.message ?? '');
  if (/duplicate|unique|already exists|sudah ada|23505/i.test(msg)) return 1;
  if (err?.status === 400 || err?.status === 409 || err?.status === 422 || /\b(400|409|422)\b|Format tanggal tidak valid/i.test(msg)) return 2;
  return 0;
};
const is5xx = (err) => {
  const s = Number(err?.status);
  return s ? s >= 500 && s < 600 : /\b5\d{2}\b/.test(String(err?.message ?? ''));
};
const jedaAktif = (entri) => Boolean(entri && typeof entri === 'object' && Number(entri.nextAt) > Date.now());

async function tanganiGagal(tabel, id, uuid, err, gagalMap) {
  const st = statusGagal(err);
  if (st) {
    await hapusHitunganGagal(uuid, gagalMap);
    await run(`UPDATE ${tabel} SET kontribusi_status = ? WHERE id = ?`, [st, id]);
    return st;
  }
  if (!is5xx(err)) return 0;
  // Backoff bertahap agar gangguan 500 sementara tidak membuang antrean permanen.
  const prev = gagalMap[uuid];
  const n = (typeof prev === 'number' ? prev : Number(prev?.n || 0)) + 1;
  const jeda = JEDA_5XX_MS[Math.min(n - 1, JEDA_5XX_MS.length - 1)];
  gagalMap[uuid] = { n, nextAt: Date.now() + jeda };
  await simpanCache('gagal_sinkron', gagalMap).catch(() => {});
  return 0;
}

// Dipanggil saat "Berbagi Data Panen Anonim" dinyalakan: riwayat sebelum hari ini tidak ikut terkirim (persetujuan tidak berlaku surut).
export async function lewatiRiwayat(uid) {
  const hari = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  await run(
    `UPDATE siklus_tanam SET kontribusi_status = 2
     WHERE kontribusi_status = 0 AND tanggal_panen IS NOT NULL AND substr(tanggal_panen, 1, 10) < ?
       AND lahan_id IN (SELECT id FROM lahan WHERE pengguna_id = ?)`,
    [hari, uid]
  );
  await run(
    `UPDATE kejadian_gangguan SET kontribusi_status = 2
     WHERE kontribusi_status = 0 AND tanggal_kejadian IS NOT NULL AND tanggal_kejadian <> '' AND substr(tanggal_kejadian, 1, 10) < ?
       AND siklus_id IN (SELECT s.id FROM siklus_tanam s JOIN lahan l ON l.id = s.lahan_id WHERE l.pengguna_id = ?)`,
    [hari, uid]
  );
}

export async function sinkronAntrean(uid, { paksa = false } = {}) {
  const [profil] = await q('SELECT wilayah_kode, setuju_kontribusi FROM profil_pengguna WHERE id = ?', [uid]);
  if (!profil?.setuju_kontribusi || !RE_ADM4.test(String(profil?.wilayah_kode || ''))) return;

  const gagalMap = await bacaGagal();
  if (!paksa && jeda426Aktif(gagalMap)) return;

  const antrean = await q(
    `SELECT s.id, s.kontribusi_uuid, s.tanggal_mulai_semai AS ms, s.tanggal_tanam AS tt, s.tanggal_panen AS tp,
            s.hasil_kg AS kg, l.luas_m2 AS luas
     FROM siklus_tanam s
     JOIN lahan l ON l.id = s.lahan_id
     WHERE l.pengguna_id = ? AND s.status = 'panen' AND s.kontribusi_status = 0 AND s.tanggal_tanam IS NOT NULL AND s.tanggal_panen IS NOT NULL`,
    [uid]
  );

  for (const s of antrean) {
    const uuid = s.kontribusi_uuid || crypto.randomUUID();
    if (!s.kontribusi_uuid) {
      await run('UPDATE siklus_tanam SET kontribusi_uuid = ? WHERE id = ?', [uuid, s.id]);
    }
    if (!paksa && jedaAktif(gagalMap[uuid])) continue;
    const akt = await q(
      'SELECT jenis, masa, urutan_ke, tanggal FROM aktivitas_lahan WHERE siklus_id = ? AND urutan_ke <= 100 AND sintetis = 0 ORDER BY urutan_ke',
      [s.id]
    );
    const kegiatan = akt.map((a) => ({
      jenis: a.jenis,
      masa: a.masa,
      urutan_ke: a.urutan_ke,
      hari_ke: selisihHari(a.masa === 'semai' ? s.ms : s.tt, a.tanggal)
    }));
    try {
      await kirimKontribusiSiklus(
        profil,
        {
          kontribusi_uuid: uuid,
          lama_semai: selisihHari(s.ms, s.tt),
          lama_tanam: selisihHari(s.tt, s.tp),
          tanggal_panen: s.tp,
          produktivitas_kg_ha: s.luas > 0 && s.kg != null ? Number(s.kg) / (Number(s.luas) / 10000) : NaN // tanpa luas/hasil: ditolak, bukan 0 palsu
        },
        kegiatan
      );
      await hapusHitunganGagal([uuid, '_v426'], gagalMap);
      await run('UPDATE siklus_tanam SET kontribusi_status = 1 WHERE id = ?', [s.id]);
    } catch (err) {
      if (err?.status === 426) return tunda426();
      await tanganiGagal('siklus_tanam', s.id, uuid, err, gagalMap);
    }
  }

  const semuaGangguan = await q(
    `SELECT g.id, g.gangguan_uuid, g.jenis, g.kontribusi_status,
            COALESCE(NULLIF(g.fase_aktif, ''), CASE WHEN s.status = 'semai' THEN 'pra_tanam' ELSE 'vegetatif' END) AS fase_aktif,
            COALESCE(NULLIF(g.tanggal_kejadian, ''), s.tanggal_tanam, s.tanggal_mulai_semai) AS tanggal_kejadian,
            g.keparahan, g.dari_peringatan, g.terbukti
     FROM kejadian_gangguan g
     JOIN siklus_tanam s ON s.id = g.siklus_id
     JOIN lahan l ON l.id = s.lahan_id
     WHERE l.pengguna_id = ? AND g.kontribusi_status IN (0, 1)`,
    [uid]
  );

  const terkirimBulan = new Set();
  const antreanGangguan = [];
  for (const g of semuaGangguan) {
    if (g.kontribusi_status === 1) {
      try {
        terkirimBulan.add(`${g.jenis}:${g.fase_aktif}:${bulatkanTanggal(g.tanggal_kejadian)}`);
      } catch {}
    } else {
      antreanGangguan.push(g);
    }
  }

  for (const g of antreanGangguan) {
    const uuid = g.gangguan_uuid || crypto.randomUUID();
    if (!g.gangguan_uuid) {
      await run('UPDATE kejadian_gangguan SET gangguan_uuid = ? WHERE id = ?', [uuid, g.id]);
    }
    let kunciBulan = '';
    try {
      kunciBulan = `${g.jenis}:${g.fase_aktif}:${bulatkanTanggal(g.tanggal_kejadian)}`;
      if (terkirimBulan.has(kunciBulan)) {
        await hapusHitunganGagal(uuid, gagalMap);
        await run('UPDATE kejadian_gangguan SET kontribusi_status = 1 WHERE id = ?', [g.id]);
        continue;
      }
      if (!paksa && jedaAktif(gagalMap[uuid])) continue;
      await kirimKontribusiGangguan(profil, { ...g, gangguan_uuid: uuid });
      terkirimBulan.add(kunciBulan);
      await hapusHitunganGagal([uuid, '_v426'], gagalMap);
      await run('UPDATE kejadian_gangguan SET kontribusi_status = 1 WHERE id = ?', [g.id]);
    } catch (err) {
      if (err?.status === 426) return tunda426();
      const st = await tanganiGagal('kejadian_gangguan', g.id, uuid, err, gagalMap);
      if (st === 1 && kunciBulan) terkirimBulan.add(kunciBulan);
    }
  }
}