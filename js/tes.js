/* ==================== TES: Titik Evakuasi Sementara ==================== */
/* TES diambil dari tes_points.json (kandidat fasilitas umum di luar zona rawan
   500 m, tersebar merata atas seluruh permukiman study area). File yang sama
   dipakai build_routes2.py saat menghitung rute_evakuasi.geojson, jadi marker
   di peta selalu konsisten dengan rute yang diprediksi. */
import { state } from "./state.js";
import { buildTESPopup } from "./ui.js";
import { selectTES } from "./routing.js";
import { DATA_PATH } from "./config.js";

const LAYER_LABEL = {
  pemerintahan: "Fasilitas Pemerintahan",
  arena_olahraga: "Arena Olahraga",
  sarana_ibadah: "Sarana Ibadah",
  pendidikan: "Fasilitas Pendidikan"
};

export async function buildTESFromData() {
  const res = await fetch(DATA_PATH + "tes_points.json");
  if (!res.ok) throw new Error("tes_points.json " + res.status);
  const rows = await res.json();

  state.tesPoints = rows.map(t => ({
    id: t.id,
    latlng: [t.lat, t.lon],
    nama: LAYER_LABEL[t.layer] ? `${LAYER_LABEL[t.layer]} TES #${t.id}` : (t.nama || "Fasilitas Umum"),
    jenis: LAYER_LABEL[t.layer] || t.layer,
    layer: t.layer,
    desa: t.desa || "",
    kecamatan: t.kecamatan || "",
    elevasi: t.elevasi
  }));

  const tesFeatures = state.tesPoints.map(p => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [p.latlng[1], p.latlng[0]] },
    properties: { id: p.id, nama: p.nama, jenis: p.jenis, layer: p.layer, desa: p.desa, kecamatan: p.kecamatan, elevasi: p.elevasi }
  }));

  state.layers.titik_evakuasi = L.geoJSON({ type: "FeatureCollection", features: tesFeatures }, {
    pointToLayer: (f, latlng) => L.marker(latlng, {
      icon: L.divIcon({
        className: "",
        html: `<div style="background:#27ae60;width:24px;height:24px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:11px;">${f.properties.id}</div>`,
        iconSize: [24, 24], iconAnchor: [12, 12]
      })
    }),
    onEachFeature: (f, layer) => {
      layer.bindPopup(buildTESPopup(f.properties));
      layer.on("click", e => selectTES(f.properties, e.latlng));
    },
    pane: "overlayPane"
  }).setZIndex(500);
}