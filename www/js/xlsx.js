// Berkas cadangan .xlsx: tulis (lembar berwarna sesuai tema, zip tanpa kompresi) dan baca (zip + inflate bawaan WebView). Murni, tanpa DOM/SQLite.
// Tiap lembar = satu jenis catatan (lihat LEMBAR); data diubah dari/ke baris "datar" ber-kolom KOLOM (csv.js) supaya pemeriksaannya satu.
import { KOLOM } from './csv.js';

// [nama lembar, kode tabel, [[judul kolom, kunci KOLOM ('' = turunan, hanya tampilan), lebar, jenis: teks|tgl|rp|ang]]]
export const LEMBAR = [
  ['Lahan', 'lahan', [['ID', 'kunci', 8, 'ang'], ['Nama Lahan', 'nama_lahan', 30, 'teks'], ['Luas (m²)', 'luas_m2', 12, 'ang']]],
  ['Siklus', 'siklus', [['ID', 'kunci', 8, 'ang'], ['ID Lahan', 'induk', 10, 'ang'], ['Lahan', '', 24, 'teks'], ['Mulai Semai', 'tanggal_mulai_semai', 14, 'tgl'], ['Bibit (kg)', 'jumlah_bibit_kg', 11, 'ang'], ['Harga Bibit (Rp/kg)', 'harga_bibit_per_kg', 19, 'rp'], ['Tanggal Tanam', 'tanggal_tanam', 15, 'tgl'], ['Tanggal Panen', 'tanggal_panen', 15, 'tgl'], ['Status', 'status', 10, 'teks'], ['Fase', 'fase_aktif', 14, 'teks'], ['Hasil (kg)', 'hasil_kg', 11, 'ang'], ['Hasil (Rp)', 'hasil_rp', 16, 'rp'], ['Lama Semai (hari)', 'lama_semai', 18, 'ang'], ['Lama Tanam (hari)', 'lama_tanam', 18, 'ang']]],
  ['Kegiatan', 'aktivitas', [['ID Siklus', 'induk', 11, 'ang'], ['Jenis', 'jenis', 14, 'teks'], ['Masa', 'masa', 9, 'teks'], ['Ke-', 'urutan_ke', 7, 'ang'], ['Tanggal', 'tanggal', 14, 'tgl'], ['Pengeluaran (Rp)', 'pengeluaran', 18, 'rp']]],
  ['Rencana', 'rencana', [['ID Siklus', 'induk', 11, 'ang'], ['Jenis', 'jenis', 14, 'teks'], ['Tanggal', 'tanggal', 14, 'tgl']]],
  ['Jadwal Diubah', 'jadwal_ubah', [['ID Siklus', 'induk', 11, 'ang'], ['Jenis', 'jenis', 14, 'teks'], ['Masa', 'masa', 9, 'teks'], ['Ke-', 'urutan_ke', 7, 'ang'], ['Tanggal', 'tanggal', 14, 'tgl']]],
  ['Jadwal Dihapus', 'jadwal_hapus', [['ID Siklus', 'induk', 11, 'ang'], ['Jenis', 'jenis', 14, 'teks'], ['Masa', 'masa', 9, 'teks'], ['Ke-', 'urutan_ke', 7, 'ang']]],
  ['Sewa', 'sewa', [['ID Lahan', 'induk', 10, 'ang'], ['Mulai Sewa', 'tanggal_mulai', 14, 'tgl'], ['Selesai Sewa', 'tanggal_selesai', 14, 'tgl'], ['Biaya (Rp)', 'biaya', 16, 'rp']]],
];

// ---------- zip ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), isi = [], pusat = [];
  let pos = 0;
  for (const [nama, data] of files) {
    const n = enc.encode(nama), c = crc(data), h = new DataView(new ArrayBuffer(30)), p = new DataView(new ArrayBuffer(46));
    for (const [v, w] of [[h, 4], [p, 6]]) {            // bagian yang sama: versi, bendera UTF-8, metode 0 (simpan), waktu, tanggal 1980-01-01, crc, ukuran
      v.setUint16(w, 20, true); v.setUint16(w + 2, 0x0800, true); v.setUint16(w + 6, 0, true); v.setUint16(w + 8, 0x21, true);
      v.setUint32(w + 10, c, true); v.setUint32(w + 14, data.length, true); v.setUint32(w + 18, data.length, true); v.setUint16(w + 22, n.length, true);
    }
    h.setUint32(0, 0x04034b50, true);
    p.setUint32(0, 0x02014b50, true); p.setUint16(4, 20, true); p.setUint32(42, pos, true);
    isi.push(new Uint8Array(h.buffer), n, data);
    pusat.push(new Uint8Array(p.buffer), n);
    pos += 30 + n.length + data.length;
  }
  const ukuran = pusat.reduce((t, x) => t + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ukuran, true); e.setUint32(16, pos, true);
  const bagian = [...isi, ...pusat, new Uint8Array(e.buffer)], out = new Uint8Array(bagian.reduce((t, y) => t + y.length, 0));
  bagian.reduce((o, y) => { out.set(y, o); return o + y.length; }, 0);
  return out;
}
const inflate = async (d) => new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
async function unzip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = new Map(), dec = new TextDecoder();
  let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Berkas ini bukan Excel (.xlsx) yang valid.');
  let p = v.getUint32(e + 16, true), total = 0;
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Berkas Excel rusak.');
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), kl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const nama = dec.decode(b.subarray(p + 46, p + 46 + nl)), awal = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
    p += 46 + nl + el + kl;
    if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(nama)) continue; // hanya yang dibutuhkan
    if ((total += us) > 30e6) throw new Error('Berkas Excel terlalu besar.');
    out.set(nama, m === 0 ? b.subarray(awal, awal + cs) : await inflate(b.subarray(awal, awal + cs)));
  }
  return out;
}

