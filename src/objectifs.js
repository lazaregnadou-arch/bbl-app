/* ============ Objectifs mensuels : suivi et saisie par le DCM ============
   Deux vues : « Suivi » (tous les acteurs pour un indicateur, puis le détail d'un acteur) et « Fixer les objectifs » (un acteur, une période).
   Les calculs (réalisé, R/O, reste, moyennes, CA prévisionnel) sont dans le moteur : goalReport, goalCa. */
var OB_PER = [['mois', 'Mois'], ['trimestre', 'Trimestre'], ['annee', 'Année']];
var obU = function () { return UI.ob || (UI.ob = { m: 'suivi', per: 'mois', ym: ymOf(), act: '', ind: 'ca' }); };
var ymName = function (ym) { var s = new Date(ym + '-01T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1); };
var ymFull = function (ym) { return ymName(ym) + ' ' + ym.slice(0, 4); };
var obPer = function (U) { return U.per === 'annee' ? 'Année ' + U.ym.slice(0, 4) : U.per === 'trimestre' ? 'T' + Math.ceil(+U.ym.slice(5) / 3) + ' ' + U.ym.slice(0, 4) : ymFull(U.ym); };
var n1 = function (n) { if (n > 0 && n < 1) return String(Math.max(0.01, Math.round(n * 100) / 100)).replace('.', ','); var r = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10; return fmtN(Math.floor(r)) + (r % 1 ? ',' + Math.round(r % 1 * 10) : ''); };
var obV = function (n, unit) { return unit === 'F' ? fmtN(n) + ' F' : n1(n) + (unit ? ' ' + unit : ''); };
function obActors() { var o = function (t) { return ACTORS().filter(function (x) { return x.type === t; }); }; return [['Commerciaux BBL', COMS(), 'Commercial BBL'], ['Partenaires', o('Partenaire'), 'Partenaire'], ['Distributeurs', o('Distributeur'), 'Distributeur']]; }
function obFind(id) { var r = null; obActors().forEach(function (g) { g[1].forEach(function (x) { if (x.id === id) r = { id: id, name: x.name, kind: g[2] }; }); }); return r; }
/* liste de choix ; k : réglage modifié dans UI.ob */
function obSel(k, label, opts, cur) { return '<div><label class="f" for="ob_' + k + '">' + label + '</label><select class="inp" id="ob_' + k + '" data-ob="' + k + '">' + opts.map(function (o) { return o.g ? '<optgroup label="' + o.g + '">' + o.l.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</optgroup>' : '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>'; }
function obActSel(U, empty) { return obSel('act', 'Acteur', [['', empty]].concat(obActors().filter(function (g) { return g[1].length; }).map(function (g) { return { g: g[0], l: g[1].map(function (x) { return [x.id, x.name]; }) }; })), U.act); }
function obPeriod(U) {
  var y = U.ym.slice(0, 4), cy = +ymOf().slice(0, 4), ys = [cy - 1, cy, cy + 1].map(function (x) { return [String(x), String(x)]; }), q = Math.floor((+U.ym.slice(5) - 1) / 3);
  var first = U.per === 'mois' ? obSel('mm', 'Mois', goalMonths('annee', U.ym).map(function (m) { return [m.slice(5), ymName(m)]; }), U.ym.slice(5))
    : U.per === 'trimestre' ? obSel('mm', 'Trimestre', [0, 1, 2, 3].map(function (i) { return [String(i * 3 + 1).padStart(2, '0'), ['Janv. à mars', 'Avril à juin', 'Juil. à sept.', 'Oct. à déc.'][i]]; }), String(q * 3 + 1).padStart(2, '0')) : '';
  return '<div class="seg">' + OB_PER.map(function (p) { return '<button class="' + (U.per === p[0] ? 'on' : '') + '" data-a="obset" data-x="per:' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' + (first ? '<div class="grid2">' : '') + first + obSel('yy', 'Année', ys, y) + (first ? '</div>' : '');
}
/* rythme : moyenne journalière réalisée comparée à la moyenne nécessaire */
function obPace(r, done) { if (!r.obj) return ['Objectif non fixé', 'n', '#9a9a9a']; if (r.real >= r.obj) return ['Atteint', 'ok', '#2E7D4F']; if (!done) return ['À venir', 'n', '#9a9a9a'];
  var k = r.realDay / r.objDay; return k >= 1 ? ['Dans le rythme', 'ok', '#2E7D4F'] : k >= 0.8 ? ['Léger retard', 'y', '#E59A12'] : ['En retard', 'r', '#B83227']; }
/* les six mesures d'un indicateur */
function obBlock(r, R, title, sub, attr) {
  var p = obPace(r, R.done), c = function (l, v) { return '<div><div class="xs muted">' + l + '</div><b>' + v + '</b></div>'; }, no = '—';
  return '<div class="obk"' + (attr || '') + '><div class="row between"><div><b>' + title + '</b>' + (sub ? '<div class="xs muted">' + sub + '</div>' : '') + '</div><span class="chip ' + p[1] + '" style="white-space:nowrap">' + p[0] + '</span></div>' +
    '<div class="row mt8" style="gap:10px"><div class="bar" style="flex:1"><i style="width:' + Math.min(100, r.ro || 0) + '%;background:' + p[2] + '"></i></div><b style="white-space:nowrap">' + (r.ro == null ? 'R/O —' : 'R/O ' + String(r.ro).replace('.', ',') + ' %') + '</b></div>' +
    '<div class="obg">' + c('Objectif', r.obj ? obV(r.obj, r.unit) : no) + c('Réalisé à date', obV(r.real, r.unit)) + c('Reste à faire', r.obj ? obV(r.left, r.unit) : no) + c('Objectif / jour', r.obj ? obV(r.objDay, r.unit) : no) + c('Réalisé / jour', R.done ? obV(r.realDay, r.unit) : no) + '</div></div>';
}
function obNote(R) { return R.fixed && R.fixed < R.months ? '<div class="note mb8">' + R.fixed + ' mois sur ' + R.months + ' ont des objectifs : seuls ces mois sont comptés, en objectif comme en réalisé.</div>' : ''; }
/* détail d'un acteur (DCM, et l'acteur lui-même dans son espace) */
function obDetail(id, months) {
  var R = goalReport(id, months), P0 = R.rows.slice(4).filter(function (r) { return r.obj || r.real; });
  return obNote(R) + '<div class="card">' + R.rows.slice(0, 4).map(function (r) { return obBlock(r, R, r.label); }).join('') + '</div>' +
    (P0.length ? '<div class="sec-t">Ventes par produit</div><div class="card">' + P0.map(function (r) { return obBlock(r, R, esc(r.label)); }).join('') + '</div>' : '') +
    '<p class="xs muted">Jour ' + R.done + ' sur ' + R.days + '. Les moyennes par jour sont en jours calendaires. ' + (org(id) ? 'Réalisé de la structure : visites de son équipe, ses PDV et ses ventes.' : 'Réalisé du commercial : ses visites, les PDV et les ventes de son portefeuille, y compris celles de ses structures.') + ' Un nouveau PDV compte s’il a été créé dans la période et a déjà acheté.</p>';
}
var obHas = function (id) { return !!goalOf(id, ymOf()); };
function mObj() {
  var U = obU(); if (U.act && !obFind(U.act)) U.act = ''; var seg = '<div class="seg mb8">' + [['suivi', 'Suivi'], ['fixer', 'Fixer les objectifs']].map(function (x) { return '<button class="' + (U.m === x[0] ? 'on' : '') + '" data-a="obset" data-x="m:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  return seg + (U.m === 'fixer' ? obForm(U) : obSuivi(U));
}
function obSuivi(U) {
  var M = goalMonths(U.per, U.ym), top = '<div class="card">' + obPeriod(U) + obActSel(U, 'Tous les acteurs'), a = U.act && obFind(U.act);
  if (a) return top + '</div><div class="sec-t">' + esc(a.name) + ' · ' + obPer(U) + '</div>' + obDetail(a.id, M) + '<button class="btn line" data-a="obset" data-x="m:fixer">Modifier ses objectifs</button>';
  var prod = PRODUCTS.map(function (p) { return ['q:' + p.sku, p.short]; });
  top += obSel('ind', 'Indicateur', [['ca', 'Chiffre d’affaires'], ['visites', 'Visites terrain'], ['nouveaux', 'Nouveaux PDV'], ['packs', 'Ventes, tous produits (packs)'], { g: 'Ventes par produit', l: prod }], U.ind) + '</div>';
  return top + obActors().map(function (g) {
    var L = g[1].map(function (x) { var R = goalReport(x.id, M); return { x: x, R: R, r: R.rows.find(function (z) { return z.k === U.ind; }) || R.rows[2] }; }).sort(function (p, q) { return (q.r.ro == null ? -1 : q.r.ro) - (p.r.ro == null ? -1 : p.r.ro); });
    return L.length ? '<div class="sec-t">' + g[0] + '</div><div class="card">' + L.map(function (z) { return obBlock(z.r, z.R, esc(z.x.name) + ' ›', z.R.fixed && z.R.fixed < z.R.months ? z.R.fixed + ' mois sur ' + z.R.months + ' avec objectifs' : '', ' data-a="obact" data-x="' + esc(z.x.id) + '" style="cursor:pointer"'); }).join('') + '</div>' : ''; }).join('') + '<p class="xs muted">Touchez un acteur pour voir tous ses indicateurs.</p>';
}
/* saisie en cours, gardée quand l'écran se redessine ; abandonnée si l'acteur ou la période change */
function obDraft(U, M) { var key = U.act + '|' + M.join(); if (!UI.obf || UI.obf.key !== key) { var g = M.map(function (m) { return goalOf(U.act, m); }).filter(Boolean)[0]; UI.obf = obFill(key, g); } return UI.obf; }
function obFill(key, g) { return { key: key, visites: g ? g.visites : 0, nouveaux: g ? g.nouveaux : 0, qty: Object.assign({}, g ? g.qty : {}) }; }
var obKnown = function (qty) { var q = {}; PRODUCTS.forEach(function (p) { if (qty[p.sku]) q[p.sku] = qty[p.sku]; }); return q; };
var obTarget = function (U) { return U.per === 'mois' ? [U.ym] : goalMonths(U.per, U.ym).filter(function (m) { return m >= ymOf(); }); };
var obPrev = function (id, ym) { return Object.keys((S.targets[id] || {}).m || {}).filter(function (m) { return m < ym; }).sort().pop(); };
function obForm(U) {
  var all = goalMonths(U.per, U.ym), M = obTarget(U), a = U.act && obFind(U.act), h = '<div class="card">' + obActSel(U, '— choisir —') + '<div class="mt12">' + obPeriod(U) + '</div></div>';
  if (!a) return h + '<div class="note">Choisissez l’acteur, puis la période.</div>';
  if (all.length > 1) h += '<div class="card"><b class="small">' + obPer(U) + ', mois par mois</b><table class="tbl vt mt8"><tr><th>Mois</th><th style="text-align:right">Visites</th><th style="text-align:right">PDV</th><th style="text-align:right">CA prévu</th></tr>' +
    all.map(function (m) { var g = goalOf(a.id, m); return '<tr data-a="obmonth" data-x="' + m + '" style="cursor:pointer"><td><b>' + ymName(m) + '</b> ›</td>' + (g ? '<td style="text-align:right">' + g.visites + '</td><td style="text-align:right">' + g.nouveaux + '</td><td style="text-align:right">' + fmtN(g.ca) + '</td>' : '<td colspan="3" class="muted" style="text-align:right">non fixé</td>') + '</tr>'; }).join('') + '</table></div>';
  if (!M.length) return h + '<div class="note">Cette période est passée. Touchez un mois du tableau pour le consulter ou le corriger.</div>';
  var D = obDraft(U, M), gs = M.map(function (m) { return goalOf(a.id, m); }), same = function (x, y) { return JSON.stringify([x.visites, x.nouveaux, x.qty]) === JSON.stringify([y.visites, y.nouveaux, y.qty]); }, set = gs.filter(Boolean), pv = obPrev(a.id, M[0]);
  var num = function (id, label, v) { return '<div class="obi"><label for="' + id + '">' + label + '</label><input class="inp" id="' + id + '" data-obi="1" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0" value="' + (v || '') + '"></div>'; };
  h += '<div class="note g mb8">Objectifs <b>par mois</b> de <b>' + esc(a.name) + '</b> pour : <b>' + M.map(ymName).join(', ') + ' ' + U.ym.slice(0, 4) + '</b>.' + (M.length < all.length ? ' Les mois passés ne sont pas modifiés.' : '') + (set.length && set.length < M.length || set.some(function (g) { return !same(g, set[0]); }) ? ' Ces mois n’ont pas tous les mêmes objectifs : enregistrer les remplacera.' : '') + '</div>';
  if (pv && !set.length) h += '<button class="btn line mb8" data-a="obcopy" data-x="' + pv + '">Reprendre ceux de ' + ymFull(pv).toLowerCase() + '</button>';
  h += '<div class="card"><b>Terrain</b>' + num('ob_v', 'Visites terrain par mois', D.visites) + num('ob_n', 'Nouveaux PDV à recruter par mois', D.nouveaux) + '</div>' +
    '<div class="card"><b>Ventes par produit</b><div class="xs muted">Quantité par mois, en packs</div>' + PRODUCTS.map(function (p) { return num('ob_q_' + p.sku, esc(p.short) + '<span class="xs muted">' + fmt(p.pv) + ' / pack</span><span class="xs" id="ob_s_' + p.sku + '">' + obSub(p, D) + '</span>', D.qty[p.sku]); }).join('') + '</div>' +
    '<div class="kpi dk"><div class="l">CA PRÉVISIONNEL PAR MOIS</div><div class="v" id="ob_ca">' + fmt(goalCa(obKnown(D.qty))) + '</div><div class="xs" style="color:#C9C6BE">Calculé : quantités × prix conseillés du catalogue' + (M.length > 1 ? '<br>Total pour ' + M.length + ' mois : <span id="ob_cat">' + fmt(goalCa(obKnown(D.qty)) * M.length) + '</span>' : '') + '</div></div>';
  var last = set.length ? set[0] : null;
  return h + '<button class="btn gold mt12" data-a="obsave">Enregistrer les objectifs</button>' + (last ? '<p class="xs muted mt8">Dernier enregistrement : ' + dt(last.at) + ' · ' + esc(last.by || '') + (last.ca !== goalCa(last.qty) ? ' · CA enregistré ' + fmt(last.ca) + ' (les prix du catalogue ont changé depuis)' : '') + '</p>' : '');
}
var obSub = function (p, D) { return D.qty[p.sku] ? '= ' + fmt(D.qty[p.sku] * p.pv) : ''; };
document.addEventListener('input', function (e) {
  var el = e.target, D = UI.obf; if (!el.dataset || !el.dataset.obi || !D) return; var v = parseInt(el.value.replace(/\D/g, ''), 10) || 0; el.value = v || '';
  if (el.id === 'ob_v') D.visites = v; else if (el.id === 'ob_n') D.nouveaux = v; else { var p = P(el.id.slice(5)); D.qty[p.sku] = v; $('#ob_s_' + p.sku).textContent = obSub(p, D); }
  var ca = goalCa(obKnown(D.qty)), t = $('#ob_cat'); $('#ob_ca').textContent = fmt(ca); if (t) t.textContent = fmt(ca * obTarget(obU()).length);
});
document.addEventListener('change', function (e) {
  var k = e.target.dataset && e.target.dataset.ob; if (!k) return; var U = Object.assign({}, obU()), v = e.target.value;
  if (k === 'mm') U.ym = U.ym.slice(0, 5) + v; else if (k === 'yy') U.ym = v + U.ym.slice(4); else U[k] = v; UI.ob = U; render();
});
Object.assign(A, {
  obset: function (x) { var p = x.split(':'), U = Object.assign({}, obU()); U[p[0]] = p[1]; UI.ob = U; window.scrollTo(0, 0); },
  obact: function (x) { UI.ob = Object.assign({}, obU(), { act: x }); window.scrollTo(0, 0); },
  obmonth: function (x) { UI.ob = Object.assign({}, obU(), { per: 'mois', ym: x }); window.scrollTo(0, 0); },
  obgo: function (x) { UI.ob = Object.assign({}, obU(), { m: 'fixer', act: x || '' }); UI.mgr = 'obj'; closeSheet(); window.scrollTo(0, 0); },
  obcopy: function (x) { UI.obf = obFill(UI.obf.key, goalOf(obU().act, x)); },
  obsave: async function () { var U = obU(), D = UI.obf; if (await run('goalSet', { id: U.act, months: obTarget(U), visites: D.visites, nouveaux: D.nouveaux, qty: obKnown(D.qty) }, { close: false })) { UI.obf = null; render(); } }
});
