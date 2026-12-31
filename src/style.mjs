export const land = '#f8f6ef';
const water = '#b7d8e6';
const greens = new Set(['forest', 'wood', 'scrub', 'nature_reserve']);
const parks = new Set([
    'park',
    'garden',
    'grass',
    'recreation_ground',
    'cemetery',
    'golf_course',
    'meadow',
]);
const railways = new Set([
    'rail',
    'light_rail',
    'subway',
    'monorail',
    'tram',
    'funicular',
    'narrow_gauge',
]);

export function classify(layer, p, zoom) {
    const k = p.kind;
    switch (layer) {
        case 'land':
        case 'sites':
            if (greens.has(k)) return 'forest';
            if (parks.has(k)) return 'park';
            if (['residential', 'commercial', 'industrial', 'retail'].includes(k)) return 'urban';
            break;
        case 'ocean':
        case 'water_polygons':
            return 'water';
        case 'water_lines':
            return k === 'river' || zoom >= 14 ? 'river' : null;
        case 'buildings':
            return zoom >= 15 ? 'building' : null;
        case 'pier_polygons':
        case 'bridges':
            return 'bridge';
        case 'streets':
            if (railways.has(k)) {
                if (p.service && zoom < 15) return null;
                return p.tunnel || k === 'subway' ? 'tunnel' : 'rail';
            }
            if (k === 'motorway' || k === 'trunk') return 'express';
            if (k === 'primary' || k === 'secondary') return zoom >= 10 ? 'major' : null;
            if (k === 'tertiary' || k === 'unclassified') return zoom >= 11 ? 'road' : null;
            if (zoom >= 13 && ['residential', 'living_street', 'service'].includes(k))
                return 'street';
            if (zoom >= 15 && ['footway', 'path', 'pedestrian', 'steps'].includes(k)) return 'path';
    }
    return null;
}

export function paint(ctx, paths, zoom, scale) {
    ctx.lineJoin = ctx.lineCap = 'round';
    function fill(key, color) {
        if (!paths[key]) return;
        ctx.fillStyle = color;
        for (const path of paths[key].parts) ctx.fill(path);
    }
    function line(key, color, width, dash = []) {
        if (!paths[key] || width <= 0) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = width / scale;
        ctx.setLineDash(dash.map((v) => v / scale));
        for (const path of paths[key].parts) ctx.stroke(path);
    }
    fill('urban', '#efede7');
    fill('forest', '#dce8d3');
    fill('park', '#e2edd9');
    fill('water', water);
    line('river', water, zoom < 13 ? 1.2 : 2.4);
    fill('bridge', land);
    fill('building', '#e5e1d9');
    const detail = Math.max(0, zoom - 12);
    const roads = [
        ['street', 0.7 + detail * 0.62],
        ['road', zoom < 11 ? 0 : 1 + detail * 0.85],
        ['major', zoom < 10 ? 0 : 1.45 + detail * 1.05],
        ['express', zoom < 10 ? 1 : 1.8 + detail * 1.25],
    ];
    for (const [key, width] of roads) if (width) line(key, '#dbd8d0', width + 0.95);
    for (const [key, width] of roads) line(key, key === 'express' ? '#fffbea' : '#fff', width);
    line('path', '#ccc5b9', 1, [2, 2]);
    const gauge = Math.max(0.85, Math.min(3, (zoom - 6) * 0.24));
    line('tunnel', '#9fa5aa', gauge * 0.82, [3, 3]);
    line('rail', '#fffdf8', gauge + 1.4);
    line('rail', '#92999d', gauge);
    if (zoom >= 13) line('rail', '#fffdf9', gauge * 0.5, [5, 3]);
}

export function captionStyle(label, z) {
    if (label.kind === 'station') return z >= 12 ? [2, 11, '#536677'] : null;
    if (['city', 'state_capital', 'capital'].includes(label.kind)) {
        if (z < 11 && label.pop < (z < 10 ? 350000 : 120000)) return null;
        return label.pop >= 300000 ? [0, 15, '#53616a'] : [1, 12, '#687173'];
    }
    if (['town', 'village', 'suburb', 'borough'].includes(label.kind) && z >= 11)
        return [3, 12, '#707775'];
    if (['quarter', 'neighbourhood'].includes(label.kind) && z >= 14) return [4, 11, '#868581'];
    return null;
}
