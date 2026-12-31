import { captionStyle } from './style.mjs';

// One viewport canvas lets adjacent tiles share a single collision pass.
export function drawLabels(map, caption, loaded, ratio, filter) {
    const occupied = [];
    const { x: w, y: h } = map.getSize(),
        z = map.getZoom();
    L.DomUtil.setPosition(caption, map.containerPointToLayerPoint([0, 0]));
    if (caption.width !== Math.round(w * ratio) || caption.height !== Math.round(h * ratio)) {
        caption.width = Math.round(w * ratio);
        caption.height = Math.round(h * ratio);
        caption.style.width = w + 'px';
        caption.style.height = h + 'px';
    }
    const ctx = caption.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const origin = map.getPixelBounds().min;
    const candidates = [],
        seen = new Set();
    for (const tile of loaded) {
        const src = tile.source;
        if (!src || seen.has(tile.names)) continue;
        seen.add(tile.names);
        const k = 256 * 2 ** (z - src.z);
        for (const label of tile.names) {
            const style = captionStyle(label, z);
            if (!style) continue;
            const x = (src.x + label.x) * k - origin.x,
                y = (src.y + label.y) * k - origin.y;
            if (x > 0 && x < w && y > 0 && y < h) candidates.push({ label, x, y, style });
        }
    }
    candidates.sort((a, b) => a.style[0] - b.style[0] || b.label.pop - a.label.pop);
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,252,.93)';
    const names = new Set();
    for (const {
        label,
        x,
        y,
        style: [rank, font, color],
    } of candidates) {
        if (names.has(label.name)) continue;
        ctx.font = (rank < 2 ? '600 ' : '500 ') + font + 'px sans-serif';
        const width = ctx.measureText(label.name).width;
        const positions =
            rank < 2
                ? [
                      [0, 0],
                      [0, -20],
                      [0, 20],
                      [0, -34],
                      [0, 34],
                      [26, -26],
                      [-26, -26],
                      [26, 26],
                      [-26, 26],
                      [0, -48],
                      [0, 48],
                      [42, -14],
                      [-42, -14],
                      [42, 14],
                      [-42, 14],
                  ]
                : [[0, 0]];
        let baseline, left;
        for (const [dx, offset] of positions) {
            left = rank === 2 ? x + 6 : x - width / 2 + dx;
            const top = y + offset - font * 0.8,
                bottom = y + offset + font * 0.8;
            const box = { left: left - 5, right: left + width + 5, top, bottom };
            if (
                box.left < 1 ||
                box.right > w ||
                top < 1 ||
                bottom > h - 22 ||
                (box.left < 52 && top < 86) ||
                occupied.some(
                    (r) =>
                        box.left < r.right &&
                        box.right > r.left &&
                        top < r.bottom &&
                        bottom > r.top,
                )
            )
                continue;
            if (filter && !filter(box, label)) continue;
            occupied.push(box);
            baseline = y + offset;
            break;
        }
        if (baseline === undefined) continue;
        names.add(label.name);
        ctx.fillStyle = color;
        if (rank === 2) {
            ctx.beginPath();
            ctx.arc(x, y, 2.4, 0, 2 * Math.PI);
            ctx.stroke();
            ctx.fill();
        }
        ctx.strokeText(label.name, left, baseline);
        ctx.fillText(label.name, left, baseline);
    }
}
