/* PlantCare, motore del modello: parte comune alla pagina e al worker (app/motore.js, app/motore-lavoro.js).
 *
 * Il modello (app/model, app/secondo) è un solo file ONNX diviso in parti da 50 MB. ONNX Runtime di solito vuole i
 * byte interi in un unico buffer e poi ne fa altre copie: in memoria il modello pesa circa quattro volte il suo
 * file (con 480 MB il browser arrivava a oltre 2 GB e sui telefoni la pagina si chiudeva da sola).
 * Qui il file si legge "a pezzi": si cammina sui campi del protobuf, i pesi grandi (raw_data) si tolgono dal grafo e
 * si sostituiscono con un riferimento a dati esterni (file, posizione, lunghezza) che punta alla parte che già li
 * contiene. Il grafo resta di pochi MB e le parti si passano a ONNX Runtime così come sono: niente buffer unico da
 * 500 MB, niente copia del file nella memoria di WebAssembly. I pesi sono gli stessi byte, quindi i risultati sono
 * identici. I pochi pesi a cavallo di due parti si copiano in un file a parte.
 * I file del modello pubblicati non cambiano: chi li ha già nel telefono non deve riscaricarli.
 */
(function (g) {
  'use strict';

  var MINIMO = 2048;  // i pesi più piccoli restano dentro il grafo

  // ---------------------------------------------------------------- lettura del protobuf attraverso le parti
  function Lettore(parti, inizi) {
    this.parti = parti; this.inizi = inizi; this.k = 0;
    this.tot = inizi[inizi.length - 1] + parti[parti.length - 1].length;
  }
  Lettore.prototype.indice = function (p) {  // parte che contiene il byte in posizione p
    var inizi = this.inizi, k = this.k;
    if (p >= inizi[k] && (k + 1 === inizi.length || p < inizi[k + 1])) return k;
    k = 0;
    while (k + 1 < inizi.length && inizi[k + 1] <= p) k++;
    this.k = k;
    return k;
  };
  Lettore.prototype.fineParte = function (k) { return k + 1 < this.inizi.length ? this.inizi[k + 1] : this.tot; };
  Lettore.prototype.byte = function (p) { var k = this.indice(p); return this.parti[k][p - this.inizi[k]]; };
  Lettore.prototype.varint = function (p) {  // [valore, posizione dopo]
    var r = 0, m = 1;
    for (var i = 0; i < 10; i++) {
      var c = this.byte(p++);
      r += (c & 0x7f) * m;
      if (c < 0x80) return [r, p];
      m *= 128;
    }
    throw new Error('numero troppo lungo');
  };
  Lettore.prototype.copia = function (a, b) {  // byte da a a b (b escluso), anche a cavallo di due parti
    var out = new Uint8Array(b - a), o = 0;
    while (a < b) {
      var k = this.indice(a), m = Math.min(b, this.fineParte(k));
      out.set(this.parti[k].subarray(a - this.inizi[k], m - this.inizi[k]), o);
      o += m - a; a = m;
    }
    return out;
  };
  // campi del messaggio che sta fra a e b: { n: numero, w: tipo, ini, dato (inizio del contenuto), fine, v: valore o lunghezza }
  Lettore.prototype.campi = function (a, b) {
    var out = [];
    while (a < b) {
      var ini = a, t = this.varint(a), n = Math.floor(t[0] / 8), w = t[0] % 8, dato, fine, v = 0, x;
      a = t[1];
      if (w === 0) { x = this.varint(a); v = x[0]; dato = a; fine = x[1]; }
      else if (w === 2) { x = this.varint(a); v = x[0]; dato = x[1]; fine = dato + v; }
      else if (w === 1) { dato = a; fine = a + 8; }
      else if (w === 5) { dato = a; fine = a + 4; }
      else throw new Error('tipo di campo non gestito: ' + w);
      if (fine > b) throw new Error('campo oltre la fine');
      out.push({ n: n, w: w, ini: ini, dato: dato, fine: fine, v: v });
      a = fine;
    }
    return out;
  };

  // ---------------------------------------------------------------- scrittura del protobuf
  function scriviVarint(n) {
    var o = [];
    while (n >= 128) { o.push((n % 128) | 0x80); n = Math.floor(n / 128); }
    o.push(n);
    return Uint8Array.from(o);
  }
  function etichetta(n, w) { return scriviVarint(n * 8 + w); }
  function testo(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }  // ASCII
  function unisci(lista) {
    var tot = 0, o = 0, i;
    for (i = 0; i < lista.length; i++) tot += lista[i].length;
    var out = new Uint8Array(tot);
    for (i = 0; i < lista.length; i++) { out.set(lista[i], o); o += lista[i].length; }
    return out;
  }
  function campoTesto(n, s) { var t = testo(s); return unisci([etichetta(n, 2), scriviVarint(t.length), t]); }
  function voce(chiave, valore) {  // external_data (campo 13 di TensorProto): coppia chiave/valore
    var corpo = unisci([campoTesto(1, chiave), campoTesto(2, valore)]);
    return unisci([etichetta(13, 2), scriviVarint(corpo.length), corpo]);
  }
  var DATI_ESTERNI = unisci([etichetta(14, 0), scriviVarint(1)]);  // data_location = EXTERNAL

  // Riscrive il modello: grafo piccolo con riferimenti alle parti. parti: Uint8Array[] (in ordine), nome: prefisso dei
  // file esterni ("nome.0", "nome.1", … e "nome.x" per i pesi a cavallo di due parti).
  // Ritorna { grafo, extra, stat }; solleva un errore se il file non è fatto come ci si aspetta (si usa allora il modo vecchio).
  function riscrivi(parti, nome, minimo) {
    minimo = minimo || MINIMO;
    var inizi = [], tot = 0;
    parti.forEach(function (p) { inizi.push(tot); tot += p.length; });
    var L = new Lettore(parti, inizi), out = [], extra = [], extraLen = 0, trovato = false;
    var stat = { grandi: 0, inParte: 0, aCavallo: 0, byteExtra: 0, byte: tot };
    L.campi(0, tot).forEach(function (c) {
      if (c.n !== 7 || c.w !== 2) { out.push(L.copia(c.ini, c.fine)); return; }  // tutto tranne il grafo (ModelProto.graph)
      trovato = true;
      var gr = [];
      L.campi(c.dato, c.fine).forEach(function (c2) {
        if (c2.n !== 5 || c2.w !== 2 || c2.v < minimo) { gr.push(L.copia(c2.ini, c2.fine)); return; }  // non è un peso grande
        var t = [], raw = null, esterno = false;
        L.campi(c2.dato, c2.fine).forEach(function (c3) {
          if (c3.n === 9 && c3.w === 2 && c3.v >= minimo) { raw = c3; return; }  // raw_data
          if (c3.n === 14 && c3.w === 0) { if (c3.v === 1) esterno = true; return; }  // data_location: lo scriviamo noi (di solito è 0, "dentro")
          if (c3.n === 13) esterno = true;                                           // external_data: peso già con dati esterni
          t.push(L.copia(c3.ini, c3.fine));
        });
        if (!raw || esterno) { gr.push(L.copia(c2.ini, c2.fine)); return; }
        var k = L.indice(raw.dato), loc, o;
        if (raw.dato + raw.v <= L.fineParte(k)) { loc = nome + '.' + k; o = raw.dato - inizi[k]; stat.inParte++; }
        else {  // a cavallo di due parti: copia nel file a parte
          loc = nome + '.x'; o = extraLen;
          extra.push(L.copia(raw.dato, raw.dato + raw.v)); extraLen += raw.v;
          stat.aCavallo++; stat.byteExtra += raw.v;
        }
        t.push(voce('location', loc), voce('offset', String(o)), voce('length', String(raw.v)), DATI_ESTERNI);
        var corpo = unisci(t);
        gr.push(unisci([etichetta(5, 2), scriviVarint(corpo.length), corpo]));
        stat.grandi++;
      });
      var corpoG = unisci(gr);
      out.push(unisci([etichetta(7, 2), scriviVarint(corpoG.length), corpoG]));
    });
    if (!trovato || !stat.grandi) throw new Error('grafo senza pesi grandi');
    return { grafo: unisci(out), extra: unisci(extra), stat: stat };
  }

  // Libera subito la memoria di un buffer (senza aspettare che il browser se ne accorga).
  function libera(u8) {
    try { if (u8 && u8.buffer && typeof u8.buffer.transfer === 'function') u8.buffer.transfer(0); } catch (e) { /* si libera da sola più tardi */ }
  }

  // ---------------------------------------------------------------- parti: dalla memoria permanente o dalla rete
  // cfg: { urls, byte, inizi (facoltativo), cache (nome), avanza(scaricati, totale), parallelo }
  // Ritorna le parti come Uint8Array, nell'ordine. Ogni parte si controlla sulla lunghezza attesa: se è rovinata
  // si toglie dalla memoria e si riscarica.
  function caricaParti(cfg) {
    var urls = cfg.urls, inizi = cfg.inizi && cfg.inizi.length === urls.length ? cfg.inizi : null, tot = cfg.byte || 0;
    var attese = urls.map(function (u, i) { return inizi && tot ? (i + 1 < inizi.length ? inizi[i + 1] : tot) - inizi[i] : 0; });
    var got = urls.map(function () { return 0; }), ultimo = 0, risultato = new Array(urls.length);
    function somma() { return got.reduce(function (a, b) { return a + b; }, 0); }
    function avanza(forza) {
      var ora = Date.now();
      if (!cfg.avanza || (!forza && ora - ultimo < 200)) return;
      ultimo = ora; cfg.avanza(somma(), tot || somma());
    }
    function daRete(cache, url, i) {
      return fetch(url).then(function (r) {
        if (!r.ok) { var e = new Error('modello'); e.rete = true; throw e; }
        var attesa = attese[i], buf, n = 0;
        if (!r.body || !r.body.getReader) {
          return r.arrayBuffer().then(function (ab) { got[i] = ab.byteLength; return new Uint8Array(ab); });
        }
        if (attesa) buf = new Uint8Array(attesa);
        var lettore = r.body.getReader(), pezzi = [];
        function pompa() {
          return lettore.read().then(function (x) {
            if (x.done) {
              if (buf) return n === attesa ? buf : buf.subarray(0, n);
              var out = new Uint8Array(n), o = 0;
              pezzi.forEach(function (p) { out.set(p, o); o += p.length; });
              return out;
            }
            if (buf) { if (n + x.value.length > attesa) throw new Error('modello'); buf.set(x.value, n); } else pezzi.push(x.value);
            n += x.value.length; got[i] = n; avanza(false);
            return pompa();
          });
        }
        return pompa();
      }).then(function (b) {
        if (attese[i] && b.length !== attese[i]) throw new Error('modello');
        if (cache) cache.put(url, new Response(b, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(function () {});
        return b;
      });
    }
    function parte(cache, url, i) {
      var dallaCache = cache ? cache.match(url).catch(function () { return null; }) : Promise.resolve(null);
      return dallaCache.then(function (hit) {
        if (!hit) return daRete(cache, url, i);
        return hit.arrayBuffer().then(function (ab) {
          if (attese[i] && ab.byteLength !== attese[i]) {  // parte rovinata: via dalla memoria e si riscarica
            cache.delete(url).catch(function () {});
            return daRete(cache, url, i);
          }
          got[i] = ab.byteLength;
          return new Uint8Array(ab);
        });
      }).then(function (b) { risultato[i] = b; avanza(false); });
    }
    var apri = (typeof caches !== 'undefined') ? caches.open(cfg.cache).catch(function () { return null; }) : Promise.resolve(null);
    return apri.then(function (cache) {
      // via le versioni vecchie del modello dalla memoria
      if (cache) cache.keys().then(function (ks) { ks.forEach(function (rq) { if (urls.indexOf(rq.url) < 0) cache.delete(rq); }); }).catch(function () {});
      var prossima = 0, par = Math.max(1, cfg.parallelo || 3);
      function lavora() {
        if (prossima >= urls.length) return Promise.resolve();
        var i = prossima++;
        return parte(cache, urls[i], i).then(lavora);
      }
      var lavori = []; for (var j = 0; j < Math.min(par, urls.length); j++) lavori.push(lavora());
      return Promise.all(lavori);
    }).then(function () { avanza(true); return risultato; });
  }

  // ---------------------------------------------------------------- sessione di ONNX Runtime
  // ort: ONNX Runtime già caricato (pagina o worker). Ritorna { sessione, stat }.
  function creaSessioneDaParti(ort, cfg, parti) {
    var base = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    return Promise.resolve(parti).then(function (parti) {
      var r = null;
      try { r = riscrivi(parti, cfg.nome || 'modello'); } catch (e) { r = null; if (g.console) console.warn('modello: lettura a pezzi non riuscita, si usa il modo intero', e); }
      if (r) {
        var ext = parti.map(function (d, i) { return { path: (cfg.nome || 'modello') + '.' + i, data: d }; });
        if (r.extra.length) ext.push({ path: (cfg.nome || 'modello') + '.x', data: r.extra });
        var opz = Object.assign({}, base, { externalData: ext });
        return ort.InferenceSession.create(r.grafo, opz).then(function (s) {
          parti.forEach(libera); libera(r.extra); libera(r.grafo);
          return { sessione: s, stat: r.stat };
        }, function (e) { parti.forEach(libera); throw e; });
      }
      // modo intero: un buffer solo, riempito parte per parte (ogni parte si libera appena copiata)
      var tot = parti.reduce(function (a, p) { return a + p.length; }, 0), tutto = new Uint8Array(tot), o = 0;
      parti.forEach(function (p) { tutto.set(p, o); o += p.length; libera(p); });
      return ort.InferenceSession.create(tutto, base).then(function (s) { libera(tutto); return { sessione: s, stat: { intero: true, byte: tot } }; });
    });
  }

  function creaSessione(ort, cfg) { return caricaParti(cfg).then(function (parti) { return creaSessioneDaParti(ort, cfg, parti); }); }

  g.MotoreComune = { riscrivi: riscrivi, caricaParti: caricaParti, creaSessione: creaSessione, creaSessioneDaParti: creaSessioneDaParti, libera: libera, MINIMO: MINIMO };
})(typeof self !== 'undefined' ? self : this);
