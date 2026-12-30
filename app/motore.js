/* PlantCare, motore del modello: lato pagina. Apre il modello in un worker (app/motore-lavoro.js), fuori dalla pagina:
 * la pagina non si blocca durante l'analisi e la memoria del modello non pesa su di lei. Se il browser non lascia
 * avviare il worker, si apre nella pagina (stessa lettura a pezzi: app/motore-comune.js).
 * Motore.apri({ cartella, cache, chiave, intero, avanza(scaricati, totale), preparo() }) → sessione con
 *   run({ image: { data: Float32Array, dims } }) → Promise di { uscita: { data, dims } }   (come ONNX Runtime)
 *   rilascia()      libera il modello e la sua memoria
 *   morta           vero se il motore si è fermato (memoria finita): si riapre con un nuovo Motore.apri
 *   modo            'worker' o 'pagina'
 */
(function (g) {
  'use strict';
  var V = '', CHIAVE_UN_THREAD = 'plantcare-un-thread';
  try { var cs = document.currentScript; if (cs && cs.src && cs.src.indexOf('?') > 0) V = cs.src.slice(cs.src.indexOf('?')); } catch (e) { /* senza versione */ }
  function assoluto(rel) { return new URL(rel, document.baseURI).href; }
  function erroreMotore(msg) { var e = new Error(msg); e.motore = true; return e; }

  // elenco delle parti: dalla rete, altrimenti quello salvato l'ultima volta (senza rete)
  function manifesto(m) {
    return fetch(m.cartella + 'parti.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (p) {
        try { if (p) localStorage.setItem(m.chiave, JSON.stringify(p)); else p = JSON.parse(localStorage.getItem(m.chiave) || 'null'); } catch (e) { /* senza memoria si va avanti lo stesso */ }
        var parti = p && p.parti ? p.parti : [m.intero], v = p && p.versione ? p.versione : 'senza-versione';
        return {
          urls: parti.map(function (f) { return assoluto(m.cartella + f + '?v=' + v); }),
          byte: p && p.byte || 0, inizi: p && p.inizi || null, nome: m.intero
        };
      });
  }
  function unThread() { try { return localStorage.getItem(CHIAVE_UN_THREAD) === '1'; } catch (e) { return false; } }

  // ---------------------------------------------------------------- sessione nel worker
  function SessioneWorker(w) { this.w = w; this.n = 0; this.pend = {}; this.morta = false; this.modo = 'worker'; this.info = null; }
  SessioneWorker.prototype.avvia = function (info) {
    var s = this;
    this.info = info;
    this.w.onmessage = function (ev) {
      var d = ev.data, p = d && s.pend[d.id];
      if (!p) return;
      delete s.pend[d.id]; clearTimeout(p.timer);
      if (d.t === 'fatto') p.ok(d.out); else p.no(erroreMotore(d.msg || 'errore del motore'));
    };
    this.w.onerror = this.w.onmessageerror = function (ev) { s.cade(ev && ev.message || 'errore del motore'); };
  };
  SessioneWorker.prototype.cade = function (msg) {  // il worker si è fermato (di solito: memoria del telefono finita)
    this.morta = true;
    var s = this;
    Object.keys(this.pend).forEach(function (id) { var p = s.pend[id]; delete s.pend[id]; clearTimeout(p.timer); p.no(erroreMotore('Il motore si è fermato: ' + msg)); });
    try { this.w.terminate(); } catch (e) { /* già chiuso */ }
  };
  SessioneWorker.prototype.run = function (feeds) {
    var s = this;
    if (s.morta) return Promise.reject(erroreMotore('Il motore si è fermato.'));
    return new Promise(function (ok, no) {
      var id = ++s.n, f = {}, tr = [];
      Object.keys(feeds).forEach(function (k) { f[k] = { data: feeds[k].data, dims: feeds[k].dims }; tr.push(feeds[k].data.buffer); });
      s.pend[id] = { ok: ok, no: no, timer: setTimeout(function () { s.cade('tempo scaduto'); }, 240000) };
      try { s.w.postMessage({ t: 'esegui', id: id, feeds: f }, tr); } catch (e) { delete s.pend[id]; no(erroreMotore(String(e))); }
    });
  };
  SessioneWorker.prototype.rilascia = function () { this.cade('chiuso'); };

  // Avvia il worker e gli fa aprire il modello. Errori: { rete: true } se manca la rete (inutile riprovare in altro modo),
  // { motore: true, fase: 'avvio' | 'preparazione' } se il motore non parte o non riesce a preparare il modello.
  function daWorker(cfg, m) {
    return new Promise(function (ok, no) {
      var w, finito = false, timer = null, sess;
      try { w = new Worker(assoluto('app/motore-lavoro.js' + V)); } catch (e) { return no({ motore: true, fase: 'avvio', msg: String(e) }); }
      sess = new SessioneWorker(w);
      function fine(errore) {
        if (finito) return;
        finito = true; clearTimeout(timer);
        if (errore) { try { w.terminate(); } catch (e) { /* già chiuso */ } no(errore); } else ok(sess);
      }
      var fase = 'avvio';
      function scadenza(ms) { clearTimeout(timer); timer = setTimeout(function () { fine({ motore: true, fase: fase, msg: 'tempo scaduto (' + fase + ')' }); }, ms); }
      scadenza(20000);
      w.onmessage = function (ev) {
        var d = ev.data;
        if (d.t === 'avviato') { clearTimeout(timer); fase = 'scaricamento'; w.postMessage({ t: 'carica', cfg: cfg }); }  // scaricare può durare: niente scadenza, se la rete cade lo dice il worker
        else if (d.t === 'avanza') {
          if (d.preparo) { fase = 'preparazione'; scadenza(180000); if (m.preparo) m.preparo(); } else if (m.avanza) m.avanza(d.g, d.tot);
        }
        else if (d.t === 'pronto') { sess.avvia(d); fine(null); }
        else if (d.t === 'errore') fine(d.fase === 'rete' ? { rete: true, msg: d.msg } : { motore: true, fase: fase === 'preparazione' ? 'preparazione' : 'avvio', msg: d.msg });
      };
      w.onerror = function (ev) { fine({ motore: true, fase: fase === 'preparazione' ? 'preparazione' : 'avvio', msg: ev && ev.message || 'errore del worker' }); };
    });
  }

  // ---------------------------------------------------------------- sessione nella pagina (se il worker non parte)
  function SessioneDiretta(s, stat) { this.s = s; this.morta = false; this.modo = 'pagina'; this.info = { stat: stat, thread: g.ort && ort.env.wasm.numThreads }; }
  SessioneDiretta.prototype.run = function (feeds) {
    var f = {};
    Object.keys(feeds).forEach(function (k) { f[k] = new ort.Tensor('float32', feeds[k].data, feeds[k].dims); });
    return this.s.run(f).then(function (outs) {
      var o = {};
      Object.keys(outs).forEach(function (k) { o[k] = { data: outs[k].data, dims: outs[k].dims }; });
      return o;
    });
  };
  SessioneDiretta.prototype.rilascia = function () { this.morta = true; try { this.s.release(); } catch (e) { /* già libero */ } };

  function diretto(cfg) {
    if (typeof g.ort === 'undefined') return Promise.reject(erroreMotore('Motore non disponibile.'));
    ort.env.wasm.wasmPaths = cfg.wasmPaths;
    var nc = navigator.hardwareConcurrency || 1;
    ort.env.wasm.numThreads = g.crossOriginIsolated && !cfg.unThread ? Math.max(1, Math.min(4, nc - 1)) : 1;
    return MotoreComune.creaSessione(ort, cfg).then(function (r) { return new SessioneDiretta(r.sessione, r.stat); });
  }

  function apri(m) {
    return manifesto(m).then(function (cfg) {
      cfg.cache = m.cache; cfg.avanza = null; cfg.wasmPaths = assoluto('app/ort/'); cfg.unThread = unThread();
      var inWorker = typeof Worker !== 'undefined' && !m.senzaWorker;
      var primo = inWorker ? daWorker(cfg, m) : Promise.reject({ motore: true, fase: 'avvio', msg: 'senza worker' });
      return primo.catch(function (e) {
        if (e && e.rete) throw e;
        if (e && e.fase === 'preparazione' && !cfg.unThread) {  // forse sono i thread: si riprova con un processore solo e si ricorda
          return daWorker(Object.assign({}, cfg, { unThread: true }), m).then(function (s) {
            try { localStorage.setItem(CHIAVE_UN_THREAD, '1'); } catch (e2) { /* non importa */ }
            return s;
          });
        }
        throw e;
      }).catch(function (e) {
        if (e && e.rete) throw e;
        if (g.console) console.warn('motore: si apre nella pagina', e);
        return diretto(Object.assign({}, cfg, { avanza: m.avanza }));
      });
    });
  }

  function apriERegistra(m) {
    return apri(m).then(function (s) { g.Motore.ultima = { nome: m.intero, modo: s.modo, info: s.info }; return s; });
  }
  g.Motore = { apri: apriERegistra, versione: V, ultima: null };
})(window);
