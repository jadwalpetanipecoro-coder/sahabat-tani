import test from 'node:test';
import assert from 'node:assert/strict';

const dbMock = { query: async () => ({ values: [] }), run: async () => ({}) };
globalThis.window ??= {};
globalThis.window.location ??= { protocol: 'http:', hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' };
globalThis.window.Capacitor = { Plugins: { CapacitorSQLite: dbMock } };
const { bulatkanTanggal, bentukPayloadSiklus, bentukPayloadGangguan, cariWilayah, namaWilayahDariKode, normalisasiPola, normalisasiReferensi, kirimKontribusiGangguan, sinkronAntrean, sinkronBeranda } = await import('../www/js/sinkron.js');

test('bulatkanTanggal membulatkan ke tanggal 1', () => {
  assert.equal(bulatkanTanggal('2026-12-17'), '2026-12-01');
  assert.throws(() => bulatkanTanggal('17-12-2026'));
});

test('bentukPayloadSiklus sesuai KontribusiSiklusIn tanpa data pribadi', () => {
  const hasil = bentukPayloadSiklus(
    '35.09.05.2009',
    {
      kontribusi_uuid: '11111111-1111-4111-8111-111111111111',
      lama_semai: 21,
      lama_tanam: 95,
      tanggal_panen: '2026-12-19',
      produktivitas_kg_ha: 6450,
      nama_petani: 'Budi',
      biaya_rp: 5000000
    },
    [
      { jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_ke: 14, biaya: 450000 },
      { jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_ke: 15, biaya: 200000 }
    ]
  );
  assert.equal(hasil.tanggal_panen, '2026-12-01');
  assert.equal('tipe' in hasil, false);
  assert.equal('nama_petani' in hasil, false);
  assert.equal('biaya_rp' in hasil, false);
  assert.equal(hasil.kegiatan.length, 1);
  assert.equal('biaya' in hasil.kegiatan[0], false);
});

test('bentukPayloadGangguan sesuai KontribusiGangguanIn', () => {
  const hasil = bentukPayloadGangguan('35.09.05.2009', {
    gangguan_uuid: '22222222-2222-4222-8222-222222222222',
    jenis: 'wereng',
    fase_aktif: 'vegetatif',
    tanggal_kejadian: '2026-12-28',
    keparahan: 3
  });
  assert.equal(hasil.tanggal_kejadian, '2026-12-01');
  assert.equal('tipe' in hasil, false);
  assert.throws(() => bentukPayloadGangguan('3509052009', { jenis: 'wereng' }));
});

test('namaWilayahDariKode ambil nama desa dari /wilayah?parent', async () => {
  assert.equal(await namaWilayahDariKode('invalid'), '');
  const asli = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /\/wilayah\?parent=35\.09\.05$/);
    return new Response(JSON.stringify([{ kode: '35.09.05.2009', nama: 'Sruni' }]), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
  try {
    assert.equal(await namaWilayahDariKode('35.09.05.2009'), 'Sruni');
  } finally {
    globalThis.fetch = asli;
  }
});

test('normalisasiReferensi tahan berbagai bentuk respons /referensi', () => {
  assert.deepEqual(
    normalisasiReferensi({ referensi_gangguan: [{ kode: 'wereng', nama_id: 'Wereng Coklat' }, 'blas'] }),
    [
      { jenis: 'wereng', nama: 'Wereng Coklat' },
      { jenis: 'blas', nama: '' }
    ]
  );
  assert.deepEqual(normalisasiReferensi([{ slug: 'tikus', label: 'Tikus' }]), [{ jenis: 'tikus', nama: 'Tikus' }]);
  assert.deepEqual(normalisasiReferensi(null), []);
});

test('kirimKontribusiGangguan kirim ke /gangguan hanya jika setuju_kontribusi', async () => {
  assert.equal(await kirimKontribusiGangguan({ setuju_kontribusi: 0, wilayah_kode: '35.09.05.2009' }, {}), false);
  const asli = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/gangguan$/);
    const body = JSON.parse(init.body);
    assert.equal(body.tanggal_kejadian, '2026-12-01');
    assert.equal(body.terbukti, 1);
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const ok = await kirimKontribusiGangguan(
      { setuju_kontribusi: 1, wilayah_kode: '35.09.05.2009' },
      { jenis: 'wereng', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-17', keparahan: 2, dari_peringatan: 0, terbukti: 1 }
    );
    assert.equal(ok, true);
  } finally {
    globalThis.fetch = asli;
  }
});

