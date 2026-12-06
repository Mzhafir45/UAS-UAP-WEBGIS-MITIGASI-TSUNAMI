/* ==================== MAIN: Orkestrasi & Init ==================== */
import { state } from "./state.js";
import { initMap, buildLayers, applySidebarVisibility } from "./map.js";
import { loadAllGeoJSON, loadRainfallData } from "./data.js";
import { buildTESFromData } from "./tes.js";
import { initTESEditor } from "./tes-edit.js";
import { buildServiceArea } from "./routing.js";
import { loadGraph } from "./graph-router.js";
import { DATA_PATH } from "./config.js";
import {
  buildChoropleth, initChart, buildSliderLabels,
  updateChoropleth, initDemoInput, initSidebarEvents, buildRekomendasiSummary
} from "./ui.js";

async function loadAllData() {
  const overlay = document.getElementById("loadingOverlay");
  overlay.style.display = "flex";

  try {
    await Promise.all([loadAllGeoJSON(), loadRainfallData()]);
    buildLayers();
    await buildTESFromData();
    initTESEditor();
    // peta indeks perm_id -> rute (dipakai popup permukiman)
    state.permukimanRoute = (state.geojsonCache.rute_evakuasi?.features || []).map(f => f.properties);
    buildServiceArea();
    state.routingGraph = await loadGraph(DATA_PATH + "routing_graph.json");

    buildSliderLabels();
    initChart();
    updateChoropleth(0);
    buildChoropleth(0);

    buildRekomendasiSummary();
    applySidebarVisibility();
    initSidebarEvents();
    initDemoInput();

    overlay.style.display = "none";
  } catch (err) {
    console.error("Load error:", err);
    overlay.querySelector("div:last-child").textContent = "Gagal memuat data: " + err.message;
    overlay.querySelector(".spinner").style.display = "none";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initMap();
  loadAllData();
});