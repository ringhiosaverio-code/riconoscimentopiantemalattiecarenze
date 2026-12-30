/* PlantCare, motore del modello in un worker (app/motore.js lo avvia): il modello vive qui, fuori dalla pagina.
 * Così la pagina non si blocca mentre il modello lavora (prima, con un solo processore, restava ferma anche 15-30
 * secondi per foto) e la memoria del modello non pesa sulla pagina. Messaggi dalla pagina:
 *   { t: 'carica', cfg }           scarica o apre le parti, prepara la sessione
 *   { t: 'esegui', id, feeds }     feeds: { nome: { data: Float32Array, dims } }
 *   { t: 'chiudi' }                libera tutto
 * Risposte: avviato, avanza, pronto, fatto, errore. */
'use strict';
var V = self.location.search;  // ?v=… del worker: vale anche per gli script che carica
importScripts('motore-comune.js' + V, 'ort/ort.wasm.min.js');
var sess = null;
function errore(e, extra) { var o = { t: 'errore', msg: String(e && e.message || e) }; for (var k in extra) o[k] = extra[k]; postMessage(o); }
self.onmessage = function (ev) {
  var m = ev.data;
  if (m.t === 'carica') {
    var cfg = m.cfg;
    cfg.avanza = function (g, tot) { postMessage({ t: 'avanza', g: g, tot: tot }); };
    var fase = 'rete';
    try {
      ort.env.wasm.wasmPaths = cfg.wasmPaths;
      // più processori solo se la pagina è isolata (sw.js) e il browser lascia creare worker dentro un worker
      var nc = self.navigator.hardwareConcurrency || 1;
      var thread = self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' && typeof Worker !== 'undefined' && !cfg.unThread;
      ort.env.wasm.numThreads = thread ? Math.max(1, Math.min(4, nc - 1)) : 1;
      cfg.thread = ort.env.wasm.numThreads;
    } catch (e) { return errore(e, { fase: 'motore' }); }
    MotoreComune.caricaParti(cfg).then(function (parti) {
      fase = 'motore';
      postMessage({ t: 'avanza', g: cfg.byte, tot: cfg.byte, preparo: true });
      return MotoreComune.creaSessioneDaParti(ort, cfg, parti);
    }).then(function (r) {
      sess = r.sessione;
      postMessage({ t: 'pronto', input: sess.inputNames, output: sess.outputNames, thread: cfg.thread, stat: r.stat });
    }).catch(function (e) { errore(e, { fase: e && e.rete ? 'rete' : fase }); });
  } else if (m.t === 'esegui') {
    if (!sess) return errore('motore non pronto', { id: m.id, fase: 'motore' });
    var feeds = {};
    Object.keys(m.feeds).forEach(function (k) { feeds[k] = new ort.Tensor('float32', m.feeds[k].data, m.feeds[k].dims); });
    sess.run(feeds).then(function (outs) {
      var o = {};
      Object.keys(outs).forEach(function (k) { o[k] = { data: new Float32Array(outs[k].data), dims: outs[k].dims }; });
      postMessage({ t: 'fatto', id: m.id, out: o });
    }).catch(function (e) { errore(e, { id: m.id, fase: 'motore' }); });
  } else if (m.t === 'chiudi') {
    var s = sess; sess = null;
    Promise.resolve(s && s.release && s.release()).catch(function () {}).then(function () { postMessage({ t: 'chiuso' }); });
  }
};
postMessage({ t: 'avviato' });
