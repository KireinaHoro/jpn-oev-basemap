#!/usr/bin/env bash
# From comparison/ with requirements.txt installed, run
# ./reproduce.sh /path/to/kansai.osm.pbf /tmp/comparison
# Optional third and fourth arguments supply a resolved trip ZIP and N02 index.
# Reference checkouts: jsteward.moe d1863cc, tripmap a42f0aa.
# Geofabrik https://download.geofabrik.de/asia/japan/kansai.html
# 2026-12-29T21:22:51Z SHA256 939b4251781ee9b832e09dcbbc239fcfc142dda556896329a65815dca5339ba6
# © OpenStreetMap contributors https://www.openstreetmap.org/copyright (ODbL)
# Distances compare sampled OSM geometry with processed MLIT N02-24 data
# https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html (CC BY 4.0).
set -euo pipefail
pbf=${1:?provide a Kansai PBF}
out=${2:?provide an output directory}
trip=${3:-$(nix build "git+file://$(realpath ../../jsteward.moe)?rev=d1863cc0523e65ab3dd36001df4ebcb9aceae36e#kansai" --no-link --print-out-paths)/kansai-2026.trip.zip}
index=${4:-$(nix build "git+file://$(realpath ../../tripmap)?rev=a42f0aa20603fcbd1efb73564cd0f66e722c92c4#mlit-index" --no-link --print-out-paths)}
mkdir -p "$out"
python extract.py "$pbf" > "$out/rail.json"
python compare.py "$out/rail.json" "$trip" > "$out/legs.csv"
python through.py "$out/rail.json" "$out/legs.csv" > "$out/through.csv"
python region.py "$out/rail.json" "$index" > "$out/region.json"
