"""Extract compact railway features from a Geofabrik PBF for offline comparison.

Run with Python 3.10+ and osmium 4.4.0. Local JSON contains OSM data
(© OpenStreetMap contributors, ODbL). Keep the intermediate out of Git.
"""

import json
import sys

import osmium as osm

TRACKS = {
    "rail",
    "light_rail",
    "subway",
    "monorail",
    "tram",
    "narrow_gauge",
    "funicular",
}
STOPS = {"station", "halt", "tram_stop", "stop"}


def extract(path):
    ways, stops, routes = {}, {}, {}
    source = osm.FileProcessor(path).with_locations("sparse_mem_array")
    source = source.with_filter(
        osm.filter.KeyFilter("railway", "public_transport", "route", "route_master")
    )
    for obj in source:
        tags = obj.tags
        rail = tags.get("railway")
        if obj.is_relation():
            if tags.get("route") in TRACKS | {"train", "railway"}:
                routes[obj.id] = [
                    dict(tags),
                    [
                        m.ref
                        for m in obj.members
                        if m.type == "w" and not m.role.startswith("platform")
                    ],
                ]
        elif obj.is_way() and rail in TRACKS:
            ways[obj.id] = [dict(tags), [[n.ref, n.lon, n.lat] for n in obj.nodes]]
        elif rail in STOPS or tags.get("public_transport") in (
            "stop_position",
            "station",
        ):
            if not tags.get("name") and not tags.get("name:ja"):
                continue
            if obj.is_node():
                xy = [obj.location.lon, obj.location.lat]
            else:
                xy = [
                    sum(x) / len(x) for x in zip(*[(n.lon, n.lat) for n in obj.nodes])
                ]
            stops[obj.type_str() + str(obj.id)] = [dict(tags), xy]
    return {
        "timestamp": source.header.get("osmosis_replication_timestamp"),
        "ways": ways,
        "stops": stops,
        "routes": routes,
    }


if __name__ == "__main__":
    json.dump(extract(sys.argv[1]), sys.stdout, ensure_ascii=False)
