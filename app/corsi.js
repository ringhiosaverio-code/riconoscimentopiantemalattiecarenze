/* Corsi di riconoscimento: quali corsi consigliare in base alle risposte del quiz.
   I corsi (app/data/corsi.json, da configs/corsi.yaml con scripts/corsi.py) raccolgono le classi del quiz in lezioni;
   i corsi per coltura prendono solo le foto di quelle colture (campo "piante").
   Lo storico delle risposte resta nel telefono: { "testa|etichetta|pianta della foto": [giuste, sbagliate, ultima giusta 1/0] }
   ("*" al posto della pianta per gli errori ripresi dal vecchio ripasso del quiz, che non la ricordava).
   Un corso è consigliato quando ha classi sbagliate all'ultima risposta; prima quelli con più errori e la quota di
   errori più alta: punteggio = sbagliate x sbagliate / risposte, solo sulle classi da ripassare.
   Verificato da tests/test_corsi.py. */
(function (root) {
  'use strict';

  function chiave(q) { return q.head + '|' + q.label; }
  function voce(q) { return chiave(q) + '|' + (q.plant || ''); }

  // classe -> indice della lezione (calcolato una volta)
  function membri(corso) {
    if (!corso._m) {
      var m = {};
      corso.lezioni.forEach(function (le, i) { le.classi.forEach(function (c) { if (!(c[0] in m)) m[c[0]] = i; }); });
      Object.defineProperty(corso, '_m', { value: m, enumerable: false });
    }
    return corso._m;
  }
  function pianta(corso, p) { return !corso.piante || p === '*' || corso.piante.indexOf(p) >= 0; }
  // una foto del quiz fa parte del corso?
  function contiene(corso, q) { return chiave(q) in membri(corso) && pianta(corso, q.plant || ''); }
  // aggiorna lo storico dopo una risposta (restituisce lo stesso oggetto)
  function registra(storico, q, giusta) {
    var k = voce(q), s = storico[k] || [0, 0, 1];
    if (giusta) s[0]++; else s[1]++;
    s[2] = giusta ? 1 : 0;
    storico[k] = s;
    return storico;
  }
  // storico iniziale da chi aveva già usato il quiz: gli argomenti da ripassare (pesi 1-5) diventano errori
  function daErrori(errori) {
    var s = {};
    Object.keys(errori || {}).forEach(function (k) {
      if (errori[k] > 0) s[k + '|*'] = [0, Math.max(1, Math.round(errori[k] / 2)), 0];
    });
    return s;
  }
  // per un corso: giuste e sbagliate (tutte), classi da ripassare (sbagliate all'ultima risposta, prima le più
  // sbagliate), classi già ripassate, lezione con più errori da ripassare, punteggio per l'ordine dei consigli
  function stato(corso, storico) {
    var m = membri(corso), per = {};
    Object.keys(storico).forEach(function (v) {
      var i = v.lastIndexOf('|'), k = v.slice(0, i);
      if (!(k in m) || !pianta(corso, v.slice(i + 1))) return;
      var s = storico[v], p = per[k] || (per[k] = [0, 0, 1]);
      p[0] += s[0]; p[1] += s[1]; if (!s[2]) p[2] = 0;
    });
    var ok = 0, ko = 0, okR = 0, koR = 0, daRip = [], ripassate = [], koLez = {};
    Object.keys(per).forEach(function (k) {
      var p = per[k];
      ok += p[0]; ko += p[1];
      if (p[1] > 0 && !p[2]) {
        daRip.push([k, p[1]]); okR += p[0]; koR += p[1];
        koLez[m[k]] = (koLez[m[k]] || 0) + p[1];
      } else if (p[1] > 0) ripassate.push(k);
    });
    daRip.sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); });
    var lez = null;
    Object.keys(koLez).forEach(function (i) { if (lez === null || koLez[i] > koLez[lez] || (koLez[i] === koLez[lez] && +i < lez)) lez = +i; });
    var tot = ok + ko;
    return { ok: ok, ko: ko, tot: tot, quota: tot ? ok / tot : null, viste: Object.keys(per).length,
             daRipassare: daRip.map(function (x) { return x[0]; }), ripassate: ripassate, lezione: lez,
             punteggio: koR ? koR * koR / (okR + koR) : 0 };
  }
  // corsi consigliati: solo quelli con classi da ripassare, dal punteggio più alto; a parità prima i corsi per
  // argomento (più mirati). Al più un corso per coltura: raccoglie errori di argomenti diversi e altrimenti
  // vincerebbe quasi sempre.
  function consigliati(corsi, storico, n) {
    n = n || 3;
    var arg = function (x) { return x.corso.tipo === 'argomento' ? 0 : 1; };
    var tutti = corsi.map(function (c) { return { corso: c, stato: stato(c, storico) }; })
      .filter(function (x) { return x.stato.daRipassare.length > 0; });
    var ordina = function (a, b) { return b.stato.punteggio - a.stato.punteggio || b.stato.ko - a.stato.ko || arg(a) - arg(b); };
    tutti.sort(ordina);
    var temi = tutti.filter(function (x) { return !arg(x); }), colt = tutti.filter(arg);
    var out = temi.slice(0, colt.length ? n - 1 : n).concat(colt.slice(0, 1));
    tutti.forEach(function (x) { if (out.length < n && out.indexOf(x) < 0) out.push(x); });
    return out.sort(ordina).slice(0, n);
  }
  // dove ripassare una foto del quiz: il corso per argomento (più preciso), altrimenti quello della sua coltura
  function dove(corsi, q) {
    var best = null;
    corsi.forEach(function (c) {
      if (!contiene(c, q)) return;
      if (!best || (best.corso.tipo !== 'argomento' && c.tipo === 'argomento')) best = { corso: c, lezione: membri(c)[chiave(q)] };
    });
    return best;
  }
  function risposte(storico) {
    return Object.keys(storico).reduce(function (a, k) { return a + storico[k][0] + storico[k][1]; }, 0);
  }

  var api = { chiave: chiave, voce: voce, membri: membri, contiene: contiene, registra: registra, daErrori: daErrori,
              stato: stato, consigliati: consigliati, dove: dove, risposte: risposte };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Corsi = api;
})(this);
