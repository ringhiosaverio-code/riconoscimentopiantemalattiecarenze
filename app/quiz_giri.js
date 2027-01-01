/* Quiz a giri: ripasso a distanza (1, 3, 7 giorni), foto segnalate come sbagliate e risultati dei giri.
   Solo conti su oggetti semplici: la memoria del telefono la legge e la scrive app.js. */
(function (root) {
  'use strict';
  var DOMANDE = 10, PASSI = [1, 3, 7], TENUTI = 20;

  function giorno(d) {  // data locale AAAA-MM-GG
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function piu(g, n) {
    var a = g.split('-');
    return giorno(new Date(+a[0], +a[1] - 1, +a[2] + n, 12));
  }

  // piano del ripasso: chiave "testa|classe" -> [passo, giorno in cui torna]
  // sbagliata: torna domani; giusta quando tocca: torna dopo 3 giorni, poi dopo 7, poi è imparata
  function risposta(piano, chiave, giusta, oggi) {
    var v = piano[chiave];
    if (!giusta) piano[chiave] = [0, piu(oggi, PASSI[0])];
    else if (v && v[1] <= oggi) {
      if (v[0] + 1 >= PASSI.length) delete piano[chiave];
      else piano[chiave] = [v[0] + 1, piu(oggi, PASSI[v[0] + 1])];
    }
    return piano;
  }
  // da ripassare oggi: prima quelle che aspettano da più tempo
  function scadute(piano, oggi) {
    return Object.keys(piano).filter(function (k) { return piano[k][1] <= oggi; })
      .sort(function (a, b) { return piano[a][1] < piano[b][1] ? -1 : piano[a][1] > piano[b][1] ? 1 : a < b ? -1 : 1; });
  }
  // il primo giorno futuro in cui qualcosa torna, o null
  function prossimo(piano, oggi) {
    var g = Object.keys(piano).map(function (k) { return piano[k][1]; }).filter(function (x) { return x > oggi; }).sort();
    return g[0] || null;
  }
  function registraGiro(giri, ok, tot, oggi) {
    giri.push([oggi, ok, tot]);
    return giri.slice(-TENUTI);
  }
  // elenco da mandare per far togliere le foto dal quiz
  function elenco(segnalate) {
    return Object.keys(segnalate).sort().map(function (img) { return img + ' ' + segnalate[img]; }).join('\n');
  }

  var api = { DOMANDE: DOMANDE, PASSI: PASSI, giorno: giorno, piu: piu, risposta: risposta, scadute: scadute, prossimo: prossimo, registraGiro: registraGiro, elenco: elenco };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QuizGiri = api;
})(typeof window !== 'undefined' ? window : this);
