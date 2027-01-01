/* Voce registrata e «salva per la campagna»: le uniche richieste di rete delle video-lezioni.
   La voce (cartella voce/ del repository, fuori dal sito) si scarica quando serve e resta nella copia «plantcare-campagna»,
   che gli aggiornamenti dell'app non cancellano; «Salva per la campagna» ci mette in anticipo foto e voce di una lezione o
   di un gruppo. Se non c'è rete o non c'è la copia, la lezione si vede lo stesso, con la voce del telefono o senza voce. */
(function (root) {
  'use strict';
  var NOME = 'plantcare-campagna', pronti = {}, inCorso = {}, muto = null;

  function copia() { return root.caches ? root.caches.open(NOME).catch(function () { return null; }) : Promise.resolve(null); }
  function prendi(url) {  // dalla copia nel telefono, altrimenti dalla rete (e si conserva)
    return copia().then(function (c) {
      return (c ? c.match(url) : Promise.resolve(null)).then(function (r) {
        if (r) return r;
        return root.fetch(url, { mode: 'cors' }).then(function (x) {
          if (!x.ok) throw new Error('risposta ' + x.status);
          return c ? c.put(url, x.clone()).then(function () { return x; }, function () { return x; }) : x;
        });
      });
    });
  }
  // indirizzo «blob:» di un file audio (il tipo si dichiara qui: il repository non lo dice)
  function audio(url) {
    if (pronti[url]) return Promise.resolve(pronti[url]);
    if (!inCorso[url]) inCorso[url] = prendi(url).then(function (r) { return r.arrayBuffer(); }).then(function (b) {
      delete inCorso[url];
      pronti[url] = root.URL.createObjectURL(new root.Blob([b], { type: 'audio/mp4' }));
      return pronti[url];
    }, function (e) { delete inCorso[url]; throw e; });
    return inCorso[url];
  }
  function pronto(url) { return pronti[url] || null; }
  // un attimo di silenzio (wav): serve ai telefoni che fanno suonare solo subito dopo un tocco
  function silenzio() {
    if (muto) return muto;
    var n = 400, b = new Uint8Array(44 + n), v = new DataView(b.buffer), i;
    var testo = function (o, t) { for (var k = 0; k < t.length; k++) b[o + k] = t.charCodeAt(k); };
    testo(0, 'RIFF'); v.setUint32(4, 36 + n, true); testo(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    testo(36, 'data'); v.setUint32(40, n, true);
    for (i = 44; i < b.length; i++) b[i] = 128;
    muto = root.URL.createObjectURL(new root.Blob([b], { type: 'audio/wav' }));
    return muto;
  }

  // tutti i file di queste lezioni: voce (dal repository) e foto (dal sito)
  function fileDi(lezioni, dati) {
    var base = dati.voce_base || '', out = [], visti = {};
    var metti = function (url) { if (!visti[url]) { visti[url] = 1; out.push(url); } };
    lezioni.forEach(function (l) {
      if (base) Object.keys(l.voce || {}).forEach(function (k) { metti(base + l.voce[k].f); });
      (l.foto || []).forEach(function (g) { g.voci.forEach(function (v) { metti('app/' + v.img); }); });
      (l.quiz_foto || []).forEach(function (q) { metti('app/' + q.img); });
    });
    if (base && out.length && dati.voce_comune && dati.voce_comune.dal) metti(base + dati.voce_comune.dal.f);
    return out;
  }
  // quanto si scarica (byte): voce e foto
  function peso(lezioni) {
    return lezioni.reduce(function (a, l) {
      return Object.keys(l.voce || {}).reduce(function (b, k) { return b + (l.voce[k].b || 0); }, a + (l.peso_foto || 0));
    }, 0);
  }
  function testoMB(b) { var mb = b / 1e6; return (mb < 10 ? Math.max(0.1, mb).toFixed(1).replace('.', ',') : String(Math.round(mb))) + ' MB'; }
  function mancanti(files) {
    return copia().then(function (c) {
      if (!c) return files;
      return Promise.all(files.map(function (u) { return c.match(u).then(function (r) { return r ? null : u; }); }))
        .then(function (x) { return x.filter(Boolean); });
    });
  }
  function salva(files, avanzamento) {  // quattro alla volta
    var coda = files.slice(), fatti = 0, errori = 0;
    function uno() {
      var u = coda.shift();
      if (!u) return Promise.resolve();
      return prendi(u).then(function () { fatti++; }, function () { errori++; })
        .then(function () { if (avanzamento) avanzamento(fatti + errori, files.length); return uno(); });
    }
    return Promise.all([uno(), uno(), uno(), uno()]).then(function () { return { fatti: fatti, errori: errori }; });
  }
  // i riquadri «.lz-salva» di una pagina: la lezione aperta, o un gruppo intero (data-gruppo)
  function collegaSalva(box, lezioni, dati) {
    var doc = root.document;
    if (!doc || !root.caches) return;
    Array.prototype.forEach.call(box.querySelectorAll('.lz-salva'), function (el) {
      var g = el.getAttribute('data-gruppo'), ls = g ? dati.lezioni.filter(function (l) { return l.gruppo === g; }) : lezioni;
      var files = fileDi(ls, dati);
      if (!files.length) return;
      var b = doc.createElement('button'), s = doc.createElement('span');
      b.type = 'button'; b.className = 'secondary lz-salva-b';
      s.className = 'muted small'; s.setAttribute('role', 'status');
      el.innerHTML = ''; el.appendChild(b); el.appendChild(s);
      var etichetta = function () {
        return mancanti(files).then(function (m) {
          b.disabled = !m.length;
          b.textContent = m.length ? (g ? 'Salva tutto il gruppo sul telefono' : 'Salva per la campagna') + ' (' + testoMB(peso(ls)) + ')' : '✓ Salvata sul telefono';
          if (!m.length) s.textContent = 'Foto e voce si vedono anche senza rete.';
          return m;
        });
      };
      b.addEventListener('click', function () {
        b.disabled = true;
        if (root.navigator && root.navigator.storage && root.navigator.storage.persist) root.navigator.storage.persist().catch(function () {});
        mancanti(files).then(function (m) { return salva(m, function (n, tot) { s.textContent = n + ' di ' + tot + ' file…'; }); })
          .then(function (r) { return etichetta().then(function (m) { if (m.length) s.textContent = 'Non scaricati ' + r.errori + ' file: riprova con la rete.'; }); });
      });
      etichetta();
    });
  }

  var API = { NOME: NOME, audio: audio, pronto: pronto, silenzio: silenzio, fileDi: fileDi, peso: peso, testoMB: testoMB, mancanti: mancanti, salva: salva, collegaSalva: collegaSalva };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.LezioniRete = API;
})(typeof window !== 'undefined' ? window : this);
