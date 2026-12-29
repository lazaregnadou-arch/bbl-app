/* Tableaux de bord : rubriques par profil, « Non défini » sans objectif, exports identiques à l'écran, fichier Excel valide.
   pilotage.js et xlsx.js sont chargés avec le vrai moteur et les données de démonstration, sans navigateur. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SRC = path.join(__dirname, '..', 'src'), rd = f => fs.readFileSync(path.join(SRC, f), 'utf8');
function load(role, ref, st) { // st : état commun à plusieurs profils
  const nop = () => { }, ctx = { UI: {}, A: {}, SV: { v: 1 }, ME: null, MODE: 'local', API: 'api/', roleLabel: () => role, document: { addEventListener: nop, documentElement: { clientWidth: 390 }, body: { clientWidth: 390 } }, window: { scrollTo: nop }, TextEncoder, console, bars: () => '', osmMap: () => '', pdvLatLng: () => null, ROLE: () => role, act7: () => ({ role, ref }) };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(SRC, '../shared/engine.js'), 'utf8'), ctx); // comme dans le navigateur (mode strict compris) : tout le moteur est visible
  ctx.st = st; vm.runInContext('bindState(st || seed())', ctx); if (role !== 'manager') { ctx.who = { role, ref }; vm.runInContext('bindState(viewFor(S, who))', ctx); }
  if (!ctx.esc) ctx.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  for (const f of ['xlsx.js', 'objectifs.js', 'reseau.js', 'equipe.js', 'gps.js', 'pilotage.js', 'territoire.js', 'couverture.js', 'suivi.js', 'insights.js']) vm.runInContext("'use strict';" + rd(f), ctx, { filename: f }); return ctx;
}
const PROFILS = [['manager', 'mgr1', 'vue,ins,com,ter,cov,sui,dis,sto,fin'], ['commercial', 'com1', 'vue,ins,com,ter,cov,sui,dis,sto'], ['distributeur', 'd1', 'vue,ins,com,ter,cov,sui,dis,sto,fin'], ['partenaire', 'p1', 'vue,ins,com,ter,cov,sui,dis,sto,fin'], ['cdi', 'ci1', 'vue,ins,com,ter,cov,sui,sto'], ['daf', 'daf1', 'vue,ins,com,sui,dis,sto,fin'], ['gsenior', 'gs1', 'sto,mvt,det,vue,ins,com,sui,dis,fin'], ['gest', 'g1', 'sto,mvt,det,sui,ins']];
for (const [role, ref, tabs] of PROFILS) test('tableau de bord ' + role + ' : rubriques, tableaux complets, aucune valeur invalide', () => {
  const c = load(role, ref), L = c.piExpList().L; assert.equal(L.map(t => t.k).join(), tabs);
  for (const t of L) for (const b of t.b) { if (b.rows) b.rows.forEach(r => assert.equal(r.length, b.head.length, b.t)); if (b.acts) assert.equal(b.acts.length, b.rows.length, b.t); assert.doesNotMatch(c.piHtml(b), /undefined|NaN|\[object|Infinity/, b.t); }
});
test('sans objectif : « Non défini », sans couleur', () => { const c = load('commercial', 'com1'), h = c.piHtml(c.piHero(c.piCtx())); assert.match(h, /Objectif : Non défini/); assert.doesNotMatch(h, /class="chip [rgy] obc"/); });
test('gestionnaire senior : le détail montre tout le réseau, la synthèse son stock', () => { const c = load('gsenior', 'gs1'), X = c.piCtx(); assert.equal(X.sc.locs.length, 1); assert.ok(c.piBlocks('det', X)[0].rows.length > 3); });
test('commissions : visibles des seuls profils prévus ; même total que le moteur', () => {
  const txt = (role, ref) => { const c = load(role, ref); return c.piExpList().L.map(t => t.b.map(c.piHtml).join('')).join(''); };
  for (const [r, id] of [['cdi', 'ci1'], ['commercial', 'com1'], ['gest', 'g1']]) assert.doesNotMatch(txt(r, id), /ommission|cession/i, r);
  for (const [r, id] of [['manager', 'mgr1'], ['dg', 'dg1'], ['daf', 'daf1'], ['gsenior', 'gs1'], ['distributeur', 'd1'], ['partenaire', 'p1']]) assert.match(txt(r, id), /Commissions par commercial/, r);
  const c = load('gsenior', 'gs1'), X = c.piCtx(), v = c.piExpList().L.find(t => t.k === 'fin').b[0].k.find(k => k.l === 'Commissions générées').v.v; assert.equal(v, c.pilotComm(X.full, X.w[0], X.w[1]).t); assert.ok(v > 0);
});
test('répartition : proposition ajustée au total exact, saisie signalée si le total change', () => {
  const c = load('manager', 'mgr1'), ym = c.ymOf(); c.runCommand('goalSet', { id: 'd1', months: [ym], visites: 101, nouveaux: 7, qty: { 'BBL-TRB': 333 } }, { role: 'manager', ref: 'mgr1' });
  for (const mode of ['ventes', 'pdv', 'egal', 'prec']) { const D = c.spFill('d1', ym, c.goalPropose('d1', ym, mode)); for (const d of c.goalSplitOf('d1', ym).d) { assert.equal(c.spSum(D, d.k), d.obj, mode); assert.match(c.spLeft(d, D), /Tout est réparti/); } }
  const D = c.UI.sp, d = c.goalSplitOf('d1', ym).d[0]; D.v[Object.keys(D.v)[0]][d.k] += 2; assert.match(c.spLeft(d, D), /2 en trop/);
});
test('export : mêmes valeurs que l’écran, filtres compris ; pas de tableau en double', () => {
  const c = load('manager', 'mgr1'); c.UI.pi = { r: 'manager', tab: 'com', per: 'mois', city: 'Bouaké' }; const X = c.piCtx(); c.UI.pix = {}; const L = c.piExpList(); L.L.forEach(t => t.b.forEach((_, i) => { c.UI.pix[t.k + ':' + i] = true; }));
  const T = c.piExpTables(L); assert.equal(T.filter(t => /^Chiffre d’affaires/.test(t.t)).length, 1); assert.equal(T[0].rows[0][1].v, X.R.ca); assert.ok(c.piInfo(X).some(r => /Bouaké/.test(r[1])));
});
test('fichier Excel : archive lisible, nombres et pourcentages réels, texte protégé, noms de feuilles uniques', () => {
  const c = load('manager', 'mgr1'), long = 'Ventes / par [produit] : une très longue rubrique', b = Buffer.from(c.xlsxBytes([{ name: long, rows: [['Nom', 'CA'], ['A & B <x>', 1250.5], ['Taux', { v: 0.953, p: 1 }]] }, { name: long, rows: [['=1+1']] }]));
  assert.equal(b.readUInt32LE(0), 0x04034b50); const end = b.length - 22; assert.equal(b.readUInt32LE(end), 0x06054b50); const n = b.readUInt16LE(end + 10); let p = b.readUInt32LE(end + 16); const F = {};
  for (let i = 0; i < n; i++) { assert.equal(b.readUInt32LE(p), 0x02014b50); const len = b.readUInt32LE(p + 24), nl = b.readUInt16LE(p + 28), off = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + nl), d = b.subarray(off + 30 + nl, off + 30 + nl + len); if (require('node:zlib').crc32) assert.equal(require('node:zlib').crc32(d), b.readUInt32LE(p + 16), name); F[name] = d.toString('utf8'); p += 46 + nl; }
  const s1 = F['xl/worksheets/sheet1.xml']; assert.match(s1, /A &amp; B &lt;x&gt;/); assert.match(s1, /<v>1250\.5<\/v>/); assert.match(s1, /s="3"><v>0\.953<\/v>/); assert.match(F['xl/worksheets/sheet2.xml'], /inlineStr/, 'jamais une formule');
  const N = [...F['xl/workbook.xml'].matchAll(/sheet name="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(N).size, 2); assert.ok(N.every(x => x.length <= 31 && !/[\\/?*[\]:]/.test(x)));
});
test('visites : les chiffres d’un acteur sont les mêmes pour le DCM et pour lui-même ; tous les regroupements s’affichent', () => {
  const st = load('manager', 'mgr1').S, read = (role, ref, act) => { const c = load(role, ref, JSON.parse(JSON.stringify(st))); Object.assign(c.piU(), { act, per: 'annee' }); const h = c.piCov(c.piCtx()).find(b => b.k); return h.k.map(k => k.l + '=' + c.cTxt(k.v)).join(); };
  for (const [r, id] of [['distributeur', 'd1'], ['commercial', 'com1'], ['cdi', 'ci1']]) assert.equal(read(r, id, ''), read('manager', 'mgr1', id), r);
  const c = load('manager', 'mgr1'); for (const per of ['jour', 'semaine', 'mois', 'trimestre', 'annee', 'perso']) for (const grp of ['reg', 'city', 'zone', 'type', 'cls']) { Object.assign(c.piU(), { per, grp }); c.piCov(c.piCtx()).forEach(b => assert.doesNotMatch(c.piHtml(b), /undefined|NaN|Infinity/, per + ' ' + b.t)); }
});
test('suivi des PDV : mêmes alertes et mêmes chiffres pour l’acteur et pour le DCM ; carte, fiche et filtre par niveau', () => {
  const m = load('manager', 'mgr1'), S = m.S, D = 864e5, done = S.suivi.filter(r => r.status === 'active').slice(0, 12); done.forEach((r, i) => Object.assign(r, { status: 'traitée', closeTs: Date.now() - 36e5, endTs: Date.now(), by: r.cdi || r.com, byName: 'X', days: 20, delay: 3 * D, sold: i % 2 === 0, ca: 1000 * (i % 2 === 0), rc: 500, rw: 0 }));
  const read = (role, ref, act) => { const c = load(role, ref, JSON.parse(JSON.stringify(S))); Object.assign(c.piU(), { act }); const B = c.piSui(c.piCtx()); return JSON.stringify([B[0].k.map(k => c.cTxt(k.v)), B.find(b => /^Traitement/.test(b.t)).k.map(k => c.cTxt(k.v)), B[1].rows.map(r => r.slice(0, 6).map(c.cTxt))]); };
  for (const [r, id] of [['distributeur', 'd1'], ['partenaire', 'p1'], ['commercial', 'com1'], ['cdi', 'ci1']]) assert.equal(read(r, id, ''), read('manager', 'mgr1', id), r);
  const B = m.piSui(m.piCtx()), n = B[0].k[0].v; assert.ok(n > 0); assert.equal(B[1].rows.length, n); m.A.piset('slv:3'); assert.ok(m.piSui(m.piCtx())[1].rows.every(r => r[1].v === 3)); m.piSui(m.piCtx()).forEach(b => assert.doesNotMatch(m.piHtml(b), /undefined|NaN|Infinity/, b.t));
  assert.equal(B[1].rows.map(r => r.map(m.cXls))[0][1], 'Critique'); for (const r of S.suivi.slice(0, 15)) assert.doesNotMatch(m.suiviCard(r.pdv), /undefined|NaN/); assert.match(m.suiviCard(done[0].pdv), /Alertes passées/);
});
