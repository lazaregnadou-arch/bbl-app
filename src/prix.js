/* ============ Catalogues de prix et marges ============
   Un catalogue par partenaire et par distributeur : prix d'achat (cession BBL Energy), prix de vente (conventionnel) et marge. Seul le DCM le modifie ;
   les règles, les dates et les droits sont dans le moteur et le serveur. Prix d'achat et marges : direction et structure concernée uniquement. */
var pcP = function (v) { return v == null ? '—' : String(v).replace('.', ',') + ' %'; };
var canPrice = function () { return ROLE() === 'manager'; };
var PX_NOTE = 'Marge = prix de vente − prix d’achat. Le pourcentage est calculé sur le prix d’achat.';
/* structures dont l'utilisateur peut consulter le catalogue : les données reçues du serveur sont déjà limitées à son périmètre */
var pxOrgs = function () { var a = act7(), one = isStruct() ? a.ref : ROLE() === 'cdi' ? (user(a.ref) || {}).org : null; return ACTORS().filter(function (o) { return contractOf(o.id) && (!one || o.id === one) && (ROLE() !== 'commercial' || o.com === a.ref); }).sort(function (x, y) { return x.type < y.type ? 1 : x.type > y.type ? -1 : shortName(x.id).localeCompare(shortName(y.id), 'fr'); }); };
function pxTable(oid) {
  var full = seeCess(), R = 'text-align:right;white-space:nowrap', K = priceCatalog(oid, full);
  return '<table class="tbl evo mt8" data-live="1"><tr><th>Produit</th>' + (full ? '<th style="' + R + '">Achat</th>' : '') + '<th style="' + R + '">Vente</th>' + (full ? '<th style="' + R + '">Marge</th><th style="' + R + '">%</th>' : '') + '</tr>' + K.map(function (k) { return '<tr><td>' + esc(P(k.sku).short) + '</td>' + (full ? '<td style="' + R + '">' + fmtN(k.cess) + '</td>' : '') + '<td style="' + R + '"><b>' + fmtN(k.conv) + '</b></td>' + (full ? '<td style="' + R + (k.m < 0 ? ';color:#B83227' : '') + '">' + fmtN(k.m) + '</td><td style="' + R + '">' + pcP(k.p) + '</td>' : '') + '</tr>'; }).join('') + '</table>' +
    '<p class="xs muted mt8">Prix en F CFA par pack.' + (full ? ' ' + PX_NOTE : '') + '</p>';
}
function pxNext(oid) {
  var N = priceNext(oid, seeCess()); if (!N.length) return '';
  return '<div class="note mt8"><b>Prix programmés</b>' + N.map(function (n) { return '<div class="mt8">' + esc(P(n.sku).short) + ' · à partir du ' + dfull(n.from) + ' : ' + (n.cess != null ? 'achat ' + fmt(n.cess) + ' · ' : '') + 'vente ' + fmt(n.conv) + (n.m != null ? ' · marge ' + fmt(n.m) + ' (' + pcP(n.p) + ')' : '') + '</div>'; }).join('') + (canPrice() ? '<button class="btn line sm mt8" data-a="pxcancel" data-x="' + esc(oid) + '">Annuler les prix programmés</button>' : '') + '</div>';
}
function pxHist(oid) {
  var full = seeCess(), H = priceLog(oid, full); if (!H.length) return '<p class="xs muted mt8">Aucune modification : prix d’origine du contrat.</p>'; var ch = function (l, a, b, u) { return a === b || b == null ? '' : '<div class="small">' + l + ' : ' + u(a) + ' → <b>' + u(b) + '</b></div>'; };
  return '<div class="sec-t">Historique (' + H.length + ')</div><div class="card list">' + H.slice(0, 200).map(function (h) { return '<div class="it"><div style="flex:1"><div class="t">' + esc(P(h.sku).short) + (h.cancel ? ' <span class="chip n">annulé</span>' : '') + '</div>' + ch('Achat', h.cess0, h.cess, fmt) + ch('Vente', h.conv0, h.conv, fmt) + (full ? '<div class="small">Marge : ' + fmt(h.m0) + ' (' + pcP(h.p0) + ') → <b>' + fmt(h.m) + ' (' + pcP(h.p) + ')</b></div>' : '') + '<div class="xs muted">appliqué à partir du ' + dt(h.from) + (h.by ? ' · par ' + esc(h.by) : '') + '</div></div></div>'; }).join('') + '</div>';
}
function pxSheet(oid) { var o = org(oid); if (!o || !contractOf(oid)) return '<h3>Catalogue introuvable</h3>'; var team = S.users.filter(function (u) { return u.role === 'CDI' && u.org === oid && u.status !== 'inactif'; });
  return '<h3>Catalogue de ' + esc(shortName(oid)) + '</h3><p class="xs muted">' + esc(o.type) + (team.length ? ' · appliqué aussi à ses commerciaux : ' + esc(team.map(function (u) { return u.name; }).join(', ')) : '') + '</p>' + pxTable(oid) + (canPrice() ? '<button class="btn gold mt8" data-a="prix" data-x="' + esc(oid) + '">Modifier ce catalogue</button>' : '') + pxNext(oid) + pxHist(oid); }

