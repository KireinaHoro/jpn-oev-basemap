// Shortbread v1. Decode once per source tile, then paint at the device scale.
import {VectorTile} from '@mapbox/vector-tile';
import {PbfReader} from 'pbf';

const land = '#f8f6ef', water = '#b7d8e6';
const greens = new Set(['forest','wood','scrub','nature_reserve']);
const parks = new Set(['park','garden','grass','recreation_ground','cemetery','golf_course','meadow']);
const railways = new Set(['rail','light_rail','subway','monorail','tram','funicular','narrow_gauge']);

export function classify(layer, p, zoom) {
    const k = p.kind;
    switch (layer) {
    case 'land':
    case 'sites':
        if (greens.has(k)) return 'forest';
        if (parks.has(k)) return 'park';
        if (['residential','commercial','industrial','retail'].includes(k)) return 'urban';
        break;
    case 'ocean': case 'water_polygons': return 'water';
    case 'water_lines': return k === 'river' || zoom >= 14 ? 'river' : null;
    case 'buildings': return zoom >= 15 ? 'building' : null;
    case 'pier_polygons': case 'bridges': return 'bridge';
    case 'streets':
        if (railways.has(k)) {
            if (p.service && zoom < 15) return null;
            return p.tunnel || k === 'subway' ? 'tunnel' : 'rail';
        }
        if (k === 'motorway' || k === 'trunk') return 'express';
        if (k === 'primary' || k === 'secondary') return zoom >= 10 ? 'major' : null;
        if (k === 'tertiary' || k === 'unclassified') return zoom >= 11 ? 'road' : null;
        if (zoom >= 13 && ['residential','living_street','service'].includes(k)) return 'street';
        if (zoom >= 15 && ['footway','path','pedestrian','steps'].includes(k)) return 'path';
    }
    return null;
}

// Large paths make closePath expensive in Chrome. Start a new batch only
// between features, so each polygon keeps all of its interior rings.
export function featurePath(batch) {
    if (!batch.parts.length || batch.count >= 512) {
        batch.parts.push(new Path2D());
        batch.count = 0;
    }
    return batch.parts.at(-1);
}

function decode(bytes, zoom) {
    const {layers} = new VectorTile(new PbfReader(bytes));
    const paths = {}, labels = [];
    for (const name of ['ocean','water_polygons','land','sites','water_lines','pier_polygons',
                        'bridges','buildings','streets','place_labels','public_transport']) {
        const layer = layers[name];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i++) {
            const f = layer.feature(i), p = f.properties;
            if (name === 'place_labels' || name === 'public_transport') {
                if (!p.name || f.type !== 1) continue;
                const station = name === 'public_transport';
                if (station && !['railway_station','station','halt','tram_stop','subway_station'].includes(p.kind)) continue;
                const point = f.loadGeometry()[0][0];
                if (point.x < 0 || point.y < 0 || point.x >= f.extent || point.y >= f.extent) continue;
                labels.push({name:p.name, kind:station ? 'station' : p.kind, pop:Number(p.population)||0,
                    x:point.x/f.extent, y:point.y/f.extent});
                continue;
            }
            const key = classify(name, p, zoom);
            if (!key) continue;
            const batch = paths[key] ??= {parts:[], count:0};
            const path = featurePath(batch);
            const unit = 4096/f.extent;
            for (const points of f.loadGeometry()) {
                batch.count += points.length;
                path.moveTo(points[0].x*unit, points[0].y*unit);
                for (let j=1; j<points.length; j++) path.lineTo(points[j].x*unit, points[j].y*unit);
                if (f.type === 3) path.closePath();
            }
        }
    }
    return {paths, labels};
}

