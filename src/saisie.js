/* ============ Saisie des quantités ============
   Quantité entre « − » et « + » : on touche le chiffre et on tape directement le nombre (500 sans appuyer 500 fois).
   Vente et visite : ce qui dépasse le stock est gardé à part (QTY_WAIT), « en attente de stock ». Ailleurs, le nombre est ramené au disponible. */
var QTY_LINES = { vqty: function () { return UI.visit && UI.visit.lines; }, sqty: function () { return UI.sell && UI.sell.lines; }, poqty: function () { return UI.po; }, vdq: function () { return UI.visit && UI.visit.vis.items; } };
/* part de la quantité demandée qui attend du stock (null : écran sans demandes en attente) */
function QTY_WAIT(act) { var f = act === 'vqty' ? UI.visit : act === 'sqty' ? UI.sell : null; return f ? f.wait || (f.wait = {}) : null; }
function waitList(f) { var w = f.wait || {}; return Object.keys(w).filter(function (k) { return w[k] > 0; }).map(function (k) { return { sku: k, packs: w[k] }; }); }
/* act : action des boutons (vqty, sqty, poqty, vdq) ; key : produit ou support ; n : quantité ; max : disponible ; off : saisie impossible */
function qtyBox(act, key, n, max, off, label) {
  var b = 'class="icon-btn" style="width:32px;height:32px;color:var(--green);background:', d = ' data-a="' + act + '" data-x="' + esc(key), W = QTY_WAIT(act), w = W && !off ? W[key] || 0 : 0;
  return '<div class="qtw"><div class="row" style="gap:6px"><button ' + b + 'var(--soft-g)" aria-label="Moins"' + d + '|-1">−</button>' +
    '<input class="qte" id="q_' + act + '_' + esc(key) + '" data-qte="' + act + '" data-x="' + esc(key) + '" data-max="' + max + '" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0" aria-label="Quantité ' + esc(label) + '" value="' + (n + w || '') + '"' + (off ? ' disabled' : '') + '>' +
    '<button ' + b + 'var(--gold)" aria-label="Plus"' + d + '|1" ' + ((!W && n >= max) || off ? 'disabled' : '') + '>+</button></div>' + (w ? '<div class="xs" style="color:#B87A0A;text-align:center;margin-top:4px">' + (n ? n + ' maintenant · ' : '') + '<b>' + w + ' en attente</b></div>' : '') + '</div>';
}
function stepQty(x, el) { var p = x.split('|'), act = el.dataset.a, W = QTY_WAIT(act), i = el.parentNode.querySelector('.qte'); setQty(act, p[0], Math.max(0, (QTY_LINES[act]()[p[0]] || 0) + (W[p[0]] || 0) + +p[1]), +i.dataset.max); }
function setQty(act, key, raw, max) { // quantité retenue ; prévient si le stock ne suffit pas
  var L = QTY_LINES[act](); if (!L) return 0;
  var want = parseInt(String(raw).replace(/\D/g, ''), 10) || 0, n = Math.min(want, Math.max(0, max)), W = QTY_WAIT(act); L[key] = n;
  if (W) { W[key] = want - n; return want; }
  if (want > max) toast('Stock disponible : ' + max + '. La quantité est ramenée à ' + max + '.');
  return n;
}
document.addEventListener('focusin', function (e) { if (e.target.dataset && e.target.dataset.qte) e.target.select(); });
document.addEventListener('input', function (e) {
  var el = e.target, act = el.dataset && el.dataset.qte; if (!act) return;
  var n = setQty(act, el.dataset.x, el.value, +el.dataset.max); el.value = n || '';
  renderKeep(); // total et boutons à jour, sans perdre la saisie en cours (montant encaissé, paiement…)
});
