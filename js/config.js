/* ==================== CONFIG ==================== */
export const DATA_PATH = "webgis_data/";

export const LAYERS_CONFIG = {
  batas_kecamatan: { file: "batas_kecamatan_study.geojson", style: {color:"#2c3e50",weight:2.5,fill:true,fillColor:"#ecf0f1",fillOpacity:0.0}, pane:"overlayPane", zIndex: 400 },
  batas_desakel: { file: "batas_desakel_study.geojson", style: {color:"#7f8c8d",weight:1,fill:false,opacity:0.7}, onEachFeature: true, pane:"overlayPane", zIndex: 300 },
  garis_pantai: { file: "garis_pantai_study.geojson", style: {color:"#3498db",weight:2,opacity:0.9}, pane:"overlayPane", zIndex: 350 },
  jalan: { file: "jalan_study.geojson", style: {color:"#f39c12",weight:1.5,opacity:0.7}, pane:"overlayPane", zIndex: 200 },
  jembatan: { file: "jembatan_study.geojson", pointToLayer: (f,latlng)=>L.circleMarker(latlng,{radius:3,color:"#8b4513",fillColor:"#8b4513",fillOpacity:0.9,weight:1}), pane:"overlayPane", zIndex: 250 },
  pendidikan: { file: "pendidikan_study.geojson", pointToLayer: (f,latlng)=>L.circleMarker(latlng,{radius:5,color:"#c0392b",fillColor:"#e74c3c",fillOpacity:0.9,weight:1}), pane:"overlayPane", zIndex: 300 },
  sarana_ibadah: { file: "sarana_ibadah_study.geojson", pointToLayer: (f,latlng)=>L.circleMarker(latlng,{radius:5,color:"#6c3483",fillColor:"#8e44ad",fillOpacity:0.9,weight:1}), pane:"overlayPane", zIndex: 300 },
  pemerintahan: { file: "pemerintahan_study.geojson", pointToLayer: (f,latlng)=>L.circleMarker(latlng,{radius:5,color:"#1a252f",fillColor:"#2c3e50",fillOpacity:0.9,weight:1}), pane:"overlayPane", zIndex: 300 },
  arena_olahraga: { file: "arena_olahraga_study.geojson", pointToLayer: (f,latlng)=>L.circleMarker(latlng,{radius:5,color:"#0e6655",fillColor:"#16a085",fillOpacity:0.9,weight:1}), pane:"overlayPane", zIndex: 300 },
  permukiman: { file: "permukiman_study.geojson", style: {color:"#d35400",weight:1,fillColor:"#e67e22",fillOpacity:0.4}, onEachFeature: true, pane:"overlayPane", zIndex: 150 },
  sawah: { file: "sawah_study.geojson", style: {color:"#27ae60",weight:0.5,fillColor:"#2ecc71",fillOpacity:0.3}, pane:"overlayPane", zIndex: 100 },
  perkebunan: { file: "perkebunan_study.geojson", style: {color:"#1e8449",weight:0.5,fillColor:"#27ae60",fillOpacity:0.3}, pane:"overlayPane", zIndex: 100 },
  pelabuhan: { file: "pelabuhan_study.geojson", pointToLayer: (f,latlng)=>L.marker(latlng,{icon:L.divIcon({className:'',html:'<i class="bi bi-ship" style="font-size:18px;color:#1a252f;"></i>'})}), pane:"overlayPane", zIndex: 300 },
  kontur: { file: "kontur_study.geojson", style: {color:"#95a5a6",weight:0.5,opacity:0.4}, pane:"overlayPane", zIndex: 100 },
  rute_evakuasi: {
    file: "rute_evakuasi.geojson",
    styleFn: (f) => {
      const elev = f.properties.tes_elevasi || 10;
      const color = elev >= 40 ? "#1e8449" : elev >= 25 ? "#28b463" : "#58d68d";
      return { color, weight: 2.2, opacity: 0.75 };
    },
    onEachFeature: true,
    pane: "overlayPane",
    zIndex: 220
  },
  zona_rawan: { file: "zona_rawan.geojson", styleFn: (f) => ({ color: f.properties.warna, weight: 0.5, fillColor: f.properties.warna, fillOpacity: 0.55 }), pane:"overlayPane", zIndex: 120 },
  sungai: { file: "sungai_study.geojson", style: {color:"#3498db",weight:1,opacity:0.6}, pane:"overlayPane", zIndex: 150 },
};

export const BOUNDS = L.latLngBounds([[ -5.90, 105.48 ], [ -5.60, 105.69 ]]);
export const DEFAULT_CENTER = [-5.75, 105.58];
export const DEFAULT_ZOOM = 12;

export const RAINFALL_CONFIG = {
  historicalAvgJan: 291.44,
  thresholds: { tinggi: 300, menengah: 100 },
  speedFactors: { tinggi: 0.8, menengah: 0.9, rendah: 1.0 },
  walkingSpeedKmh: 4.5,
  underservedThresholdMin: 15,
  serviceAreaBufferKm: 1.2
};

export const TES_CONFIG = {
  maxPoints: 10,
  elevationByLayer: { pemerintahan: 50, arena_olahraga: 30, sarana_ibadah: 20, pendidikan: 10 },
  facilityLayers: ["pendidikan","sarana_ibadah","pemerintahan","arena_olahraga"]
};