function paint(ctx, paths, zoom, scale) {
    ctx.lineJoin = ctx.lineCap = 'round';
    function fill(key, color) {
        if (!paths[key]) return;
        ctx.fillStyle = color;
        for (const path of paths[key].parts) ctx.fill(path);
    }
    function line(key, color, width, dash = []) {
        if (!paths[key] || width <= 0) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = width/scale;
        ctx.setLineDash(dash.map(v => v/scale));
        for (const path of paths[key].parts) ctx.stroke(path);
    }
    fill('urban','#efede7');
    fill('forest','#dce8d3');
    fill('park','#e2edd9');
    fill('water',water);
    line('river',water,zoom < 13 ? 1.2 : 2.4);
    fill('bridge',land);
    fill('building','#e5e1d9');
    const detail = Math.max(0,zoom-12);
    const roads = [['street',.7+detail*.62],['road',zoom < 11 ? 0 : 1+detail*.85],
                   ['major',zoom < 10 ? 0 : 1.45+detail*1.05],['express',zoom < 10 ? 1 : 1.8+detail*1.25]];
    for (const [key,width] of roads) if (width) line(key,'#dbd8d0',width+.95);
    for (const [key,width] of roads) line(key,key === 'express' ? '#fffbea' : '#fff',width);
    line('path','#ccc5b9',1,[2,2]);
    const gauge = Math.max(.85,Math.min(3,(zoom-6)*.24));
    line('tunnel','#9fa5aa',gauge*.82,[3,3]);
    line('rail','#fffdf8',gauge+1.4);
    line('rail','#92999d',gauge);
    if (zoom >= 13) line('rail','#fffdf9',gauge*.5,[5,3]);
}

// Leaflet uses 256 CSS pixels at zoom zero. A 512-pixel tile addresses z-1.
export function sourceTile({x,y,z}) {
    const level = Math.min(z-1,14), factor = 2**(z-1-level);
    return {z:level, x:Math.floor(x/factor), y:Math.floor(y/factor), factor};
}

function captionStyle(label, z) {
    if (label.kind === 'station') return z >= 12 ? [2,11,'#536677'] : null;
    if (['city','state_capital','capital'].includes(label.kind)) {
        if (z < 11 && label.pop < (z < 10 ? 350000 : 120000)) return null;
        return label.pop >= 300000 ? [0,15,'#53616a'] : [1,12,'#687173'];
    }
    if (['town','village','suburb','borough'].includes(label.kind) && z >= 11) return [3,12,'#707775'];
    if (['quarter','neighbourhood'].includes(label.kind) && z >= 14) return [4,11,'#868581'];
    return null;
}