test('sinkronAntrean deduplikasi sebulan & lintas sesi, tangani 500 duplikat, dan tandai tanggal rusak', async () => {
  const updates = [];
  let panggilan = 0;
  dbMock.query = async ({ statement: sql, values }) => {
    if (sql.includes('profil_pengguna')) return { values: [{ wilayah_kode: '35.09.05.2009', setuju_kontribusi: 1 }] };
    if (sql.includes('FROM siklus_tanam')) return { values: [] };
    if (sql.includes('FROM kejadian_gangguan')) {
      return {
        values: [
          { id: 10, kontribusi_status: 1, gangguan_uuid: '11111111-1111-4111-8111-111111111111', jenis: 'penggerek', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-05', keparahan: 2, dari_peringatan: 0, terbukti: 1 },
          { id: 1, kontribusi_status: 0, gangguan_uuid: '33333333-3333-4333-8333-333333333333', jenis: 'wereng', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-17', keparahan: 2, dari_peringatan: 0, terbukti: 1 },
          { id: 2, kontribusi_status: 0, gangguan_uuid: '44444444-4444-4444-8444-444444444444', jenis: 'wereng', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-18', keparahan: 2, dari_peringatan: 0, terbukti: 1 },
          { id: 5, kontribusi_status: 0, gangguan_uuid: '77777777-7777-4777-8777-777777777777', jenis: 'penggerek', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-20', keparahan: 2, dari_peringatan: 0, terbukti: 1 },
          { id: 3, kontribusi_status: 0, gangguan_uuid: '55555555-5555-4555-8555-555555555555', jenis: 'tikus', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-19', keparahan: 2, dari_peringatan: 0, terbukti: 1 },
          { id: 4, kontribusi_status: 0, gangguan_uuid: '66666666-6666-4666-8666-666666666666', jenis: 'blas', fase_aktif: 'vegetatif', tanggal_kejadian: 'invalid', keparahan: 2, dari_peringatan: 0, terbukti: 1 }
        ]
      };
    }
    return { values: [] };
  };
  dbMock.run = async ({ statement, values }) => {
    if (statement.startsWith('UPDATE')) updates.push(values);
  };

  const asli = globalThis.fetch;
  globalThis.fetch = async () => (++panggilan === 1
    ? new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })
    : new Response(JSON.stringify({ detail: 'duplicate key value violates unique constraint' }), { status: 500, headers: { 'content-type': 'application/json' } }));
  try {
    await sinkronAntrean(1);
    assert.equal(panggilan, 2);
    assert.deepEqual(updates, [[1], [2], [5], [1, 3], [2, 4]]);
  } finally {
    globalThis.fetch = asli;
  }
});

test('sinkronAntrean backoff hingga 30 hari, paksa lewati jeda, offline tanpa jeda', async () => {
  const uuid = '88888888-8888-4888-8888-888888888888';
  const updates = [];
  let cachePayload = null;
  let panggilan = 0;
  let kini = 1700000000000;
  const asliFetch = globalThis.fetch;
  const asliNow = Date.now;
  Date.now = () => kini;

  dbMock.query = async ({ statement: sql, values }) => {
    if (sql.includes('profil_pengguna')) return { values: [{ wilayah_kode: '35.09.05.2009', setuju_kontribusi: 1 }] };
    if (sql.includes('FROM siklus_tanam')) return { values: [] };
    if (sql.includes('cache_server')) return { values: cachePayload ? [{ payload_json: cachePayload, diambil_at: new Date().toISOString() }] : [] };
    if (sql.includes('FROM kejadian_gangguan')) {
      return {
        values: [{ id: 7, kontribusi_status: 0, gangguan_uuid: uuid, jenis: 'wereng', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-17', keparahan: 2, dari_peringatan: 0, terbukti: 1 }]
      };
    }
    return { values: [] };
  };
  dbMock.run = async ({ statement, values }) => {
    if (statement.includes('cache_server')) cachePayload = values[1];
    if (statement.startsWith('UPDATE')) updates.push(values);
  };

  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  try {
    await sinkronAntrean(1);
    assert.deepEqual(updates, []);
    assert.equal(cachePayload, null);

    globalThis.fetch = async () => {
      panggilan += 1;
      return panggilan <= 2
        ? new Response('Internal Server Error', { status: 500 })
        : new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    };
    await sinkronAntrean(1);
    await sinkronAntrean(1);
    assert.equal(panggilan, 1);
    assert.deepEqual(JSON.parse(cachePayload), { [uuid]: { n: 1, nextAt: kini + 5 * 60 * 1000 } });

    await sinkronAntrean(1, { paksa: true });
    assert.equal(panggilan, 2);
    assert.deepEqual(JSON.parse(cachePayload), { [uuid]: { n: 2, nextAt: kini + 30 * 60 * 1000 } });

    kini += 30 * 60 * 1000;
    await sinkronAntrean(1);
    assert.equal(panggilan, 3);
    assert.deepEqual(updates, [[7]]);
    assert.equal(cachePayload, '{}');

    cachePayload = JSON.stringify({ [uuid]: { n: 10, nextAt: kini - 1 } });
    globalThis.fetch = async () => new Response('Internal Server Error', { status: 500 });
    await sinkronAntrean(1);
    assert.deepEqual(JSON.parse(cachePayload), { [uuid]: { n: 11, nextAt: kini + 30 * 24 * 60 * 60 * 1000 } });
  } finally {
    globalThis.fetch = asliFetch;
    Date.now = asliNow;
  }
});

test('sinkronAntrean tunda 1 jam saat HTTP 426 tanpa ubah status, lalu lanjut saat VERSION_CODE naik', async () => {
  const { VERSION_CODE } = await import('../www/js/config.js');
  const uuidS = '99999999-9999-4999-8999-999999999999';
  const uuidG = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const updates = [];
  let cachePayload = null;
  let panggilan = 0;
  let kini = 1700000000000;
  const asliFetch = globalThis.fetch;
  const asliNow = Date.now;
  Date.now = () => kini;

  dbMock.query = async ({ statement: sql }) => {
    if (sql.includes('profil_pengguna')) return { values: [{ wilayah_kode: '35.09.05.2009', setuju_kontribusi: 1 }] };
    if (sql.includes('FROM siklus_tanam')) {
      return { values: [{ id: 9, kontribusi_uuid: uuidS, ms: '2026-08-01', tt: '2026-08-21', tp: '2026-11-25', kg: 1500, luas: 2500 }] };
    }
    if (sql.includes('cache_server')) {
      return { values: cachePayload ? [{ payload_json: cachePayload, diambil_at: new Date(kini).toISOString() }] : [] };
    }
    if (sql.includes('FROM kejadian_gangguan')) {
      return { values: [{ id: 8, kontribusi_status: 0, gangguan_uuid: uuidG, jenis: 'wereng', fase_aktif: 'vegetatif', tanggal_kejadian: '2026-12-17', keparahan: 2, dari_peringatan: 0, terbukti: 1 }] };
    }
    return { values: [] };
  };
  dbMock.run = async ({ statement, values }) => {
    if (statement.includes('cache_server')) cachePayload = values[1];
    if (statement.startsWith('UPDATE')) updates.push(values);
  };

  globalThis.fetch = async () => {
    panggilan += 1;
    return new Response(JSON.stringify({ detail: 'Upgrade Required' }), {
      status: 426,
      headers: { 'content-type': 'application/json' }
    });
  };
  try {
    await sinkronAntrean(1);
    assert.equal(panggilan, 1);
    assert.deepEqual(updates, []);
    assert.deepEqual(JSON.parse(cachePayload), { _v426: { v: VERSION_CODE, nextAt: kini + 60 * 60 * 1000 } });

    await sinkronAntrean(1);
    assert.equal(panggilan, 1);

    kini += 60 * 60 * 1000;
    await sinkronAntrean(1);
    assert.equal(panggilan, 2);

    cachePayload = JSON.stringify({ _v426: { v: VERSION_CODE - 1, nextAt: kini + 60 * 60 * 1000 } });
    globalThis.fetch = async () => {
      panggilan += 1;
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    };
    await sinkronAntrean(1);
    assert.equal(panggilan, 4);
    assert.equal(cachePayload, '{}');
    assert.deepEqual(updates, [[9], [8]]);
  } finally {
    globalThis.fetch = asliFetch;
    Date.now = asliNow;
  }
});

test('sinkronBeranda tahan /cuaca, /rekomendasi, /referensi saat 426 dan lepas sesudah 1 jam', async () => {
  const { VERSION_CODE } = await import('../www/js/config.js');
  let cachePayload = null;
  let panggilan = 0;
  let kini = 1700000000000;
  const asliFetch = globalThis.fetch;
  const asliNow = Date.now;
  Date.now = () => kini;

  dbMock.query = async ({ statement: sql, values }) => {
    if (sql.includes('cache_server') && values?.[0] === 'gagal_sinkron' && cachePayload) {
      return { values: [{ payload_json: cachePayload, diambil_at: new Date(kini).toISOString() }] };
    }
    return { values: [] };
  };
  dbMock.run = async ({ statement, values }) => {
    if (statement.includes('cache_server') && values[0] === 'gagal_sinkron') cachePayload = values[1];
  };

  globalThis.fetch = async () => {
    panggilan += 1;
    return new Response(JSON.stringify({ detail: 'Upgrade Required' }), {
      status: 426,
      headers: { 'content-type': 'application/json' }
    });
  };
  try {
    await sinkronBeranda('35.09.05.2009');
    const setelah426 = panggilan;
    assert.ok(setelah426 >= 1 && setelah426 <= 4);
    assert.deepEqual(JSON.parse(cachePayload), { _v426: { v: VERSION_CODE, nextAt: kini + 60 * 60 * 1000 } });

    await sinkronBeranda('35.09.05.2009');
    assert.equal(panggilan, setelah426);

    kini += 60 * 60 * 1000;
    globalThis.fetch = async () => {
      panggilan += 1;
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const res = await sinkronBeranda('35.09.05.2009');
    assert.equal(panggilan, setelah426 + 4);
    assert.equal(res.berubah, true);
    assert.equal(cachePayload, '{}');
  } finally {
    globalThis.fetch = asliFetch;
    Date.now = asliNow;
  }
});

test('cariWilayah dan namaWilayahDariKode hapus _v426 tanpa sentuh backoff UUID', async () => {
  const uuid = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const { VERSION_CODE } = await import('../www/js/config.js');
  const entriUuid = { n: 2, nextAt: Date.now() + 60000 };
  const awal = () => JSON.stringify({ _v426: { v: VERSION_CODE, nextAt: Date.now() + 3600000 }, [uuid]: entriUuid });
  let cachePayload = awal();
  const asliFetch = globalThis.fetch;

  dbMock.query = async ({ statement: sql, values }) => {
    if (sql.includes('cache_server') && values?.[0] === 'gagal_sinkron' && cachePayload) {
      return { values: [{ payload_json: cachePayload, diambil_at: new Date().toISOString() }] };
    }
    return { values: [] };
  };
  dbMock.run = async ({ statement, values }) => {
    if (statement.includes('cache_server') && values[0] === 'gagal_sinkron') cachePayload = values[1];
  };

  globalThis.fetch = async (url) => new Response(
    String(url).includes('?q=') ? '[]' : JSON.stringify([{ kode: '35.09.05.2009', nama: 'Sruni' }]),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
  try {
    assert.deepEqual(await cariWilayah('sr'), []);
    assert.deepEqual(JSON.parse(cachePayload), { [uuid]: entriUuid });

    cachePayload = awal();
    assert.equal(await namaWilayahDariKode('35.09.05.2009'), 'Sruni');
    assert.deepEqual(JSON.parse(cachePayload), { [uuid]: entriUuid });
  } finally {
    globalThis.fetch = asliFetch;
  }
});
test('sinkronAntrean tandai 409 integritas DB sebagai status 2', async () => {
  const updates = [];
  let panggilan = 0;
  dbMock.query = async ({ statement: sql }) => {
    if (sql.includes('profil_pengguna')) return { values: [{ wilayah_kode: '35.09.05.2009', setuju_kontribusi: 1 }] };
    if (sql.includes('FROM kejadian_gangguan')) {
      return {
        values: [{
          id: 12,
          kontribusi_status: 0,
          gangguan_uuid: '44444444-4444-4444-8444-444444444444',
          jenis: 'wereng',
          fase_aktif: 'vegetatif',
          tanggal_kejadian: '2026-12-17',
          keparahan: 2,
          dari_peringatan: 0,
          terbukti: 1
        }]
      };
    }
    return { values: [] };
  };
  dbMock.run = async ({ statement, values }) => {
    if (statement.startsWith('UPDATE')) updates.push(values);
  };

  const asli = globalThis.fetch;
  globalThis.fetch = async () => {
    panggilan += 1;
    return new Response(
      JSON.stringify({ detail: 'Data bertentangan dengan aturan database' }),
      { status: 409, headers: { 'content-type': 'application/json' } }
    );
  };
  try {
    await sinkronAntrean(1);
    assert.equal(panggilan, 1);
    assert.deepEqual(updates, [[2, 12]]);
  } finally {
    globalThis.fetch = asli;
  }
});

test('normalisasiPola geser tonggak dari usia_panen dan simpan tingkat', () => {
  const res = normalisasiPola('35.09.05.2009', {
    jadwal: [{ jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_rekomendasi: 12, sumber: 'komunitas_kecamatan' }],
    usia_panen: { jumlah_siklus: 6, rata_usia_semai_hari: 19.6, rata_usia_tanam_hari: 92.4, tingkat: 'komunitas_kecamatan' }
  });
  const pt = res.jadwal.find((x) => x.jenis === 'pindah_tanam');
  const pn = res.jadwal.find((x) => x.jenis === 'panen');
  assert.equal(pt.hari_target, 20);
  assert.equal(pt.sumber, 'komunitas_kecamatan');
  assert.equal(pn.hari_target, 92);
  assert.equal(pn.sumber, 'komunitas_kecamatan');
  const kosong = normalisasiPola('35.09.05.2009', { jadwal: [], usia_panen: { rata_usia_semai_hari: 0, rata_usia_tanam_hari: null } });
  assert.equal(kosong.jadwal.find((x) => x.jenis === 'pindah_tanam').sumber, undefined);
});

test('sinkronAntrean saring aktivitas sintetis = 0', async () => {
  const kueri = [];
  let payload = null;
  dbMock.query = async ({ statement: sql }) => {
    kueri.push(sql);
    if (sql.includes('profil_pengguna')) return { values: [{ wilayah_kode: '35.09.05.2009', setuju_kontribusi: 1 }] };
    if (sql.includes('FROM siklus_tanam')) return { values: [{ id: 1, kontribusi_uuid: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', ms: '2026-08-01', tt: '2026-08-21', tp: '2026-11-25', kg: 1500, luas: 2500 }] };
    return { values: [] };
  };
  dbMock.run = async () => {};
  const asli = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    payload = JSON.parse(init.body);
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    await sinkronAntrean(1);
    assert.ok(kueri.some((q) => q.includes('FROM aktivitas_lahan') && q.includes('sintetis = 0')));
    assert.deepEqual(payload.kegiatan, []);
  } finally {
    globalThis.fetch = asli;
  }
});

// ---- Cuaca: prakiraan.cuaca (2D BMKG) -> slot datar maks 8; wilayah kosong tetap ambil /cuaca ----
const slotBmkg = (i) => ({ local_datetime: `2026-12-20 ${String((i * 3) % 24).padStart(2, '0')}:00:00`, datetime: `2026-12-20T00:00:00Z`, t: 25 + i, hu: 70 + i, ws: 5 + i, weather_desc: `Cerah ${i}` });
const jalankanCuaca = async (kode, cuaca) => {
  const urls = [];
  let simpan = null;
  const asliFetch = globalThis.fetch;
  dbMock.query = async () => ({ values: [] });
  dbMock.run = async ({ statement, values }) => { if (statement.includes('cache_server') && values[0] === 'cuaca') simpan = JSON.parse(values[1]); };
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    const badan = String(url).includes('/cuaca') ? { adm4: kode || '35.09.05.2009', prakiraan: cuaca === null ? null : { cuaca }, peringatan_dini: [] } : {};
    return new Response(JSON.stringify(badan), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    await sinkronBeranda(kode);
    return { urls, simpan };
  } finally {
    globalThis.fetch = asliFetch;
  }
};

test('cuaca: 2D -> datar, buang null, maks 8 slot (0, 1, 5, 12 slot)', async () => {
  for (const [kelompok, harap] of [
    [[], 0],
    [[[slotBmkg(0)]], 1],
    [[[slotBmkg(0), null, slotBmkg(1)], [slotBmkg(2), slotBmkg(3), slotBmkg(4)]], 5],
    [[0, 1, 2, 3].map((g) => [0, 1, 2].map((i) => slotBmkg(g * 3 + i))), 8]
  ]) {
    const { simpan } = await jalankanCuaca('35.09.05.2009', kelompok);
    assert.equal(simpan.slot.length, harap);
  }
  const { simpan } = await jalankanCuaca('35.09.05.2009', [[slotBmkg(0), slotBmkg(1)]]);
  assert.deepEqual(simpan.slot[1], { waktu: '2026-12-20 03:00:00', suhu: 26, cuaca: 'Cerah 1', hu: 71, ws: 6 });
  assert.equal(simpan.bawaan, false);
});

test('cuaca: prakiraan null (BMKG kosong) -> slot kosong tanpa galat', async () => {
  const { simpan } = await jalankanCuaca('35.09.05.2009', null);
  assert.deepEqual(simpan.slot, []);
});

test('cuaca: wilayah_kode kosong tetap ambil /cuaca tanpa adm4 dan ditandai bawaan', async () => {
  const { urls, simpan } = await jalankanCuaca('', [[slotBmkg(0)]]);
  const u = urls.find((x) => x.includes('/cuaca'));
  assert.ok(u && !u.includes('adm4'));
  assert.equal(simpan.adm4, '');
  assert.equal(simpan.bawaan, true);
  assert.equal(simpan.slot.length, 1);
  const { urls: urls2 } = await jalankanCuaca('35.09.05.2009', [[slotBmkg(0)]]);
  assert.ok(urls2.some((x) => x.includes('/cuaca?adm4=35.09.05.2009')));
});

test('sinkronBeranda paksa melewati TTL cache; ok false saat offline', async () => {
  const kode = '35.09.05.2009';
  let n = 0;
  const asli = globalThis.fetch;
  dbMock.query = async ({ statement, values }) => (statement.includes('cache_server') && values?.[0] === 'cuaca'
    ? { values: [{ payload_json: JSON.stringify({ adm4: kode, slot: [] }), diambil_at: new Date().toISOString() }] }
    : { values: [] });
  dbMock.run = async () => ({});
  globalThis.fetch = async () => { n += 1; return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    await sinkronBeranda(kode);
    const biasa = n; // cuaca masih segar: hanya pola, referensi, dan opt
    const r = await sinkronBeranda(kode, { paksa: true });
    assert.equal(n - biasa, 4);
    assert.equal(r.ok, true);
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    assert.equal((await sinkronBeranda(kode, { paksa: true })).ok, false);
  } finally {
    globalThis.fetch = asli;
  }
});

test('sinkronBeranda offline: cuaca kedaluwarsa tetap dikembalikan lengkap dengan peringatan_dini dan stale', async () => {
  const kode = '35.09.05.2009', asli = globalThis.fetch;
  const lama = { adm4: kode, bawaan: false, slot: [{ waktu: '2026-12-19 03:00:00', suhu: 26 }], peringatan_dini: [{ kode: 'hujan', nama: 'Hujan Lebat', fase_rentan: 'vegetatif', rekomendasi_aksi: 'Periksa saluran air' }], diambil_at: '2026-12-19T00:00:00Z' };
  dbMock.query = async ({ values }) => (values?.[0] === 'cuaca' ? { values: [{ payload_json: JSON.stringify(lama), diambil_at: '2020-01-01 00:00:00' }] } : { values: [] });
  dbMock.run = async () => ({});
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  try {
    const r = await sinkronBeranda(kode);
    assert.equal(r.ok, false);
    assert.equal(r.cuaca.stale, true);
    assert.equal(r.cuaca.diambil_at, lama.diambil_at);
    assert.deepEqual(r.cuaca.peringatan_dini, lama.peringatan_dini);
  } finally {
    globalThis.fetch = asli;
  }
});

test('opt: /konten-beranda disimpan di cache_server dan dibaca lagi saat offline', async () => {
  const kode = '35.09.05.2009', asli = globalThis.fetch;
  const opt = [{ nama: 'Wereng', kategori: 'hama', fase: 'vegetatif', gejala: 'Daun menguning', aksi: 'Pantau dua kali seminggu' }];
  const jadwal = [{ urutan: 3, jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_target: 14 }, { urutan: 2, kegiatan: 'Tanam', hari: '21 HSS' }, { urutan: 1, kegiatan: 'Semai', hari: '0 HSS', keterangan: 'Rendam benih' }];
  let simpan = null, simpanJ = null;
  dbMock.query = async ({ values }) => (values?.[0] === 'opt' && simpan ? { values: [{ payload_json: simpan, diambil_at: '2020-01-01 00:00:00' }] } : { values: [] });
  dbMock.run = async ({ statement, values }) => { if (statement.includes('cache_server') && values[0] === 'opt') simpan = values[1]; if (statement.includes('cache_server') && values[0] === 'jadwal_budidaya') simpanJ = values[1]; };
  globalThis.fetch = async (url) => new Response(JSON.stringify(String(url).includes('/konten-beranda') ? { wilayah: {}, opt, jadwal } : {}), { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const on = await sinkronBeranda(kode);
    assert.deepEqual(JSON.parse(simpan), opt);
    assert.deepEqual(on.opt, opt);
    assert.deepEqual(JSON.parse(simpanJ), [{ judul: 'Semai', waktu: '0 HSS', catatan: 'Rendam benih' }, { judul: 'Tanam', waktu: '21 HSS', catatan: '' }, { judul: 'pemupukan', waktu: 'Tanam · hari 14 HST', catatan: '' }]); // urut `urutan`
    assert.deepEqual(on.jadwal, JSON.parse(simpanJ));
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    assert.deepEqual((await sinkronBeranda(kode)).opt, opt); // cache 2020 lewat TTL 24 jam, tetap dipakai
  } finally {
    globalThis.fetch = asli;
  }
});