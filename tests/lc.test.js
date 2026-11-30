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

test('straight stems are drawn top to bottom, the way a child writes them', () => {
  for (const c of az) for (const d of STROKES_LC[c]) {
    const m = d.match(/^M(-?[\d.]+) (-?[\d.]+) L(-?[\d.]+) (-?[\d.]+)/);
    if (m && m[1] === m[3] && Math.abs(m[2] - m[4]) > 5) assert.ok(+m[2] < +m[4], `${c}: ${d}`);
  }
});
