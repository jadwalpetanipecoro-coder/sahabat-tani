// Sewa lahan: biaya sewa untuk rentang tanggal tertentu, bisa melebihi satu siklus. Dibagi rata per hari ke tiap siklus yang tumpang-tindih (bagianSewa di hitung.js).
// Lahan tanpa sewa = milik sendiri. Sewa diisi saat Tambah Lahan (medanSewa/bacaSewa/hidupkan), lalu diatur lewat tombol Sewa di Data atau tautan di Ubah Lahan.
import { q, run } from './db.js';
import { ico, field, info, modal, salah, toast } from './ui.js';
import { hariIni, periksaSewa, ringkasSewa, lamaTeks, akhirSewa, faseSewa, statusSewa, bagianSewa, esc, rp, rupiah, tgl } from './hitung.js';

const app = document.getElementById('app'), AWAL = '2000-01-01', AKHIR = '2099-12-31';
const PILIHAN = [[6, '6 Bulan'], [12, '1 Tahun'], [24, '2 Tahun'], [36, '3 Tahun']];

// Kolom isian sewa (id sm, ss, sb) + pilihan lama cepat + pratinjau. w = baris sewa yang diubah atau null; mulai = tanggal bawaan untuk sewa baru.
export const medanSewa = (w, mulai) => field('Mulai Sewa', 'sm', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${AWAL}" max="${AKHIR}" value="${w?.m ?? mulai}"`)
  + field('Selesai Sewa', 'ss', 'Pilih Tanggal', 'kalender', 'date', 'off', `min="${AWAL}" max="${AKHIR}" value="${w?.s ?? ''}"`)
  + `<div class="sw-cepat"><small>Lama sewa:</small>${PILIHAN.map(([b, n]) => `<a href="#" data-b="${b}">${n}</a>`).join('')}</div>`
  + field('Biaya Sewa Total (Rp)', 'sb', 'Contoh: 6000000', 'uang', 'text', 'off', `inputmode="numeric" value="${w?.b ?? ''}"`)
  + '<p class="sw-pv" id="swpv" role="status"></p>'
  + '<p class="info">Isi total biaya untuk seluruh masa sewa. Contoh: Rp 5.000.000 per tahun selama 2 tahun, isi 10.000.000.</p>';
// Baca dan periksa isian di atas: {m, s, b}, atau melempar galat input (salah).
export function bacaSewa(v) {
  try { return periksaSewa(v.sm, v.ss, v.sb); } catch (e) { throw salah(e.message); }
}
// Hidupkan pilihan lama cepat dan pratinjau lama + biaya per hari pada dialog root (tanpa kolom sewa = tidak berbuat apa-apa).
export function hidupkan(root) {
  const sm = root.querySelector('#sm'), ss = root.querySelector('#ss'), sb = root.querySelector('#sb'), pv = root.querySelector('#swpv');
  if (!sm || !pv) return;
  const tampil = () => {
    const r = ringkasSewa(sm.value, ss.value, sb.value);
    pv.textContent = r ? `Lama sewa ${lamaTeks(r.hari)}${r.perHari == null ? '. Isi biaya untuk melihat biaya per hari.' : ` · sekitar ${rp(r.perHari)} per hari`}`
      : sm.value && ss.value && ss.value < sm.value ? 'Tanggal selesai harus sama dengan atau setelah tanggal mulai.' : 'Isi tanggal mulai dan selesai untuk melihat lama sewa dan biaya per hari.';
    pv.classList.toggle('salah', !r && !!sm.value && !!ss.value && ss.value < sm.value);
  };
  for (const e of [sm, ss, sb]) e.addEventListener('input', tampil);
  root.querySelectorAll('.sw-cepat a').forEach((a) => {
    a.onclick = (e) => { e.preventDefault(); if (sm.value) { ss.value = akhirSewa(sm.value, +a.dataset.b); tampil(); } };
  });
  tampil();
}

// Daftar sewa satu lahan (l = {id, nama}): ringkasan, kartu tiap sewa, tombol Ubah dan Tambah Sewa. muat = muat ulang layar Data.
export async function sewaLahan(l, muat) {
  const today = hariIni();
  const S = await q('SELECT id, tanggal_mulai AS m, tanggal_selesai AS s, biaya AS b FROM sewa_lahan WHERE lahan_id = ? ORDER BY tanggal_mulai, id', [l.id]);
  const C = await q("SELECT tanggal_mulai_semai AS ms, tanggal_panen AS tp FROM siklus_tanam WHERE lahan_id = ? AND status = 'panen'", [l.id]);
  const total = S.reduce((t, w) => t + w.b, 0), masuk = S.reduce((t, w) => t + C.reduce((u, c) => u + bagianSewa(w, c.ms, c.tp), 0), 0), st = statusSewa(S, today);
  const kartu = (w, i) => {
    const f = faseSewa(w, today), r = ringkasSewa(w.m, w.s, w.b);
    return `<div class="sw" data-s="${f.k}" style="--i:${i}"><div><b>${tgl(w.m)} – ${tgl(w.s)}</b><small>${lamaTeks(r.hari)} · ${rp(r.perHari)} per hari</small><span class="st">${f.teks}</span></div><div class="kn"><b>${rp(w.b)}</b><button class="klik" data-s="${w.id}" aria-label="Ubah sewa">Ubah</button></div></div>`;
  };
  const ubin = (v, k) => `<div><b>${v}</b><small>${k}</small></div>`;
  const el = info(`<h2>Sewa ${esc(l.nama)}</h2>`
    + `<div class="tiles">${ubin({ milik: 'Milik Sendiri', jalan: 'Berjalan', nanti: 'Akan Mulai', selesai: 'Berakhir' }[st.k], 'Status')}${ubin(`Rp ${rupiah(total)}`, 'Total Sewa')}${ubin(`Rp ${rupiah(masuk)}`, 'Masuk Hitung')}</div>`
    + (S.length ? S.map(kartu).join('') + '<p class="info">Masuk Hitung = bagian sewa yang jatuh pada siklus yang sudah dipanen (dibagi rata per hari). Sisanya, yaitu masa di luar panen, belum dihitung.</p>'
      : '<p class="kosong">Lahan ini milik sendiri.<br>Tambahkan sewa bila Anda menyewanya.</p>')
    + '<button data-tambah>Tambah Sewa</button>');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('tambah' in b.dataset) formSewa(l, null, muat);
    else if (b.dataset.s) formSewa(l, S.find((x) => x.id === +b.dataset.s), muat);
  });
}

