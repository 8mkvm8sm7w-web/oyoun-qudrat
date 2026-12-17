const fs = require('fs');
const vm = require('vm');
const root = require('node:path').resolve(__dirname, '..');
const ctx = { window: {}, console, localStorage: { getItem: () => null } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(root + '/quant-bank.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync(root + '/verbal-bank.js', 'utf8'), ctx);
const html = fs.readFileSync(root + '/index.html', 'utf8');
const match = html.match(/<script id="oy-quarantine-registry">([\s\S]*?)<\/script>/);
if (!match) throw new Error('Quarantine registry not found');
vm.runInContext(match[1], ctx);
const Q = ctx.window.OYOUN_QUANT_BANK;
const V = ctx.window.OYOUN_VERBAL_BANK;
const R = ctx.window.OYOUN_QUARANTINE;
const cases = [['quant',3],['quant',126],['quant',573],['quant',1068],['verbal',255],['verbal',556]];
if (Q.length !== 1272 || V.length !== 1172) throw new Error(`Unexpected bank counts ${Q.length}/${V.length}`);
if (!R || R.count !== 6 || !R.enabled) throw new Error('Registry missing or not enabled');
for (const [bank, idx] of cases) {
  const item = (bank === 'quant' ? Q : V)[idx];
  if (!item || !R.isQuarantined(item, {bank, idx})) throw new Error(`Not quarantined: ${bank}[${idx}]`);
}
if (R.filter(Q).length !== 1268 || R.filter(V).length !== 1170) throw new Error('Filtered bank counts incorrect');
if (typeof R.setEnabled === 'function') throw new Error('Runtime quarantine disable remains exposed');
console.log('PASS: 6/6 designated items excluded; filtered counts 1268/1170; runtime disable unavailable.');
