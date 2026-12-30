"""Compare a Tripmap MLIT-resolved ZIP with OSM railway corridor graphs.

Usage: python compare.py rail.json resolved/kansai-2026.trip.zip > legs.csv
Use numpy 2.2.6 and scipy 1.15.3. Relation choices describe infrastructure,
not actual trains. Route selection uses no MLIT coordinates or lengths.
"""

import csv
import itertools
import json
import sys
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

# Local equirectangular metres around Kansai. Intended for comparisons only.
SCALE = np.array([91500.0, 111000.0])


def samples(path, step=10):
    lengths = np.linalg.norm(np.diff(path, axis=0), axis=1)
    axis = np.r_[0.0, np.cumsum(lengths)]
    ticks = np.linspace(0, axis[-1], int(np.ceil(axis[-1] / step)) + 1)
    return np.column_stack([np.interp(ticks, axis, col) for col in path.T]), axis[-1]


def graph(data, relation):
    nodes, edges = {}, set()
    for way_id in dict.fromkeys(
        w for rid in relation for w in data["routes"][str(rid)][1]
    ):
        if str(way_id) not in data["ways"]:
            continue
        tags, way = data["ways"][str(way_id)]
        if tags.get("service") in ("yard", "spur"):
            continue
        for ref, x, y in way:
            nodes[ref] = (x, y)
        edges.update((a[0], b[0]) for a, b in itertools.pairwise(way))
    if not edges:
        return None
    index = {n: i for i, n in enumerate(nodes)}
    coords = np.array(list(nodes.values())) * SCALE
    u, v = np.array([(index[a], index[b]) for a, b in sorted(edges)]).T
    network = csr_matrix(
        (np.linalg.norm(coords[u] - coords[v], axis=1), (u, v)),
        shape=(len(nodes), len(nodes)),
    )
    return network, coords, connected_components(network, directed=False)[1]


def trace(network, coords, components, anchors, limit):
    # Keep multiple possible tracks at a station until all anchors have
    # been visited. The closest track alone can lead to a distant crossover.
    choices = []
    for candidates in anchors:
        matches = {}
        for key, xy in candidates:
            offsets = np.linalg.norm(coords - xy, axis=1)
            for i in np.flatnonzero(offsets <= limit):
                item = (offsets[i], key)
                if i not in matches or item < matches[i]:
                    matches[i] = item
        if not matches:
            return None
        choices.append(matches)
    shared = set.intersection(*(set(components[list(c)]) for c in choices))
    if not shared:
        return None
    layers = [[i for i in c if components[i] in shared] for c in choices]
    costs = np.array([2 * choices[0][i][0] for i in layers[0]])
    history = []
    for pos, (starts, ends) in enumerate(itertools.pairwise(layers), 1):
        dist, parents = dijkstra(
            network, directed=False, indices=starts, return_predecessors=True
        )
        scores = costs[:, None] + dist[:, ends]
        best = np.argmin(scores, axis=0)
        costs = scores[best, np.arange(len(ends))] + [
            2 * choices[pos][i][0] for i in ends
        ]
        history.append((best, parents))
    idx = int(costs.argmin())
    anchors_used = [layers[-1][idx]]
    route = anchors_used.copy()
    for layer, (best, parents) in reversed(list(zip(layers, history))):
        idx = best[idx]
        start = layer[idx]
        if start == route[-1]:
            return None
        while route[-1] != start:
            node = parents[idx, route[-1]]
            if node < 0:
                return None
            route.append(node)
        anchors_used.append(start)
    distances, keys = zip(*(c[i] for c, i in zip(choices, reversed(anchors_used))))
    return distances, keys, coords[route[::-1]]


OPERATORS = {
    "南海電鉄": {"南海電気鉄道"},
    "JR西日本": {"西日本旅客鉄道"},
    "阪神電車": {"阪神電気鉄道"},
    "京阪電車": {"京阪電気鉄道"},
    "神戸市営地下鉄": {"神戸市交通局"},
    "京都市営地下鉄": {"京都市交通局"},
    "Osaka Metro": {"大阪メトロ", "大阪市高速電気軌道"},
}


