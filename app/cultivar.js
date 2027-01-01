/* Sezione «Cultivar» (Impara › Cultivar): le cultivar delle colture calabresi e di riferimento, con la sensibilità a malattie, insetti, clima e
   altro scritta nelle fonti. Dati: app/data/cultivar.json (da configs/cultivar_*.yaml, dall'atlante ARSSA, da OleaDB e VIVC, con scripts/build_cultivar.py).
   Come si usa, a passi: 1) si sceglie una coltura (o si cerca un nome o un problema); 2) dentro la coltura si sceglie la provenienza e la zona;
   3) scelto un problema, l'elenco si ordina a gruppi dal più al meno sensibile (o al contrario).
   Regole: niente sensibilità senza fonte; dove le fonti tacciono si scrive «nessun dato»; le foto sono solo quelle dell'atlante
   (riproduzione autorizzata citando la fonte) e non vanno in «Invia al cliente». */
(function () {
  'use strict';
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var ZONA_BREVE = { cosenza: 'Cosenza', cz_kr_vv: 'Catanzaro, Vibo, Crotone', reggio: 'Reggio' };
  var FATT = { bassa: ['molto difficile', 'cv-f-bassa'], media: ['possibile con aiuto', 'cv-f-media'], alta: ['abbastanza facile', 'cv-f-alta'] };
  var TIPO = { malattia: 'malattia', insetto: 'insetto', clima: 'clima', carenza: 'carenza', altro: 'altro' };
  var PASSO = 30;
  var ctx = null, D = null, liv = {}, ordine = {}, visibili = [];
  function nuovo() { return { coltura: '', ambito: '', zona: '', mese: '', cerca: '', foto: false, sens: false, problema: '', verso: 'alto', n: PASSO }; }
  var st = nuovo();

  function esc(s) { return ctx.esc(s); }
  function norm(s) { return String(s || '').replace(/\u2019/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  // un problema si riconosce dal nome senza le parentesi: «Mal secco (Plenodomus tracheiphilus)» e «Mal secco» sono lo stesso problema
  function chiave(cosa) { return norm(String(cosa).replace(/\s*\([^)]*\)/g, '')); }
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
  // a parità di livello: prima quanto è scritto nelle fonti regionali e di ricerca, poi i problemi con più pubblicazioni (OleaDB)
  function peso(x) { return (x.fonti.some(function (f) { return !/^(oleadb|vivc)_/.test(f); }) ? 1000 : 0) + (x.n || 0); }
  // con un problema scelto (k) le sue voci vanno in testa
  function ordinate(r, k) {
    var o = r.sens.slice().sort(function (a, b) { return (ordine[a.livello] - ordine[b.livello]) || (peso(b) - peso(a)); });
    if (!k) return o;
    return o.filter(function (s) { return chiave(s.cosa) === k; }).concat(o.filter(function (s) { return chiave(s.cosa) !== k; }));
  }
  function chip(s, lungo, k) {
    var l = liv[s.livello];
    return '<span class="cv-liv cv-t-' + esc(l.tono) + (k && chiave(s.cosa) === k ? ' cv-qui' : '') + '" title="' + esc(TIPO[s.tipo] + ': ' + l.etichetta) + '">' + esc(s.cosa) + ': <b>' + esc(l.etichetta.toLowerCase()) + '</b>' +
      (s.discordante && !lungo ? ' · fonti discordanti' : '') + '</span>';
  }
  function chipsRiga(r, k) {
    if (!r.sens.length) return '<span class="cv-liv cv-t-nd">Sensibilità: nessun dato nelle fonti</span>';
    var o = ordinate(r, k), n = Math.max(3, k ? o.filter(function (s) { return chiave(s.cosa) === k; }).length : 0), dentro = o.slice(0, n);
    return dentro.map(function (s) { return chip(s, false, k); }).join('') + (o.length > n ? '<span class="cv-liv cv-t-nd">+' + (o.length - n) + '</span>' : '');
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
      h.push('<ul class="cv-sens">' + ordinate(r, st.problema).map(function (s) {
        return '<li>' + chip(s, true, st.problema) + (s.discordante ? ' <span class="cv-disc">fonti discordanti</span>' : '') +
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

  function voce(r, k) {
    var c = cv(r), zone = r.zone.length ? r.zone.map(function (z) { return ZONA_BREVE[z] || z; }).join(' · ') : (r.ambito === 'riferimento' ? 'di riferimento' : 'zona non indicata');
    var mini = r.mini ? '<img class="cv-mini" src="app/foto_cultivar/' + esc(r.mini) + '" alt="" loading="lazy" decoding="async" width="56" height="56">'
      : '<span class="cv-mini cv-lettera" aria-hidden="true">' + esc(r.nome.replace(/^'/, '').charAt(0).toUpperCase()) + '</span>';
    return '<details class="cv-item" data-id="' + esc(r.id) + '"><summary>' + mini + '<span class="cv-tit"><b>' + esc(r.nome) + '</b>' +
      (r.sinonimi.length ? ' <small>(' + esc(r.sinonimi.join(', ')) + ')</small>' : '') + '<span class="cv-meta">' + (st.coltura ? '' : esc(c.nome) + ' · ') + esc(zone) +
      (r.mesi.length ? ' · raccolta ' + esc(r.mesi.map(function (m) { return MESI[m - 1].slice(0, 3); }).join('-')) : '') + '</span>' +
      '<span class="cv-righe">' + chipsRiga(r, k) + '</span></span></summary><div class="cv-corpo"></div></details>';
  }

  // ------------------------------------------------------------------ riconoscimento da una foto
  function riquadro(k) {
    if (k) {
      var c = D.colture[k], f = FATT[c.fattibilita];
      return '<details class="cv-ric"><summary>Da una foto, riconoscere la cultivar di «' + esc(c.nome) + '» è <span class="cv-f ' + f[1] + '">' + f[0] + '</span></summary>' +
        '<p>' + esc(c.riconoscere) + '</p><p><b>Cosa fotografare:</b> ' + esc(c.serve) + '</p>' + (c.fonti.length ? fontiRiga(c.fonti) : '') + '</details>';
    }
    var gruppi = { bassa: [], media: [], alta: [] }, atl = 0;
    Object.keys(D.colture).forEach(function (x) {
      var c = D.colture[x];
      if (c.fonti.length === 1 && c.fonti[0] === 'atlante') { atl++; return; }
      gruppi[c.fattibilita].push(c.nome.toLowerCase());
    });
    var righe = [];
    if (gruppi.bassa.length) righe.push('<li><span class="cv-f cv-f-bassa">Molto difficile</span> ' + esc(gruppi.bassa.join(', ')) + '</li>');
    if (gruppi.media.length || atl) righe.push('<li><span class="cv-f cv-f-media">Possibile con aiuto</span> ' + esc(gruppi.media.join(', ')) + (atl ? ' e le ' + atl + ' colture di frutta dell\'atlante' : '') + '</li>');
    if (gruppi.alta.length) righe.push('<li><span class="cv-f cv-f-alta">Abbastanza facile</span> ' + esc(gruppi.alta.join(', ')) + '</li>');
    return '<details class="cv-ric"><summary>Si riconosce la cultivar da una foto? In breve: no, si restringe</summary>' +
      '<p>Riconoscere la cultivar è molto più difficile che riconoscere la coltura o una malattia: foglie e frutti di cultivar vicine si somigliano, cambiano con annata e maturazione, e lo stesso nome indica a volte varietà diverse. Qui la cultivar non si indovina dalla foto: si restringe con zona, epoca di raccolta e caratteri del frutto, poi si confronta con le foto dell\'atlante. La conferma sicura è l\'analisi del DNA. Scegli una coltura per il giudizio su quella.</p>' +
      '<ul class="cv-ric-l">' + righe.join('') + '</ul></details>';
  }

  // ------------------------------------------------------------------ filtri, problemi, ordine
  function passa(r, parole, f) {
    if (f.ambito && r.ambito !== f.ambito) return false;
    if (f.coltura && r.coltura !== f.coltura) return false;
    if (f.zona && r.zone.indexOf(f.zona) < 0) return false;
    if (f.mese && r.mesi.indexOf(Number(f.mese)) < 0) return false;
    if (f.foto && !r.foto.length) return false;
    if (f.sens && !r.sens.length) return false;
    if (f.problema && r._p[f.problema] === undefined) return false;
    for (var i = 0; i < parole.length; i++) if (r._k.indexOf(parole[i]) < 0) return false;
    return true;
  }
  // le cultivar che passano i filtri (ambito, coltura, zona, mese di raccolta, solo foto, solo con sensibilità, problema, testo libero)
  function filtra(dati, f) {
    prepara(dati);
    var parole = norm(f.cerca).split(' ').filter(Boolean);
    return dati.cultivar.filter(function (r) { return passa(r, parole, f); });
  }
  function colture(g) {
    return Object.keys(D.colture).filter(function (k) { return D.colture[k].gruppo === g; }).sort(function (a, b) { return norm(D.colture[a].nome) < norm(D.colture[b].nome) ? -1 : 1; });
  }
  function prepara(dati) {
    D = dati;
    if (dati._pronto) return;
    dati.livelli.forEach(function (l, i) { liv[l.id] = l; ordine[l.id] = i; });
    dati.cultivar.forEach(function (r) {
      r._k = norm([r.nome, r.sinonimi.join(' '), dati.colture[r.coltura].nome, r.dove, r.sens.map(function (s) { return s.cosa; }).join(' ')].join(' '));
      r._p = {};  // problema → livello più alto (indice in «livelli», 0 = il più sensibile) fra le voci della cultivar
      r.sens.forEach(function (s) { var k = chiave(s.cosa), i = ordine[s.livello]; if (r._p[k] === undefined || i < r._p[k]) r._p[k] = i; });
    });
    dati._ordc = {};
    var n = 0;
    dati.gruppi.forEach(function (g) { colture(g).forEach(function (k) { dati._ordc[k] = n++; }); });
    dati._pronto = true;
  }
  // i problemi di una coltura con un dato per almeno due cultivar (fra quelle che passano i filtri f): quelli generici («in generale») in fondo
  function problemi(dati, coltura, f) {
    var g = {};
    filtra(dati, { coltura: coltura, ambito: f.ambito, zona: f.zona, mese: f.mese, foto: f.foto, sens: f.sens, cerca: f.cerca }).forEach(function (r) {
      var visti = {};
      r.sens.forEach(function (s) {
        var k = chiave(s.cosa), x = g[k] || (g[k] = { k: k, n: 0, nomi: {} });
        if (!visti[k]) { x.n++; visti[k] = 1; }
        x.nomi[s.cosa] = (x.nomi[s.cosa] || 0) + 1;
      });
    });
    return Object.keys(g).map(function (k) {
      var x = g[k], nome = Object.keys(x.nomi).sort(function (a, b) { return (x.nomi[b] - x.nomi[a]) || (a.length - b.length); })[0];
      return { k: k, nome: nome, n: x.n, generico: /in generale/.test(k) };
    }).filter(function (p) { return p.n >= 2; }).sort(function (a, b) { return (a.generico - b.generico) || (b.n - a.n) || (a.nome < b.nome ? -1 : 1); });
  }
  // dal più al meno sensibile al problema k (verso «alto») o al contrario («basso»); a parità di livello prima chi ha più fonti regionali o di ricerca, poi per nome
  function ordina(rows, k, verso) {
    function pk(r) { return Math.max.apply(null, r.sens.filter(function (s) { return chiave(s.cosa) === k; }).map(peso).concat([0])); }
    var segno = verso === 'basso' ? -1 : 1;
    return rows.slice().sort(function (a, b) {
      return (segno * ((a._p[k] === undefined ? 99 : a._p[k]) - (b._p[k] === undefined ? 99 : b._p[k]))) || (pk(b) - pk(a)) || (norm(a.nome).replace(/^'/, '') < norm(b.nome).replace(/^'/, '') ? -1 : 1);
    });
  }

  // ------------------------------------------------------------------ elenco
  function testa(g, n, k) {
    if (k) return '<h3 class="cv-gt"><span class="cv-liv cv-t-' + esc(D.livelli[g].tono) + '">' + esc(D.livelli[g].etichetta) + '</span> <small>' + n + ' cultivar</small></h3>';
    var c = D.colture[g];
    return '<h3 class="cv-gt">' + esc(c.nome) + ' <small>' + n + (n === 1 ? ' trovata' : ' trovate') + '</small> <button type="button" class="link" data-vai="' + esc(g) + '">Vedi solo questa coltura</button></h3>';
  }
  function elenco() {
    var k = st.problema, ricerca = !st.coltura && (st.cerca.trim() || st.zona);
    if (!st.coltura && !ricerca) { visibili = []; $('cv-lista').innerHTML = ''; $('cv-conta').textContent = ''; $('cv-altre').hidden = true; return; }
    visibili = filtra(D, st);
    if (k) visibili = ordina(visibili, k, st.verso);
    else if (!st.coltura) visibili = visibili.slice().sort(function (a, b) { return D._ordc[a.coltura] - D._ordc[b.coltura]; });
    var cont = {}, ult = null, n = Math.min(st.n, visibili.length), h = [];
    visibili.forEach(function (r) { var g = k ? r._p[k] : r.coltura; cont[g] = (cont[g] || 0) + 1; });
    visibili.slice(0, n).forEach(function (r) {
      var g = k ? r._p[k] : (st.coltura ? null : r.coltura);
      if (g !== null && g !== ult) { h.push(testa(g, cont[g], k)); ult = g; }
      h.push(voce(r, k));
    });
    $('cv-lista').innerHTML = h.join('') || '<p class="muted">Nessuna cultivar con questi filtri. Togli un filtro: molte cultivar non hanno la zona o il mese scritti nelle fonti. Se cerchi una cultivar per nome e non c\'è, nelle fonti aperte che ho letto non ho trovato nulla su di lei.</p>';
    var testo = '';
    if (k) {
      var senza = filtra(D, { coltura: st.coltura, ambito: st.ambito, zona: st.zona, mese: st.mese, foto: st.foto, sens: st.sens, cerca: st.cerca }).length - visibili.length;
      testo = visibili.length + ' cultivar hanno un dato su questo problema' + (senza > 0 ? '; altre ' + senza + ' non ne hanno nelle fonti lette' : '') + '. Mostro ' + n + '.';
    } else {
      var senzaZona = st.zona ? D.cultivar.filter(function (r) { return !r.zone.length && r.ambito === 'calabria' && (!st.coltura || r.coltura === st.coltura); }).length : 0;
      testo = 'Mostro ' + n + ' di ' + visibili.length + ' cultivar' + (senzaZona ? ' (altre ' + senzaZona + ' non hanno la zona scritta nelle fonti e non compaiono con questo filtro)' : '') + '.';
    }
    $('cv-conta').textContent = testo;
    if (!st.coltura) $('cv-ctit').innerHTML = (st.zona ? esc(D.zone[st.zona].nome) : 'Ricerca') + ' <small>' + visibili.length + ' cultivar</small>';
    $('cv-altre').hidden = n >= visibili.length;
    $('cv-altre').textContent = 'Mostra altre ' + Math.min(PASSO, visibili.length - n);
  }

  // ------------------------------------------------------------------ pagina: prima scelta (colture) e pagina della coltura
  // le colture sono tessere da toccare: prima quelle che da sole fanno un gruppo (olivo, vite, castagno), poi i gruppi con il loro nome
  function tessere() {
    var soli = [], resto = [];
    D.gruppi.forEach(function (g) {
      var ks = colture(g);
      if (ks.length === 1 && norm(D.colture[ks[0]].nome) === norm(g)) soli.push(ks[0]);
      else if (ks.length) resto.push([g, ks]);
    });
    function griglia(ks) {
      return '<div class="cv-tile">' + ks.map(function (k) {
        return '<button type="button" class="cv-t" data-col="' + esc(k) + '"><b>' + esc(D.colture[k].nome) + '</b><span>' + D.colture[k].n + ' cultivar</span></button>';
      }).join('') + '</div>';
    }
    return griglia(soli) + resto.map(function (x) { return '<h3 class="cv-gr">' + esc(x[0]) + '</h3>' + griglia(x[1]); }).join('');
  }
  // un problema specifico per coltura (il più studiato), i primi otto: scorciatoie verso l'elenco ordinato
  function scorciatoie() {
    var v = [];
    Object.keys(D.colture).forEach(function (k) {
      var p = problemi(D, k, {}).filter(function (x) { return !x.generico && x.n >= 5; })[0];
      if (p) v.push({ col: k, k: p.k, nome: p.nome.replace(/\s*\([^)]*\)/g, ''), n: p.n });
    });
    return v.sort(function (a, b) { return b.n - a.n; }).slice(0, 8).map(function (p) {
      return '<button type="button" data-col="' + esc(p.col) + '" data-prob="' + esc(p.k) + '">' + esc(p.nome) + ' · ' + esc(D.colture[p.col].nome) + ' <b>' + p.n + '</b></button>';
    }).join('');
  }
  // le zone dell'atlante: si apre l'elenco di tutte le cultivar di quella zona, raggruppate per coltura
  function zoneChip() {
    return Object.keys(D.zone).map(function (z) {
      return '<button type="button" data-zona="' + esc(z) + '">' + esc(D.zone[z].nome) + ' <b>' + D.cultivar.filter(function (r) { return r.zone.indexOf(z) >= 0; }).length + '</b></button>';
    }).join('');
  }
  function aiuto() {
    var c = D.conteggi;
    return '<details class="cv-aiuto"><summary>Come leggere questa sezione</summary>' +
      '<p><b>Cosa c\'è.</b> ' + c.cultivar + ' cultivar: quelle della Calabria (per zona) e quelle di riferimento che si studiano in agraria. Per ognuna, a cosa è sensibile (malattie, insetti, clima, carenze), solo da fonti scritte: dove nessuna fonte lo dice c\'è scritto «nessun dato». ' + c.con_sensibilita + ' hanno almeno una sensibilità scritta e ' + c.con_foto + ' hanno le foto dell\'atlante. Le cultivar di riferimento sono una mia scelta fra le più diffuse per cui una fonte aperta dice qualcosa: non è una classifica ufficiale.</p>' +
      '<p><b>I livelli</b> vanno dal più sensibile (rosso) al meno sensibile (verde), e accanto al colore c\'è sempre la parola: ' +
      D.livelli.map(function (l) { return '<span class="cv-liv cv-t-' + esc(l.tono) + '">' + esc(l.etichetta) + '</span>'; }).join(' ') + '. «Problema segnalato» vuol dire che una fonte lo cita ma non dà un livello. «Nessun dato» vuol dire che nessuna fonte aperta letta ne parla per quella cultivar: non vuol dire che non abbia problemi.</p>' +
      '<p><b>Le fonti sono diverse</b> (schede regionali, articoli di ricerca, cataloghi) e non tutte misurano allo stesso modo: aprendo una cultivar, sotto ogni voce c\'è la sua fonte. Per la vite i valori sono quelli del catalogo VIVC (scala OIV da 1 a 9: 1 = resistenza molto bassa, 9 = molto alta); per l\'olivo sono di OleaDB (quante pubblicazioni per livello). Se due fonti non concordano, la scheda lo dice.</p>' +
      '<p><b>Zona e mese.</b> Le zone valgono per le cultivar calabresi dell\'atlante (Cosentino; Catanzarese, Vibonese e Crotonese; Reggino): le cultivar di riferimento e quelle consigliate dalle norme della Regione non hanno una zona. Il mese vale per le cultivar che hanno l\'epoca di raccolta scritta.</p>' +
      '<p><b>Foto.</b> Sono dell\'atlante ARSSA (oggi ARSAC), riprodotte citando la fonte, e non vanno in «Invia al cliente».</p></details>';
  }

  function segmento(id, voci) {
    $(id).innerHTML = voci.map(function (x) { return '<button type="button" class="secondary" data-v="' + esc(x[0]) + '" aria-pressed="false"><span>' + esc(x[1]) + '</span>' + (x[2] === undefined ? '' : '<b>' + x[2] + '</b>') + '</button>'; }).join('');
  }
  function premuto(id, v) {
    Array.prototype.forEach.call($(id).querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); });
  }
  function nomeProblema(k) {
    var p = problemi(D, st.coltura, {}).filter(function (x) { return x.k === k; })[0];
    return p ? p.nome : k;
  }
  // i comandi della pagina della coltura: si ricostruiscono solo quelli che dipendono da ciò che è cambiato
  function controlli(da) {
    var k = st.coltura, c = D.colture[k], prop = filtra(D, { coltura: k }), nCal = 0, zone = {}, mesi = 0, foto = 0;
    prop.forEach(function (r) {
      if (r.ambito === 'calabria') nCal++;
      r.zone.forEach(function (z) { zone[z] = (zone[z] || 0) + 1; });
      if (r.mesi.length) mesi++;
      if (r.foto.length) foto++;
    });
    var nRif = prop.length - nCal;
    if (da === 'coltura') {
      $('cv-ctit').innerHTML = esc(c.nome) + ' <small>' + prop.length + ' cultivar</small>';
      $('cv-riconosci').innerHTML = riquadro(k);
      segmento('cv-ambito', [['', 'Tutte', prop.length], ['calabria', 'Della Calabria', nCal], ['riferimento', 'Di riferimento', nRif]]);
      $('cv-ambito').hidden = !(nCal && nRif);
      $('cv-prov').textContent = nCal && nRif ? '' : (nRif ? 'Sono tutte cultivar di riferimento: non sono legate a una zona della Calabria.' : 'Sono tutte cultivar della Calabria.');
      $('cv-nota-rif').hidden = !nRif;
      var zk = Object.keys(zone);
      $('cv-zona').innerHTML = '<option value="">Tutta la Calabria</option>' + zk.map(function (z) { return '<option value="' + esc(z) + '">' + esc(D.zone[z].nome) + ' (' + zone[z] + ')</option>'; }).join('');
      $('cv-mese-l').hidden = !mesi;
      $('cv-foto-l').hidden = !foto;
    }
    premuto('cv-ambito', st.ambito);
    $('cv-zona-l').hidden = !Object.keys(zone).length || st.ambito === 'riferimento';
    $('cv-zona').value = st.zona;
    if (da !== 'problema') {
      var ps = problemi(D, k, st);
      if (st.problema && !ps.some(function (p) { return p.k === st.problema; })) ps.push({ k: st.problema, nome: nomeProblema(st.problema), n: 0 });
      $('cv-problema').innerHTML = '<option value="">Nessuno: elenco normale</option>' + ps.map(function (p) { return '<option value="' + esc(p.k) + '">' + esc(p.nome) + ' (' + p.n + ')</option>'; }).join('');
      $('cv-problema-l').hidden = !ps.length;
      $('cv-problema').value = st.problema;
    }
    $('cv-rank').hidden = !st.problema;
    premuto('cv-rank-v', st.verso);
    if (st.problema) {
      $('cv-nota-rank').textContent = '«' + nomeProblema(st.problema) + '»: gli elenchi sono a gruppi, dal ' + (st.verso === 'basso' ? 'meno al più' : 'più al meno') +
        ' sensibile. I livelli vengono da fonti diverse e non sono tutti misurati allo stesso modo: apri una cultivar per vedere la fonte di ogni voce. Se due fonti non concordano, conta il livello più alto.';
    }
    var att = (st.mese ? 1 : 0) + (st.foto ? 1 : 0) + (st.sens ? 1 : 0);
    $('cv-altri-t').textContent = 'Altri filtri' + (att ? ' (' + att + (att === 1 ? ' attivo)' : ' attivi)') : '');
  }
  function vista() {
    var col = !!st.coltura, fuori = !col && !!(st.cerca.trim() || st.zona), casa = !col && !fuori;
    $('cv-intro').hidden = $('cv-home').hidden = !casa;
    $('cv-testa').hidden = casa;
    $('cv-col').hidden = !col;
    $('cv-lista').hidden = $('cv-conta').hidden = casa;
    $('cv-cl').textContent = col ? 'Cerca in «' + D.colture[st.coltura].nome + '» (un nome o un problema)' : (st.zona ? 'Cerca in questa zona (un nome o un problema)' : 'Cerca un nome o un problema (es. «Carolea», «peronospora»)');
  }
  function cambiato(da) {
    st.n = PASSO;
    vista();
    if (st.coltura) controlli(da);
    elenco();
  }
  function sincronizza() {
    $('cv-cerca').value = st.cerca;
    $('cv-mese').value = st.mese;
    $('cv-foto').checked = st.foto;
    $('cv-sens').checked = st.sens;
  }
  function su() { var e = $('cv-top'); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'start' }); }
  // apre la pagina di una coltura (k vuota = torna alla scelta delle colture); con o.tieni si tengono il testo cercato e la zona
  function vai(k, o) {
    o = o || {};
    var cerca = o.tieni ? st.cerca : '', zona = o.tieni ? st.zona : '';
    st = nuovo();
    st.coltura = k;
    st.cerca = cerca;
    st.zona = zona;
    st.problema = o.problema || '';
    sincronizza();
    cambiato('coltura');
    su();
  }

  function monta(opt) {
    ctx = opt;
    prepara(opt.dati);
    var c = D.conteggi, nCol = Object.keys(D.colture).length;
    opt.el.innerHTML = '<section class="card cv-card" id="cv-top"><h2>Cultivar</h2>' +
      '<p class="muted" id="cv-intro">' + c.cultivar + ' cultivar di ' + nCol + ' colture, della Calabria e di riferimento. Per ognuna, a cosa è sensibile, solo da fonti scritte. Quelle di riferimento sono una mia scelta: non è una classifica ufficiale.</p>' +
      '<div class="cv-testa" id="cv-testa" hidden><button type="button" class="secondary cv-indietro" id="cv-indietro">← Colture</button><h3 class="cv-ctit" id="cv-ctit"></h3></div>' +
      '<label class="cv-cerca"><span id="cv-cl"></span><input type="search" id="cv-cerca" autocomplete="off" enterkeyhint="search"></label>' +
      '<div id="cv-home"><h3 class="cv-h">Parti da un problema</h3><div class="salta cv-pc" role="group" aria-label="Problemi più studiati">' + scorciatoie() + '</div>' +
      '<h3 class="cv-h">Parti da una zona della Calabria</h3><div class="salta cv-pc" role="group" aria-label="Zone">' + zoneChip() + '</div>' +
      '<h3 class="cv-h">Oppure scegli la coltura</h3>' + tessere() + '<div id="cv-ric-home">' + riquadro('') + '</div></div>' +
      '<div id="cv-col" hidden><div id="cv-riconosci"></div>' +
      '<p class="muted small" id="cv-nota-rif">«Di riferimento» sono cultivar che si studiano in agraria, non legate a una zona della Calabria: una mia scelta fra le più diffuse per cui una fonte aperta dice qualcosa, non è una classifica ufficiale.</p>' +
      '<p class="muted small" id="cv-prov"></p><div class="cv-seg" id="cv-ambito" role="group" aria-label="Quali cultivar"></div>' +
      '<div class="cv-filtri"><label id="cv-zona-l">Zona<select id="cv-zona"></select></label>' +
      '<label id="cv-problema-l">Vedi chi è più sensibile a…<select id="cv-problema"></select></label></div>' +
      '<div id="cv-rank" hidden><div class="cv-seg" id="cv-rank-v" role="group" aria-label="Ordine"></div><p class="muted small" id="cv-nota-rank"></p></div>' +
      '<details class="cv-altri"><summary id="cv-altri-t">Altri filtri</summary><div class="cv-filtri">' +
      '<label id="cv-mese-l">Si raccoglie a<select id="cv-mese"></select></label>' +
      '<label class="cv-spunta" id="cv-foto-l"><input type="checkbox" id="cv-foto"> Solo con foto</label>' +
      '<label class="cv-spunta"><input type="checkbox" id="cv-sens"> Solo con sensibilità scritte</label></div></details></div>' +
      '<p class="muted cv-conta" id="cv-conta" aria-live="polite"></p>' +
      '<div id="cv-lista"></div><button type="button" class="secondary" id="cv-altre">Mostra altre</button>' + aiuto() + '</section>';
    $('cv-mese').innerHTML = '<option value="">Qualsiasi mese</option>' + MESI.map(function (m, i) { return '<option value="' + (i + 1) + '">' + m + '</option>'; }).join('');
    segmento('cv-rank-v', [['alto', 'Più sensibili prima'], ['basso', 'Meno sensibili prima']]);
    var home = $('cv-home');
    home.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-col]') : null, z = e.target.closest ? e.target.closest('button[data-zona]') : null;
      if (b) vai(b.getAttribute('data-col'), { problema: b.getAttribute('data-prob') || '' });
      else if (z) { st = nuovo(); st.zona = z.getAttribute('data-zona'); sincronizza(); cambiato('zona'); su(); }
    });
    $('cv-indietro').addEventListener('click', function () { vai(''); });
    $('cv-ambito').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-v]') : null;
      if (!b) return;
      st.ambito = b.getAttribute('data-v');
      if (st.ambito === 'riferimento') st.zona = '';
      cambiato('ambito');
    });
    $('cv-rank-v').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-v]') : null;
      if (b) { st.verso = b.getAttribute('data-v'); cambiato('verso'); }
    });
    $('cv-zona').addEventListener('change', function () { st.zona = this.value; cambiato('zona'); });
    $('cv-problema').addEventListener('change', function () { st.problema = this.value; cambiato('problema'); });
    $('cv-mese').addEventListener('change', function () { st.mese = this.value; cambiato('mese'); });
    var t = null;
    $('cv-cerca').addEventListener('input', function () { var v = this.value; clearTimeout(t); t = setTimeout(function () { st.cerca = v; cambiato('cerca'); }, 180); });
    $('cv-foto').addEventListener('change', function () { st.foto = this.checked; cambiato('foto'); });
    $('cv-sens').addEventListener('change', function () { st.sens = this.checked; cambiato('sens'); });
    $('cv-altre').addEventListener('click', function () { st.n += PASSO; elenco(); });
    $('cv-lista').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-vai]') : null;
      if (b) vai(b.getAttribute('data-vai'), { tieni: true });
    });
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
    sincronizza();
    cambiato('coltura');
  }

  var api = { monta: monta, norm: norm, filtra: filtra, problemi: problemi, ordina: ordina, chiave: chiave };
  if (typeof window !== 'undefined') window.Cultivar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
