/* ============ Ventes : prix saisi, suivi du chiffre d'affaires, historique ============
   À la vente : quantité et prix unitaire réel saisis par le vendeur (aucun prix rempli d'avance) ; total = quantité × prix.
   Suivi : quantités et CA, au total, par acteur et par produit, avec le stock restant. Les calculs sont dans le moteur (salesSum). */
/* f : vente en cours (UI.visit ou UI.sell) ; f.price : prix par pack, tapé par le vendeur */
var saleLines = function (f) { return Object.keys(f.lines).filter(function (k) { return f.lines[k] > 0; }).map(function (k) { return { sku: k, packs: f.lines[k], price: (f.price || {})[k] || 0 }; }); };
var saleTotal = function (f) { return saleLines(f).reduce(function (a, l) { return a + l.packs * l.price; }, 0); };
function priceError(f) { var l = saleLines(f).find(function (z) { return !z.price; }); return l ? 'Indiquez le prix de vente de ' + P(l.sku).short : null; }
function priceBox(f, x) {
  var n = f.lines[x.sku] || 0; if (!n) return ''; var v = (f.price || {})[x.sku] || 0, far = v && (v < x.pv * 0.5 || v > x.pv * 1.5);
  return '<div class="prx"><label for="prx_' + x.sku + '">Prix de vente / pack</label><input class="inp" id="prx_' + x.sku + '" data-prx="' + x.sku + '" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="à saisir" value="' + (v || '') + '"><span>F</span><b>= ' + fmt(n * v) + '</b></div>' +
    '<div class="xs ' + (far ? '' : 'muted') + '"' + (far ? ' style="color:#B83227"' : '') + '>' + (far ? 'Vérifiez ce prix : ' : '') + 'prix conseillé ' + fmt(x.pv) + '</div>';
}
document.addEventListener('input', function (e) {
  var k = e.target.dataset && e.target.dataset.prx, f = UI.visit || UI.sell; if (!k || !f) return;
  var v = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0; (f.price || (f.price = {}))[k] = v; e.target.value = v || ''; renderKeep();
});

/* ---------- Suivi ---------- */
var VT_PER = [['j', 'Aujourd’hui'], ['s', '7 jours'], ['m', 'Ce mois'], ['t', 'Cumul']];
function vtFrom(p) { var d = new Date(); d.setHours(0, 0, 0, 0); if (p === 's') return d.getTime() - 6 * DAY; if (p === 'm') { d.setDate(1); return d.getTime(); } return p === 'j' ? d.getTime() : 0; }
var sellerName = function (l) { return l.indexOf('com:') === 0 ? uname(l.slice(4)) : (org(l.slice(4)) || {}).name || l; };
var sellerKind = function (l) { return l.indexOf('com:') === 0 ? 'Commercial BBL' : (org(l.slice(4)) || {}).type || ''; };
/* acteurs ayant vendu ; un commercial interne est aussi compté dans sa structure, dont il vend le stock */
function vtActors(L) { var m = {}; var add = function (k, name, kind, loc, s) { (m[k] || (m[k] = { k: k, name: name, kind: kind, loc: loc, L: [] })).L.push(s); };
  L.forEach(function (s) { add(s.seller, sellerName(s.seller), sellerKind(s.seller), s.seller, s); if (s.agent) add('ag:' + s.agent, uname(s.agent), 'Commercial interne · ' + shortName(s.seller.slice(4)), null, s); });
  return Object.keys(m).map(function (k) { m[k].t = salesSum(m[k].L); return m[k]; }).sort(function (a, b) { return b.t.ca - a.t.ca; }); }
