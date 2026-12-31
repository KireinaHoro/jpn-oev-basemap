import assert from 'node:assert/strict';
import test from 'node:test';
import { drawLabels } from '../src/labels.mjs';

test('paint names across tile seams, respecting host exclusions', () => {
    const painted = [];
    globalThis.L = { DomUtil: { setPosition() {} } };
    const map = {
        getSize: () => ({ x: 512, y: 512 }),
        getZoom: () => 12,
        getPixelBounds: () => ({ min: { x: 0, y: 0 } }),
        containerPointToLayerPoint: (point) => point,
    };
    const canvas = {
        style: {},
        getContext: () => ({
            setTransform() {},
            clearRect() {},
            measureText: () => ({ width: 30 }),
            strokeText() {},
            fillText(name) {
                painted.push(name);
            },
        }),
    };
    const tile = {
        source: { x: 0, y: 0, z: 11 },
        names: [
            { name: '大阪市', kind: 'city', x: 0.5, y: 0.5, pop: 2700000 },
            { name: '梅田', kind: 'suburb', x: 0.51, y: 0.5 },
            { name: '中津', kind: 'suburb', x: 0.8, y: 0.25 },
        ],
    };
    drawLabels(map, canvas, [tile, tile], 2);
    assert.deepEqual(painted, ['大阪市', '中津']);
    assert.equal(canvas.width, 1024);
    painted.length = 0;
    drawLabels(map, canvas, [tile], 1, (box) => box.right < 400);
    assert.deepEqual(painted, ['大阪市']);
    assert.equal(canvas.width, 512);
});
