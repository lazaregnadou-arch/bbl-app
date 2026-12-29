/* ============ Demandes clients en attente de stock (écrans) ============
   Notées pendant la visite ou la vente (saisie.js), servies quand le stock arrive : la vente créée est à payer par le PDV (recouvrement.js). */
function myDemands(pid) { var a = collector(); return a ? openDemands(function (o) { return (!pid || o.pdv === pid) && canDemand(a, o); }) : []; }
function demandRow(o, act) { var ok = act && demandServable(o, collector()).length;
  return '<div class="it"><div style="flex:1"><div class="t">' + pdvName(o.pdv) + '</div><div class="small">' + esc(demandText(o)) + '</div><div class="xs muted">depuis le ' + dfull(o.ts) + ' · stock de ' + esc(locName(o.seller)) + ' · noté par ' + esc(actorKeyName(o.by)) + (act && !ok ? ' · stock encore insuffisant' : '') + '</div></div>' +
    (act ? '<div class="col" style="gap:4px">' + (ok ? '<button class="chip g" data-a="demserve" data-x="' + esc(o.id) + '">Livrer</button>' : '') + '<button class="chip r" data-a="demko" data-x="' + esc(o.id) + '">Annuler</button></div>' : '') + '</div>'; }
function demandBanner(pid) { var L = collector() ? myDemands(pid) : openDemands(function (o) { return o.pdv === pid; });
  return L.length ? '<div class="card" style="border-color:#E59A12"><b class="small">Déjà demandé, en attente de stock</b><div class="list">' + L.map(function (o) { return demandRow(o, !!collector()); }).join('') + '</div></div>' : ''; }
function demandPanel() { var L = myDemands(); if (!L.length) return ''; var r = L.filter(function (o) { return demandServable(o, collector()).length; }), n = r.length;
  return '<div class="sec-t">Demandes en attente de stock (' + L.length + ')' + (n ? ' · ' + n + ' à livrer' : '') + '</div><div class="card list">' + r.concat(L.filter(function (o) { return r.indexOf(o) < 0; })).slice(0, 20).map(function (o) { return demandRow(o, true); }).join('') + (L.length > 20 ? '<div class="xs muted">' + (L.length - 20) + ' autre(s)</div>' : '') + '</div>'; }
/* DCM, direction, gestionnaires : ce qui manque, par produit, puis le détail (consultation) */
function demandAdmin(filter) { var L = openDemands(function (o) { return !filter || filter(o.seller); }); if (!L.length) return ''; var t = {};
  L.forEach(function (o) { o.lines.forEach(function (l) { t[l.sku] = (t[l.sku] || 0) + l.units; }); });
  return '<div class="card" style="border-color:#E59A12"><b class="small">Demandes clients en attente de stock (' + L.length + ')</b><div class="small mt8">Total demandé : <b>' + esc(Object.keys(t).map(function (k) { return P(k).short + ' ' + packs(t[k], k); }).join(', ')) + '</b></div><div class="list mt8">' + L.slice(0, 10).map(function (o) { return demandRow(o); }).join('') + (L.length > 10 ? '<div class="xs muted">' + (L.length - 10) + ' autre(s)</div>' : '') + '</div></div>'; }
var demById = function (x) { return S.orders.filter(function (o) { return o.id === x; })[0]; };
Object.assign(A, {
  demserve: function (x) { var o = demById(x), L = o ? demandServable(o, collector()) : [], mine = ROLE() === 'cdi' && (user(S.session.cdi) || {}).own; if (!L.length) return toast('Le stock est encore insuffisant pour cette demande');
    sheet('<h3>Livrer · ' + pdvName(o.pdv) + '</h3><div class="card flat list">' + o.lines.map(function (l) { var s = L.filter(function (z) { return z.sku === l.sku; })[0]; return '<div class="it"><div style="flex:1"><div class="t">' + P(l.sku).short + '</div><div class="xs muted">demandé ' + packs(l.units, l.sku) + '</div></div><b>' + (s ? packs(s.units, l.sku) : 'stock insuffisant') + '</b></div>'; }).join('') + '</div>' +
      '<div class="row between"><span>Montant</span><b>' + fmt(L.reduce(function (t, l) { return t + l.units / P(l.sku).upp * sellerConv(o.seller, l.sku); }, 0)) + '</b></div><button class="btn gold mt12" data-a="demservego" data-x="' + esc(x) + '">Enregistrer la vente</button><p class="xs muted mt8">Le montant est noté comme dû par le PDV : enregistrez l’argent reçu avec « Recouvrement ». ' + (mine ? 'Votre stock est débité tout de suite.' : 'La livraison est soumise à la validation du manager BBL.') + ' Ce qui manque reste en attente.</p>'); },
  demservego: function (x) { return run('demandServe', { id: x }); },
  demko: function (x) { sheet('<h3>Annuler la demande</h3><label class="f" for="dk_r">Motif</label><input id="dk_r" class="inp" placeholder="Ex. le client n’en veut plus"><button class="btn red mt12" data-a="demkogo" data-x="' + esc(x) + '">Annuler la demande</button>'); },
  demkogo: function (x) { return run('demandCancel', { id: x, reason: val('dk_r') }); }
});
