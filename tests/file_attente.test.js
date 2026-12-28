/* File d'attente hors connexion (ui.js) : une API indisponible ne fait jamais sortir une saisie terrain de la file.
   ui.js est chargé dans un bac à sable (node:vm) ; « fetch » répond ce que le test décide. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8').split('/* ---------- UI ---------- */')[0];
  const store = new Map();
  const localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); }, key: i => [...store.keys()][i], get length() { return store.size; } };
  const nop = () => { }; let n = 0;
  const ctx = { window: { addEventListener: nop }, document: { addEventListener: nop, querySelector: () => null, querySelectorAll: () => [], body: { classList: { toggle: nop } } }, localStorage, indexedDB: { open() { throw new Error('absent'); } },
    CONFIG: { apiUrl: 'api/' }, console, setTimeout, S: { notifs: [] }, UI: {}, toast: nop, render: nop, renderTop: nop, addTmpPdvs: nop, dropTmpPdvs: nop, closeSheet: nop, renderLogin: nop, bindState: nop, ref: p => p + (++n), notifKeysOf: () => [], unread: () => 0 };
  vm.createContext(ctx); vm.runInContext(src, ctx); ctx.MODE = 'server'; ctx.ME = { login: 'koffi', role: 'commercial', ref: 'com1' };
  ctx.sent = []; ctx.reply = () => { throw new TypeError('Failed to fetch'); };
  ctx.fetch = async (url, o) => { const r = ctx.reply(url, o); if (o && o.body) ctx.sent.push(JSON.parse(o.body)); return { status: r[0], ok: r[0] < 300, json: async () => JSON.parse(r[1]) }; };
  return ctx;
}
const HTML = '<html>Bad Gateway</html>', OK = () => [200, '{"result":{"msg":"ok"}}'];
const names = L => Array.from(L, q => q.payload.name);

for (const [code, body] of [[502, HTML], [503, '{"error":"indisponible"}'], [504, HTML], [200, HTML]])
  test('réponse ' + code + (body === HTML ? ' (page HTML)' : '') + ' : saisie mise en file puis envoyée au rétablissement, une seule fois', async () => {
    const c = load(); c.reply = () => [code, body];
    assert.deepEqual({ ...await c.run('pdvCreate', { name: 'A' }) }, { queued: true });
    await c.flushOutbox(); assert.equal(c.SV.outbox.length, 1, 'toujours en file'); assert.equal(c.SV.failed.length, 0); assert.equal(c.SV.online, false);
    c.sent = []; c.reply = OK; await c.flushOutbox();
    assert.equal(c.SV.outbox.length, 0); assert.equal(c.SV.failed.length, 0); assert.equal(c.sent.length, 1); assert.ok(c.sent[0].payload.opId, 'identifiant anti-doublon');
  });

test('refus métier (400) : classé en « refusées », la suite de la file est envoyée ; « Réessayer » le remet en file', async () => {
  const c = load(); await c.run('pdvCreate', { name: 'A' }); await c.run('pdvCreate', { name: 'B' });
  c.reply = (u, o) => JSON.parse(o.body).payload.name === 'A' ? [400, '{"error":"Refusé"}'] : OK();
  await c.flushOutbox(); assert.equal(c.SV.outbox.length, 0); assert.equal(c.SV.failed.length, 1); assert.equal(c.SV.failed[0].err, 'Refusé');
  c.requeue(c.SV.failed.slice()); assert.deepEqual(names(c.SV.outbox), ['A']); assert.equal(c.SV.failed.length, 0);
});

test('erreur technique (500) : nouvelles tentatives, puis « refusées » pour ne pas bloquer la file', async () => {
  const c = load(); await c.run('pdvCreate', { name: 'A' }); c.reply = () => [500, '{"error":"Erreur technique"}'];
  for (let i = 1; i < c.MAX_TRIES; i++) { await c.flushOutbox(); assert.equal(c.SV.outbox.length, 1, 'tentative ' + i); }
  await c.flushOutbox(); assert.equal(c.SV.outbox.length, 0); assert.equal(c.SV.failed.length, 1);
});

test('saisies perdues par l’ancienne version (« Erreur serveur (502) ») reprises à l’ouverture, vrais refus laissés', async () => {
  const c = load(); const f = (name, err, ts) => ({ q: { id: name, cmd: 'visitFinish', payload: { name, opId: name }, ts }, err, ts });
  c.localStorage.setItem('bbl_outbox_koffi_ko', JSON.stringify([f('A', 'Erreur serveur (502)', 1), f('B', 'PDV hors de votre portefeuille.', 2)]));
  await c.loadOutbox(); assert.deepEqual(names(c.SV.outbox), ['A']); assert.equal(c.SV.failed.length, 1);
});

test('connexion : le message de limitation (429) du serveur reste affiché', async () => {
  const c = load(); c.reply = () => [429, '{"error":"Trop de tentatives"}'];
  await assert.rejects(c.api('login', { login: 'x' }), e => e.message === 'Trop de tentatives' && !e.offline);
});
