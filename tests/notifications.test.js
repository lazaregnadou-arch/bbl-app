/* Centre de notifications : chaque profil arrive sur la bonne fiche ; une tâche faite montre son résultat. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load(role, ref) {
  const c = { UI: {}, A: { pitab: k => { c.UI.pit = k; }, spgo: x => { c.UI.sp = x; } }, console, ROLE: () => role, act7: () => ({ role, ref }), window: { scrollTo() { } }, isStruct: () => role === 'distributeur' || role === 'partenaire', toast: t => { c.msg = t; }, closeSheet: () => { c.html = null; }, sheet: f => { c.html = f(); }, dt: () => 'date', run: (k, p) => { c.cmd = [k, p]; }, esc: s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;') };
  for (const f of ['moveSheet', 'recSheet', 'acctSheet', 'defSheet', 'pdvSheet', 'biSheet', 'pxSheet', 'actorSheet', 'orgTeamSheet', 'saleSheet']) c[f] = id => '<' + f + ':' + id + '>';
  vm.createContext(c); vm.runInContext(rd('shared/engine.js'), c); vm.runInContext('bindState(seed())', c); vm.runInContext("'use strict';" + rd('src/notifs.js'), c); return c;
}
const put = (c, to, go, done) => { const n = { id: 'T1', to, ts: 1, title: 'Titre <b>', body: 'Texte', read: false, go, done }; vm.runInContext('S', c).notifs = [n]; return n; };
const S = c => vm.runInContext('S', c);
test('validation de stock, versement, compte et PDV : la fiche exacte, sur le bon onglet', () => {
  const g = load('gest', 'g1'), m = S(g).moves[0].id; put(g, 'g1', { k: 'mv', id: m, st: 'en attente' }); g.A.ntopen('T1'); assert.match(g.html, new RegExp('<moveSheet:' + m)); assert.equal(g.UI.gst, 'stock');
  const v = S(g).versements[0].id; put(g, 'g1', { k: 'ver', id: v, st: 'à confirmer' }); g.A.ntopen('T1'); assert.match(g.html, new RegExp('<recSheet:' + v)); assert.equal(g.UI.gst, 'fin');
  const k = load('commercial', 'com1'); S(k).acctReqs = [{ id: 'DCC-1' }]; put(k, 'com1', { k: 'req', id: 'DCC-1', st: 'en attente' }); k.A.ntopen('T1'); assert.match(k.html, /<acctSheet:DCC-1/); assert.equal(k.UI.com, 'net');
  const p = S(k).pdvs[0]; S(k).suivi = [{ id: 'SUI-1', pdv: p.id, name: p.name, status: 'active', base: 1 }, { id: 'SUI-2', pdv: p.id, name: 'Deux', status: 'traitée', byName: 'Awa' }]; put(k, 'com1', { k: 'biz', ids: ['SUI-1'], st: 1 }); k.A.ntopen('T1'); assert.match(k.html, new RegExp('<pdvSheet:' + p.id));
  put(k, 'com1', { k: 'biz', ids: ['SUI-1', 'SUI-2'], st: 1 }); k.A.ntopen('T1'); assert.match(k.html, /À faire[\s\S]*visité par Awa[\s\S]*Traitée/);
});
test('catalogue de prix, objectifs à répartir', () => {
  const d = load('distributeur', 'd1'); put(d, 'org:d1', { k: 'px', id: 'd1' }); d.A.ntopen('T1'); assert.match(d.html, /<pxSheet:d1/); assert.equal(d.UI.org, 'px'); put(d, 'org:d1', { k: 'goal', id: 'd1', ym: [d.ymOf()], st: 1 }); d.A.ntopen('T1'); assert.equal(d.UI.sp, 'd1|' + d.ymOf());
});
test('traitée : bandeau avec date, auteur et résultat ; dossier inaccessible : message clair, sans erreur', () => {
  const g = load('gest', 'g1'); put(g, 'g1', { k: 'mv', id: S(g).moves[0].id, st: 'en attente' }, { ts: 2, by: 'Océane', how: 'Mouvement refusé · motif : <x>' }); g.A.ntopen('T1'); assert.match(g.html, /✓ Traitée<\/b> le [^<]+ par Océane[\s\S]*motif : &lt;x(>|&gt;)[\s\S]*<moveSheet/);
  put(g, 'g1', { k: 'mv', id: 'MVT-0' }); g.A.ntopen('T1'); assert.match(g.html, /Titre &lt;b(>|&gt;)[\s\S]*plus accessible/); put(g, 'g1', null); g.A.ntopen('T1'); assert.doesNotMatch(g.html, /plus accessible/);
});
test('liste : tâches à faire d’abord, seulement les siennes ; la pastille garde une tâche lue mais pas faite', () => {
  const g = load('gest', 'g1'), n = put(g, 'g1', { k: 'mv', id: 'MVT-1', st: 'en attente' }); n.read = true; S(g).notifs.push({ id: 'T2', to: 'g2', ts: 1, title: 'Autre personne', body: '', read: false, go: null }); g.A.notifs(); assert.match(g.html, /À faire \(1\)/); assert.doesNotMatch(g.html, /Autre personne/); assert.equal(g.noteCount('g1'), 1); n.done = { ts: 1, how: 'ok' }; assert.equal(g.noteCount('g1'), 0);
});
test('visite en cours : la notification ne fait pas perdre la saisie', () => { const k = load('commercial', 'com1'); k.UI.visit = { step: 2 }; k.UI.com = 'pdv'; put(k, 'com1', { k: 'tab', id: 'obj' }); k.A.ntopen('T1'); assert.equal(k.UI.com, 'pdv'); assert.match(k.msg, /visite en cours/); });
