/* ============ Objectifs et performances ============
   Tous les profils ont le même tableau de bord, limité à leur périmètre (droits appliqués par le serveur) :
   DCM : tout le réseau ; commercial BBL : lui-même, ses structures et leurs commerciaux ; partenaire ou
   distributeur : son équipe ; commercial de structure : lui-même. « Fixer » : le DCM seul ; « Répartir » (reseau.js) : la structure entre ses commerciaux.
   Les calculs (prorata, R/O, tendance, consolidation, courbes) sont dans le moteur : goalReport, goalSeries, goalKids. */
var OB_PER = [['mois', 'Mois'], ['trimestre', 'Trimestre'], ['annee', 'Année']];
function obTab() { var r = ROLE(); UI[r === 'manager' ? 'mgr' : r === 'commercial' ? 'com' : r === 'cdi' ? 'cdi' : 'org'] = 'obj'; }
var obU = function () { return UI.ob || (UI.ob = { m: 'suivi', per: 'mois', ym: ymOf(), act: '', ind: 'ca' }); };
var ymName = function (ym) { var s = new Date(ym + '-01T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1); };
var ymFull = function (ym) { return ymName(ym) + ' ' + ym.slice(0, 4); };
var obPer = function (U) { return U.per === 'annee' ? 'Année ' + U.ym.slice(0, 4) : U.per === 'trimestre' ? 'T' + Math.ceil(+U.ym.slice(5) / 3) + ' ' + U.ym.slice(0, 4) : ymFull(U.ym); };
var n1 = function (n) { if (n > 0 && n < 1) return String(Math.max(0.01, Math.round(n * 100) / 100)).replace('.', ','); var r = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10; return fmtN(Math.floor(r)) + (r % 1 ? ',' + Math.round(r % 1 * 10) : ''); };
var obV = function (n, unit) { return unit === 'F' ? fmtN(n) + ' F' : n1(n) + (unit ? ' ' + unit : ''); };
/* acteur du compte connecté ('' : DCM, vue d'ensemble) */
function obMe() { var r = ROLE(); return r === 'commercial' ? S.session.com : r === 'cdi' ? S.session.cdi : r === 'distributeur' || r === 'partenaire' ? (curOrg() || {}).id || '' : ''; }
function obActors() {
  var o = function (t) { return ACTORS().filter(function (x) { return x.type === t; }); }, me = obMe(), dcm = ROLE() === 'manager', com = ROLE() === 'commercial';
  var T = S.users.filter(function (u) { return u.role === 'CDI' && u.status !== 'inactif' && u.id !== me; }).map(function (u) { return { id: u.id, name: u.name, org: u.org }; });
  var F = function (t) { return ROLE() === 'cdi' ? [] : o(t).filter(function (x) { return x.id !== me; }); };
  var L = [['Commerciaux BBL', dcm ? COMS() : com ? [user(me)] : [], 'Commercial BBL'], ['Partenaires', F('Partenaire'), 'Partenaire'], ['Distributeurs', F('Distributeur'), 'Distributeur'], ['Commerciaux des structures', ROLE() === 'cdi' ? [] : T, 'Commercial de structure']];
  if (me && !com) L.unshift(['Moi', [org(me) || user(me)], org(me) ? org(me).type : 'Commercial de structure']); return L;
}
function obFind(id) { var r = null; if (id) obActors().forEach(function (g) { g[1].forEach(function (x) { if (x && x.id === id) r = { id: id, name: x.name, kind: g[2] + (x.org && x.org !== 'dir' && user(id) ? ' · ' + shortName(x.org) : '') }; }); }); return r; }
/* acteurs dont le compte connecté peut fixer les objectifs */
var obCanSet = function (id) { return ROLE() === 'manager' && (user(id) || {}).role !== 'CDI'; };
/* prix servant au CA prévu : prix conventionnel de la structure à la date de l'objectif, sinon prix du catalogue */
function obPx(id, m) { var px = {}; PRODUCTS.forEach(function (p) { px[p.sku] = org(id) ? convPrice(id, p.sku, Math.max(ymRange(m)[0], now())) : p.pv; }); return px; }
/* liste de choix ; k : réglage modifié dans UI.ob */
function obSel(k, label, opts, cur) { return '<div><label class="f" for="ob_' + k + '">' + label + '</label><select class="inp" id="ob_' + k + '" data-ob="' + k + '">' + opts.map(function (o) { return o.g ? '<optgroup label="' + o.g + '">' + o.l.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</optgroup>' : '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>'; }
function obActSel(act, empty, only) { var G = obActors().map(function (g) { return { g: g[0], l: g[1].filter(function (x) { return !only || only(x.id); }).map(function (x) { return [x.id, x.name + (x.org && x.org !== 'dir' && user(x.id) && org(x.org) ? ' (' + shortName(x.org) + ')' : '')]; }) }; }).filter(function (g) { return g.l.length; });
  return !empty && G.length === 1 && G[0].l.length === 1 ? '' : obSel('act', 'Acteur', (empty ? [['', empty]] : []).concat(G), act); }
function obPeriod(U) {
  var y = U.ym.slice(0, 4), cy = +ymOf().slice(0, 4), ys = [cy - 1, cy, cy + 1].map(function (x) { return [String(x), String(x)]; }), q = Math.floor((+U.ym.slice(5) - 1) / 3);
  var first = U.per === 'mois' ? obSel('mm', 'Mois', goalMonths('annee', U.ym).map(function (m) { return [m.slice(5), ymName(m)]; }), U.ym.slice(5))
    : U.per === 'trimestre' ? obSel('mm', 'Trimestre', [0, 1, 2, 3].map(function (i) { return [String(i * 3 + 1).padStart(2, '0'), ['Janv. à mars', 'Avril à juin', 'Juil. à sept.', 'Oct. à déc.'][i]]; }), String(q * 3 + 1).padStart(2, '0')) : '';
  return '<div class="seg">' + OB_PER.map(function (p) { return '<button class="' + (U.per === p[0] ? 'on' : '') + '" data-a="obset" data-x="per:' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' + (first ? '<div class="grid2">' : '') + first + obSel('yy', 'Année', ys, y) + (first ? '</div>' : '');
}
/* code couleur : vert ≥ 100 %, orange de 95 à 99,99 %, rouge < 95 % (toujours avec un mot, jamais la couleur seule) */
var OB_COL = { vert: ['#2E7D4F', 'ok', 'Objectif tenu'], orange: ['#E59A12', 'y', 'Proche'], rouge: ['#B83227', 'r', 'En retard'] };
var obPct = function (x) { return x == null ? '—' : String(x).replace('.', ',') + ' %'; };
function obChip(r) { var c = OB_COL[roColor(r.ro)]; return c ? '<span class="chip ' + c[1] + ' obc"><i style="background:' + c[0] + '"></i>' + c[2] + ' · ' + obPct(r.ro) + '</span>' : '<span class="chip n obc">' + (r.obj ? 'À venir' : 'Non défini') + '</span>'; }
var obDot = function (ro) { var c = OB_COL[roColor(ro)]; return c ? '<i class="obd" style="background:' + c[0] + '"></i>' : ''; };
var obGap = function (r) { return (r.gap >= 0 ? '+' : '−') + obV(Math.abs(r.gap), r.unit); };
/* ligne courte : un indicateur ou un acteur */
function obLine(r, title, sub, attr) {
  var c = OB_COL[roColor(r.ro)];
  return '<div class="obk"' + (attr ? ' ' + attr + ' style="cursor:pointer"' : '') + '><div class="row between" style="gap:8px"><div><b>' + title + (attr ? ' ›' : '') + '</b>' + (sub ? '<div class="xs muted">' + sub + '</div>' : '') + '</div>' + obChip(r) + '</div>' +
    (c ? '<div class="bar mt8"><i style="width:' + Math.min(100, r.ro) + '%;background:' + c[0] + '"></i></div>' : '') +
    '<div class="row between small mt8" style="gap:10px;flex-wrap:wrap"><span>' + obV(r.real, r.unit) + (r.obj ? ' <span class="muted">sur ' + obV(r.cum, r.unit) + ' à date</span>' : ' <span class="muted">réalisé</span>') + '</span>' + (c ? '<span><span class="muted">Écart</span> ' + obGap(r) + '</span>' : '') + '</div>' +
    (r.obj && r.trend != null ? '<div class="xs muted" style="margin-top:4px">' + (r.over ? 'Résultat final : ' : 'Tendance fin de période : ') + obV(r.trend, r.unit) + ' sur ' + obV(r.obj, r.unit) + ' ' + obDot(r.trendRo) + obPct(r.trendRo) + '</div>' : '') + '</div>';
}
var obPart = function (r, R) { return !r.obj ? '' : r.months < R.months ? 'Objectif fixé pour ' + r.months + ' mois sur ' + R.months + ' : seuls ces mois sont comptés' : r.actors < R.actors ? r.actors + ' acteur(s) sur ' + R.actors + ' ont cet objectif : seuls ceux-là sont comptés' : ''; };
/* fiche complète d'un indicateur : toutes les mesures et les courbes */
function obFull(r, R, ids, M, U) {
  var P = { mois: 'du mois', trimestre: 'du trimestre', annee: 'de l’année' }[U.per], v = function (n) { return obV(n, r.unit); }, o = function (n) { return r.obj ? v(n) : '—'; };
  var sec = function (t, L) { return '<div class="xs muted obh">' + t + '</div><table class="tbl obt">' + L.map(function (x) { return '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td></tr>'; }).join('') + '</table>'; }, pt = obPart(r, R);
  return '<div class="card"><div class="row between" style="gap:8px"><b>' + esc(r.label) + '</b>' + obChip(r) + '</div>' + (pt ? '<div class="xs muted mt8">' + pt + '.</div>' : '') +
    sec('OBJECTIF', [['Objectif ' + P, o(r.obj)], ['Par semaine', o(r.objWeek)], ['Par jour d’activité', o(r.objDay)], ['Cumulé à date', o(r.cum)]]) +
    sec('RÉALISÉ', [['Réalisé à date', v(r.real)], ['Taux de réalisation (R/O)', obDot(r.ro) + obPct(r.ro)], ['Écart avec l’objectif à date', r.ro == null ? '—' : obGap(r)], ['Reste à faire ' + (r.obj ? '(' + P.replace('du ', 'sur le ').replace('de l’', 'sur l’') + ')' : ''), o(r.left)], ['Moyenne par jour', r.done ? v(r.realDay) : '—']]) +
    sec('POUR ATTEINDRE L’OBJECTIF', [['Moyenne nécessaire par jour', !r.obj ? '—' : r.over ? 'période terminée' : r.left ? v(r.needDay) : 'objectif atteint'], [r.over ? 'Résultat final' : 'Tendance fin de période', r.trend == null ? '—' : v(r.trend)], ['Tendance / objectif', r.obj ? obDot(r.trendRo) + obPct(r.trendRo) : '—']]) +
    obChart(ids, M, r, U) + '<p class="xs muted mt8">Jour d’activité ' + r.done + ' sur ' + r.days + ', aujourd’hui compris.</p></div>';
}
/* courbes : réalisé (trait plein) et objectif (pointillé) ; toucher la courbe donne les valeurs du point */
var OBC = null;
/* o (tableaux de bord) : { w: période exacte, F: PDV retenus } ; U.a : action des boutons */
function obChart(ids, M, r, U, o) {
  var st = U.per !== 'mois' && U.st === 'jour' ? 'semaine' : U.st || 'jour', L = goalSeries(ids, M, r.k, st, null, o), steps = [['jour', 'Par jour'], ['semaine', 'Par semaine'], ['cumul', 'Cumul']].filter(function (x) { return U.per === 'mois' || x[0] !== 'jour'; });
  var W = Math.max(270, Math.min(720, document.documentElement.clientWidth - (document.documentElement.clientWidth > 899 ? 400 : 78))), H = 190, l = 46, b = 22, t = 10, max = Math.max.apply(null, L.map(function (x) { return Math.max(x.real || 0, x.obj); }).concat([0]));
  var p10 = Math.pow(10, Math.floor(Math.log10(max || 1))), top = [1, 2, 2.5, 5, 10].map(function (x) { return x * p10; }).find(function (x) { return x >= max; }) || 1, X = function (i) { return l + (L.length > 1 ? i * (W - l - 8) / (L.length - 1) : (W - l) / 2); }, Y = function (v) { return t + (H - t - b) * (1 - v / top); };
  var ax = function (v) { return v >= 1e6 ? String(Math.round(v / 1e4) / 100).replace('.', ',') + ' M' : v >= 1e4 ? Math.round(v / 1e3) + ' k' : n1(v); }, day = function (ts) { return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }, name = function (x) { return st === 'semaine' && x.b - x.a > DAY ? 'Du ' + day(x.a) + ' au ' + day(x.b - DAY) : day(x.a); };
  var off = function (x) { return st === 'jour' && !isWorkDay(x.a); }; // jour sans activité (repos ou férié) : pas d'objectif, la ligne passe au-dessus
  var pt = function (k) { return L.map(function (x, i) { return x[k] == null || (k === 'obj' && off(x)) ? null : X(i).toFixed(1) + ',' + Y(x[k]).toFixed(1); }).filter(Boolean); }, real = pt('real'), n = Math.max(1, Math.ceil(L.length / 5)), e = real.length ? real[real.length - 1].split(',') : null;
  OBC = { x: L.map(function (_, i) { return X(i); }), W: W, y: L.map(function (x) { return x.real == null ? null : Y(x.real); }), txt: L.map(function (x) { return name(x) + ' : réalisé ' + (x.real == null ? 'à venir' : obV(x.real, r.unit)) + (!r.obj ? '' : off(x) ? ' · jour sans objectif' : ' · objectif ' + obV(x.obj, r.unit)); }) };
  return '<div class="xs muted obh">ÉVOLUTION</div><div class="seg mt8">' + steps.map(function (x) { return '<button class="' + (st === x[0] ? 'on' : '') + '" data-a="' + (U.a || 'obset') + '" data-x="st:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="row small mt12" style="gap:16px"><span class="oblg"><i></i>Réalisé</span>' + (r.obj ? '<span class="oblg d"><i></i>Objectif</span>' : '') + '</div><div class="xs" id="obc_t" aria-live="polite" style="min-height:20px;margin-top:4px">' + (real.length ? OBC.txt[real.length - 1] : 'Touchez la courbe pour voir les valeurs') + '</div>' +
    '<svg id="obc" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Évolution : ' + esc(r.label) + '" style="max-width:100%;height:auto;touch-action:pan-y">' +
    [0, 0.5, 1].map(function (f) { return '<line x1="' + l + '" x2="' + (W - 4) + '" y1="' + Y(f * top) + '" y2="' + Y(f * top) + '" stroke="#E4E7E3"/><text x="' + (l - 6) + '" y="' + (Y(f * top) + 4) + '" text-anchor="end" class="obx">' + ax(f * top) + '</text>'; }).join('') +
    L.map(function (x, i) { return i % n ? '' : '<text x="' + X(i) + '" y="' + (H - 5) + '" text-anchor="' + (i ? L.length - i < n / 2 ? 'end' : 'middle' : 'start') + '" class="obx">' + (st === 'jour' || U.per === 'mois' ? new Date(x.a).getUTCDate() : day(x.a)) + '</text>'; }).join('') +
    (r.obj ? '<polyline points="' + pt('obj').join(' ') + '" fill="none" stroke="#8A8F8B" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>' : '') + '<polyline points="' + real.join(' ') + '" fill="none" stroke="#1D1D22" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<line id="obc_l" y1="' + t + '" y2="' + (H - b) + '" stroke="#B5B9B4" visibility="hidden"/>' + (e ? '<circle id="obc_c" cx="' + e[0] + '" cy="' + e[1] + '" r="4.5" fill="#1D1D22" stroke="#fff" stroke-width="2"/>' : '') + '</svg>' +
    '<details class="small mt8"><summary>Voir les chiffres</summary><table class="tbl vt mt8"><tr><th>' + (st === 'semaine' ? 'Semaine' : 'Jour') + '</th><th style="text-align:right">Réalisé</th><th style="text-align:right">Objectif</th></tr>' + L.map(function (x) { return '<tr><td>' + name(x) + '</td><td style="text-align:right">' + (x.real == null ? '—' : obV(x.real, r.unit)) + '</td><td style="text-align:right">' + (r.obj ? obV(x.obj, r.unit) : '—') + '</td></tr>'; }).join('') + '</table></details>';
}
function obPoint(e) { var s = e.target.closest && e.target.closest('#obc'); if (!s || !OBC) return; var b = s.getBoundingClientRect(), x = (e.clientX - b.left) * OBC.W / b.width, i = 0; OBC.x.forEach(function (v, j) { if (Math.abs(v - x) < Math.abs(OBC.x[i] - x)) i = j; });
  $('#obc_t').textContent = OBC.txt[i]; var l = $('#obc_l'), c = $('#obc_c'); l.setAttribute('x1', OBC.x[i]); l.setAttribute('x2', OBC.x[i]); l.setAttribute('visibility', 'visible'); if (c && OBC.y[i] != null) { c.setAttribute('cx', OBC.x[i]); c.setAttribute('cy', OBC.y[i]); } }
document.addEventListener('pointermove', obPoint); document.addEventListener('pointerdown', obPoint);

var obHas = function (id) { return !!goalOf(id, ymOf()); };
var obRow = function (R, k) { return R.rows.find(function (z) { return z.k === k; }) || R.rows[2]; };
/* résumé du mois pour les écrans d'accueil */
function obSummary(id) { var R = goalReport(id, [ymOf()]), L = R.rows.slice(0, 4).filter(function (r) { return r.obj; }); return '<div class="card mt8"><b>Mes performances · ' + ymFull(ymOf()) + '</b><div class="mt12">' + L.map(function (r) { return obLine(r, esc(r.label)); }).join('') + '</div><button class="btn line mt12" data-a="obme">Voir mon tableau de bord</button></div>'; }
/* écran commun à tous les profils */
function mObj() {
  var U = obU(), me = obMe(), T = ROLE() === 'manager' ? [['suivi', 'Suivi'], ['fixer', 'Fixer'], ['split', 'Répartir']] : isStruct() ? [['suivi', 'Suivi'], ['split', 'Répartir mon objectif']] : []; if (!obFind(U.act)) U.act = me; if (!T.some(function (t) { return t[0] === U.m; })) U.m = 'suivi';
  return (T.length ? '<div class="seg mb8">' + T.map(function (x) { return '<button class="' + (U.m === x[0] ? 'on' : '') + '" data-a="obset" data-x="m:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') + (U.m === 'fixer' ? obForm(U) : U.m === 'split' ? obSplit(U) : obSuivi(U));
}
function obIndSel(U) { return obSel('ind', 'Indicateur', [['ca', 'Chiffre d’affaires'], ['visites', 'Visites terrain'], ['nouveaux', 'Nouveaux PDV'], ['packs', 'Ventes, tous produits (packs)'], { g: 'Ventes par produit', l: PRODUCTS.map(function (p) { return ['q:' + p.sku, p.short]; }) }], U.ind); }
/* groupe d'acteurs distincts : total consolidé puis chacun, du plus en retard au plus avancé */
function obGroup(title, ids, U, M, total, whole) { // whole : réalisé de la structure, pour la contribution de chacun
  if (!ids.length) return ''; var G = goalReport(ids, M), g = obRow(G, U.ind), rk = function (r) { return r.ro == null ? 1e9 : r.ro; };
  var L = ids.map(function (id) { return { id: id, r: obRow(goalReport(id, M), U.ind) }; }).sort(function (a, b) { return rk(a.r) - rk(b.r) || a.r.gap - b.r.gap; });
  return '<div class="sec-t">' + title + '</div><div class="card">' + (ids.length > 1 ? '<div class="obs">' + obLine(g, total || 'Total consolidé', obPart(g, G)) + '</div>' : '') +
    L.map(function (z) { var a = obFind(z.id); return obLine(z.r, esc(a ? a.name : z.id), (a ? esc(a.kind) : '') + (whole ? ' · contribution ' + obPct(Math.round(z.r.real / whole * 1000) / 10) : ''), 'data-a="obact" data-x="' + esc(z.id) + '"'); }).join('') + '</div>';
}
/* acteurs sous 95 % : à traiter en priorité */
function obLate(ids, U, M) {
  var L = ids.map(function (id) { return { id: id, r: obRow(goalReport(id, M), U.ind) }; }), W = L.filter(function (z) { return z.r.ro != null; }), B = W.filter(function (z) { return z.r.ro < 95; }).sort(function (a, b) { return a.r.ro - b.r.ro; });
  if (!W.length) return ''; if (!B.length) return '<div class="card flat small">' + obDot(100) + ' Aucune contre-performance sur cet indicateur.</div>';
  return '<div class="card flat" style="border-color:#E3B4AE"><b>' + obDot(0) + ' En contre-performance : ' + B.length + ' sur ' + W.length + '</b><div class="xs muted">R/O inférieur à 95 %, du plus en retard au moins en retard</div>' + B.slice(0, 8).map(function (z) { var a = obFind(z.id) || {}, late = '−' + obV(Math.abs(z.r.gap), z.r.unit);
    return '<div class="obl" data-a="obact" data-x="' + esc(z.id) + '"><div><b>' + esc(a.name) + ' ›</b><div class="xs muted">' + esc(a.kind || '') + '</div><div class="xs muted">' + (z.r.over ? 'Écart final ' + late : 'Retard ' + late + ' · il faut ' + obV(z.r.needDay, z.r.unit) + ' par jour (fait ' + obV(z.r.realDay, z.r.unit) + ')') + '</div></div><b style="white-space:nowrap">' + obPct(z.r.ro) + '</b></div>'; }).join('') + (B.length > 8 ? '<div class="xs muted mt8">et ' + (B.length - 8) + ' autre(s), dans les listes ci-dessous</div>' : '') + '</div>';
}
function obSuivi(U) {
  var M = goalMonths(U.per, U.ym), me = obMe(), a = obFind(U.act), top = '<div class="card">' + obPeriod(U) + obActSel(U.act, me ? '' : 'Tout le réseau') + obIndSel(U) + '</div>', ids = function (L) { return L.map(function (x) { return x.id; }); };
  if (!a) { var G = obActors(); return top + obLate(ids(G[1][1]).concat(ids(G[2][1])), U, M) + obGroup('Commerciaux BBL', ids(G[0][1]), U, M) + obGroup('Partenaires', ids(G[1][1]), U, M) + obGroup('Distributeurs', ids(G[2][1]), U, M) +
    '<p class="xs muted">Touchez un acteur pour ouvrir son tableau de bord et voir ses propres rattachements. Les ventes des partenaires et distributeurs sont déjà comprises dans celles de leur commercial BBL : n’additionnez pas les trois totaux.</p>'; }
  var R = goalReport(a.id, M), r = obRow(R, U.ind), K = goalKids(a.id), seen = function (id) { return !!obFind(id); }, orgs = K.orgs.filter(seen), team = K.team.filter(seen), isOrg = !!org(a.id), cdi = (user(a.id) || {}).role === 'CDI', sub = [], n = 0;
  orgs.forEach(function (o) { sub = sub.concat(goalKids(o).team.filter(seen)); });
  var line = function (x) { return obLine(x, esc(x.label), '', 'data-a="obset" data-x="ind:' + x.k + '"'); }, prod = R.rows.slice(4).filter(function (x) { return x.obj || x.real; });
  var h = top + '<div class="sec-t">' + esc(a.name) + ' · ' + obPer(U) + '</div>' + (R.fixed ? '' : '<div class="note mb8">Aucun objectif fixé pour cette période : seul le réalisé est affiché.</div>') + obFull(r, R, a.id, M, U);
  if (orgs.length || team.length) h += obLate(orgs.concat(team, sub), U, M);
  if (orgs.length) h += obGroup('Partenaires et distributeurs rattachés', orgs, U, M);
  if (isOrg && U.per === 'mois' && (isStruct() || ROLE() === 'manager')) { var sp = goalSplitOf(a.id, U.ym).st; if (sp) h += '<div class="card flat row between" style="gap:8px"><b class="small">Répartition entre ses commerciaux</b><button class="chip ' + SP_ST[sp][1] + '" data-a="spgo" data-x="' + a.id + '|' + U.ym + '">' + SP_ST[sp][0] + ' ›</button></div>'; }
  h += obGroup('Commerciaux rattachés', team, U, M, '', r.real);
  if (team.length && r.real && U.ind !== 'nouveaux' && U.ind !== 'visites') { n = r.real - goalReport(team, M).rows.filter(function (x) { return x.k === U.ind; }).reduce(function (t, x) { return t + (x.actors === team.length && x.months === r.months ? x.real : NaN); }, 0); if (n > 0) h += '<p class="xs muted">Vendu en dehors de ces commerciaux : ' + obV(n, r.unit) + '. C’est compris dans son total.</p>'; }
  h += '<div class="sec-t">Tous les indicateurs</div><div class="card">' + R.rows.slice(0, 4).map(line).join('') + '</div>' + (prod.length ? '<div class="sec-t">Par produit</div><div class="card">' + prod.map(line).join('') + '</div>' : '');
  return h + (obCanSet(a.id) ? '<button class="btn line" data-a="obset" data-x="m:fixer">Modifier ses objectifs</button>' : cdi && (isStruct() || ROLE() === 'manager') ? '<button class="btn line" data-a="spgo" data-x="' + user(a.id).org + '|' + (U.per === 'mois' ? U.ym : ymOf()) + '">Répartition de sa structure</button>' : '') + '<p class="xs muted mt8">' + (isOrg ? 'Le réalisé de la structure comprend celui de ses commerciaux : il n’est compté qu’une fois.' : user(a.id) && user(a.id).role === 'COM' ? 'Ventes et nouveaux PDV : tout le portefeuille du commercial, structures comprises, comptés une seule fois. Visites : les siennes.' : 'Visites, ventes et nouveaux PDV faits par ce commercial.') + ' Un nouveau PDV compte s’il a été créé dans la période et a déjà acheté.</p>';
}
/* saisie en cours, gardée quand l'écran se redessine ; abandonnée si l'acteur ou la période change */
function obDraft(U, M) { var key = U.act + '|' + M.join(); if (!UI.obf || UI.obf.key !== key) { var g = M.map(function (m) { return goalOf(U.act, m); }).filter(Boolean)[0]; UI.obf = obFill(key, g); } return UI.obf; }
function obFill(key, g) { return { key: key, visites: g ? g.visites : 0, nouveaux: g ? g.nouveaux : 0, qty: Object.assign({}, g ? g.qty : {}) }; }
var obKnown = function (qty) { var q = {}; PRODUCTS.forEach(function (p) { if (qty[p.sku]) q[p.sku] = qty[p.sku]; }); return q; };
var obTarget = function (U) { return U.per === 'mois' ? [U.ym] : goalMonths(U.per, U.ym).filter(function (m) { return m >= ymOf(); }); };
var obPrev = function (id, ym) { return Object.keys((S.targets[id] || {}).m || {}).filter(function (m) { return m < ym; }).sort().pop(); };
function obForm(U) {
  var all = goalMonths(U.per, U.ym), M = obTarget(U), a = obCanSet(U.act) && obFind(U.act), h = '<div class="card">' + obActSel(a ? U.act : '', '— choisir —', obCanSet) + '<div class="mt12">' + obPeriod(U) + '</div></div>';
  if (!a) return h + '<div class="note">Choisissez l’acteur, puis la période.</div>' + obDays();
  if (all.length > 1) h += '<div class="card"><b class="small">' + obPer(U) + ', mois par mois</b><table class="tbl vt mt8"><tr><th>Mois</th><th style="text-align:right">Visites</th><th style="text-align:right">PDV</th><th style="text-align:right">CA prévu</th></tr>' +
    all.map(function (m) { var g = goalOf(a.id, m); return '<tr data-a="obmonth" data-x="' + m + '" style="cursor:pointer"><td><b>' + ymName(m) + '</b> ›</td>' + (g ? '<td style="text-align:right">' + g.visites + '</td><td style="text-align:right">' + g.nouveaux + '</td><td style="text-align:right">' + fmtN(g.ca) + '</td>' : '<td colspan="3" class="muted" style="text-align:right">non fixé</td>') + '</tr>'; }).join('') + '</table></div>';
  if (!M.length) return h + '<div class="note">Cette période est passée. Touchez un mois du tableau pour le consulter ou le corriger.</div>';
  var D = obDraft(U, M), gs = M.map(function (m) { return goalOf(a.id, m); }), same = function (x, y) { return JSON.stringify([x.visites, x.nouveaux, x.qty]) === JSON.stringify([y.visites, y.nouveaux, y.qty]); }, set = gs.filter(Boolean), pv = obPrev(a.id, M[0]);
  var num = function (id, label, v) { return '<div class="obi"><label for="' + id + '">' + label + '</label><input class="inp" id="' + id + '" data-obi="1" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0" value="' + (v || '') + '"></div>'; };
  var px = obPx(a.id, M[0]), ca = goalCa(obKnown(D.qty), px);
  h += '<div class="note g mb8">Objectifs <b>par mois</b> de <b>' + esc(a.name) + '</b> pour : <b>' + M.map(ymName).join(', ') + ' ' + U.ym.slice(0, 4) + '</b>.' + (M.length < all.length ? ' Les mois passés ne sont pas modifiés.' : '') + (set.length && set.length < M.length || set.some(function (g) { return !same(g, set[0]); }) ? ' Ces mois n’ont pas tous les mêmes objectifs : enregistrer les remplacera.' : '') + '</div>';
  if (pv && !set.length) h += '<button class="btn line mb8" data-a="obcopy" data-x="' + pv + '">Reprendre ceux de ' + ymFull(pv).toLowerCase() + '</button>';
  h += '<div class="card"><b>Terrain</b>' + num('ob_v', 'Visites terrain par mois', D.visites) + num('ob_n', 'Nouveaux PDV à recruter par mois', D.nouveaux) + '</div>' +
    '<div class="card"><b>Ventes par produit</b><div class="xs muted">Quantité par mois, en packs</div>' + PRODUCTS.map(function (p) { return num('ob_q_' + p.sku, esc(p.short) + '<span class="xs muted">' + fmt(px[p.sku]) + ' / pack</span><span class="xs" id="ob_s_' + p.sku + '">' + obSub(p, D, px) + '</span>', D.qty[p.sku]); }).join('') + '</div>' +
    '<div class="kpi dk"><div class="l">CA PRÉVISIONNEL PAR MOIS</div><div class="v" id="ob_ca">' + fmt(ca) + '</div><div class="xs" style="color:#C9C6BE">Calculé : quantités × ' + (org(a.id) ? 'prix conventionnels de la structure' : 'prix du catalogue') + (M.length > 1 ? '<br>Total pour ' + M.length + ' mois : <span id="ob_cat">' + fmt(ca * M.length) + '</span>' : '') + '</div></div>';
  var last = set.length ? set[0] : null;
  return h + '<button class="btn gold mt12" data-a="obsave">Enregistrer les objectifs</button>' + (last ? '<p class="xs muted mt8">Dernier enregistrement : ' + dt(last.at) + ' · ' + esc(last.by || '') + (last.ca !== goalCa(last.qty, px) ? ' · CA enregistré ' + fmt(last.ca) + ' (les prix ont changé depuis)' : '') + '</p>' : '') + obDays();
}
/* jours d'activité servant au prorata (DCM) */
function obDays() { if (ROLE() !== 'manager') return ''; var w = workDays(); return '<div class="card mt12"><b class="small">Jours d’activité</b><div class="xs muted">Ils servent à répartir tous les objectifs par jour et par semaine.</div><div class="row mt8" style="gap:6px;flex-wrap:wrap">' + [1, 2, 3, 4, 5, 6, 0].map(function (d) { var on = w.indexOf(d) >= 0; return '<button class="chip ' + (on ? 'g' : 'n') + '" aria-pressed="' + on + '" data-a="obday" data-x="' + d + '">' + ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][d] + '</button>'; }).join('') + '</div></div>' + obHol(); }
/* jours fériés ou chômés : retirés du calcul des objectifs par jour */
function obHol() { var y = obU().ym.slice(0, 4), H = (S.params.holidays || []).filter(function (d) { return d.slice(0, 4) === y; }), miss = fixedHolidays(+y).filter(function (d) { return H.indexOf(d) < 0; }).length;
  return '<div class="card"><b class="small">Jours fériés et chômés ' + y + '</b><div class="xs muted">Aucun objectif n’est attendu ces jours-là.</div><div class="row wrap mt8" style="gap:6px">' + (H.map(function (d) { return '<button class="chip y" data-a="obhol" data-x="' + d + '" aria-label="Retirer le ' + d + '">' + new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'UTC' }) + ' ✕</button>'; }).join('') || '<span class="small muted">Aucun pour l’instant.</span>') + '</div>' +
    (miss ? '<button class="btn line mt12" data-a="obholfix" data-x="' + y + '">Ajouter les jours fériés légaux de ' + y + '</button><p class="xs muted mt8">Fêtes musulmanes non comprises (dates variables) : ajoutez-les ci-dessous.</p>' : '') + '<div class="row mt12" style="gap:8px"><input type="date" class="inp" id="ob_hd" aria-label="Jour à ajouter" style="flex:1"><button class="btn sm" style="width:auto" data-a="obholadd">Ajouter</button></div></div>'; }
var obSub = function (p, D, px) { return D.qty[p.sku] ? '= ' + fmt(D.qty[p.sku] * px[p.sku]) : ''; };
document.addEventListener('input', function (e) {
  var el = e.target, D = UI.obf; if (!el.dataset || !el.dataset.obi || !D) return; var px = obPx(obU().act, obTarget(obU())[0]); var v = parseInt(el.value.replace(/\D/g, ''), 10) || 0; el.value = v || '';
  if (el.id === 'ob_v') D.visites = v; else if (el.id === 'ob_n') D.nouveaux = v; else { var p = P(el.id.slice(5)); D.qty[p.sku] = v; $('#ob_s_' + p.sku).textContent = obSub(p, D, px); }
  var ca = goalCa(obKnown(D.qty), px), t = $('#ob_cat'); $('#ob_ca').textContent = fmt(ca); if (t) t.textContent = fmt(ca * obTarget(obU()).length);
});
document.addEventListener('change', function (e) {
  var k = e.target.dataset && e.target.dataset.ob; if (!k) return; var U = Object.assign({}, obU()), v = e.target.value;
  if (k === 'mm') U.ym = U.ym.slice(0, 5) + v; else if (k === 'yy') U.ym = v + U.ym.slice(4); else U[k] = v; UI.ob = U; render();
});
Object.assign(A, {
  obset: function (x) { var i = x.indexOf(':'), p = [x.slice(0, i), x.slice(i + 1)], U = Object.assign({}, obU()); U[p[0]] = p[1]; UI.ob = U; if (p[0] !== 'st') window.scrollTo(0, 0); },
  obact: function (x) { UI.ob = Object.assign({}, obU(), { act: x }); window.scrollTo(0, 0); },
  obmonth: function (x) { UI.ob = Object.assign({}, obU(), { per: 'mois', ym: x }); window.scrollTo(0, 0); },
  obgo: function (x) { UI.ob = Object.assign({}, obU(), { m: 'fixer', act: x || '' }); obTab(); closeSheet(); window.scrollTo(0, 0); },
  obme: function () { UI.ob = Object.assign({}, obU(), { m: 'suivi', act: obMe(), per: 'mois', ym: ymOf() }); obTab(); window.scrollTo(0, 0); },
  obhol: function (x) { return run('holidaysSave', { days: (S.params.holidays || []).filter(function (d) { return d !== x; }) }, { close: false }); },
  obholfix: function (y) { return run('holidaysSave', { days: (S.params.holidays || []).concat(fixedHolidays(+y)) }, { close: false }); },
  obholadd: function () { var d = val('ob_hd'); if (!d) return toast('Choisissez un jour'); return run('holidaysSave', { days: (S.params.holidays || []).concat([d]) }, { close: false }); },
  obday: function (x) { var w = workDays().slice(), i = w.indexOf(+x); if (i < 0) w.push(+x); else w.splice(i, 1); return run('workDaysSave', { days: w }, { close: false }); },
  obcopy: function (x) { UI.obf = obFill(UI.obf.key, goalOf(obU().act, x)); },
  obsave: async function () { var U = obU(), D = UI.obf; if (await run('goalSet', { id: U.act, months: obTarget(U), visites: D.visites, nouveaux: D.nouveaux, qty: obKnown(D.qty) }, { close: false })) { UI.obf = null; render(); } }
});
