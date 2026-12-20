// Notifikasi di HP (Android) lewat plugin @capacitor/local-notifications, dipakai tanpa impor npm: window.Capacitor.Plugins.
// Plugin belum terpasang / izin ditolak = tidak melakukan apa-apa. daftar = [{key, at: Date, title, body, rinci?}]; hanya yang waktunya belum lewat.
// Ikon: ic_stat_sahabat_tani (siluet putih logo, bilah status) dan ic_large_sahabat_tani (logo di latar putih) ada di android/app/src/main/res/drawable.
const KANAL = 'sahabat_tani_v1'; // kanal Android tidak bisa diubah setelah dibuat: ganti id (v2, ...) bila suara/penting berubah
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 1; // id angka 31-bit stabil per key
export async function jadwalkanHp(daftar) {
  const ln = window.Capacitor?.Plugins?.LocalNotifications;
  if (!ln) return false;
  try {
    let p = await ln.checkPermissions();
    if (p.display.startsWith('prompt')) p = await ln.requestPermissions();
    if (p.display !== 'granted') return false;
    // importance 4 = bunyi + muncul di atas layar; suara bawaan HP. Android < 8 / iOS tidak punya kanal: galat diabaikan.
    await ln.createChannel({ id: KANAL, name: 'Pengingat Sahabat Tani', description: 'Cuaca, jadwal kegiatan, dan gangguan di wilayah Anda', importance: 4, visibility: 1, vibration: true, lights: true, lightColor: '#F2B933' }).catch(() => {});
    const { notifications } = await ln.getPending();
    if (notifications.length) await ln.cancel({ notifications }); // app ini satu-satunya penjadwal: ganti seluruh antrean dengan data terbaru
    const m = new Map();
    for (const x of daftar) {
      if (x.at.getTime() <= Date.now()) continue;
      const id = hash(x.key);
      m.set(id, { id, title: x.title, body: x.body, largeBody: x.rinci ?? x.body, summaryText: 'Sahabat Tani', channelId: KANAL, smallIcon: 'ic_stat_sahabat_tani', largeIcon: 'ic_large_sahabat_tani', iconColor: '#264C30', schedule: { at: x.at, allowWhileIdle: true } });
    }
    if (m.size) await ln.schedule({ notifications: [...m.values()] });
    return true;
  } catch { return false; }
}