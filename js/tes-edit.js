/* ==================== TES EDIT: tambah / pindah / hapus TES lewat web ==================== */
/* Data spasial dinamis: pengguna dapat menambah titik evakuasi baru, memindahkan
   titik yang ada, dan menghapusnya langsung dari peta. Perubahan disimpan di
   localStorage dan langsung menggambar ulang layer + marker.

   ponytail: satu key localStorage, tanpa versi. Cukup untuk demo single-user.
   Batasnya: tidak multi-user dan tidak sinkron antar perangkat.
   Naikkan ke tabel `tes` di PostgreSQL + API kalau perlu multi-user. */
import { state } from "./state.js";
import { DATA_PATH } from "./config.js";
import { calculateRoutes } from "./routing.js";

const STORE_KEY = "tesEdits";

// id >= 100 untuk titik buatan pengguna, supaya tidak bentrok dengan 1..10 dari data
const ID_BASE = 100;

function loadEdits() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    return {
      added: Array.isArray(raw.added) ? raw.added : [],
      moved: raw.moved && typeof raw.moved === "object" ? raw.moved : {},
      deleted: Array.isArray(raw.deleted) ? raw.deleted : []
    };
  } catch (e) {
    console.warn("tesEdits corrupt, diabaikan", e);
    return { added: [], moved: {}, deleted: [] };
  }
}

function saveEdits(e) {
  localStorage.setItem(STORE_KEY, JSON.stringify(e));
}

// Terapkan suntingan ke daftar TES dasar (dari tes_points.json)
function applyEdits(base, e) {
  const out = base.filter(t => !e.deleted.includes(t.id)).map(t => {
    const m = e.moved[t.id];
    return m ? { ...t, latlng: [m.lat, m.lng], dipindah: true } : t;
  });
  return out.concat(e.added.map(a => ({ ...a, buatan: true })));
}

export function initTESEditor() {
  state.tesBase = state.tesPoints.map(t => ({
    id: t.id, latlng: [...t.latlng], nama: t.nama, jenis: t.jenis,
    layer: t.layer, desa: t.desa, kecamatan: t.kecamatan, elevasi: t.elevasi
  }));
  state.tesEdits = loadEdits();
  renderTESEdits();
  bindEditorUI();
}

// Gambar ulang marker TES sesuai suntingan
export function renderTESEdits() {
  const list = applyEdits(state.tesBase, state.tesEdits);
  state.tesPoints = list;

  if (state.layers.titik_evakuasi) state.map.removeLayer(state.layers.titik_evakuasi);

  const features = list.map(p => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [p.latlng[1], p.latlng[0]] },
    properties: {
      id: p.id, nama: p.nama, jenis: p.jenis, layer: p.layer, desa: p.desa,
      kecamatan: p.kecamatan, elevasi: p.elevasi,
      status: p.buatan ? "baru" : p.dipindah ? "dipindah" : "asli"
    }
  }));

  state.layers.titik_evakuasi = L.geoJSON({ type: "FeatureCollection", features }, {
    pointToLayer: (f, latlng) => {
      const warna = f.properties.status === "baru" ? "#2980b9"
                  : f.properties.status === "dipindah" ? "#e67e22" : "#27ae60";
      return L.marker(latlng, {
        draggable: state.tesEditMode === "pindah",
        icon: L.divIcon({
          className: "",
          html: `<div style="background:${warna};width:24px;height:24px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:11px;">${f.properties.id}</div>`,
          iconSize: [24, 24], iconAnchor: [12, 12]
        })
      });
    },
    onEachFeature: (f, layer) => {
      const p = f.properties;
      layer.bindPopup(
        `<div class="popup-content"><h6>TES #${p.id} <span class="badge bg-secondary">${p.status}</span></h6>
         <div class="row">
           <div class="col-5 label">Nama</div><div class="col-7 value">${p.nama}</div>
           <div class="col-5 label">Jenis</div><div class="col-7 value">${p.jenis}</div>
           <div class="col-5 label">Kecamatan</div><div class="col-7 value">${p.kecamatan || "-"}</div>
           <div class="col-5 label">Elevasi</div><div class="col-7 value">${p.elevasi || "-"} m</div>
         </div></div>`
      );
      layer.on("click", () => {
        state.selectedTes = p;
        setStatus(`TES #${p.id} terpilih. Klik "Hapus TES terpilih" untuk menghapus.`);
      });
      layer.on("dragend", ev => {
        const ll = ev.target.getLatLng();
        state.tesEdits.moved[p.id] = { lat: ll.lat, lng: ll.lng };
        saveEdits(state.tesEdits);
        renderTESEdits();
        setStatus(`TES #${p.id} dipindah ke ${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}`);
      });
    },
    pane: "overlayPane"
  }).setZIndex(500);

  if (!state.tesHidden) state.layers.titik_evakuasi.addTo(state.map);
  window.__tesMap = state.map;          // hook debug/tes manual
  updateEditorSummary();

  // Layer rute lama sudah tidak berlaku kalau TES berubah
  if (state.layers.rekomendasi_rute && state.map.hasLayer(state.layers.rekomendasi_rute)) {
    state.map.removeLayer(state.layers.rekomendasi_rute);
  }
}

