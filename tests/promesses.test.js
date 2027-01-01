/* Promesses et opportunités : fiche, liste, rubrique et fiche PDV pour chaque profil ; saisie jamais bloquée ; textes échappés. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load(role, ref) {
  const c = { UI: {}, A: {}, console, ROLE: () => role, act7: () => ({ role, ref }), document: { addEventListener() { }, getElementById: id => c.f && id in c.f ? {} : null }, piNat: () => ['manager', 'dg', 'daf', 'gsenior'].includes(role), val: id => (c.f || {})[id] || '', renderSheet() { }, sheet: f => { c.html = typeof f === 'function' ? f() : f; }, run: (k, p) => { c.cmd = [k, JSON.parse(JSON.stringify(p))]; return Promise.resolve({}); },
    esc: s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), dt: () => 'date', dd: () => 'jour', n1: String, obPct: v => v + ' %', obDot: () => '' };
  vm.createContext(c); vm.runInContext(rd('shared/engine.js'), c); vm.runInContext("bindState(seed()); S.promises = []; S.params.engAt = now(); var p = S.pdvs.find(function (z) { return z.com === 'com1' && z.org === 'd1'; }), L = ['commandera 10 packs après-demain <b>', 'veut dix packs', 'demande un frigo', 'souhaite augmenter ses commandes']; L.forEach(function (t, i) { engFrom({ id: 'V' + i, by: 'com1', ts: now() - 1000 * i, comment: t }, S.pdvs.filter(function (z) { return z.com === 'com1'; })[i]); });", c);
  vm.runInContext(rd('src/coach.js') + '\n' + rd('src/promesses.js'), c); return c;
}
const ALL = [['manager', 'mgr1'], ['dg', 'dg1'], ['daf', 'daf1'], ['gsenior', 'gs1'], ['gest', 'g1'], ['commercial', 'com1'], ['cdi', 'ci1'], ['distributeur', 'd1'], ['partenaire', 'p1']];
test('tous les profils : rubrique et fiches sans valeur manquante ; actions au seul acteur concerné', () => {
  for (const [r, ref] of ALL) { const c = load(r, ref), S = vm.runInContext('S', c); assert.equal(S.promises.length, 4); for (const f of ['on', 'due', 'amb', 'opp', 'end']) { c.UI.prF = f; assert.doesNotMatch(c.prPage(), /undefined|NaN|\[object|<b>/, r + ' ' + f); }
    for (const e of S.promises) { const h = c.prSheet(e.id); assert.doesNotMatch(h, /undefined|NaN|\[object|après-demain <b>/); assert.equal(/prcancel/.test(h), r === 'commercial', r); } for (const p of S.pdvs.slice(0, 12)) assert.doesNotMatch(c.prPdv(p.id), /undefined|NaN/); }
});
test('préciser, reporter, traiter, annuler ; liste groupée des rappels', () => {
  const c = load('commercial', 'com1'), S = vm.runInContext('S', c), id = k => S.promises.find(r => r.k === k).id, a = S.promises.find(r => r.amb.length); assert.match(c.prSheet(a.id), /À préciser[\s\S]*Confirmer/); c.f = { pr_k: 'commande', pr_d: '2099-01-01', pr_q: '12' }; c.A.prsave(a.id); assert.deepEqual(c.cmd, ['engAct', { id: a.id, act: 'confirm', k: 'commande', due: '2099-01-01', qty: '12', amt: '' }]);
  assert.match(c.prSheet(id('demande')), /Marquer comme traité/); assert.doesNotMatch(c.prSheet(id('commande')), /Marquer comme traité/); c.A.prerr(a.id); assert.equal(c.cmd[1].err, true); assert.match(c.prList(S.promises.map(r => r.id)), /Engagements à suivre/); assert.equal(c.prList(['X']), '');
});
test('commentaire de visite : lecture immédiate, facultatif, jamais d’erreur', () => { const c = load('commercial', 'com1'); assert.equal(c.prRead(''), ''); assert.equal(c.prRead('RAS'), ''); assert.match(c.prRead('commandera 10 packs vendredi'), /commande de 10 packs pour le vendredi/); vm.runInContext('engParse = function () { throw new Error("x"); }', c); assert.equal(c.prRead('abc'), ''); const u = rd('src/ui.js'); assert.match(u, /<textarea id="v_com"/); assert.doesNotMatch(u, /v_com[^\n]{0,80}required/); });
