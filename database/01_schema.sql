-- =====================================================================
-- WebGIS Mitigasi Tsunami — Kecamatan Kalianda & Rajabasa
-- Skema database PostgreSQL + PostGIS 3.x
--
-- Cara pakai:
--   createdb -p 5432 -U postgres webgis_tsunami
--   psql -p 5432 -U postgres -d webgis_tsunami -f 01_schema.sql
--   psql -p 5432 -U postgres -d webgis_tsunami -f 02_seed.sql
--
-- Semua geometri memakai SRID 4326 (WGS 84), sama seperti GeoJSON RFC 7946.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS postgis;

-- ---------------------------------------------------------------------
-- Referensi wilayah
-- ---------------------------------------------------------------------
CREATE TABLE kecamatan (
    id          SERIAL PRIMARY KEY,
    nama        VARCHAR(80)  NOT NULL,
    kode_bps    VARCHAR(20),
    geom        GEOMETRY(MULTIPOLYGON, 4326) NOT NULL
);

CREATE TABLE desa (
    id          SERIAL PRIMARY KEY,
    nama        VARCHAR(120) NOT NULL,
    kecamatan   VARCHAR(80),
    geom        GEOMETRY(MULTIPOLYGON, 4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- Data tematik
-- ---------------------------------------------------------------------
CREATE TABLE permukiman (
    id          SERIAL PRIMARY KEY,
    luas_ha     NUMERIC(12,4),
    geom        GEOMETRY(GEOMETRY, 4326) NOT NULL   -- Polygon / MultiPolygon
);

CREATE TABLE zona_rawan (
    id          SERIAL PRIMARY KEY,
    kelas       VARCHAR(20)  NOT NULL,               -- Tinggi / Sedang / Rendah
    buffer_m    INTEGER      NOT NULL,
    warna       VARCHAR(9),
    geom        GEOMETRY(MULTIPOLYGON, 4326) NOT NULL
);

-- Fasilitas umum: pendidikan, ibadah, pemerintahan, olahraga, jembatan, pelabuhan
CREATE TABLE fasilitas (
    id          SERIAL PRIMARY KEY,
    kategori    VARCHAR(40)  NOT NULL,
    nama        VARCHAR(160),
    geom        GEOMETRY(GEOMETRY, 4326) NOT NULL    -- Point / LineString
);

-- ---------------------------------------------------------------------
-- Titik Evakuasi Sementara (TES)
-- ---------------------------------------------------------------------
CREATE TABLE tes (
    id          INTEGER PRIMARY KEY,                 -- 1..10, dipakai di frontend
    nama        VARCHAR(120),
    desa        VARCHAR(120),
    kecamatan   VARCHAR(80),
    sumber_layer VARCHAR(40),                        -- layer asal fasilitas
    elevasi_m   INTEGER,
    geom        GEOMETRY(POINT, 4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- Rute evakuasi hasil graph routing
-- ---------------------------------------------------------------------
CREATE TABLE rute_evakuasi (
    id          SERIAL PRIMARY KEY,
    perm_id     INTEGER NOT NULL,                    -- id permukiman asal
    tes_id      INTEGER NOT NULL REFERENCES tes(id),
    jarak_m     INTEGER NOT NULL,
    waktu_menit INTEGER NOT NULL,
    tes_elevasi INTEGER,
    geom        GEOMETRY(LINESTRING, 4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- Data dinamis curah hujan bulanan 2025
-- ---------------------------------------------------------------------
CREATE TABLE curah_hujan (
    id          SERIAL PRIMARY KEY,
    periode     DATE         NOT NULL UNIQUE,        -- tanggal 1 tiap bulan
    curah_mm     NUMERIC(8,2) NOT NULL,
    faktor      NUMERIC(5,2) NOT NULL DEFAULT 1.00,  -- pengali service area
    kategori    VARCHAR(40),                        -- mis. 'Tinggi (300-500 mm)'
    keterangan  TEXT,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Index spasial
-- ---------------------------------------------------------------------
CREATE INDEX idx_kecamatan_geom   ON kecamatan    USING GIST (geom);
CREATE INDEX idx_desa_geom        ON desa         USING GIST (geom);
CREATE INDEX idx_permukiman_geom  ON permukiman   USING GIST (geom);
CREATE INDEX idx_zona_geom        ON zona_rawan   USING GIST (geom);
CREATE INDEX idx_fasilitas_geom   ON fasilitas    USING GIST (geom);
CREATE INDEX idx_tes_geom         ON tes          USING GIST (geom);
CREATE INDEX idx_rute_geom        ON rute_evakuasi USING GIST (geom);
CREATE INDEX idx_rute_tes         ON rute_evakuasi (tes_id);
CREATE INDEX idx_rute_perm        ON rute_evakuasi (perm_id);

-- ---------------------------------------------------------------------
-- View bantu untuk presentasi
-- ---------------------------------------------------------------------
-- Permukiman per kecamatan
CREATE VIEW v_permukiman_per_kecamatan AS
SELECT k.nama AS kecamatan,
       count(p.id)                            AS jumlah_permukiman,
       round((sum(ST_Area(p.geom::geography)) / 10000.0)::numeric, 2) AS luas_ha
FROM kecamatan k
JOIN permukiman p ON ST_Intersects(k.geom, p.geom)
GROUP BY k.nama
ORDER BY jumlah_permukiman DESC;

-- Ringkasan aksesibilitas evakuasi
CREATE VIEW v_ringkasan_evakuasi AS
SELECT count(*) FILTER (WHERE r.waktu_menit <= 15)           AS terlayani,
       count(*) FILTER (WHERE r.waktu_menit >  15)           AS underserved,
       count(*)                                              AS total,
       round(avg(r.jarak_m)::numeric)                        AS rata_jarak_m,
       round(avg(r.waktu_menit)::numeric)                    AS rata_waktu_menit
FROM rute_evakuasi r;