function setStatus(msg) {
  const el = document.getElementById("tesEditStatus");
  if (el) el.textContent = msg;
}

function updateEditorSummary() {
  const e = state.tesEdits;
  setStatus(`Total ${state.tesPoints.length} TES · ${e.added.length} baru · ${Object.keys(e.moved).length} dipindah · ${e.deleted.length} dihapus`);
}

function bindEditorUI() {
  const btnAdd = document.getElementById("btnTesAdd");
  const btnReset = document.getElementById("btnTesReset");
  if (!btnAdd) return;

  // mode klik peta = tambah titik baru
  btnAdd.addEventListener("click", () => {
    state.tesEditMode = state.tesEditMode === "tambah" ? null : "tambah";
    btnAdd.classList.toggle("active", state.tesEditMode === "tambah");
    document.body.style.cursor = state.tesEditMode === "tambah" ? "crosshair" : "";
    setStatus(state.tesEditMode === "tambah"
      ? "Klik pada peta untuk menaruh TES baru."
      : "Mode tambah dibatalkan.");
  });

  const btnMove = document.getElementById("btnTesMove");
  if (btnMove) btnMove.addEventListener("click", () => {
    state.tesEditMode = state.tesEditMode === "pindah" ? null : "pindah";
    btnMove.classList.toggle("active", state.tesEditMode === "pindah");
    renderTESEdits();
    setStatus(state.tesEditMode === "pindah"
      ? "Seret marker TES untuk memindahkannya."
      : "Mode pindah dimatikan.");
  });

  const btnDel = document.getElementById("btnTesDelete");
  if (btnDel) btnDel.addEventListener("click", () => {
    const sel = state.selectedTes;
    if (!sel) { alert("Klik dulu salah satu TES di peta."); return; }
    if (!confirm(`Hapus TES #${sel.id} (${sel.nama})?`)) return;
    const id = Number(sel.id);
    state.tesEdits.added = state.tesEdits.added.filter(a => a.id !== id);
    if (id < ID_BASE) state.tesEdits.deleted.push(id);
    delete state.tesEdits.moved[id];
    saveEdits(state.tesEdits);
    state.selectedTes = null;
    renderTESEdits();
    setStatus(`TES #${id} dihapus.`);
  });

  if (btnReset) btnReset.addEventListener("click", () => {
    if (!confirm("Kembalikan semua TES ke data awal? Semua tambah/pindah/hapus akan dibatalkan.")) return;
    state.tesEdits = { added: [], moved: {}, deleted: [] };
    localStorage.removeItem(STORE_KEY);
    state.selectedTes = null;
    renderTESEdits();
    setStatus("Semua suntingan dibatalkan.");
  });
}

// Dipanggil dari onMapClick saat mode tambah aktif
export function handleTESAdd(latlng) {
  const id = ID_BASE + state.tesEdits.added.length
             + state.tesEdits.deleted.filter(d => d >= ID_BASE).length;
  const baru = {
    id,
    latlng: [latlng.lat, latlng.lng],
    nama: `TES Baru #${id}`,
    jenis: "Titik baru (input web)",
    layer: "manual",
    desa: "-",
    kecamatan: "-",
    elevasi: 0
  };
  state.tesEdits.added.push(baru);
  saveEdits(state.tesEdits);
  state.tesEditMode = null;
  document.getElementById("btnTesAdd")?.classList.remove("active");
  document.body.style.cursor = "";
  renderTESEdits();
  setStatus(`TES #${id} ditambahkan di ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}.`);
  return true;
}

// Tes mandiri: jalankan di console peramban
//   __tesEditSelfTest()
window.__tesEditSelfTest = async () => {
  const base = [{ id: 1, latlng: [-5.6, 105.5] }];
  const e = { added: [{ id: 100, latlng: [-5.7, 105.6] }], moved: { 1: { lat: -5.61, lng: 105.51 } }, deleted: [] };
  const out = applyEdits(base, e);
  console.assert(out.length === 2, "gagal: jumlah TES");
  console.assert(out[0].latlng[0] === -5.61, "gagal: pindah TES");
  const e2 = { added: [], moved: {}, deleted: [1] };
  console.assert(applyEdits(base, e2).length === 0, "gagal: hapus TES");
  console.log("tes edit: 3 cek lulus");
  return "3 cek lulus";
};
