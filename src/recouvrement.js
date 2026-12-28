/* ============ Recouvrement auprès des PDV (écrans) ============
   1. À la vente : montant reçu du PDV (tout, rien, ou une partie) ; 2. ce que le PDV doit encore ; 3. bouton « Recouvrement » ; 4. confirmation de la gestionnaire qui reçoit les fonds (le DCM consulte).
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
function debtLine(d, act) { return '<div class="it"><div style="flex:1"><div class="t">' + pdvName(d.pdv) + ' · ' + fmt(d.open) + '</div><div class="xs muted">vendu par ' + esc(locName(d.seller)) + ' · depuis le ' + dfull(d.since) + (d.wait ? ' · en plus, ' + fmt(d.wait) + ' déjà encaissé, à confirmer par la gestionnaire' : '') + '</div></div>' +
  (act && d.open ? '<button class="chip g" data-a="recouv" data-x="' + esc(d.pdv + '|' + d.seller) + '">Recouvrement</button>' : '') + '</div>'; }
var recSum = function (L) { return fmt(L.reduce(function (t, r) { return t + r.amount; }, 0)); };
var isWait = function (r) { return r.status === 'à confirmer'; };
/* c'est à la gestionnaire connectée de confirmer (« mine » est posé par le serveur, qui revérifie) */
var recMine = function (r) { return ROLE() === 'gest' && isWait(r) && (!!r.mine || (MODE !== 'server' && recouvPf(r) === pfOf(act7()))); };
/* pour la direction : nom de la gestionnaire attendue */
function recWho(r) { if (!piNat() || !isWait(r)) return ''; var pf = recouvPf(r); return pf ? ' · gestionnaire : ' + esc(gestsOf(pf).map(function (g) { return g.name; }).join(', ')) : ' · <b style="color:#B83227">aucune gestionnaire rattachée</b>'; }
var recChip = function (r) { return '<span class="chip ' + (r.status === 'confirmé' ? '' : r.status === 'rejeté' ? 'r' : 'y') + '">' + r.status + '</span>'; };
function recLine(r, side) { var N = r.names || {}; return '<div class="it"><div style="flex:1"><div class="t">' + esc((pdv(r.pdv) || {}).name || N.pdv || r.pdv) + ' · ' + fmt(r.amount) + '</div><div class="xs muted">' + dt(r.ts) + ' · ' + esc(r.mode) + (r.docRef ? ' · réf. ' + esc(r.docRef) : '') + ' · par ' + esc(N.by || actorKeyName(r.by)) + ' · vendu par ' + esc(N.seller || locName(r.seller)) + recWho(r) + (r.back ? ' · trop-perçu ' + fmt(r.back) + ' à rendre' : '') + (r.reason ? ' · ' + esc(r.reason) : '') + '</div></div>' + (side || recChip(r)) + '</div>'; }
var recSort = function (L) { return L.slice().sort(function (a, b) { return b.ts - a.ts; }); };
/* bandeau pendant la visite et dans la fiche du PDV */
function debtBanner(pid) { var a = collector(), L = a ? myDebts(pid) : pdvDebts(function (s) { return s.buyer === pid; }), O = L.filter(function (d) { return d.open > 0; }), w = L.reduce(function (t, d) { return t + d.wait; }, 0);
  return (O.length ? '<div class="card" style="border-color:#E59A12"><b class="small">Ce PDV doit encore</b><div class="list">' + O.map(function (d) { return debtLine(d, !!a); }).join('') + '</div></div>' : '') +
    (w && !O.length ? '<div class="note mb8">Ce PDV a tout payé · ' + fmt(w) + ' à confirmer par la gestionnaire</div>' : ''); }
/* commercial et structure : ce que mes PDV doivent, puis mes derniers recouvrements */
function debtPanel() {
  var a = collector(), L = myDebts().filter(function (d) { return d.open > 0; }), all = recSort(S.recouv).filter(function (r) { return a.role === 'commercial' ? true : r.seller === actorLoc(a); }), W = all.filter(isWait), R = all.filter(function (r) { return !isWait(r); }).slice(0, 5); if (!L.length && !all.length) return '';
  return '<div class="sec-t">À recouvrer auprès des PDV' + (L.length ? ' · ' + fmt(L.reduce(function (t, d) { return t + d.open; }, 0)) : '') + '</div><div class="card list">' + (L.slice(0, 20).map(function (d) { return debtLine(d, true); }).join('') || '<div class="small muted">Plus rien à encaisser</div>') + '</div>' +
    (W.length ? '<div class="sec-t">Encaissé, à confirmer par la gestionnaire · ' + recSum(W) + '</div><div class="card list">' + W.slice(0, 20).map(function (r) { return recLine(r); }).join('') + '</div>' : '') +
    (R.length ? '<div class="sec-t">Derniers recouvrements</div><div class="card list">' + R.map(function (r) { return recLine(r); }).join('') + '</div>' : '');
}
/* gestionnaire : confirme les fonds qu'elle reçoit ; DCM, DG, DAF et gestionnaire senior : consultation.
   keep(vendeur) : filtre d'affichage ; ce que la gestionnaire doit confirmer est toujours affiché */
