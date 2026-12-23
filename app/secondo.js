// Secondo parere sulle malattie (docs/miglioramento.md §63): sulle foto in cui l'app è incerta si chiede a un secondo
// modello, che sta in un file a parte e si scarica solo se serve. Il secondo modello dice QUALE malattia vede; quanto è
// probabile che la pianta sia sana lo decide sempre l'app, perché il suo voto su "sana" quasi raddoppiava i falsi
// allarmi. Stesso conto di unisci(..., sana) in scripts/prova_aggiunta.py e di solo_malattie in scripts/unisci_modello.py.
(function (root) {
  'use strict';

  // p0: probabilità dell'app per ogni malattia; pe: probabilità del secondo modello sulle sue classi;
  // S.voto: per ogni classe del secondo modello, il posto nella lista dell'app; S.sana: posto di "pianta sana";
  // S.pesi: [peso dell'app, peso del secondo modello], scelti sulle foto di validazione
  function unisci(p0, pe, S) {
    var n = p0.length, i, k, malate = 0, sue = 0, massa = 0, lm = [], le, z = [], mx = -Infinity, tot = 0;
    for (i = 0; i < n; i++) if (i !== S.sana) malate += p0[i];
    for (i = 0; i < n; i++) lm.push(Math.log(Math.max((i === S.sana ? 0 : p0[i]) / Math.max(malate, 1e-9), 1e-13)));
    for (k = 0; k < pe.length; k++) if (S.voto[k] !== S.sana) { sue += pe[k]; massa += Math.exp(lm[S.voto[k]]); }
    le = lm.slice();  // dove il secondo modello non ha la classe, ripete l'app
    for (k = 0; k < pe.length; k++) {
      if (S.voto[k] !== S.sana) le[S.voto[k]] = Math.log(Math.max(pe[k] / Math.max(sue, 1e-9) * massa, 1e-9));
    }
    for (i = 0; i < n; i++) { z.push(S.pesi[0] * lm[i] + S.pesi[1] * le[i]); if (i !== S.sana && z[i] > mx) mx = z[i]; }
    for (i = 0; i < n; i++) { z[i] = i === S.sana ? 0 : Math.exp(z[i] - mx); tot += z[i]; }
    return z.map(function (v, j) { return j === S.sana ? p0[j] : v / tot * (1 - p0[S.sana]); });
  }

  // si chiede solo quando la prima risposta dell'app sta sotto la soglia
  function serve(p0, S) {
    return !!(S && S.attivo && p0 && Math.max.apply(null, p0) < S.soglia);
  }

  var api = { unisci: unisci, serve: serve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Secondo = api;
})(this);
