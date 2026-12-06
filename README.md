# WebGIS Mitigasi Tsunami — Kalianda & Rajabasa

Peta interaktif zona rawan tsunami dan rekomendasi rute evakuasi permukiman pesisir
berbasis WebGIS untuk Kecamatan Kalianda dan Rajabasa, Kabupaten Lampung Selatan.

**Demo online:** <https://mzhafir45.github.io/UAS-UAP-WEBGIS-MITIGASI-TSUNAMI/>

![Peta utama](docs/01-peta-utama.jpg)

---

## Tema

Wilayah pesisir Lampung Selatan berada di zona subduksi Selat Sunda. Permukiman padat
berada pada jarak sangat dekat dari garis pantai, sementara titik evakuasi sementara (TES)
tersebar tidak merata. Aplikasi ini memetakan zona rawan tsunami dan menghitung rute
evakuasi terdekat dari tiap permukiman, sehingga dapat terlihat permukiman mana yang
tergolong **underserved** — butuh lebih dari 15 menit berjalan kaki menuju TES.

---

## Fitur

**P1 — Data lokasi studi**
Batas kecamatan, batas desa/kelurahan, garis pantai, jaringan jalan.

**P2 — Fasilitas & titik evakuasi**
Pendidikan, sarana ibadah, pemerintahan, arena olahraga, dan 10 titik evakuasi (TES).

**P3 — Permukiman terdampak**
1.064 poligon permukiman, zona rawan tsunami berjenjang (tinggi/sedang/rendah
berdasarkan buffer garis pantai 500 m / 1 km / 2 km).

![Rute evakuasi](docs/02-rute-evakuasi.jpg)

**P4 — Rute evakuasi**
Klik di mana saja pada peta → sistem mencari rute utama dan rute alternatif ke TES
terdekat sepanjang jaringan jalan, lalu menampilkan jarak, waktu tempuh kaki, dan status
terlayani/underserved. Dilengkapi layer *service area* (radius 1,2 km dari tiap TES),
ringkasan statistik, dan daftar permukiman terdampak.

**P5 — Data dinamis curah hujan 2025**
Grafik curah hujan bulanan (sumber CHIRPS) yang dapat digeser dengan slider. Nilai
curah hujan memengaruhi faktor kecepatan evakuasi (0,8× saat hujan tinggi, 0,9× sedang,
1,0× rendah), sehingga status underserved ikut berubah per bulan.

![Curah hujan](docs/03-curah-hujan.png)

**Data spasial dinamis — kelola TES dari web**
Titik evakuasi dapat dikelola langsung dari aplikasi tanpa menyentuh berkas GeoJSON:

- **Tambah** — klik *Tambah TES*, lalu klik di peta; titik baru langsung tergambar (biru)
- **Pindah** — klik *Pindah TES*, seret marker ke lokasi baru (oranye)
- **Hapus** — klik marker, lalu *Hapus TES terpilih*
- **Reset** — kembalikan seluruh titik ke data awal

Suntingan disimpan di `localStorage` sehingga tetap ada setelah halaman dimuat ulang.

**Pencarian & lokasi**
Pencarian desa, daftar permukiman bertanda underserved, dan tombol lokasi pengguna.

---

## Analisis spasial

| Analisis | Implementasi |
|---|---|
| Buffer / radius service area | `turf.buffer` 1,2 km per TES + `turf.union` |
| Titik dalam wilayah | Klik peta → `point-in-polygon` terhadap 1.064 permukiman |
| Routing jaringan jalan | Shortest path (Dijkstra) pada graph jalan hasil ekstraksi OSM |
| Hitungan per wilayah | Jumlah permukiman terlayani/underserved per kecamatan |
| Jarak geodesik | `turf.distance` (haversine) |

Versi SQL dari analisis yang sama tersedia di [`database/QUERIES.md`](database/QUERIES.md).

---

## Struktur folder

