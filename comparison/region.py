"""Measure track proximity in a Kansai window, ignoring operator and line identity."""

import json
import sys

from compare import SCALE, cKDTree, np, samples


def inside(p):
    return 134.6 <= p[0] <= 136 and 34.15 <= p[1] <= 35.1


def points(paths):
    for path in paths:
        if len(path) < 2 or not any(map(inside, path)):
            continue
        xy, _ = samples(np.asarray(path) * SCALE, 20)
        yield xy[
            ((xy >= SCALE * [134.6, 34.15]) & (xy <= SCALE * [136, 35.1])).all(axis=1)
        ]


if __name__ == "__main__":
    with open(sys.argv[1]) as f:
        data = json.load(f)
    with open(sys.argv[2]) as f:
        index = json.load(f)
        tracks = index["tracks"]
    ways = (
        [n[1:] for n in way]
        for tags, way in data["ways"].values()
        if not tags.get("service")
    )
    tree = cKDTree(np.vstack(list(points(ways))))
    dist = {}
    for line, paths in tracks.items():
        parts = list(points(paths))
        if parts:
            dist[line] = tree.query(np.vstack(parts))[0]
    all_dist = np.concatenate(list(dist.values()))
    # Each MLIT station record belongs to an operator and a line. Multiple
    # records may refer to the same interchange or match the same OSM object.
    stations = [
        (tags, np.array(xy) * SCALE)
        for tags, xy in data["stops"].values()
        if tags.get("railway") in ("station", "halt", "tram_stop")
    ]
    nodes = cKDTree([xy for tags, xy in stations])
    misses = []
    counts = {"records": 0, "nearby": 0, "exact_name": 0}
    for name, entries in index["stations"].items():
        for entry in entries:
            center = np.mean(entry[3], axis=0)
            if not inside(center):
                continue
            counts["records"] += 1
            nearby = nodes.query_ball_point(center * SCALE, 250)
            counts["nearby"] += bool(nearby)
            matched = any(
                name in (stations[i][0].get("name"), stations[i][0].get("name:ja"))
                for i in nearby
            )
            counts["exact_name"] += matched
            if not matched:
                misses.append(
                    [
                        *entry[:2],
                        name,
                        sorted({stations[i][0].get("name", "") for i in nearby}),
                    ]
                )
    print(
        json.dumps(
            {
                "stations_250m": counts,
                "unmatched_with_nearby_names": misses,
                "lines": len(dist),
                "samples": len(all_dist),
                "within_m": {d: int((all_dist <= d).sum()) for d in [25, 50, 100]},
                "misses_over_100m": {
                    k: int((v > 100).sum()) for k, v in dist.items() if (v > 100).any()
                },
            },
            indent=2,
            ensure_ascii=False,
        )
    )