// ---------- tulis ----------
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const serial = (t) => { const [y, m, d] = t.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5 + 25569; };
const iso = (n) => new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 10);
const huruf = (i) => String.fromCharCode(65 + i);
// Palet app: tua #264C30, hijau #659A30, tautan #4F842D, emas #F2B933, pucat #EEF3E8, garis #D9DEDB, redup #5C6E62.
const HDR = 1, BODI = { teks: 2, tgl: 4, rp: 6, ang: 8 }, JUDUL = 10, SUB = 11, ISI = 12, TEBAL = 13; // indeks cellXfs; BODI + 1 = baris selang-seling
function gaya() {
  const sisi = (w, c) => ['left', 'right', 'top', 'bottom'].map((s) => `<${s} style="${w}"><color rgb="FF${c}"/></${s}>`).join('');
  const xf = (fmt, font, fill, border, h, v = 'center', wrap = 0) => `<xf numFmtId="${fmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="${v}" wrapText="${wrap}" indent="${h === 'center' ? 0 : 1}"/></xf>`;
  const bodi = [[0, 'left'], [164, 'center'], [3, 'right'], [0, 'right']].flatMap(([f, h]) => [xf(f, 0, 0, 1, h), xf(f, 0, 3, 1, h)]);
  return `${XML}<styleSheet ${NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>`
    + `<fonts count="5"><font><sz val="11"/><color rgb="FF264C30"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="18"/><color rgb="FF264C30"/><name val="Arial"/></font><font><i/><sz val="11"/><color rgb="FF5C6E62"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FF4F842D"/><name val="Arial"/></font></fonts>`
    + `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF264C30"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF3E8"/><bgColor indexed="64"/></patternFill></fill></fills>`
    + `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>${sisi('thin', 'D9DEDB')}<diagonal/></border><border><left style="thin"><color rgb="FF264C30"/></left><right style="thin"><color rgb="FF264C30"/></right><top style="thin"><color rgb="FF264C30"/></top><bottom style="medium"><color rgb="FFF2B933"/></bottom><diagonal/></border></borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
    + `<cellXfs count="14">${xf(0, 0, 0, 0, 'left')}${xf(0, 1, 2, 2, 'center', 'center', 1)}${bodi.join('')}${xf(0, 2, 0, 0, 'left')}${xf(0, 3, 0, 0, 'left')}${xf(0, 0, 0, 0, 'left', 'top', 1)}${xf(0, 4, 0, 0, 'left')}</cellXfs>`
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
const sel = (r, i, v, s, jenis) => {
  const ref = `${huruf(i)}${r}`;
  if (v == null || v === '') return `<c r="${ref}" s="${s}"/>`;
  if (jenis === 'tgl') return `<c r="${ref}" s="${s}"><v>${serial(v)}</v></c>`;
  if (jenis === 'rp' || jenis === 'ang') return `<c r="${ref}" s="${s}"><v>${Number(v)}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
};
const lembar = (isi, { lebar = '', beku = true, filter = '', tab = '659A30' } = {}) => `${XML}<worksheet ${NS}><sheetPr><tabColor rgb="FF${tab}"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${beku ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>' : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>${lebar}<sheetData>${isi}</sheetData>${filter}</worksheet>`;

