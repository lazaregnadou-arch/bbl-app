/* ============ Retour en arrière ============
   1) Bouton « ‹ Retour » affiché dans l'en-tête dès qu'il y a un écran où revenir (écran précédent, visite en cours).
   2) Bouton Retour d'Android / du navigateur : l'application tient sur une seule page, sans historique « Retour » la fermait.
      Des entrées d'historique « garde » sont posées ; Chrome ignorant celles posées sans geste de l'utilisateur, une garde
      est (re)posée au premier appui sur l'écran qui suit chaque retour.
   Ordre d'un retour : caméra → menu → fenêtre ouverte → étape précédente de la visite (saisies conservées) → écran précédent.
   Quitter la visite n'est proposé (avec confirmation) qu'à sa première étape.
   Sur l'écran d'accueil (Android) : « Appuyez encore sur Retour pour quitter » ; un second appui dans les 2,5 s quitte. */
var BACK = { stack: [], cur: null, restoring: false, exitAt: 0, depth: 0, userArmed: false };
var NAV_KEYS = ['mgr', 'com', 'org', 'cdi', 'pv', 'nat', 'gst', 'vt', 'par', 'ob', 'pi'];
function navSnap() { var o = {}; NAV_KEYS.forEach(function (k) { if (UI[k] != null) o[k] = UI[k]; }); return JSON.stringify(o); }
function backPush() { try { if (!history.state || !history.state.bbl) history.replaceState({ bbl: 'base' }, ''); history.pushState({ bbl: 'garde' }, ''); BACK.depth++; } catch (e) { } }
function backTrack() { // après chaque rendu : mémorise l'écran quitté
  if (!ME && MODE === 'server') { BACK.stack = []; BACK.cur = null; return; } // écran de connexion
  var s = navSnap(); if (BACK.cur === null) { BACK.cur = s; return; }
  if (s !== BACK.cur) { if (!BACK.restoring) { BACK.stack.push(BACK.cur); if (BACK.stack.length > 30) BACK.stack.shift(); } BACK.cur = s; }
}
function canBack() { return !!(UI.visit || BACK.stack.length); }
/* étape précédente de la visite ; false s'il n'y en a pas (la visite démarrée ne revient pas avant son démarrage : l'heure de début est enregistrée) */
function visitBack() {
  var V = UI.visit;
  if (!V.started && V.step === 0 && V.nature) { if (V.nature === 'nouveau') keepIdent(); V.nature = null; V.match = null; render(); return true; } // retour au choix nouveau / ancien
  if (V.started ? V.step <= 2 : V.step < 1 || V.direct) return false;
  if (V.step === 4) keepNeeds(); else if (V.step === 5) V.pay = val('v_pay') || V.pay; else if (V.step === 6) V.comment = val('v_com');
  V.step--; if (V.step === 0) { V.pdv = null; V.match = null; }
  render(); window.scrollTo(0, 0); return true;
}
function backStep() { // un cran en arrière ; false s'il n'y a plus rien (écran d'accueil)
  if (typeof CAM !== 'undefined' && CAM.input) { camClose(); return true; }
  if (typeof LAYOUT !== 'undefined' && LAYOUT.open) { setMenu(false); return true; }
  if (UI.sheet) { closeSheet(); render(); return true; }
  if (UI.visit) {
    if (visitBack()) return true;
    if (UI.visit.started && !confirm('Quitter la visite en cours ? Elle sera enregistrée comme « visite non terminée ».')) return true;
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
/* bouton visible dans l'en-tête */
function backButton() {
  var view = document.getElementById('view'); if (!view) return;
  var row = view.querySelector('.hdr .row'), b = row && row.querySelector('.hback');
  if (!row) return;
  if (!canBack()) { if (b) b.remove(); return; }
  if (!b) row.insertAdjacentHTML('afterbegin', '<button class="hback" data-back="1" aria-label="Revenir en arrière">‹ Retour</button>');
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-back]'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); backStep(); backButton();
}, true);
/* bouton Retour d'Android */
document.addEventListener('pointerdown', function () { if (!BACK.userArmed) { backPush(); BACK.userArmed = true; } }, true); // garde posée avec un geste : jamais ignorée par Chrome
window.addEventListener('popstate', function () {
  BACK.depth = Math.max(0, BACK.depth - 1); BACK.userArmed = false;
  if (backStep()) { BACK.exitAt = 0; backButton(); if (!BACK.depth) backPush(); return; }
  if (Date.now() - BACK.exitAt < 2500) { var n = BACK.depth + 1; BACK.depth = 0; history.go(-n); return; } // sortie volontaire
  BACK.exitAt = Date.now(); toast('Appuyez encore sur Retour pour quitter l’application.'); if (!BACK.depth) backPush();
});
var renderBack = render;
render = function () { renderBack.apply(this, arguments); backTrack(); backButton(); };
backPush();
