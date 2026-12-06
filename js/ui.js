/* ==================== UI: Choropleth, Chart, Slider, Demo ==================== */
import { RAINFALL_CONFIG } from "./config.js";
import { state } from "./state.js";
import { toggleLayer } from "./map.js";

export function buildTESPopup(props) {
  return `
    <div class="popup-content">
      <h6><i class="bi bi-shield-check me-1"></i>TES #${props.id}</h6>
      <div class="row">
        <div class="col-5 label">Nama</div><div class="col-7 value">${props.nama}</div>
        <div class="col-5 label">Jenis</div><div class="col-7 value">${props.jenis}</div>
        <div class="col-5 label">Desa</div><div class="col-7 value">${props.desa || "-"}</div>
        <div class="col-5 label">Kecamatan</div><div class="col-7 value">${props.kecamatan || "-"}</div>
        <div class="col-5 label">Elevasi</div><div class="col-7 value">${props.elevasi || "-"} m</div>
      </div>
    </div>
  `;
}

// P5 tidak lagi diwarnai per kecamatan: data curah hujan hanya tersedia pada
// level kabupaten (satu nilai untuk seluruh Lampung Selatan), sehingga choropleth
// akan memberi warna identik ke semua kecamatan dan menyesatkan secara spasial.
// Sebagai gantinya, nilai curah hujan ditampilkan di panel dan dipakai sebagai
// faktor pengubah kecepatan evakuasi (lihat routing.js).
export function buildChoropleth(monthIndex) {
  if (monthIndex >= state.rainfallData.all.length) monthIndex = state.rainfallData.all.length - 1;
  const data = state.rainfallData.all[monthIndex];
  if (!data) return;

  const value = parseFloat(data.curah_hujan_mm) || 0;
  const kategori = data.kategori_hujan || "-";

  // Tooltip saja, tanpa fill: kecamatan tetap terbaca sebagai unit administratif.
  if (state.choroplethLayer) state.map.removeLayer(state.choroplethLayer);

  state.choroplethLayer = L.geoJSON(state.geojsonCache.batas_kecamatan, {
    style: () => ({ fill: false, weight: 2, opacity: 0.9, color: "#2c3e50" }),
    onEachFeature: (f, layer) => {
      const props = f.properties || {};
      const kecName = props.WADMKC || props.NAMOBJ || "Unknown";
      layer.bindPopup(`<strong>${kecName}</strong><br>Curah Hujan (kab.): ${value.toFixed(1)} mm<br>Kategori: ${kategori}`);
    },
    pane: "overlayPane"
  }).setZIndex(400);

  state.choroplethLayer.addTo(state.map);
}

export function updateChoropleth(idx) {
  if (idx >= state.rainfallData.all.length) idx = state.rainfallData.all.length - 1;
  const data = state.rainfallData.all[idx];
  if (!data) return;

  const value = parseFloat(data.curah_hujan_mm) || 0;
  let color = "#fee5d9";
  if (value >= RAINFALL_CONFIG.thresholds.tinggi) color = "#de2d26";
  else if (value >= RAINFALL_CONFIG.thresholds.menengah) color = "#fc9272";

  // Peta tidak diwarnai ulang: nilai hanya ditampilkan di panel & chart.

  // Highlight active bar in chart
  if (state.rainfallChart) {
    state.rainfallChart.data.datasets[0].data.forEach((v, i) => {
      const meta = state.rainfallChart.getDatasetMeta(0);
      const c = v >= RAINFALL_CONFIG.thresholds.tinggi ? "#de2d26" : v >= RAINFALL_CONFIG.thresholds.menengah ? "#fc9272" : "#fee5d9";
      meta.data[i].options.backgroundColor = i === idx ? "#0d6efd" : c;
    });
    state.rainfallChart.update();
  }

  const slider = document.getElementById("timeSlider");
  if (slider) slider.value = idx;
}

export function initChart() {
  const ctx = document.getElementById("rainfallChart").getContext("2d");
  const labels = state.rainfallData.all.map(d => d.periode);
  const values = state.rainfallData.all.map(d => parseFloat(d.curah_hujan_mm) || 0);
  const colors = values.map(v => v >= RAINFALL_CONFIG.thresholds.tinggi ? "#de2d26" : v >= RAINFALL_CONFIG.thresholds.menengah ? "#fc9272" : "#fee5d9");

  state.rainfallChart = new Chart(ctx, {
    type: "bar",
    data: { labels, datasets: [{ label: "Curah Hujan (mm)", data: values, backgroundColor: colors, borderColor: colors, borderWidth: 1 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => `${ctx.parsed.y.toFixed(1)} mm` } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: "mm", font: { size: 10 } }, ticks: { font: { size: 9 } } }, x: { ticks: { font: { size: 8 }, maxRotation: 45, minRotation: 45 } } },
      interaction: { mode: "index", intersect: false },
      onClick: (e, elements) => { if (elements.length) updateChoropleth(elements[0].index); }
    }
  });
}

