/* Sezione «Cultivar» (Impara › Cultivar): le cultivar delle colture calabresi, per zona, con le foto dell'Atlante ARSSA e la sensibilità
   a malattie, insetti, clima e altro scritta nelle fonti. Dati: app/data/cultivar.json (da configs/cultivar_calabria.yaml e
   dall'atlante, con scripts/build_cultivar.py). Regole: niente sensibilità senza fonte; dove le fonti tacciono si scrive «nessun dato»;
   le foto sono solo quelle dell'atlante (riproduzione autorizzata citando la fonte) e non vanno in «Invia al cliente». */
(function () {
  'use strict';
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var ZONA_BREVE = { cosenza: 'Cosenza', cz_kr_vv: 'Catanzaro, Vibo, Crotone', reggio: 'Reggio' };
  var FATT = { bassa: ['molto difficile', 'cv-f-bassa'], media: ['possibile con aiuto', 'cv-f-media'], alta: ['abbastanza facile', 'cv-f-alta'] };
  var TIPO = { malattia: 'malattia', insetto: 'insetto', clima: 'clima', carenza: 'carenza', altro: 'altro' };
  var PASSO = 30;
  var ctx = null, D = null, liv = {}, ordine = {}, st = { ambito: '', coltura: '', zona: '', mese: '', cerca: '', foto: false, sens: false, n: PASSO }, visibili = [];

  function esc(s) { return ctx.esc(s); }
  function norm(s) { return String(s || '').replace(/\u2019/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function $(id) { return document.getElementById(id); }
  function cv(r) { return D.colture[r.coltura]; }

  // ------------------------------------------------------------------ fonti
  function breve(t) {
    var s = String(t).split(/[,:(]/)[0].trim();
    return s.length > 52 ? s.slice(0, 50) + '…' : s;
  }
  function fonteLink(id) {
    var f = D.fonti[id];
    if (!f) return '';
    return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" title="' + esc(f.titolo) + '">' + esc(breve(f.titolo)) + '</a>';
  }
  function fontiRiga(ids) { return '<span class="cv-fonti">Fonte: ' + ids.map(fonteLink).filter(Boolean).join(' · ') + '</span>'; }

  // ------------------------------------------------------------------ sensibilità
  function ordinate(r) {
    // a parità di livello: prima quanto è scritto nelle fonti regionali e di ricerca, poi i problemi con più pubblicazioni (OleaDB)
    function peso(x) { return (x.fonti.some(function (f) { return !/^(oleadb|vivc)_/.test(f); }) ? 1000 : 0) + (x.n || 0); }
    return r.sens.slice().sort(function (a, b) { return (ordine[a.livello] - ordine[b.livello]) || (peso(b) - peso(a)); });
  }
  function chip(s, lungo) {
    var l = liv[s.livello];
    return '<span class="cv-liv cv-t-' + esc(l.tono) + '" title="' + esc(TIPO[s.tipo] + ': ' + l.etichetta) + '">' + esc(s.cosa) + ': <b>' + esc(l.etichetta.toLowerCase()) + '</b>' +
      (s.discordante && !lungo ? ' · fonti discordanti' : '') + '</span>';
  }
  function chipsRiga(r) {
    if (!r.sens.length) return '<span class="cv-liv cv-t-nd">Sensibilità: nessun dato nelle fonti</span>';
    var o = ordinate(r), dentro = o.slice(0, 3);
    return dentro.map(function (s) { return chip(s); }).join('') + (o.length > 3 ? '<span class="cv-liv cv-t-nd">+' + (o.length - 3) + '</span>' : '');
  }

  // ------------------------------------------------------------------ scheda
  function corpo(r) {
    var h = [];
    h.push('<p><b>Dove si coltiva:</b> ' + (r.dove ? esc(r.dove) : (r.ambito === 'riferimento' ? 'cultivar di riferimento, non legata a una zona della Calabria.' : 'zona non indicata dalle fonti.')) + '</p>');
    if (r.uso) h.push('<p><b>Uso:</b> ' + esc(r.uso) + '</p>');
    if (r.descrizione) h.push('<p>' + esc(r.descrizione) + '</p>');
    if (r.caratteri.length) {
      h.push('<dl class="cv-dl">' + r.caratteri.map(function (c) { return '<dt>' + esc(c[0]) + '</dt><dd>' + esc(c[1]) + '</dd>'; }).join('') + '</dl>');
    }
    if (r.giudizio) h.push('<p><b>Giudizio della scheda:</b> ' + esc(r.giudizio) + '</p>');
    if (r.note) h.push('<p><b>Note:</b> ' + esc(r.note) + '</p>');
    h.push('<h4>A cosa è sensibile</h4>');
    if (!r.sens.length) {
      h.push('<p class="cv-nd">Nessun dato nelle fonti lette. Non vuol dire che non abbia problemi: vuol dire che nessuna fonte aperta li descrive per questa cultivar, e qui non si copia da altre.</p>');
    } else {
      h.push('<ul class="cv-sens">' + ordinate(r).map(function (s) {
        return '<li>' + chip(s, true) + (s.discordante ? ' <span class="cv-disc">fonti discordanti</span>' : '') +
          '<span class="cv-tipo">' + esc(TIPO[s.tipo]) + '</span>' + (s.nota ? '<span class="cv-nota">' + esc(s.nota) + '</span>' : '') + fontiRiga(s.fonti) + '</li>';
      }).join('') + '</ul>');
    }
    if (r.foto.length) {
      h.push('<h4>Foto</h4><div class="cv-foto">' + r.foto.map(function (f, i) {
        return '<img data-src="app/foto_cultivar/' + esc(f) + '" alt="' + esc(r.nome + ', foto ' + (i + 1) + ' di ' + r.foto.length) + '" loading="lazy" decoding="async">';
      }).join('') + '</div><p class="cv-cred">' + esc(D.credito_foto) + (r.atlante ? ' Scheda n. ' + r.atlante + ' dell\'atlante (pagina del PDF).' : '') + '</p>');
    } else {
      h.push('<p class="cv-nd">Nessuna foto con licenza aperta o permesso scritto: si usano le schede ufficiali indicate sotto.</p>');
    }
    h.push('<p class="cv-fonti-tutte"><b>Fonti di questa scheda:</b><br>' + r.fonti.map(fonteLink).join('<br>') + '</p>');
    return h.join('');
  }

  function voce(r) {
    var c = cv(r), zone = r.zone.length ? r.zone.map(function (z) { return ZONA_BREVE[z] || z; }).join(' · ') : (r.ambito === 'riferimento' ? 'di riferimento' : 'zona non indicata');
    var mini = r.mini ? '<img class="cv-mini" src="app/foto_cultivar/' + esc(r.mini) + '" alt="" loading="lazy" decoding="async" width="56" height="56">'
      : '<span class="cv-mini cv-lettera" aria-hidden="true">' + esc(r.nome.replace(/^'/, '').charAt(0).toUpperCase()) + '</span>';
    return '<details class="cv-item" data-id="' + esc(r.id) + '"><summary>' + mini + '<span class="cv-tit"><b>' + esc(r.nome) + '</b>' +
      (r.sinonimi.length ? ' <small>(' + esc(r.sinonimi.join(', ')) + ')</small>' : '') + '<span class="cv-meta">' + esc(c.nome) + ' · ' + esc(zone) +
      (r.mesi.length ? ' · raccolta ' + esc(r.mesi.map(function (m) { return MESI[m - 1].slice(0, 3); }).join('-')) : '') + '</span>' +
      '<span class="cv-righe">' + chipsRiga(r) + '</span></span></summary><div class="cv-corpo"></div></details>';
  }

  // ------------------------------------------------------------------ riconoscimento
  function riquadro() {
    var el = $('cv-riconosci');
    if (st.coltura) {
      var c = D.colture[st.coltura], f = FATT[c.fattibilita];
      el.innerHTML = '<details class="cv-ric" open><summary>Da una foto, riconoscere la cultivar di «' + esc(c.nome) + '» è <span class="cv-f ' + f[1] + '">' + f[0] + '</span></summary>' +
        '<p>' + esc(c.riconoscere) + '</p><p><b>Cosa fotografare:</b> ' + esc(c.serve) + '</p>' + (c.fonti.length ? fontiRiga(c.fonti) : '') + '</details>';
      return;
    }
    var gruppi = { bassa: [], media: [], alta: [] }, atl = 0;
    Object.keys(D.colture).forEach(function (k) {
      var c = D.colture[k];
      if (c.fonti.length === 1 && c.fonti[0] === 'atlante') { atl++; return; }
      gruppi[c.fattibilita].push(c.nome.toLowerCase());
    });
    var righe = [];
    if (gruppi.bassa.length) righe.push('<li><span class="cv-f cv-f-bassa">Molto difficile</span> ' + esc(gruppi.bassa.join(', ')) + '</li>');
    if (gruppi.media.length || atl) righe.push('<li><span class="cv-f cv-f-media">Possibile con aiuto</span> ' + esc(gruppi.media.join(', ')) + (atl ? ' e le ' + atl + ' colture di frutta dell\'atlante' : '') + '</li>');
    if (gruppi.alta.length) righe.push('<li><span class="cv-f cv-f-alta">Abbastanza facile</span> ' + esc(gruppi.alta.join(', ')) + '</li>');
    el.innerHTML = '<details class="cv-ric"><summary>Si riconosce la cultivar da una foto? In breve: no, si restringe</summary>' +
      '<p>Riconoscere la cultivar è molto più difficile che riconoscere la coltura o una malattia: foglie e frutti di cultivar vicine si somigliano, cambiano con annata e maturazione, e lo stesso nome indica a volte varietà diverse. Qui la cultivar non si indovina dalla foto: si restringe con zona, epoca di raccolta e caratteri del frutto, poi si confronta con le foto dell\'atlante. La conferma sicura è l\'analisi del DNA. Scegli una coltura per il giudizio su quella.</p>' +
      '<ul class="cv-ric-l">' + righe.join('') + '</ul></details>';
  }

  // ------------------------------------------------------------------ filtri e elenco
  function passa(r, parole, f) {
    if (f.ambito && r.ambito !== f.ambito) return false;
    if (f.coltura && r.coltura !== f.coltura) return false;
    if (f.zona && r.zone.indexOf(f.zona) < 0) return false;
    if (f.mese && r.mesi.indexOf(Number(f.mese)) < 0) return false;
    if (f.foto && !r.foto.length) return false;
    if (f.sens && !r.sens.length) return false;
    for (var i = 0; i < parole.length; i++) if (r._k.indexOf(parole[i]) < 0) return false;
    return true;
  }
  // le cultivar che passano i filtri (ambito, coltura, zona, mese di raccolta, solo foto, solo con sensibilità, testo libero)
  function filtra(dati, f) {
    prepara(dati);
    var parole = norm(f.cerca).split(' ').filter(Boolean);
    return dati.cultivar.filter(function (r) { return passa(r, parole, f); });
  }
  function prepara(dati) {
    D = dati;
    if (dati._pronto) return;
    dati.livelli.forEach(function (l, i) { liv[l.id] = l; ordine[l.id] = i; });
    dati.cultivar.forEach(function (r) {
      r._k = norm([r.nome, r.sinonimi.join(' '), dati.colture[r.coltura].nome, r.dove, r.sens.map(function (s) { return s.cosa; }).join(' ')].join(' '));
    });
    dati._pronto = true;
  }
  function elenco() {
    visibili = filtra(D, st);
    var lista = $('cv-lista'), n = Math.min(st.n, visibili.length);
    lista.innerHTML = visibili.slice(0, n).map(voce).join('') || '<p class="muted">Nessuna cultivar con questi filtri. Togli un filtro: molte cultivar non hanno la zona o il mese scritti nelle fonti. Se cerchi una cultivar per nome e non c\'è, nelle fonti aperte che ho letto non ho trovato nulla su di lei.</p>';
    var senzaZona = st.zona ? D.cultivar.filter(function (r) { return !r.zone.length && r.ambito === 'calabria' && (!st.coltura || r.coltura === st.coltura); }).length : 0;
    $('cv-conta').textContent = 'Mostro ' + n + ' di ' + visibili.length + ' cultivar' + (senzaZona ? ' (altre ' + senzaZona + ' non hanno la zona scritta nelle fonti e non compaiono con questo filtro)' : '') + '.';
    $('cv-altre').hidden = n >= visibili.length;
    $('cv-altre').textContent = 'Mostra altre ' + Math.min(PASSO, visibili.length - n);
  }
  function cambiato() { st.n = PASSO; riquadro(); elenco(); }

  function opzioni() {
    var tot = D.cultivar.length, h = ['<option value="">Tutte le colture (' + tot + ')</option>'];
    D.gruppi.forEach(function (g) {
      var ks = Object.keys(D.colture).filter(function (k) { return D.colture[k].gruppo === g; }).sort(function (a, b) { return norm(D.colture[a].nome) < norm(D.colture[b].nome) ? -1 : 1; });
      if (!ks.length) return;
      h.push('<optgroup label="' + esc(g) + '">' + ks.map(function (k) { return '<option value="' + esc(k) + '">' + esc(D.colture[k].nome) + ' (' + D.colture[k].n + ')</option>'; }).join('') + '</optgroup>');
    });
    $('cv-coltura').innerHTML = h.join('');
    var nRif = D.conteggi.di_riferimento || 0;
    $('cv-ambito').innerHTML = '<option value="">Tutte (' + tot + ')</option><option value="calabria">Della Calabria (' + (tot - nRif) + ')</option>' +
      '<option value="riferimento">Di riferimento in Italia e nel mondo (' + nRif + ')</option>';
    $('cv-zona').innerHTML = '<option value="">Tutta la Calabria</option>' + Object.keys(D.zone).map(function (z) {
      return '<option value="' + esc(z) + '">' + esc(D.zone[z].nome) + ' (' + D.cultivar.filter(function (r) { return r.zone.indexOf(z) >= 0; }).length + ')</option>';
    }).join('');
    $('cv-mese').innerHTML = '<option value="">Qualsiasi mese</option>' + MESI.map(function (m, i) { return '<option value="' + (i + 1) + '">' + m + '</option>'; }).join('');
  }

  function monta(opt) {
    ctx = opt;
    prepara(opt.dati);
    var c = D.conteggi;
    opt.el.innerHTML = '<section class="card cv-card"><h2>Cultivar</h2>' +
      '<p class="muted">' + c.cultivar + ' cultivar: quelle della Calabria (per zona) e quelle di riferimento che si studiano in agraria. Per ognuna, a cosa è sensibile (malattie, insetti, clima, carenze), solo da fonti scritte: dove nessuna fonte lo dice c\'è scritto «nessun dato». ' + c.con_foto + ' hanno le foto dell\'atlante. Le cultivar di riferimento sono una mia scelta fra le più diffuse per cui una fonte aperta dice qualcosa: non è una classifica ufficiale.</p>' +
      '<div class="cv-filtri">' +
      '<label>Quali cultivar<select id="cv-ambito"></select></label>' +
      '<label>Coltura<select id="cv-coltura"></select></label>' +
      '<label>Zona<select id="cv-zona"></select></label>' +
      '<label>Si raccoglie a<select id="cv-mese"></select></label>' +
      '<label class="cv-cerca">Cerca nome o problema (es. «peronospora», «mosca»)<input type="search" id="cv-cerca" autocomplete="off" enterkeyhint="search"></label>' +
      '<label class="cv-spunta"><input type="checkbox" id="cv-foto"> Solo con foto</label>' +
      '<label class="cv-spunta"><input type="checkbox" id="cv-sens"> Solo con sensibilità scritte</label></div>' +
      '<div id="cv-riconosci"></div><p class="muted cv-conta" id="cv-conta" aria-live="polite"></p>' +
      '<div id="cv-lista"></div><button type="button" class="secondary" id="cv-altre">Mostra altre</button>' +
      '<p class="muted small cv-fine">Le zone valgono per le cultivar calabresi dell\'atlante (Cosentino; Catanzarese, Vibonese e Crotonese; Reggino): le cultivar di riferimento e quelle consigliate dalle norme della Regione non hanno una zona. Per la vite i valori sono quelli del catalogo VIVC (scala OIV da 1 a 9: 1 = resistenza molto bassa, 9 = molto alta); per l\'olivo sono di OleaDB (quante pubblicazioni per livello). Il mese vale per le cultivar che hanno l\'epoca di raccolta scritta. Le foto sono dell\'atlante ARSSA (oggi ARSAC), riprodotte citando la fonte, e non vanno in «Invia al cliente».</p></section>';
    opzioni();
    $('cv-ambito').addEventListener('change', function () { st.ambito = this.value; cambiato(); });
    $('cv-coltura').addEventListener('change', function () { st.coltura = this.value; cambiato(); });
    $('cv-zona').addEventListener('change', function () { st.zona = this.value; cambiato(); });
    $('cv-mese').addEventListener('change', function () { st.mese = this.value; cambiato(); });
    var t = null;
    $('cv-cerca').addEventListener('input', function () { var v = this.value; clearTimeout(t); t = setTimeout(function () { st.cerca = v; cambiato(); }, 180); });
    $('cv-foto').addEventListener('change', function () { st.foto = this.checked; cambiato(); });
    $('cv-sens').addEventListener('change', function () { st.sens = this.checked; cambiato(); });
    $('cv-altre').addEventListener('click', function () { st.n += PASSO; elenco(); });
    // la scheda si costruisce alla prima apertura; le foto grandi si scaricano solo allora
    $('cv-lista').addEventListener('toggle', function (e) {
      var d = e.target;
      if (!d || !d.classList || !d.classList.contains('cv-item') || !d.open) return;
      var box = d.querySelector('.cv-corpo');
      if (!box.firstChild) {
        var r = D.cultivar.filter(function (x) { return x.id === d.getAttribute('data-id'); })[0];
        if (r) box.innerHTML = corpo(r);
      }
      Array.prototype.forEach.call(box.querySelectorAll('img[data-src]'), function (im) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); });
    }, true);
    cambiato();
  }

  var api = { monta: monta, norm: norm, filtra: filtra };
  if (typeof window !== 'undefined') window.Cultivar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
