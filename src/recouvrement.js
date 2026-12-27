/* ============ Recouvrement auprès des PDV (écrans) ============
   1. À la vente : montant reçu du PDV (tout, rien, ou une partie) ; 2. ce que le PDV doit encore ; 3. bouton « Recouvrement » ; 4. confirmation du DCM.
   Les règles et les droits sont dans le moteur (recouvDeclare, recouvConfirm, recouvReject). */
/* f : vente en cours (UI.visit ou UI.sell) ; f.enc : null (pas répondu) | 'tout' | nombre ; f.pay : mode de paiement */
function encValue(f, tot) { return f.enc === 'tout' ? tot : f.enc == null ? (isCredit(f.pay) ? 0 : null) : f.enc; }
function encRest(f, tot) { var v = encValue(f, tot); return v == null ? '—' : v > tot ? '<span style="color:#B83227">montant trop élevé</span>' : fmt(tot - v); }
function encBox(f, tot) {
  if (!tot) return ''; var v = encValue(f, tot);
  return '<label class="f" for="enc_m">Montant reçu du PDV maintenant</label><div class="grid2"><button class="opt ' + (v === tot ? 'on' : '') + '" style="justify-content:center" data-a="encset" data-x="tout"><b class="small">Tout payé</b></button><button class="opt ' + (v === 0 ? 'on' : '') + '" style="justify-content:center" data-a="encset" data-x="rien"><b class="small">Rien payé</b></button></div>' +
    '<input id="enc_m" class="inp mt8" inputmode="numeric" autocomplete="off" data-enc="' + tot + '" placeholder="ou tapez le montant reçu" value="' + (v == null ? '' : v) + '">' +
    '<div class="row between small mt8"><span>Reste à payer par le PDV</span><b id="enc_rest">' + encRest(f, tot) + '</b></div>';
}
function encError(f, tot) { if (!tot) return null; var v = encValue(f, tot); return v == null ? 'Indiquez le montant reçu du PDV : « Tout payé », « Rien payé » ou le montant' : v > tot ? 'Le montant reçu dépasse le montant de la vente (' + fmt(tot) + ')' : null; }
var encTarget = function () { return UI.visit || UI.sell; };
document.addEventListener('input', function (e) {
  var d = e.target.dataset; if (!d || !d.enc) return; var f = encTarget(), t = e.target.value.replace(/\D/g, ''); if (!f) return;
  f.enc = t === '' ? null : +t; var r = document.getElementById('enc_rest'); if (r) r.innerHTML = encRest(f, +d.enc);
});

function collector() { var r = ROLE(); return r === 'commercial' ? { role: r, ref: S.session.com } : r === 'cdi' ? { role: r, ref: S.session.cdi } : r === 'distributeur' || r === 'partenaire' ? { role: r, ref: (curOrg() || {}).id } : null; }
/* dettes que l'utilisateur peut recouvrer (toutes, ou celles d'un PDV) */
function myDebts(pid) { var a = collector(); return a ? pdvDebts(function (s) { return (!pid || s.buyer === pid) && canCollect(a, s); }) : []; }
var pdvName = function (id) { return esc((pdv(id) || {}).name || id); };
function debtLine(d, act) { return '<div class="it"><div style="flex:1"><div class="t">' + pdvName(d.pdv) + ' · ' + fmt(d.due) + '</div><div class="xs muted">vendu par ' + esc(locName(d.seller)) + ' · depuis le ' + dfull(d.since) + (d.wait ? ' · dont ' + fmt(d.wait) + ' à confirmer par le DCM' : '') + '</div></div>' +
  (act && d.open ? '<button class="chip g" data-a="recouv" data-x="' + esc(d.pdv + '|' + d.seller) + '">Recouvrement</button>' : '') + '</div>'; }
