/* ============ Cartes OpenStreetMap (Leaflet, intégré à la page) ============
   Les écrans produisent un emplacement <div class="osm" data-map="clé"> et déposent les points dans CARTES[clé] ;
   la carte Leaflet est créée après le rendu (voir layout.js). Fond : tuiles OpenStreetMap (connexion nécessaire),
   les points restent affichés hors connexion. Quand de nouvelles positions arrivent, seuls les points changent. Le zoom et la position sont conservés tant que le filtre ne change pas. */
var CARTES = {}, CARTES_VUES = {}, CARTES_EL = {}; // CARTES_EL : carte vivante, réutilisée quand l'écran est redessiné
var OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/* Position d'un PDV : GPS relevé si disponible, sinon position approchée autour de sa ville (démo, PDV non géolocalisé). */
function pdvLatLng(p) {
  if (p.lat != null && p.lng != null && !p.demoPos) return { ll: [p.lat, p.lng], approx: false };
  var c = CITY_GPS[p.city], xy = CITIES[p.city];
  if (!c) return null; if (!xy) { var j = parseInt(hashStr(String(p.id)), 36); return { ll: [c[0] + (j % 21 - 10) * 0.002, c[1] + (Math.floor(j / 21) % 21 - 10) * 0.002], approx: true }; } // réparti autour du centre
  var dx = xy && p.x != null ? +p.x - xy[0] : 0, dy = xy && p.y != null ? +p.y - xy[1] : 0;
  return { ll: [c[0] - dy * 0.004, c[1] + dx * 0.004], approx: true };
}
function hashStr(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

/* opts : { key, points: [{ id, ll, color, stroke, title, action, approx }], marks: [{ ll, label, color, title }], halos: [{ ll, m, color }], filtre, label } */
function osmMap(opts) {
  var sig = hashStr(JSON.stringify([opts.points, opts.marks || [], opts.halos || []]));
  CARTES[opts.key] = opts;
  var approx = opts.points.filter(function (p) { return p.approx; }).length;
  return '<div class="osm-wrap"><div class="osm" data-map="' + esc(opts.key) + '" data-sig="' + sig + '" role="region" aria-label="' + esc(opts.label || 'Carte') + '"></div></div>' +
    '<p class="xs muted mt8">Fond de carte © contributeurs <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' +
    (approx ? ' · ' + approx + ' point(s) en position approchée (PDV sans GPS relevé, placés autour de leur ville)' : '') + (opts.points.some(function (p) { return p.acc > 50; }) ? ' · cercle : position à préciser, plus de 50 m d’incertitude' : '') + '.</p>';
}

function drawPoints(m, o) {
  if (m.__g) m.__g.remove(); var G = m.__g = L.layerGroup().addTo(m), pts = [];
  (o.halos || []).forEach(function (h) { L.circle(h.ll, { radius: h.m, color: h.color, weight: 0, fillOpacity: 0.18, interactive: false }).addTo(G); });
  o.points.forEach(function (p) {
    if (p.acc > 50) L.circle(p.ll, { radius: Math.min(p.acc, 5000), color: '#777', weight: 1, dashArray: '3 4', fillOpacity: 0.06, interactive: false }).addTo(G);
    var c = L.circleMarker(p.ll, { radius: p.r ? p.r : p.live ? 9 : p.approx ? 6 : 7, color: p.stroke || '#fff', weight: p.live ? 3 : p.r ? 2 : 1.5, fillColor: p.color, fillOpacity: 0.95, dashArray: p.approx ? '2 2' : null, className: p.live ? 'pulse' : '' });
    c.bindTooltip(esc(p.title), { direction: 'top', offset: [0, -6] });
    if (p.action) c.on('click', function () { var f = A[p.action]; if (!f) return; f(p.id); if (MODE === 'local') saveLocal(); render(); });
    c.addTo(G); pts.push(p.ll);
  });
  (o.marks || []).forEach(function (k) {
    L.marker(k.ll, { icon: L.divIcon({ className: 'osm-mark', html: '<span style="background:' + k.color + '">' + esc(k.label) + '</span>', iconSize: [22, 22], iconAnchor: [11, 11] }), keyboard: false })
      .bindTooltip(esc(k.title), { direction: 'top', offset: [0, -10] }).addTo(G);
  });
  return o.focus && o.focus.length ? o.focus : pts;
}
/* cadrage choisi par l'utilisateur, sinon tous les points (recadré quand il en arrive de nouveaux) */
function frameMap(m, vk, pts) {
  var v = CARTES_VUES[vk]; m.__auto = true;
  if (v) m.setView(v.c, v.z, { animate: false }); else if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 14, animate: false }); else m.setView([7.54, -5.55], 6, { animate: false }); // Côte d'Ivoire
  m.__auto = false;
}
function mountMaps(root) {
  if (typeof window.L === 'undefined' || !root) return;
  Array.prototype.forEach.call(root.querySelectorAll('.osm[data-map]'), function (el) {
    if (el.__map) return;
    var key = el.dataset.map, o = CARTES[key]; if (!o) return;
    var vk = key + '|' + (o.filtre || ''), old = CARTES_EL[key], m;
    if (old && !document.contains(old)) {
      if (old.__vk === vk) { // même carte, données plus récentes : on garde le fond, le zoom et la position
        m = old.__map; el.replaceWith(old); m.__auto = true; m.invalidateSize({ animate: false }); m.__auto = false; if (old.dataset.sig === el.dataset.sig) return;
        old.dataset.sig = el.dataset.sig; var np = drawPoints(m, o); if (!CARTES_VUES[vk]) frameMap(m, vk, np); return; }
      old.__map.remove();
    }
    m = L.map(el, { zoomControl: true, attributionControl: false, scrollWheelZoom: false, tap: true });
    el.__map = m; el.__vk = vk; CARTES_EL[key] = el;
    L.tileLayer(OSM_TILES, { maxZoom: 19, minZoom: 5, referrerPolicy: 'strict-origin-when-cross-origin', crossOrigin: false }).addTo(m);
    m.on('focus click', function () { m.scrollWheelZoom.enable(); });
    m.on('mouseout blur', function () { m.scrollWheelZoom.disable(); });
    frameMap(m, vk, [[7.54, -5.55]]); frameMap(m, vk, drawPoints(m, o));
    m.on('moveend zoomend', function () { if (!m.__auto) CARTES_VUES[vk] = { c: m.getCenter(), z: m.getZoom() }; });
    setTimeout(function () { if (document.contains(el)) { m.__auto = true; m.invalidateSize({ animate: false }); m.__auto = false; } }, 50);
  });
}
