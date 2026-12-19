// Runs sw.js against a tiny fake service-worker world to check its fetch rules.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(cached, cacheNames = []) {
  const store = new Map(Object.entries(cached)), puts = [], handlers = {}, deleted = [];
  const res = body => ({ body, ok: true, type: 'basic', clone() { return res(body); } });
  const cache = { put: (k, v) => { if (!v || typeof v.clone !== 'function') return Promise.reject(new TypeError('not a Response')); puts.push([String(k.url || k), v.body]); store.set(String(k.url || k), v); return Promise.resolve(); }, addAll: () => Promise.resolve() };
  const keyOf = r => new URL(r.url || r, 'https://x.test/abc/').pathname.replace('/abc/', './');
  const ctx = {
    self: { location: { origin: 'https://x.test' }, addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: () => Promise.resolve(cache), match: r => Promise.resolve(store.get(keyOf(r))), keys: () => Promise.resolve(cacheNames), delete: k => { deleted.push(k); return Promise.resolve(true); } },
    fetch: r => Promise.resolve(res('net:' + keyOf(r))),
    URL, Request: function (u) { return { url: u }; }, Promise, console,
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), ctx);
  async function get(url, mode = 'no-cors') {
    let p; handlers.fetch({ request: { url: 'https://x.test/abc/' + url, method: 'GET', mode }, respondWith: x => { p = x; } });
    const r = await p; await new Promise(s => setTimeout(s, 0)); return r.body;
  }
  async function activate() { let p; handlers.activate({ waitUntil: x => { p = x; } }); await p; }
  return { get, puts, res, activate, deleted };
}

test('the page is fetched fresh and stored for offline use', async () => {
  const w = load({ './index.html': { body: 'old page' } });
  assert.strictEqual(await w.get('', 'navigate'), 'net:./');
  assert.deepStrictEqual(w.puts.find(p => p[0] === './index.html'), ['./index.html', 'net:./']);
});

test('game scripts come fresh from the network, so a new page never runs old logic', async () => {
  const w = load({ './logic.js': { body: 'old logic' } });
  assert.strictEqual(await w.get('logic.js'), 'net:./logic.js');
});

test('voice clips stay cache-first', async () => {
  const w = load({ './audio/a000.mp3': { body: 'cached clip' } });
  assert.strictEqual(await w.get('audio/a000.mp3'), 'cached clip');
});

test("activate removes only this app's old caches, never 한글 기차's", async () => {
  const v = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
  const w = load({}, ['abc-train-old', 'korean-train-v7', v]);
  await w.activate();
  assert.deepStrictEqual(w.deleted, ['abc-train-old']);
});