// w = baris sewa yang diubah, atau null untuk sewa baru.
function formSewa(l, w, muat) {
  modal(`<h2>${w ? 'Ubah' : 'Tambah'} Sewa ${esc(l.nama)}</h2>${medanSewa(w, hariIni())}`
    + (w ? `<a href="#" id="hps">${ico('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>', 18, '#b3402a')}Hapus</a>` : ''), w ? 'Simpan' : 'Tambah', async (v) => {
    const x = bacaSewa(v);
    if (w) await run('UPDATE sewa_lahan SET tanggal_mulai = ?, tanggal_selesai = ?, biaya = ? WHERE id = ?', [x.m, x.s, x.b, w.id]);
    else await run('INSERT INTO sewa_lahan (lahan_id, tanggal_mulai, tanggal_selesai, biaya) VALUES (?, ?, ?, ?)', [l.id, x.m, x.s, x.b]);
    toast(w ? 'Sewa diperbarui' : 'Sewa ditambahkan');
  }, muat);
  hidupkan([...document.querySelectorAll('.modal')].pop());
  if (!w) return;
  app.querySelector('#hps').onclick = (e) => {
    e.preventDefault();
    e.target.closest('.scrim').remove();
    modal(`<h2>Hapus Sewa?</h2><p class="info hps">Sewa ${tgl(w.m)} – ${tgl(w.s)} (${rp(w.b)}) dihapus permanen dan tidak dihitung lagi di Hitung.</p>`, 'Hapus', async () => { await run('DELETE FROM sewa_lahan WHERE id = ?', [w.id]); toast('Sewa dihapus'); }, muat);
  };
}