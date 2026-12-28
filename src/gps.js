/* ============ Position GPS relevée sur le terrain ============
   Le téléphone affine sa position pendant plusieurs secondes : on garde le relevé le plus précis au lieu du premier reçu. Chaque relevé
   met à jour l'affichage sans redessiner l'écran (un appareil photo ouvert ou une saisie en cours ne sont jamais perdus). */
var GPS_GOOD = 10, GPS_OK = 20; // mètres : arrêt immédiat ; arrêt accepté après 10 secondes
function getGPS(onBetter) {
  return new Promise(function (res) {
    if (!('geolocation' in navigator)) return res({ err: 'Géolocalisation non disponible sur cet appareil' });
    if (!window.isSecureContext) return res({ err: 'GPS bloqué : l’application doit être ouverte en HTTPS' });
    var best = null, err = null, id = null, over = false, t0 = Date.now(), max = CONFIG.gpsTimeoutSeconds * 1000;
    var end = function () { if (over) return; over = true; if (id != null) navigator.geolocation.clearWatch(id); clearTimeout(tm); res(best || { err: err || 'GPS : délai dépassé' }); };
    var tm = setTimeout(end, max);
    id = navigator.geolocation.watchPosition(function (p) {
      if (over) return; var ts = +p.timestamp, now0 = Date.now(), g = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.max(1, Math.round(p.coords.accuracy)), at: ts > now0 - 3e5 && ts <= now0 ? ts : now0 };
      if (!best || g.acc <= best.acc) { best = g; if (onBetter) onBetter(g); }
      if (best.acc <= GPS_GOOD || (best.acc <= GPS_OK && now0 - t0 > 10000)) end();
    }, function (e) { err = e.code === 1 ? 'Autorisation GPS refusée' : e.code === 3 ? 'GPS : délai dépassé' : 'Position indisponible'; if (e.code === 1) end(); }, { enableHighAccuracy: true, timeout: max, maximumAge: 0 });
    if (over) navigator.geolocation.clearWatch(id);
  });
}
var gpsLevel = function (acc) { return acc <= 10 ? 'très précis' : acc <= 25 ? 'précis' : acc <= 50 ? 'correct' : 'imprécis'; };
function gpsTxt(g) {
  if (!g) return '<span class="pulse">capture en cours…</span>'; if (g.err) return '<span style="color:#B83227">' + esc(g.err) + '</span>';
  return '±' + g.acc + ' m · ' + gpsLevel(g.acc) + (g.live ? ' <span class="pulse muted">· amélioration…</span>' : '') + (g.demo ? ' (simulé)' : '');
}
/* étape « Photo + GPS » de la visite */
function gpsVisitBox(V, p) {
  var g = V.gps, d = !g || g.err ? null : p.lat != null && g.lat != null ? Math.round(haversine(p.lat, p.lng, g.lat, g.lng)) : g.dist != null ? g.dist : null;
  return '<div class="row between"><span class="small">Position GPS</span><b class="small">' + gpsTxt(g) + (d != null ? ' · ' + d + ' m du PDV' : '') + '</b></div>' +
    (d != null && d > gpsLimit(p) ? '<div class="note mt8" style="background:#FBE9E7;border-color:#B83227">Position éloignée du PDV : la visite sera marquée « à vérifier » (pas une sanction automatique). Si le PDV a déménagé, corrigez sa position depuis sa fiche.</div>' : '') +
    (g && !g.err && !g.live && g.acc > 50 ? '<div class="note mt8">Position imprécise : sortez à l’air libre, loin des murs, puis touchez « Recapturer ».</div>' : '') +
    (g && g.err ? '<div class="note mt8">Sans GPS, la visite sera marquée « à vérifier ». Activez la localisation précise du téléphone, puis touchez « Recapturer ».</div>' : '');
}
/* met à jour les emplacements affichés, sans redessiner la page */
function gpsShow(V) {
  document.querySelectorAll('[data-gpst]').forEach(function (e) { e.innerHTML = gpsTxt(V.gps); });
  var b = document.getElementById('gps_box'), p = V.pdv && pdv(V.pdv); if (b && p) b.innerHTML = gpsVisitBox(V, p);
  var n = document.getElementById('gps_next'); if (n) n.disabled = !(V.photo && V.gps);
}
/* visite : la capture continue pendant la photo ; premier relevé puis meilleur relevé transmis aussitôt aux cartes */
function captureVisitGPS() {
  var V = UI.visit, k = V.gpsN = (V.gpsN || 0) + 1, mine = function () { return UI.visit === V && V.gpsN === k; }, first = true;
  getGPS(function (g) { if (!mine()) return; V.gps = Object.assign({ live: true }, g); gpsShow(V); if (first) { first = false; sendVisitGps(V); } })
    .then(function (g) { if (!mine()) return; V.gps = g; gpsShow(V); sendVisitGps(V); });
}
/* sans attente ni message : hors connexion, la position part avec la fin de la visite */
async function sendVisitGps(V, n) {
  var g = V.gps; if (MODE !== 'server' || !V.started || UI.visit !== V || !g || g.lat == null) return;
  if (SV.busy || SV.outbox.length) { if ((n || 0) < 15) setTimeout(function () { sendVisitGps(V, (n || 0) + 1); }, 800); return; } // « Démarrer la visite » d'abord
  try { applyServer(await api('cmd', cmdBody('visitGps', { vid: V.vid, gps: { lat: g.lat, lng: g.lng, acc: g.acc, at: g.at } }))); } catch (e) { }
}

