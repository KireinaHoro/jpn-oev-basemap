import { land, paint } from './style.mjs';
import { sourceTile, decode } from './tiles.mjs';
import { drawLabels } from './labels.mjs';

const osmCredit =
    '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors · ODbL</a>';

export function createLayer(url, { attribution = osmCredit, labelFilter } = {}) {
    if (!url || !['{z}', '{x}', '{y}'].every((token) => url.includes(token))) {
        throw new TypeError('Expected a Shortbread XYZ URL template');
    }
    const cache = new Map(),
        loaded = new Set(),
        size = 512;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const caption = document.createElement('canvas');
    caption.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:350';
    caption.setAttribute('aria-hidden', 'true');
    let frame, map;
    function refresh() {
        if (frame || !map) return;
        frame = requestAnimationFrame(() => {
            frame = null;
            if (map && map.getZoom() != null) drawLabels(map, caption, loaded, ratio, labelFilter);
        });
    }
    const Basemap = L.GridLayer.extend({
        onAdd(target) {
            map = target;
            map.getPane('mapPane').append(caption);
            map.on('move resize', refresh);
            L.GridLayer.prototype.onAdd.call(this, target);
            refresh();
        },
        onRemove(target) {
            target.off('move resize', refresh);
            map = null;
            L.GridLayer.prototype.onRemove.call(this, target);
            cancelAnimationFrame(frame);
            frame = null;
            caption.remove();
            loaded.clear();
            for (const item of cache.values()) item.controller.abort();
            cache.clear();
        },
        redrawLabels: refresh,
    });
    const layer = new Basemap({
        tileSize: size,
        minZoom: 2,
        maxZoom: 19,
        attribution,
        keepBuffer: 1,
        updateWhenZooming: false,
        updateWhenIdle: true,
    });

    layer.createTile = function (coords, done) {
        const tile = document.createElement('canvas');
        tile.width = tile.height = size * ratio;
        const ctx = tile.getContext('2d');
        ctx.fillStyle = land;
        ctx.fillRect(0, 0, tile.width, tile.height);
        const src = sourceTile(coords);
        const key = L.Util.template(url, src);
        let item = cache.get(key);
        if (!item) {
            const controller = new AbortController();
            item = { refs: 0, controller };
            item.ready = fetch(key, { signal: controller.signal })
                .then((response) => {
                    if (!response.ok) throw Error('Vector tile HTTP ' + response.status);
                    return response.arrayBuffer();
                })
                .then((bytes) => {
                    controller.signal.throwIfAborted();
                    return decode(new Uint8Array(bytes), src.z + 1);
                });
            cache.set(key, item);
        }
        item.refs++;
        tile.release = () => {
            tile.release = null;
            if (--item.refs === 0) {
                item.controller.abort();
                cache.delete(key);
            }
        };
        item.ready
            .then(({ paths, labels }) => {
                if (!tile.release) return;
                const dx = coords.x - src.x * src.factor,
                    dy = coords.y - src.y * src.factor;
                const scale = (size * src.factor) / 4096;
                ctx.setTransform(
                    ratio * scale,
                    0,
                    0,
                    ratio * scale,
                    -dx * size * ratio,
                    -dy * size * ratio,
                );
                paint(ctx, paths, coords.z, scale);
                tile.names = labels;
                tile.source = src;
                done(null, tile);
                refresh();
            })
            .catch((error) => {
                if (tile.release) done(error, tile);
            });
        return tile;
    };
    layer.on('tileload', ({ tile }) => loaded.add(tile));
    layer.on('tileunload', ({ tile }) => {
        loaded.delete(tile);
        tile.release?.();
        refresh();
    });
    layer.on('load', () => {
        // Let Leaflet finish processing the last tile before consumers remove it.
        if (!loaded.size)
            queueMicrotask(() => {
                if (map && !loaded.size) layer.fire('sourceerror');
            });
    });
    return layer;
}

if (typeof window !== 'undefined') L.jpnOevBasemap = createLayer;
