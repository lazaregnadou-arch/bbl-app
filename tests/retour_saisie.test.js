/* Bouton Retour pendant une visite (retour.js) et saisie directe des quantités (saisie.js), dans un bac à sable sans navigateur. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
function load(visit) {
  const nop = () => { }; const vals = {};
  const ctx = { document: { addEventListener: nop, getElementById: () => null }, window: { addEventListener: nop, scrollTo: nop }, history: { state: null, replaceState: nop, pushState: nop },
    UI: { com: 'home', visit, sell: { lines: {} }, po: {} }, ME: null, MODE: 'local', render: nop, renderKeep: nop, saveLocal: nop, keepIdent: nop, keepNeeds: () => { ctx.needsKept = true; }, val: k => vals[k] || '', vals, asked: 0, answer: false, msgs: [],
    toast: m => ctx.msgs.push(m), esc: s => String(s), A: { vcancel: () => { ctx.UI.visit = null; } } };
  ctx.confirm = () => { ctx.asked++; return ctx.answer; };
  vm.createContext(ctx); for (const f of ['saisie.js', 'retour.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx); return ctx;
}

test('retour pendant la visite : étape précédente, saisies conservées, sans demander de quitter', () => {
  const V = { started: true, step: 6, pdv: 'p1', lines: { A: 500 }, photo: 'x' }; const c = load(V); c.vals.v_com = 'Client pressé'; c.vals.v_pay = 'Wave';
  for (const step of [5, 4, 3, 2]) { assert.equal(c.backStep(), true); assert.equal(V.step, step); }
  assert.equal(c.asked, 0); assert.equal(V.comment, 'Client pressé'); assert.equal(V.pay, 'Wave'); assert.ok(c.needsKept); assert.deepEqual(V.lines, { A: 500 });
  c.backStep(); assert.equal(c.asked, 1, 'première étape : confirmation'); assert.equal(c.UI.visit, V, '« non » : la visite reste ouverte');
  c.answer = true; c.backStep(); assert.equal(c.UI.visit, null);
});

test('retour avant le démarrage : choix du PDV, ou écran d’origine si le PDV a été ouvert directement', () => {
  const c = load({ step: 1, pdv: 'p1' }); c.backStep(); assert.equal(c.UI.visit.step, 0); assert.equal(c.UI.visit.pdv, null); c.backStep(); assert.equal(c.UI.visit, null);
  const d = load({ step: 1, pdv: 'p1', direct: true }); d.backStep(); assert.equal(d.UI.visit, null); assert.equal(c.asked + d.asked, 0);
});

test('quantité tapée : au-delà du stock, le surplus est gardé en attente (vente, visite) ou ramené au disponible (ailleurs)', () => {
  const c = load({ step: 5, lines: {}, vis: { items: {} } });
  assert.equal(c.setQty('vqty', 'A', '500', 800), 500); assert.equal(c.UI.visit.lines.A, 500); assert.equal(c.msgs.length, 0);
  assert.equal(c.setQty('sqty', 'A', '500', 120), 500); assert.deepEqual([c.UI.sell.lines.A, c.UI.sell.wait.A, c.msgs.length], [120, 380, 0]);
  c.setQty('sqty', 'A', '100', 120); assert.deepEqual([c.UI.sell.lines.A, c.UI.sell.wait.A], [100, 0]); c.setQty('vqty', 'B', '500', 0); assert.equal(JSON.stringify(c.waitList(c.UI.visit)), '[{"sku":"B","packs":500}]');
  assert.equal(c.setQty('poqty', 'A', '500', 120), 120); assert.match(c.msgs[0], /Stock disponible : 120/);
  assert.equal(c.setQty('poqty', 'A', '', 10), 0); assert.equal(c.setQty('vdq', 'S', '-3a', 9), 3); assert.equal(c.UI.visit.vis.items.S, 3);
});

test('retour depuis « Nouveau PDV » ou « Ancien PDV » : revient à la question, puis quitte', () => {
  for (const nature of ['nouveau', 'ancien']) { const c = load({ step: 0, nature }); c.backStep(); assert.equal(c.UI.visit.step, 0); assert.equal(c.UI.visit.nature, null); c.backStep(); assert.equal(c.UI.visit, null); }
});
