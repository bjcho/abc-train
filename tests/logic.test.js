const test = require('node:test');
const assert = require('node:assert');
const A = require('../logic.js');

// the 1600x1000 play area must fit and the stage (w x h) must cover the whole screen
function covers(W, H) {
  const r = A.stageFor(W, H);
  return Math.abs(r.w * r.S - W) < 1.5 && Math.abs(r.h * r.S - H) < 1.5;
}

test('stageFor fills iPad mini landscape (Safari and home-screen app)', () => {
  assert.ok(covers(1133, 744));   // full screen
  assert.ok(covers(1133, 700));   // home-screen app: status bar + home bar insets removed
  const r = A.stageFor(1133, 744);
  assert.ok(r.w >= 1600 && r.h >= 1000);
  assert.strictEqual(r.ox, (r.w - 1600) / 2);
  assert.strictEqual(r.oy, (r.h - 1000) / 2);
});

test('stageFor keeps the play area whole and letterboxes extreme ratios', () => {
  for (const [W, H] of [[1024, 768], [1180, 820], [1366, 1024], [2000, 900]]) {
    const r = A.stageFor(W, H);
    assert.ok(1600 * r.S <= W + 1e-6 && 1000 * r.S <= H + 1e-6, `${W}x${H} play area fits`);
    assert.ok(r.w <= A.STAGE_MAX_W && r.h <= A.STAGE_MAX_H);
    assert.ok(r.x >= -1e-6 && r.y >= -1e-6);
  }
});

test('pickLessonGames keeps signature+puzzle and varies the third', () => {
  for (let i = 0; i < 50; i++) {
    const g = A.pickLessonGames('A', 'find', Math.random);
    assert.deepStrictEqual(g.slice(0, 2), ['signature', 'puzzle']);
    assert.ok(['choose', 'music', 'trace'].includes(g[2]), g[2]);
  }
  assert.strictEqual(A.pickLessonGames('B', null, () => 0)[2], 'choose');
});

const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
test('buildChoices gives 3 unique with one target', () => {
  for (let i = 0; i < 30; i++) {
    const c = A.buildChoices('A', ['H', 'V', 'N', 'K'], AZ, {}, Math.random);
    assert.strictEqual(c.length, 3);
    assert.strictEqual(new Set(c).size, 3);
    assert.strictEqual(c.filter(x => x === 'A').length, 1);
  }
});
test('buildChoices prefers missed letters', () => {
  const c = A.buildChoices('A', ['H', 'V'], AZ, { R: 3 }, Math.random);
  assert.ok(c.includes('R'));
});
test('buildChoices uses confusers before random letters', () => {
  const c = A.buildChoices('A', ['H', 'V'], AZ, {}, Math.random);
  assert.deepStrictEqual([...c].sort(), ['A', 'H', 'V']);
});

test('nextLessonKind', () => {
  const s = a => new Set(a);
  assert.strictEqual(A.nextLessonKind('A', s([]), s([]), null), 'uc');
  assert.strictEqual(A.nextLessonKind('A', s(['A']), s([]), null), 'lc');
  assert.strictEqual(A.nextLessonKind('A', s(['A']), s(['a']), 'lc'), 'uc');
  assert.strictEqual(A.nextLessonKind('A', s(['A']), s(['a']), 'uc'), 'lc');
});
test('nextLessonKind handles missing lc store', () => {
  assert.strictEqual(A.nextLessonKind('B', new Set(['B']), new Set(), null), 'lc');
});

test('pickLessonGames for small letters: match, puzzle, then not the last one', () => {
  for (let k = 0; k < 20; k++) {
    const g = A.pickLessonGames('a', 'trace', () => k / 20, 'lc');
    assert.deepStrictEqual(g.slice(0, 2), ['match', 'puzzle']);
    assert.ok(['choose', 'find'].includes(g[2]), g[2]);
  }
});
