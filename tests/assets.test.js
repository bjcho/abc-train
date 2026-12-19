const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function shell() {
  const m = read('sw.js').match(/const SHELL = (\[[\s\S]*?\]);/);
  return new Set(JSON.parse(m[1].replace(/'/g, '"')));
}

test('sw SHELL lists every local script and clip', () => {
  const s = shell();
  const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(u => !/^https?:/.test(u));
  assert.ok(scripts.includes('logic.js'), 'index.html loads logic.js');
  for (const f of scripts) assert.ok(s.has('./' + f), 'SHELL missing ' + f);
  for (const f of Object.values(JSON.parse(read('audio/voice.json')))) assert.ok(s.has('./audio/' + f), 'SHELL missing ' + f);
});

test('every NEW_PHRASES entry has a clip', () => {
  const { NEW_PHRASES } = require('../lc.js');
  const v = JSON.parse(read('audio/voice.json'));
  assert.strictEqual(NEW_PHRASES.length, 84);
  for (const p of NEW_PHRASES) {
    assert.ok(v[p], 'no clip for: ' + p);
    assert.ok(fs.existsSync(path.join(root, 'audio', v[p])), 'missing file ' + v[p]);
  }
});

test('voice tool spells single letters only in letter phrases', () => {
  const { execFileSync } = require('node:child_process');
  const code = "import sys,json; sys.path.insert(0,'tools'); import make_voice as m; print(json.dumps([m.spoken(s) for s in json.loads(sys.argv[1])]))";
  const ins = ['small f', 'big U', 'Big B, small b!', 'W', "Let's write", 'You got a sticker!', 'A big rainbow!', 'Which one is small'];
  const out = JSON.parse(execFileSync('python', ['-c', code, JSON.stringify(ins)], { cwd: root, encoding: 'utf8' }));
  assert.deepStrictEqual(out, ['small ef', 'big yoo', 'Big bee, small bee!', 'double yoo', "Let's write", 'You got a sticker!', 'A big rainbow!', 'Which one is small']);
});
