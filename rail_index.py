"""Build a Tripmap rail graph from comparison/extract.py output.

python rail_index.py rail.json relations.json > kansai.osm.json.gz
The relation list maps archive line IDs to reviewed OSM corridor candidates.
Coordinates are WGS84. Connectivity is exclusively by shared OSM node ID.
"""

import gzip
import json
import sys
from pathlib import Path


def build(data, lines):
    nodes, ways, routes = {}, {}, {}
    for rid in sorted({r for ids in lines.values() for r in ids}):
        members = []
        for wid in data["routes"][str(rid)][1]:
            if str(wid) not in data["ways"]:
                continue
            tags, way = data["ways"][str(wid)]
            if tags.get("service") in ("yard", "spur"):
                continue
            members.append(wid)
            ways[wid] = [n for n, x, y in way]
            nodes.update({n: [x, y] for n, x, y in way})
        if not members:
            raise ValueError(f"no tracks for relation {rid}")
        routes[rid] = members
    fields = [
        "name",
        "name:ja",
        "operator",
        "network",
        "highspeed",
        "KSJ2:LIN",
        "station",
        "subway",
        "train",
    ]
    stops = {
        key: [{k: tags[k] for k in fields if k in tags}, xy]
        for key, (tags, xy) in data["stops"].items()
        if tags.get("railway") in ("station", "halt", "tram_stop")
    }
    return {
        "format": "osm-rail-1",
        "timestamp": data["timestamp"],
        "credit": "Rail graph © OpenStreetMap contributors · ODbL",
        "license": "https://www.openstreetmap.org/copyright",
        "nodes": nodes,
        "ways": ways,
        "routes": routes,
        "stops": stops,
    }


if __name__ == "__main__":
    index = build(*(json.loads(Path(path).read_bytes()) for path in sys.argv[1:]))
    with gzip.GzipFile(fileobj=sys.stdout.buffer, mode="wb", mtime=0) as out:
        out.write(json.dumps(index, ensure_ascii=False, separators=(",", ":")).encode())
