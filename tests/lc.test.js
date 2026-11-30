const test = require('node:test');
const assert = require('node:assert');
const { STROKES_LC, CONF_LC } = require('../lc.js');
const az = [...'abcdefghijklmnopqrstuvwxyz'];

test('STROKES_LC covers a-z with 1..3 in-bounds paths', () => {
  for (const c of az) {
    const ps = STROKES_LC[c];
    assert.ok(ps && ps.length >= 1 && ps.length <= 3, c);
    for (const n of ps.join(' ').match(/-?\d+(\.\d+)?/g).map(Number)) assert.ok(n >= -8 && n <= 108, c + ' ' + n);
  }
});

test('CONF_LC entries are lowercase letters, not self', () => {
  for (const c of az) {
    const xs = CONF_LC[c];
    assert.ok(Array.isArray(xs) && xs.length >= 2, c);
    for (const x of xs) { assert.ok(az.includes(x), c + ':' + x); assert.notStrictEqual(x, c); }
  }
});
