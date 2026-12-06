"""Generate 02_seed.sql dari GeoJSON + CSV webgis_data/.

Jalankan:  python database/generate_seed.py
Output:    database/02_seed.sql

Alur: data mentah (GeoJSON/CSV) -> file SQL -> import ke PostgreSQL/PostGIS.
"""
import csv, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), "webgis_data")
OUT = os.path.join(HERE, "02_seed.sql")


def q(v):
    """Literal SQL: NULL, angka, atau string ter-escape."""
    if v is None or v == "":
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def gj(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def geom_sql(g):
    return "ST_Force2D(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))" % q(json.dumps(g))


def fc_geojson(name):
    return [f for f in gj(name)["features"] if f.get("geometry")]


def polygon_area_ha(g):
    """Luas kasar poligon dalam hektar (rumus spherical eksak terlalu berat)."""
    import math
    pts = []
    if g["type"] == "Polygon":
        pts = g["coordinates"][0]
    elif g["type"] == "MultiPolygon":
        pts = g["coordinates"][0][0]
    if not pts:
        return None
    lat0 = sum(p[1] for p in pts) / len(pts)
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    a = 0.0
    for i in range(len(pts) - 1):
        x1, y1 = (pts[i][0] - pts[0][0]) * kx, (pts[i][1] - pts[0][1]) * ky
        x2, y2 = (pts[i + 1][0] - pts[0][0]) * kx, (pts[i + 1][1] - pts[0][1]) * ky
        a += x1 * y2 - x2 * y1
    return round(abs(a) / 2 / 10000, 4)


L = []
w = L.append
w("-- Generated otomatis oleh database/generate_seed.py — jangan diedit manual.")
w("-- Sumber: webgis_data/*.geojson + webgis_data/curah_hujan_lamsel_bulanan_2025.csv")
w("BEGIN;")
w("TRUNCATE curah_hujan, rute_evakuasi, tes, fasilitas, zona_rawan, permukiman, desa, kecamatan RESTART IDENTITY;")
w("")

# --- kecamatan
w("-- Kecamatan")
for f in fc_geojson("batas_kecamatan_study.geojson"):
    p = f["properties"]
    w("INSERT INTO kecamatan (nama, kode_bps, geom) VALUES (%s, %s, %s);"
      % (q(p.get("NAMOBJ", "").strip() or None), q(p.get("KDCBPS")), geom_sql(f["geometry"])))
w("")

# --- desa
w("-- Desa / kelurahan")
for f in fc_geojson("batas_desakel_study.geojson"):
    p = f["properties"]
    w("INSERT INTO desa (nama, kecamatan, geom) VALUES (%s, %s, %s);"
      % (q(p.get("NAMOBJ", "").strip() or None), q(p.get("WADMKC")), geom_sql(f["geometry"])))
w("")

# --- permukiman
w("-- Permukiman")
for f in fc_geojson("permukiman_study.geojson"):
    w("INSERT INTO permukiman (luas_ha, geom) VALUES (%s, %s);"
      % (q(polygon_area_ha(f["geometry"])), geom_sql(f["geometry"])))
w("")

# --- zona rawan
w("-- Zona rawan tsunami")
for f in fc_geojson("zona_rawan.geojson"):
    p = f["properties"]
    w("INSERT INTO zona_rawan (kelas, buffer_m, warna, geom) VALUES (%s, %s, %s, %s);"
      % (q(p["kelas"]), q(p["buffer_m"]), q(p.get("warna")), geom_sql(f["geometry"])))
w("")

# --- fasilitas (non-permukiman, non-rute, non-zona)
fas_map = {
    "pendidikan_study.geojson": "pendidikan",
    "sarana_ibadah_study.geojson": "ibadah",
    "pemerintahan_study.geojson": "pemerintahan",
    "arena_olahraga_study.geojson": "olahraga",
    "jembatan_study.geojson": "jembatan",
    "pelabuhan_study.geojson": "pelabuhan",
}
w("-- Fasilitas umum")
for fn, cat in fas_map.items():
    for f in fc_geojson(fn):
        p = f["properties"]
        nm = (p.get("NAMOBJ") or p.get("NAMA") or "").strip() or None
        w("INSERT INTO fasilitas (kategori, nama, geom) VALUES (%s, %s, %s);"
          % (q(cat), q(nm), geom_sql(f["geometry"])))
w("")

# --- TES
w("-- Titik Evakuasi Sementara (TES)")
tes = json.load(open(os.path.join(DATA, "tes_points.json"), encoding="utf-8"))
for t in tes:
    w("INSERT INTO tes (id, nama, desa, kecamatan, sumber_layer, elevasi_m, geom) "
      "VALUES (%s, %s, %s, %s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326));"
      % (q(t["id"]), q(t.get("nama")), q(t.get("desa")), q(t.get("kecamatan")),
         q(t.get("layer")), q(t.get("elevasi")), t["lon"], t["lat"]))
w("")

# --- rute evakuasi
w("-- Rute evakuasi (hasil graph routing)")
for f in fc_geojson("rute_evakuasi.geojson"):
    p = f["properties"]
    w("INSERT INTO rute_evakuasi (perm_id, tes_id, jarak_m, waktu_menit, tes_elevasi, geom) "
      "VALUES (%s, %s, %s, %s, %s, %s);"
      % (q(p["perm_id"]), q(p["tes_id"]), q(p["jarak_m"]), q(p["waktu_menit"]),
         q(p.get("tes_elevasi")), geom_sql(f["geometry"])))
w("")

# --- curah hujan
w("-- Curah hujan bulanan 2025 (data dinamis)")
csvp = os.path.join(DATA, "curah_hujan_lamsel_bulanan_2025.csv")
with open(csvp, encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))
print("kolom CSV:", list(rows[0].keys()) if rows else "kosong")
for r in rows:
    w("INSERT INTO curah_hujan (periode, curah_mm, faktor, kategori, keterangan) "
      "VALUES (%s, %s, %s, %s, %s);"
      % (q(r["periode"] + "-01" if len(r["periode"]) == 7 else r["periode"]),
         q(r["curah_hujan_mm"]), q(r["faktor_kecepatan_evakuasi"]),
         q(r.get("kategori_hujan")),
         q("anomali %s%% terhadap rata-rata historis %s mm; status %s"
           % (r.get("anomali_persen"), r.get("rata_rata_historis_mm"), r.get("status")))))
w("")
w("COMMIT;")

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(L) + "\n")

print("ditulis:", OUT, round(os.path.getsize(OUT) / 1048576, 2), "MB")
print("baris INSERT:", sum(1 for x in L if x.startswith("INSERT")))
