/* Carte de pilotage : filtres, couverture, positions à corriger, évolution ; PDV créé sans réseau visible dans la visite. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SRC = path.join(__dirname, '..', 'src'), rd = f => fs.readFileSync(path.join(SRC, f), 'utf8');
function load(role, ref) {
  const nop = () => { }, maps = [], ctx = { maps, UI: {}, A: {}, SV: { v: 1, outbox: [] }, ME: null, MODE: 'local', API: 'api/', CONFIG: { mapSyncSeconds: 5 }, sheet: h => { ctx.last = typeof h === 'function' ? h() : h; }, ic: () => '', pfName: x => x, document: { addEventListener: nop, documentElement: { clientWidth: 390 }, body: { clientWidth: 390 } }, window: { scrollTo: nop }, console, bars: () => '', osmMap: o => { maps.push(o); return '[carte]'; }, ciMap: o => { maps.push(o); return '[carte]'; }, ROLE: () => role, act7: () => ({ role, ref }) };
  vm.createContext(ctx); vm.runInContext(rd('../shared/engine.js') + '\n' + rd('carte.js').slice(rd('carte.js').indexOf('function pdvLatLng'), rd('carte.js').indexOf('function osmMap')), ctx); vm.runInContext('bindState(seed()); S.session = {};', ctx);
  if (!ctx.esc) ctx.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  for (const f of ['xlsx.js', 'objectifs.js', 'reseau.js', 'gps.js', 'pilotage.js', 'territoire.js', 'couverture.js', 'suivi.js', 'insights.js']) vm.runInContext("'use strict';" + rd(f), ctx, { filename: f }); return ctx;
}
test('chaque vue de la carte s’affiche, avec et sans filtre, sans valeur invalide', () => {
  const c = load('manager', 'mgr1'), p = c.S.pdvs[0];
  for (const F of [{}, { reg: c.regionOf(p.city) }, { city: p.city, cmn: p.commune }, { com: p.com, type: p.type, cls: p.classe }, { part: 'p1' }, { dist: 'd1' }, { city: 'Nulle part' }]) for (const [L] of c.M_LAYERS) { c.UI.mf = F; c.UI.mapLayer = L; const h = c.mMap(); assert.doesNotMatch(h, /undefined|NaN|\[object|null/, L + JSON.stringify(F)); }
  c.UI.mf = { city: p.city }; c.mfSheet(); c.covData(c.S.pdvs).slice(0, 5).forEach(z => assert.doesNotMatch(c.covSheet(z.name), /undefined|NaN/));
});
test('filtres : chaque critère réduit le réseau, et ils se combinent', () => {
  const c = load('manager', 'mgr1'), n = F => c.S.pdvs.filter(p => c.mfMatch(p, F)).length, L = c.S.pdvs, p = L.find(x => x.org === 'd1');
  assert.equal(n({}), L.length); assert.equal(n({ dist: 'd1' }), L.filter(x => x.org === 'd1').length); assert.equal(n({ com: p.com, cls: 'A' }), L.filter(x => x.com === p.com && x.classe === 'A').length);
  assert.equal(n({ cmn: p.commune }), L.filter(x => x.commune === p.commune).length); assert.equal(n({ reg: 'Zanzan' }), 0);
  c.UI.mf = { reg: 'Abidjan', city: 'Abidjan', cmn: 'Cocody' }; c.mfSet('reg', 'Savanes'); assert.deepEqual([c.UI.mf.city, c.UI.mf.cmn], ['', '']);
});
test('couverture : zones vides montrées sans filtre d’acteur seulement ; un acteur ne voit pas les zones à prospecter', () => {
  const c = load('manager', 'mgr1'); c.UI.mf = {}; assert.ok(c.covData(c.S.pdvs).some(z => z.level === 'sans')); c.UI.mf = { dist: 'd1' }; assert.ok(!c.covData(c.S.pdvs.filter(p => p.org === 'd1')).some(z => z.level === 'sans'));
  assert.ok(c.piTerrB(c.piCtx()).some(b => /prospecter/.test(b.t))); const k = load('commercial', 'com1'), B = k.piTerrB(k.piCtx()); assert.equal(B.length, 1); assert.doesNotMatch(B[0].t, /prospecter/); assert.equal(B[0].rows[0].at(-1), k.S.pdvs.filter(p => p.com === 'com1').length);
});
test('PDV créé sans réseau : présent tant qu’il est en file, retiré ensuite, jamais en double', () => {
  const c = load('commercial', 'com1'); c.MODE = 'server'; const n = c.S.pdvs.length, id = c.newPdvId(); assert.match(id, /^pdvt[a-z0-9]{12,24}$/);
  c.SV.outbox = [{ cmd: 'pdvCreate', ts: 5, payload: { id, name: 'Bar Neuf', type: 'Bar', city: 'gagnoa', commune: 'Centre', org: 'd1', lat: 6.13, lng: -5.95, acc: 120 } }];
  c.addTmpPdvs(); c.addTmpPdvs(); assert.equal(c.S.pdvs.length, n + 1); const p = c.pdv(id); assert.deepEqual([p.city, p.com, p.lat, p.gpsRej], ['Gagnoa', 'com1', null, 120]); assert.ok(c.pdvLatLng(p).approx);
  c.dropTmpPdvs(); assert.equal(c.S.pdvs.length, n); c.S.pdvs.push({ ...p, tmp: undefined }); c.addTmpPdvs(); assert.equal(c.S.pdvs.length, n + 1); c.SV.outbox = [];
});
test('ressemblance signalée par le serveur : reconnue comme une alerte à confirmer', () => { const c = load('commercial', 'com1'); assert.ok(c.isDupErr('Ce point de vente existe déjà : X')); assert.ok(c.isDupErr('Ce point de vente semble déjà enregistré par une autre structure (même téléphone).')); assert.ok(!c.isDupErr('Nom obligatoire.')); });
