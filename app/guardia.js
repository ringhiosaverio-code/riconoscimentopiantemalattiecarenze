/* PlantCare, guardia: registro degli errori e rimedio se l'app non parte. Si carica per primo, prima di ogni altro script.
 * Tutto resta nel telefono (localStorage): serve a capire cosa è successo quando l'app si blocca, e a ripararla con un tocco. */
(function (g) {
  'use strict';
  var CH = 'plantcare-errori', MAX = 30;
  function leggi() { try { return JSON.parse(localStorage.getItem(CH) || '[]') || []; } catch (e) { return []; } }
  function registra(tipo, msg, dove) {
    try {
      var l = leggi();
      l.push({ t: Date.now(), tipo: tipo, msg: String(msg == null ? '' : msg).slice(0, 300), dove: dove ? String(dove).slice(0, 120) : '' });
      localStorage.setItem(CH, JSON.stringify(l.slice(-MAX)));
    } catch (e) { /* senza memoria nel telefono si va avanti lo stesso */ }
  }
  function cancella() { try { localStorage.removeItem(CH); } catch (e) { /* come sopra */ } }
  // Toglie dal telefono le copie dell'app e il service worker (non il modello: pesa 700 MB) e ricarica da internet.
  function ripara() {
    var fatto = function () { location.reload(); };
    var p = [];
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      p.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
    }
    if (g.caches) {
      p.push(caches.keys().then(function (ks) {
        return Promise.all(ks.filter(function (k) { return k.indexOf('plantcare-app-') === 0; }).map(function (k) { return caches.delete(k); }));
      }));
    }
    Promise.all(p).then(fatto, fatto);
  }
  g.addEventListener('error', function (ev) {
    var t = ev.target;
    if (t && t !== g && (t.src || t.href)) registra('file', 'non caricato: ' + (t.src || t.href).split('/').slice(-2).join('/'));
    else registra('errore', ev.message, String(ev.filename || '').split('/').pop() + ':' + ev.lineno);
  }, true);
  g.addEventListener('unhandledrejection', function (ev) { var r = ev.reason; registra('promessa', r && (r.message || r.msg) || r); });
  // se dopo 20 secondi l'app non è partita (script mancante, copie miste di versioni diverse) si offre il rimedio
  setTimeout(function () {
    if (g.__plantcareAvviato || !document.body) return;
    var d = document.createElement('div');
    d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#fff;color:#1b2b3a;border:2px solid #003468;border-radius:14px;padding:14px;font:16px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)';
    d.innerHTML = "<strong>L'app non è partita bene.</strong><p style=\"margin:6px 0 10px\">Succede se il telefono ha ancora una copia vecchia. Con internet attivo tocca «Ripara»: l'app si aggiorna e riparte (il modello resta nel telefono).</p>" +
      '<button type="button" id="gd-ripara" style="font:inherit;padding:10px 16px;border-radius:10px;border:0;background:#003468;color:#fff;margin-right:8px">Ripara</button>' +
      '<button type="button" id="gd-ricarica" style="font:inherit;padding:10px 16px;border-radius:10px;border:1px solid #003468;background:#fff;color:#003468">Ricarica</button>';
    document.body.appendChild(d);
    document.getElementById('gd-ripara').onclick = ripara;
    document.getElementById('gd-ricarica').onclick = function () { location.reload(); };
  }, 20000);
  g.Guardia = { registra: registra, elenco: leggi, cancella: cancella, ripara: ripara };
})(window);