/* ---------- rubrique « Catalogues de prix » ---------- */
function mPrix() {
  var L = pxOrgs(), full = seeCess(), R = 'text-align:right;white-space:nowrap';
  var intro = '<div class="note g mb8">' + (canPrice() ? 'Chaque partenaire et chaque distributeur a son propre catalogue. Modifier l’un ne change pas les autres. Les ventes déjà enregistrées gardent leurs prix et leur marge.' : 'Consultation : les prix sont fixés par le DCM. Toute modification s’affiche ici automatiquement.') + '</div>';
  if (!L.length) return intro + '<div class="card small muted">Aucun catalogue dans votre périmètre.</div>' + (canPrice() ? pxBase() : '');
  if (isStruct() || ROLE() === 'cdi') return intro + '<div class="card"><b>' + esc(shortName(L[0].id)) + '</b>' + pxTable(L[0].id) + '</div>' + pxNext(L[0].id) + pxHist(L[0].id);
  var sku = UI.pxSku && PRODUCTS.some(function (p) { return p.sku === UI.pxSku; }) ? UI.pxSku : PRODUCTS[0].sku;
  return intro + '<div class="card list" data-live="1"><b class="small">Catalogues (' + L.length + ')</b>' + L.map(function (o) { var K = priceCatalog(o.id, full), H = priceLog(o.id, full), n = priceNext(o.id, full).length, mi = K.map(function (k) { return k.p; }), a = Math.min.apply(null, mi), b = Math.max.apply(null, mi);
    return '<div class="it" data-a="pxcat" data-x="' + esc(o.id) + '" style="cursor:pointer"><div style="flex:1"><div class="t">' + esc(shortName(o.id)) + ' ›</div><div class="xs muted">' + esc(o.type) + ' · ' + (H.length ? 'modifié le ' + dfull(H[0].ts) : 'prix d’origine') + (n ? ' · ' + n + ' prix programmé(s)' : '') + '</div></div>' + (full ? '<div style="text-align:right"><div class="xs muted">marge</div><b class="small">' + (a === b ? pcP(a) : pcP(a) + ' à ' + pcP(b)) + '</b></div>' : '') + '</div>'; }).join('') + '</div>' +
    '<div class="card"><label class="f" for="px_sku" style="margin-top:0">Comparer un produit</label><select id="px_sku" class="inp" data-ch="pxsku">' + PRODUCTS.map(function (p) { return '<option value="' + esc(p.sku) + '"' + (p.sku === sku ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select><div style="overflow-x:auto"><table class="tbl evo mt8"><tr><th>Structure</th>' + (full ? '<th style="' + R + '">Achat</th>' : '') + '<th style="' + R + '">Vente</th>' + (full ? '<th style="' + R + '">Marge</th><th style="' + R + '">%</th>' : '') + '</tr>' + L.map(function (o) { var k = priceCatalog(o.id, full).find(function (z) { return z.sku === sku; }); return '<tr><td>' + esc(shortName(o.id)) + '</td>' + (full ? '<td style="' + R + '">' + fmtN(k.cess) + '</td>' : '') + '<td style="' + R + '"><b>' + fmtN(k.conv) + '</b></td>' + (full ? '<td style="' + R + '">' + fmtN(k.m) + '</td><td style="' + R + '">' + pcP(k.p) + '</td>' : '') + '</tr>'; }).join('') + '</table></div>' + (full ? '<p class="xs muted mt8">' + PX_NOTE + '</p>' : '') + '</div>' +
    (ROLE() === 'commercial' ? '<div class="card"><b class="small">Vos ventes directes (stock BBL)</b><table class="tbl mt8">' + PRODUCTS.map(function (p) { return '<tr><td>' + esc(p.short) + '</td><td style="' + R + '"><b>' + fmtN(p.pv) + '</b></td></tr>'; }).join('') + '</table></div>' : '') +
    (canPrice() ? pxBase() : '') + (full ? '<button class="btn line mt8" data-a="csvprix">Exporter les catalogues et l’historique (CSV)</button>' : '');
}
/* prix de base BBL : modèle des nouvelles structures et ventes directes des commerciaux BBL */
function pxBase() {
  return '<div class="card"><b class="small">Prix de base BBL Energy</b><div class="xs muted">Modèle proposé aux nouvelles structures et prix des ventes directes des commerciaux BBL. Les catalogues existants ne changent pas.</div>' + PRODUCTS.map(function (p) { var m = marginOf(p.cess, p.pv), f = function (k, v, l) { return '<label class="xs muted" style="flex:1">' + l + '<input class="inp" style="padding:8px" inputmode="numeric" maxlength="7" id="' + k + '_' + p.sku + '" value="' + v + '" aria-label="' + l + ' ' + esc(p.short) + '"></label>'; };
    return '<div class="mt12"><div class="row between"><b class="small">' + esc(p.short) + '</b><span class="xs muted">marge ' + fmt(m.m) + ' · ' + pcP(m.p) + '</span></div><div class="row" style="gap:6px;align-items:flex-end">' + f('pc', p.cess, 'Achat') + f('pv', p.pv, 'Vente') + '<button class="btn line sm" data-a="prodsave" data-x="' + p.sku + '">Enregistrer</button></div></div>'; }).join('') + '</div>';
}

/* ---------- modification (DCM) : achat, vente et marge liés ---------- */
function priceSheet(oid, from) {
  var K = priceCatalog(from || oid, true), N = priceNext(oid, true), f = function (k, sku, v, l) { return '<label class="xs muted">' + l + '<input class="inp" style="padding:8px" id="px_' + k + '_' + sku + '" data-px="' + k + '|' + sku + '" inputmode="numeric" maxlength="7" value="' + v + '" aria-label="' + l + ' ' + esc(P(sku).short) + '"></label>'; };
  return '<h3>Modifier le catalogue de ' + esc(shortName(oid)) + '</h3><p class="xs muted">F CFA par pack. Changez l’achat ou la vente : la marge se calcule. Changez la marge : le prix de vente s’ajuste.</p>' +
    '<label class="f" for="px_from">Partir d’un autre catalogue (facultatif)</label><select id="px_from" class="inp" data-ch="pxfrom" data-x="' + esc(oid) + '"><option value="">— prix actuels —</option>' + pxOrgs().filter(function (o) { return o.id !== oid; }).map(function (o) { return '<option value="' + esc(o.id) + '"' + (from === o.id ? ' selected' : '') + '>' + esc(shortName(o.id)) + '</option>'; }).join('') + '</select>' +
    K.map(function (k) { return '<div class="card flat mt8"><div class="row between"><b class="small">' + esc(P(k.sku).short) + '</b><b class="xs" id="px_t_' + k.sku + '">' + pcP(k.p) + '</b></div><div class="grid3 mt8">' + f('c', k.sku, k.cess, 'Achat') + f('v', k.sku, k.conv, 'Vente') + f('m', k.sku, k.m, 'Marge') + '</div></div>'; }).join('') +
    '<label class="f" for="px_d">Date d’application (vide : dès l’enregistrement)</label><input id="px_d" type="date" class="inp" min="' + dayKey(now() + DAY) + '">' + (N.length ? '<div class="note mt8">' + N.length + ' prix déjà programmé(s) : ils s’appliqueront à leur date, sauf si vous les annulez depuis le catalogue.</div>' : '') +
    '<div class="note mt8">Seul ce catalogue change. Les ventes déjà enregistrées gardent leurs prix et leur marge.</div><button class="btn gold mt12" data-a="pxgo" data-x="' + esc(oid) + '">Enregistrer le catalogue</button>';
}
document.addEventListener('input', function (e) {
  var k = e.target.dataset && e.target.dataset.px; if (!k) return; var i = k.indexOf('|'), w = k.slice(0, i), sku = k.slice(i + 1), el = function (x) { return document.getElementById('px_' + x + '_' + sku); }, n = function (x) { return parseInt(el(x).value.replace(/\D/g, ''), 10) || 0; };
  e.target.value = e.target.value.replace(/\D/g, ''); if (w === 'm') el('v').value = n('c') + n('m'); else el('m').value = n('v') - n('c');
  var m = marginOf(n('c'), n('v')), t = document.getElementById('px_t_' + sku); t.textContent = m.m < 0 ? 'vente inférieure à l’achat' : pcP(m.p); t.style.color = m.m < 0 ? '#B83227' : '';
});
document.addEventListener('change', function (e) { var k = e.target.dataset && e.target.dataset.ch; if (k === 'pxsku') { UI.pxSku = e.target.value; render(); } if (k === 'pxfrom') sheet(priceSheet(e.target.dataset.x, e.target.value)); });
Object.assign(A, {
  pxcat: function (x) { sheet(function () { return pxSheet(x); }); }, prix: function (x) { sheet(priceSheet(x)); },
  pxgo: async function (x) { var d = val('px_d'), r = await run('pricesSet', { org: x, from: d ? new Date(d + 'T00:00:00Z').getTime() : 0, rows: PRODUCTS.map(function (p) { return { sku: p.sku, cess: num('px_c_' + p.sku), conv: num('px_v_' + p.sku) }; }) }, { close: false }); if (r) A.pxcat(x); },
  pxcancel: function (x) { return run('pricesCancel', { org: x }, { close: false }); },
  csvprix: function () { var L = pxOrgs(), rows = [['Structure', 'Type', 'Produit', 'Nature', 'Applicable à partir du', 'Prix d’achat (F)', 'Prix de vente (F)', 'Marge (F)', 'Marge (% du prix d’achat)', 'Modifié par']]; L.forEach(function (o) { var push = function (k, n, d, by) { rows.push([shortName(o.id), o.type, P(k.sku).short, n, d, k.cess, k.conv, k.m, k.p, by || '']); }; priceCatalog(o.id, true).forEach(function (k) { push(k, 'En vigueur', ''); }); priceNext(o.id, true).forEach(function (k) { push(k, 'Programmé', dfull(k.from)); }); priceLog(o.id, true).forEach(function (h) { push(h, h.cancel ? 'Annulé' : 'Historique', dt(h.from), h.by); }); }); csv('catalogues_prix', rows); }
});
