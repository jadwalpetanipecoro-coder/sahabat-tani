// Logika murni Home (tanpa DOM/SQLite) supaya bisa diuji di Node: `pnpm test`.
const p2 = (n) => String(n).padStart(2, '0');
export const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
// Selisih hari dua tanggal 'YYYY-MM-DD' (keduanya dibaca UTC, jadi bebas zona waktu/DST).
// Tambah n hari ke 'YYYY-MM-DD' (UTC, bebas DST). senin(s) = tanggal Senin pekan itu.
export const tambahHari = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
export const senin = (s) => tambahHari(s, -((new Date(s).getUTCDay() + 6) % 7));
export const selisih = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// "2.500" = 2500 (titik ribuan gaya Indonesia), "2,5" / "2.5" = 2,5. Tidak valid -> NaN.
export function angkaDari(s) {
  s = String(s).trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

// Format ringkas untuk label grafik: 1,3 jt / 850 rb / 900.
export function rupiah(n) {
  const a = Math.abs(n), t = n < 0 ? '-' : '';
  if (a >= 999500) return t + (a / 1e6).toFixed(1).replace(/\.0$/, '').replace('.', ',') + ' jt';
  if (a >= 1000) return t + Math.round(a / 1e3) + ' rb';
  return t + Math.round(a);
}
// Rupiah penuh: "Rp 1.250.000" / "-Rp 500". Tanggal 'YYYY-MM-DD' -> 'DD/MM/YY'.
export const rp = (n) => `${n < 0 ? '-' : ''}Rp ${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
export const tgl = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}`;
export const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Tonggak = pindah tanam (akhir semai) & panen (akhir tanam). Bila jatuh tempo, didahulukan: kegiatan rutin yang terlewat tidak boleh menghalangi.
export const tonggak = (x) => x.jenis === 'pindah_tanam' || x.jenis === 'panen';

// Lama masa per siklus (beda tiap daerah): ls = hari semai (HSS pindah tanam), lt = hari tanam (HST panen). NULL = pakai pola.
export const kunciKeg = (x) => `${x.jenis}|${x.masa}|${x.urutan_ke}`;
// s.geser = {kunciKeg: tanggal}: jadwal rutin yang dimajukan/dimundurkan petani (hanya masa berjalan).
// s.hapus = {kunciKeg: 1}: jadwal bawaan yang dihapus petani untuk siklus ini.
export const polaSiklus = (pola, s) => pola.filter((x) => !s.hapus?.[kunciKeg(x)]).map((x) => {
  const g = x.masa === s.status && s.geser?.[kunciKeg(x)];
  if (g) return { ...x, hari_target: selisih(x.masa === 'semai' ? s.ms : s.tt, g) };
  const h = x.jenis === 'pindah_tanam' ? s.ls : x.jenis === 'panen' ? s.lt : null;
  return h ? { ...x, hari_target: h } : x;
});

// Status kegiatan satu lahan. s = {status:'semai'|'tanam', ms, tt}; akt = aktivitas siklus itu (urut id);
// pola = [{jenis, masa, urutan_ke, hari_target}] (hari_target = HSS untuk semai, HST untuk tanam).
// tiba = kegiatan paling awal yang sudah jatuh tempo dan belum dicatat; nanti = berikutnya yang belum jatuh tempo.
export function kegiatan(s, akt, pola, today) {
  const u = selisih(s.status === 'semai' ? s.ms : s.tt, today);
  const kunci = (x) => `${x.jenis}|${x.masa}|${x.urutan_ke}`;
  const sudah = new Set(akt.map(kunci));
  const sisa = polaSiklus(pola, s).filter((x) => x.masa === s.status && !sudah.has(kunci(x))).sort((a, b) => a.hari_target - b.hari_target || a.urutan_ke - b.urutan_ke);
  const due = sisa.filter((x) => x.hari_target <= u);
  const tiba = due.find(tonggak) ?? due[0] ?? null;
  return { u, tiba, telat: tiba ? u - tiba.hari_target : 0, nanti: sisa.find((x) => x.hari_target > u) ?? null, terakhir: akt[akt.length - 1] ?? null };
}
// Ringkasan keuangan siklus yang sudah PANEN. S = [{id, bibit, kg, rp, sewa?}] (bibit = biaya bibit, Rp; sewa = bagian sewa lahan siklus itu, lihat sewaSiklus); A = [{sid, jenis, masa, rp}].
// Hasil = JUMLAH (bagi dengan n untuk rata-rata). Biaya bibit termasuk masa semai, jadi total = semai + tanam = rumus di file SQL.
export function ringkas(S, A) {
  const id = new Set(S.map((s) => s.id)), nol = () => ({ penyiraman: 0, penyemprotan: 0, pemupukan: 0 });
  const jum = (o) => Object.values(o).reduce((t, v) => t + v, 0), sum = (k) => S.reduce((t, s) => t + s[k], 0);
  const semai = { bibit: sum('bibit'), ...nol() }, tanam = nol();
  for (const a of A) if (id.has(a.sid)) (a.masa === 'semai' ? semai : tanam)[a.jenis] += a.rp;
  const sm = jum(semai), tn = jum(tanam), kotor = sum('rp'), sewa = S.reduce((t, s) => t + (s.sewa ?? 0), 0);
  return { n: S.length, semai, tanam, sm, tn, sewa, total: sm + tn + sewa, kotor, bersih: kotor - sm - tn - sewa, kg: sum('kg') };
}
// Periksa isian sewa (tanggal mulai, selesai, biaya teks). Mengembalikan {m, s, b} atau melempar Error berpesan bahasa Indonesia.
const TGL_SEWA = (t) => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) && t >= '2000-01-01' && t <= '2099-12-31';
export function periksaSewa(m, s, b) {
  if (!TGL_SEWA(m) || !TGL_SEWA(s)) throw new Error('Isi tanggal mulai dan selesai sewa');
  if (s < m) throw new Error('Tanggal selesai tidak boleh sebelum mulai');
  const n = angkaDari(b);
  if (!Number.isInteger(n)) throw new Error('Biaya sewa: angka rupiah tanpa desimal');
  return { m, s, b: n };
}
// Pratinjau isian sewa: {hari, perHari} (perHari null bila biaya belum valid); null bila tanggal belum valid atau selesai sebelum mulai.
export function ringkasSewa(m, s, b) {
  if (!TGL_SEWA(m) || !TGL_SEWA(s) || s < m) return null;
  const hari = selisih(m, s) + 1, n = angkaDari(b);
  return { hari, perHari: Number.isInteger(n) ? Math.round(n / hari) : null };
}
// Tanggal selesai sewa untuk sewa yang mulai pada m dan berlangsung `bulan` bulan (hari terakhir = sehari sebelum tanggal yang sama di bulan ke-n; tanggal 29-31 dipangkas ke akhir bulan).
export function akhirSewa(m, bulan) {
  const [y, mo, d] = m.split('-').map(Number), a = new Date(Date.UTC(y, mo - 1 + bulan, 1));
  a.setUTCDate(Math.min(d, new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 0)).getUTCDate()));
  return tambahHari(a.toISOString().slice(0, 10), -1);
}
// "365 hari (± 1 tahun)", "100 hari (± 3 bulan)", "20 hari".
export function lamaTeks(h) {
  if (h < 45) return `${h} hari`;
  const b = Math.round(h / 30.4), t = Math.floor(b / 12), s = b % 12;
  return `${angka(h)} hari (± ${[t && `${t} tahun`, s && `${s} bulan`].filter(Boolean).join(' ')})`;
}
// Keadaan satu sewa terhadap hari ini: k = 'nanti' | 'jalan' | 'selesai', teks = penjelasan singkat.
export function faseSewa(w, today) {
  if (today < w.m) return { k: 'nanti', teks: `Mulai ${selisih(today, w.m)} hari lagi` };
  if (today > w.s) return { k: 'selesai', teks: `Berakhir ${tgl(w.s)}` };
  const sisa = selisih(today, w.s);
  return { k: 'jalan', teks: sisa ? `Berjalan · sisa ${sisa} hari` : 'Berjalan · berakhir hari ini' };
}
// Status kepemilikan lahan dari daftar sewanya W = [{m, s}]: tanpa sewa = Milik Sendiri; yang berjalan didahulukan, lalu yang akan mulai terdekat, lalu yang terakhir berakhir.
export function statusSewa(W, today) {
  if (!W.length) return { k: 'milik', teks: 'Milik Sendiri' };
  const L = W.map((w) => ({ w, ...faseSewa(w, today) })), a = L.find((x) => x.k === 'jalan') ?? L.filter((x) => x.k === 'nanti').sort((p, q) => (p.w.m < q.w.m ? -1 : 1))[0] ?? [...L].sort((p, q) => (p.w.s < q.w.s ? 1 : -1))[0];
  return { k: a.k, teks: `Sewa · ${a.teks}` };
}
// Biaya sewa lahan yang jatuh pada satu siklus [ms, tp] ('YYYY-MM-DD', kedua ujung ikut). w = {m, s, b}: sewa dari m sampai s (ujung ikut) berbiaya b.
// Biaya dibagi rata per hari sewa; siklus menanggung hari yang tumpang-tindih dengannya, jadi sewa yang melebihi satu siklus terbagi ke tiap siklusnya. Dibulatkan per sewa per siklus.
export const bagianSewa = (w, ms, tp) => {
  const hari = selisih(w.m > ms ? w.m : ms, w.s < tp ? w.s : tp) + 1;
  return hari > 0 ? Math.round((w.b * hari) / (selisih(w.m, w.s) + 1)) : 0;
};
export const sewaSiklus = (W, ms, tp) => W.reduce((t, w) => t + bagianSewa(w, ms, tp), 0);
// Usia (hari) satu siklus. s = {ms, tt, tp}. sm = masa semai (berjalan sampai tanam), tn = masa tanam (null bila belum tanam), total = semai sampai panen (null bila belum panen).
export function usia(s, today) {
  return { sm: selisih(s.ms, s.tt ?? today), tn: s.tt ? selisih(s.tt, s.tp ?? today) : null, total: s.tp ? selisih(s.ms, s.tp) : null };
}
// Rata-rata per siklus PANEN: jumlah kegiatan per (masa, jenis) dan usia. S = [{id, us, ut}]; A = [{sid, jenis, masa}].
export function rataKegiatan(S, A) {
  const id = new Set(S.map((s) => s.id)), n = S.length || 1, nol = () => ({ penyiraman: 0, penyemprotan: 0, pemupukan: 0 });
  const r = { n: S.length, semai: nol(), tanam: nol(), us: S.reduce((t, s) => t + s.us, 0) / n, ut: S.reduce((t, s) => t + s.ut, 0) / n };
  for (const a of A) if (id.has(a.sid)) r[a.masa][a.jenis] += 1 / n;
  return r;
}
// Rencana kegiatan ke depan tiap lahan aktif. L = [{sid, nama, status, ms, tt}]; akt = [{siklus_id, jenis, masa, urutan_ke}]; pola seperti `kegiatan`.
// Masa berjalan dihitung dari tanggalnya. Saat masih semai, masa tanam ikut diproyeksikan dengan anggapan pindah tanam tepat pada jadwalnya (atau hari ini bila sudah lewat), jadi jadwal sampai panen terlihat.
// Yang lewat jatuh tempo dan belum dicatat tampil di tanggal jadwalnya (asal = true, titik merah) DAN di hari ini (telat = hari terlambat).
export function rencana(L, akt, pola, today) {
  const kunci = (x) => `${x.jenis}|${x.masa}|${x.urutan_ke}`, out = [];
  for (const l of L) {
    if (!l.sid) continue;
    const P = polaSiklus(pola, l), pt = P.find((x) => x.jenis === 'pindah_tanam');
    const sudah = new Set(akt.filter((a) => a.siklus_id === l.sid).map(kunci));
    const semai = l.status === 'semai', tanam = semai && pt ? tambahHari(l.ms, pt.hari_target) : null;
    const masa = [[l.status, semai ? l.ms : l.tt, true]];
    if (tanam) masa.push(['tanam', tanam > today ? tanam : today, false]); // proyeksi: tanpa "terlambat"
    for (const [m, dasar, nyata] of masa) {
      for (const x of P) {
        if (x.masa !== m || sudah.has(kunci(x))) continue;
        const due = tambahHari(dasar, x.hari_target), telat = nyata ? Math.max(0, selisih(due, today)) : 0;
        const e = { jenis: x.jenis, urutan_ke: x.urutan_ke, rp: 0, nama: l.nama, rencana: true, telat, sid: l.sid, masa: m, due, nyata };
        if (telat) out.push({ ...e, t: due, asal: true });
        out.push({ ...e, t: telat ? today : due });
      }
    }
  }
  return out;
}

