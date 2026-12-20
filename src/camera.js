/* ============ Appareil photo intégré ============
   Sur un téléphone peu puissant, ouvrir l'application Appareil photo fait passer le navigateur en arrière-plan : Android
   peut alors le fermer pour libérer de la mémoire, et la photo (ou la visite) est perdue. Ici la caméra est affichée DANS
   la page (getUserMedia) : on ne quitte jamais l'application. La photo prise (≤ CAM_MAX px) est remise au champ photo
   d'origine comme si elle venait du téléphone : les écrans existants (visite, nouveau PDV, défectueux, support installé)
   la traitent sans changement. Sans caméra accessible (refus, appareil trop ancien), l'appareil photo du téléphone reste utilisé. */
var CAM_MAX = 1280;
var CAM = { stream: null, input: null };
function camSupported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext && typeof DataTransfer === 'function');
}
function camClose() {
  if (CAM.stream) CAM.stream.getTracks().forEach(function (t) { t.stop(); }); // libère la caméra et la mémoire vidéo
  CAM.stream = null; CAM.input = null;
  var o = document.getElementById('cam-ov'); if (o) o.remove();
  document.body.classList.remove('cam-open');
}
function camNative(input) { camClose(); input.__native = true; input.click(); setTimeout(function () { input.__native = false; }, 0); }
async function camOpen(input) {
  camClose(); CAM.input = input;
  document.body.insertAdjacentHTML('beforeend', '<div id="cam-ov" role="dialog" aria-label="Appareil photo"><video id="cam-v" autoplay playsinline muted></video>' +
    '<div class="cam-msg" id="cam-msg">Ouverture de la caméra…</div>' +
    '<div class="cam-bar"><button class="cam-x" data-cam="close">Annuler</button><button class="cam-shot" data-cam="shot" aria-label="Prendre la photo" disabled></button>' +
    '<button class="cam-alt" data-cam="native">Appareil du téléphone</button></div></div>');
  document.body.classList.add('cam-open');
  try {
    var s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: CAM_MAX }, height: { ideal: 960 } } });
    if (CAM.input !== input) { s.getTracks().forEach(function (t) { t.stop(); }); return; } // fermé entre-temps
    CAM.stream = s; var v = document.getElementById('cam-v'); v.srcObject = s;
    v.onloadedmetadata = function () { v.play().catch(function () { }); var m = document.getElementById('cam-msg'); if (m) m.remove(); var b = document.querySelector('[data-cam="shot"]'); if (b) b.disabled = false; };
  } catch (e) {
    var denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    camClose();
    toast(denied ? 'Caméra refusée : autorisez-la pour ce site (cadenas de la barre d’adresse). En attendant, l’appareil photo du téléphone s’ouvre.' : 'Caméra indisponible : l’appareil photo du téléphone s’ouvre.');
    camNative(input);
  }
}
function camShot() {
  var v = document.getElementById('cam-v'), input = CAM.input; if (!v || !input || !v.videoWidth) return;
  var r = Math.min(1, CAM_MAX / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * r); c.height = Math.round(v.videoHeight * r); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  camClose(); // caméra coupée avant le traitement : mémoire libérée
  c.toBlob(function (blob) {
    c.width = c.height = 0;
    if (!blob) return toast('Photo impossible : réessayez.');
    try { var dt = new DataTransfer(); dt.items.add(new File([blob], 'photo-' + Date.now() + '.jpg', { type: 'image/jpeg', lastModified: Date.now() })); input.files = dt.files; }
    catch (e) { return camNative(input); }
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, 'image/jpeg', .85);
}
// tout champ « appareil photo » (input file avec capture) ouvre la caméra intégrée au lieu de quitter l'application
document.addEventListener('click', function (e) {
  var cb = e.target.closest && e.target.closest('[data-cam]');
  if (cb) { e.preventDefault(); e.stopPropagation(); var a = cb.dataset.cam; if (a === 'shot') camShot(); else if (a === 'native' && CAM.input) camNative(CAM.input); else camClose(); return; }
  if (!camSupported()) return;
  var input = e.target.matches && e.target.matches('input[type=file][capture]') ? e.target : null;
  if (!input) { var lb = e.target.closest && e.target.closest('label'); input = lb && lb.querySelector('input[type=file][capture]'); }
  if (!input || input.__native || input.disabled) return;
  e.preventDefault(); e.stopPropagation(); camOpen(input);
}, true);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && CAM.input) camClose(); });
document.addEventListener('visibilitychange', function () { if (document.hidden && CAM.input) camClose(); }); // jamais de caméra allumée en arrière-plan
