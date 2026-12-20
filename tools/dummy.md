# dummy.js — data contoh untuk melihat tampilan

Tidak ikut APK (di luar `www/`; simpan di `tools/`). Butuh APK debug v0.1.59 ke atas (tabel `rencana_kegiatan` dan `sewa_lahan`).

## Pasang
1. HP tersambung USB (`adb devices` harus berstatus `device`), app Sahabat Tani terbuka dan sudah masuk ke akun. Data demo masuk ke akun yang sedang masuk.
2. Di Chrome laptop buka `chrome://inspect/#devices`, klik **inspect** pada WebView Sahabat Tani.
3. Tab **Console**: tempel seluruh isi `dummy.js`, Enter. Bila diminta, ketik `allow pasting` lalu Enter, kemudian tempel lagi.
4. Console menulis `Data dummy masuk`, app memuat ulang. Masuk lagi bila diminta.

## Hapus (cara 1: skrip)
1. Buka `dummy.js`, ubah `const HAPUS = false` menjadi `const HAPUS = true`.
2. Ulangi langkah Pasang 1-3. Console menulis `Data dummy dihapus`. Kembalikan ke `false` sebelum memasang lagi.

## Hapus (cara 2: dari dalam app, tanpa laptop)
Layar **Data** → pilih lahan **Demo Utara / Demo Timur / Demo Selatan** → **Hapus**. Cara ini juga yang dipakai bila data demo sudah terlanjur diekspor lalu diimpor ke perangkat lain: id lahan berubah saat impor, sehingga `HAPUS = true` tidak lagi menemukannya.

## Isi
- Demo Utara: 3 panen + masa tanam (pemupukan terlambat).
- Demo Timur: 3 panen (1 rugi) + masa semai.
- Demo Selatan: 1 panen, kosong.
- Kegiatan beserta biaya, 2 jadwal tambahan, sewa lahan Demo Utara (Rp 9.000.000, dua tahun, melewati beberapa siklus), cuaca contoh 7 hari.

## Catatan
- Hanya lahan id 9001-9003 yang diubah; data asli aman. Cache `cuaca` ditimpa/dihapus. Kegiatan yang Anda tambahkan di lahan Demo ikut terhapus. Angka dummy, bukan acuan tani.
- Memasang dua kali tidak menggandakan data (skrip menghapus data demo lama dulu).
- **Hapus data demo sebelum Ekspor Data** bila tidak ingin ikut terbawa ke perangkat lain.