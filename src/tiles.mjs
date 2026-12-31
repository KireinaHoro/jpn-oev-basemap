// Shortbread v1. Decode once per source tile, then paint at the device scale.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { classify } from './style.mjs';

// Large paths make closePath expensive in Chrome. Start a new batch only
// between features, so each polygon keeps all of its interior rings.
export function featurePath(batch) {
    if (!batch.parts.length || batch.count >= 512) {
        batch.parts.push(new Path2D());
        batch.count = 0;
    }
    return batch.parts.at(-1);
}

export function decode(bytes, zoom) {
    const { layers } = new VectorTile(new PbfReader(bytes));
    const paths = {},
        labels = [];
    for (const name of [
        'ocean',
        'water_polygons',
        'land',
        'sites',
        'water_lines',
        'pier_polygons',
        'bridges',
        'buildings',
        'streets',
        'place_labels',
        'public_transport',
    ]) {
        const layer = layers[name];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i++) {
            const f = layer.feature(i),
                p = f.properties;
            if (name === 'place_labels' || name === 'public_transport') {
                if (!p.name || f.type !== 1) continue;
                const station = name === 'public_transport';
                if (
                    station &&
                    !['railway_station', 'station', 'halt', 'tram_stop', 'subway_station'].includes(
                        p.kind,
                    )
                )
                    continue;
                const point = f.loadGeometry()[0][0];
                if (point.x < 0 || point.y < 0 || point.x >= f.extent || point.y >= f.extent)
                    continue;
                labels.push({
                    name: p.name,
                    kind: station ? 'station' : p.kind,
                    pop: Number(p.population) || 0,
                    x: point.x / f.extent,
                    y: point.y / f.extent,
                });
                continue;
            }
            const key = classify(name, p, zoom);
            if (!key) continue;
            const batch = (paths[key] ??= { parts: [], count: 0 });
            const path = featurePath(batch);
            const unit = 4096 / f.extent;
            for (const points of f.loadGeometry()) {
                batch.count += points.length;
                path.moveTo(points[0].x * unit, points[0].y * unit);
                for (let j = 1; j < points.length; j++)
                    path.lineTo(points[j].x * unit, points[j].y * unit);
                if (f.type === 3) path.closePath();
            }
        }
    }
    return { paths, labels };
}

// Leaflet uses 256 CSS pixels at zoom zero. A 512-pixel tile addresses z-1.
export function sourceTile({ x, y, z }) {
    const level = Math.min(z - 1, 14),
        factor = 2 ** (z - 1 - level);
    return { z: level, x: Math.floor(x / factor), y: Math.floor(y / factor), factor };
}
