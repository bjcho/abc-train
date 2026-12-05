// ABC 기차: pure game logic (no DOM). Loaded by index.html as window.ABC and by tests via require().
(function (root) {
  'use strict';
  const PLAY_W = 1600, PLAY_H = 1000;      // every game is laid out in this box
  const STAGE_MAX_W = 1760, STAGE_MAX_H = 1100; // background may grow this far to fill the screen

  // Fit the stage to a W x H screen: the play box stays whole, the stage grows
  // around it (up to the max) so iPads show no empty bands.
  function stageFor(W, H) {
    const a = W / H;
    const w = a >= PLAY_W / PLAY_H ? Math.min(PLAY_H * a, STAGE_MAX_W) : PLAY_W;
    const h = a >= PLAY_W / PLAY_H ? PLAY_H : Math.min(PLAY_W / a, STAGE_MAX_H);
    const S = Math.min(W / w, H / h);
    return { S, x: (W - w * S) / 2, y: (H - h * S) / 2, w, h, ox: (w - PLAY_W) / 2, oy: (h - PLAY_H) / 2 };
  }

  // A lesson is: the letter's own game, the shape puzzle (the favourite), then one
  // more game that differs from the one played last time for this letter.
  // Small-letter lessons start with "match the train" instead of the letter's own game.
  const THIRD = { uc: ['choose', 'find', 'music', 'trace'], lc: ['choose', 'find', 'trace'] };
  function pickLessonGames(letter, last, rng, kind = 'uc') {
    const pool = THIRD[kind].filter(g => g !== last);
    return [kind === 'lc' ? 'match' : 'signature', 'puzzle', pool[Math.floor(rng() * pool.length)]];
  }

  // Which lesson a train car starts (L is the capital): capitals first; once both
  // are done, take turns so the child plays both kinds.
  function nextLessonKind(L, done, doneLc, lastKind) {
    if (!done.has(L)) return 'uc';
    if (!doneLc.has(L.toLowerCase())) return 'lc';
    return lastKind === 'lc' ? 'uc' : 'lc';
  }

  function shuffleWith(a, rng) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Three choices with exactly one answer. Wrong choices come from letters the
  // child mixed up before (most first), then the letter's look-alikes, then any letter.
  function buildChoices(target, conf, pool, miss, rng) {
    const missed = Object.keys(miss || {}).filter(k => miss[k] > 0).sort((a, b) => miss[b] - miss[a]);
    const wrong = [];
    for (const x of [...missed, ...conf, ...shuffleWith(pool, rng)]) {
      if (x !== target && !wrong.includes(x) && pool.includes(x)) wrong.push(x);
      if (wrong.length === 2) break;
    }
    return shuffleWith([target, ...wrong], rng);
  }

  const api = { PLAY_W, PLAY_H, STAGE_MAX_W, STAGE_MAX_H, stageFor, pickLessonGames, nextLessonKind, buildChoices };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ABC = Object.assign(root.ABC || {}, api);
})(this);