var recChip = function (r) { return '<span class="chip ' + (r.status === 'confirmé' ? '' : r.status === 'rejeté' ? 'r' : 'y') + '">' + r.status + '</span>'; };
function recLine(r, side) { return '<div class="it"><div style="flex:1"><div class="t">' + pdvName(r.pdv) + ' · ' + fmt(r.amount) + '</div><div class="xs muted">' + dt(r.ts) + ' · ' + esc(r.mode) + (r.docRef ? ' · réf. ' + esc(r.docRef) : '') + ' · par ' + esc(actorKeyName(r.by)) + ' · vendu par ' + esc(locName(r.seller)) + (r.back ? ' · trop-perçu ' + fmt(r.back) + ' à rendre' : '') + (r.reason ? ' · ' + esc(r.reason) : '') + '</div></div>' + (side || recChip(r)) + '</div>'; }
var recSort = function (L) { return L.slice().sort(function (a, b) { return b.ts - a.ts; }); };
/* bandeau pendant la visite et dans la fiche du PDV */
function debtBanner(pid) { var a = collector(), L = a ? myDebts(pid) : pdvDebts(function (s) { return s.buyer === pid; }); return L.length ? '<div class="card" style="border-color:#E59A12"><b class="small">Ce PDV doit encore</b><div class="list">' + L.map(function (d) { return debtLine(d, !!a); }).join('') + '</div></div>' : ''; }
/* commercial et structure : ce que mes PDV doivent, puis mes derniers recouvrements */
function debtPanel() {
  var L = myDebts(), a = collector(), R = recSort(S.recouv).filter(function (r) { return a.role === 'commercial' ? true : r.seller === actorLoc(a); }).slice(0, 5); if (!L.length && !R.length) return '';
  return '<div class="sec-t">À recouvrer auprès des PDV' + (L.length ? ' · ' + fmt(L.reduce(function (t, d) { return t + d.due; }, 0)) : '') + '</div><div class="card list">' + (L.slice(0, 20).map(function (d) { return debtLine(d, true); }).join('') || '<div class="small muted">Tout est payé</div>') + '</div>' +
    (R.length ? '<div class="sec-t">Derniers recouvrements</div><div class="card list">' + R.map(function (r) { return recLine(r); }).join('') + '</div>' : '');
}
/* DCM (décision), DG, DAF et gestionnaires (consultation) */
function debtAdmin(filter) {
  var ok = filter || function () { return true; }, dcm = ROLE() === 'manager', W = S.recouv.filter(function (r) { return r.status === 'à confirmer' && ok(r.seller); }), D = pdvDebts(function (s) { return ok(s.seller); }), H = recSort(S.recouv.filter(function (r) { return r.status !== 'à confirmer' && ok(r.seller); })).slice(0, 10);
  if (!W.length && !D.length && !H.length) return '';
  return (W.length ? '<div class="sec-t">Recouvrements PDV à confirmer (' + W.length + ')</div><div class="card list">' + W.map(function (r) { return recLine(r, dcm ? '<div class="col" style="gap:4px"><button class="chip g" data-a="recok" data-x="' + esc(r.id) + '">Confirmer</button><button class="chip r" data-a="recko" data-x="' + esc(r.id) + '">Rejeter</button></div>' : null); }).join('') + '</div>' : '') +
    (D.length ? '<div class="sec-t">Dû par les PDV · ' + fmt(D.reduce(function (t, d) { return t + d.due; }, 0)) + '</div><div class="card list">' + D.slice(0, 20).map(function (d) { return debtLine(d); }).join('') + (D.length > 20 ? '<div class="xs muted">' + (D.length - 20) + ' autre(s)</div>' : '') + '</div>' : '') +
    (H.length ? '<div class="sec-t">Derniers recouvrements PDV</div><div class="card list">' + H.map(function (r) { return recLine(r); }).join('') + '</div>' : '');
}
Object.assign(A, {
  encset: function (x) { var f = encTarget(); if (f) f.enc = x === 'tout' ? 'tout' : 0; },
  recouv: function (x) { var k = x.split('|'), d = myDebts(k[0]).filter(function (z) { return z.seller === k[1]; })[0]; if (!d || !d.open) return toast('Plus rien à recouvrer auprès de ce PDV');
    sheet('<h3>Recouvrement · ' + pdvName(d.pdv) + '</h3><div class="card flat"><div class="row between"><span class="small">Reste à encaisser</span><b>' + fmt(d.open) + '</b></div><div class="xs muted">vendu par ' + esc(locName(d.seller)) + (d.wait ? ' · ' + fmt(d.wait) + ' déjà déclarés, à confirmer par le DCM' : '') + '</div></div>' +
      '<label class="f" for="rc_a">Montant reçu</label><input id="rc_a" class="inp" inputmode="numeric" autocomplete="off" placeholder="' + d.open + '">' +
      '<label class="f" for="rc_m">Mode de paiement</label><select id="rc_m" class="inp">' + RECOUV_MODES.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select>' +
      '<label class="f" for="rc_r">Référence (facultatif)</label><input id="rc_r" class="inp" placeholder="N° de transaction ou de reçu">' +
      '<button class="btn gold mt12" data-a="recouvgo" data-x="' + esc(x) + '">Enregistrer le recouvrement</button><p class="xs muted mt8">La dette du PDV diminue quand le DCM confirme.</p>'); },
  recouvgo: async function (x) { var k = x.split('|'), n = num('rc_a'); if (!n) return toast('Montant obligatoire');
    var r = await run('recouvDeclare', { pdv: k[0], seller: k[1], amount: n, mode: val('rc_m'), docRef: val('rc_r'), ts: Date.now() }); if (r && UI.visit && UI.visit.pdv === k[0]) UI.visit.recouv = true; },
  recok: function (x) { return run('recouvConfirm', { id: x }); },
  recko: function (x) { sheet('<h3>Rejeter le recouvrement</h3><p class="small muted">La somme restera due par le PDV.</p><label class="f" for="rk_r">Motif (communiqué au déclarant)</label><input id="rk_r" class="inp" placeholder="Ex. fonds non reçus"><button class="btn red mt12" data-a="reckogo" data-x="' + esc(x) + '">Rejeter</button>'); },
  reckogo: function (x) { return run('recouvReject', { id: x, reason: val('rk_r') }); }
});
