/* ============ Cartographie de pilotage : filtres, couverture, positions à corriger, développement du réseau ============ */

/* ---------- PDV créés sans réseau : visibles tout de suite, la visite continue dessus ----------
   Reconstruits depuis la file d'envoi (ils survivent donc à un redémarrage) et retirés avant chaque mise à jour reçue du serveur. */
var newPdvId = function () { return 'pdvt' + (Date.now().toString(36) + Math.random().toString(36).slice(2) + '00000000').slice(0, 18); };
function dropTmpPdvs() { if (S && S.pdvs && S.pdvs.some(function (p) { return p.tmp; })) S.pdvs = S.pdvs.filter(function (p) { return !p.tmp; }); }
function addTmpPdvs() {
  if (!S || !S.pdvs || !S.session || MODE !== 'server') return; dropTmpPdvs(); var a = act7();
  SV.outbox.forEach(function (q) {
    var p = q.payload; if (q.cmd !== 'pdvCreate' || !p.id || pdv(p.id)) return; var o = a.role === 'commercial' ? org(p.org) : orgOfActor(a), ok = p.lat != null && p.acc <= 50; if (!o) return;
    S.pdvs.push({ id: p.id, tmp: true, code: 'en attente d’envoi', name: p.name, type: p.type, city: cityName(p.city) || 'Abidjan', commune: p.commune, org: o.id, com: a.role === 'commercial' ? a.ref : o.com, lat: ok ? p.lat : null, lng: ok ? p.lng : null, gpsAcc: ok ? p.acc : null, gpsTs: ok ? p.at || p.ts : null, gpsRej: p.lat != null && !ok ? p.acc : null,
      classe: p.classe || 'C', created: p.ts || q.ts, firstSale: null, lastSale: null, lastVisit: null, phone: p.tel || '—', gerant: p.gerant || '', stock: {}, stockAt: null, alc: !!p.alc, photoId: null, phash: p.phash ? [p.phash] : [] });
  });
}

/* ---------- nouveau PDV : ressemblance signalée, jamais bloquante ---------- */
var isDupErr = function (m) { return /^Ce point de vente (existe déjà|semble déjà)/.test(m || ''); };
var npAuto = function () { return ROLE() === 'commercial' || ROLE() === 'cdi'; }; // équipes de terrain : position relevée dès l'ouverture ; une structure peut saisir depuis son bureau, elle touche le bouton
var gpsBad = function (g) { return !!g && !g.err && !g.live && g.acc > 50; };
function npSave(f, sure) {
  var g = f.gps && !f.gps.err ? f.gps : {}, pay = { id: f.id || (f.id = newPdvId()), name: f.name, type: f.type, classe: f.classe, city: f.city, commune: f.commune, tel: f.tel, gerant: f.gerant, org: f.sellOrg || f.org, alc: !!f.alc, lat: g.lat, lng: g.lng, acc: g.acc, at: g.at, confirmNew: !!sure };
  return run('pdvCreate', pay, { onErr: function (m) { if (!isDupErr(m)) return false; f.dups = []; f.dupMsg = m; UI.np = f; sheet(newPdvSheet); return true; } }).then(function (r) {
    if (!r) return; if (f.sellOrg && pdv(r.id || pay.id)) { UI.sell = { pdv: r.id || pay.id, lines: {}, price: {} }; UI.sellq = ''; } UI.np = null; });
}

