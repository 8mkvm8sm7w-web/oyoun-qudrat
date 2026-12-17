const fs = require('fs');
const vm = require('vm');
const root = require('node:path').resolve(__dirname, '..');
const listeners = {};
const calls = { fetch: [], cacheOpen: [], cacheMatch: [], cachePut: [] };
const cache = {
  addAll: async () => {},
  match: async (req) => { calls.cacheMatch.push(String(req.url || req)); return undefined; },
  put: async (req) => { calls.cachePut.push(String(req.url || req)); },
};
const caches = {
  open: async (name) => { calls.cacheOpen.push(name); return cache; },
  keys: async () => ['oyoun-shell-v9.4.1'],
  delete: async () => true,
};
const self = {
  location: { origin: 'https://oyoun.test' },
  clients: { claim: async () => {} },
  skipWaiting: async () => {},
  addEventListener: (name, fn) => { listeners[name] = fn; },
};
const fetch = async (req) => { calls.fetch.push(String(req.url || req)); return { ok: true, clone() { return this; } }; };
const ctx = { self, caches, fetch, URL, Request, Promise, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(root + '/sw.js', 'utf8'), ctx);
async function runFetch(url) {
  let response;
  listeners.fetch({ request: new Request(url), respondWith(p) { response = p; } });
  if (!response) throw new Error('fetch event did not respondWith');
  await response;
}
(async () => {
  await runFetch('https://oyoun.test/index.html?nocache=1');
  if (calls.cacheOpen.length || calls.cacheMatch.length || calls.cachePut.length) throw new Error('nocache request touched cache');
  if (calls.fetch.length !== 1) throw new Error('nocache request did not go directly to network');
  calls.fetch.length = 0;
  await runFetch('https://oyoun.test/quant-bank.js');
  if (!calls.cacheOpen.length || !calls.cacheMatch.length || calls.fetch.length !== 1) throw new Error('normal asset cache-first path not exercised');
  if (calls.cacheOpen[0] !== 'oyoun-shell-v10.1.0') throw new Error('wrong cache version');
  console.log('PASS: ?nocache bypasses cache reads/writes; normal asset uses v10.1.0 cache-first path.');
})().catch(e => { console.error(e); process.exitCode = 1; });