def compatible(tags, line, operator):
    company = tags.get("operator")
    if line == "shintetsu-arima" and tags.get("network") == "神戸電鉄有馬線":
        return True  # 谷上 has a shared station operator
    if company and company not in OPERATORS.get(operator, {operator}) | {operator}:
        return False
    if (
        tags.get("highspeed") == "yes" or "新幹線" in tags.get("KSJ2:LIN", "")
    ) and line != "shinkansen-sanyo":
        return False
    metro = line.startswith(("kobe-", "metro-", "kyoto-"))
    if tags.get("station") == "subway" or tags.get("subway") == "yes":
        return metro or tags.get("train") == "yes"
    return True


def audit(data, itinerary, shapes, relations, limit=150):
    stations = defaultdict(list)
    for key, (tags, xy) in data["stops"].items():
        if tags.get("railway") in ("station", "halt"):
            for name in {tags.get("name:ja"), tags.get("name")} - {None}:
                stations[name].append((key, np.array(xy) * SCALE))
    graphs = {}
    for day in itinerary["days"]:
        previous = None
        for leg in day["legs"]:
            if leg.get("line") not in itinerary["lines"]:
                continue
            line = leg["line"]
            if itinerary["lines"][line]["mode"] not in ("rail", "metro", "tram"):
                continue
            stops = [itinerary["stops"][s] for s in leg["via"]]
            op = itinerary["lines"][line]["operator"]
            anchors = [
                [
                    (k, xy)
                    for k, xy in stations[s["name"]]
                    if compatible(data["stops"][k][0], line, op)
                ]
                for s in stops
            ]
            results = []
            for rid in relations[line]:
                if rid not in graphs:
                    graphs[rid] = graph(data, [rid])
                if not graphs[rid]:
                    continue
                result = trace(*graphs[rid], anchors, limit)
                if result:
                    offsets, keys, path = result
                    results.append(
                        (
                            sum(offsets) * 2 + samples(path)[1],
                            rid,
                            max(offsets),
                            keys,
                            path,
                        )
                    )
            ref, length = samples(np.array(shapes[leg["shape"]]) * SCALE)
            row = {
                "leg": leg["id"],
                "line": line,
                "mlit_m": round(length),
                "matches": len(results),
            }
            if previous is not None:
                row["join_m"] = ""
            if results:
                _, rid, offset, keys, path = min(results, key=lambda x: x[0])
                if previous is not None:
                    row["join_m"] = round(np.linalg.norm(path[0] - previous))
                previous = path[-1] if leg["next"] == "through" else None
                trial, trial_length = samples(path)
                a = cKDTree(trial).query(ref)[0]
                b = cKDTree(ref).query(trial)[0]
                row.update(
                    relation=rid,
                    osm_m=round(trial_length),
                    snap_m=round(offset),
                    mlit_to_osm_p95_m=round(np.percentile(a, 95)),
                    osm_to_mlit_p95_m=round(np.percentile(b, 95)),
                    max_m=round(max(a.max(), b.max())),
                    station_ids=" ".join(keys),
                )
            else:
                previous = None
            yield row


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text())
    relations = json.loads(Path(__file__).with_name("relations.json").read_text())
    with ZipFile(sys.argv[2]) as z:
        itinerary = json.loads(z.read("itinerary.json"))
        shapes = {
            f["id"]: f["geometry"]["coordinates"]
            for f in json.loads(z.read("shapes.geojson"))["features"]
        }
    rows = list(audit(data, itinerary, shapes, relations))
    output = csv.DictWriter(
        sys.stdout,
        fieldnames=list(dict.fromkeys(k for r in rows for k in r)),
        lineterminator="\n",
    )
    output.writeheader()
    output.writerows(rows)
