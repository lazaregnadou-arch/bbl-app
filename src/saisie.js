/* ============ Saisie des quantités ============
   Quantité entre « − » et « + » : on touche le chiffre et on tape directement le nombre (500 sans appuyer 500 fois).
   Le nombre est ramené au stock disponible : au-delà, le serveur refuserait la vente ou la visite entière. */
var QTY_LINES = { vqty: function () { return UI.visit && UI.visit.lines; }, sqty: function () { return UI.sell && UI.sell.lines; }, poqty: function () { return UI.po; }, vdq: function () { return UI.visit && UI.visit.vis.items; } };
/* act : action des boutons (vqty, sqty, poqty, vdq) ; key : produit ou support ; n : quantité ; max : disponible ; off : saisie impossible */
function qtyBox(act, key, n, max, off, label) {
  var b = 'class="icon-btn" style="width:32px;height:32px;color:var(--green);background:', d = ' data-a="' + act + '" data-x="' + esc(key);
  return '<div class="row" style="gap:6px"><button ' + b + 'var(--soft-g)" aria-label="Moins"' + d + '|-1">−</button>' +
    '<input class="qte" id="q_' + act + '_' + esc(key) + '" data-qte="' + act + '" data-x="' + esc(key) + '" data-max="' + max + '" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0" aria-label="Quantité ' + esc(label) + '" value="' + (n || '') + '"' + (off ? ' disabled' : '') + '>' +
    '<button ' + b + 'var(--gold)" aria-label="Plus"' + d + '|1" ' + (n >= max || off ? 'disabled' : '') + '>+</button></div>';
}
function setQty(act, key, raw, max) { // quantité retenue ; prévient si le stock ne suffit pas
  var L = QTY_LINES[act](); if (!L) return 0;
  var want = parseInt(String(raw).replace(/\D/g, ''), 10) || 0, n = Math.min(want, max); L[key] = n;
  if (want > max) toast('Stock disponible : ' + max + '. La quantité est ramenée à ' + max + '.');
  return n;
}
document.addEventListener('focusin', function (e) { if (e.target.dataset && e.target.dataset.qte) e.target.select(); });
document.addEventListener('input', function (e) {
  var el = e.target, act = el.dataset && el.dataset.qte; if (!act) return;
  var n = setQty(act, el.dataset.x, el.value, +el.dataset.max); el.value = n || '';
  renderKeep(); // total et boutons à jour, sans perdre la saisie en cours (montant encaissé, paiement…)
});