export function buildSliderLabels() {
  const container = document.getElementById("sliderLabels");
  state.rainfallData.all.forEach((d, i) => {
    const span = document.createElement("span");
    span.textContent = d.periode;
    span.style.flex = "1";
    span.style.textAlign = i === 0 ? "left" : i === state.rainfallData.all.length - 1 ? "right" : "center";
    container.appendChild(span);
  });
  const slider = document.getElementById("timeSlider");
  slider.max = state.rainfallData.all.length - 1;
  slider.addEventListener("input", e => updateChoropleth(parseInt(e.target.value)));
}

export function initDemoInput() {
  // pulihkan entri demo yang tersimpan di peramban
  try {
    const saved = JSON.parse(localStorage.getItem("demoRainfallEntries") || "[]");
    if (Array.isArray(saved) && saved.length) {
      const periods = new Set(state.rainfallData.main.map(d => d.periode));
      const kept = state.rainfallData.all.filter(d => !periods.has(d.periode));
      state.rainfallData.all = [...state.rainfallData.main, ...kept, ...saved]
        .sort((a, b) => a.periode.localeCompare(b.periode));
      rebuildChartAndSlider();
    }
  } catch (e) {
    console.warn("demo localStorage corrupt, diabaikan", e);
  }

  document.getElementById("btnAddDemo").addEventListener("click", () => {
    const period = document.getElementById("demoPeriod").value;
    const rainfall = parseFloat(document.getElementById("demoRainfall").value);
    if (!period || isNaN(rainfall)) { alert("Isi periode dan curah hujan"); return; }

    // rata-rata historis harus ikut bulan yang sama, bukan selalu Januari
    const sameMonth = state.rainfallData.main.find(d => d.periode.slice(5) === period.slice(5));
    const avg = parseFloat(sameMonth?.rata_rata_historis_mm) || RAINFALL_CONFIG.historicalAvgJan;
    const anomali = ((rainfall - avg) / avg * 100).toFixed(2);
    let kategori = "Rendah (<100 mm)", factor = 1.0;
    if (rainfall >= RAINFALL_CONFIG.thresholds.tinggi) { kategori = "Tinggi (300-500 mm)"; factor = 0.8; }
    else if (rainfall >= RAINFALL_CONFIG.thresholds.menengah) { kategori = "Menengah (100-300 mm)"; factor = 0.9; }

    const newEntry = { periode: period, curah_hujan_mm: rainfall.toFixed(2), rata_rata_historis_mm: avg.toFixed(2), anomali_persen: anomali, kategori_hujan: kategori, faktor_kecepatan_evakuasi: factor, status: "demo", pcode: "ID1801", kabupaten: "Lampung Selatan" };

    const idx = state.rainfallData.all.findIndex(d => d.periode === period);
    if (idx >= 0) state.rainfallData.all[idx] = newEntry;
    else { state.rainfallData.all.push(newEntry); state.rainfallData.all.sort((a,b) => a.periode.localeCompare(b.periode)); }

    // ponytail: one JSON key, no versioning — sudah cukup untuk input demo. Upgrade: pindah ke DB kalau input jadi multi-user.
    localStorage.setItem("demoRainfallEntries", JSON.stringify(
      state.rainfallData.all.filter(d => d.status === "demo")));

    rebuildChartAndSlider();
    alert(`Data ${period} (${newEntry.curah_hujan_mm} mm) disimpan sebagai SIMULASI. ` +
      `Grafik dan estimasi waktu evakuasi diperbarui. Periode ini bukan data CHIRPS resmi.`);
  });
}

export function rebuildChartAndSlider() {
  const labels = state.rainfallData.all.map(d => d.periode);
  const values = state.rainfallData.all.map(d => parseFloat(d.curah_hujan_mm) || 0);
  const colors = values.map(v => v >= RAINFALL_CONFIG.thresholds.tinggi ? "#de2d26" : v >= RAINFALL_CONFIG.thresholds.menengah ? "#fc9272" : "#fee5d9");

  state.rainfallChart.data.labels = labels;
  state.rainfallChart.data.datasets[0].data = values;
  state.rainfallChart.data.datasets[0].backgroundColor = colors;
  state.rainfallChart.update();

  const slider = document.getElementById("timeSlider");
  slider.max = state.rainfallData.all.length - 1;
  const labelsDiv = document.getElementById("sliderLabels");
  labelsDiv.innerHTML = "";
  state.rainfallData.all.forEach((d, i) => {
    const span = document.createElement("span");
    span.textContent = d.periode;
    span.style.flex = "1";
    span.style.textAlign = i === 0 ? "left" : i === state.rainfallData.all.length - 1 ? "right" : "center";
    labelsDiv.appendChild(span);
  });

  updateChoropleth(state.rainfallData.all.length - 1);
}

