/* ============ Bouton « Retour » d'Android (et du navigateur) ============
   L'application tient sur une seule page : sans historique, « Retour » la fermait. Une entrée d'historique « garde » est
   maintenue en permanence ; chaque appui sur Retour revient d'un cran DANS l'application, dans cet ordre :
   caméra → menu → fenêtre ouverte → visite (confirmation si elle est commencée) → écran précédent.
   Sur l'écran d'accueil : « Appuyez encore sur Retour pour quitter » ; un second appui dans les 2,5 s quitte l'application. */
var BACK = { stack: [], cur: null, restoring: false, exitAt: 0, armed: false };
var NAV_KEYS = ['mgr', 'com', 'org', 'cdi', 'pv', 'nat', 'gst', 'vt', 'par'];
function navSnap() { var o = {}; NAV_KEYS.forEach(function (k) { if (UI[k] != null) o[k] = UI[k]; }); return JSON.stringify(o); }
function backArm() { // (ré)installe l'entrée « garde » au-dessus de l'entrée de base
  try { if (!history.state || !history.state.bbl) history.replaceState({ bbl: 'base' }, ''); history.pushState({ bbl: 'garde' }, ''); BACK.armed = true; } catch (e) { BACK.armed = false; }
}
function backTrack() { // après chaque rendu : mémorise l'écran quitté
  if (!ME && MODE === 'server') { BACK.stack = []; BACK.cur = null; return; } // écran de connexion : rien à mémoriser
  var s = navSnap(); if (BACK.cur === null) { BACK.cur = s; return; }
  if (s !== BACK.cur) { if (!BACK.restoring) { BACK.stack.push(BACK.cur); if (BACK.stack.length > 30) BACK.stack.shift(); } BACK.cur = s; }
}
function backStep() { // un cran en arrière ; renvoie false s'il n'y a plus rien à fermer (écran d'accueil)
  if (typeof CAM !== 'undefined' && CAM.input) { camClose(); return true; }
  if (typeof LAYOUT !== 'undefined' && LAYOUT.open) { setMenu(false); return true; }
  if (UI.sheet) { closeSheet(); render(); return true; }
  if (UI.visit) {
    var V = UI.visit;
    if (V.started && !confirm('Quitter la visite en cours ? Elle sera enregistrée comme « visite non terminée ».')) return true;
    A.vcancel(); if (MODE === 'local') saveLocal(); render(); window.scrollTo(0, 0); return true;
  }
  if (BACK.stack.length) {
    var prev = JSON.parse(BACK.stack.pop()); BACK.restoring = true;
    NAV_KEYS.forEach(function (k) { if (k in prev) UI[k] = prev[k]; });
    try { if (MODE === 'local') saveLocal(); render(); window.scrollTo(0, 0); } finally { BACK.restoring = false; BACK.cur = navSnap(); }
    return true;
  }
  return false;
}
window.addEventListener('popstate', function () {
  if (!BACK.armed) return;
  if (backStep()) { BACK.exitAt = 0; backArm(); return; }
  // écran d'accueil : premier appui = avertissement, second appui rapproché = sortie de l'application
  if (Date.now() - BACK.exitAt < 2500) { BACK.armed = false; history.back(); return; }
  BACK.exitAt = Date.now(); toast('Appuyez encore sur Retour pour quitter l’application.'); backArm();
});
var renderBack = render;
render = function () { renderBack.apply(this, arguments); backTrack(); };
backArm();
