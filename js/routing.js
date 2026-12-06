/* ==================== ROUTING: klik peta -> rute utama + alternatif ==================== */
// ponytail: lokal Dijkstra (graph-router.js) menggantikan OSRM publik, karena server demo
// OSRM balas profil foot = driving dan tak pernah memberi alternatif. Upgrade: OSRM self-host.
import { RAINFALL_CONFIG } from "./config.js";
import { state } from "./state.js";
import { routesToTES } from "./graph-router.js";

let routeLayers = [];

export function onMapClick(e) {
  // mode tambah TES aktif: klik peta menaruh titik evakuasi baru, bukan routing
  if (state.tesEditMode === "tambah") {
    import("./tes-edit.js").then(m => m.handleTESAdd(e.latlng));
    return;
  }
  if (!state.routingGraph) return;
  calculateRoutes(e.latlng);
}

export function selectTES(props, latlng) {
  state.selectedTes = props;
}

export function clearRoutes() {
  routeLayers.forEach(l => state.map.removeLayer(l));
  routeLayers = [];
}

export function calculateRoutes(latlng) {
  clearRoutes();
  const info = document.getElementById("route-info");
  info.style.display = "block";

  const { primary, alt } = routesToTES(state.routingGraph, latlng.lng, latlng.lat, 2);
  if (!primary) {
    info.innerHTML = `<div class="alert alert-danger py-1 small">Tidak ada rute ke TES dari titik ini (di luar jaringan jalan).</div>`;
    return;
  }

  const speed = currentSpeed();
  const draw = (opt, color, weight, dash) => {
    const l = L.polyline(opt.pathPts.map(([lng, lat]) => [lat, lng]), {
      color, weight, opacity: 0.9, dashArray: dash
    }).addTo(state.map);
    routeLayers.push(l);
    return l;
  };

  const pLine = draw(primary, "#c0392b", 5, null);
  if (alt) draw(alt, "#2980b9", 3.5, "8,6");
  pLine.bindTooltip(`Rute utama &rarr; TES #${primary.tesId}`, { sticky: true }).openTooltip();
  state.map.fitBounds(pLine.getBounds(), { padding: [40, 40] });

  let html = `<div class="alert alert-info py-1 px-2 mb-2 small">
    <i class="bi bi-geo-alt me-1"></i> Titik dipilih: ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}
  </div>`;
  html += routeBlock("Rute Utama", "#c0392b", primary, speed);
  html += alt
    ? routeBlock("Rute Alternatif", "#2980b9", alt, speed)
    : `<div class="small text-muted mb-2">Tidak ada rute alternatif yang berbeda dari rute utama.</div>`;

  const rf = currentRainFactor();
  html += `<div class="alert alert-light py-1 px-2 mb-0 small">
    <i class="bi bi-cloud-rain me-1"></i>${rf ? `${rf.label} &middot; faktor ${rf.factor}` : "Data hujan tidak tersedia"}<br>
    Kecepatan jalan: <strong>${speed.toFixed(2)} km/jam</strong>
  </div>`;
  info.innerHTML = html;
}

function routeBlock(title, color, opt, speed) {
  const km = opt.totalM / 1000;
  const min = km / speed * 60;
  const under = min <= RAINFALL_CONFIG.underservedThresholdMin;
  return `<div class="mb-2">
    <div class="fw-semibold small" style="color:${color}">
      <span class="d-inline-block" style="width:10px;height:3px;background:${color};vertical-align:middle;"></span>
      ${title} &middot; TES #${opt.tesId}
    </div>
    ${routeItem("Jarak", km.toFixed(2) + " km")}
    ${routeItem("Waktu jalan kaki", Math.round(min) + " menit")}
    ${routeItem("Status", under
      ? '<span class="text-success">terlayani</span>'
      : '<span class="text-danger">underserved</span>')}
  </div>`;
}

function routeItem(label, value) {
  return `<div class="route-item"><span class="route-label">${label}</span><span class="route-value">${value}</span></div>`;
}

function currentRainFactor() {
  const slider = document.getElementById("timeSlider");
  if (!slider || !state.rainfallData?.all) return null;
  const row = state.rainfallData.all[parseInt(slider.value, 10) || 0];
  if (!row) return null;
  return {
    factor: parseFloat(row.faktor_kecepatan_evakuasi) || 1.0,
    label: `${row.periode} &middot; ${row.kategori_hujan}`
  };
}

function currentSpeed() {
  const rf = currentRainFactor();
  return RAINFALL_CONFIG.walkingSpeedKmh * (rf ? rf.factor : 1.0);
}

export function buildServiceArea() {
  if (state.tesPoints.length === 0) return;
  const turf = window.turf;
  if (!turf) return;
  const buffers = state.tesPoints.map(p =>
    turf.buffer(turf.point([p.latlng[1], p.latlng[0]]), RAINFALL_CONFIG.serviceAreaBufferKm, { units: "kilometers" })
  );
  let union = null;
  if (buffers.length === 1) union = buffers[0];
  else if (buffers.length > 1) {
    try { union = turf.union({ type: "FeatureCollection", features: buffers }); }
    catch (e) { console.warn("service area union failed", e); }
  }
  if (union) {
    state.serviceAreaLayer = L.geoJSON(union, {
      style: { fillColor: "#2980b9", color: "#1a5276", weight: 1.5, fillOpacity: 0.18, dashArray: "5,5" },
      pane: "overlayPane"
    }).setZIndex(130);
    state.serviceAreaLayer.addTo(state.map);
  }
}
