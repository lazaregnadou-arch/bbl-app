/* Catalogue de prix à l'écran : chaque profil voit ce qui le concerne, sans prix d'achat ni marge pour les commerciaux et gestionnaires ; seul le DCM a les boutons. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SRC = path.join(__dirname, '..', 'src'), rd = f => fs.readFileSync(path.join(SRC, f), 'utf8');
function load(role, ref) {
  const nop = () => { }, ctx = { UI: {}, A: {}, SV: {}, MODE: 'local', document: { addEventListener: nop }, window: {}, console, csv: (n, r) => { ctx.out = r; }, ROLE: () => role, act7: () => ({ role, ref }) }; vm.createContext(ctx); vm.runInContext(rd('../shared/engine.js'), ctx); vm.runInContext('bindState(migrate(seed()))', ctx);
  const M = { role: 'manager', ref: 'mgr1' }, K = ctx.S.products[0].sku; ctx.runCommand('pricesSet', { org: 'd1', rows: [{ sku: K, cess: 6000, conv: 7500 }] }, M); ctx.runCommand('pricesSet', { org: 'd1', rows: [{ sku: K, cess: 6000, conv: 8000 }], from: Date.now() + 5 * 864e5 }, M);
  if (role !== 'manager') { ctx.who = { role, ref }; vm.runInContext('bindState(viewFor(S, who))', ctx); }
  ctx.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); for (const f of ['reseau.js', 'prix.js']) vm.runInContext("'use strict';" + rd(f), ctx, { filename: f }); return ctx;
}
for (const [role, ref, full, n] of [['manager', 'mgr1', 1, 5], ['dg', 'dg1', 1, 5], ['daf', 'daf1', 1, 5], ['gsenior', 'gs1', 1, 5], ['distributeur', 'd1', 1, 1], ['commercial', 'com1', 0, 2], ['cdi', 'ci1', 0, 1], ['gest', 'g1', 0, null]]) test('catalogue : ' + role, () => {
  const c = load(role, ref), L = c.pxOrgs(); if (n) assert.equal(L.length, n); const h = c.mPrix() + L.map(o => c.pxSheet(o.id)).join(''); assert.doesNotMatch(h, /undefined|NaN|\[object|>null/); if (n) assert.match(h, /7.500/);
  if (full) assert.match(h, /Marge/); else assert.doesNotMatch(h, /achat|marge|cession/i); assert.equal(/data-a="(prix|prodsave|pxcancel)"/.test(h), role === 'manager'); if (L.some(o => o.id === 'd1')) assert.match(h, /Prix programmés/);
});
test('modification : tous les produits proposés avec leur marge ; export complet', () => { const c = load('manager', 'mgr1'), h = c.priceSheet('d1'); for (const p of c.S.products) for (const k of 'cvm') assert.ok(h.includes('id="px_' + k + '_' + p.sku + '"')); assert.match(h, /25 %/); c.A.csvprix(); assert.ok(c.out.every(r => r.length === c.out[0].length)); assert.ok(c.out.some(r => r[3] === 'Programmé') && c.out.some(r => r[3] === 'Historique')); });
