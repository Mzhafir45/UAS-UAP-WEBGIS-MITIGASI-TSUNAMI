# Query Spasial — WebGIS Mitigasi Tsunami

Semua query dijalankan di database `webgis_tsunami` (PostgreSQL + PostGIS).
Contoh: `psql -p 5432 -U postgres -d webgis_tsunami -f QUERIES.sql`

---

## Q1 — Buffer / radius: permukiman dalam 1 km dari tiap TES

`ST_DWithin` + cast `::geography` → jarak dalam **meter**, bukan derajat.

```sql
SELECT t.id AS tes_id, t.kecamatan, count(p.id) AS permukiman_dalam_1km
FROM tes t
JOIN permukiman p ON ST_DWithin(p.geom::geography, t.geom::geography, 1000)
GROUP BY t.id, t.kecamatan
ORDER BY t.id;
```

Hasil: TES #9 melayani 57 permukiman, TES #6 55, TES #1 hanya 16.

---

## Q2 — Ringkasan aksesibilitas evakuasi (view)

```sql
SELECT * FROM v_ringkasan_evakuasi;
```

| terlayani | underserved | total | rata_jarak_m | rata_waktu_menit |
|---|---|---|---|---|
| 207 | 857 | 1064 | 2916 | 39 |

Aksesibilitas memakai ambang **15 menit jalan kaki** (4,5 km/jam), sama dengan
yang dipakai frontend. 857 permukiman (80,5%) tergolong *underserved*.

---

## Q3 — Hitung per wilayah administratif

```sql
SELECT * FROM v_permukiman_per_kecamatan;
```

| kecamatan | jumlah_permukiman | luas_ha |
|---|---|---|
| Kalianda | 922 | 1149.96 |
| Raja Basa | 142 | 207.98 |

---

## Q4 — Titik-dalam-wilayah: permukiman yang masuk zona rawan tinggi

```sql
SELECT z.kelas, count(p.id) AS jumlah_permukiman
FROM zona_rawan z
JOIN permukiman p ON ST_Intersects(z.geom, p.geom)
GROUP BY z.kelas
ORDER BY CASE z.kelas WHEN 'Tinggi' THEN 1 WHEN 'Sedang' THEN 2 ELSE 3 END;
```

---

## Q5 — Jarak terdekat permukiman ke TES (50 terjauh)

Urut berdasarkan jarak geodesik, dipakai untuk memilih prioritas penanganan.

```sql
SELECT r.perm_id, r.tes_id, r.jarak_m, r.waktu_menit,
       round((ST_Distance(p.geom::geography, t.geom::geography))::numeric) AS jarak_ukur_m
FROM rute_evakuasi r
JOIN permukiman p ON p.id = r.perm_id + 1      -- perm_id 0-based di GeoJSON, id 1-based di DB
JOIN tes t ON t.id = r.tes_id
ORDER BY r.jarak_m DESC
LIMIT 50;
```

---

## Q6 — TES yang berada di dalam zona rawan (bukan di zona aman)

```sql
SELECT t.id, t.kecamatan, z.kelas
FROM tes t
JOIN zona_rawan z ON ST_Intersects(z.geom, t.geom)
ORDER BY t.id;
```

Query ini berguna untuk uji kewajaran: titik evakuasi seharusnya **tidak**
berada di zona rawan tinggi.

---

## Catatan teknis

- Semua geometri SRID **4326** (WGS 84), sesuai GeoJSON RFC 7946.
- Cast `::geography` wajib untuk perhitungan jarak/luas dalam meter; tanpa cast,
  `ST_DWithin` menghitung dalam derajat.
- Index GIST (`idx_*_geom`) membuat `ST_DWithin` dan `ST_Intersects` tetap cepat
  meski data bertambah.
- `perm_id` di `rute_evakuasi` bersifat **0-based** (berasal dari array GeoJSON
  hasil routing), sedangkan `permukiman.id` **1-based** karena `SERIAL`.
  Perbedaannya satu, sudah diperhitungkan di Q5.
