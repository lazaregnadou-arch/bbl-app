/* ============ Mise à jour automatique ============
   L'application tient sur une seule page qui ne se recharge jamais d'elle-même : sans ce module, un téléphone
   peut garder une ancienne version pendant des jours. La page compare son numéro de construction à version.json
   (publié avec chaque déploiement) : au retour dans l'application, toutes les 10 minutes et au retour du réseau.
   Nouvelle version : rechargement immédiat si aucune saisie n'est en cours, sinon bandeau « Mettre à jour ».
   La file hors connexion est dans IndexedDB : un rechargement ne perd rien de ce qui a été enregistré. */
var MAJ = { last: 0, found: false };
function majIdle() { return !UI.visit && !UI.sheet && !(typeof CAM !== 'undefined' && CAM.input); }
function majBanner() {
  if (document.getElementById('maj-bar')) return;
  var b = document.createElement('div'); b.id = 'maj-bar'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>Nouvelle version de l’application disponible.</span><button data-maj="1">Mettre à jour</button>';
  document.body.appendChild(b);
}
document.addEventListener('click', function (e) {
  if (!(e.target.closest && e.target.closest('[data-maj]'))) return;
  if (UI.visit && !confirm('Une visite est en cours : elle sera perdue si elle n’est pas terminée. Mettre à jour maintenant ?')) return;
  location.reload();
});
function majCheck(force) {
  if (!CONFIG.build || location.protocol === 'file:' || !navigator.onLine) return;
  var t = Date.now(); if (!force && t - MAJ.last < 60e3) return; MAJ.last = t;
  fetch('version.json?t=' + t, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || !j.build || j.build === CONFIG.build) return;
    MAJ.found = true; if (majIdle() && document.visibilityState === 'visible') location.reload(); else majBanner();
  }).catch(function () { });
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') majCheck(); });
window.addEventListener('online', function () { majCheck(true); });
setInterval(function () { majCheck(true); }, 10 * 60e3);
setTimeout(function () { majCheck(true); }, 5000);
