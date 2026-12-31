import assert from 'node:assert/strict';
import { classify, captionStyle } from '../src/style.mjs';
import { sourceTile, featurePath } from '../src/tiles.mjs';
import { createLayer } from '../src/leaflet.mjs';
assert.deepEqual(sourceTile({ x: 897, y: 406, z: 11 }), { x: 897, y: 406, z: 10, factor: 1 });
assert.deepEqual(sourceTile({ x: 17, y: 19, z: 17 }), { x: 4, y: 4, z: 14, factor: 4 });
assert.equal(classify('streets', { kind: 'rail' }, 11), 'rail');
assert.equal(classify('streets', { kind: 'rail', service: 'yard' }, 11), null);
assert.equal(classify('streets', { kind: 'subway' }, 14), 'tunnel');
assert.equal(classify('land', { kind: 'forest' }, 9), 'forest');
assert.equal(classify('streets', { kind: 'footway' }, 15), 'path');

assert.equal(classify('streets', { kind: 'primary' }, 9), null);
assert.equal(classify('streets', { kind: 'primary' }, 10), 'major');
assert.equal(classify('streets', { kind: 'tertiary' }, 10), null);
globalThis.Path2D = class {};
const batch = { parts: [], count: 0 };
const first = featurePath(batch);
batch.count += 511;
assert.equal(featurePath(batch), first);
batch.count += 12;
assert.notEqual(featurePath(batch), first);
assert.equal(batch.count, 0);
assert.equal(batch.parts.length, 2);

assert.throws(() => createLayer('missing placeholders'), TypeError);
assert.equal(captionStyle({ kind: 'station' }, 11), null);
assert(captionStyle({ kind: 'station' }, 12));
assert.equal(classify('streets', { kind: 'rail', tunnel: true }, 12), 'tunnel');