export function initSidebarEvents() {
  // Layer toggle
  document.addEventListener("click", e => {
    const item = e.target.closest(".layer-item[data-layer]");
    if (!item) return;
    if (item.dataset.layer.startsWith("basemap")) {
      // sidebar ganti basemap; L.control.layers tidak kirim event kalau diganti dari luar
      const which = item.dataset.layer === "basemap-sat" ? "sat" : "osm";
      const target = state.basemaps && state.basemaps[which];
      if (!target) return;
      const other = state.basemaps[which === "sat" ? "osm" : "sat"];
      if (state.map.hasLayer(other)) state.map.removeLayer(other);
      if (!state.map.hasLayer(target)) target.addTo(state.map);
      document.querySelectorAll('[data-layer^="basemap"]').forEach(el =>
        el.classList.toggle("active", el === item)
      );
      return;
    }
    const active = item.classList.toggle("active");
    if (item.dataset.layer === "choropleth" || item.dataset.layer === "service_area") {
      const layer = item.dataset.layer === "choropleth" ? state.choroplethLayer : state.serviceAreaLayer;
      if (!layer) return;
      if (active && !state.map.hasLayer(layer)) layer.addTo(state.map);
      if (!active && state.map.hasLayer(layer)) state.map.removeLayer(layer);
    } else {
      toggleLayer(item.dataset.layer, active);
    }
  });

  // Mobile sidebar toggle
  document.getElementById("sidebarToggle")?.addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });
}
/* ==================== REKOMENDASI RUTE ==================== */
export function buildRekomendasiSummary() {
  const fc = state.geojsonCache.rute_evakuasi;
  const el = document.getElementById("rekom-summary");
  if (!el || !fc) return;

  const feats = fc.features;
  const perTes = {};
  for (const f of feats) {
    const t = f.properties.tes_id;
    if (!perTes[t]) perTes[t] = { n: 0, min: Infinity, max: 0, elev: f.properties.tes_elevasi };
    const p = perTes[t];
    p.n++;
    p.min = Math.min(p.min, f.properties.jarak_m);
    p.max = Math.max(p.max, f.properties.jarak_m);
  }

  const underserved = feats.filter(f => f.properties.waktu_menit > RAINFALL_CONFIG.underservedThresholdMin).length;
  const total = feats.length;
  const walked = feats.reduce((a, f) => a + f.properties.jarak_m, 0) / 1000;
  const over4km = feats.filter(f => f.properties.jarak_m > 4000).length;

  let html = `<div class="alert alert-info py-1 px-2 mb-2 small">
      <strong>${total}</strong> permukiman punya rute rekomendasi ke TES terdekat.<br>
      Total jarak: <strong>${walked.toFixed(1)} km</strong>
    </div>`;
  html += `<div class="route-item"><span class="route-label">&le; 15 menit</span><span class="route-value">${total - underserved}</span></div>`;
  html += `<div class="route-item"><span class="route-label">&gt; 15 menit</span><span class="route-value text-danger">${underserved}</span></div>`;
  html += `<div class="route-item"><span class="route-label">&gt; 4 km</span><span class="route-value text-danger">${over4km}</span></div>`;

  html += `<hr class="my-2"><small class="text-muted d-block mb-1">Warna rute (elevasi TES):</small>`;
  html += `<div class="route-item"><span class="route-label"><span style="display:inline-block;width:14px;height:3px;background:#1e8449;vertical-align:middle;margin-right:6px;"></span>&ge; 40 m</span><span class="route-value">tinggi</span></div>`;
  html += `<div class="route-item"><span class="route-label"><span style="display:inline-block;width:14px;height:3px;background:#28b463;vertical-align:middle;margin-right:6px;"></span>25&ndash;39 m</span><span class="route-value">sedang</span></div>`;
  html += `<div class="route-item"><span class="route-label"><span style="display:inline-block;width:14px;height:3px;background:#58d68d;vertical-align:middle;margin-right:6px;"></span>&lt; 25 m</span><span class="route-value">rendah</span></div>`;
  html += `<div class="route-item"><span class="route-label"><span style="display:inline-block;width:14px;height:3px;background:#c0392b;vertical-align:middle;margin-right:6px;"></span>Klik peta &rarr; utama</span><span class="route-value">merah</span></div>`;
  html += `<div class="route-item"><span class="route-label"><span style="display:inline-block;width:14px;height:3px;background:#2980b9;vertical-align:middle;margin-right:6px;"></span>Alternatif</span><span class="route-value">biru</span></div>`;

  html += `<hr class="my-2"><small class="text-muted d-block mb-1">Beban tiap TES:</small>`;
  Object.keys(perTes).sort((a, b) => a - b).forEach(t => {
    const p = perTes[t];
    html += `<div class="route-item"><span class="route-label">TES #${t} (${p.elev} m)</span><span class="route-value">${p.n} perm.</span></div>`;
  });

  if (underserved > 0) {
    html += `<div class="alert alert-warning py-1 px-2 mt-2 mb-0 small">
        <i class="bi bi-exclamation-triangle me-1"></i><strong>${underserved}</strong> permukiman butuh &gt; 15 menit jalan kaki ke TES.
    </div>`;
  }

  el.innerHTML = html;
}
