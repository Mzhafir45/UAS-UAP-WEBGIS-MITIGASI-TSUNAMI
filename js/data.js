/* ==================== DATA: GeoJSON & Curah Hujan ==================== */
import { DATA_PATH, LAYERS_CONFIG } from "./config.js";
import { state } from "./state.js";

export async function loadAllGeoJSON() {
  await Promise.all(Object.entries(LAYERS_CONFIG).map(([key, cfg]) => loadLayer(key, cfg)));
}

export async function loadLayer(key, cfg) {
  try {
    const resp = await fetch(DATA_PATH + cfg.file);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${cfg.file}`);
    state.geojsonCache[key] = await resp.json();
  } catch (err) {
    console.warn(`Layer ${key} gagal dimuat:`, err);
  }
}

export async function loadRainfallData() {
  // ponytail: hanya CHIRPS 2025 yang final. CSV 2026 adalah PROYEKSI, bukan observasi CHIRPS —
  // jangan dimuat otomatis supaya tidak tampil seolah data nyata. Upgrade: ganti dgn unduhan CHIRPS asli kalau tersedia.
  const r1 = await fetch(DATA_PATH + "curah_hujan_lamsel_bulanan_2025.csv");
  state.rainfallData.main = parseCSV(await r1.text());
  state.rainfallData.demo = [];
  state.rainfallData.all = [...state.rainfallData.main];
}

function parseCSV(text) {
  const lines = text.trim().split("\n");
  const headers = lines[0].split(",").map(h => h.trim());
  return lines.slice(1).map(line => {
    const vals = line.split(",").map(v => v.trim());
    const obj = {};
    headers.forEach((h, i) => obj[h] = vals[i]);
    return obj;
  });
}