// baris = catatan datar {tabel, kunci, induk, ...} (urutan lahan, siklus, dst.). Mengembalikan isi berkas .xlsx (Uint8Array).
export function buatXlsx(baris, tanggal) {
  const nama = new Map(baris.filter((r) => r.tabel === 'lahan').map((r) => [String(r.kunci), r.nama_lahan]));
  const jml = (t) => baris.filter((r) => r.tabel === t).length;
  const sheets = LEMBAR.map(([judul, kode, kol]) => {
    const data = baris.filter((r) => r.tabel === kode);
    const kepala = `<row r="1" ht="26" customHeight="1">${kol.map(([h], i) => sel(1, i, h, HDR, 'teks')).join('')}</row>`;
    const isi = data.map((r, n) => `<row r="${n + 2}" ht="20" customHeight="1">${kol.map(([, k, , j], i) => sel(n + 2, i, k === '' ? nama.get(String(r.induk)) : r[k], BODI[j] + (n % 2), j)).join('')}</row>`).join('');
    return [judul, lembar(kepala + isi, { lebar: `<cols>${kol.map(([, , w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`, filter: `<autoFilter ref="A1:${huruf(kol.length - 1)}${data.length + 1}"/>` })];
  });
  const teks = [
    [JUDUL, 'Sahabat Tani · Cadangan Data', 32], [SUB, `Dibuat ${tanggal} · ${jml('lahan')} lahan, ${jml('siklus')} siklus, ${jml('aktivitas')} kegiatan`, 20], [0, '', 10], [TEBAL, 'Cara memakai', 22],
    [ISI, '1. Simpan berkas ini. Di perangkat baru: pasang Sahabat Tani, daftar akun, lalu ketuk avatar → Impor Data.', 50],
    [ISI, '2. Impor menambahkan data ke akun yang sedang masuk. Mengimpor berkas yang sama dua kali menggandakan data.', 50],
    [ISI, '3. Boleh dilihat atau diubah di Excel/Sheets, tetapi jangan mengganti nama lembar atau judul kolom. Kolom ID, ID Lahan, dan ID Siklus yang menghubungkan data.', 50],
    [ISI, '4. Data akun (username, password, email, foto) tidak termasuk dalam berkas ini.', 50],
  ];
  const petunjuk = lembar(teks.map(([s, t, h], i) => `<row r="${i + 1}" ht="${h}" customHeight="1">${sel(i + 1, 0, t, s, 'teks')}</row>`).join(''), { lebar: '<cols><col min="1" max="1" width="62" customWidth="1"/></cols>', beku: false, tab: 'F2B933' });
  const semua = [['Petunjuk', petunjuk], ...sheets], enc = new TextEncoder();
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/relationships';
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${semua.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook ${NS} xmlns:r="${R}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${semua.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${P}">${semua.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${semua.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', gaya()],
    ...semua.map(([, x], i) => [`xl/worksheets/sheet${i + 1}.xml`, x]),
  ].map(([n, x]) => [n, enc.encode(x)]));
}

// ---------- baca ----------
const ent = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()] ?? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1))));
const teksT = (x) => [...x.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => ent(m[1])).join('');
const attr = (s, n) => new RegExp(`\\b${n}="([^"]*)"`).exec(s)?.[1] ?? '';
function baca(xml, ss) {
  const out = [];
  for (const rm of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const c = [];
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const at = cm[1], t = attr(at, 't'), body = cm[2] ?? '', v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const i = [...attr(at, 'r').replace(/\d+/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      c[i < 0 ? c.length : i] = t === 's' ? ss[+v] ?? '' : t === 'inlineStr' ? teksT(body) : v == null ? '' : ent(v);
    }
    out.push({ n: +attr(rm[1], 'r') || out.length + 1, c: Array.from(c, (x) => x ?? '') });
  }
  return out;
}
// Isi .xlsx -> { baris (header KOLOM + baris datar), asal (label tiap baris untuk pesan galat) }. Lembar yang tidak dikenal (mis. Petunjuk) dilewati.
export async function bacaXlsx(bytes) {
  const f = await unzip(bytes), td = new TextDecoder(), teks = (n) => (f.has(n) ? td.decode(f.get(n)) : '');
  const wb = teks('xl/workbook.xml');
  if (!wb) throw new Error('Berkas ini bukan Excel (.xlsx) yang valid.');
  const rel = Object.fromEntries([...teks('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*?)\/?>/g)].map((m) => [attr(m[1], 'Id'), attr(m[1], 'Target')]));
  const ss = [...teks('xl/sharedStrings.xml').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => teksT(m[1]));
  const baris = [KOLOM], asal = [''], ada = new Set();
  for (const m of wb.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const nama = ent(attr(m[1], 'name')).trim(), spec = LEMBAR.find(([n]) => n.toLowerCase() === nama.toLowerCase());
    if (!spec) continue;
    ada.add(spec[1]);
    const alamat = rel[attr(m[1], 'r:id')] ?? '', rows = baca(teks(alamat.startsWith('/') ? alamat.slice(1) : `xl/${alamat}`), ss).filter((r) => r.c.some((x) => x !== ''));
    if (!rows.length) continue; // lembar kosong = tidak ada catatan
    const kepala = rows[0].c.map((x) => x.trim().toLowerCase()), peta = [];
    for (const [h, k, , j] of spec[2]) {
      if (!k) continue;
      const i = kepala.indexOf(h.toLowerCase());
      if (i < 0) throw new Error(`Lembar "${spec[0]}": kolom "${h}" tidak ditemukan. Jangan ubah judul kolom.`);
      peta.push([i, k, j]);
    }
    for (const r of rows.slice(1)) {
      const o = { tabel: spec[1] };
      for (const [i, k, j] of peta) {
        const x = (r.c[i] ?? '').trim();
        o[k] = j === 'tgl' && /^\d+(\.\d+)?$/.test(x) ? iso(+x) : x; // sel tanggal Excel = nomor seri
      }
      baris.push(KOLOM.map((k) => o[k] ?? ''));
      asal.push(`Lembar ${spec[0]} baris ${r.n}`);
    }
  }
  if (!ada.has('lahan')) throw new Error('Berkas ini bukan cadangan Sahabat Tani (lembar Lahan tidak ada).');
  return { baris, asal };
}