// Rencana tambahan buatan pengguna -> entri kalender; yang terlewat tampil di tanggalnya dan di hari ini. R = [{id, jenis, t, nama}].
export const rencanaTambahan = (R, today) => R.flatMap((r) => {
  const telat = Math.max(0, selisih(r.t, today));
  const e = { ...r, t: telat ? today : r.t, telat, urutan_ke: 101, rp: 0, rencana: true, k: 'r' };
  return telat ? [{ ...e, t: r.t, asal: true }, e] : [e];
});

// Slot cuaca persis seperti web: prakiraan.cuaca (larik 2D BMKG) -> datar, buang yang kosong, maks 8. Larik datar hasil simpanan juga lolos. Slot pertama = yang sedang berlaku.
export const slotCuaca = (kelompok, maks = 8) => (Array.isArray(kelompok) ? kelompok.flat().filter(Boolean).slice(0, maks) : []);
// Tidak dipakai lagi (salah baca `x.t`; cache menyimpan `waktu`). Dibiarkan agar impor di tes lama tidak putus; hapus bersama tesnya.
export const cuacaKe = (slot, now, jam) => slot.find((x) => new Date(x.t).getTime() >= now.getTime() + jam * 36e5) ?? null;
// Halaman grafik panen. panen urut lama -> baru. hal 0 = `per` panen terbaru, 1 = sebelumnya, dst. Halaman terlama tetap penuh `per` batang
// (menumpang sebagian halaman sebelumnya). Mengembalikan {d, hal (sudah dibatasi), maks, dari (indeks panen pertama di d)}.
export function halamanPanen(panen, hal, per = 6) {
  const maks = Math.max(0, Math.ceil(panen.length / per) - 1), h = Math.min(Math.max(hal, 0), maks), dari = Math.max(0, panen.length - (h + 1) * per);
  return { d: panen.slice(dari, dari + per), hal: h, maks, dari };
}

