#!/usr/bin/env bash
# Sync webgis (kerja) -> webgis_deploy (publish), lalu commit+push.
# Pakai: bash deploy.sh "pesan commit"
set -euo pipefail

SRC="/c/laragon/www/webgis"
DST="/c/laragon/www/webgis_deploy"
MSG="${1:-update webgis}"

# file data yang dibutuhkan runtime (config file: + csv + graph + tes)
FILES=$(grep -o 'file: "[^"]*"' "$SRC/js/config.js" | sed 's/file: "//;s/"//')
FILES="$FILES
curah_hujan_lamsel_bulanan_2025.csv
routing_graph.json
tes_points.json"

# kode + html
cp "$SRC/index.html" "$DST/index.html"
rsync -a --delete "$SRC/css/" "$DST/css/" 2>/dev/null || { rm -rf "$DST/css"; cp -r "$SRC/css" "$DST/css"; }
rsync -a --delete "$SRC/js/" "$DST/js/" 2>/dev/null || { rm -rf "$DST/js"; cp -r "$SRC/js" "$DST/js"; }

# data
mkdir -p "$DST/webgis_data"
echo "$FILES" | grep -v '^$' | while read -r f; do
  cp "$SRC/webgis_data/$f" "$DST/webgis_data/$f"
done

cd "$DST"
git add -A
if git diff --cached --quiet; then
  echo "tidak ada perubahan"
else
  git commit -qm "$MSG"
  git push -q origin main
  echo "pushed: $MSG"
fi
