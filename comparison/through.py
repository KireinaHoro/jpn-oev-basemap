"""Test continuity on the union of selected relation ways at through boundaries.
Use station IDs from the individual traces. No edges across gaps are added.
A union allows a change of corridor away from the boundary. This is a
connectivity test, not proof of the correct train movement.
"""

import csv
import json
import sys
from pathlib import Path

from compare import SCALE, graph, np, trace


def test(data, group, relations):
    anchors = []
    for j, row in enumerate(group):
        for i, k in enumerate(row["station_ids"].split()):
            if i or not j:
                anchors.append([])
            anchors[-1].append((k, np.array(data["stops"][k][1]) * SCALE))
    selected = [r["relation"] for r in group]
    pool = [rid for r in group for rid in relations[r["line"]]]
    return [
        " ".join(r["leg"] for r in group),
        sum(int(r["mlit_m"]) for r in group),
        length_on(data, selected, anchors),
        length_on(data, pool, anchors),
    ]


def length_on(data, ids, anchors):
    net = graph(data, ids)
    result = trace(*net, anchors, 150)
    length = (
        round(np.linalg.norm(np.diff(result[2], axis=0), axis=1).sum())
        if result
        else None
    )
    return length


if __name__ == "__main__":
    with open(sys.argv[1]) as f:
        data = json.load(f)
    relations = json.loads(Path(__file__).with_name("relations.json").read_text())
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["legs", "mlit_m", "selected_osm_m", "pooled_osm_m"])
    group = []
    with open(sys.argv[2]) as f:
        for row in csv.DictReader(f):
            if not row.get("join_m"):
                if len(group) > 1:
                    writer.writerow(test(data, group, relations))
                group = []
            group.append(row)
    if len(group) > 1:
        writer.writerow(test(data, group, relations))