// Bulan + tahun tanggal 'YYYY-MM-DD' untuk judul navigasi panen: 'Apr 2026'.
export const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const bulanTahun = (t) => `${BULAN_PENDEK[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`;

// Kegiatan yang lupa dicatat: n kali, total r dibagi rata (sisa ke yang terakhir), tanggal tersebar rata di antara dari dan sampai ('YYYY-MM-DD').
export const sebarKeg = (dari, sampai, n, r) => Array.from({ length: n }, (_, i) => [tambahHari(dari, Math.round(((i + 1) * selisih(dari, sampai)) / (n + 1))), i === n - 1 ? r - Math.floor(r / n) * (n - 1) : Math.floor(r / n)]);
// SQL penyisipan kegiatan satu masa. daftar = [[jenis, n, total]]; sid angka dari SQLite. urutan_ke lanjut dari yang ada (<= 100), jadi jadwal rutin yang sama ikut tercentang.
export const sqlKeg = (sid, masa, daftar, dari, sampai) => daftar.flatMap(([j, n, r]) => sebarKeg(dari, sampai, n, r).map(([t, rp]) => `INSERT INTO aktivitas_lahan (siklus_id, jenis, masa, urutan_ke, tanggal, pengeluaran, sintetis) VALUES (${Number(sid)}, '${j}', '${masa}', (SELECT COALESCE(MAX(urutan_ke), 0) + 1 FROM aktivitas_lahan WHERE siklus_id = ${Number(sid)} AND jenis = '${j}' AND masa = '${masa}' AND urutan_ke <= 100), '${t}', ${rp}, 1);`)).join('');