```
webgis/
├── index.html              # kerangka halaman
├── css/
│   └── style.css           # seluruh gaya tampilan
├── js/
│   ├── config.js           # konfigurasi layer, ambang curah hujan, warna
│   ├── state.js            # state global aplikasi
│   ├── data.js             # pemuat GeoJSON/CSV
│   ├── map.js              # inisialisasi peta, layer, popup
│   ├── graph-router.js     # Dijkstra pada graph jalan
│   ├── routing.js          # rute evakuasi + service area
│   ├── tes.js              # marker titik evakuasi
│   ├── tes-edit.js         # tambah/pindah/hapus TES lewat web
│   ├── ui.js               # panel samping, statistik, grafik
│   └── main.js             # titik masuk aplikasi
├── webgis_data/            # GeoJSON, CSV, graph jalan
├── database/
│   ├── 01_schema.sql       # skema tabel PostGIS
│   ├── 02_seed.sql         # data siap import (dibuat otomatis)
│   ├── generate_seed.py    # generator 02_seed.sql dari GeoJSON/CSV
│   └── QUERIES.md          # query spasial untuk presentasi
├── screenshots/            # screenshot isi database
└── docs/                   # screenshot untuk README
```

---

## Cara menjalankan

**Opsi 1 — langsung online**

Buka <https://mzhafir45.github.io/UAS-UAP-WEBGIS-MITIGASI-TSUNAMI/>.

**Opsi 2 — lokal**

Aplikasi memakai ES Module dan `fetch`, jadi **harus** lewat HTTP server (bukan
`file://`). Contoh dengan Python:

```bash
cd webgis
python -m http.server 8000
# buka http://127.0.0.1:8000
```

Atau dengan Laragon/XAMPP: taruh folder ini di `www/` lalu buka
`http://localhost/webgis/`.

---

## Database PostgreSQL + PostGIS

Database **tidak** dipakai langsung oleh frontend (frontend membaca GeoJSON hasil
ekspor). Skema dan data SQL disediakan sebagai basis data kanonik serta untuk
mengeksekusi analisis spasial versi SQL.

**Prasyarat:** PostgreSQL 14+ dengan ekstensi PostGIS, `psql` tersedia di PATH.

```bash
# 1. instal PostGIS (sekali saja, Windows)
#    jalankan bin/stackbuilder.exe -> Spatial Extensions -> PostGIS Bundle

# 2. buat database
createdb -p 5432 -U postgres webgis_tsunami

# 3. skema
psql -p 5432 -U postgres -d webgis_tsunami -f database/01_schema.sql

# 4. data
psql -p 5432 -U postgres -d webgis_tsunami -f database/02_seed.sql
```

Regenerasi data SQL setelah GeoJSON berubah:

```bash
python database/generate_seed.py
```

**Isi database:**

| Tabel | Jumlah baris |
|---|---|
| kecamatan | 2 |
| desa | 44 |
| permukiman | 1.064 |
| zona_rawan | 3 |
| fasilitas | 412 |
| tes | 10 |
| rute_evakuasi | 1.064 |
| curah_hujan | 12 |

Semua geometri memakai SRID 4326 (WGS 84) dengan index GIST.

![Isi database](screenshots/05-database.png)

Keluaran `psql` di atas diambil langsung dari database `webgis_tsunami` yang berjalan
lokal — termasuk zona rawan yang luasnya dihitung PostGIS (`ST_Area`), centroid
permukiman (`ST_Centroid`), radius layanan (`ST_DWithin`), dan irisan zona (`ST_Intersects`).

Catatan: database ini berisi 8 tabel + 9 index GIST; tabel `spatial_ref_sys` adalah
bawaan PostGIS (8.500 baris referensi sistem koordinat), bukan data aplikasi.

---

## Sumber data

| Data | Sumber |
|---|---|
| Batas kecamatan, desa, garis pantai, jalan, kontur | Rupa Bumi Indonesia, Badan Informasi Geospasial (Geoportal BIG) |
| Permukiman, fasilitas umum | Rupa Bumi Indonesia, Badan Informasi Geospasial |
| Jaringan jalan untuk routing | OpenStreetMap (© kontributor OSM, ODbL) |
| Curah hujan bulanan 2025 | CHIRPS (Climate Hazards Center), via HDX |

Geometri permukiman disederhanakan (toleransi ±5 m) untuk menjaga ukuran berkas
tetap ringan saat dimuat browser.

---

## Teknologi

Leaflet 1.9, Bootstrap 5, Chart.js 4, Turf.js 7 — semuanya dari CDN.
Tanpa proses build, tanpa `npm install`.