function install(map, attribution, redraw, url, fallback) {
    const cache = new Map(), size = 512;
    const ratio = Math.min(2,window.devicePixelRatio || 1);
    const layer = L.gridLayer({tileSize:size, minZoom:2, maxZoom:19, attribution,
        keepBuffer:1, updateWhenZooming:false, updateWhenIdle:true});
    const caption = document.createElement('canvas');
    caption.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:350';
    caption.setAttribute('aria-hidden','true');
    map.getPane("mapPane").append(caption);
    let frame;
    function refresh() {
        if (frame) return;
        frame = requestAnimationFrame(() => { frame = null; redraw(); });
    }
    layer.createTile = function(coords, done) {
        const tile = document.createElement('canvas');
        tile.width = tile.height = size*ratio;
        const ctx = tile.getContext('2d');
        ctx.fillStyle = land;
        ctx.fillRect(0,0,tile.width,tile.height);
        const src = sourceTile(coords);
        const key = L.Util.template(url, src);
        let item = cache.get(key);
        if (!item) {
            const controller = new AbortController();
            item = {refs:0, controller};
            item.ready = fetch(key,{signal:controller.signal}).then(response => {
                if (!response.ok) throw Error('Vector tile HTTP ' + response.status);
                return response.arrayBuffer();
            }).then(bytes => {
                controller.signal.throwIfAborted();
                return decode(new Uint8Array(bytes), src.z+1);
            });
            cache.set(key,item);
        }
        item.refs++;
        tile.release = () => {
            tile.release = null;
            if (--item.refs === 0) {
                item.controller.abort();
                cache.delete(key);
            }
        };
        item.ready.then(({paths,labels}) => {
            if (!tile.release) return;
            const dx = coords.x - src.x*src.factor, dy = coords.y - src.y*src.factor;
            const scale = size*src.factor/4096;
            ctx.setTransform(ratio*scale,0,0,ratio*scale,-dx*size*ratio,-dy*size*ratio);
            paint(ctx,paths,coords.z,scale);
            tile.names = labels;
            tile.source = src;
            done(null,tile);
            refresh();
        }).catch(error => {
            if (tile.release) done(error,tile);
        });
        return tile;
    };
    const loaded = new Set();
    layer.on('tileload', ({tile}) => loaded.add(tile));
    layer.on('tileunload', ({tile}) => {
        loaded.delete(tile);
        tile.release?.();
    });
    // A failed source must not leave the article with a permanently blank map.
    let disabled = false;
    layer.on('load', () => {
        if (loaded.size || disabled) return;
        disabled = true;
        // Let Leaflet finish handling the last tile before detaching its layer.
        queueMicrotask(() => {
            layer.remove();
            caption.remove();
            fallback();
        });
    });
    layer.addTo(map);
    // Reserve journey labels first, then place background names across tile seams.
    return function draw(occupied) {
        if (disabled) return;
        const {x:w,y:h} = map.getSize(), z = map.getZoom();
        L.DomUtil.setPosition(caption,map.containerPointToLayerPoint([0,0]));
        if (caption.width !== Math.round(w*ratio) || caption.height !== Math.round(h*ratio)) {
            caption.width = Math.round(w*ratio);
            caption.height = Math.round(h*ratio);
            caption.style.width = w+'px';
            caption.style.height = h+'px';
        }
        const ctx = caption.getContext('2d');
        ctx.setTransform(ratio,0,0,ratio,0,0);
        ctx.clearRect(0,0,w,h);
        const origin = map.getPixelBounds().min;
        const candidates=[], seen = new Set();
        for (const tile of loaded) {
            const src = tile.source;
            if (!src || seen.has(tile.names)) continue;
            seen.add(tile.names);
            const k = 256 * 2**(z-src.z);
            for (const label of tile.names) {
                const style = captionStyle(label,z);
                if (!style) continue;
                const x=(src.x+label.x)*k-origin.x, y=(src.y+label.y)*k-origin.y;
                if (x>0 && x<w && y>0 && y<h) candidates.push({label,x,y,style});
            }
        }
        candidates.sort((a,b) => a.style[0]-b.style[0] || b.label.pop-a.label.pop);
        ctx.textBaseline='middle';
        ctx.lineJoin='round';
        ctx.lineWidth=3;
        ctx.strokeStyle='rgba(255,255,252,.93)';
        // Test the simplified, clipped screen paths Leaflet already drew.
        // Ignore dimmed legs so the selected route gets first claim on space.
        const lines = [];
        map.eachLayer(layer => {
            if (layer instanceof L.Polyline && layer.options.opacity > .4) lines.push(layer);
        });
        function crossesRoute(left, y, width) {
            for (let dx = 4; dx < width; dx += 11) {
                const point = map.containerPointToLayerPoint([left+dx,y]);
                if (lines.some(line => line.closestLayerPoint(point)?.distance < 11)) return true;
            }
            return false;
        }
        const names = new Set();
        for (const {label,x,y,style:[rank,font,color]} of candidates) {
            if (names.has(label.name)) continue;
            ctx.font=(rank<2 ? '600 ' : '500 ')+font+'px sans-serif';
            const width=ctx.measureText(label.name).width;
            const positions = rank < 2
                ? [[0,0],[0,-20],[0,20],[0,-34],[0,34],[26,-26],[-26,-26],[26,26],[-26,26],
                   [0,-48],[0,48],[42,-14],[-42,-14],[42,14],[-42,14]]
                : [[0,0]];
            let baseline, left;
            for (const [dx,offset] of positions) {
                left = rank===2 ? x+6 : x-width/2+dx;
                const top=y+offset-font*.8, bottom=y+offset+font*.8;
                const box={left:left-5,right:left+width+5,top,bottom};
                if (box.left<1 || box.right>w || top<1 || bottom>h-22 ||
                    (box.left<52 && top<86) ||
                    occupied.some(r => box.left<r.right && box.right>r.left && top<r.bottom && bottom>r.top)) continue;
                if (rank < 2 && crossesRoute(left,y+offset,width)) continue;
                occupied.push(box);
                baseline=y+offset;
                break;
            }
            if (baseline === undefined) continue;
            names.add(label.name);
            ctx.fillStyle=color;
            if (rank===2) {
                ctx.beginPath();
                ctx.arc(x,y,2.4,0,2*Math.PI);
                ctx.stroke();
                ctx.fill();
            }
            ctx.strokeText(label.name,left,baseline);
            ctx.fillText(label.name,left,baseline);
        }
    };
}

if (typeof document !== 'undefined') {
    const url = document.currentScript.dataset.tiles;
    if (url) window.tripmapBasemap = (map, attribution, redraw, fallback) =>
        install(map, attribution, redraw, url, fallback);
}
