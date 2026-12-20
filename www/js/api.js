import { API_URL, VERSION_CODE } from './config.js';

// Galat server dibungkus Error berisi .status (0 = tidak ada jaringan) dan pesan dari data.detail (teks atau larik 422 FastAPI) / data.error.
const galat = (pesan, status) => Object.assign(new Error(pesan), { status });

async function kirim(method, path, body = null) {
  const base = API_URL.replace(/\/+$/, '');
  const url = `${base}${path.startsWith('/') ? '' : '/'}${path}`;
  const http = globalThis.window?.Capacitor?.Plugins?.CapacitorHttp;
  const headers = { 'Content-Type': 'application/json', 'X-App-Version': String(VERSION_CODE) };
  let status, data;

  try {
    if (http) {
      const res = await http.request({
        method,
        url,
        headers,
        ...(body !== null ? { data: body } : {})
      });
      status = res.status;
      data = res.data;
    } else {
      const res = await fetch(url, {
        method,
        headers,
        ...(body !== null ? { body: JSON.stringify(body) } : {})
      });
      status = res.status;
      data = await res.text();
    }
  } catch {
    throw galat('Tidak bisa menghubungi server', 0);
  }

  if (typeof data === 'string') {
    try { data = JSON.parse(data || '{}'); } catch { data = {}; }
  }
  data ??= {};
  if (status === 426) throw galat('Versi aplikasi sudah terlalu lama. Perbarui Sahabat Tani untuk melanjutkan.', 426);
  if (status >= 400) {
    const d = data.detail ?? data.error;
    throw galat(Array.isArray(d) ? d.map((x) => x.msg).join('; ') : d || `HTTP ${status}`, status);
  }
  return data;
}

export const get = (path) => kirim('GET', path);
export const post = (path, body) => kirim('POST', path, body);