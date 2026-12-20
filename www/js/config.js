export const API_URL = 'https://mitra-tani-api.vercel.app';
// shortcut: samakan manual dengan versionCode di android/app/build.gradle tiap rilis.
export const VERSION_CODE = 1;
// shortcut: pola kegiatan contoh (nilai sementara, bukan anjuran tani), ganti dengan pola dari API/cache_server 'pola' bila sudah ada. hari_target: HSS (semai) / HST (tanam).
export const POLA_AWAL = [
  { jenis: 'penyiraman', masa: 'semai', urutan_ke: 1, hari_target: 7 },
  { jenis: 'penyiraman', masa: 'semai', urutan_ke: 2, hari_target: 14 },
  { jenis: 'pemupukan', masa: 'tanam', urutan_ke: 1, hari_target: 14 },
  { jenis: 'penyemprotan', masa: 'tanam', urutan_ke: 1, hari_target: 21 },
  { jenis: 'pindah_tanam', masa: 'semai', urutan_ke: 1, hari_target: 21 },
  { jenis: 'panen', masa: 'tanam', urutan_ke: 1, hari_target: 90 },
];