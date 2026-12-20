// Ikon notifikasi dari logo aplikasi (www/assets/logo.svg, sama dengan layar masuk dan header), ke android/app/src/main/res/drawable:
//  ic_large_sahabat_tani.png = logo berwarna di latar putih 256x256 (ikon besar)
//  ic_stat_sahabat_tani.png  = siluet putih logo 96x96 (ikon kecil bilah status: Android hanya memakai bentuk/alfa, warna dibuang)
// Jalankan dari root proyek: node tools/ikon_notif.mjs   (butuh `sharp`: pnpm add -D sharp@0.32.6)
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const out = 'android/app/src/main/res/drawable', src = 'www/assets/logo.svg';
mkdirSync(out, { recursive: true });
const putih = { r: 255, g: 255, b: 255, alpha: 1 }, bening = { r: 0, g: 0, b: 0, alpha: 0 };

await sharp(src, { density: 300 }).flatten({ background: putih }).trim().resize(176, 176, { fit: 'contain', background: putih })
  .extend({ top: 40, bottom: 40, left: 40, right: 40, background: putih }).png().toFile(`${out}/ic_large_sahabat_tani.png`);

const { data, info } = await sharp(src, { density: 300 }).ensureAlpha().trim().resize(80, 80, { fit: 'contain', background: bening })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: bening }).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
await sharp({ create: { width: info.width, height: info.height, channels: 3, background: '#ffffff' } })
  .joinChannel(data, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toFile(`${out}/ic_stat_sahabat_tani.png`);
console.log('OK', out);