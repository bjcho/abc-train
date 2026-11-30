// ABC 기차: lowercase letter data. Same 0..100 box as the capital STROKES in index.html:
// capital top y=10, x-height y=40, baseline y=90, descenders down to y≈106.
// a and g follow the Baloo 2 font (two-storey a, one-storey g).
(function (root) {
  'use strict';
  const STROKES_LC = {
    a: ['M31 47 C36 41 43 39 50 39 C62 39 70 45 70 56 L70 90', 'M70 62 L50 62 C36 62 29 68 29 77 C29 86 36 90 46 90 C58 90 70 84 70 76'],
    b: ['M30 10 L30 90', 'M30 65 A20 25 0 1 1 70 65 A20 25 0 1 1 30 65'],
    c: ['M66 47 A22 25 0 1 0 66 83'],
    d: ['M70 65 A20 25 0 1 0 30 65 A20 25 0 1 0 70 65', 'M70 10 L70 90'],
    e: ['M29 65 L71 65 A21 25 0 1 0 66 82'],
    f: ['M66 14 C60 9 50 9 46 14 C43 18 42 22 42 28 L42 90', 'M28 42 L60 42'],
    g: ['M70 63 A20 23 0 1 0 30 63 A20 23 0 1 0 70 63', 'M70 40 L70 92 C70 103 62 107 52 107 C44 107 37 104 33 99'],
    h: ['M30 10 L30 90', 'M30 56 C34 45 42 40 50 40 C62 40 70 47 70 58 L70 90'],
    i: ['M50 40 L50 90', 'M50 20 L50 20.5'],
    j: ['M56 40 L56 94 C56 103 50 107 42 107 C36 107 31 104 28 100', 'M56 20 L56 20.5'],
    k: ['M30 10 L30 90', 'M68 40 L30 72', 'M44 60 L70 90'],
    l: ['M50 10 L50 90'],
    m: ['M22 40 L22 90', 'M22 54 C25 45 30 40 37 40 C45 40 50 46 50 54 L50 90', 'M50 54 C53 45 58 40 65 40 C73 40 78 46 78 54 L78 90'],
    n: ['M30 40 L30 90', 'M30 56 C34 45 42 40 50 40 C62 40 70 47 70 58 L70 90'],
    o: ['M50 40 A22 25 0 1 0 50 90 A22 25 0 1 0 50 40'],
    p: ['M30 40 L30 106', 'M30 65 A20 25 0 1 1 70 65 A20 25 0 1 1 30 65'],
    q: ['M70 65 A20 25 0 1 0 30 65 A20 25 0 1 0 70 65', 'M70 40 L70 106'],
    r: ['M34 40 L34 90', 'M34 58 C38 46 46 40 56 40 C61 40 65 41 68 43'],
    s: ['M65.8 47.5 C61.5 41.2 54.3 40 48.6 40 C38.5 40 33.4 45 33.4 51.9 C33.4 66.2 67.3 62.5 67.3 77.5 C67.3 85.6 59.4 90 50 90 C42.1 90 35.6 87.5 32.7 81.9'],
    t: ['M44 20 L44 82 C44 88 48 91 54 91 C59 91 63 89 66 86', 'M30 42 L62 42'],
    u: ['M30 40 L30 70 C30 83 38 90 50 90 C62 90 70 83 70 72', 'M70 40 L70 90'],
    v: ['M28 40 L50 90 L72 40'],
    w: ['M18 40 L33 90 L50 50 L67 90 L82 40'],
    x: ['M30 40 L70 90', 'M70 40 L30 90'],
    y: ['M28 40 L50 90', 'M72 40 L42 106'],
    z: ['M30 40 L70 40 L30 90 L70 90']
  };
  // look-alikes to offer as wrong answers (b/d/p/q, n/u/h, i/l/j first)
  const CONF_LC = {
    a: ['o', 'd', 'e'], b: ['d', 'p', 'h'], c: ['o', 'e', 'a'], d: ['b', 'q', 'a'], e: ['c', 'o', 'a'], f: ['t', 'l', 'r'],
    g: ['q', 'y', 'p'], h: ['n', 'b', 'k'], i: ['l', 'j'], j: ['i', 'g', 'y'], k: ['h', 'x', 'l'], l: ['i', 't'],
    m: ['n', 'w', 'h'], n: ['u', 'h', 'm'], o: ['c', 'a', 'e'], p: ['q', 'b', 'd'], q: ['p', 'g', 'd'], r: ['n', 'v', 'f'],
    s: ['z', 'c', 'e'], t: ['f', 'l', 'i'], u: ['n', 'v'], v: ['u', 'w', 'y'], w: ['m', 'v', 'u'], x: ['k', 'y', 'z'],
    y: ['v', 'g', 'j'], z: ['s', 'x', 'n']
  };
  // sentences the lowercase lessons say; each one must have a recorded clip (tools/make_voice.py)
  const az = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const NEW_PHRASES = [
    ...az.map(c => 'small ' + c),
    ...az.map(c => 'big ' + c.toUpperCase()),
    ...az.map(c => `Big ${c.toUpperCase()}, small ${c}!`),
    'Find the small one!', 'Which one is small', 'Put it on the train!', 'Small letters!', 'Choo choo!', 'They match!'
  ];
  const api = { STROKES_LC, CONF_LC, NEW_PHRASES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ABC = Object.assign(root.ABC || {}, api);
})(this);
