/* ==================== MAP: Inisialisasi & Layer ==================== */
import { LAYERS_CONFIG, BOUNDS, DEFAULT_CENTER, DEFAULT_ZOOM } from "./config.js";
import { state } from "./state.js";
import { onMapClick } from "./routing.js";

export function initMap() {
  state.map = L.map("map", {
    center: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
    maxBounds: BOUNDS,
    maxBoundsViscosity: 0.9
  });

  const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(state.map);

  const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 19,
    attribution: "&copy; Esri"
  });

  state.basemaps = { osm, sat };

  L.control.layers({ "OpenStreetMap": osm, "Satelit (ESRI)": sat }, null, {
    collapsed: false, position: "topleft"
  }).addTo(state.map);

  state.map.on("baselayerchange", e => {
    document.querySelectorAll('[data-layer^="basemap"]').forEach(el =>
      el.classList.toggle("active", el.dataset.layer === "basemap-" + (e.layer === sat ? "sat" : "osm"))
    );
  });

  state.map.on("click", onMapClick);
}

export function buildLayers() {
  for (const [key, cfg] of Object.entries(LAYERS_CONFIG)) {
    const data = state.geojsonCache[key];
    if (!data) { state.layers[key] = L.layerGroup(); continue; }
    const opts = cfg.pointToLayer
      ? { pointToLayer: cfg.pointToLayer, pane: cfg.pane }
      : { style: cfg.styleFn || cfg.style || {}, pane: cfg.pane };
    if (cfg.onEachFeature) {
      opts.onEachFeature = (f, layer) => {
        const p = f.properties || {};
        if (key === "rute_evakuasi") {
          layer.bindTooltip(`TES #${p.tes_id} &middot; ${(p.jarak_m/1000).toFixed(2)} km &middot; ${p.waktu_menit} menit`, { sticky: true });
        } else if (key === "batas_desakel") {
          const luas = p.LUASWH ? `${p.LUASWH.toFixed(2)} ha` : "-";
          layer.bindPopup(
            `<strong>Desa ${p.NAMOBJ || "-"}</strong><br>` +
            `Kecamatan: ${p.WADMKC || "-"}<br>` +
            `Luas: ${luas}<br>` +
            `Kode: ${p.KDEPUM || "-"}`
          );
        } else if (key === "permukiman") {
          layer.bindPopup(() => {
            const idx = state.geojsonCache.permukiman.features.indexOf(f);
            const r = state.permukimanRoute && state.permukimanRoute[idx];
            let html = `<strong>Permukiman</strong><br>`;
            if (r) {
              html += `Rute ke TES #${r.tes_id}: <strong>${(r.jarak_m/1000).toFixed(2)} km</strong>` +
                      ` &middot; ${r.waktu_menit} menit<br>` +
                      `<span style="color:${r.waktu_menit > 15 ? "#c0392b" : "#1e8449"}">` +
                      `${r.waktu_menit > 15 ? "underserved (>15 menit)" : "terlayani (≤15 menit)"}</span>`;
            } else {
              html += `<span class="text-muted">Tidak ada rute terhitung.</span>`;
            }
            return html;
          });
        }
      };
    }
    state.layers[key] = L.geoJSON(data, opts);
    if (cfg.zIndex) state.layers[key].setZIndex(cfg.zIndex);
  }
}

export function toggleLayer(key, show) {
  const layer = state.layers[key];
  if (!layer) return;
  if (show && !state.map.hasLayer(layer)) layer.addTo(state.map);
  if (!show && state.map.hasLayer(layer)) state.map.removeLayer(layer);
}

export function applySidebarVisibility() {
  document.querySelectorAll(".layer-item[data-layer]").forEach(el => {
    if (el.dataset.layer.startsWith("basemap")) return;
    toggleLayer(el.dataset.layer, el.classList.contains("active"));
  });
}