var qp = function (n) { return fmtN(Math.round(n * 10) / 10); };
/* filt : ventes suivies ; loc : stock du vendeur (espace vendeur) ; many : liste des acteurs */
function ventesPanel(filt, loc, many, title) {
  var U = UI.vt || (UI.vt = { per: 't', act: '', n: 100 }), R = 'text-align:right;white-space:nowrap', all = S.sales.filter(filt), from = vtFrom(U.per), L = all.filter(function (s) { return s.ts >= from; });
  var A = many ? vtActors(L) : [], sel = many && U.act ? A.find(function (a) { return a.k === U.act; }) || { name: U.act.indexOf('ag:') === 0 ? uname(U.act.slice(3)) : sellerName(U.act), loc: U.act.indexOf('ag:') === 0 ? null : U.act, L: [], t: salesSum([]) } : null;
  if (sel) { L = sel.L; loc = sel.loc; } var t = salesSum(L), H = L.slice().sort(function (a, b) { return b.ts - a.ts; });
  return '<div class="sec-t">' + (title || 'Suivi des ventes') + '</div><div class="seg mb8">' + VT_PER.map(function (p) { return '<button class="' + (U.per === p[0] ? 'on' : '') + '" data-a="vtper" data-x="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
    (sel ? '<div class="card flat row between" style="padding:10px 12px"><b class="small">' + esc(sel.name) + '</b><button class="btn line sm" data-a="vtact" data-x="">Tous les acteurs</button></div>' : '') +
    '<div class="grid2"><div class="kpi dk"><div class="l">CHIFFRE D’AFFAIRES</div><div class="v">' + fmt(t.ca) + '</div><div class="xs" style="color:#C9C6BE">' + t.n + ' vente(s)</div></div><div class="kpi"><div class="l">Quantité vendue</div><div class="v">' + qp(t.packs) + ' pk</div>' + (loc ? '<div class="xs muted">stock restant ' + qp(totalUnits(loc) / PK) + ' pk</div>' : '') + '</div></div>' +
    (many && !sel && A.length ? '<div class="sec-t">Par acteur</div><div class="card"><table class="tbl vt"><tr><th>Acteur</th><th style="' + R + '">Vendu</th><th style="' + R + '">CA (F)</th></tr>' + A.map(function (a) { return '<tr data-a="vtact" data-x="' + esc(a.k) + '" style="cursor:pointer"><td><b>' + esc(a.name) + '</b> ›<div class="xs muted">' + esc(a.kind) + (a.loc ? ' · stock ' + qp(totalUnits(a.loc) / PK) + ' pk' : '') + '</div></td><td style="' + R + '">' + qp(a.t.packs) + ' pk</td><td style="' + R + '"><b>' + fmtN(a.t.ca) + '</b></td></tr>'; }).join('') + '</table><p class="xs muted mt8">Touchez un acteur pour voir ses produits et ses ventes. Les ventes d’un commercial interne sont aussi comptées dans sa structure.</p></div>' : '') +
    '<div class="sec-t">Par produit</div><div class="card"><table class="tbl vt"><tr><th>Produit</th><th style="' + R + '">Vendu</th><th style="' + R + '">CA</th>' + (loc ? '<th style="' + R + '">Stock</th>' : '') + '</tr>' + PRODUCTS.map(function (p) { var b = t.by[p.sku] || { packs: 0, ca: 0 }; return '<tr><td>' + p.short + (b.packs ? '<div class="xs muted">prix moyen ' + fmt(Math.round(b.ca / b.packs)) + '</div>' : '') + '</td><td style="' + R + '">' + qp(b.packs) + ' pk</td><td style="' + R + '"><b>' + fmtN(b.ca) + '</b></td>' + (loc ? '<td style="' + R + '" class="muted">' + qp((stockOf(loc)[p.sku] || 0) / p.upp) + '</td>' : '') + '</tr>'; }).join('') + '</table></div>' +
    '<div class="sec-t">Historique des ventes</div><div class="card list">' + (H.slice(0, U.n).map(function (s) { return '<div class="it" data-a="vtsee" data-x="' + s.id + '" style="padding:8px 0;cursor:pointer"><div class="small" style="flex:1"><b>' + esc((pdv(s.buyer) || {}).name || s.buyer) + '</b><div>' + s.lines.map(function (l) { return P(l.sku).short + ' ' + qp(l.units / P(l.sku).upp) + ' × ' + fmtN(l.price); }).join('<br>') + '</div><div class="xs muted">' + dt(s.ts) + (many ? ' · ' + esc(s.agent ? uname(s.agent) + ' (' + sellerName(s.seller) + ')' : sellerName(s.seller)) : s.agent ? ' · ' + esc(uname(s.agent)) : '') + '</div></div><b class="small">' + fmt(s.amount) + '</b> ›</div>'; }).join('') || '<div class="small muted">Aucune vente sur cette période</div>') + '</div>' +
    (H.length > U.n ? '<button class="btn line" data-a="vtmore">Voir plus (' + (H.length - U.n) + ')</button>' : '');
}
function saleSheet(id) {
  var s = saleById(id); if (!s) return '<h3>Vente annulée</h3><p class="small muted">Cette vente n’existe plus.</p>'; var m = S.moves.find(function (z) { return z.sale === id; }), row = function (a, b) { return '<tr><td class="muted">' + a + '</td><td style="text-align:right">' + b + '</td></tr>'; };
  return '<h3>Vente ' + esc(s.id) + '</h3><table class="tbl">' + row('Date', dt(s.ts)) + row('Vendeur', esc(sellerName(s.seller)) + (s.agent ? '<br>' + esc(uname(s.agent)) : '')) + row('Point de vente', esc((pdv(s.buyer) || {}).name || s.buyer)) +
    s.lines.map(function (l) { return row(P(l.sku).short, qp(l.units / P(l.sku).upp) + ' pk × ' + fmt(l.price) + '<br><b>' + fmt(l.total) + '</b>'); }).join('') + row('<b>Total</b>', '<b>' + fmt(s.amount) + '</b>') + row('Paiement', esc(s.pay || '—') + (s.paid != null ? '<br>reçu ' + fmt(s.paid) : '')) +
    row('Stock', m ? esc(m.direct ? 'débité à la vente' : 'livraison ' + (s.deliv || m.status)) + '<br><span class="xs muted">' + esc(m.id) + '</span>' : '—') + (s.visit ? row('Visite', esc(s.visit)) : '') + '</table>' +
    (ROLE() !== 'manager' ? (m && m.direct ? '<p class="xs muted mt8">Erreur de saisie ? Donnez le numéro de la vente au DCM, qui peut l’annuler.</p>' : '')
      : m && m.direct ? '<label class="f" for="vt_r">Annuler cette vente (erreur de saisie) : motif obligatoire</label><input id="vt_r" class="inp" placeholder="Ex. quantité erronée"><button class="btn line mt8" data-a="vtcancel" data-x="' + s.id + '">Annuler la vente et rendre le stock au vendeur</button>' : '');
}
Object.assign(A, {
  vtper: function (x) { UI.vt.per = x; UI.vt.n = 100; }, vtact: function (x) { UI.vt.act = x; UI.vt.n = 100; window.scrollTo(0, 0); }, vtmore: function () { UI.vt.n += 100; },
  vtsee: function (x) { sheet(function () { return saleSheet(x); }); }, vtcancel: function (x) { return run('saleCancel', { id: x, reason: val('vt_r') }); }
});
/* périmètres : direction (tout), gestionnaires (leurs structures et commerciaux), vendeurs (leurs ventes) */
var ventesAll = function () { return ventesPanel(function () { return true; }, null, true); };
function ventesGest(c) { var f = UI.gf || {}, wide = c.senior && !f.zone && !f.pf, ok = {}; gestOrgs(c).forEach(function (o) { ok['org:' + o.id] = 1; ok['com:' + o.com] = 1; }); return ventesPanel(function (s) { return wide || ok[s.seller]; }, null, true); }
