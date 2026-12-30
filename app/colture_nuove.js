/* Colture aggiunte dopo il modello (cavoli, bietola, carota, legumi, noce...): lettore supplementare.
   Il modello pubblicato conosce 56 colture e non si cambia (sono 494 MB da riscaricare). Per le colture nuove c'è un
   lettore lineare, piccolissimo (app/data/colture_nuove.json, circa 160 KB), che guarda l'impronta BioCLIP 2 della foto:
   la stessa che il modello calcola già per le specie dal nome, quindi non costa tempo in più.
   Il lettore sceglie fra tutte le colture, vecchie e nuove. Se la foto sembra una coltura nuova con probabilità G,
   le colture del modello valgono (1 - G) del loro peso e le nuove prendono la quota del lettore.
   Senza il file, senza l'impronta o con dati incoerenti non cambia niente: l'app resta quella di prima. */
(function (g) {
  'use strict';
  var D = null;

  function b64(s) {
    if (typeof atob === 'function') { var bin = atob(s), o = new Int8Array(bin.length); for (var i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; }
    var buf = Buffer.from(s, 'base64'); return new Int8Array(buf.buffer, buf.byteOffset, buf.length);
  }

  // dati: contenuto di colture_nuove.json; readers: DATA.readers (si aggiungono in memoria le classi nuove alla coltura).
  // Ritorna true se il lettore è attivo. readers.json non cambia: le classi del modello restano 56.
  function carica(dati, readers) {
    D = null;
    try {
      if (!dati || !readers || !readers.plant || !dati.classi || !dati.classi.length) return false;
      var vecchie = readers.plant.classes, nV = vecchie.length, nN = dati.classi.length, n = nV + nN, dim = dati.dim;
      if (dati.vecchie !== nV || dati.etichette.length !== n) return false;
      for (var i = 0; i < nV; i++) if (dati.etichette[i] !== vecchie[i].label) return false;  // ordine delle colture cambiato: il lettore non vale
      var w = b64(dati.pesi);
      if (w.length !== n * dim || dati.scala.length !== n || dati.bias.length !== n) return false;
      var nuove = dati.classi.map(function (c, k) {
        if (dati.etichette[nV + k] !== c.label) throw new Error('etichette');
        return { label: c.label, name: c.name, taxonomy_id: c.taxonomy_id || null, family: c.family || null, gruppo: c.gruppo || null, nuova: true };
      });
      D = { w: w, scala: dati.scala, bias: dati.bias, dim: dim, nV: nV, nN: nN, n: n, misure: dati.misure || {}, modo: dati.modo || 'mix', nuove: nuove,
            sp1: +dati.spinta_modello || 0 };
      if (!readers.plant.classes.some(function (c) { return c.nuova; })) readers.plant.classes = vecchie.concat(nuove);
      return true;
    } catch (e) { D = null; return false; }
  }

  function attivo() { return !!D; }

  // probabilità del lettore lineare su tutte le colture (vecchie + nuove), dall'impronta BioCLIP 2 (non serve normalizzata);
  // pm = probabilità più alta che il modello dà a una sua coltura: più è sicuro, più prove servono per una coltura nuova
  function lettore(f, pm) {
    var dim = D.dim, nrm = 0, i, j;
    for (i = 0; i < dim; i++) nrm += f[i] * f[i];
    nrm = Math.sqrt(nrm) || 1;
    var z = new Array(D.n), mx = -Infinity;
    for (j = 0; j < D.n; j++) {
      var s = 0, o = j * dim;
      for (i = 0; i < dim; i++) s += D.w[o + i] * f[i];
      z[j] = D.scala[j] * s / nrm + D.bias[j] - (j >= D.nV ? D.sp1 * pm : 0);
      if (z[j] > mx) mx = z[j];
    }
    var sum = 0;
    for (j = 0; j < D.n; j++) { z[j] = Math.exp(z[j] - mx); sum += z[j]; }
    for (j = 0; j < D.n; j++) z[j] /= sum;
    return z;
  }

  // res.plant (56 valori) + res.bioclip2 (impronta) -> res.plant con le colture nuove in coda; res.coltureNuove = {G, q}
  function estendi(res) {
    if (!D || !res || !res.plant) return res;
    if (res.plant.length !== D.nV) return res;  // già esteso o forma inattesa
    var zero = [], k;
    for (k = 0; k < D.nN; k++) zero.push(0);
    var f = res.bioclip2;
    if (!f || f.length !== D.dim) { res.plant = res.plant.concat(zero); return res; }
    try {
      var pm = 0;
      for (k = 0; k < D.nV; k++) if (res.plant[k] > pm) pm = res.plant[k];
      var q = lettore(f, pm), G = 0;
      for (k = D.nV; k < D.n; k++) G += q[k];
      var qMax = 0, kMax = 0;
      for (k = 0; k < D.n; k++) if (q[k] > qMax) { qMax = q[k]; kMax = k; }
      // modo "porta": la coltura nuova conta solo se il lettore la mette al primo posto fra tutte
      if (D.modo === 'porta' && kMax < D.nV) G = 0;
      var out = new Array(D.n);
      for (k = 0; k < D.nV; k++) out[k] = res.plant[k] * (1 - G);
      for (k = D.nV; k < D.n; k++) out[k] = G > 0 ? q[k] : 0;
      res.plant = out;
      res.coltureNuove = { G: G, prima: kMax < D.nV ? 0 : 1 };
    } catch (e) { res.plant = res.plant.concat(zero); }
    return res;
  }

  g.ColtureNuove = {
    carica: carica, attivo: attivo, estendi: estendi,
    misure: function () { return D ? D.misure : null; },
    nuove: function () { return D ? D.nuove : []; },
    ePerNuova: function (label) { return !!D && D.nuove.some(function (c) { return c.label === label; }); },
    // frase per il risultato: da dove viene la risposta e quanto è stata giusta sulle foto di prova
    nota: function (label) {
      var p = D && D.misure && D.misure.per_coltura && D.misure.per_coltura[label];
      return 'Coltura aggiunta dopo il modello: la riconosce un lettore supplementare' + (p && p[1] ? ' (sulle foto di prova di iNaturalist giusta ' + p[0] + ' volte su ' + p[1] + ')' : '') + '.';
    },
    _lettore: function (f) { return D ? lettore(f) : null; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.ColtureNuove;
})(typeof window !== 'undefined' ? window : globalThis);