/* fiche du PDV : corriger la position, sur place (commercial BBL du PDV) */
function pdvGpsSheet() {
  var U = UI.pg, p = pdv(U.id), g = U.gps, ok = g && !g.err && g.acc <= 50, d = ok && p.lat != null ? Math.round(haversine(p.lat, p.lng, g.lat, g.lng)) : null;
  return '<h3>Position de ' + esc(p.name) + '</h3><p class="small muted">Placez-vous <b>devant le point de vente</b>, dehors si possible.</p><div class="card flat"><div class="row between"><span class="small">Position GPS</span><b class="small">' + gpsTxt(g) + '</b></div>' + (d != null ? '<div class="xs muted mt8">à ' + d + ' m de la position enregistrée</div>' : '') + '</div>' +
    (g && !g.live && !ok ? '<div class="note mt8">Il faut une précision de 50 m ou mieux.</div>' : '') +
    '<button class="btn gold mt12" data-a="pdvgpsgo"' + (ok ? '' : ' disabled') + '>Enregistrer cette position</button><button class="btn line mt8" data-a="pdvgps" data-x="' + esc(U.id) + '">Recapturer</button>' + (d > 50 ? '<p class="xs muted mt8">Le DCM sera prévenu du déplacement.</p>' : '');
}
Object.assign(A, {
  pdvgps: function (x) { var U = UI.pg = { id: x, gps: null }, upd = function (g, live) { if (UI.pg !== U) return; U.gps = live ? Object.assign({ live: true }, g) : g; render(); }; sheet(pdvGpsSheet); getGPS(function (g) { upd(g, true); }).then(function (g) { upd(g); }); },
  pdvgpsgo: function () { var U = UI.pg, g = U && U.gps; if (!g || g.err) return; UI.pg = null; return run('pdvGps', { id: U.id, gps: { lat: g.lat, lng: g.lng, acc: g.acc, at: g.at } }); }
});

/* ---------- équipes sur le terrain aujourd'hui (cartes) ---------- */
function todayVisits(keep) { var d = new Date(now()); d.setHours(0, 0, 0, 0); var t0 = d.getTime(); return S.visits.filter(function (v) { return v.ts >= t0 && v.gps && v.gps.lat != null && (!keep || keep(v)); }).sort(function (a, b) { return visAt(b) - visAt(a); }); }
var visAt = function (v) { return v.gps.at || v.endTs || v.ts; };
/* commencée depuis moins de 3 heures et pas terminée ; au-delà, c'est une visite oubliée */
var visLive = function (v) { return !!v.open && now() - v.ts < 3 * HOUR; };
var visPoint = function (v) { return { id: v.pdv, ll: [v.gps.lat, v.gps.lng], acc: v.gps.acc, live: visLive(v), color: visLive(v) ? '#1E8E4E' : '#2F6FB5', stroke: '#fff', title: (visLive(v) ? 'En visite : ' : 'Visite du ' + dt(v.ts) + ' : ') + ((pdv(v.pdv) || {}).name || '') + ' · ' + actorKeyName(v.by) + (v.gps.acc ? ' · ±' + v.gps.acc + ' m' : ''), action: 'pdv' }; };
function teamList(L) {
  var seen = {}, R = L.filter(function (v) { if (seen[v.by]) return false; seen[v.by] = 1; return true; });
  return '<div class="sec-t">Équipes aujourd’hui · dernière position (' + R.length + ')</div><div class="card list">' + (R.map(function (v) { return '<div class="it" data-a="pdv" data-x="' + esc(v.pdv) + '" style="cursor:pointer"><div style="flex:1"><div class="t">' + esc(actorKeyName(v.by)) + '</div><div class="xs muted">' + esc((pdv(v.pdv) || {}).name || v.pdv) + ' · relevé le ' + dt(visAt(v)) + (v.gps.acc ? ' · ±' + v.gps.acc + ' m' : '') + '</div></div><span class="chip ' + (visLive(v) ? 'ok' : 'n') + '" style="flex-shrink:0;white-space:nowrap">' + (visLive(v) ? 'en visite' : v.open ? 'non terminée' : 'visite finie') + '</span></div>'; }).join('') || '<div class="small muted">Aucune position reçue aujourd’hui.</div>') + '</div>';
}

/* ---------- mise à jour automatique : toutes les 5 secondes quand une carte, une vente en cours ou un catalogue de prix est affiché, sinon au rythme habituel ---------- */
function mapShown() { return !document.hidden && !!document.querySelector('#view .osm, #view [data-live]'); }
function syncTick() { var every = (mapShown() ? CONFIG.mapSyncSeconds : CONFIG.syncSeconds) * 1000; if (SV.pulling || Date.now() - (SV.lastPull || 0) < every - 300) return; return pull(); }
