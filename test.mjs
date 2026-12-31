import assert from 'node:assert/strict';
import {classify,sourceTile} from './renderer.mjs';
assert.deepEqual(sourceTile({x:897,y:406,z:11}),{x:897,y:406,z:10,factor:1});
assert.deepEqual(sourceTile({x:17,y:19,z:17}),{x:4,y:4,z:14,factor:4});
assert.equal(classify('streets',{kind:'rail'},11),'rail');
assert.equal(classify('streets',{kind:'rail',service:'yard'},11),null);
assert.equal(classify('streets',{kind:'subway'},14),'tunnel');
assert.equal(classify('land',{kind:'forest'},9),'forest');
assert.equal(classify('streets',{kind:'footway'},15),'path');