/* ---------- ville et commune d'un PDV ---------- */
function placeSheet(id) { var p = pdv(id); return '<h3>Corriger le lieu</h3><p class="small muted">' + esc(p.name) + ' · ' + esc(p.code) + '</p>' + cityField('pl_c', 'Ville', p.city) + field('pl_m', 'Commune / quartier', p.commune, ' maxlength="60" list="pl_ms"') + '<datalist id="pl_ms">' + COMMUNES.map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist><button class="btn gold mt12" data-a="pdvplacego" data-x="' + esc(id) + '">Enregistrer</button>'; }

/* ---------- positions à corriger ---------- */
var GPS_ISS = { ville: ['Loin de la ville déclarée', '#B83227', 'r'], imprecis: ['Imprécise', '#E59A12', 'y'], sans: ['Sans position', '#9a9a9a', 'n'] };
function gpsTodo(L) { var o = { ville: 0, imprecis: 1, sans: 2 }; return L.filter(function (p) { return !p.dupOf; }).map(function (p) { var i = gpsIssue(p); return i && { p: p, k: i.k, t: i.t }; }).filter(Boolean).sort(function (a, b) { return o[a.k] - o[b.k] || uname(a.p.com).localeCompare(uname(b.p.com), 'fr') || a.p.name.localeCompare(b.p.name, 'fr'); }); }
function gpsTodoList(T, own) {
  return '<div class="card list">' + (T.map(function (x) { return '<div class="it" data-a="pdv" data-x="' + esc(x.p.id) + '" style="cursor:pointer"><div style="flex:1"><div class="t">' + esc(x.p.name) + '</div><div class="xs muted">' + esc(x.p.commune + ', ' + x.p.city) + (own ? '' : ' · <b>' + esc(uname(x.p.com)) + '</b>') + '</div><div class="xs">' + esc(x.t) + '</div></div><span class="chip ' + GPS_ISS[x.k][2] + '" style="flex-shrink:0">' + GPS_ISS[x.k][0] + '</span></div>'; }).join('') || '<div class="small muted">Toutes les positions sont correctes.</div>') + '</div>';
}
/* commercial BBL : ses propres PDV à relever, repliés par défaut */
function comGpsBox(L) { var T = gpsTodo(L); return T.length ? '<button class="btn line mb8" data-a="gpsmine">' + ic('pin', 16) + ' ' + T.length + ' position(s) GPS à relever ou à corriger ' + (UI.gpsMine ? '▴' : '▾') + '</button>' + (UI.gpsMine ? '<p class="xs muted mb8">La position se fixe à la prochaine visite, ou depuis la fiche du PDV, sur place.</p>' + gpsTodoList(T, true) : '') : ''; }

/* ---------- filtres de la carte ---------- */
var MF_LBL = { reg: 'Région', city: 'Ville', cmn: 'Commune / quartier', pf: 'Zone commerciale', part: 'Partenaire', dist: 'Distributeur', com: 'Commercial BBL', cdi: 'Commercial de structure', type: 'Type de PDV', cls: 'Catégorie de PDV' };
function mfMatch(p, F, skip) {
  var t = function (k, v) { return !F[k] || k === skip || F[k] === v; };
  return t('reg', regionOf(p.city)) && t('city', p.city) && t('cmn', p.commune) && t('pf', (org(p.org) || {}).pf) && (!F.part && !F.dist || skip === 'part' || skip === 'dist' || p.org === F.part || p.org === F.dist) && t('com', p.com) && (!F.cdi || skip === 'cdi' || cdiOf(p) === F.cdi) && t('type', p.type) && t('cls', p.classe);
}
var mfName = function (k, v) { return k === 'part' || k === 'dist' ? shortName(v) : k === 'com' || k === 'cdi' ? uname(v) : k === 'pf' ? pfName(v) || v : v; };
var mfOn = function () { var F = UI.mf || {}; return Object.keys(MF_LBL).filter(function (k) { return F[k]; }); };
function mfSheet() {
  var F = UI.mf || {}, uq = function (L) { return L.filter(function (x, i) { return x && L.indexOf(x) === i; }).sort(function (a, b) { return String(a).localeCompare(b, 'fr'); }).map(function (x) { return [x, x]; }); }, within = function (k) { return S.pdvs.filter(function (p) { return mfMatch(p, { reg: F.reg, city: k === 'cmn' ? F.city : '' }); }); };
  var ids = function (L) { return L.map(function (x) { return [x.id, x.name]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); }); }, by = function (r) { return S.users.filter(function (u) { return u.role === r; }); };
  var O = { reg: uq(S.pdvs.map(function (p) { return regionOf(p.city); })), city: uq(within('city').map(function (p) { return p.city; })), cmn: uq(within('cmn').map(function (p) { return p.commune; })), pf: (S.portfolios || []).map(function (p) { return [p.id, p.name]; }), part: ids(S.orgs.filter(function (o) { return o.type === 'Partenaire'; })), dist: ids(S.orgs.filter(function (o) { return o.type === 'Distributeur'; })), com: ids(by('COM')), cdi: ids(by('CDI')), type: uq(S.pdvs.map(function (p) { return p.type; })), cls: uq(S.pdvs.map(function (p) { return p.classe; })) };
  return '<h3>Filtrer la carte</h3><p class="small muted"><b>' + S.pdvs.filter(function (p) { return mfMatch(p, F); }).length + '</b> PDV sur ' + S.pdvs.length + '</p><div class="grid2">' + Object.keys(MF_LBL).filter(function (k) { return O[k].length || F[k]; }).map(function (k) { return '<div><label class="f" for="mf_' + k + '">' + MF_LBL[k] + '</label><select id="mf_' + k + '" class="inp" data-ch="mf" data-x="' + k + '"><option value="">Tous</option>' + O[k].map(function (x) { return '<option value="' + esc(x[0]) + '"' + (F[k] === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></div>'; }).join('') + '</div>' +
    '<button class="btn gold mt16" data-a="closesheet">Voir la carte</button><button class="btn line mt8" data-a="mfreset">Effacer les filtres</button>';
}
function mfSet(k, v) { var F = UI.mf = Object.assign({}, UI.mf); F[k] = v; if (k === 'reg') { if (v && F.city && regionOf(F.city) !== v) F.city = ''; F.cmn = ''; } if (k === 'city') F.cmn = ''; if (k === 'part' && v) F.dist = ''; if (k === 'dist' && v) F.part = ''; }

/* ---------- couverture ---------- */
var COV = { bonne: ['Bien couverte', '#1E8E4E', '#fff'], faible: ['Peu couverte', '#E59A12', '#fff'], sans: ['Aucun PDV', '#fff', '#B83227'] };
var covNear = function (z) { return z.near ? (z.near.km < 3 ? 'structure sur place : ' : 'la plus proche : ') + shortName(z.near.org) + ' (' + z.near.city + (z.near.km < 3 ? '' : ', à ' + z.near.km + ' km') + ')' : 'aucune structure BBL'; };
/* zones vides ajoutées seulement si aucun filtre ne réduit le réseau (hors région et ville) */
function covData(list) { var F = UI.mf || {}, all = !mfOn().some(function (k) { return k !== 'reg' && k !== 'city'; }); return mapCoverage(list, S.visits, now(), all).filter(function (z) { return (!F.reg || z.region === F.reg) && (!F.city || z.city === F.city); }); }
function covView(list) {
  var Z = covData(list), n = function (l) { return Z.filter(function (z) { return z.level === l; }); }, E_ = n('sans'), W = n('faible'), G = n('bonne');
  var row = function (z) { return '<div class="it" data-a="covzone" data-x="' + esc(z.name) + '" style="cursor:pointer"><div style="flex:1"><div class="t">' + esc(z.name) + '</div><div class="xs muted">' + esc(z.region) + ' · ' + (z.pdvs ? z.pdvs + ' PDV · ' + z.actifs + ' actif(s) · ' + z.visited + ' visité(s)' : esc(covNear(z))) + '</div></div>' + (z.pdvs ? '<b class="small">' + obPct(z.rate) + '</b>' : '<span class="chip r" style="flex-shrink:0">à prospecter</span>') + '</div>'; };
  var sec = function (t, L, no) { return '<div class="sec-t">' + t + ' (' + L.length + ')</div><div class="card list">' + (L.map(row).join('') || '<div class="small muted">' + no + '</div>') + '</div>'; };
  return osmMap({ key: 'ci', filtre: 'couv|' + JSON.stringify(UI.mf || {}), label: 'Carte de la couverture du réseau', points: Z.slice().reverse().filter(function (z) { return z.ll; }).map(function (z) { return { id: z.name, ll: z.ll, r: z.pdvs ? Math.min(20, 7 + Math.sqrt(z.pdvs) * 1.6) : 6, color: COV[z.level][1], stroke: COV[z.level][2], title: z.name + ' — ' + COV[z.level][0] + (z.pdvs ? ' · ' + z.visited + ' PDV visité(s) sur ' + z.pdvs : ''), action: 'covzone' }; }) }) +
    '<div class="row wrap mt8 xs muted" style="gap:10px"><span><b style="color:#1E8E4E">●</b> bien couverte (' + G.length + ')</span><span><b style="color:#E59A12">●</b> peu couverte (' + W.length + ')</span><span><b style="color:#B83227">○</b> aucun PDV (' + E_.length + ')</span><span>· plus le rond est grand, plus il y a de PDV</span></div>' +
    '<div class="note mt8">Zone bien couverte : au moins la moitié de ses PDV visités depuis 30 jours. Les villes et communes sans PDV sont classées de la plus proche à la plus éloignée d’une structure BBL.</div>' +
    sec('Zones peu couvertes', W, 'Aucune.') + sec('Zones à prospecter', E_, 'Aucune zone vide dans cette sélection.') + sec('Zones bien couvertes', G, 'Aucune.');
}
function covSheet(nm) {
  var z = covData(S.pdvs.filter(function (p) { return mfMatch(p, UI.mf || {}); })).find(function (x) { return x.name === nm; }); if (!z) return '<h3>' + esc(nm) + '</h3><p class="small muted">Zone hors de la sélection.</p>';
  return '<h3>' + esc(z.name) + '</h3><p class="small muted">Région ' + esc(z.region) + ' · <b>' + COV[z.level][0].toLowerCase() + '</b></p>' + (z.pdvs ? '<div class="grid3 mt8">' + [['PDV', z.pdvs], ['Actifs', z.actifs], ['Visités (30 j)', z.visited]].map(function (k) { return '<div class="kpi"><div class="l">' + k[0] + '</div><div class="v" style="font-size:17px">' + k[1] + '</div></div>'; }).join('') + '</div><div class="card list mt12">' + z.ids.slice(0, 100).map(pdv).map(function (p) { return '<div class="it" data-a="pdv" data-x="' + esc(p.id) + '" style="cursor:pointer"><div style="flex:1"><div class="t">' + esc(p.name) + '</div><div class="xs muted">' + esc(uname(p.com)) + ' · dernière visite : ' + (p.lastVisit ? dfull(p.lastVisit) : 'jamais') + '</div></div><span class="chip ' + (isActive(p) ? '' : 'n') + '">' + pdvStatus(p) + '</span></div>'; }).join('') + '</div>' + (z.ids.length > 100 ? '<p class="xs muted">100 premiers PDV sur ' + z.ids.length + '.</p>' : '')
    : '<div class="note mt8">BBL n’a aucun point de vente enregistré ici. Structure ' + esc(covNear(z)) + '.</div>');
}

/* ---------- développement du réseau ---------- */
function evoView(list) {
  var G = networkGrowth(list, 6, now()), M = G.months, sel = M.indexOf(UI.evoM) >= 0 ? UI.evoM : M[5], R = ymRange(sel), i = M.indexOf(sel), at = G.total.start + G.total.add.slice(0, i + 1).reduce(function (a, b) { return a + b; }, 0), mn = function (ym) { return ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'][+ym.slice(5) - 1]; };
  var pts = list.filter(function (p) { return !p.dupOf && p.created < R[1]; }).sort(function (a, b) { return a.created - b.created; }).map(function (p) { var g = pdvLatLng(p), nw = p.created >= R[0]; return g && { id: p.id, ll: g.ll, approx: g.approx, acc: g.approx ? null : p.gpsAcc, color: nw ? '#E59A12' : '#1D1D22', title: p.name + ' — enregistré le ' + dfull(p.created), action: 'pdv' }; }).filter(Boolean);
  var line = function (r, sub) { return '<tr' + (sub ? '' : ' style="font-weight:700"') + '><td>' + (sub ? '&nbsp;&nbsp;' : '') + esc(r.name) + '</td><td class="n">' + r.total + '</td>' + r.add.map(function (n) { return '<td class="n">' + (n ? '+' + n : '–') + '</td>'; }).join('') + '</tr>'; };
  return '<div class="pit sm">' + M.map(function (m) { return '<button class="' + (m === sel ? 'on' : '') + '" data-a="evom" data-x="' + m + '">' + ymFull(m) + '</button>'; }).join('') + '</div>' + osmMap({ key: 'ci', points: pts, filtre: 'evo|' + JSON.stringify(UI.mf || {}), label: 'Carte du développement du réseau' }) +
    '<div class="row wrap mt8 xs muted" style="gap:10px"><span><b style="color:#E59A12">●</b> enregistré en ' + ymFull(sel).toLowerCase() + ' (' + G.total.add[i] + ')</span><span><b>●</b> déjà enregistré</span><span>· réseau : <b>' + at + ' PDV</b> fin de mois</span></div>' +
    '<div class="card mt12"><b class="small">Nouveaux PDV par mois</b>' + bars(M.map(function (m, k) { return { l: mn(m), v: G.total.add[k], c: m === sel ? '#E59A12' : '#1D1D22' }; }), 110, { val: String }) + '</div>' +
    '<div class="card" style="overflow-x:auto"><b class="small">Par région et par ville</b><table class="tbl evo mt8"><tr><th>Zone</th><th class="n">Total</th>' + M.map(function (m) { return '<th class="n">' + mn(m) + '</th>'; }).join('') + '</tr>' + line(G.total) + G.regions.map(function (r) { return line(r) + (r.cities.length === 1 && r.cities[0].name === r.name ? [] : r.cities).map(function (c) { return line(c, true); }).join(''); }).join('') + '</table></div><p class="xs muted">D’après la date d’enregistrement des PDV ; les doublons confirmés ne comptent pas.</p>';
}

/* ---------- Carte (DCM : tout le pays, avec actions ; DG : consultation) ---------- */
var M_LAYERS = [['statut', 'Statut PDV'], ['nouveaux', 'Conquête'], ['suivi', 'À revisiter'], ['ruptures', 'Ruptures'], ['terrain', 'Terrain'], ['couv', 'Couverture'], ['gps', 'À corriger'], ['evo', 'Évolution']];
function mMap() {
  var L = UI.mapLayer, F = UI.mf || {}, on = mfOn(), list = S.pdvs.filter(function (p) { return mfMatch(p, F); }), key = JSON.stringify(F), inL = {}, T = gpsTodo(list), body; list.forEach(function (p) { inL[p.id] = 1; });
  var h = '<div class="pit">' + M_LAYERS.map(function (x) { return '<button class="' + (L === x[0] ? 'on' : '') + '" data-a="layer" data-x="' + x[0] + '">' + x[1] + (x[0] === 'gps' && T.length ? ' (' + T.length + ')' : '') + '</button>'; }).join('') + '</div>' +
    '<div class="row wrap mb8" style="gap:6px"><button class="chip g" data-a="mfopen">Filtrer</button>' + on.map(function (k) { return '<button class="chip n" data-a="mfdel" data-x="' + k + '" aria-label="Retirer le filtre ' + MF_LBL[k] + '">' + esc(mfName(k, F[k])) + ' ✕</button>'; }).join('') + '<span class="xs muted" style="align-self:center">' + list.length + ' PDV' + (on.length ? ' sur ' + S.pdvs.length : ' · tout le pays') + '</span></div>';
  if (L === 'suivi') return h + suiviView(list, key); if (L === 'couv') return h + covView(list); if (L === 'evo') return h + evoView(list);
  if (L === 'gps') { var N = {}; T.forEach(function (x) { N[x.k] = (N[x.k] || 0) + 1; });
    return h + osmMap({ key: 'ci', filtre: 'gps|' + key, label: 'Carte des positions à corriger', points: T.map(function (x) { var g = pdvLatLng(x.p); return g && { id: x.p.id, ll: g.ll, approx: g.approx, acc: g.approx ? null : x.p.gpsAcc, color: GPS_ISS[x.k][1], title: x.p.name + ' — ' + x.t, action: 'pdv' }; }).filter(Boolean) }) + '<div class="row wrap mt8 xs muted" style="gap:10px">' + Object.keys(GPS_ISS).map(function (k) { return '<span><b style="color:' + GPS_ISS[k][1] + '">●</b> ' + GPS_ISS[k][0].toLowerCase() + ' (' + (N[k] || 0) + ')</span>'; }).join('') + '</div>' +
      '<div class="note mt8">Chaque commercial retrouve ses PDV à corriger dans son onglet « PDV ». La position se fixe à la prochaine visite précise, ou sur place depuis la fiche.</div>' + gpsTodoList(T); }
  var TV = L === 'terrain' ? todayVisits(function (v) { return inL[v.pdv]; }) : null, st = {}, q = (UI.q || '').toLowerCase(); list.forEach(function (p) { var s = pdvStatus(p); st[s] = (st[s] || 0) + 1; });
  return h + ciMap({ layer: L, pdvs: list, filtre: key, visits: TV, mf: F }) + (TV ? '<div class="row wrap mt8 xs muted" style="gap:10px"><span style="color:#1E8E4E">● en visite maintenant</span><span style="color:#2F6FB5">● visite finie aujourd’hui</span><span style="color:#9a9a9a">● PDV</span><span>· carte à jour toutes les ' + CONFIG.mapSyncSeconds + ' secondes</span></div>' + teamList(TV) : '<div class="row wrap mt8 xs muted" style="gap:10px"><span>● actif</span><span style="color:#E59A12">● nouveau / réactivé</span><span style="color:#9a9a9a">● inactif</span><span>○ créé</span><span>■ D / <span style="color:#E59A12">■</span> P</span><span>· touchez un point pour la fiche</span></div>') +
    '<div class="card mt12"><b>' + (on.length ? 'Sélection' : 'Côte d’Ivoire') + '</b> <span class="xs muted">· ' + list.length + ' PDV · ' + list.filter(function (p) { return p.lat != null && !p.demoPos; }).length + ' géolocalisé(s)</span><div class="grid3 mt8">' + ['Actif', 'Nouveau actif', 'Réactivé', 'Inactif', 'Créé'].map(function (s) { return '<div class="kpi" style="box-shadow:none;background:var(--soft-g)"><div class="l">' + s + '</div><div class="v" style="font-size:17px">' + (st[s] || 0) + '</div></div>'; }).join('') + '</div></div>' +
    '<label class="f" for="q">Rechercher un PDV</label><input class="inp" id="q" placeholder="Nom, code, commune ou téléphone" data-ch="search" value="' + esc(UI.q || '') + '">' +
    (q ? '<div class="card list mt8">' + (S.pdvs.filter(function (p) { return (p.name + p.code + p.phone + p.commune).toLowerCase().indexOf(q) >= 0; }).slice(0, 12).map(function (p) { return '<div class="it" data-a="pdv" data-x="' + p.id + '" style="cursor:pointer"><div style="flex:1"><div class="t">' + esc(p.name) + '</div><div class="xs muted">' + p.code + ' · ' + esc(p.commune) + ' · ' + esc(shortName(p.org)) + '</div></div><span class="chip ' + (isActive(p) ? '' : 'n') + '">' + pdvStatus(p) + '</span></div>'; }).join('') || '<div class="small muted">Aucun résultat</div>') + '</div>' : '') +
    '<button class="btn line mt12" data-a="csvpdv">Exporter les PDV (CSV)</button>';
}

/* ---------- tableau de bord « Terrain » : mêmes constats, limités au périmètre de chacun ---------- */
function piTerrB(X) {
  var G = networkGrowth(X.R.pdvs, 6, X.t), r = function (x, g) { return [x.name, g].concat(x.add, [x.total]); }, B = [{ t: 'Développement du réseau · 6 mois', head: ['Ville', 'Région'].concat(G.months.map(function (m) { return ymFull(m); }), ['Total PDV']), rows: G.total.total ? [r(G.total, 'Toutes')].concat(G.regions.reduce(function (L, g) { return L.concat(g.cities.map(function (c) { return r(c, g.name); })); }, [])) : [], note: 'Nouveaux PDV enregistrés chaque mois, quelle que soit la période choisie en haut.' }];
  if ((ROLE() === 'manager' || ROLE() === 'dg') && X.sc.kind === 'nat' && !X.sc.F) { var E0 = mapCoverage(X.R.pdvs, S.visits, X.t, true).filter(function (z) { return z.level === 'sans'; }); B.unshift({ t: 'Zones à prospecter (aucun PDV)', head: ['Zone', 'Région', 'Structure la plus proche', 'Distance'], rows: E0.map(function (z) { return [z.name, z.region, z.near ? shortName(z.near.org) + ' · ' + z.near.city : '—', z.near ? z.near.km + ' km' : '—']; }), note: 'Villes et communes connues de l’application où BBL n’a aucun PDV, de la plus proche à la plus éloignée d’une structure BBL.' }); }
  return B;
}
Object.assign(A, {
  mfopen: function () { sheet(mfSheet); }, mfreset: function () { UI.mf = {}; }, mfdel: function (x) { mfSet(x, ''); }, evom: function (x) { UI.evoM = x; }, covzone: function (x) { sheet(function () { return covSheet(x); }); }, gpsmine: function () { UI.gpsMine = !UI.gpsMine; },
  pdvplace: function (x) { sheet(placeSheet(x)); }, pdvplacego: function (x) { return run('pdvPlace', { id: x, city: val('pl_c'), commune: val('pl_m') }); }
});