function debtAdmin(keep) {
  var ok = keep || function () { return true; }, V = recSort(S.recouv).filter(function (r) { return recMine(r) || ok(r.seller); }), M = V.filter(recMine), W = V.filter(function (r) { return isWait(r) && !recMine(r); }), D = pdvDebts(function (s) { return ok(s.seller) && saleOpen(s) > 0; }), H = V.filter(function (r) { return !isWait(r); }), t30 = now() - 30 * DAY;
  if (!V.length && !D.length) return ''; var open = D.reduce(function (t, d) { return t + d.open; }, 0), tile = function (l, v) { return '<div class="kpi"><div class="l">' + l + '</div><div class="v" style="font-size:15px">' + v + '</div></div>'; };
  return '<div class="sec-t">Recouvrements auprès des PDV</div><div class="grid3">' + tile('Reste à recouvrer', fmt(open)) + tile('Encaissé, à confirmer', recSum(M.concat(W))) + tile('Confirmé 30 j', recSum(H.filter(function (r) { return r.status === 'confirmé' && r.confTs >= t30; }))) + '</div>' +
    (M.length ? '<div class="sec-t">Fonds à confirmer (' + M.length + ')</div><div class="card list">' + M.map(function (r) { return recLine(r, '<div class="col" style="gap:4px"><button class="chip g" data-a="recok" data-x="' + esc(r.id) + '">Fonds reçus</button><button class="chip r" data-a="recko" data-x="' + esc(r.id) + '">Rejeter</button></div>'); }).join('') + '</div>' : '') +
    (W.length ? '<div class="sec-t">' + (ROLE() === 'gest' ? 'À confirmer par une autre gestionnaire' : 'À confirmer par la gestionnaire') + ' (' + W.length + ')</div><div class="card list">' + W.slice(0, 20).map(function (r) { return recLine(r); }).join('') + (W.length > 20 ? '<div class="xs muted">' + (W.length - 20) + ' autre(s)</div>' : '') + '</div>' : '') +
    (D.length ? '<div class="sec-t">Reste à recouvrer · ' + fmt(open) + '</div><div class="card list">' + D.slice(0, 20).map(function (d) { return debtLine(d); }).join('') + (D.length > 20 ? '<div class="xs muted">' + (D.length - 20) + ' autre(s)</div>' : '') + '</div>' : '') +
    (H.length ? '<div class="sec-t">Derniers recouvrements PDV</div><div class="card list">' + H.slice(0, 10).map(function (r) { return recLine(r); }).join('') + '</div>' : '');
}
Object.assign(A, {
  encset: function (x) { var f = encTarget(); if (f) f.enc = x === 'tout' ? 'tout' : 0; },
  recouv: function (x) { var k = x.split('|'), d = myDebts(k[0]).filter(function (z) { return z.seller === k[1]; })[0]; if (!d || !d.open) return toast('Plus rien à recouvrer auprès de ce PDV');
    sheet('<h3>Recouvrement · ' + pdvName(d.pdv) + '</h3><div class="card flat"><div class="row between"><span class="small">Reste à encaisser</span><b>' + fmt(d.open) + '</b></div><div class="xs muted">vendu par ' + esc(locName(d.seller)) + (d.wait ? ' · ' + fmt(d.wait) + ' déjà encaissé, à confirmer par la gestionnaire' : '') + '</div></div>' +
      '<label class="f" for="rc_a">Montant reçu</label><input id="rc_a" class="inp" inputmode="numeric" autocomplete="off" placeholder="' + d.open + '">' +
      '<label class="f" for="rc_m">Mode de paiement</label><select id="rc_m" class="inp">' + RECOUV_MODES.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select>' +
      '<label class="f" for="rc_r">Référence (facultatif)</label><input id="rc_r" class="inp" placeholder="N° de transaction ou de reçu">' +
      '<button class="btn gold mt12" data-a="recouvgo" data-x="' + esc(x) + '">Enregistrer le recouvrement</button><p class="xs muted mt8">Remettez les fonds à votre gestionnaire : elle confirme la réception dans l’application.</p>'); },
  recouvgo: async function (x) { var k = x.split('|'), n = num('rc_a'); if (!n) return toast('Montant obligatoire');
    var r = await run('recouvDeclare', { pdv: k[0], seller: k[1], amount: n, mode: val('rc_m'), docRef: val('rc_r'), ts: Date.now() }); if (r && UI.visit && UI.visit.pdv === k[0]) UI.visit.recouv = true; },
  recok: function (x) { var r = S.recouv.find(function (z) { return z.id === x; }); if (!r) return; sheet('<h3>Confirmer la réception</h3><div class="card list">' + recLine(r) + '</div><p class="small muted">Confirmez seulement si vous avez bien reçu <b>' + fmt(r.amount) + '</b>. La dette du PDV diminue aussitôt.</p><button class="btn gold" data-a="recokgo" data-x="' + esc(x) + '">J’ai reçu les fonds</button>'); },
  recokgo: function (x) { return run('recouvConfirm', { id: x }); },
  recko: function (x) { sheet('<h3>Rejeter le recouvrement</h3><p class="small muted">La somme restera due par le PDV.</p><label class="f" for="rk_r">Motif (communiqué au déclarant)</label><input id="rk_r" class="inp" placeholder="Ex. fonds non reçus, montant différent"><button class="btn red mt12" data-a="reckogo" data-x="' + esc(x) + '">Rejeter</button>'); },
  reckogo: function (x) { return run('recouvReject', { id: x, reason: val('rk_r') }); }
});
