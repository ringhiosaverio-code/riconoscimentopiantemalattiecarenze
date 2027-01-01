/* PlantCare nel browser: lettori ottici (ONNX Runtime Web), quiz, botte, info. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var pct = function (x) { return x == null ? 'n.d.' : (x * 100).toFixed(1) + '%'; };
  var THRESHOLD = 0.5, SIZE = 224, HEADS = ['plant', 'disease', 'deficiency'];
  // viste aggiunte al quadrato centrale (vistePer). Misurate sulle foto di validazione con il modello Y
  // (docs/miglioramento.md, sezione 24): nessun guadagno (malattia 86,4% con e senza), analisi 4 volte più lenta.
  // Spente; il codice resta per i modelli futuri e per il rivelatore delle macchie.
  var VISTE = { intera: false, c70: false, zona: false };
  var MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  var READER_LABELS = { plant: 'Lettore della coltura', disease: 'Lettore della malattia', deficiency: 'Lettore delle carenze' };
  var DATA = {}, session = null, stream = null;

  // no-cache: il browser (soprattutto Safari su iPhone) altrimenti tiene a lungo copie vecchie dei dati
  function getJSON(name) { return fetch('app/data/' + name, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(name); return r.json(); }); }
  // offline: la pagina e i dati restano nel telefono (sw.js); il modello è già nella sua cache
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
    // quando arriva una versione nuova mentre l'app è aperta: avviso con un tocco per aggiornare (nessun ricaricamento a sorpresa)
    var conControllo = !!navigator.serviceWorker.controller;
    window.addEventListener('DOMContentLoaded', function () { var v = document.getElementById('nuova-versione-vai'); if (v) v.addEventListener('click', function () { location.reload(); }); });
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!conControllo) { conControllo = true; return; }  // prima installazione, non un aggiornamento
      var a = document.getElementById('nuova-versione');
      if (a) a.hidden = false;
    });
  }
  // colture_nuove.json è facoltativo: senza, restano le colture del modello
  var ready = Promise.all(['readers.json', 'organs.json', 'mixing_rules.json', 'sources.json', 'quiz.json', 'causes.json', 'quiz_tips.json'].map(function (n) { return getJSON(n); })
    .concat([getJSON('colture_nuove.json').catch(function () { return null; })]))
    .then(function (a) {
      DATA.readers = a[0]; DATA.organs = a[1]; DATA.rules = a[2]; DATA.sources = a[3]; DATA.quiz = a[4]; DATA.causes = a[5]; DATA.quizTips = a[6];
      // colture aggiunte dopo il modello (cavoli, bietola, legumi...): si aggiungono alle classi della coltura prima del menu
      if (window.ColtureNuove && a[7]) ColtureNuove.carica(a[7], DATA.readers);
      var sel = $('organ');
      DATA.organs.forEach(function (o) { var op = document.createElement('option'); op.value = o.id; op.textContent = o.label; sel.appendChild(op); });
      var cs = $('crop');
      DATA.readers.plant.classes.slice().sort(function (x, y) { return x.name.localeCompare(y.name, 'it'); }).forEach(function (c) {
        var op = document.createElement('option'); op.value = c.label; op.textContent = c.name; cs.appendChild(op);
      });
      colturaRicordata(cs);
      riassuntoOpzioni();
      renderInfo();
      wireInfo();
    })
    .catch(function () { $('model-status').textContent = "Errore nel caricamento dei dati dell'app: ricarica la pagina."; });
  // facoltativi: senza questi file l'app mostra solo le probabilità
  getJSON('hypotheses.json').then(function (d) { DATA.hyp = d; }).catch(function () { DATA.hyp = null; });
  getJSON('lab.json').then(function (d) { DATA.lab = d; }).catch(function () { DATA.lab = null; });
  getJSON('difesa.json').then(function (d) { DATA.difesa = d; }).catch(function () { DATA.difesa = null; });
  getJSON('carenze.json').then(function (d) { DATA.carenze = d; }).catch(function () { DATA.carenze = {}; });
  getJSON('danni_insetti.json').then(function (d) { DATA.danni = d; }).catch(function () { DATA.danni = {}; });
  getJSON('chiave_sintomi.json').then(function (d) { DATA.chiave = d; }).catch(function () { DATA.chiave = null; });
  getJSON('note_legno.json').then(function (d) { DATA.noteLegno = d; }).catch(function () { DATA.noteLegno = []; });
  getJSON('stagioni.json').then(function (d) { DATA.stagioni = d; }).catch(function () { DATA.stagioni = null; });
  getJSON('dal_nome.json').then(function (d) { DATA.dalNome = d; }).catch(function () { DATA.dalNome = null; });
  getJSON('secondo.json').then(function (d) { DATA.secondo = d; if ($('info-secondo')) $('info-secondo').innerHTML = secondoInfo(); }).catch(function () { DATA.secondo = null; });
  getJSON('valutazione.json').then(function (d) { DATA.val = d; if ($('info-val')) $('info-val').innerHTML = valHtml(); }).catch(function () { DATA.val = null; });
  // catalogo Gowan per Consigli e Botte (usi registrati, etichette, programmi, Disciplinare, stato UE)
  var CS = null;
  var catReady = getJSON('catalogo.json').then(function (d) { DATA.cat = d; CS = Consigli.prepara(d); showNorme(); return d; });
  catReady.catch(function () { DATA.cat = null; });
  var opt = function (v, t) { return '<option value="' + esc(v) + '">' + esc(t) + '</option>'; };
  var num = function (v) { return v === '' || v == null ? null : Number(v); };
  var fmtN = function (x) { return String(x).replace('.', ','); };
  var fmtQ = function (q) { return q ? fmtN(q.valore) + ' ' + q.unita : '–'; };
  function normeText() {
    var f = DATA.cat && DATA.cat.fonti;
    if (!f) return '';
    var d = function (iso) { return iso ? iso.split('-').reverse().join('/') : 'n.d.'; };
    return 'Norme in uso: Disciplinare Calabria ' + (f.disciplinare.versione || f.disciplinare.anno) + '; stato UE delle sostanze attive del ' +
      d(f.ue && f.ue.scaricato) + '; etichette Gowan del ' + d(f.gowan && f.gowan.consultato) + (f.norme && f.norme.controllato ? '; ultimo controllo automatico ' + d(f.norme.controllato) : '') + '.';
  }
  function showNorme() { if ($('info-norme')) $('info-norme').textContent = normeText(); }
  // avviso quando coltura e organo indicano una malattia del legno (la foto della foglia non basta)
  function woodNote(crop, organ) {
    return (DATA.noteLegno || []).filter(function (n) { return n.colture.indexOf(crop) >= 0 && n.organi.indexOf(organ) >= 0; })
      .map(function (n) {
        return '<div class="warn"><strong>' + esc(n.titolo) + '</strong><br>' + esc(n.testo) + '<br><span class="muted">Fonti: ' + srcLinks(n.fonti) + '</span></div>';
      }).join('');
  }

  // ------------------------------------------------------------------ calendario dei trattamenti
  var klInit = false, klPending = null, klLast = null;
  function isoOggi(n) { var d = new Date(Date.now() + (n || 0) * 864e5); return d.toISOString().slice(0, 10); }
  function dataIt(s) { if (!s) return ''; var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function initCalendario() {
    if (!CS) return;
    if (!klInit) {
      klInit = true;
      var cat = DATA.cat, byName = function (a, b) { return a.nome.localeCompare(b.nome, 'it'); };
      var cal = cat.colture.filter(function (c) { return c.sezioni.length; }).sort(byName);
      var alt = cat.colture.filter(function (c) { return !c.sezioni.length; }).sort(byName);
      $('kl-crop').innerHTML = '<option value="">Scegli la coltura</option>' +
        '<optgroup label="Colture del Disciplinare della Calabria">' + cal.map(function (c) { return opt(c.nome, c.nome); }).join('') + '</optgroup>' +
        '<optgroup label="Altre colture con prodotti Gowan registrati">' + alt.map(function (c) { return opt(c.nome, c.nome); }).join('') + '</optgroup>';
      $('kl-crop').disabled = false; klCrop();  // i menu successivi dicono «Prima la coltura»
      var defs = (DATA.readers.deficiency || { classes: [] }).classes.filter(function (c) { return DATA.carenze && DATA.carenze[c.label]; });
      $('kl-def').innerHTML = defs.map(function (c) { return opt(c.label, c.name); }).join('');
      $('kl-start').value = isoOggi(0); $('kl-harvest').value = isoOggi(120);
      $('kl-status').textContent = '';
      calendario().then(function (c) {  // zone: stesso elenco del calendario mese per mese; la scelta si ricorda sul telefono
        $('kl-zona').innerHTML = '<option value="">Tutta la Calabria</option>' + (c.zone || []).map(function (z) { return opt(z.id, z.nome); }).join('');
        $('kl-zona').value = window.CalendarioMese ? CalendarioMese.zonaCorrente() : '';
        klZona();
      }, function () { /* senza il calendario il Piano funziona lo stesso, senza zona */ });
      $('kl-zona').addEventListener('change', function () { if (window.CalendarioMese) CalendarioMese.impostaZona($('kl-zona').value); klZona(); });
      $('kl-start').addEventListener('change', klZona);
      $('kl-kind').addEventListener('change', klKind);
      $('kl-crop').addEventListener('change', klCrop);
      $('kl-adv').addEventListener('change', klAdv);
      ['kl-phase', 'kl-sit', 'kl-start', 'kl-harvest', 'kl-def'].forEach(function (id) { $(id).addEventListener('change', klReady); });
      $('kl-go').addEventListener('click', klRun);
    }
    if (klPending) {
      var p = klPending; klPending = null;
      $('kl-kind').value = 'difesa'; klKind(); $('kl-crop').value = p.c; klCrop();
      if (p.a) { $('kl-adv').value = p.a; klAdv(); }
      if (p.f) $('kl-phase').value = p.f;
      klReady();
    }
  }
  function openCalendario(crop, adv, fase) { klPending = { c: crop, a: adv, f: fase }; showTab('calendario'); }
  // ------------------------------------------------------------------ calendario mese per mese (app/calendario_mese.js)
  var meseReady = null;
  function initMese() {
    if (meseReady || !window.CalendarioMese) return;  // montato una volta: resta il mese scelto e dove eri
    var niente = function () { return null; };
    meseReady = Promise.all([calendario(), catReady.catch(niente), ready.catch(niente)]).then(function (a) {
      CalendarioMese.monta({ el: $('cm-box'), dati: a[0], esc: esc, catalogo: function () { return DATA.cat; }, gowan: gowanPerRiga, altri: altriPerRiga,
        zone: zoneDati, consigli: openConsigli, piano: function (c, id) { openCalendario(c, id, null); } });
    });
    meseReady.catch(function () { meseReady = null; $('cm-box').innerHTML = '<p class="muted">Calendario non disponibile: ricarica la pagina.</p>'; });
  }
  // Impara › Cultivar: si monta una volta; i dati (app/data/cultivar.json) si scaricano solo alla prima apertura
  var cvReady = null;
  function initCultivar() {
    if (cvReady || !window.Cultivar) return;
    cvReady = getJSON('cultivar.json').then(function (d) { Cultivar.monta({ el: $('cv-box'), dati: d, esc: esc }); });
    cvReady.catch(function () { cvReady = null; $('cv-box').innerHTML = '<p class="muted">Cultivar non disponibili: controlla la rete e riprova.</p>'; });
  }
  var zonaReady = null;
  function zoneDati() {  // app/data/calendario_zone.json: si scarica solo quando si sceglie una zona
    if (!zonaReady) { zonaReady = getJSON('calendario_zone.json'); zonaReady.catch(function () { zonaReady = null; }); }
    return zonaReady;
  }
  // Piano dei trattamenti: con una zona scelta mostra cosa scriveva l'ARSAC per quella coltura nel mese del primo trattamento (non cambia il calcolo)
  function klZona() {
    var box = $('kl-zbox'), z = $('kl-zona').value;
    if (!box || !window.CalendarioMese) return;
    if (!z) { box.innerHTML = ''; return; }
    var m = Number(($('kl-start').value || isoOggi(0)).slice(5, 7)), g = CalendarioMese.gruppoDi($('kl-crop').value);
    box.innerHTML = '<p class="muted small">Carico i dati della zona…</p>';
    zoneDati().then(function (zd) {
      if ($('kl-zona').value === z) box.innerHTML = '<div class="cal-zonabox cal-zona-piano">' + CalendarioMese.zonaHtml(zd, z, m, g) + '</div>';
    }, function () { box.innerHTML = '<p class="muted small">Dati della zona non disponibili: controlla la rete e riprova.</p>'; });
  }
  var calReady = null;
  function calendario() {
    if (!calReady) { calReady = getJSON('calendario.json'); calReady.catch(function () { calReady = null; }); }
    return calReady;
  }
  function klKind() {
    var dif = $('kl-kind').value === 'difesa';
    $('kl-difesa').hidden = !dif; $('kl-carenza').hidden = dif; $('kl-more').hidden = !dif;
    $('kl-out').innerHTML = ''; klReady();
  }
  function klCrop() {
    var crop = $('kl-crop').value, adv = $('kl-adv'), ph = $('kl-phase');
    $('kl-out').innerHTML = '';
    klZona();
    if (!crop) { inAttesa(adv, 'Prima scegli la coltura'); inAttesa(ph, 'Prima la coltura'); inAttesa($('kl-sit'), 'Prima la malattia'); klReady(); return; }
    var list = Consigli.avversita(CS, crop), c = CS.cat.colture[CS.colture[crop].i];
    var grp = function (t) {
      return list.filter(function (e) { return e.t === t; }).map(function (e) {
        return opt(e.id, e.nome + (e.u.length ? '' : ' — solo sostanze del Disciplinare'));
      }).join('');
    };
    adv.innerHTML = '<option value="">Scegli la malattia o il parassita</option><optgroup label="Malattie">' + grp('malattia') +
      '</optgroup><optgroup label="Insetti, acari e altri parassiti">' + grp('insetto') + '</optgroup>';
    adv.disabled = false;
    ph.innerHTML = Consigli.fasi(CS, crop).map(function (f) {
      return opt(f.id, (f.n ? f.n + '. ' : '') + f.nome + (f.bbch ? ' (BBCH ' + f.bbch[0] + (f.bbch[1] !== f.bbch[0] ? '-' + f.bbch[1] : '') + ')' : ''));
    }).join('');
    ph.disabled = false;
    $('kl-disc').disabled = !c.sezioni.length;
    klAdv();
  }
  function klAdv() {
    var crop = $('kl-crop').value, id = $('kl-adv').value, sit = $('kl-sit');
    $('kl-prods').innerHTML = '';
    if (!crop || !id) { inAttesa(sit, crop ? 'Prima la malattia' : 'Prima la coltura'); klReady(); return; }
    var e = Consigli.avversita(CS, crop).filter(function (x) { return x.id === id; })[0];
    sit.innerHTML = Consigli.situazioni(CS, e.t).map(function (x) { return opt(x.id, x.nome); }).join('');
    sit.disabled = false;
    // prodotti registrati per l'avversità (principi attivi e gruppi di resistenza), da scegliere se si vuole
    var seen = {}, rows = [];
    e.u.forEach(function (i) {
      var p = CS.cat.prodotti[CS.cat.usi[i].p];
      if (seen[p.nome]) return; seen[p.nome] = 1;
      rows.push('<label class="check"><input type="checkbox" class="kl-p" value="' + esc(p.nome) + '"> <span><strong>' + esc(p.nome) + '</strong> — ' +
        esc((p.sostanze || []).map(function (x) { return x.nome; }).join(' + ')) + (p.codici && p.codici.length ? ' <span class="muted">(' + esc(p.codici.join(', ')) + ')</span>' : '') + '</span></label>');
    });
    $('kl-prods').innerHTML = rows.length ? rows.join('') : '<p class="muted">Nessun prodotto Gowan registrato: il calendario elencherà le sostanze ammesse dal Disciplinare.</p>';
    klReady();
  }
  function klReady() {
    var dif = $('kl-kind').value === 'difesa', ok = $('kl-start').value && $('kl-harvest').value;
    $('kl-go').disabled = !(ok && (dif ? $('kl-crop').value && $('kl-adv').value && $('kl-phase').value : $('kl-def').value));
  }
  function klRun() {
    var h;
    if ($('kl-kind').value === 'carenza') {
      var qc = { carenza: $('kl-def').value, coltura: $('kl-crop').value, inizio: $('kl-start').value, raccolta: $('kl-harvest').value, modo: $('kl-mode').value };
      var rc = Calendario.pianoCarenza(DATA.carenze, qc);
      var nome = $('kl-def').selectedOptions[0].textContent;
      h = '<section class="card"><h2>Calendario: ' + esc(nome) + '</h2>';
      if (rc.errore) h += '<p class="warn">' + esc(rc.errore) + '</p>';
      if (rc.interventi.length) {
        h += '<p><strong>' + esc(rc.forma || '') + '</strong>' + (rc.fonte ? ' <span class="muted">— ' + esc(rc.fonte) + '</span>' : '') + '</p>';
        h += '<ol class="tratt">' + rc.interventi.map(function (x) {
          return '<li><p class="t-head"><strong>' + dataIt(x.data) + '</strong>' + (x.dal_precedente ? ' <span class="muted">(+' + x.dal_precedente + ' giorni)</span>' : '') + '</p>' +
            '<p><strong>' + esc(x.prodotto || '') + '</strong></p>' + (x.dose ? '<p class="muted">' + esc(x.dose) + '</p>' : '') + '</li>';
        }).join('') + '</ol>';
      }
      h += (rc.avvisi || []).map(function (a) { return '<p class="muted">' + esc(a) + '</p>'; }).join('');
      klLast = { titolo: nome, interventi: rc.interventi };
    } else {
      var q = { coltura: $('kl-crop').value, avversita: $('kl-adv').value, fase: $('kl-phase').value, situazione: $('kl-sit').value,
                ambito: $('kl-amb').value, bio: $('kl-bio').checked, disciplinare: $('kl-disc').checked && !$('kl-disc').disabled,
                inizio: $('kl-start').value, raccolta: $('kl-harvest').value, fioritura: $('kl-flower').value || null, pressione: $('kl-press').value,
                rame_max: num($('kl-cu').value), ettari: num($('kl-ha').value), acqua: num($('kl-water').value),
                prodotti: Array.prototype.slice.call(document.querySelectorAll('.kl-p:checked')).map(function (x) { return x.value; }) };
      var r;
      try { r = Calendario.piano(CS, q); } catch (err) { $('kl-out').innerHTML = '<div class="card warn">' + esc(err.message) + '</div>'; return; }
      var titolo = q.coltura + ' — ' + (r.avversita || $('kl-adv').selectedOptions[0].textContent);
      h = '<section class="card"><h2>Calendario: ' + esc(titolo) + '</h2>';
      h += '<p class="muted">Dal ' + dataIt(q.inizio) + ' alla raccolta del ' + dataIt(q.raccolta) + (r.fioritura_stimata ? '; piena fioritura ' + (q.fioritura ? 'indicata' : 'stimata') + ' il ' + dataIt(r.fioritura_stimata) : '') +
        '. Pressione ' + esc(q.pressione) + '.</p>';
      if (r.errore) h += '<p class="warn">' + esc(r.errore) + '</p>';
      if (r.interventi.length) {
        h += '<ol class="tratt">' + r.interventi.map(function (x) {
          var dose = [x.dose_ha ? Consigli.fmt(x.dose_ha) + '/ha' : '', x.dose_hl ? Consigli.fmt(x.dose_hl) + '/hl' : ''].filter(Boolean).join(' · ');
          return '<li><p class="t-head"><strong>' + dataIt(x.data) + '</strong>' + (x.dal_precedente ? ' <span class="muted">(+' + x.dal_precedente + ' giorni)</span>' : '') +
            ' · ' + esc(x.fase) + ' <span class="muted">BBCH ~' + x.bbch_stimato + '</span></p>' +
            '<p><strong>' + esc(x.prodotto) + '</strong> <span class="muted">' + esc(x.sostanze.join(' + ')) + (x.gruppi.length ? ' · ' + esc(x.gruppi.join(', ')) : '') + '</span></p>' +
            (dose ? '<p>Dose: ' + esc(dose) + (x.totale ? ' <span class="muted">(totale ' + esc(Consigli.fmt(x.totale)) + ')</span>' : '') + '</p>' : '') +
            '<p class="muted">' + (x.uso_max ? x.uso_n + 'º trattamento su ' + x.uso_max + ' ammessi (' + esc(x.fonte_max || '') + ')' : x.uso_n + 'º trattamento con questo prodotto') +
            (x.phi != null ? ' · carenza ' + x.phi + ' giorni: non oltre il ' + dataIt(x.ultimo_utile) : '') +
            (x.limiti_comuni && x.limiti_comuni.length ? ' · ' + esc(x.limiti_comuni.join('; ')) : '') + '</p>' +
            (x.alternanza ? '<p class="warn">' + esc(x.alternanza) + '</p>' : '') + '</li>';
        }).join('') + '</ol>';
      }
      h += (r.avvisi || []).map(function (a) { return '<p class="muted">' + esc(a) + '</p>'; }).join('');
      if (r.disciplinare && r.disciplinare.length) {
        h += '<details' + (r.interventi.length ? '' : ' open') + '><summary><strong>Sostanze ammesse dal Disciplinare della Calabria</strong> (anche di altre aziende)</summary>' +
          r.disciplinare.map(function (row) {
            return '<p><strong>' + esc(row.avversita) + '</strong> <span class="muted">(' + esc(row.coltura) + ', pag. ' + row.pagina + ')</span></p>' +
              (row.criteri ? '<p class="muted">' + esc(row.criteri) + '</p>' : '') + '<ul>' + row.sostanze.map(function (x) {
                return '<li>' + esc(x.nome) + (x.limiti.length ? ' <span class="muted">— ' + esc(x.limiti.join('; ')) + '</span>' : '') + '</li>';
              }).join('') + '</ul>';
          }).join('') + '</details>';
      }
      klLast = { titolo: titolo, interventi: r.interventi };
    }
    if (klLast.interventi.length)
      h += '<div class="row"><button type="button" id="kl-ics">Aggiungi al calendario del telefono</button><button type="button" class="secondary" id="kl-print">Stampa</button></div>';
    h += '<p class="muted">Strumento di supporto: prima di ogni trattamento controlla l\'etichetta del prodotto, che prevale, e le condizioni in campo.</p></section>';
    $('kl-out').innerHTML = h;
    if ($('kl-ics')) $('kl-ics').addEventListener('click', function () {
      var blob = new Blob([Calendario.ics(klLast.titolo, klLast.interventi)], { type: 'text/calendar' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'trattamenti.ics'; document.body.appendChild(a); a.click(); a.remove();
    });
    if ($('kl-print')) $('kl-print').addEventListener('click', function () { window.print(); });
    $('kl-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ------------------------------------------------------------------ schede
  var TABS = ['reader', 'consigli', 'mese', 'calendario', 'quiz', 'corsi', 'cultivar', 'tank', 'info'], tabAttiva = 'reader';
  // cinque voci in basso (Diagnosi, Calendario, Difesa, Impara, Info); Calendario, Difesa e Impara hanno un selettore a segmenti
  var GRUPPO = { consigli: 'difesa', mese: 'calendario', calendario: 'calendario', tank: 'difesa', corsi: 'impara', quiz: 'impara', cultivar: 'impara' };
  var GRUPPI = { calendario: 'mese', difesa: 'consigli', impara: 'corsi' };  // la scheda a cui porta la voce in basso: l'ultima aperta del gruppo
  var posizioni = {};  // dove eri in ogni scheda: tornando dalla barra in basso si riparte da lì
  function showTab(name, ricorda) {
    posizioni[tabAttiva] = window.pageYOffset || 0;
    tabAttiva = name;
    if (name !== 'corsi' && window.Lezioni) Lezioni.ferma();
    TABS.forEach(function (t) {
      $('tab-' + t).hidden = t !== name;
      $('t-' + t).setAttribute('aria-selected', String(t === name));
    });
    var gr = GRUPPO[name] || null;
    if (gr) GRUPPI[gr] = name;
    Object.keys(GRUPPI).forEach(function (k) {
      $('sub-' + k).hidden = k !== gr;
      $('g-' + k).setAttribute('aria-selected', String(k === gr));
    });
    if (name === 'tank') ready.then(initTank);
    if (name === 'consigli') catReady.then(initConsigli, function () { $('cs-status').textContent = 'Catalogo non disponibile: ricarica la pagina.'; });
    if (name === 'mese') initMese();
    if (name === 'quiz' && window.QuizGiri) aggiornaQuiz();
    if (name === 'calendario') catReady.then(initCalendario, function () { $('kl-status').textContent = 'Catalogo non disponibile: ricarica la pagina.'; });
    if (name === 'corsi') initCorsi();
    if (name === 'cultivar') initCultivar();
    var y = ricorda && posizioni[name] ? posizioni[name] : 0;
    window.scrollTo(0, y);
    if (y) window.requestAnimationFrame(function () { window.scrollTo(0, y); });
  }
  TABS.forEach(function (t) { $('t-' + t).addEventListener('click', function () { showTab(t, t !== tabAttiva); }); });
  Object.keys(GRUPPI).forEach(function (g) {
    $('g-' + g).addEventListener('click', function () { var t = GRUPPO[tabAttiva] === g ? tabAttiva : GRUPPI[g]; showTab(t, t !== tabAttiva); });
  });

  // ------------------------------------------------------------------ modello
  // Il modello si scarica una volta sola e resta nella memoria permanente dell'app (Cache Storage), legato
  // alla sua versione (app/model/parti.json): le volte successive si apre subito, anche senza rete.
  // Lo apre il motore (app/motore.js) in un worker, fuori dalla pagina: la pagina non si blocca mentre il modello
  // lavora e i suoi 480 MB di pesi non pesano su di lei; il file si legge a pezzi, senza copie (app/motore-comune.js).
  // Prima il browser arrivava a oltre 2 GB di memoria e su molti telefoni la pagina si chiudeva da sola.
  // Vale per il modello principale e per il secondo parere, ognuno con la sua cartella e la sua memoria.
  var modelPromise = null, CACHE_MODELLO = 'plantcare-modello';
  // Acceso mentre il modello si prepara: se la pagina si chiude (memoria del telefono) resta acceso e la volta dopo
  // il modello non parte da solo (niente giro continuo di chiusure): lo si prepara con un tocco.
  var AVVIO_KEY = 'plantcare-avvio', CHIUSURE_KEY = 'plantcare-chiusure', avvioInterrotto = false, nChiusure = 0;
  try {
    var t0Avvio = Number(localStorage.getItem(AVVIO_KEY) || 0);
    nChiusure = Number(localStorage.getItem(CHIUSURE_KEY) || 0);
    if (t0Avvio && Date.now() - t0Avvio < 30 * 60e3) {
      avvioInterrotto = true; nChiusure++;
      localStorage.setItem(CHIUSURE_KEY, String(nChiusure));
      if (window.Guardia) Guardia.registra('chiusura', "la pagina si è chiusa mentre il modello si preparava");
    }
    localStorage.removeItem(AVVIO_KEY);
  } catch (e) { /* senza memoria nel telefono si va avanti lo stesso */ }
  function segnaAvvio(si) { try { if (si) localStorage.setItem(AVVIO_KEY, String(Date.now())); else localStorage.removeItem(AVVIO_KEY); } catch (e) { /* come sopra */ } }
  function bottoneModello(testo) {
    var b = $('modello-riprova');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'modello-riprova'; b.className = 'secondary';
      $('model-status').insertAdjacentElement('afterend', b);
      b.addEventListener('click', function () { b.hidden = true; ready.then(function () { return loadModel(false); }).catch(function () {}); });
    }
    b.textContent = testo; b.hidden = false;
  }
  function loadModel(sottofondo) {
    if (session && session.morta) { session = null; modelPromise = null; }  // il motore si era fermato: si riapre
    if (session) return Promise.resolve(session);
    if (modelPromise) { if (!sottofondo) $('prog').hidden = false; return modelPromise; }
    $('prog').hidden = false;
    if ($('modello-riprova')) $('modello-riprova').hidden = true;
    $('prog').firstElementChild.style.width = '0%';
    $('model-status').textContent = 'Scaricamento del modello in corso…';
    segnaAvvio(true);
    modelPromise = Motore.apri({
      cartella: 'app/model/', cache: CACHE_MODELLO, chiave: 'plantcare-parti', intero: 'plantcare.onnx',
      avanza: function (g, total) {
        $('prog').firstElementChild.style.width = Math.min(100, g / total * 100).toFixed(0) + '%';
        $('model-status').textContent = 'Scaricamento del modello: ' + Math.round(g / 1e6) + ' di ' + Math.round(total / 1e6) + ' MB (solo la prima volta)…';
      },
      preparo: function () { $('model-status').textContent = 'Preparazione del modello…'; }
    }).then(function (s) {
      session = s; segnaAvvio(false); nChiusure = 0;
      try { localStorage.removeItem(CHIUSURE_KEY); } catch (e) { /* come sopra */ }
      $('prog').hidden = true; $('model-status').textContent = 'Modello pronto: resta nel telefono e funziona anche senza rete.'; return s;
    }, function (err) {
      modelPromise = null; $('prog').hidden = true; segnaAvvio(false);
      if (window.Guardia) Guardia.registra('modello', err && (err.msg || err.message) || err);
      if (err && err.rete) {
        $('model-status').textContent = 'Scaricamento del modello non riuscito: controlla la connessione e riprova.';
        bottoneModello('Riprova');
      } else {
        $('model-status').textContent = 'Il modello non si è aperto: di solito manca memoria nel telefono. Chiudi le altre app e le schede aperte, poi riprova.';
        bottoneModello('Riprova');
      }
      throw err;
    });
    return modelPromise;
  }
  // si comincia a scaricare appena l'app è aperta (non con "risparmio dati" attivo, né dopo una chiusura improvvisa)
  (function () {
    var risparmio = navigator.connection && navigator.connection.saveData;
    if (avvioInterrotto) {
      $('model-status').textContent = nChiusure > 1
        ? "L'app si è chiusa di nuovo mentre preparava il modello. Chiudi le altre app e le schede aperte, poi tocca il pulsante."
        : "L'ultima volta l'app si è chiusa mentre preparava il modello (di solito è la memoria del telefono). Tocca il pulsante per riprovare.";
      bottoneModello('Prepara il modello');
      return;
    }
    if (risparmio) return;
    var via = function () { ready.then(function () { return loadModel(true); }).catch(function () {}); };
    if (window.requestIdleCallback) window.requestIdleCallback(via, { timeout: 4000 }); else setTimeout(via, 1500);
  })();

  // quadrato scelto (di base quello centrale) ridimensionato a 224 px, normalizzato;
  // secondo elemento del batch: immagine specchiata (solo: batch di una sola immagine, senza specchio);
  // px: lato diverso da 224, per il secondo parere
  function toTensor(source, w, h, sq, solo, px) {
    var lato = px || SIZE;
    var c = $('canvas'); c.width = lato; c.height = lato;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (sq && sq.intera) {  // foto intera, con bordi grigi fino al quadrato (niente si taglia)
      var L = Math.max(w, h), k = lato / L;
      ctx.fillStyle = 'rgb(124,116,104)'; ctx.fillRect(0, 0, lato, lato);
      ctx.drawImage(source, 0, 0, w, h, (L - w) / 2 * k, (L - h) / 2 * k, w * k, h * k);
    } else {
      var s = sq ? sq.s : Math.min(w, h), x0 = sq ? sq.x : (w - s) / 2, y0 = sq ? sq.y : (h - s) / 2;
      ctx.drawImage(source, x0, y0, s, s, 0, 0, lato, lato);
    }
    var px = ctx.getImageData(0, 0, lato, lato).data, n = lato * lato;
    var B = solo ? 1 : 2, data = new Float32Array(B * 3 * n);
    for (var y = 0; y < lato; y++) {
      for (var x = 0; x < lato; x++) {
        var i = (y * lato + x) * 4, j = y * lato + x, jf = y * lato + (lato - 1 - x);
        for (var k = 0; k < 3; k++) {
          var v = (px[i + k] / 255 - MEAN[k]) / STD[k];
          data[k * n + j] = v; if (B === 2) data[3 * n + k * n + jf] = v;
        }
      }
    }
    return { data: data, dims: [B, 3, lato, lato] };  // il motore (app/motore.js) lo passa al modello
  }

  // ------------------------------------------------------------------ data e luogo dello scatto
  // Dalla foto (EXIF del JPEG) si leggono la data di scatto e, se c'è, la posizione GPS. Tutto resta nel telefono:
  // servono solo per il mese (periodo tipico delle malattie, fase della coltura, stagionalità degli insetti e delle
  // malattie al Sud) e per sapere se la foto è del Sud Italia. Senza data si usa quella di oggi.
  var scatto = null;
  function leggiExif(file) {
    return new Promise(function (ok) {
      if (!file || !file.slice || typeof FileReader === 'undefined') return ok(null);
      var fr = new FileReader();
      fr.onload = function () { try { ok(exifDa(new DataView(fr.result))); } catch (e) { ok(null); } };
      fr.onerror = function () { ok(null); };
      fr.readAsArrayBuffer(file.slice(0, 256 * 1024));
    });
  }
  function exifDa(v) {
    if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
    var o = 2;
    while (o + 10 < v.byteLength) {
      var m = v.getUint16(o), n = v.getUint16(o + 2);
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return exifTiff(v, o + 10);
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) return null;
      o += 2 + n;
    }
    return null;
  }
  function exifTiff(v, t) {
    var le = v.getUint16(t) === 0x4949;
    var u16 = function (p) { return v.getUint16(t + p, le); }, u32 = function (p) { return v.getUint32(t + p, le); };
    var ifd = function (p) {
      var out = {}, k = u16(p);
      for (var i = 0; i < k && i < 200; i++) { var e = p + 2 + i * 12; out[u16(e)] = { n: u32(e + 4), val: e + 8 }; }
      return out;
    };
    var asc = function (e) {
      var p = e.n > 4 ? u32(e.val) : e.val, s = '';
      for (var i = 0; i < e.n && i < 64; i++) { var c = v.getUint8(t + p + i); if (!c) break; s += String.fromCharCode(c); }
      return s;
    };
    var rat = function (e, i) { var p = u32(e.val) + i * 8; return u32(p) / (u32(p + 4) || 1); };
    var gradi = function (e) { return rat(e, 0) + rat(e, 1) / 60 + rat(e, 2) / 3600; };
    var i0 = ifd(u32(4)), res = {};
    var ex = i0[0x8769] ? ifd(u32(i0[0x8769].val)) : {};
    var d = ex[0x9003] ? asc(ex[0x9003]) : i0[0x0132] ? asc(i0[0x0132]) : '';
    var m = /^(\d{4}):(\d{2}):(\d{2})/.exec(d);
    if (m && +m[1] > 1990 && +m[2] >= 1 && +m[2] <= 12) { res.data = m[1] + '-' + m[2] + '-' + m[3]; res.mese = +m[2]; }
    if (i0[0x8825]) {
      var g = ifd(u32(i0[0x8825].val));
      if (g[2] && g[4] && g[2].n === 3 && g[4].n === 3) {
        var lat = gradi(g[2]), lon = gradi(g[4]);
        if (g[1] && asc(g[1]) === 'S') lat = -lat;
        if (g[3] && asc(g[3]) === 'W') lon = -lon;
        if (isFinite(lat) && isFinite(lon) && (lat || lon)) { res.lat = lat; res.lon = lon; }
      }
    }
    return res;
  }
  // Sud Italia e isole (Campania, Puglia, Basilicata, Calabria, Sicilia: i luoghi della tabella delle stagioni),
  // con un rettangolo largo: va bene anche il Lazio del sud o il Molise, che hanno stagioni simili.
  function alSud(lat, lon) { return lat >= 36.4 && lat <= 41.6 && lon >= 12.3 && lon <= 18.6; }
  function meseFoto() { return scatto && scatto.mese ? scatto.mese : new Date().getMonth() + 1; }
  function scattoHtml() {
    if (!scatto || (!scatto.data && scatto.lat == null)) return '';
    var t = [];
    if (scatto.data) t.push('scattata il ' + scatto.data.split('-').reverse().join('/'));
    if (scatto.lat != null) t.push(alSud(scatto.lat, scatto.lon) ? 'al Sud' : 'fuori dal Sud Italia');
    return '<p class="muted">Foto ' + t.join(', ') + ' (dati della foto, letti solo nel telefono).</p>';
  }
  // Insetti e acari senza foto di addestramento, riconosciuti dal nome scientifico (app/data/dal_nome.json,
  // scripts/classi_dal_nome.py): l'impronta BioCLIP 2 della foto si confronta con i testi "a photo of <specie>." di
  // tutte le classi degli insetti e delle specie nuove. Si segnala solo una specie nuova verificata, se supera la
  // soglia (falsi allarmi sulle foto di campo di insetti già noti: 0,3%). Non cambia le probabilità dei lettori.
  var testiNome = null;
  function dalNome(res) {
    var D = DATA.dalNome, f = res.bioclip2;
    if (!D || !f || !D.nuove || !D.nuove.length) return null;
    if (!testiNome) {
      var b = atob(D.testi_int8), q = new Int8Array(b.length);
      for (var i = 0; i < b.length; i++) q[i] = b.charCodeAt(i) << 24 >> 24;
      testiNome = q;
    }
    var dim = D.dim, n = testiNome.length / dim, nf = 0, l = new Float64Array(n), mx = -1e9, s = 0;
    for (var j = 0; j < dim; j++) nf += f[j] * f[j];
    nf = Math.sqrt(nf) || 1;
    for (var c = 0; c < n; c++) {
      var d = 0, o = c * dim;
      for (var k = 0; k < dim; k++) d += testiNome[o + k] * f[k];
      l[c] = D.scala * d / 127 / nf; if (l[c] > mx) mx = l[c];
    }
    for (c = 0; c < n; c++) { l[c] = Math.exp(l[c] - mx); s += l[c]; }
    var best = null;
    D.nuove.forEach(function (x, i) {
      var p = l[D.classi_lettore + i] / s;
      if (x.verificata && p >= D.soglia && (!best || p > best.p)) best = { c: x, p: p };
    });
    return best;
  }
  function dalNomeHtml(res) {
    var b = res.dalNome; if (!b) return '';
    var m = b.c.misura;
    return '<div class="card warn"><p><strong>Possibile anche: ' + esc(b.c.name) + '</strong> <span class="muted">' + pct(b.p) + '</span></p>' +
      '<p class="muted">Specie del Disciplinare senza foto di addestramento: riconosciuta dal nome scientifico con BioCLIP 2' +
      (m ? ' (sulle ' + m.n + ' foto disponibili giusta nel ' + String(m.top1).replace('.', ',') + '% dei casi)' : '') +
      '. Verifica con la lente prima di trattare.</p></div>';
  }
  // Stagionalità al Sud (app/data/stagioni.json, scripts/stagionalita.py): per ogni insetto e malattia, quanto è
  // osservato in ogni mese su iNaturalist al Sud rispetto agli altri insetti o funghi (1 = come gli altri). La
  // probabilità si sposta di poco (esponente beta, scelto sulla validazione); solo per foto del Sud o senza GPS.
  function applicaStagione(res) {
    var S = DATA.stagioni;
    if (!S || !S.beta || !S.classi) return res;
    if (scatto && scatto.lat != null && !alSud(scatto.lat, scatto.lon)) return res;
    var m = meseFoto() - 1;
    ['disease', 'pest'].forEach(function (hd) {
      var b = S.beta[hd], p = res[hd];
      if (!b || !p || !DATA.readers[hd]) return;
      var C = DATA.readers[hd].classes, q = p.map(function (x, i) {
        var r = S.classi[hd + '|' + C[i].label];
        return r ? x * Math.pow(r[m], b) : x;
      });
      var s = q.reduce(function (a, c) { return a + c; }, 0);
      if (s > 0) res[hd] = q.map(function (x) { return x / s; });
    });
    res.stagione = true;
    return res;
  }

  var lastPhoto = null, lastPred = null;
  function keepPhoto(source, w, h) {
    var k = Math.min(1, 1024 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.88);
  }

  var serieFoto = [], aggiungiFoto = false, MAX_FOTO = 6, lottoSecs = 0;
  function miniatura(source, w, h) {  // quadrato centrale di 144 px, per le miniature delle foto unite
    var s = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = 144;
    c.getContext('2d').drawImage(source, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 144, 144);
    return c.toDataURL('image/jpeg', 0.8);
  }
  function unisciFoto(serie) {
    var pareri = serie.filter(function (r) { return r.secondo; }).map(function (r) { return r.secondo; });
    var chiede = serie.some(function (r) { return r.chiedeSecondo; });
    if (serie.length === 1) return Object.assign({}, serie[0], { nFoto: 1, pareri: pareri });
    var out = { nFoto: serie.length, perFoto: serie, pareri: pareri, chiedeSecondo: chiede };
    out.riquadri = [].concat.apply([], serie.map(function (r) { return r.riquadri || []; }));
    Object.keys(serie[0]).forEach(function (hd) {
      if (!Array.isArray(serie[0][hd]) || hd === 'riquadri') return;
      var k = serie[0][hd].length, v = [];
      for (var i = 0; i < k; i++) {
        var vals = serie.map(function (r) { return r[hd][i]; });
        v.push(hd === 'pest' ? Math.max.apply(null, vals) : vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
      }
      if (hd === 'pest') { var sm = v.reduce(function (a, b) { return a + b; }, 0); v = v.map(function (q) { return q / sm; }); }
      out[hd] = v;
    });
    return out;
  }
  // Zona della foto con più colori da sintomo (giallo, bruno, macchie scure) vicino al verde della foglia:
  // quadrato di lato metà del lato corto. Serve a guardare da vicino le macchie piccole, come fa un agronomo
  // con la lente. null se la foto non ha abbastanza foglia o sintomi (si usa allora il ritaglio centrale).
  function zonaSintomo(source, w, h) {
    var k = 96 / Math.max(w, h), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(source, 0, 0, W, H);
    var px = ctx.getImageData(0, 0, W, H).data, n = W * H, verde = new Uint8Array(n), sint = new Uint8Array(n), nv = 0;
    for (var i = 0; i < n; i++) {
      var r = px[4 * i] / 255, g = px[4 * i + 1] / 255, b = px[4 * i + 2] / 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, hue = 0, sat = mx ? d / mx : 0;
      if (d) { hue = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); if (hue < 0) hue += 360; }
      if (hue >= 60 && hue <= 160 && sat > 0.18 && mx > 0.15) { verde[i] = 1; nv++; }
      if ((hue >= 15 && hue < 60 && sat > 0.25 && mx > 0.2) || (mx < 0.3 && mx > 0.05 && sat > 0.15 && hue < 60)) sint[i] = 1;
    }
    if (nv < 0.05 * n) return null;
    // sintomi con del verde entro 3 pixel (sulla foglia, non terra o sfondo), poi densità nel quadrato
    var ii = new Float32Array((W + 1) * (H + 1)), tot = 0;
    var vi = new Float32Array((W + 1) * (H + 1));
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) vi[(y + 1) * (W + 1) + x + 1] = verde[y * W + x] + vi[y * (W + 1) + x + 1] + vi[(y + 1) * (W + 1) + x] - vi[y * (W + 1) + x];
    var somma = function (A, x0, y0, x1, y1) { return A[y1 * (W + 1) + x1] - A[y0 * (W + 1) + x1] - A[y1 * (W + 1) + x0] + A[y0 * (W + 1) + x0]; };
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var s = 0;
      if (sint[y * W + x]) s = somma(vi, Math.max(0, x - 3), Math.max(0, y - 3), Math.min(W, x + 4), Math.min(H, y + 4)) > 0 ? 1 : 0;
      tot += s; ii[(y + 1) * (W + 1) + x + 1] = s + ii[y * (W + 1) + x + 1] + ii[(y + 1) * (W + 1) + x] - ii[y * (W + 1) + x];
    }
    if (tot < 0.01 * n) return null;
    var L = Math.max(2, Math.floor(Math.min(W, H) * 0.5)), best = -1, bx = 0, by = 0;
    for (y = 0; y + L <= H; y++) for (x = 0; x + L <= W; x++) {
      var v = somma(ii, x, y, x + L, y + L); if (v > best) { best = v; bx = x; by = y; }
    }
    if (best / (L * L) < 0.05) return null;
    var S = Math.min(w, h) * 0.5, cx = (bx + L / 2) / k, cy = (by + L / 2) / k;
    return { x: Math.min(Math.max(cx - S / 2, 0), w - S), y: Math.min(Math.max(cy - S / 2, 0), h - S), s: S };
  }
  // Più viste della stessa foto, come chi guarda la pianta da lontano e da vicino: quadrato scelto (o
  // centrale), foto intera, ritaglio stretto al 70% e zona con i sintomi; le probabilità si mediano.
  // Misura sulle foto di validazione in docs/miglioramento.md (sezione 24).
  function vistePer(source, w, h, sq) {
    var base = sq || { x: (w - Math.min(w, h)) / 2, y: (h - Math.min(w, h)) / 2, s: Math.min(w, h) };
    var c70 = { x: base.x + base.s * 0.15, y: base.y + base.s * 0.15, s: base.s * 0.7 };
    var v = [base];
    if (VISTE.intera && !sq) v.push({ intera: true });
    if (VISTE.c70) v.push(c70);
    if (VISTE.zona && !sq) { var z = zonaSintomo(source, w, h); v.push(z || c70); }
    return v;
  }
  // Lettura a riquadri per le malattie: griglia 3×3 di quadrati di lato metà del lato corto (misura in
  // docs/miglioramento.md, sezione 36). Ogni riquadro passa dal modello da solo, senza lo specchio: su 1.267 foto
  // stesse diagnosi giuste (2 domande in più), metà del tempo (sezione 43).
  // Solo per le foto incerte; la domanda si fa se un riquadro vede un'altra malattia con probabilità ≥ soglia.
  var RIQUADRI = { attivo: true, lato: 0.5, griglia: 3, soglia: 0.5 };
  function zoneMalattia(w, h) {
    var s = Math.min(w, h) * RIQUADRI.lato, G = RIQUADRI.griglia, out = [];
    var righe = ['in alto', 'al centro', 'in basso'], colonne = ['a sinistra', 'al centro', 'a destra'];
    for (var j = 0; j < G; j++) for (var i = 0; i < G; i++) {
      var nome = righe[j] === 'al centro' && colonne[i] === 'al centro' ? 'al centro' : righe[j] + ' ' + colonne[i];
      out.push({ x: (w - s) * i / (G - 1), y: (h - s) * j / (G - 1), s: s, nome: nome });
    }
    return out;
  }
  // le classi spente (spinta negativa in readers.json: imparate da foto sbagliate) non escono nemmeno dai riquadri
  function senzaSpente(hd, p) {
    var sp = DATA.readers[hd].spinte || {}, spente = {};
    Object.keys(sp).forEach(function (k) { if (sp[k] < 0) spente[k] = sp[k]; });
    return window.Domande ? Domande.spingi(spente, DATA.readers[hd].classes.map(function (c) { return c.label; }), p) : p;
  }
  function leggiRiquadri(sess, source, w, h) {
    var t0 = performance.now(), out = [];
    return zoneMalattia(w, h).reduce(function (pr, z) {
      return pr.then(function () {
        return sess.run({ image: toTensor(source, w, h, z, true) }).then(function (outs) {
          if (!outs.disease) return;
          // anche gli insetti del riquadro (stessa lettura, nessun calcolo in più): domanda sugli insetti visti
          out.push({ nome: z.nome, disease: senzaSpente('disease', Array.prototype.slice.call(outs.disease.data)),
                     pest: outs.pest ? Array.prototype.slice.call(outs.pest.data) : null });
        });
      });
    }, Promise.resolve()).then(function () { out.secondi = (performance.now() - t0) / 1000; return out; });
  }
  // ------------------------------------------------------------------ secondo parere
  // Sulle foto in cui la prima risposta sulla malattia è debole si chiede a un secondo modello, Pl@ntDINO, che guarda
  // la foto a pezzetti (app/secondo.js, docs/miglioramento.md §63). Sta in un file a parte (app/secondo/): si scarica
  // quando l'utente lo chiede la prima volta, poi resta nel telefono e si usa da solo su tutte le foto incerte.
  // Spento finché app/data/secondo.json non dice "attivo".
  var CACHE_SECONDO = 'plantcare-secondo', secondoPromise = null, secondoQui = false, secondoInCorso = false;
  function secondoNelTelefono() {
    if (secondoQui) return Promise.resolve(true);
    if (typeof caches === 'undefined' || (navigator.deviceMemory && navigator.deviceMemory < 4)) return Promise.resolve(false);  // poca memoria: niente secondo modello da solo
    var n = 0;
    try { n = JSON.parse(localStorage.getItem('plantcare-parti-secondo') || '{}').parti.length; } catch (e) { return Promise.resolve(false); }
    return caches.open(CACHE_SECONDO).then(function (c) { return c.keys(); }).then(function (k) { secondoQui = n > 0 && k.length >= n; return secondoQui; })
      .catch(function () { return false; });
  }
  function caricaSecondo(avanza) {
    if (secondoPromise) {
      return secondoPromise.then(function (x) {
        if (x.morta) { secondoPromise = null; return caricaSecondo(avanza); }
        return x;
      });
    }
    secondoPromise = Motore.apri({ cartella: 'app/secondo/', cache: CACHE_SECONDO, chiave: 'plantcare-parti-secondo', intero: 'secondo.onnx', avanza: avanza || function () {} })
      .catch(function (e) { secondoPromise = null; throw e; });
    return secondoPromise;
  }
  // il secondo modello occupa circa 400 MB: dopo un minuto che non serve si lascia andare (si riapre dalla memoria del telefono)
  var secondoTimer = null;
  function secondoRiposa() {
    clearTimeout(secondoTimer);
    secondoTimer = setTimeout(function () {
      if (!secondoPromise || secondoInCorso) return;
      var pr = secondoPromise; secondoPromise = null;
      pr.then(function (x) { x.rilascia(); }).catch(function () {});
    }, 60000);
  }
  // il secondo modello guarda la foto e le probabilità delle malattie di quella foto si aggiornano
  function chiediSecondo(foto, source, w, h, sq, avanza) {
    var S = DATA.secondo, B = S.specchio ? 2 : 1, t0 = 0;
    return caricaSecondo(avanza).then(function (s) {
      t0 = performance.now();
      return s.run({ image: toTensor(source, w, h, sq, !S.specchio, S.px) });
    }).then(function (outs) {
      var o = outs.malattie.data, k = o.length / B, pe = [];
      for (var i = 0; i < k; i++) pe.push(B === 2 ? (o[i] + o[k + i]) / 2 : o[i]);
      var prima = top(foto.disease, 1)[0];
      foto.disease = Secondo.unisci(foto.disease, pe, S);
      foto.secondo = { prima: prima, dopo: top(foto.disease, 1)[0], secondi: (performance.now() - t0) / 1000 };
      foto.chiedeSecondo = false; secondoRiposa();
    });
  }
  // vero se il secondo parere serviva, era già nel telefono ed è arrivato
  function secondoParere(foto, source, w, h, sq, avvisa) {
    if (!foto.chiedeSecondo) return Promise.resolve(false);
    return secondoNelTelefono().then(function (c) {
      if (!c) return false;
      if (avvisa) avvisa();
      return chiediSecondo(foto, source, w, h, sq).then(function () { return true; });
    }).catch(function () { return false; });
  }
  function ridisegna(secs) {
    var r = unisciFoto(serieFoto);
    r.crop = $('crop').value || null;
    applicaColtura(r);
    render(r, secs);
  }
  // pulsante nel risultato: scarica il secondo modello e lo chiede per le foto incerte già analizzate
  function scaricaSecondo() {
    var serie = serieFoto, ripeti = function (testo) { var e = $('secondo-stato'); if (e) e.textContent = testo; };
    secondoInCorso = true;
    if ($('btn-secondo')) $('btn-secondo').disabled = true;
    return serie.filter(function (f) { return f.chiedeSecondo && f.copia; }).reduce(function (pr, f) {
      return pr.then(function () {
        return new Promise(function (ok, no) {
          var img = new Image(); img.onload = function () { ok(img); }; img.onerror = no; img.src = f.copia.url;
        }).then(function (img) {
          var w = img.naturalWidth, h = img.naturalHeight, q = f.copia.sq;
          return chiediSecondo(f, img, w, h, q ? { x: q.x * w, y: q.y * h, s: q.s * w } : null, function (g, tot) {
            ripeti('Scaricamento del secondo modello: ' + Math.round(g / 1e6) + ' di ' + Math.round(tot / 1e6) + ' MB (solo la prima volta)…');
          });
        });
      });
    }, Promise.resolve()).then(function () {
      secondoInCorso = false; secondoQui = true;
      if (serieFoto === serie) ridisegna(lastSecs);
    }).catch(function () {
      secondoInCorso = false;
      if ($('btn-secondo')) $('btn-secondo').disabled = false;
      ripeti('Scaricamento non riuscito: controlla la connessione e riprova.');
    });
  }
  function pareriHtml(res) {
    var S = DATA.secondo, C = DATA.readers.disease.classes, h = '';
    if (!S || !S.attivo) return '';
    (res.pareri || []).forEach(function (x) {
      var a = C[x.prima[1]].name, b = C[x.dopo[1]].name;
      h += '<p><strong>Secondo parere (' + esc(S.modello) + '):</strong> ' + (a === b ? 'conferma ' + esc(b) + '.' :
        'l\'app da sola avrebbe detto ' + esc(a) + ' (' + pct(x.prima[0]) + ', incerta); con il secondo modello la risposta è ' + esc(b) + '.') + '</p>';
    });
    if (h) h = '<div class="card">' + h + '</div>';
    if (res.chiedeSecondo && !secondoQui) {
      h += '<div class="card"><p><strong>Vuoi un secondo parere?</strong> Sulla malattia l\'app è incerta. Un secondo modello (' + esc(S.modello) +
        '), che guarda i dettagli piccoli, può aiutare. Si scarica una volta sola (' + S.mb + ' MB, meglio con il Wi-Fi), poi funziona da solo e anche senza rete.</p>' +
        '<p><button type="button" class="secondary" id="btn-secondo"' + (secondoInCorso ? ' disabled' : '') + '>Scarica e chiedi</button></p>' +
        '<p class="muted" id="secondo-stato">' + (secondoInCorso ? 'Scaricamento in corso…' : '') + '</p></div>';
    }
    return h;
  }
  function secondoInfo() {
    var S = DATA.secondo;
    return S && S.attivo ? '<p><strong>Secondo parere.</strong> Quando la risposta dell\'app sulla malattia sta sotto il ' + Math.round(S.soglia * 100) + '% l\'app può chiedere a ' + esc(S.modello) + ' di Pl@ntNet, un modello costruito con DINOv3 (Built with DINOv3; ' +
      '<a href="app/secondo/LICENSE" target="_blank" rel="noopener">licenza</a>). Dice solo quale malattia vede: se la pianta è sana lo decide sempre l\'app. Nelle nostre prove in media cambia poco: aiuta soprattutto sui sintomi piccoli (cocciniglie, mine delle foglie, fumaggine) e ogni risposta mostra cosa avrebbe detto l\'app da sola.</p>' : '';
  }
  // lotto: più foto scelte insieme ({i, n, ultimo}); il risultato si mostra dopo l'ultima
  var giroAnalisi = 0;
  function analyze(source, w, h, sq, lotto) {
    var giro = ++giroAnalisi;
    lastPhoto = keepPhoto(source, w, h);
    var pre = lotto && lotto.n > 1 ? 'Foto ' + (lotto.i + 1) + ' di ' + lotto.n + ': ' : '';
    $('out').innerHTML = '<div class="card">' + pre + 'Analisi in corso…</div>';
    return ready.then(function () { return loadModel(false); }).then(function (s) {
      var t0 = performance.now(), viste = vistePer(source, w, h, sq), somme = {};
      return viste.reduce(function (pr, vista, nv) {
        return pr.then(function () {
          if (viste.length > 1) $('out').innerHTML = '<div class="card">' + pre + 'Analisi in corso: vista ' + (nv + 1) + ' di ' + viste.length + '…</div>';
          return s.run({ image: toTensor(source, w, h, vista) }).then(function (outs) {
            HEADS.concat(['pest']).forEach(function (hd) {
              if (!outs[hd] || !DATA.readers[hd]) return;
              var o = outs[hd].data, k = o.length / 2, acc = somme[hd] || (somme[hd] = new Float64Array(k));
              for (var i = 0; i < k; i++) acc[i] += (o[i] + o[k + i]) / 2 / viste.length;
            });
            if (outs.bioclip2) {  // impronta BioCLIP 2 della foto (media di foto e specchio), per le specie dal nome
              var ob = outs.bioclip2.data, kb = ob.length / 2, ab = somme.bioclip2 || (somme.bioclip2 = new Float64Array(kb));
              for (var ib = 0; ib < kb; ib++) ab[ib] += (ob[ib] + ob[kb + ib]) / 2 / viste.length;
            }
          });
        });
      }, Promise.resolve()).then(function () {
        var res = {};
        Object.keys(somme).forEach(function (hd) { res[hd] = Array.prototype.slice.call(somme[hd]); });
        // classi che il lettore delle malattie sottostima (la fumaggine): spinta a priori scelta sulla validazione (readers.json, docs §71)
        if (res.disease && window.Domande && DATA.readers.disease.spinte)
          res.disease = Domande.spingi(DATA.readers.disease.spinte, DATA.readers.disease.classes.map(function (c) { return c.label; }), res.disease);
        if (res.disease && window.Domande) res.disease = Domande.tempera(res.disease, DATA.readers.disease.temperatura);  // calibrazione
        res.nViste = viste.length;
        if (window.ColtureNuove) ColtureNuove.estendi(res);  // colture aggiunte dopo il modello, dall'impronta BioCLIP 2
        res.mini = miniatura(source, w, h);
        // più foto della stessa pianta (es. foglia, rovescio, frutto): si uniscono come fa un agronomo che
        // guarda più parti prima di decidere. Coltura, malattia e carenze: media; insetti: il massimo, perché
        // l'insetto può comparire in una sola foto.
        if (aggiungiFoto && serieFoto.length) serieFoto.push(res); else { serieFoto = [res]; anamnesi = {}; }
        if (serieFoto.length > MAX_FOTO) serieFoto.shift();  // al più MAX_FOTO foto: esce la più vecchia
        aggiungiFoto = false;
        var foto = res, secs = (performance.now() - t0) / 1000;
        lottoSecs += secs;
        foto.copia = { url: lastPhoto, sq: sq ? { x: sq.x / w, y: sq.y / h, s: sq.s / w } : null };
        foto.chiedeSecondo = !!window.Secondo && Secondo.serve(foto.disease, DATA.secondo);
        if (lotto && !lotto.ultimo) {  // foto intermedia di un lotto: si mostra tutto dopo l'ultima
          return secondoParere(foto, source, w, h, sq).then(function (fatto) { if (fatto) lottoSecs += foto.secondo.secondi; });
        }
        secs = lottoSecs; lottoSecs = 0;
        res = unisciFoto(serieFoto);
        res.crop = $('crop').value || null;
        applicaColtura(res);
        render(res, secs);
        // il risultato si rifà con quello che si aggiunge alla foto, se nel frattempo non è partita un'altra analisi
        var attuale = function () { return giro === giroAnalisi && serieFoto.indexOf(foto) >= 0; };
        var aggiorna = function (altri) { if (attuale()) { secs += altri; ridisegna(secs); } };
        var stato = function (testo) {
          var e2 = $('riq-stato'), c2 = $('out').querySelector('.card');
          if (e2) e2.remove();
          if (testo && c2) c2.insertAdjacentHTML('beforeend', '<p class="muted" id="riq-stato">' + testo + '</p>');
        };
        return secondoParere(foto, source, w, h, sq, function () { stato('Chiedo un secondo parere sulla malattia…'); }).then(function (fatto) {
          stato('');
          if (fatto) aggiorna(foto.secondo.secondi);
          // incerto: la foto si guarda anche a riquadri (app/domande.js, punto 5); il risultato si aggiorna dopo
          if (!attuale() || !RIQUADRI.attivo || !window.Domande || !window.Domande.incerto(lastRes.disease)) return;
          stato('Guardo la foto da vicino, a riquadri…');
          return leggiRiquadri(s, source, w, h).then(function (riq) { foto.riquadri = riq; aggiorna(riq.secondi); });
        }).catch(function () { stato(''); });
      });
    }).catch(function (e) {
      $('prog').hidden = true;
      if (window.Guardia) Guardia.registra('analisi', e && (e.msg || e.message) || e);
      $('out').innerHTML = e && e.rete ? '<div class="card warn">Il modello non è ancora nel telefono e manca la connessione per scaricarlo: collegati a internet e riprova.</div>'
        : e && (e.motore || e.fase) ? '<div class="card warn">Il motore di analisi si è fermato, di solito per la poca memoria del telefono. Chiudi le altre app e le schede aperte e riprova con una foto alla volta.</div>'
        : '<div class="card warn">Analisi non riuscita: ' + esc(e && (e.message || e.msg) || e) + '. Riprova.</div>';
    });
  }

  // Più parassiti nella stessa foto: la foto si divide in riquadri sovrapposti (circa il 60% del lato corto),
  // ognuno passa dal lettore degli insetti; si riportano gli insetti sicuri (>= 60%) in almeno una zona.
  function zoneDi(w, h) {
    var s = Math.round(Math.min(w, h) * 0.6), out = [];
    var nx = Math.max(1, Math.ceil((w - s) / (s * 0.7)) + 1), ny = Math.max(1, Math.ceil((h - s) / (s * 0.7)) + 1);
    nx = Math.min(nx, 3); ny = Math.min(ny, 4);
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var x = nx > 1 ? Math.round(i * (w - s) / (nx - 1)) : Math.round((w - s) / 2), y = ny > 1 ? Math.round(j * (h - s) / (ny - 1)) : Math.round((h - s) / 2);
      var vert = ny === 1 ? '' : j === 0 ? 'in alto' : j === ny - 1 ? 'in basso' : 'al centro';
      var oriz = nx === 1 ? '' : i === 0 ? 'a sinistra' : i === nx - 1 ? 'a destra' : 'al centro';
      out.push({ x: x, y: y, s: s, nome: [vert, oriz].filter(Boolean).join(' ').replace('al centro al centro', 'al centro') || 'al centro' });
    }
    return out;
  }
  function zonePest(crop) {
    if (!lastPhoto || !session) return;
    var box = $('zone-out'); box.innerHTML = '<p class="muted">Analisi per zone in corso…</p>';
    var img = new Image();
    img.onload = function () {
      var w = img.naturalWidth, h = img.naturalHeight, zone = zoneDi(w, h), R = DATA.readers.pest, trovati = {};
      zone.reduce(function (pr, z) {
        return pr.then(function () {
          return session.run({ image: toTensor(img, w, h, z) }).then(function (outs) {
            var o = outs.pest.data, k = o.length / 2, best = 0, bi = -1;
            for (var i = 0; i < k; i++) { var p = (o[i] + o[k + i]) / 2; if (p > best) { best = p; bi = i; } }
            if (best >= 0.6) {
              var t = trovati[bi] || (trovati[bi] = { p: 0, zone: [] });
              t.p = Math.max(t.p, best); t.zone.push(z.nome + ' ' + pct(best));
            }
          });
        });
      }, Promise.resolve()).then(function () {
        var ids = Object.keys(trovati).sort(function (a, b) { return trovati[b].p - trovati[a].p; });
        if (!ids.length) { box.innerHTML = '<p class="muted">Nessun insetto riconosciuto con sicurezza nelle zone della foto: fotografa più da vicino i parassiti (meglio una foto per tipo).</p>'; return; }
        var hh = '<p><strong>' + (ids.length > 1 ? 'Parassiti trovati nella foto: ' + ids.length : 'Un solo parassita trovato nelle zone della foto') + '</strong></p>';
        ids.forEach(function (i) {
          var c = R.classes[+i];
          hh += '<details><summary><strong>' + esc(c.name) + '</strong> — fino a ' + pct(trovati[i].p) + ' <span class="muted">(' + esc(trovati[i].zone.join('; ')) + ')</span></summary>' +
            pestLinks(c.label) + lezLink('pest', c.label) + difesaBlock('pest', c.label, crop || null, null) + '</details>';
        });
        hh += '<p class="muted">Su foto con parassiti molto simili tra loro o molto piccoli il risultato è meno sicuro: conferma con una foto ravvicinata per ciascuno.</p>';
        box.innerHTML = hh;
      }).catch(function (e) { box.innerHTML = '<p class="warn">Analisi per zone non riuscita: ' + esc(e.message || e) + '</p>'; });
    };
    img.src = lastPhoto;
  }

  // Prima la coltura, poi le malattie: con la coltura indicata dall'utente o riconosciuta con sicurezza dalla foto
  // (almeno COLTURA_FOTO) restano solo le malattie possibili su quella coltura (es. su limone niente mal bianco del
  // pesco). Sotto la soglia la coltura è incerta e le malattie restano tutte, ordinate dal ragionamento.
  // Se però la malattia è riconosciuta bene e non colpisce la coltura vista, sbaglia quasi sempre la coltura
  // (Domande.colturaEMalattia): la malattia resta e la coltura si corregge o si chiede.
  var COLTURA_FOTO = 0.9;
  // Coltura ricordata: in un giro di campo si fotografano molte piante della stessa coltura. La scelta resta per
  // 12 ore (poi si torna a "La riconosce il lettore"); se il lettore della coltura è sicuro di un'altra coltura,
  // il risultato lo dice (ci si può essere spostati in un altro campo).
  var COLTURA_KEY = 'plantcare-coltura', COLTURA_ORE = 12, colturaDaMemoria = false;
  function colturaRicordata(cs) {
    try {
      var m = JSON.parse(localStorage.getItem(COLTURA_KEY) || 'null');
      if (m && m.c && Date.now() - m.t < COLTURA_ORE * 3600e3 && cs.querySelector('option[value="' + m.c + '"]')) {
        cs.value = m.c; colturaDaMemoria = true;
        var n = $('crop-memo'); if (n) { n.textContent = 'Coltura ricordata dall\'ultima foto: cambiala se sei passato a un altro campo.'; n.hidden = false; }
      }
    } catch (e) { /* senza memoria si sceglie ogni volta */ }
    cs.addEventListener('change', function () {
      colturaDaMemoria = false;
      var n = $('crop-memo'); if (n) n.hidden = true;
      try { if (cs.value) localStorage.setItem(COLTURA_KEY, JSON.stringify({ c: cs.value, t: Date.now() })); else localStorage.removeItem(COLTURA_KEY); } catch (e) { /* va bene lo stesso */ }
    });
  }
  // le scelte facoltative (coltura, parte colpita) stanno in un riquadro chiuso: la sintesi sulla riga lo dice senza aprirlo
  function riassuntoOpzioni() {
    var c = $('crop'), o = $('organ'), t = [];
    if (c.value) t.push(c.options[c.selectedIndex].textContent);
    if (o.value) t.push(o.options[o.selectedIndex].textContent.toLowerCase());
    $('opz-sel').textContent = t.length ? t.join(', ') : '(facoltativo)';
    $('opz-sel').className = t.length ? 'scelta' : 'muted';
  }
  $('crop').addEventListener('change', riassuntoOpzioni);
  $('organ').addEventListener('change', riassuntoOpzioni);
  // dal risultato: «indicala nel menu Coltura» apre le opzioni in cima e ci porta lì
  var MENU_COLTURA = '<a href="#opz" class="apri-opz">menu «Coltura»</a>';
  $('out').addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('.apri-opz');
    if (!a) return;
    ev.preventDefault();
    $('opz').open = true;
    $('opz').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  function applicaColtura(res) {
    applicaStagione(res);
    res.dalNome = dalNome(res);
    var crop = res.crop || decidiColtura(res);
    if (crop) res.disease = cropMask(res.disease, crop);
    return res;
  }
  // coltura non indicata dall'utente: scrive in res che cosa se ne sa (cropFoto, cropIndizi o cropDubbia) e
  // restituisce quella con cui filtrare le malattie, se la foto basta
  function decidiColtura(res) {
    res.cropFoto = null; res.cropIndizi = null; res.cropDubbia = null;
    if (!res.plant || !window.Domande) return null;
    var P = DATA.readers.plant.classes, D = DATA.readers.disease.classes;
    var e = window.Domande.colturaEMalattia(res.plant, res.disease, P.map(function (c) { return c.label; }),
      D.map(function (c) { return c.crops || []; }), { coltura: COLTURA_FOTO }, D.map(assenteInEuropa));
    if (e.tipo === 'foto') return (res.cropFoto = P[e.vista].label);
    var da = { da: D[e.malattia].name, pDa: e.pMalattia, malattia: true };
    if (e.tipo === 'malattia') res.cropIndizi = Object.assign({ label: P[e.coltura].label, nome: P[e.coltura].name, p: e.pColtura }, da);
    else if (e.tipo === 'dubbia') res.cropDubbia = Object.assign({ label: P[e.vista].label, nome: P[e.vista].name, p: e.pVista }, da);
    else res.cropIndizi = colturaDaIndizi(res);
    return null;
  }
  // organismo da quarantena che in Europa non c'è (lista EPPO A1)
  function assenteInEuropa(c) {
    var o = c.reg != null && DATA.lab ? DATA.lab.organismi_regolamentati[c.reg] : null;
    return !!(o && /^A1/.test(o.lista_eppo || ''));
  }
  // coltura incerta (sotto COLTURA_FOTO): un insetto o una malattia di poche colture (al massimo 3), abbastanza
  // probabile, che non vive sulla coltura proposta ma su un'altra tra quelle possibili, indica quest'ultima
  // (es. foglie di limone in controluce prese per avocado, con l'aleurodide fioccoso che vive solo sugli agrumi)
  function colturaDaIndizi(res) {
    if (!res.plant) return null;
    var P = DATA.readers.plant.classes, vista = P[top(res.plant, 1)[0][1]].label, indizi = [];
    if (res.pest) DATA.readers.pest.classes.forEach(function (c, i) {
      if (res.pest[i] >= 0.15 && c.ospiti && c.ospiti.length && c.ospiti.length <= 3 && !c.utile) indizi.push({ c: c, p: res.pest[i], ospiti: c.ospiti });
    });
    DATA.readers.disease.classes.forEach(function (c, i) {
      if (res.disease[i] >= 0.25 && c.crops && c.crops.length && c.crops.length <= 3 && c.cause !== 'sano') indizi.push({ c: c, p: res.disease[i], ospiti: c.crops });
    });
    indizi.sort(function (a, b) { return b.p - a.p; });
    for (var k = 0; k < indizi.length; k++) {
      var x = indizi[k];
      if (x.ospiti.indexOf(vista) >= 0) return null;  // l'indizio più forte è compatibile con la coltura vista
      var alt = top(res.plant, 10).filter(function (t) { return t[0] >= 0.03 && x.ospiti.indexOf(P[t[1]].label) >= 0; })[0];
      if (alt) return { label: P[alt[1]].label, nome: P[alt[1]].name, p: alt[0], da: x.c.name, pDa: x.p };
    }
    return null;
  }

  // Coltura indicata dall'utente: probabilità delle malattie ristrette a quelle viste su quella coltura
  // nell'addestramento (le classi senza coltura, come "pianta sana", restano), poi rinormalizzate.
  function cropMask(probs, crop) {
    var C = DATA.readers.disease.classes, out = probs.map(function (p, i) {
      var cc = C[i].crops; return (!cc || !cc.length || cc.indexOf(crop) >= 0) ? p : 0;
    });
    var s = out.reduce(function (a, b) { return a + b; }, 0);
    return s > 0 ? out.map(function (p) { return p / s; }) : probs;
  }

  // ------------------------------------------------------------------ ipotesi calibrate (predizione conforme)
  // Elenco delle classi con probabilità >= soglia: la soglia è calibrata sulle foto di campo di validazione
  // perché l'elenco contenga la risposta giusta 95 o 99 volte su 100 (verificato sul test).
  function hypLevel(head, level, crop, cause) {
    var H = DATA.hyp && DATA.hyp[head]; if (!H) return null;
    if (cause) H = H.cause; else if (crop && H.con_coltura) H = H.con_coltura;
    return H && H.livelli && H.livelli[level] ? H.livelli[level] : null;
  }
  function hypSet(probs, lev) {
    return top(probs, probs.length).filter(function (x, k) { return k === 0 || x[0] >= lev.soglia_probabilita; });
  }
  function sureNote(head, p, crop) {
    var s = hypLevel(head, 'sicura', crop);
    if (!s || s.soglia > 1 || p < s.soglia || s.giuste == null) return '';
    return ' <span class="sure">risposta sicura</span><span class="muted"> (con questa confidenza, sulle foto di campo di prova: giusta nel ' + pct(s.giuste) + ' dei casi)</span>';
  }
  function hypHtml(set, nameOf, lev, level, what, nota) {
    var item = function (x) { return '<li>' + esc(nameOf(x[1])) + ' <span class="muted">' + pct(x[0]) + '</span></li>'; };
    var h = '<div class="hyp"><p><strong>' + what + ': ' + set.length + '</strong> <span class="muted">— sulle foto di campo di prova la risposta giusta era nell\'elenco ' +
      pct(lev.copertura) + ' delle volte (obiettivo ' + level + ' su 100)</span></p><ol>' + set.slice(0, 6).map(item).join('') + '</ol>';
    if (set.length > 6) h += '<details><summary>Altre ' + (set.length - 6) + ' ipotesi meno probabili</summary><ol start="7">' + set.slice(6).map(item).join('') + '</ol></details>';
    if (set.length > 6) h += '<p class="muted">Elenco lungo: la foto da sola non basta. Indica la coltura, inquadra la parte colpita da vicino o chiedi un\'analisi.</p>';
    return h + (nota || '') + '</div>';
  }

  // ------------------------------------------------------------------ quando serve il laboratorio
  function srcLinks(f) {
    return f.map(function (x) { return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>'; }).join(' · ');
  }
  function labBlock(causeIds, nDisease, regs) {
    var L = DATA.lab; if (!L) return '';
    var A = L.analisi_per_causa, names = DATA.causes || {}, lines = [];
    var real = causeIds.filter(function (c) { return c !== 'sano'; });
    var doubt = real.length > 1 || nDisease > 1, urgente = regs.length > 0;  // si apre da solo per gli organismi regolamentati
    if (real.length > 1) lines.push('<p><strong>Dalla foto non si distingue tra: ' + esc(real.map(function (c) { return names[c] || c; }).join(', ')) + '.</strong> Per decidere serve un\'analisi.</p>');
    var specific = regs.filter(function (r) { return r.o.analisi; }).map(function (r) { return r.cause; });
    real.forEach(function (c) {
      var a = A[c]; if (!a || (a.quando !== 'sempre' && !doubt) || specific.indexOf(c) >= 0) return;  // c'è l'analisi specifica
      lines.push('<p><strong>' + esc(names[c] || c) + ':</strong> ' + esc(a.testo) + '<br><span class="muted">Fonte: ' + srcLinks(a.fonti) + '</span></p>');
    });
    if (!lines.length && real.length) lines.push('<p>Dalla foto la diagnosi è netta: il laboratorio serve solo se i sintomi non corrispondono alla scheda della malattia.</p>');
    regs.forEach(function (r) { lines.push(regNote(r.o, r.p, '')); });
    return lines.length ? '<details class="reader lab-d"' + (urgente ? ' open' : '') + '><summary><strong>Serve il laboratorio?</strong></summary>' + lines.join('') + '</details>' : '';
  }
  // organismo regolamentato (categoria letta sulla scheda EPPO) e, se c'è, l'analisi del protocollo EPPO
  function regNote(o, p, prefix) {
    var link = ' (<a href="' + esc(o.url) + '" target="_blank" rel="noopener">scheda EPPO</a>)';
    var head = esc(o.organismo) + ', probabilità stimata ' + pct(p) + '. ' + esc(o.ue) + '; EPPO: ' + esc(o.lista_eppo) + link + '.' + (o.nota ? ' ' + esc(o.nota) : '');
    var an = o.analisi ? '<br><strong>Analisi:</strong> ' + esc(o.analisi) + ' <span class="muted">Fonte: ' + srcLinks(o.fonti) + '</span>' : '';
    if (o.tipo === 'quarantena') return '<div class="warn">' + prefix + '<strong>Organismo da quarantena tra le ipotesi:</strong> ' + head + ' Se lo sospetti, contatta il Servizio Fitosanitario Regionale: la conferma spetta ai laboratori ufficiali.' + an + '</div>';
    if (o.tipo === 'rnqp') return '<p class="muted">' + prefix + '<strong>Organismo regolamentato per il materiale di propagazione:</strong> ' + head + an + '</p>';
    return '<div class="warn">' + prefix + '<strong>Organismo segnalato dall\'EPPO:</strong> ' + head + ' Se lo trovi, informa il Servizio Fitosanitario Regionale.' + an + '</div>';
  }
  function regsIn(head, set) {
    var R = DATA.readers[head], L = DATA.lab, out = [];
    if (!R || !L) return out;
    set.forEach(function (x) { var c = R.classes[x[1]]; if (c.reg != null) out.push({ o: L.organismi_regolamentati[c.reg], p: x[0], cause: c.cause }); });
    return out;
  }

  // ------------------------------------------------------------------ difesa (fonti verificate)
  // Disciplinare di produzione integrata della Regione Calabria (avversità, criteri, sostanze ammesse e
  // limiti) e usi registrati dei prodotti Gowan Italia (dose, intervallo di sicurezza, note): niente è
  // scritto a mano, tutto viene dai documenti; l'etichetta autorizzata prevale.
  // ordine dei prodotti per la classe del lettore (motore di Consigli, situazione "primi sintomi", fase non nota)
  function rankFor(head, label, plant) {
    if (!CS || plant === '*') return null;
    var hits = (DATA.cat.classi[head + '|' + label] || []).filter(function (x) { return x.plant === plant; });
    if (!hits.length) return null;
    var size = function (x) { return (Consigli.avversita(CS, x.c).filter(function (e) { return e.id === x.id; })[0] || { u: [] }).u.length; };
    hits.sort(function (a, b) { return size(b) - size(a); });
    try {
      var r = Consigli.ordina(CS, { coltura: hits[0].c, avversita: hits[0].id, fase: null, situazione: 'primi_sintomi', disciplinare: false, ambito: null });
      return { nomi: r.scelti.map(function (x) { return x.prodotto; }), hit: hits[0] };
    } catch (e) { return null; }
  }
  function wireConsLinks(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.go-cons'), function (a) {
      a.addEventListener('click', function (ev) { ev.preventDefault(); openConsigli(a.getAttribute('data-c'), a.getAttribute('data-a')); });
    });
  }

  // Scheda "come intervenire", ordinata come la imposta un agronomo: monitoraggio e soglia, mezzi agronomici,
  // lotta biologica, poi i mezzi a basso impatto e infine le sostanze di sintesi con il gruppo IRAC e il limite
  // del Disciplinare (le note numerate della riga). Solo dati del Disciplinare e della classificazione IRAC:
  // nessuna dose inventata, la dose è quella dell'etichetta del prodotto scelto.
  function noteNumerate(note) {
    var m = {}, re = /\(?\s*(\d+|\*+)\s*\)\s*([^()]*?)(?=\(?\s*(?:\d+|\*+)\s*\)|$)/g, x;
    while ((x = re.exec(note || ''))) if (x[2].trim()) m[x[1]] = x[2].trim().replace(/[,;.\s]+$/, '');
    return m;
  }
  function gruppoIrac(nome, irac) {
    var n = nome.toLowerCase();
    for (var k in irac) if (new RegExp(k).test(n)) return irac[k];
    return null;
  }
  function comeIntervenire(r, irac, head) {
    if (!r.sostanze.length && !r.criteri) return '';
    var t = (r.criteri + ' ' + (r.note || '')).replace(/\s+/g, ' '), parti = {};
    // sezioni del testo: "Interventi agronomici:", "Interventi biologici:", "Interventi chimici:", "Soglia:"
    var re = /(Interventi agronomici|Interventi biologici|Interventi chimici|Mezzi fisici|Soglia|Monitoraggio)\s*:?/gi, pos = [], x;
    while ((x = re.exec(t))) pos.push([x.index, x[1].toLowerCase(), x.index + x[0].length]);
    pos.forEach(function (p, i) {
      var txt = t.slice(p[2], i + 1 < pos.length ? pos[i + 1][0] : t.length).replace(/\(\d\)[^]*$/, '').trim();
      if (txt) parti[p[1]] = (parti[p[1]] ? parti[p[1]] + ' ' : '') + txt;
    });
    var soglia = (t.match(/[^.]*(soglia|superamento|Intervenire (?:alla|al|in|con|solo|quando|alla comparsa))[^.]*\./i) || [])[0];
    var nn = noteNumerate(r.note), passi = [];
    var mon = parti.monitoraggio || '';
    if (soglia || mon) passi.push('<strong>Controlla prima di trattare.</strong> ' + esc(((mon ? mon + ' ' : '') + (soglia && mon.indexOf(soglia.trim()) < 0 ? soglia.trim() : '')).replace(/^(Interventi chimici|Soglia)\s*:?\s*/i, '')));
    if (parti['interventi agronomici']) passi.push('<strong>Mezzi agronomici:</strong> ' + esc(parti['interventi agronomici']));
    if (parti['mezzi fisici']) passi.push('<strong>Mezzi fisici:</strong> ' + esc(parti['mezzi fisici']));
    var bio = r.sostanze.filter(function (s) { return s.t === 'biologico'; });
    if (parti['interventi biologici'] || bio.length) passi.push('<strong>Lotta biologica:</strong> ' + esc(parti['interventi biologici'] || '') +
      (bio.length ? ' Ausiliari e mezzi biologici ammessi: ' + bio.map(function (s) { return esc(s.s); }).join(', ') + '.' : '') +
      ' Se gli ausiliari sono presenti (parassitizzazione alta), rimanda il trattamento chimico.');
    var riga = function (s) {
      var g = gruppoIrac(s.s, irac), lim = (s.n || []).map(function (k) { return nn[k]; }).filter(Boolean);
      return '<li><strong>' + esc(s.s) + '</strong>' + (g ? ' — ' + esc(g[0] === 'fisico' ? g[1] : g[0] + ', ' + g[1]) : '') +
        (lim.length ? '<br><span class="muted">Limite del Disciplinare: ' + esc(lim.join('; ')) + '</span>' : '') +
        (s.ue ? ' <strong>⚠ non approvata nell\'UE</strong>' : '') + '</li>';
    };
    var nat = r.sostanze.filter(function (s) { return s.t === 'naturale' && !s.ue; }), sin = r.sostanze.filter(function (s) { return s.t === 'sintesi' && !s.ue; });
    if (nat.length) passi.push('<strong>Superata la soglia, prima scelta a basso impatto</strong> (rispetta gli ausiliari):<ul>' + nat.map(riga).join('') + '</ul>');
    if (sin.length) {
      var gr = {};
      sin.forEach(function (s) { var g = gruppoIrac(s.s, irac); if (g && g[0] !== 'fisico') gr[g[0]] = 1; });
      passi.push('<strong>Con infestazione forte, sostanze di sintesi</strong> (una per trattamento, ' +
        (Object.keys(gr).length > 1 ? 'alternando i gruppi IRAC: ' + esc(Object.keys(gr).join(', ')) : 'senza ripetere lo stesso gruppo IRAC di seguito') + '):<ul>' + sin.map(riga).join('') + '</ul>');
    }
    if (r.sostanze.length) passi.push('<strong>Prodotto e dose:</strong> scegli un prodotto commerciale autorizzato sulla coltura con una di queste sostanze; dose, numero di trattamenti e intervallo di sicurezza sono quelli dell\'<strong>etichetta</strong>, che prevale sempre. Elenco ufficiale: <a href="https://www.fitosanitari.salute.gov.it/" target="_blank" rel="noopener">banca dati dei prodotti fitosanitari del Ministero della Salute</a>.' + (head === 'pest' ? ' Bagna bene anche la pagina inferiore delle foglie, dove vivono le forme giovanili di molti insetti.' : '') + '');
    if (!passi.length) return '';
    return '<div class="dif"><h4>Come intervenire, passo per passo</h4><ol class="passi">' + passi.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ol></div>';
  }

  // Dosi per l'appezzamento: dal catalogo Gowan (dose a ettaro o a ettolitro dell'uso registrato su coltura e
  // avversità) e dai dati del campo (ettari, acqua per ettaro, botte) calcola quanto prodotto serve in tutto,
  // per ettaro e per ogni botte. Calcolo aritmetico: l'etichetta prevale sempre.
  var DOSI_KEY = 'plantcare-dosi-campo';
  function usoCatalogo(u) {
    if (!DATA.cat || !CS) return null;
    var pi = CS.prodotti[u.prodotto], ci = CS.colture[u.coltura] ? CS.colture[u.coltura].i : -1, best = null;
    if (pi == null || ci < 0) return null;
    DATA.cat.usi.forEach(function (x) {
      if (x.p !== pi || x.c !== ci || !(x.ha || x.hl)) return;
      var stesso = DATA.cat.testi[x.a] === u.avversita;
      if (!best || (stesso && !best.stesso)) best = { x: x, stesso: stesso };
    });
    return best ? best.x : null;
  }
  function rigaUso(i, nome, coltura) {
    var x = DATA.cat.usi[i];
    return x && (x.ha || x.hl) ? { n: nome, c: coltura, a: DATA.cat.testi[x.a], ha: x.ha || null, hl: x.hl || null, phi: x.phi, nmax: x.n_max || null, i: i } : null;
  }
  // dose dal catalogo di altri fornitori ("400-500 g/hl", "25 kg/ha") nello stesso formato delle dosi Gowan
  function doseAltri(t) {
    var m = /^\s*(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?\s*(g|kg|ml|l)\/(hl|ha)\s*$/i.exec(t || '');
    if (!m) return null;
    var a = parseFloat(m[1].replace(',', '.')), b = m[2] ? parseFloat(m[2].replace(',', '.')) : a;
    return [a, b, m[3].toLowerCase() + '/' + m[4].toLowerCase()];
  }
  function rigaAltri(g, coltura) {
    var r = doseAltri(g.dose);
    if (!r) return null;
    var o = { n: g.nome, c: coltura, a: 'dose indicativa del catalogo ' + g.fornitore, ha: /ha$/.test(r[2]) ? r : null, hl: /hl$/.test(r[2]) ? r : null,
      phi: null, nmax: null, i: null, fornitore: g.fornitore, zolfo: /zolfo/.test(g.sostanza), polvere: /VENTILATO|SULFURENE/i.test(g.nome) };
    o.form = o.polvere ? 'OTHER' : /^m?l\//.test(r[2]) ? 'SC' : 'WP';
    return o;
  }
  function dosiBlock(usi, altri) {
    var righe = usi.map(function (u) { var x = usoCatalogo(u); return x ? rigaUso(DATA.cat.usi.indexOf(x), u.prodotto, u.coltura) : null; }).filter(Boolean);
    var c0 = righe.length ? righe[0].c : (usi[0] && usi[0].coltura) || '';
    return dosiBox(righe.concat((altri || []).map(function (g) { return rigaAltri(g, c0); }).filter(Boolean)));
  }
  function dosiBox(righe) {
    if (!righe.length) return '';
    var h = '<div class="dif dosi-calc"><h4>Calcola le dosi per il tuo appezzamento</h4>' +
      '<div class="row"><label>Superficie (ettari)<input class="dc-ha" type="number" min="0" step="any" inputmode="decimal" placeholder="es. 2,5"></label>' +
      '<label>Acqua per ettaro (litri)<input class="dc-acqua" type="number" min="0" step="any" inputmode="decimal" placeholder="es. 1000"></label>' +
      '<label>Botte (litri)<input class="dc-botte" type="number" min="0" step="any" inputmode="decimal" placeholder="es. 1000"></label></div>' +
      '<p class="muted">1 ettaro = 10.000 m². Acqua per ettaro: di solito 800-1500 l sulle arboree a volume normale, 400-800 l sulle orticole; usa quella della tua taratura.</p>' +
      '<div class="dc-out"></div><script type="application/json" class="dc-dati">' + JSON.stringify(righe).replace(/</g, '\\u003c') + '</script></div>';
    return h;
  }
  var KG = { 'kg/ha': ['kg', 1], 'g/ha': ['kg', 0.001], 'l/ha': ['l', 1], 'ml/ha': ['l', 0.001], 'kg/hl': ['kg', 1], 'g/hl': ['kg', 0.001], 'l/hl': ['l', 1], 'ml/hl': ['l', 0.001] };
  function qta(v, u) {  // v in kg o litri
    var r = function (x, d) { var f = Math.pow(10, d); return Math.round(x * f) / f; };
    if (v < 1) return fmtN(r(v * 1000, v * 1000 < 10 ? 1 : 0)) + (u === 'kg' ? ' g' : ' ml');
    return fmtN(r(v, v < 10 ? 2 : 1)) + ' ' + (u === 'kg' ? 'kg' : 'l');
  }
  function calcDosi(box) {
    var dati = JSON.parse(box.querySelector('.dc-dati').textContent), out = box.querySelector('.dc-out');
    var ha = num(box.querySelector('.dc-ha').value), acqua = num(box.querySelector('.dc-acqua').value), botte = num(box.querySelector('.dc-botte').value);
    try { localStorage.setItem(DOSI_KEY, JSON.stringify({ ha: ha, acqua: acqua, botte: botte })); } catch (e) { /* senza memoria va bene lo stesso */ }
    if (!(ha > 0) || !(acqua > 0)) { out.innerHTML = '<p class="muted">Scrivi ettari e acqua per ettaro: le quantità compaiono qui.</p>'; return; }
    var vol = ha * acqua, nb = botte > 0 ? Math.ceil(vol / botte - 1e-9) : null, ultima = nb ? vol - (nb - 1) * botte : null;
    var h = '<p><strong>Acqua in tutto: ' + fmtN(Math.round(vol)) + ' litri</strong>' + (nb ? ' = ' + nb + (nb === 1 ? ' botte' : ' botti') + ' da ' + fmtN(botte) + ' l' +
      (nb > 1 && Math.abs(ultima - botte) > 1 ? ' (l\'ultima con ' + fmtN(Math.round(ultima)) + ' l)' : '') : '') +
      (botte > 0 ? '; una botte piena tratta ' + fmtN(Math.round(botte / acqua * 100) / 100) + ' ha.' : '.') + '</p>';
    var a0 = (dati.filter(function (d) { return !d.fornitore; })[0] || dati[0]).a;
    h += '<p class="muted">Su ' + esc(dati[0].c) + ', per ' + esc(a0) + '. Dose minima e massima di etichetta.</p>';
    dati.forEach(function (d, k) {
      var usaHa = !!d.ha, r = d.ha || d.hl, cv = KG[r[2]];
      if (!cv) return;
      var lo = (r[3] ? r[1] : r[0]) * cv[1], hi = r[1] * cv[1];
      var perHa = function (x) { return usaHa ? x : x * acqua / 100; };
      var perBotte = function (x) { return usaHa ? x * botte / acqua : x * botte / 100; };
      var rng = function (f) { var a = f(lo), b = f(hi); return a === b ? qta(a, cv[0]) : qta(a, cv[0]) + ' – ' + qta(b, cv[0]); };
      var nota = [];
      if (d.phi != null) nota.push('intervallo di sicurezza ' + (d.phi === 0 ? 'non necessario' : d.phi + ' giorni'));
      if (d.nmax) nota.push('al massimo ' + d.nmax + ' trattamenti');
      if (d.a !== a0) nota.push(d.fornitore ? d.a + ': verifica in etichetta coltura, avversità e intervallo di sicurezza' : 'uso: ' + d.a);
      if (d.polvere) nota.push('zolfo in polvere: si distribuisce a secco con l\'impolveratrice, senza acqua');
      if (d.zolfo) nota.push('lo zolfo con temperature sopra 30 °C può bruciare foglie e frutti: tratta nelle ore fresche');
      h += '<div class="dc-prod"><p><strong>' + esc(d.n) + '</strong>' + (d.fornitore ? ' <span class="muted">(' + esc(d.fornitore) + ')</span>' : '') + ' <span class="muted">' + esc([d.hl ? doseTxt(d.hl) : null, d.ha ? doseTxt(d.ha) : null].filter(Boolean).join(' · ')) + '</span></p>' +
        '<div class="dc-num"><div><span class="muted">Tutto l\'appezzamento</span><strong>' + rng(function (x) { return perHa(x) * ha; }) + '</strong></div>' +
        (botte > 0 && !d.polvere ? '<div><span class="muted">Ogni botte piena</span><strong>' + rng(perBotte) + '</strong></div>' : '') +
        '<div><span class="muted">Per ettaro</span><strong>' + rng(perHa) + '</strong></div></div>' +
        (nota.length ? '<p class="muted">' + esc(nota.join('; ')) + '</p>' : '') +
        (d.polvere ? '</div>' : '<p><button type="button" class="secondary dc-botte-go" data-k="' + k + '">Prepara la botte con ' + esc(d.n) + '</button></p></div>');
    });
    h += '<p class="muted">Usa <strong>un prodotto per trattamento</strong> (alterna i gruppi FRAC/IRAC). Dose minima e massima sono quelle dell\'etichetta per questa coltura: ' +
      'la dose a ettaro va rispettata con qualunque volume d\'acqua. ' + esc(Sprayer.LEGAL_NOTE) + '</p>';
    out.innerHTML = h;
    Array.prototype.forEach.call(out.querySelectorAll('.dc-botte-go'), function (b) {
      b.addEventListener('click', function () {
        var d = dati[Number(b.getAttribute('data-k'))], r = d.ha || d.hl, t = TO_TANK[r[2]];
        fillTank([{ name: d.n, dose: Math.round((r[3] ? r[1] : r[0]) * t[1] * 1000) / 1000, unit: t[0], label_max: Math.round(r[1] * t[1] * 1000) / 1000,
          uso: d.i == null ? undefined : d.i, formulation: d.form || undefined }],
          d.c, { botte: botte || null, acqua: acqua });
      });
    });
  }
  function wireDosi(root) {
    var mem = {};
    try { mem = JSON.parse(localStorage.getItem(DOSI_KEY) || '{}') || {}; } catch (e) { mem = {}; }
    Array.prototype.forEach.call((root || document).querySelectorAll('.dosi-calc'), function (box) {
      if (mem.ha) box.querySelector('.dc-ha').value = mem.ha;
      if (mem.acqua) box.querySelector('.dc-acqua').value = mem.acqua;
      if (mem.botte) box.querySelector('.dc-botte').value = mem.botte;
      Array.prototype.forEach.call(box.querySelectorAll('input'), function (i) { i.addEventListener('input', function () { calcDosi(box); }); });
      calcDosi(box);
    });
  }

  // Fase della coltura: dal mese si propone la fase più probabile (arboree e cereali del Sud; le orticole
  // dipendono dalla data di trapianto e restano da scegliere) e i prodotti si ordinano con le regole di Consigli
  // (finestre BBCH dell'etichetta, programma Gowan, fioritura e api). I prodotti di altri fornitori non hanno
  // finestre di fase nel catalogo: si mostrano con la dose indicativa e l'avviso di controllare l'etichetta.
  var MESE_BBCH = { frutta: [0, 0, 10, 55, 65, 73, 77, 83, 85, 91, 93, 0], cereali: [25, 28, 33, 51, 65, 85, 89, null, null, 5, 10, 13] };
  function faseDelMese(fasi, gruppo) {
    var t = MESE_BBCH[gruppo], b = t ? t[meseFoto() - 1] : null;
    if (b == null) return null;
    var dentro = fasi.filter(function (f) { return f.bbch && b >= f.bbch[0] && b <= f.bbch[1]; })[0];
    if (dentro) return dentro.id;
    var mid = function (f) { return f.bbch ? Math.abs((f.bbch[0] + f.bbch[1]) / 2 - b) : 999; };
    return fasi.slice().sort(function (a, c) { return mid(a) - mid(c); })[0].id;
  }
  function faseBlock(hit, altri) {
    if (!CS || !hit || !CS.colture[hit.c]) return '';
    var fasi;
    try { fasi = Consigli.fasi(CS, hit.c); } catch (e) { return ''; }
    var gruppo = DATA.cat.colture[CS.colture[hit.c].i].gruppo, def = faseDelMese(fasi, gruppo);
    var h = '<div class="dif fase-box"><h4>Quale prodotto usare adesso: fase della coltura</h4>' +
      '<label>Fase di ' + esc(hit.c.toLowerCase()) + '<select class="fs-sel"><option value="">Non so, tutte le fasi</option>' +
      fasi.map(function (f) {
        return '<option value="' + esc(f.id) + '"' + (f.id === def ? ' selected' : '') + '>' + esc(f.nome) +
          (f.bbch ? ' (BBCH ' + f.bbch[0] + '-' + f.bbch[1] + ')' : '') + '</option>';
      }).join('') + '</select></label>' +
      '<p class="muted">' + (def ? 'Proposta dal mese di oggi: cambiala se la tua coltura è avanti o indietro.' : 'Scegli la fase: per le orticole dipende dalla data di trapianto o semina.') + '</p>' +
      '<div class="fs-out"></div><script type="application/json" class="fs-dati">' +
      JSON.stringify({ c: hit.c, a: hit.id, altri: altri || [] }).replace(/</g, '\\u003c') + '</script></div>';
    return h;
  }
  function calcFase(box) {
    var d = JSON.parse(box.querySelector('.fs-dati').textContent), fase = box.querySelector('.fs-sel').value || null, out = box.querySelector('.fs-out');
    var r;
    try { r = Consigli.ordina(CS, { coltura: d.c, avversita: d.a, fase: fase, situazione: 'primi_sintomi', disciplinare: false, ambito: null }); } catch (e) { out.innerHTML = ''; return; }
    var h = '';
    if (r.scelti.length) {
      h += '<p><strong>' + (fase ? 'Adatti in questa fase' : 'Adatti') + ', in ordine di preferenza:</strong></p><ol>' + r.scelti.slice(0, 5).map(function (s) {
        var m = s.motivi.filter(function (x) { return x.peso > 0; }).slice(0, 2).map(function (x) { return x.testo; });
        return '<li><strong>' + esc(s.prodotto) + '</strong>' + (m.length ? ' <span class="muted">— ' + esc(m.join('; ')) + '</span>' : '') +
          (s.avvisi.length ? '<br><span class="warn-t">' + esc(s.avvisi.join(' ')) + '</span>' : '') + '</li>';
      }).join('') + '</ol>';
      if (r.alternanza.length > 1) h += '<p class="muted">Per alternare i gruppi di resistenza: ' + esc(r.alternanza.join(' → ')) + '.</p>';
    } else h += '<p class="warn">Nessun prodotto Gowan registrato per questa avversità è ammesso nella fase scelta.</p>';
    if (fase && r.esclusi.length) h += '<details><summary>Non adatti in questa fase (' + r.esclusi.length + ')</summary><ul>' +
      r.esclusi.map(function (x) { return '<li>' + esc(x.prodotto) + ': ' + esc(x.motivo) + '</li>'; }).join('') + '</ul></details>';
    if (d.altri.length) h += '<p><strong>Altri fornitori (Mormino):</strong> ' + d.altri.map(function (g) { return esc(g.nome) + ' (' + esc(g.sostanza) + ', ' + esc(g.dose) + ')'; }).join(', ') +
      '. <span class="muted">Il catalogo del fornitore non indica le fasi: controlla in etichetta stadi ammessi e intervallo di sicurezza; rame e zolfo vanno evitati in fioritura sulle colture sensibili e lo zolfo sopra 30 °C.</span></p>';
    var righe = r.scelti.slice(0, 5).map(function (s) { return rigaUso(s.uso, s.prodotto, d.c); }).filter(Boolean)
      .concat(d.altri.map(function (g) { return rigaAltri(g, d.c); }).filter(Boolean));
    out.innerHTML = h + dosiBox(righe);
    wireDosi(out);
  }
  function wireFasi(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.fase-box'), function (box) {
      box.querySelector('.fs-sel').addEventListener('change', function () { calcFase(box); });
      calcFase(box);
    });
  }

  // Carenza riconosciuta: concime Gowan con dose e programma (configs/carenze), poi i concimi Mormino e AIFAR
  function carenzaBlock(label, nome, aperto) {
    var K = (DATA.carenze || {})[label], cz = concimiPer(label);
    if (!K && !cz.length) return '';
    var h = '<details class="reader"' + (aperto ? ' open' : '') + '><summary><strong>Concimi per: ' + esc(nome) + '</strong></summary>';
    if (K && K.prodotto) {
      h += '<div class="dif"><p><strong>' + esc(K.prodotto) + '</strong>' + (K.forma ? ' — ' + esc(K.forma) : '') + '</p>' +
        (K.dose ? '<p>Dose: ' + esc(K.dose) + '</p>' : '') +
        (K.curativo ? '<p>Ai primi sintomi: ' + K.curativo.n + ' applicazioni ogni ' + K.curativo.intervallo + ' giorni' +
          (K.preventivo ? '; per prevenire: ' + K.preventivo.n + ' applicazioni ogni ' + K.preventivo.intervallo + ' giorni dalle prime fasi vegetative' : '') + '.</p>' : '') +
        (K.avvisi || []).map(function (a) { return '<p class="muted">' + esc(a) + '</p>'; }).join('') +
        (K.fonte ? '<p class="muted">Fonte: ' + esc(K.fonte) + '</p>' : '') + '</div>';
    }
    if (cz.length) h += '<div class="dif"><p><strong>Altri fornitori:</strong></p><ul>' + cz.map(function (c) {
      return '<li><a href="' + esc(c.pagina) + '" target="_blank" rel="noopener">' + esc(c.nome) + '</a> (' + esc(c.fonte) + ') — ' + esc(c.contenuto || '') + '</li>';
    }).join('') + '</ul><p class="muted">Il catalogo online del fornitore non riporta le dosi: usa quella dell\'etichetta. ' +
      'Prima di concimare conferma la carenza con l\'analisi fogliare o del terreno: sintomi simili vengono da freddo, ristagni, radici danneggiate o pH del terreno.</p></div>';
    return h + '</details>';
  }
  // «Video-lezione ▶» accanto a una diagnosi: le lezioni che riguardano quella malattia, insetto o carenza
  function lezLink(head, label) {
    var v = lezOk() ? Lezioni.linkClasse(DATA.lezioni, head, label) : '';
    return v ? '<p class="lz-vai-p">' + v + '</p>' : '';
  }
  function difesaBlock(head, label, crop, plantGuess) {
    var D = DATA.difesa, e = D && D.classi[head + '|' + label];
    if (!e) return '';
    var keys = Object.keys(e), pick = crop && e[crop] ? [crop] : (plantGuess && e[plantGuess] ? [plantGuess] : keys);
    var plantName = function (k) {
      if (k === '*') return 'tutte le colture';
      var c = DATA.readers.plant.classes.filter(function (x) { return x.label === k; })[0];
      return c ? c.name : k;
    };
    var fd = D.fonti.disciplinare, g = D.fonti.gowan;
    var h = '<details class="reader" open><summary><strong>Difesa: prodotti, dosi e norme</strong></summary>';
    // più colture (coltura non indicata): ognuna in un riquadro chiuso, altrimenti la pagina si allunga di decine di schermate
    var multi = pick.length > 1;
    if (multi) {
      h += '<p class="muted">' + (crop ? 'Per la coltura scelta non ci sono indicazioni specifiche: ' : 'Coltura non indicata: ') +
        'qui sono elencate le colture per cui il Disciplinare o il catalogo prevedono questa avversità.' + (crop ? '' : ' Scegli la tua nel ' + MENU_COLTURA + ' per vedere solo quella.') + '</p>';
      if (pick.some(function (k) { return e[k].r.some(function (i) { return D.righe[i].sostanze.some(function (x) { return x.ue; }); }); }))
        h += '<p class="warn">Secondo la banca dati UE dei pesticidi alcune sostanze di questi elenchi non sono più approvate: non usare prodotti che le contengono, salvo i periodi di smaltimento delle scorte fissati dal Ministero. Il dettaglio è sotto, coltura per coltura.</p>';
    }
    pick.forEach(function (k) {
      var ent = e[k], altriK = [], visti = {}, hAvvisi = '', hNorme = '', hAltri = '', hProd = '', hDosi = '', nProd = 0;
      // le norme del Disciplinare (come intervenire, criteri, sostanze, limiti, fonte) vanno in un riquadro ripiegato:
      // in vista restano gli avvisi, i prodotti con la dose e il calcolo per l'appezzamento
      var righe = ent.r.length, seenAv = {};
      var avviso = function (x) { if (!seenAv[x]) { seenAv[x] = 1; hAvvisi += x; } };  // lo stesso avviso una volta sola, anche con molte righe
      ent.r.forEach(function (i) {
        var r = D.righe[i], by = { biologico: [], naturale: [], sintesi: [] };
        r.sostanze.forEach(function (x) {
          by[x.t].push(esc(x.s) + (x.n && x.n.length ? ' <span class="muted">(' + esc(x.n.join(', ')) + ')</span>' : '') +
            (x.ue ? ' <strong>⚠ non approvata nell\'UE' + (x.ue.scadenza ? ' (scadenza ' + esc(x.ue.scadenza) + ')' : '') + '</strong>' : ''));
        });
        var titolo = esc(r.coltura.charAt(0) + r.coltura.slice(1).toLowerCase()) + ': ' + esc(r.avversita);
        // con più righe (una per coltura) ognuna si apre da sola: altrimenti l'elenco riempie decine di schermate
        hNorme += (righe > 1 ? '<details class="dif"><summary><strong>' + titolo + '</strong></summary>' : '<div class="dif"><h4>' + titolo + '</h4>') + comeIntervenire(r, D.irac || {}, head);
        if (r.criteri) hNorme += '<details><summary>Criteri di intervento (testo del Disciplinare)</summary><p>' + esc(r.criteri) + '</p></details>';
        if (by.biologico.length) hNorme += '<p><strong>Mezzi biologici e ausiliari:</strong> ' + by.biologico.join(', ') + '</p>';
        if (by.naturale.length) hNorme += '<p><strong>Mezzi di origine naturale o minerale:</strong> ' + by.naturale.join(', ') + '</p>';
        if (by.sintesi.length) hNorme += '<p><strong>Sostanze attive di sintesi:</strong> ' + by.sintesi.join(', ') + '</p>';
        if (!r.sostanze.length) avviso('<p class="muted">' + titolo + ': nessuna sostanza indicata dal Disciplinare per questa avversità, valgono i criteri di intervento.</p>');
        if (r.note) hNorme += '<p class="muted"><strong>Limitazioni d\'uso e note:</strong> ' + esc(r.note) + '</p>';
        if (r.sostanze.some(function (x) { return x.ue; })) avviso('<p class="warn">Secondo la banca dati UE dei pesticidi alcune sostanze di questo elenco non sono più approvate: non usare prodotti che le contengono, salvo i periodi di smaltimento delle scorte fissati dal Ministero.</p>');
        if (r.rimosse && r.rimosse.length) avviso('<p class="warn"><strong>Non più nell\'elenco del Disciplinare ' + esc(fd.versione || fd.anno) + ':</strong> ' +
          esc(r.rimosse.map(function (x) { return typeof x === 'string' ? x : x.s + ' (c\'era nella versione di ' + x.v + ')'; }).join(', ')) + '. Prima di usare scorte di magazzino verifica l\'autorizzazione del prodotto.</p>');
        if (r.sostanze.some(function (x) { return /rame/i.test(x.s); }) && D.rame[r.coltura]) hNorme += '<p class="muted">' + esc(D.rame[r.coltura]) + '</p>';
        var alt = altriPerRiga(r), nuovi = [];
        alt.forEach(function (g) { if (!visti[g.nome]) { visti[g.nome] = 1; altriK.push(g); nuovi.push(g); } });
        if (nuovi.length) hAltri += '<p><strong>Anche da altri fornitori (Mormino):</strong> ' + nuovi.map(function (g) {
          return '<a href="' + esc(g.pagina) + '" target="_blank" rel="noopener">' + esc(g.nome) + '</a> (' + esc(g.sostanza) + ', ' + esc(g.dose) + ' indicativi)'; }).join(', ') +
          '. <span class="muted">Dal catalogo del fornitore: verifica in etichetta che l\'avversità sia indicata.</span></p>';
        hNorme += '<p class="muted">Fonte: <a href="' + esc(fd.url) + '" target="_blank" rel="noopener">' + esc(fd.titolo) + '</a>, pag. ' + r.pagina + '. Il raggruppamento in biologici, naturali e di sintesi è dell\'app; lo stato UE delle sostanze è quello della banca dati dei pesticidi della Commissione europea.</p>' + (righe > 1 ? '</details>' : '</div>');
      });
      if (ent.u.length) {
        // un prodotto per riga (dose e intervallo del primo uso), i dettagli per coltura si aprono a richiesta
        var byP = {}, order = [];
        ent.u.forEach(function (i) {
          var u = D.usi[i];
          if (!byP[u.prodotto]) { byP[u.prodotto] = { p: u, rows: [] }; order.push(u.prodotto); }
          byP[u.prodotto].rows.push(u);
        });
        var prodHtml = function (name) {
          var g = byP[name], u = g.p, dose = [u.dose_ha, u.dose_hl].filter(Boolean).join(' · ') || 'vedi etichetta';
          var x = '<div class="prod"><p><strong><a href="' + esc(u.pagina) + '" target="_blank" rel="noopener">' + esc(name) + '</a></strong> — ' + esc(u.composizione || '') +
            '<br>Dose: ' + esc(dose) + '; intervallo di sicurezza: ' + esc(u.intervallo_sicurezza || '-') + (lezOk() ? Lezioni.linkProdotto(DATA.lezioni, name) : '') + '</p>';
          var pi = (D.prodotti_info || {})[name] || {};
          x += '<details><summary>Usi registrati, epoche, note e miscele (' + g.rows.length + ')</summary>';
          if (pi.compatibilita) x += '<p><strong>Miscele, dall\'etichetta:</strong> ' + esc(pi.compatibilita) + '</p>';
          if (pi.etichetta) x += '<p class="muted"><a href="' + esc(pi.etichetta) + '" target="_blank" rel="noopener">Etichetta</a>' + (pi.etichetta_validita ? ': ' + esc(pi.etichetta_validita) : '') + '</p>';
          g.rows.forEach(function (r) {
            x += '<p class="muted"><strong>' + esc(r.coltura) + (r.ambito ? ', ' + esc(r.ambito) : '') + '</strong> — ' + esc(r.avversita) + '. Dose: ' +
              esc([r.dose_ha, r.dose_hl].filter(Boolean).join(' · ') || 'vedi etichetta') + '; intervallo: ' + esc(r.intervallo_sicurezza || '-') + '. ' + esc(r.note || '') + '</p>';
          });
          return x + '</details></div>';
        };
        nProd = order.length;
        var rk = rankFor(head, label, k);
        if (rk) order.sort(function (a, b) { var ia = rk.nomi.indexOf(a), ib = rk.nomi.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
        hProd += '<div class="dif"><h4>Prodotti Gowan registrati per questa avversità (' + esc(plantName(k)) + '): ' + order.length + '</h4>';
        if (rk) hProd += '<p class="muted">In ordine di preferenza per i primi sintomi, con le regole della sezione Consigli (programma Gowan, tipo di azione, mezzi a basso impatto). Per fase della coltura, situazione, dosi e quantità: <a href="#" class="go-cons" data-c="' +
          esc(rk.hit.c) + '" data-a="' + esc(rk.hit.id) + '">prepara la ricetta</a>.</p>';
        order.slice(0, 3).forEach(function (n) { hProd += prodHtml(n); });
        if (order.length > 3) {
          hProd += '<details><summary>Altri ' + (order.length - 3) + ' prodotti</summary>';
          order.slice(3).forEach(function (n) { hProd += prodHtml(n); });
          hProd += '</details>';
        }
        hProd += '<p class="muted">' + esc(g.fonte) + ', consultato il ' + esc(g.consultato) + '. ' + esc(g.avvertenza) + ' Per prodotti di altre aziende consulta la banca dati dei prodotti fitosanitari del Ministero della Salute.</p></div>';
        var fb = rk ? faseBlock(rk.hit, altriK) : '';
        hDosi = fb || dosiBlock(order.slice(0, 6).map(function (n) { return byP[n].p; }), altriK);
      } else if (altriK.length) hDosi = dosiBlock([{ coltura: plantName(k) }], altriK);
      var nessunProdotto = !ent.u.length && !altriK.length;
      var corpo = hAvvisi + hProd + hAltri + hDosi + (hNorme ? '<details class="norme"' + (nessunProdotto && !multi && righe === 1 ? ' open' : '') + '><summary><strong>Come intervenire, passo per passo, e norme del Disciplinare</strong></summary>' + hNorme + '</details>' : '');
      h += multi ? '<details class="per-coltura"><summary><strong>' + esc(plantName(k)) + '</strong> <span class="muted">' + (nProd ? nProd + ' prodotti Gowan' : 'norme del Disciplinare') + '</span></summary>' + corpo + '</details>' : corpo;
    });
    var C = D.coadiuvanti;
    if (C && C.prodotti && C.prodotti.length) {
      h += '<details><summary>Coadiuvanti, corroboranti e pulizia della botte (catalogo Gowan)</summary>';
      C.prodotti.forEach(function (x) {
        var mi = (D.prodotti_info || {})[x.nome] || {};
        h += '<p><strong><a href="' + esc(x.pagina) + '" target="_blank" rel="noopener">' + esc(x.nome) + '</a></strong> — ' + esc(x.tipo) + '. ' + esc(x.composizione) + '. ' + esc(x.uso) +
          (mi.compatibilita ? ' <em>Dall\'etichetta:</em> ' + esc(mi.compatibilita) : '') + '</p>';
      });
      h += '<p class="muted">Fonte: ' + esc(C.fonte) + '. Per ogni miscela prevale la sezione compatibilità dell\'etichetta dei prodotti usati.</p></details>';
    }
    h += '<p class="muted">Le miscele ammesse sono quelle indicate in etichetta (sezione compatibilità). Per l\'ordine di immissione nella botte e le incompatibilità note usa la scheda <a href="#" id="go-tank2">Botte</a>.</p>';
    return h + '</details>';
  }

  // Causa probabile: somma delle probabilità delle classi con la stessa causa (insetti, acari, funghi...).
  // Più affidabile della singola classe: due danni da insetti simili non si tolgono probabilità a vicenda.
  function causeBlock(probs) {
    var R = DATA.readers.disease, names = DATA.causes || {}, sum = {};
    if (!probs || !R.classes[0] || !('cause' in R.classes[0])) return { html: '', best: null };
    // gli organismi da quarantena assenti in Europa pesano poco anche nella somma per causa (come nel ragionamento)
    var Lr = DATA.lab ? DATA.lab.organismi_regolamentati : [], pp = probs.map(function (p, i) {
      var c = R.classes[i]; return c.reg != null && /^A1/.test((Lr[c.reg] || {}).lista_eppo || '') ? p * 0.15 : p;
    }), tot = pp.reduce(function (a, b) { return a + b; }, 0) || 1;
    pp.forEach(function (p, i) { var c = R.classes[i].cause; sum[c] = (sum[c] || 0) + p / tot; });
    var t = Object.keys(sum).map(function (c) { return [sum[c], c]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 3);
    var ok = t[0][0] >= THRESHOLD, best = ok ? { id: t[0][1], name: names[t[0][1]] || t[0][1], p: t[0][0] } : null;
    var h = '<div class="reader"><h3>Causa probabile dei sintomi: ' + esc(best ? best.name : 'non determinabile') + '</h3>';
    t.forEach(function (x) {
      h += '<div class="cand"><div class="bar"><span style="width:' + (x[0] * 100).toFixed(1) + '%"></span><em>' + esc(names[x[1]] || x[1]) + '</em></div><div class="p">' + pct(x[0]) + '</div></div>';
    });
    var pests = (sum.insetto || 0) + (sum.acaro || 0);
    if (pests >= 0.3) h += '<p class="warn">Sintomi compatibili con insetti o acari (' + pct(pests) + '). Cerca l\'insetto o l\'acaro sulla pagina inferiore delle foglie, nei germogli e nei frutti, con una lente: fotografalo da vicino e controlla il lettore degli insetti.</p>';
    // cause possibili al 99%: tutte quelle con probabilità sopra la soglia calibrata
    var lev = hypLevel('disease', '99', null, true), ids = best ? [best.id] : t.slice(0, 2).map(function (x) { return x[1]; });
    if (lev) {
      ids = Object.keys(sum).filter(function (c) { return sum[c] >= lev.soglia_probabilita; }).sort(function (a, b) { return sum[b] - sum[a]; });
      if (!ids.length) ids = [t[0][1]];
      h += '<p><strong>Cause possibili: ' + esc(ids.map(function (c) { return names[c] || c; }).join(', ')) + '</strong> <span class="muted">— sulle foto di campo di prova la causa giusta era tra queste ' + pct(lev.copertura) + ' delle volte (obiettivo 99 su 100)</span></p>';
    }
    return { html: h + '</div>', best: best, ids: ids, pests: pests };
  }

  // Danni da insetti e acari, malattie trasmesse da vettori e fumaggine (configs/danni_insetti.yaml):
  // dal sintomo riconosciuto all'insetto che lo causa, con la difesa contro l'insetto.
  var LINK_TITLE = { danno: 'Danno causato da', vettore: 'Malattia trasmessa da', melata: 'Cresce sulla melata di' };
  // insetti di un collegamento: per certe colture l'elenco è diverso (danni_insetti.yaml, «colture»)
  function insettiPer(e, crop) { return (crop && e.colture && e.colture[crop]) || e.insetti; }
  function pestIndex() {
    var R = DATA.readers.pest, ix = {};
    if (R) R.classes.forEach(function (c, i) { ix[c.label] = i; });
    return ix;
  }
  function linkBlock(res, crop, plantGuess) {
    var L = DATA.danni, R = DATA.readers.disease, P = DATA.readers.pest;
    if (!L || !res.disease) return { html: '', open: false };
    var ix = pestIndex(), seen = {}, h = '', first = true, open = false;
    top(res.disease, 3).forEach(function (x) {
      var c = R.classes[x[1]], e = L[c.label];
      if (!e || x[0] < 0.15 || seen[c.label]) return;
      seen[c.label] = 1;
      // insetti collegati, ordinati per la probabilità del lettore degli insetti
      var ins = insettiPer(e, crop || plantGuess).filter(function (l) { return l in ix; }).map(function (l) {
        return { label: l, name: P.classes[ix[l]].name, p: res.pest ? res.pest[ix[l]] : 0 };
      }).sort(function (a, b) { return b.p - a.p; });
      h += '<div class="reader"><h3>' + esc(c.name) + ' (' + pct(x[0]) + '): ' + esc(LINK_TITLE[e.tipo] || 'Collegato a') + '</h3>';
      if (e.nota) h += '<p>' + esc(e.nota) + '</p>';
      if (ins.length) {
        h += '<ul>' + ins.map(function (i) {
          return '<li>' + esc(i.name) + (res.pest ? ' <span class="muted">— lettore degli insetti: ' + pct(i.p) + '</span>' : '') + '</li>';
        }).join('') + '</ul>';
        if (e.tipo === 'danno' || e.tipo === 'vettore') open = true;
        // difesa contro l'insetto più probabile, una sola volta (la prima malattia collegata)
        if (first) {
          var b = difesaBlock('pest', ins[0].label, crop, plantGuess);
          if (b) h += '<p class="muted">Difesa contro ' + esc(ins[0].name) + (ins.length > 1 ? ' (il più probabile tra quelli elencati: per gli altri apri il lettore degli insetti o i Consigli)' : '') + ':</p>' + b;
          first = false;
        }
      }
      h += '</div>';
    });
    if (h) h = '<details class="reader collegamento"' + (open ? ' open' : '') + '><summary><strong>Collegamento con insetti e acari</strong></summary>' + h + '<p class="muted">Per confermare cerca l\'insetto o l\'acaro sulla pianta (pagina inferiore delle foglie, germogli, frutti) e fotografalo da vicino: il lettore degli insetti lo riconosce meglio dell\'insetto che dei suoi danni.</p></details>';
    return { html: h, open: open };
  }
  // dal lettore degli insetti ai danni e alle malattie che quell'insetto causa o trasmette
  function pestLinks(label) {
    var L = DATA.danni || {}, R = DATA.readers.disease, by = { danno: [], vettore: [], melata: [] };
    Object.keys(L).forEach(function (d) {
      if (L[d].insetti.indexOf(label) < 0) return;
      var c = R.classes.filter(function (x) { return x.label === d; })[0];
      if (c && by[L[d].tipo].indexOf(c.name) < 0) by[L[d].tipo].push(c.name);
    });
    var s = '';
    if (by.danno.length) s += '<p><strong>Danni tipici</strong> (riconosciuti dal lettore delle malattie): ' + esc(by.danno.join('; ')) + '.</p>';
    if (by.vettore.length) s += '<p><strong>Trasmette:</strong> ' + esc(by.vettore.join('; ')) + '.</p>';
    if (by.melata.length) s += '<p><strong>Con la melata favorisce:</strong> ' + esc(by.melata.join('; ')) + '.</p>';
    return s;
  }

  // Lettore degli insetti: separato dagli altri, perché ha senso solo se la foto mostra un insetto.
  // Insetto dedotto dai sintomi: classi di danno riconosciute dal lettore delle malattie (configs/danni_insetti.yaml)
  // e, tra gli insetti che causano quel danno, quelli che vivono sulla coltura, in ordine di probabilità del lettore.
  function insettoDaiSintomi(probs, disease, crop) {
    var L = DATA.danni, D = DATA.readers.disease, P = DATA.readers.pest;
    if (!L || !disease || !P) return null;
    var ix = pestIndex(), best = null;
    top(disease, 3).forEach(function (x) {
      var c = D.classes[x[1]], e = L[c.label];
      if (best || !e || e.tipo !== 'danno' || x[0] < 0.3) return;
      var ins = insettiPer(e, crop).filter(function (l) { return l in ix; }).map(function (l) {
        var pc = P.classes[ix[l]], ospite = !crop || !pc.ospiti || !pc.ospiti.length || pc.ospiti.indexOf(crop) >= 0;
        return { label: l, name: pc.name, p: (probs ? probs[ix[l]] : 0) + 1e-3, ospite: ospite };
      }).sort(function (a, b) { return (b.ospite ? 1 : 0) - (a.ospite ? 1 : 0) || b.p - a.p; });
      if (ins.length) best = { danno: c.name, pd: x[0], nota: e.nota || '', ins: ins };
    });
    return best;
  }
  function pestBlock(probs, open, cropUsata, disease) {
    var R = DATA.readers.pest;
    if (!R || !probs) return '';
    var t = top(probs, 3), ok = t[0][0] >= THRESHOLD;
    var crop = $('crop').value || cropUsata || null, ds = ok ? null : insettoDaiSintomi(probs, disease, crop);
    // Il lettore non sa dire se nella foto c'è un insetto: su una foglia sana risponde comunque.
    // Per questo resta chiuso, salvo quando i sintomi indicano insetti o acari. Se la foto mostra solo il danno,
    // l'insetto si deduce dal danno riconosciuto dal lettore delle malattie.
    var titolo = ok ? R.classes[t[0][1]].name : ds ? 'dai sintomi, probabile ' + ds.ins[0].name : 'non determinabile';
    var h = '<details class="reader"' + (open || ds ? ' open' : '') + '><summary><strong>Lettore di insetti e acari: ' + esc(titolo) +
      '</strong> <span class="muted">(dall\'insetto nella foto o dai suoi danni)</span></summary>' +
      '<p class="muted">Riconosce l\'insetto se la foto lo mostra; se mostra solo i danni, lo deduce dai sintomi riconosciuti dal lettore delle malattie.</p>';
    if (ds) {
      h += '<div class="dif"><p><strong>Dai sintomi:</strong> ' + esc(ds.danno) + ' (' + pct(ds.pd) + '). ' + esc(ds.nota) + '</p>' +
        '<p>Insetti che causano questo danno' + (crop ? ' su questa coltura' : '') + ': ' + esc(ds.ins.filter(function (i) { return i.ospite; }).slice(0, 4).map(function (i) { return i.name; }).join(', ') || ds.ins[0].name) + '.</p>' +
        '<p class="muted">Per confermare cerca l\'insetto (larve nelle gallerie, adulti, uova) e fotografalo da vicino.</p></div>' +
        difesaBlock('pest', ds.ins[0].label, crop, null);
    }
    var c0 = R.classes[t[0][1]];
    if (ok && c0.reg != null && DATA.lab) h += regNote(DATA.lab.organismi_regolamentati[c0.reg], t[0][0], 'Se la foto mostra davvero questo insetto: ');
    if (ok && c0.utile) h += '<p class="ok"><strong>Insetto utile (entomofago):</strong> si nutre di parassiti o li parassitizza. Non trattare: proteggilo, evitando insetticidi ad ampio spettro.</p>';
    else if (ok) h += pestLinks(c0.label) + lezLink('pest', c0.label) + difesaBlock('pest', c0.label, $('crop').value || cropUsata || null, null);
    t.forEach(function (x) {
      h += '<div class="cand"><div class="bar"><span style="width:' + (x[0] * 100).toFixed(1) + '%"></span><em>' + esc(R.classes[x[1]].name) + '</em></div><div class="p">' + pct(x[0]) + '</div></div>';
    });
    var lev = hypLevel('pest', '95');
    if (lev) h += hypHtml(hypSet(probs, lev), function (i) { return R.classes[i].name; }, lev, 95, 'Ipotesi');
    return h + '<p class="muted">Affidabilità sul test: ' + pct(R.test_accuracy) + '. Addestrato su IP102 (102 insetti dannosi di riso, frumento, mais, erba medica, vite, agrumi e mango, concesso per uso accademico) e, se il modello li comprende, sugli insetti e acari delle norme di difesa della Calabria con foto di iNaturalist (mosca delle olive, cocciniglie, aleurodidi...).</p></details>';
  }

  function top(probs, k) {
    return probs.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, k);
  }

  // insetto legato a poche colture (configs/ospiti_insetti.yaml): se la coltura proposta o indicata non lo ospita,
  // la coltura è probabilmente sbagliata (es. foglia di limone vista dal rovescio, controluce, scambiata per melo)
  function coerenzaOspiti(ci, res, crop) {
    if (!ci.ospiti || !ci.ospiti.length) return '';
    var P = DATA.readers.plant.classes, tpl = top(res.plant, 1)[0], vista = crop || P[tpl[1]].label;
    if (ci.ospiti.indexOf(vista) >= 0) return '';
    var nomeDi = function (k) { var c = P.filter(function (x) { return x.label === k; })[0]; return c ? c.name : k.replace(/^altro:/, ''); };
    var best = null;  // tra le piante ospiti, quella che il lettore della coltura ritiene più probabile
    ci.ospiti.forEach(function (k) {
      var i = P.findIndex(function (x) { return x.label === k; });
      var pr = i >= 0 ? res.plant[i] : -1;
      if (!best || pr > best[0]) best = [pr, k];
    });
    var nomi = ci.ospiti.map(nomeDi);
    return '<p class="warn">Attenzione alla coltura: ' + esc(ci.name) + ' vive su ' + esc(nomi.join(', ')) + ', non su ' + esc(nomeDi(vista)) + '. ' +
      (crop ? 'Controlla la coltura indicata o l\'insetto.' : 'La coltura è probabilmente ' + esc(nomeDi(best[1])) +
      ' (il lettore della coltura sbaglia con foglie viste dal rovescio, controluce o coperte di insetti): indicala nel ' + MENU_COLTURA + ' e ripeti l\'analisi.') + '</p>';
  }
  // specie che si confondono facilmente: come distinguerle a occhio (la difesa può essere simile)
  var SIMILI = {
    'inat:aleurothrixus_floccosus': 'Simile: <b>Dialeurodes citri</b> (aleurodide degli agrumi), con forme giovanili piatte, traslucide, verde-giallastre e senza cera; Aleurothrixus floccosus ha invece forme giovanili coperte da fiocchi di cera bianca cotonosa e molta melata.',
    'inat:dialeurodes_citri': 'Simile: <b>Aleurothrixus floccosus</b> (aleurodide fioccoso), con forme giovanili coperte da fiocchi di cera bianca cotonosa; Dialeurodes citri ha forme giovanili piatte, traslucide e quasi senza cera.',
    'inat:saissetia_oleae': 'Simili: <b>Ceroplastes</b> (cocciniglie cerose, con uno scudo di cera bianco-rosato a placche) e <b>Coccus</b> (mollo, piatta e giallo-bruna); la mezzo grano di pepe adulta è bruno-nera, emisferica, con una "H" in rilievo sul dorso. Sono tutte lecanine: melata e fumaggine, difesa simile (olio minerale sulle neanidi in estate).',
    'inat:ceroplastes_sinensis': 'Simili: <b>Saissetia oleae</b> (mezzo grano di pepe, bruno-nera emisferica con una "H" sul dorso) e <b>Ceroplastes rusci</b> (cera grigio-rosata a placche). Sull\'olivo la più comune è la Saissetia. La difesa delle lecanine è simile: olio minerale sulle neanidi.',
    'inat:ceroplastes_rubens': 'Simili: <b>Saissetia oleae</b> (mezzo grano di pepe, bruno-nera con una "H" sul dorso), la cocciniglia più comune sull\'olivo, e <b>Ceroplastes sinensis</b>. La difesa delle lecanine è simile: olio minerale sulle neanidi.',
    'inat:aleurocanthus_spiniferus': 'Simile ad altri aleurodidi degli agrumi, ma le forme giovanili sono nere, lucide, con spine e una frangia di cera bianca: è un organismo da quarantena, va segnalato al Servizio fitosanitario.'
  };
  function simili(ci) { return SIMILI[ci.label] ? '<p class="muted">' + SIMILI[ci.label] + '</p>' : ''; }

  // piante ospiti dal nome dell'insetto, se mancano nei dati (es. "degli agrumi", "dell'olivo", "della vite")
  function ospitiDaNome(nome) {
    var n = (nome || '').toLowerCase();
    if (/agrum/.test(n)) return ['citrus_limon', 'citrus_reticulata', 'citrus_sinensis'];
    if (/olivo|olive/.test(n)) return ['olea_europaea'];
    if (/\bvite\b/.test(n)) return ['vitis_vinifera'];
    if (/castagn/.test(n)) return ['castanea_sativa'];
    return null;
  }
  // gruppi di insetti e acari che il lettore confonde tra specie simili: se le specie più probabili sono
  // dello stesso gruppo e insieme superano il 75%, il gruppo è sicuro anche se nessuna specie lo è
  var GRUPPI_INSETTI = [[/cocciniglia|cotonello degli agrumi|icerya|cocciniglie/i, 'Cocciniglie'], [/aleurodid|mosca bianca/i, 'Aleurodidi (mosche bianche)'],
    [/afide|afidi/i, 'Afidi'], [/ragnetto|ragno rosso|tetranych|panonych/i, 'Acari (ragnetti)'], [/tripide/i, 'Tripidi'], [/psilla|cotonello dell'olivo/i, 'Psille'], [/cimice|cimici/i, 'Cimici'],
    [/minatrice|liriomyza/i, 'Minatori fogliari'], [/nottua|spodoptera|helicoverpa/i, 'Nottue'],
    // 04/12/2026: altri gruppi che Y confonde al proprio interno (docs/errori_frequenti.md)
    [/miride|miridi|lygus|\bligo\b/i, 'Miridi'], [/cicalin/i, 'Cicaline'],
    [/tignol|carpocapsa|cidia|lobesia|grapholita/i, 'Piccole farfalle (tignole e carpocapse)'],
    [/bactrocera|ceratitis|rhagoletis|mosca (mediterranea |orientale )?della frutta|mosca delle (olive|ciliegie)|mosca degli agrumi/i, 'Mosche della frutta (tefritidi)']];
  var SOLO_DANNO = /eriofide|erinosi|cecidomi|galligen|acariosi|tarsonem/i;
  // acaro o galligeno -> classe del suo danno nel lettore delle malattie
  var DANNO_DI = { 'inat:colomerus_vitis': 'danno:erinosi_vite', 'inat:dryocosmus_kuriphilus': 'danno:galle_cinipide_castagno' };
  function gruppoDiInsetto(c) {
    if (c.utile) return null;
    for (var i = 0; i < GRUPPI_INSETTI.length; i++) if (GRUPPI_INSETTI[i][0].test(c.name)) return GRUPPI_INSETTI[i][1];
    return null;
  }
  function gruppoSicuro(probs) {
    var R = DATA.readers.pest, t = top(probs, 8), g0 = gruppoDiInsetto(R.classes[t[0][1]]);
    if (!g0) return null;
    var membri = t.filter(function (x) { return x[0] >= 0.02 && gruppoDiInsetto(R.classes[x[1]]) === g0; });
    var p = 0; probs.forEach(function (q, i) { if (gruppoDiInsetto(R.classes[i]) === g0) p += q; });
    if (p < 0.75) return null;
    if (SOLO_DANNO.test(R.classes[t[0][1]].name)) return null;
    var c0 = R.classes[t[0][1]], specie = membri.slice(0, 3).map(function (x) { return R.classes[x[1]].name + ' ' + pct(x[0]); });
    // piante ospiti del gruppo: solo se tutte le specie probabili ne hanno e coincidono su una coltura
    var osp = null;
    membri.forEach(function (x) { var o = R.classes[x[1]].ospiti; osp = osp === null ? (o ? o.slice() : []) : osp.filter(function (k) { return o && o.indexOf(k) >= 0; }); });
    return { p: p, i: t[0][1], ci: Object.assign({}, c0, { name: g0 + ' (più probabili: ' + specie.join('; ') + ')', ospiti: osp && osp.length ? osp : null, gruppo: g0 }) };
  }
  // gruppo di colture a cui appartengono le piante ospiti (per dire "agrume" oltre a "limone")
  function gruppoDi(ospiti) {
    var G = [[/^citrus_/, 'agrume'], [/^olea_/, 'olivo'], [/^vitis_/, 'vite'], [/^prunus_/, 'drupacea'], [/^(malus|pyrus)_/, 'pomacea'],
      [/^(solanum|capsicum)_/, 'solanacea'], [/^brassica_/, 'cavolo'], [/^allium_/, 'liliacea']];
    for (var i = 0; i < G.length; i++) if (ospiti.every(function (k) { return G[i][0].test(k); })) return G[i][1];
    return '';
  }
  // coltura dedotta dall'insetto: tra le piante ospiti, quella che il lettore della coltura ritiene più probabile
  function colturaDaInsetto(ci, res) {
    var P = DATA.readers.plant.classes, tpl = top(res.plant, 1)[0], vista = P[tpl[1]];
    var nomeDi = function (k) { var c = P.filter(function (x) { return x.label === k; })[0]; return c ? c.name : k.replace(/^altro:/, ''); };
    var best = null;
    ci.ospiti.forEach(function (k) {
      var i = P.findIndex(function (x) { return x.label === k; }), pr = i >= 0 ? res.plant[i] : -1;
      if (!best || pr > best[0]) best = [pr, k, i];
    });
    var cambiata = ci.ospiti.indexOf(vista.label) < 0, k = cambiata ? best[1] : vista.label;
    var cls = P.filter(function (x) { return x.label === k; })[0] || { label: k, name: nomeDi(k) };
    return { cambiata: cambiata, cls: cls, nome: cls.name, gruppo: gruppoDi(ci.ospiti), ospitiNomi: ci.ospiti.map(nomeDi) };
  }
  // ------------------------------------------------------------------ ragionamento da agronomo
  // Lo stesso percorso per ogni foto, come in una diagnosi in campo: 1) coltura, 2) segni dell'agente
  // (insetti, acari), 3) cause possibili, 4) come distinguerle, 5) conclusione e conferma, 6) decisione.
  var CONTROLLI = {
    insetto: 'Con una lente guarda la pagina inferiore delle foglie, i germogli e i frutti: insetti, uova, esuvie, scudetti, cera, melata (foglie appiccicose) e fumaggine. Scuoti un rametto su un foglio bianco.',
    acaro: 'Con una lente 10-20×: acari minuscoli e sottili ragnatele sotto le foglie, punteggiature gialle, bronzatura o bollosità. Battendo un rametto su un foglio bianco si vedono puntini che si muovono.',
    fungo: 'Sulle macchie cerca muffa, polvere bianca o grigia, pustole o puntini neri (picnidi), meglio dopo una notte umida; le macchie hanno bordi netti, spesso con anelli concentrici.',
    batterio: 'Macchie con alone giallo e aspetto oleoso o bagnato, essudati o gomma, tubercoli; tagliando un rametto colpito i vasi sono imbruniti. Si diffonde con pioggia, grandine e ferite.',
    virus: 'Mosaico, anelli, deformazioni o nanismo su piante sparse, senza muffe né insetti sulle macchie; spesso insieme ad afidi, aleurodidi o tripidi vettori. Serve il laboratorio.',
    nematode: 'Piante stentate a chiazze nel campo: estirpane una e guarda le radici (galle, radici scarse o necrotiche).',
    abiotico: 'Danno comparso tutto insieme, uguale su molte piante, dallo stesso lato o alla stessa altezza (sole, gelo, vento, grandine, trattamento); nessun agente visibile e nessuna diffusione.',
    nutrizionale: 'Sintomi simmetrici, uguali sulle foglie della stessa età: sulle vecchie (azoto, magnesio, potassio) o sulle giovani (ferro, manganese, zinco, calcio). Conferma con analisi fogliare o del terreno.'
  };
  var CAUSA_LETTORE = { insetto: 'insetto', acaro: 'acaro', fungo: 'fungo', batterio: 'batterio', virus: 'virus', viroide: 'virus', nematode: 'nematode', abiotico: 'abiotico', nutrizionale: 'nutrizionale' };
  // cause comuni che danno sintomi simili agli organismi da quarantena assenti (indice in lab.json)
  var SOSIA = {
    0: ['carenza di magnesio: giallo che parte dal margine e lascia una «V» verde alla base, sulle foglie vecchie, simile sulle due metà della foglia, frequente su piante molto cariche di frutti e in inverno',
        'carenza di zinco o di manganese: clorosi tra le nervature, simmetrica, sulle foglie giovani',
        'clorosi da ristagno idrico, freddo o danni alle radici (marciumi del colletto)'],
    1: ['melanosi (puntini scuri in rilievo, ruvidi al tatto)', 'macchie da Alternaria o da antracnosi', 'danni da acari, tripidi, grandine o vento'],
    2: ['ticchiolatura degli agrumi (Elsinoë, pustole sugherose senza alone oleoso)', 'lesioni sulle mine della minatrice serpentina', 'melanosi o danni da vento']
  };
  function td1Real(res) {  // probabilità della malattia vera più probabile (non insetto, acaro o pianta sana)
    var D = DATA.readers.disease.classes, m = 0;
    res.disease.forEach(function (q, i) { if (['insetto', 'acaro', 'sano'].indexOf(D[i].cause) < 0 && q > m) m = q; });
    return m;
  }
  function ragionamento(res, o) {
    var P = DATA.readers.plant.classes, D = DATA.readers.disease.classes, F = DATA.readers.deficiency.classes;
    var nomeP = function (k) { var c = P.filter(function (x) { return x.label === k; })[0]; return c ? c.name : k; };
    var passi = [];
    // 1. coltura
    var tpl = top(res.plant, 1)[0], cropK = null, c1;
    if (o.crop) { cropK = o.crop; c1 = esc(nomeP(o.crop)) + ', indicata da te.'; }
    else if (o.dedotta && o.dedotta.cambiata) { cropK = o.dedotta.cls.label; c1 = esc(o.dedotta.nome) + (o.dedotta.gruppo ? ' (' + esc(o.dedotta.gruppo) + ')' : '') + ': l\'insetto riconosciuto vive solo su ' + esc(o.dedotta.ospitiNomi.join(', ')) + ' (il lettore della coltura proponeva ' + esc(P[tpl[1]].name) + ', ma sbaglia con foglie viste dal rovescio o coperte di insetti).'; }
    else if (res.cropIndizi) { cropK = res.cropIndizi.label; c1 = 'probabilmente ' + esc(res.cropIndizi.nome) + ': il lettore della coltura proponeva ' + esc(P[tpl[1]].name) + ' (' + pct(tpl[0]) + '), ma ' + esc(res.cropIndizi.da) + ' (' + pct(res.cropIndizi.pDa) + ') non ' + (res.cropIndizi.malattia ? 'colpisce ' : 'vive su ') + esc(P[tpl[1]].name) + '. Se è un\'altra coltura, indicala nel ' + MENU_COLTURA + '.'; }
    else if (res.cropDubbia) c1 = 'da indicare: il lettore della coltura propone ' + esc(res.cropDubbia.nome) + ' (' + pct(res.cropDubbia.p) + '), ma la malattia riconosciuta, ' + esc(res.cropDubbia.da) + ' (' + pct(res.cropDubbia.pDa) + '), non la colpisce, e in questi casi quasi sempre è la coltura a essere sbagliata. Indicala nel ' + MENU_COLTURA + ': consigli e prodotti dipendono da questa.';
    else if (tpl[0] >= 0.9) { cropK = P[tpl[1]].label; c1 = esc(P[tpl[1]].name) + (res._colturaRisposta ? ', dalla foto e dalle tue risposte (' : ', riconosciuta dalla foto (') + pct(tpl[0]) + ')' + (res.cropFoto ? ': considero solo le malattie che colpiscono ' + esc(P[tpl[1]].name) + ' (se è un\'altra coltura, indicala nel ' + MENU_COLTURA + ').' : '.'); }
    else if (tpl[0] >= THRESHOLD) { cropK = P[tpl[1]].label; c1 = 'probabilmente ' + esc(P[tpl[1]].name) + ' (' + pct(tpl[0]) + '): se è un\'altra, indicala nel ' + MENU_COLTURA + ' e ripeti l\'analisi.'; }
    else c1 = 'incerta (' + top(res.plant, 3).map(function (x) { return esc(P[x[1]].name) + ' ' + pct(x[0]); }).join(', ') + '): indicala nel ' + MENU_COLTURA + ' e ripeti l\'analisi, la diagnosi diventa più precisa.';
    var cropSicura = !!(o.crop || (o.dedotta && o.dedotta.cambiata) || (tpl[0] >= 0.9 && !res.cropIndizi && !res.cropDubbia));
    if (!cropSicura) {
      // coltura incerta: se la malattia più probabile colpisce una coltura tra quelle possibili, è più
      // probabile quella (es. olive con lebbra scambiate per susine)
      var dTop = top(res.disease, 1)[0], dCl = D[dTop[1]];
      var dAss = dCl.reg != null && DATA.lab && /^A1/.test((DATA.lab.organismi_regolamentati[dCl.reg] || {}).lista_eppo || '');
      if (tpl[0] < 0.6 && !dAss && dTop[0] >= 0.15 && dCl.crops && dCl.crops.length && dCl.crops.length <= 3 && dCl.crops.indexOf(cropK) < 0) {  // solo malattie di poche colture, coltura davvero incerta
        var alt = top(res.plant, 8).filter(function (x) { return x[0] >= 0.03 && dCl.crops.indexOf(P[x[1]].label) >= 0; })[0];
        if (alt) {
          cropK = P[alt[1]].label;
          c1 = 'probabilmente ' + esc(P[alt[1]].name) + ': il lettore della coltura è incerto (' + top(res.plant, 2).map(function (x) { return esc(P[x[1]].name) + ' ' + pct(x[0]); }).join(', ') +
            '), ma la causa più probabile, ' + esc(dCl.name) + ', colpisce ' + esc(P[alt[1]].name) + '. Se è un\'altra coltura, indicala nel ' + MENU_COLTURA + ' e ripeti l\'analisi.';
        }
      }
    }
    passi.push(['Coltura', c1]);
    // 2. segni dell'agente
    var c2;
    if (o.ci && o.ci.utile) c2 = 'insetto utile: ' + esc(o.ci.name) + ' (' + pct(o.pIns) + '). È un alleato: si nutre di parassiti o li parassitizza.';
    else if (o.conflitto) c2 = 'il lettore degli insetti propone ' + esc(o.ci.name) + ' (' + pct(o.pIns) + '), ma i sintomi possono essere anche di una malattia: va confermato guardando se ci sono insetti.';
    else if (o.insettoSicuro) c2 = 'nella foto si riconosce ' + esc(o.ci.name) + ' (' + pct(o.pIns) + ').';
    else if (o.daVerificare) {
      var kd0 = DANNO_DI[o.daVerificare.ci.label], id0 = kd0 ? D.map(function (c) { return c.label; }).indexOf(kd0) : -1;
      c2 = 'possibile ' + esc(o.daVerificare.ci.name) + (id0 >= 0 ? ' (il suo danno vale ' + pct(res.disease[id0]) + ' per il lettore delle malattie)' : ' (' + pct(o.daVerificare.p) + ')') + ': ' + (SOLO_DANNO.test(o.daVerificare.ci.name) ? 'acari e galligeni si riconoscono dai danni, che somigliano a malattie' : 'la foto sembra di una pianta sana e il lettore degli insetti risponde anche senza insetti') + '; va verificato con la lente.';
    }
    else c2 = 'nessun insetto o acaro riconosciuto con sicurezza' + (D[top(res.disease, 1)[0][1]].cause === 'sano' ? '.' : ': i sintomi vanno spiegati con le cause del passo 3.');
    passi.push(['Segni dell\'agente', c2]);
    // 3. cause possibili (insetto, malattie, carenza), con la compatibilità con la coltura
    var ip = [];
    if (o.ci && !o.ci.utile && (o.insettoSicuro || o.conflitto)) ip.push({ nome: o.ci.name, label: o.ci.label, p: o.pIns, causa: /acar|ragnet/i.test(o.ci.name) ? 'acaro' : 'insetto', insetto: true });
    if (o.daVerificare) {
      // acari e galligeni: il lettore degli insetti li propone su quasi ogni foglia dell'ospite (Colomerus vitis su
      // 25 foglie di vite sane su 27 e su 14 con oidio su 16, banco della vite). Conta il danno visto dal lettore
      // delle malattie: se ha la classe del danno, l'ipotesi è già fra le sue; se no, vale metà
      var dv = o.daVerificare, kd = SOLO_DANNO.test(dv.ci.name) ? DANNO_DI[dv.ci.label] : null;
      var idd = kd ? D.map(function (c) { return c.label; }).indexOf(kd) : -1;
      var pv = SOLO_DANNO.test(dv.ci.name) ? 0.5 * dv.p : dv.p;
      if (idd < 0) ip.push({ nome: dv.ci.name, label: dv.ci.label, p: pv, causa: /acar|eriofid|erinos/i.test(dv.ci.name) ? 'acaro' : 'insetto' });
    }
    if (!(o.insettoSicuro && !o.conflitto)) top(res.disease, 3).forEach(function (x) {
      var c = D[x[1]];
      if (x[0] < 0.1 || c.cause === 'sano') return;
      var fuori = cropSicura && cropK && c.crops && c.crops.length && c.crops.indexOf(cropK) < 0;
      var pc = cropK && c.per_coltura && c.per_coltura[cropK];  // classe generica: nome e scheda della coltura (es. PSA sul kiwi)
      // organismo da quarantena assente in Europa (lista EPPO A1): un agronomo prima esclude le cause comuni simili
      var og = c.reg != null && DATA.lab ? DATA.lab.organismi_regolamentati[c.reg] : null, assente = !!(og && /^A1/.test(og.lista_eppo || ''));
      ip.push({ nome: pc ? pc.name : c.name, label: c.label, p: x[0], causa: CAUSA_LETTORE[c.cause] || null, fuori: fuori, card: (pc && pc.card) || c.card,
        assente: assente, reg: c.reg, nota: assente ? 'organismo da quarantena assente in Italia e in Europa: prima escludi le cause simili' : null });
    });
    var tf = res.deficiency ? top(res.deficiency, 1)[0] : null;
    if (tf && tf[0] >= THRESHOLD && !/nessun/i.test(F[tf[1]].label)) {
      // il lettore delle carenze ha una scala sua: conta solo per quanto il lettore delle malattie lascia spiegare,
      // compresi i danni di insetti e acari che riconosce (erinosi della vite: prima la carenza di potassio al 99%)
      var spiegato = 0; res.disease.forEach(function (q, i) { if (D[i].cause !== 'sano' && q > spiegato) spiegato = q; });
      var pc = tf[0] * (1 - spiegato), fl = F[tf[1]].label;
      // il marciume apicale (calcio) riguarda i frutti di pomodoro, peperone, melanzana e cucurbitacee
      var CALCIO = ['solanum_lycopersicum', 'capsicum_annuum', 'solanum_melongena', 'cucurbita_pepo', 'cucumis_sativus', 'malus_domestica'];
      var fuoriC = /calcio/.test(fl) && cropK && CALCIO.indexOf(cropK) < 0;
      ip.push({ nome: F[tf[1]].name, label: fl, p: pc, causa: 'nutrizionale', fuori: fuoriC, nota: fuoriC ? 'il marciume apicale da calcio riguarda pomodoro, peperone, melanzana, cucurbitacee (e la butteratura amara del melo): improbabile su ' + nomeP(cropK) : null });
    }
    // l'agronomo mette prima le cause compatibili con la coltura, poi le altre
    ip.sort(function (a, b) { return (a.fuori ? 1 : 0) - (b.fuori ? 1 : 0) || b.p - a.p; });
    if (anamnesi.insetti === 'no') ip = ip.filter(function (x) { return x.causa !== 'insetto' && x.causa !== 'acaro'; });
    // indizi dalle risposte: la distribuzione nel campo e l'età delle foglie spostano l'ordine delle cause
    var PESO = { sparse: { virus: 1.6, batterio: 1.4, abiotico: 0.5, nutrizionale: 0.6 }, chiazze: { nematode: 1.8, fungo: 1.2, nutrizionale: 1.3, virus: 0.8 },
      uniforme: { abiotico: 1.8, nutrizionale: 1.6, virus: 0.5, batterio: 0.8 } };
    var indizi = [];
    if (ip.some(function (x) { return x.assente; })) {  // in fondo all'ordine, ma resta in elenco
      ip.forEach(function (x) { x.ord = (x.ord || x.p) * (x.assente ? 0.15 : 1); });
      ip.sort(function (a, b) { return (a.fuori ? 1 : 0) - (b.fuori ? 1 : 0) || b.ord - a.ord; });
    }
    // periodo dell'anno: solo per le malattie con i mesi indicati da una fonte; fuori periodo scende nell'ordine
    var mese = meseFoto(), NOMI_MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    ip.forEach(function (x) {
      var per = x.card && x.card.periodo;
      if (!per || !per.mesi) return;
      if (per.mesi.indexOf(mese) < 0) { x.fuoriPeriodo = true; x.nota = (x.nota ? x.nota + '; ' : '') + 'fuori dal periodo tipico (' + per.nota + ')'; }
      if (per.stagioni && per.stagioni[String(mese)]) x.stagione = per.stagioni[String(mese)];
    });
    if (ip.some(function (x) { return x.fuoriPeriodo; })) {
      ip.forEach(function (x) { x.ord = (x.ord || x.p) * (x.fuoriPeriodo ? 0.6 : 1); });
      ip.sort(function (a, b) { return (a.fuori ? 1 : 0) - (b.fuori ? 1 : 0) || b.ord - a.ord; });
      indizi.push('siamo a ' + NOMI_MESI[mese - 1] + ': le cause fuori dal loro periodo tipico sono meno probabili (non escluse).');
    }
    // tempo degli ultimi giorni: pioggia e umidità favoriscono funghi e batteri; caldo secco acari, tripidi e
    // oidi; freddo e gelate i danni abiotici e le infezioni batteriche dalle ferite
    var METEO = { pioggia: { fungo: 1.5, batterio: 1.5, acaro: 0.7, abiotico: 0.8 }, caldo: { acaro: 1.6, insetto: 1.2, fungo: 0.8, batterio: 0.7, abiotico: 1.2 },
      freddo: { abiotico: 1.8, batterio: 1.3, acaro: 0.6, insetto: 0.8 } };
    var pesoMeteo = function (x) {
      var w = (METEO[anamnesi.meteo] || {})[x.causa] || 1;
      if (anamnesi.meteo === 'caldo' && /oidio|mal bianco/i.test(x.nome)) w = 1.3;  // gli oidi non vogliono la pioggia
      return w;
    };
    if ((anamnesi.distribuzione && PESO[anamnesi.distribuzione]) || METEO[anamnesi.meteo]) {
      ip.forEach(function (x) { x.ord = (x.ord || x.p) * ((PESO[anamnesi.distribuzione] || {})[x.causa] || 1) * pesoMeteo(x); });
      ip.sort(function (a, b) { return (a.fuori ? 1 : 0) - (b.fuori ? 1 : 0) || b.ord - a.ord; });
    }
    if (METEO[anamnesi.meteo]) indizi.push({ pioggia: 'tempo piovoso o umido: più probabili funghi e batteri (le infezioni partono con foglie bagnate), meno gli acari.',
      caldo: 'tempo caldo e secco: più probabili ragnetto rosso, tripidi e oidi, meno funghi da pioggia e batteri.',
      freddo: 'freddo o gelate: più probabili danni da gelo e infezioni batteriche entrate dalle ferite (es. PSA del kiwi, cancri), meno acari e insetti.' }[anamnesi.meteo]);
    if (anamnesi.distribuzione && PESO[anamnesi.distribuzione]) {
      indizi.push({ sparse: 'piante colpite sparse nel campo: più probabili virus e batteri (diffusi da vettori, attrezzi, materiale infetto), meno le cause abiotiche e le carenze.',
        chiazze: 'piante colpite a chiazze: pensa al terreno (ristagni, nematodi, marciumi radicali, carenze legate al suolo).',
        uniforme: 'tutto il campo colpito in modo uniforme: più probabili una causa abiotica (gelo, sole, vento, trattamento) o una carenza, meno virus e batteri.' }[anamnesi.distribuzione]);
    }
    if (anamnesi.foglie && anamnesi.foglie !== 'tutte') {
      var VECCHIE = /azoto|magnesio|potassio/i, GIOVANI = /ferro|manganese|zinco|calcio|boro/i;
      ip.forEach(function (x) {
        if (x.causa !== 'nutrizionale') return;
        var ok = anamnesi.foglie === 'vecchie' ? VECCHIE.test(x.nome) : GIOVANI.test(x.nome), no = anamnesi.foglie === 'vecchie' ? GIOVANI.test(x.nome) : VECCHIE.test(x.nome);
        if (ok) x.nota = 'coerente con i sintomi sulle foglie ' + anamnesi.foglie;
        else if (no) { x.nota = 'poco coerente: compare di solito sulle foglie ' + (anamnesi.foglie === 'vecchie' ? 'giovani' : 'vecchie'); x.fuori = true; }
      });
      indizi.push(anamnesi.foglie === 'vecchie' ? 'sintomi sulle foglie vecchie: tra le carenze, azoto, magnesio e potassio (elementi mobili).' : 'sintomi sulle foglie giovani: tra le carenze, ferro, manganese, zinco, calcio e boro (elementi poco mobili).');
    }
    if (anamnesi.insetti === 'si') indizi.push('vedi insetti con la lente: il danno da insetto è confermato' + (td1Real(res) >= 0.3 ? ', ma controlla anche le macchie: una malattia può esserci insieme.' : '.'));
    if (anamnesi.insetti === 'no') indizi.push('nessun insetto o acaro con la lente: le cause da insetti sono escluse.');
    (res._chiave || []).forEach(function (t) { indizi.push(esc(t)); });  // risposte alla chiave dei sintomi
    if (indizi.length) passi.push(['Indizi (dalle tue risposte e dal periodo dell\'anno)', '<ul>' + indizi.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>']);
    var sana = top(res.disease, 1)[0], sanaC = D[sana[1]];
    var piantaSana = sanaC.cause === 'sano' && sana[0] >= THRESHOLD && !o.insettoSicuro && anamnesi.insetti !== 'si' && !(o.ci && o.ci.utile);
    if (piantaSana) passi.push(['Cause possibili', 'nessuna evidente: <strong>la pianta sembra sana</strong> (' + pct(sana[0]) + ').' + (ip.length ? ' Da tenere d\'occhio, con probabilità bassa: <ol>' + ip.map(function (x) {
      return '<li>' + esc(x.nome) + ' <span class="muted">(' + pct(x.p) + ')</span></li>'; }).join('') + '</ol>' : '')]);
    else if (!ip.length) passi.push(['Cause possibili', sanaC.cause === 'sano' && sana[0] >= THRESHOLD ? 'nessuna: la pianta sembra sana (' + pct(sana[0]) + ').' : 'nessuna causa abbastanza probabile: rifai la foto più vicino alla parte colpita, a fuoco e con luce naturale.']);
    else passi.push(['Cause possibili', '<ol>' + ip.map(function (x) {
      return '<li>' + esc(x.nome) + ' <span class="muted">(' + pct(x.p) + (x.causa ? ', ' + esc((DATA.causes || {})[x.causa === 'nutrizionale' ? 'nutrizionale' : x.causa] || x.causa) : '') + ')</span>' +
        (x.nota ? ' <span class="muted">— ' + esc(x.nota) + '</span>' : (x.fuori ? ' <span class="muted">— di solito non segnalata su ' + esc(nomeP(cropK)) + ': meno probabile</span>' : '')) + '</li>';
    }).join('') + '</ol>']);
    // cause da considerare: sulla coltura scelta o riconosciuta, o anche solo probabile (25% o più); alcune solo
    // sull'organo giusto (es. gommosi degli agrumi su tronco, rami e radici)
    var DCS = DATA.readers.disease.da_considerare || {}, dc = [], visti = {}, org0 = $('organ').value;
    Object.keys(DCS).forEach(function (k) {
      var i = P.findIndex(function (x) { return x.label === k; });
      if (!(cropK === k || (!o.crop && i >= 0 && res.plant[i] >= 0.25))) return;
      DCS[k].forEach(function (x) { if (!visti[x.name] && (!x.organi || x.organi.indexOf(org0) >= 0)) { visti[x.name] = 1; dc.push(x); } });
    });
    if (dc && dc.length && !piantaSana) passi.push(['Da considerare anche', '<ul>' + dc.map(function (x) {
      var cr = x.card || {}, os = cr.organ_symptoms || {};
      var su = org0 && os[org0] ? os[org0] : '';
      return '<li><strong>' + esc(x.name) + ':</strong> ' + esc(cr.symptoms || '') + (su ? ' <em>Su questo organo:</em> ' + esc(su) + '.' : '') +
        (os.root && !su ? ' <em>Controllo:</em> scalza una pianta e guarda le radici: ' + esc(os.root) + '.' : '') + '</li>';
    }).join('') + '</ul>']);
    // 4. come distinguerle: un controllo per ogni tipo di causa in elenco
    var tipi = [];
    ip.forEach(function (x) { if (x.causa && CONTROLLI[x.causa] && tipi.indexOf(x.causa) < 0) tipi.push(x.causa); });
    var organo = $('organ').value, segni = ip.filter(function (x) { return x.card && x.card.symptoms; }).slice(0, 3).map(function (x) {
      var os = organo && x.card.organ_symptoms && x.card.organ_symptoms[organo];
      return '<li><strong>' + esc(x.nome) + ':</strong> ' + esc(os || x.card.symptoms) + (x.stagione ? ' <em>In questo mese cerca:</em> ' + esc(x.stagione) + '.' : '') + '</li>';
    });
    // malattie simili tra le prime ipotesi (compresa la pianta sana): cosa guardare per separarle
    var labs = top(res.disease, 3).filter(function (x) { return x[0] >= 0.1; }).map(function (x) { return D[x[1]].label; });
    // anche gli insetti e gli acari simili fra le prime ipotesi del lettore degli insetti
    var PC = ((DATA.readers || {}).pest || {}).classes || [];
    if (res.pest && PC.length) top(res.pest, 3).forEach(function (x) { if (x[0] >= 0.1 && PC[x[1]]) labs.push(PC[x[1]].label); });
    ((DATA.quizTips || {}).pairs || []).forEach(function (pr) {
      if (labs.indexOf(pr.labels[0]) >= 0 && labs.indexOf(pr.labels[1]) >= 0) segni.push('<li><strong>Come separarli:</strong> ' + esc(pr.tip) + (pr.fonte ? ' <span class="muted">Fonte: ' + esc(pr.fonte) + '.</span>' : '') + '</li>');
    });
    if (tipi.length || segni.length) passi.push(['Come distinguerle in campo', '<ul>' + segni.join('') + tipi.map(function (k) { return '<li><strong>' + esc((DATA.causes || {})[k] || k) + ' in generale:</strong> ' + CONTROLLI[k] + '</li>'; }).join('') + '</ul>']);
    // 5. conclusione
    var c5, c6, tono = 'dubbio', d0 = ip.filter(function (x) { return !x.fuori; })[0] || ip[0];
    // danni da insetti o acari riconosciuti dal lettore delle malattie (colonie, galle, mine...): insieme possono essere sicuri
    var pDanni = 0; res.disease.forEach(function (q, i) { if (D[i].cause === 'insetto' || D[i].cause === 'acaro') pDanni += q; });
    var dannoDaLettore = anamnesi.insetti !== 'no' && !o.insettoSicuro && !o.conflitto && !(o.ci && o.ci.utile) && pDanni >= THRESHOLD && d0 && (d0.causa === 'insetto' || d0.causa === 'acaro');
    // fumaggine con un insetto che produce melata (aleurodidi, cocciniglie molli, cotonello, afidi, psille) visto dal
    // lettore degli insetti: un'unica diagnosi, la fumaggine e la sua causa (catena insetto -> melata -> fumaggine)
    var MEL = (DATA.chiave || {}).melata, fumMelata = null;
    if (o.conflitto && MEL && o.ci && MEL.insetti.indexOf(o.ci.label) >= 0) {
      var fumI = ip.filter(function (x) { return MEL.classi.indexOf(x.label) >= 0 && x.p >= 0.3; })[0], insI = ip.filter(function (x) { return x.insetto; })[0];
      if (fumI && insI) fumMelata = { fum: fumI, ins: insI };
    }
    var top0 = ip.filter(function (x) { return x.assente; }).sort(function (a, b) { return b.p - a.p; })[0];
    var assentePrima = top0 && !ip.some(function (x) { return !x.assente && x.p > top0.p; });
    if (assentePrima && !o.insettoSicuro) {
      var so = SOSIA[top0.reg] || [];
      c5 = 'il modello indica <strong>' + esc(top0.nome) + '</strong> (' + pct(top0.p) + '), ma è un organismo da quarantena <strong>mai trovato in Italia né in Europa</strong>: è molto più probabile una causa comune con sintomi simili' +
        (so.length ? ':<ul>' + so.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '.');
      c6 = 'non trattare contro ' + esc(top0.nome.split(' (')[0]) + ': controlla le cause simili (forma e simmetria delle chiazze, foglie vecchie o giovani, analisi fogliare per magnesio, zinco e manganese). Se i sintomi restano dubbi, <strong>segnala al Servizio fitosanitario regionale</strong>, che fa l\'analisi di laboratorio.';
    } else if (piantaSana) { tono = 'sano'; c5 = '<strong>pianta sana</strong>: nessuna malattia, insetto o carenza evidente in questa foto.'; c6 = 'nessun trattamento. Continua i controlli periodici (pagina inferiore delle foglie, germogli, frutti), soprattutto con tempo umido o caldo, e rifai la foto se compaiono sintomi.'; }
    else if (o.ci && o.ci.utile) { tono = 'sano'; c5 = 'insetto utile, nessun danno da attribuirgli.'; c6 = 'non trattare contro di lui; se ci sono anche parassiti, scegli mezzi selettivi che lo rispettino.'; }
    else if (o.insettoSicuro && !o.conflitto) { tono = 'malato'; c5 = '<strong>danno da insetto o acaro: ' + esc(o.ci.name) + '</strong>. Colonie, melata, fumaggine o deformazioni nella foto dipendono da questo parassita, non da una malattia.'; c6 = 'conta gli insetti e tratta solo oltre la soglia del Disciplinare, con i mezzi a basso impatto per primi: vedi «Come intervenire» nel lettore degli insetti, poi «Consigli» e «Calendario».'; }
    else if (dannoDaLettore) { tono = 'malato'; c5 = '<strong>danno da insetti o acari</strong> (' + pct(pDanni) + ' in tutto): ' + ip.filter(function (x) { return x.causa === 'insetto' || x.causa === 'acaro'; }).map(function (x) { return esc(x.nome); }).join('; ') + '.'; c6 = 'conferma con la lente quale parassita è presente e tratta solo oltre la soglia del Disciplinare: il lettore degli insetti e la scheda «Come intervenire» sono qui sotto.'; }
    else if (fumMelata) {
      // fumaggine e insetto con melata non sono due ipotesi in alternativa: la fumaggine cresce sulla melata dell'insetto
      tono = 'malato';
      c5 = '<strong>' + esc(fumMelata.fum.nome) + '</strong> (' + pct(fumMelata.fum.p) + ') sulla melata di <strong>' + esc(fumMelata.ins.nome) + '</strong> (' + pct(fumMelata.ins.p) + '): la patina nera è un fungo che cresce sulla melata dell\'insetto, non entra nella foglia.';
      c6 = 'la causa da trattare è l\'insetto: conferma con la lente sotto le foglie e sui rametti e intervieni solo oltre la soglia del Disciplinare (vedi «Come intervenire» nel lettore degli insetti); la fumaggine si stacca da sola o con un lavaggio quando l\'insetto è sotto controllo. Non servono fungicidi.';
    }
    else if (o.conflitto) { c5 = 'due cause possibili, insetto e malattia, anche insieme: decide il controllo del passo 4.'; c6 = 'intervieni solo su ciò che il controllo conferma (insetto oltre la soglia, oppure malattia con le condizioni favorevoli).'; }
    else if (!ip.length) { if (sanaC.cause === 'sano' && sana[0] >= THRESHOLD) tono = 'sano'; c5 = sanaC.cause === 'sano' && sana[0] >= THRESHOLD ? 'pianta sana.' : 'diagnosi non possibile da questa foto.'; c6 = sanaC.cause === 'sano' && sana[0] >= THRESHOLD ? 'nessun intervento.' : 'nessun trattamento finché la causa non è chiara.'; }
    else if (d0.p >= 0.8) {
      tono = 'malato';
      c5 = '<strong>' + esc(d0.nome) + '</strong> è la causa più probabile (' + pct(d0.p) + ').' + (d0.causa === 'virus' || d0.causa === 'batterio' ? ' Per virus e batteri la conferma è di laboratorio.' : '');
      c6 = d0.causa === 'virus' ? 'nessun prodotto cura i virus: elimina le piante colpite, controlla i vettori, usa materiale sano.' :
        d0.causa === 'nutrizionale' ? 'correggi la nutrizione dopo l\'analisi (Calendario › Piano trattamenti, carenze).' :
        d0.causa === 'abiotico' ? 'nessun trattamento contro un agente: rimuovi la causa (irrigazione, protezione, dosi corrette).' :
        'segui la difesa qui sotto (norme e prodotti) e prepara la ricetta nella scheda «Consigli», tenendo conto della fase e del meteo.';
      if (d0.card && /segnal|quarantena|regolamentat/i.test((d0.card.symptoms || '') + ' ' + (d0.card.name || ''))) c6 = '<strong>segnala subito il sospetto al Servizio fitosanitario regionale</strong> (organismo regolamentato); poi ' + c6;
    } else {
      c5 = 'diagnosi <strong>non certa</strong>: la più probabile è ' + esc(d0.nome) + ' (' + pct(d0.p) + '), ma le altre cause del passo 3 non sono escluse.';
      c6 = 'non trattare a caso: fai i controlli del passo 4; se restano dubbi, fotografa da vicino la parte colpita (anche il rovescio della foglia) o porta un campione al tecnico o al laboratorio.';
    }
    // disturbo nutrizionale visto dal lettore delle malattie: il lettore delle carenze dice quale nutriente (giro BA,
    // docs/miglioramento.md §56: nelle foto di prova con una carenza precisa il primo nutriente oltre il 30% era giusto
    // 111 volte su 111)
    var nutr = null;
    if (d0 && d0.causa === 'nutrizionale' && res.deficiency && !/^(carenza|eccesso)_/.test(d0.label || '') && c5 && c5.indexOf(esc(d0.nome)) >= 0) {
      var CALCIO_OK = ['solanum_lycopersicum', 'capsicum_annuum', 'solanum_melongena', 'cucurbita_pepo', 'cucumis_sativus', 'malus_domestica'];
      res.deficiency.forEach(function (q, i) {
        var l = F[i].label;
        if (/nessun|sintomi_di_carenza/.test(l) || (/calcio/.test(l) && cropK && CALCIO_OK.indexOf(cropK) < 0)) return;
        if (q >= 0.3 && (!nutr || q > nutr.p)) nutr = { nome: F[i].name, label: l, p: q };
      });
      if (nutr) c5 += ' Il lettore delle carenze indica soprattutto <strong>' + esc(nutr.nome) + '</strong> (' + pct(nutr.p) + '): confermalo con l\'analisi fogliare prima di concimare.';
    }
    // perché: da cosa è dedotta la diagnosi (foto, coltura, indizi), in parole semplici sotto l'esito
    var perche = [], SCH = (DATA.quizTips || {}).schede || {}, nfP = res.nFoto || 1;
    var segniDi = function (x) {
      var sc = x.label && SCH[x.label], os = organo && x.card && x.card.organ_symptoms && x.card.organ_symptoms[organo];
      return (sc && sc.guarda) || os || (x.card && x.card.symptoms) || (sc && sc.descrizione) || '';
    };
    var princ = o.ci && !o.conflitto && (o.insettoSicuro || o.ci.utile) ? { nome: o.ci.name, label: o.ci.label, p: o.pIns, causa: 'insetto', insetto: true } : (piantaSana || assentePrima ? null : d0);
    if (piantaSana) perche.push('<strong>Dalla foto:</strong> il riconoscimento delle immagini non trova macchie, muffe, deformazioni, ingiallimenti o insetti tipici di una causa nota: «pianta sana» vale ' + pct(sana[0]) + (nfP > 1 ? ', unendo ' + nfP + ' foto' : '') + '.');
    else if (princ) {
      var come = princ.insetto ? 'il lettore degli insetti riconosce forma, colore e dimensioni di ' :
        princ.causa === 'insetto' || princ.causa === 'acaro' ? 'il lettore delle malattie riconosce i danni tipici di ' :
        princ.causa === 'nutrizionale' && !/^(carenza|eccesso)_/.test(princ.label || '') ? 'il lettore delle malattie riconosce ingiallimenti e necrosi tipici di un ' :
        princ.causa === 'nutrizionale' ? 'il lettore delle carenze riconosce il disegno di ingiallimenti e necrosi tipico di ' :
        'il lettore delle malattie riconosce l\'aspetto delle lesioni (forma, colore, bordi, muffe) tipico di ';
      perche.push('<strong>Dalla foto:</strong> ' + come + '<strong>' + esc(princ.nome) + '</strong> (' + pct(princ.p) + ')' + (nfP > 1 ? ', unendo ' + nfP + ' foto' : '') + '.');
      if (nutr && princ === d0) perche.push('<strong>Quale nutriente:</strong> il lettore delle carenze riconosce il disegno tipico di <strong>' + esc(nutr.nome) + '</strong> (' + pct(nutr.p) + '). Sulle foglie vecchie azoto, magnesio e potassio; sulle giovani ferro, manganese, zinco e calcio.');
      var sg = segniDi(princ);
      if (sg) perche.push('<strong>Segni di questa causa</strong> (controlla che ci siano davvero sulla tua pianta): ' + esc(sg));
      else if (princ.causa && CONTROLLI[princ.causa]) perche.push('<strong>Come confermarlo:</strong> ' + CONTROLLI[princ.causa]);
      var alt2 = ip.filter(function (x) { return x.nome !== princ.nome; })[0];
      if (fumMelata && alt2 === fumMelata.fum) perche.push('<strong>Insieme:</strong> ' + esc(alt2.nome) + ' (' + pct(alt2.p) + '), che cresce sulla melata di questo insetto.');
      else if (alt2) perche.push('<strong>Seconda ipotesi:</strong> ' + esc(alt2.nome) + ' (' + pct(alt2.p) + ')' + (alt2.p < princ.p / 2 ? ', molto meno probabile.' : ', non esclusa: guarda «Come distinguerle in campo» nel ragionamento.'));
      if (cropK && !princ.insetto && princ.causa !== 'nutrizionale') perche.push(princ.fuori ? '<strong>Coltura:</strong> ' + esc(princ.nome) + ' di solito non è segnalata su ' + esc(nomeP(cropK)) + ': per questo è meno sicura.' : '<strong>Coltura:</strong> ' + c1 + ' La causa è compatibile con questa coltura.');
      else perche.push('<strong>Coltura:</strong> ' + c1);
    } else perche.push('<strong>Coltura:</strong> ' + c1);
    indizi.forEach(function (t) { perche.push('<strong>Indizio:</strong> ' + t); });
    passi.push(['Conclusione', c5]);
    passi.push(['Cosa fare', c6]);
    // esito in alto, in parole semplici (cosa ha la pianta e cosa fare); i passi del ragionamento si aprono sotto
    var pulisci = function (t) { return t.replace(/(\([^()]+\))\s*\1/g, '$1'); };
    var maiusc = function (t) { return t.replace(/^((?:<[^>]+>)*)(\S)/, function (m, a, b) { return a + b.toUpperCase(); }); };
    var etichetta = { sano: 'Nessun problema', malato: 'Problema riconosciuto', dubbio: 'Da confermare' }[tono];
    // «cosa fare» subito sotto l'esito, poi le azioni; il perché (da cosa è dedotta la diagnosi) si apre a richiesta
    var h = '<div class="reader sintesi"><div class="verdetto ' + tono + '"><span class="v-tag">' + etichetta + '</span>' +
      '<div class="v-cosa">' + maiusc(pulisci(c5)) + '</div>' +
      '<div class="v-fare"><strong>Cosa fare:</strong> ' + pulisci(c6) + '</div>' +
      '<!--azioni:' + tono + '-->' +
      (perche.length ? '<details class="v-perche"><summary>Perché lo dico e da cosa</summary><ul>' + perche.map(function (t) { return '<li>' + pulisci(t) + '</li>'; }).join('') + '</ul></details>' : '') + '</div>' +
      '<details class="more ragion"' + (tono === 'dubbio' ? ' open' : '') + '><summary>Come ci arriva: il ragionamento dell\'agronomo in ' + passi.length + ' passi</summary><ol class="passi">';
    passi.forEach(function (x) { h += '<li><strong>' + x[0] + ':</strong> ' + pulisci(x[1]) + '</li>'; });
    h += '</ol></details>' + (o.ci && !o.ci.utile && (o.insettoSicuro || o.conflitto) ? simili(o.ci) : '');
    var dom = function (k, testo, opz) {
      return '<div class="anam"><p><strong>' + testo + '</strong></p><div class="opts">' + opz.map(function (x) {
        return '<button type="button" data-k="' + k + '" data-v="' + x[0] + '"' + (anamnesi[k] === x[0] ? ' class="ok"' : '') + '>' + x[1] + '</button>';
      }).join('') + '</div></div>';
    };
    var nf = res.nFoto || 1;
    var migl = '<div class="anam">' + (nf > 1 ? '<p class="muted">Diagnosi su <strong>' + nf + ' foto</strong> della stessa pianta, unite (tocca × per togliere una foto).</p>' : '') +
      miniatureHtml(res) + (o.suggerimento ? o.suggerimento : '<p class="muted">' +
        (nf < MAX_FOTO ? 'Aggiungi foto del rovescio della foglia, del frutto, del ramo o della pianta intera (fino a ' + MAX_FOTO + '). ' +
          (nf === 1 ? 'Nelle prove su piante vere, con una seconda foto le diagnosi giuste salgono da 87 a 92 su 100.' : '') : 'Hai unito il numero massimo di foto.') + '</p>') +
      (nf < MAX_FOTO && tono !== 'dubbio' ? bottoniAggiungi('secondary') : '') +
      (nf > 1 ? '<p><button type="button" class="secondary" id="reset-foto">Ricomincia con una foto sola</button></p>' : '') + '</div>';
    migl += '<details class="anamnesi"' + (anamnesi.insetti || anamnesi.distribuzione || anamnesi.foglie || anamnesi.meteo ? ' open' : '') + '><summary><strong>Rispondi come a un agronomo: la diagnosi diventa più precisa</strong></summary>' +
      dom('insetti', 'Con una lente, sulla pagina inferiore delle foglie e sui germogli, vedi insetti, uova, cera o melata?', [['si', 'Sì'], ['no', 'No']]) +
      dom('distribuzione', 'Come sono distribuite le piante colpite nel campo?', [['sparse', 'Sparse'], ['chiazze', 'A chiazze'], ['uniforme', 'Tutto il campo']]) +
      dom('foglie', 'Su quali foglie sono i sintomi?', [['vecchie', 'Vecchie (in basso)'], ['giovani', 'Giovani (in alto)'], ['tutte', 'Tutte']]) +
      dom('meteo', 'Com\'è stato il tempo negli ultimi 7-10 giorni?', [['pioggia', 'Piovoso o umido'], ['caldo', 'Caldo e secco'], ['freddo', 'Freddo o gelate']]) +
      '<p class="muted">Tocca di nuovo una risposta per toglierla.</p></details>';
    // chiave dei sintomi: ordine fisso sulla risposta del modello (lastRes), aperta se il modello è incerto
    var segni = segniChiave(lastRes || res), risposte = segni.filter(function (x) { return anamnesi['k_' + x.s.id]; }).length;
    if (segni.length) migl += '<div class="anam"><details class="anamnesi chiave"' + (risposte || top((lastRes || res).disease, 1)[0][0] < THRESHOLD ? ' open' : '') +
      '><summary><strong>Chiave dei sintomi: che cosa vedi sulla pianta?</strong></summary>' +
      '<p class="muted">Guarda la pianta da vicino (anche il rovescio delle foglie) e rispondi solo se sei sicuro. «Sì» porta in testa la causa di quel segno, «No» la rende meno probabile.</p>' +
      segni.slice(0, 3).map(function (x) { return dom('k_' + x.s.id, x.s.domanda, [['si', 'Sì'], ['no', 'No']]); }).join('') +
      (segni.length > 3 ? '<details class="altre-dom"' + (segni.slice(3, 8).some(function (x) { return anamnesi['k_' + x.s.id]; }) ? ' open' : '') + '><summary>Altre ' + (Math.min(segni.length, 8) - 3) + ' domande</summary>' +
        segni.slice(3, 8).map(function (x) { return dom('k_' + x.s.id, x.s.domanda, [['si', 'Sì'], ['no', 'No']]); }).join('') + '</details>' : '') +
      '<p class="muted">Tocca di nuovo una risposta per toglierla.</p></details></div>';
    // altre foto, domande e chiave dei sintomi stanno in un solo riquadro: aperto quando la diagnosi è da confermare,
    // quando ci sono già più foto o quando hai già risposto a qualcosa
    var rispostoQualcosa = anamnesi.insetti || anamnesi.distribuzione || anamnesi.foglie || anamnesi.meteo || risposte;
    h += '<details class="migliora"' + (tono === 'dubbio' || nf > 1 || rispostoQualcosa ? ' open' : '') + '><summary><strong>Rendi la diagnosi più precisa</strong> <span class="muted">altre foto e domande</span></summary>' + migl + '</details></div>';
    return h;
  }

  // anamnesi: le domande che fa un agronomo oltre a guardare la foto (azzerate a ogni nuova analisi)
  // Foto in più che aiutano di più, secondo le ipotesi in testa (come chiede un agronomo al telefono): per ogni
  // ipotesi, la parte della pianta dove si vede il segno che la conferma o la esclude.
  var SCATTI = [
    [/fumaggine|sooty|cocciniglia|afid|cotonello|aleurod|mosca bianca|psill|melata|scale|aphid|whitefl|mealybug/i,
      'il rovescio di una foglia e un germoglio, il più vicino possibile', 'insetti, scudetti, cera bianca, melata appiccicosa'],
    [/acar|ragnet|eriofid|erinosi|mite/i, 'il rovescio di una foglia molto da vicino, meglio controluce', 'acari, ragnatele, feltro'],
    [/peronospor|downy|muffa grigia|botrytis|botrite/i, 'il rovescio di una macchia, da vicino', 'muffa biancastra o grigia sotto la macchia'],
    [/oidio|mal bianco|powdery/i, 'la pagina superiore di una foglia colpita, da vicino', 'polvere bianca che si toglie con un dito'],
    [/macchia grassa|greasy/i, 'il rovescio di una foglia colpita, da vicino', 'macchie giallo-brune in rilievo che non si tolgono strofinando (la fumaggine sì)'],
    [/frutt|marciume|monili|antracnos|black.?rot|fruit|ticchiolatura|scab|rot\b/i, 'un frutto colpito, da vicino', 'muffa, marciume, croste, macchie infossate'],
    [/xylella|colpo di fuoco|esca|citospor|cytospora|die.?back|disseccament|panama/i,
      'il ramo o la pianta intera e, a parte, un rametto secco da vicino', 'come si distribuisce il secco, germogli piegati, essudati'],
    [/maculatura batterica|maculatura angolare|batterios|cancro batterico degli agrumi|xanthomonas fragariae/i,
      'una foglia con le macchie, controluce', 'alone giallo intorno alle macchie, macchie angolari, oleose o in rilievo'],
    [/cancro|gommosi|colletto|fusto|tronco|rogna|canker|phytophthora|fitoftor|carie|corteccia|gall/i,
      'il fusto, il ramo o il colletto colpito, da vicino', 'essudati, cancri, tumori, corteccia spaccata'],
    [/tracheo|verticill|fusari|avvizz|wilt|mal secco|moria|deperimento/i, 'un rametto colpito tagliato di traverso', 'legno con i vasi imbruniti'],
    [/nematod/i, 'le radici di una pianta sfilata e lavata', 'galle o ingrossamenti sulle radici'],
    [/mine|minatric|tignol|larv|bruco|caterpillar|leafminer|tuta/i, 'una foglia o un frutto con le gallerie, da vicino', 'larva o escrementi dentro le gallerie'],
    [/virus|viros|sharka|mosaico|accartoccia|giallum|greening|huanglongbing|carenz|nutriz|clorosi|deficien/i,
      'la pianta intera e, a parte, una foglia giovane controluce', 'come si distribuisce il giallo, foglie deformate'],
    [/ruggine|rust|albugo/i, 'il rovescio di una foglia colpita, da vicino', 'pustole arancio, brune o bianche che sporcano il dito'],
    [/danno da|fori da|nottua|spodoptera|helicoverpa|cavallett|crisomel|tripid|limacina|caliroa/i,
      "l'insetto, se lo trovi (rovescio delle foglie, germogli, frutti), da vicino", "il lettore degli insetti riconosce meglio l'insetto del danno"],
    [/scottatura|abiotic|danno abiotico|disseccata/i, 'la pianta intera, dal lato colpito', 'il danno è solo sul lato esposto al sole o al vento?'],
  ];
  function scattiConsigliati(res, insetti) {
    var DC = DATA.readers.disease.classes, out = [], visti = {};
    var aggiungi = function (k, per) { if (!visti[k]) { visti[k] = 1; out.push({ cosa: SCATTI[k][1], cerca: SCATTI[k][2], per: per }); } };
    if (insetti) aggiungi(0, null);
    top(res.disease, 3).forEach(function (x) {
      var c = DC[x[1]]; if (x[0] < 0.05 || c.cause === 'sano') return;
      var t = (c.name || '') + ' ' + (c.label || '');
      for (var k = 0; k < SCATTI.length; k++) if (SCATTI[k][0].test(t)) { aggiungi(k, c.name); break; }
    });
    if (out.length < 3) out.push({ cosa: 'una sola foglia con i sintomi che riempie la foto, ben a fuoco', cerca: 'puntini neri, anelli, aloni, muffa sotto', per: null });
    return out.slice(0, 3);
  }
  function bottoniAggiungi(classe) {
    var c = classe ? ' class="' + classe + ' ' : ' class="';
    return '<p class="row"><button type="button"' + c + 'add-cam">Scatta un\'altra foto</button> ' +
      '<button type="button"' + c + 'add-gal">Dalla galleria</button></p>';
  }
  function miniatureHtml(res) {
    if (!res.perFoto || res.perFoto.length < 2) return '';
    return '<div class="miniature">' + res.perFoto.map(function (r, i) {
      return '<figure>' + (r.mini ? '<img alt="Foto ' + (i + 1) + '" src="' + r.mini + '">' : '<span class="muted">Foto ' + (i + 1) + '</span>') +
        '<button type="button" class="togli-foto" data-i="' + i + '" aria-label="Togli la foto ' + (i + 1) + '">×</button></figure>';
    }).join('') + '</div>';
  }
  var anamnesi = {}, lastRes = null, lastSecs = 0;

  // chiave dei sintomi (configs/chiave_sintomi.yaml): segni che si vedono a occhio e bastano a indirizzare la
  // diagnosi (patina nera che si toglie, gallerie nella foglia, polvere bianca...). Le risposte stanno
  // nell'anamnesi con il prefisso "k_": «Sì» porta la causa del segno ad almeno l'85% (diagnosi sicura), «No» la moltiplica per 0,2.
  function alzaClasse(p, k, min) {  // la classe k ad almeno min, le altre in proporzione nel resto
    var t = Math.max(p[k], min), resto = 1 - p[k], f = resto > 1e-9 ? (1 - t) / resto : 0;
    return p.map(function (x, i) { return i === k ? t : x * f; });
  }
  function abbassaClassi(p, ks, f) {
    var q = p.map(function (x, i) { return ks.indexOf(i) >= 0 ? x * f : x; }), s = q.reduce(function (a, b) { return a + b; }, 0);
    return s > 0 ? q.map(function (x) { return x / s; }) : p;
  }
  function indiciDi(head, labels) {
    var C = DATA.readers[head] ? DATA.readers[head].classes : [];
    return (labels || []).map(function (l) { return C.findIndex(function (c) { return c.label === l; }); }).filter(function (i) { return i >= 0; });
  }
  function colturaDi(res) {  // coltura indicata dall'utente o, se sicura, quella del lettore della coltura
    if (res.crop) return res.crop;
    if (res.cropIndizi) return res.cropIndizi.label;
    if (res.cropDubbia) return null;
    var t = res.plant ? top(res.plant, 1)[0] : null;
    return t && t[0] >= THRESHOLD ? DATA.readers.plant.classes[t[1]].label : null;
  }
  function segniChiave(res) {  // segni della coltura, prima quelli delle cause più probabili per il modello
    if (!DATA.chiave || !DATA.chiave.segni || !res.disease) return [];
    var crop = colturaDi(res);
    return DATA.chiave.segni.filter(function (s) { return !crop || !s.colture || !s.colture.length || s.colture.indexOf(crop) >= 0; })
      .map(function (s) {
        var p = 0;
        indiciDi('disease', s.classi).forEach(function (i) { p = Math.max(p, res.disease[i]); });
        if (res.pest) indiciDi('pest', s.insetti).forEach(function (i) { p = Math.max(p, 0.5 * res.pest[i]); });
        return { s: s, p: p };
      }).sort(function (a, b) { return b.p - a.p; });
  }
  // «Una domanda decide» (app/domande.js): in alto, la domanda della chiave che separa meglio le cause più
  // probabili e, se il lettore della coltura è incerto tra due agrumi, una domanda sulla coltura. Le domande
  // sulla coltura già risposte restano visibili (si tolgono toccando di nuovo); quelle sui segni anche nella chiave.
  function domandeDecisive(res) {
    var Q = window.Domande;
    if (!Q || !DATA.chiave || !res.disease) return '';
    var lab = function (c) { return c.label; }, righe = [];
    var riga = function (k, testo) {
      return '<div class="anam"><p><strong>' + esc(testo) + '</strong></p><div class="opts">' + [['si', 'Sì'], ['no', 'No']].map(function (x) {
        return '<button type="button" data-k="' + k + '" data-v="' + x[0] + '"' + (anamnesi[k] === x[0] ? ' class="ok"' : '') + '>' + x[1] + '</button>';
      }).join('') + '</div></div>';
    };
    // risposte già date (coltura e segni): restano qui, si cambiano o si tolgono toccando di nuovo
    (DATA.chiave.coltura || []).forEach(function (q) { if (anamnesi['c_' + q.id]) righe.push(riga('c_' + q.id, q.domanda)); });
    DATA.chiave.segni.forEach(function (s) { if (anamnesi['k_' + s.id]) righe.push(riga('k_' + s.id, s.domanda)); });
    if (!res.crop && !(lastRes && lastRes.cropFoto) && res.plant) {
      var P = DATA.readers.plant.classes, dc = Q.domandaColtura(DATA.chiave.coltura, res.plant, P.map(lab), anamnesi, COLTURA_FOTO);
      if (dc) {
        var nomeDi = function (l) { var c = P.filter(function (x) { return x.label === l; })[0]; return c ? c.name : l; };
        righe.push(riga('c_' + dc.domanda.id, 'Coltura: ' + nomeDi(dc.tra[0]) + ' o ' + nomeDi(dc.tra[1]) + '? ' + dc.domanda.domanda));
      }
    }
    var DLab = DATA.readers.disease.classes.map(lab), segniC = segniChiave(res).map(function (x) { return x.s; }), dd = null;
    if (Q.secondaCausa(res.disease)) {
      dd = Q.domandaDecisiva(segniC, res.disease, DLab, anamnesi);
      if (dd) righe.push(riga('k_' + dd.segno.id, dd.segno.domanda));
    }
    if (res.riquadri && res.riquadri.length && Q.domandaRiquadri) {  // una parte della foto vede un altro segno della chiave
      var cr = colturaDi(res), riq = res.riquadri.map(function (r) { return { nome: r.nome, disease: cr ? cropMask(r.disease, cr) : r.disease }; });
      var dr = Q.domandaRiquadri(segniC.filter(function (s) { return !dd || s.id !== dd.segno.id; }), res.disease, riq, DLab, anamnesi, RIQUADRI.soglia);
      if (dr) {
        var cl = DATA.readers.disease.classes[DLab.indexOf(dr.classe)];
        righe.push(riga('k_' + dr.segno.id, 'Guardando da vicino una parte della foto (' + dr.riquadro + ') vedo segni di «' +
          (cl ? perColtura(cl, cr).name : dr.classe) + '». ' + dr.segno.domanda));
      }
      // insetti visti in una parte della foto (solo sulle colture indicate in insetti_riquadri: gli agrumi)
      var IR = DATA.chiave.insetti_riquadri;
      if (IR && Q.domandaInsettiRiquadri && res.pest && colturaPerInsettiRiquadri(res, IR)) {
        var gia = [dd && dd.segno.id, dr && dr.segno.id];
        var di = Q.domandaInsettiRiquadri(DATA.chiave.segni.filter(function (s) { return gia.indexOf(s.id) < 0; }), res.disease,
          res.riquadri, DLab, DATA.readers.pest.classes.map(function (c) { return c.label; }), IR, anamnesi);
        if (di) righe.push(riga('k_' + di.segno.id, 'Guardando da vicino una parte della foto (' + di.riquadro + ') il lettore degli insetti vede ' +
          di.gruppo + ' (' + pct(di.p) + '). ' + di.segno.domanda));
      }
    }
    if (!righe.length) return '';
    return '<div class="card domanda"><p><strong>' + (righe.length > 1 ? 'Poche domande decidono.' : 'Una domanda decide.') +
      '</strong> Guarda la pianta da vicino e rispondi solo se sei sicuro: la diagnosi si aggiorna subito.</p>' +
      righe.join('') + '</div>';
  }
  // la domanda sugli insetti dei riquadri vale per le colture indicate: quella scelta dall'utente (o dalle risposte)
  // o, se manca, il lettore della coltura le dà almeno la quota indicata (agrumi: 30%, sommando le specie)
  function colturaPerInsettiRiquadri(res, IR) {
    var cr = res.crop || (res.cropIndizi && res.cropIndizi.label);
    if (cr) return (IR.colture || []).indexOf(cr) >= 0;
    if (!res.plant) return false;
    var q = 0;
    DATA.readers.plant.classes.forEach(function (c, i) { if ((IR.colture || []).indexOf(c.label) >= 0) q += res.plant[i]; });
    return q >= (IR.quota_colture || 0.3);
  }
  function applicaChiave(res) {
    if (!DATA.chiave || !DATA.chiave.segni || !res.disease) return res;
    var out = Object.assign({}, res), D = DATA.readers.disease.classes, note = [], Q = window.Domande;
    var lab = function (c) { return c.label; };
    // domande sulla coltura (app/domande.js): solo se la coltura non è indicata dall'utente né sicura dalla foto
    if (Q && !res.crop && !res.cropFoto && res.plant && DATA.chiave.coltura) {
      var PL = DATA.readers.plant.classes.map(lab), ac = Q.applicaColtura(DATA.chiave.coltura, res.plant, PL, anamnesi);
      if (ac.note.length) {
        out.plant = ac.plant; out._colturaRisposta = true; note = note.concat(ac.note);
        var cf = decidiColtura(out);
        if (cf) out.disease = cropMask(out.disease, cf);
      }
    }
    var crop = colturaDi(out);
    // melata: insetti che la producono, visti dai lettori, rendono più probabile la fumaggine (regola da agronomo)
    if (Q && DATA.chiave.melata) {
      var am = Q.applicaMelata(DATA.chiave.melata, out.disease, D.map(lab), D.map(function (c) { return c.crops || []; }),
        out.pest, res.pest ? DATA.readers.pest.classes.map(lab) : [], crop);
      if (am.applicata) {
        out.disease = am.disease;
        var fi = D.findIndex(function (c) { return DATA.chiave.melata.classi.indexOf(c.label) >= 0; });
        if (fi >= 0 && top(out.disease, 2).some(function (x) { return x[1] === fi; }))
          note.push('i lettori vedono insetti che producono melata (cocciniglie molli, cotonello, aleurodidi o afidi, ' + pct(am.indizio) + '): sulla melata cresce la fumaggine, che diventa più probabile');
      }
    }
    // danno attribuito all'insetto giusto (mine serpentine sugli agrumi: minatrice degli agrumi)
    if (Q && DATA.chiave.trasferimenti) {
      var at = Q.applicaTrasferimenti(DATA.chiave.trasferimenti, out.disease, D.map(lab), out.pest,
        res.pest ? DATA.readers.pest.classes.map(lab) : [], crop);
      out.disease = at.disease;
      at.fatti.forEach(function (f) { if (f.quota >= 0.05 && f.nota) note.push(f.nota); });
    }
    var sani = D.map(function (c, i) { return c.cause === 'sano' ? i : -1; }).filter(function (i) { return i >= 0; });
    DATA.chiave.segni.forEach(function (s) {
      var r = anamnesi['k_' + s.id];
      if (r !== 'si' && r !== 'no') return;
      var ks = indiciDi('disease', s.classi);
      // tra le cause del segno, prima quelle compatibili con la coltura, poi la più probabile per il modello
      var comp = ks.filter(function (i) { var cc = D[i].crops; return !crop || !cc || !cc.length || cc.indexOf(crop) >= 0; });
      var pool = (comp.length ? comp : ks).slice().sort(function (a, b) { return out.disease[b] - out.disease[a]; });
      if (r === 'si' && pool.length) {
        out.disease = alzaClasse(out.disease, pool[0], 0.85);
        note.push('hai visto ' + s.breve + '. ' + s.nota);
      } else if (r === 'si' && out.pest) {  // il danno non è ancora tra le classi del modello: vale per l'insetto che lo fa
        var P = DATA.readers.pest.classes, osp = function (i) { return !crop || !P[i].ospiti || !P[i].ospiti.length || P[i].ospiti.indexOf(crop) >= 0 ? 1 : 0; };
        var ins = indiciDi('pest', s.insetti).sort(function (a, b) { return osp(b) - osp(a) || out.pest[b] - out.pest[a]; });
        if (ins.length) {
          out.pest = alzaClasse(out.pest, ins[0], 0.85);
          out.disease = abbassaClassi(out.disease, sani, 0.2);
          note.push('hai visto ' + s.breve + '. ' + s.nota);
        }
      } else if (r === 'no' && ks.length) {
        out.disease = abbassaClassi(out.disease, ks, 0.2);
        note.push('non c\'è ' + s.breve + ': ' + (ks.length > 1 ? 'le cause che lo producono sono meno probabili.' : D[ks[0]].name + ' è meno probabile.'));
      }
    });
    out._chiave = note;
    return out;
  }
  // classe generica con nome e scheda specifici per la coltura (es. Pseudomonas syringae sul kiwi = PSA)
  function perColtura(c, crop) {
    var pc = crop && c && c.per_coltura && c.per_coltura[crop];
    return pc ? Object.assign({}, c, { name: pc.name, card: pc.card || c.card }) : c;
  }

  function render(res, secs) {
    lastRes = res; lastSecs = secs;
    res = applicaChiave(res);  // risposte alla chiave dei sintomi (lastRes resta la risposta del modello)
    var organ = $('organ').value, h = '<section class="card"><h2>Risultato</h2>';
    var answers = {}, crop = res.crop, dset = null;
    // insetto riconosciuto con sicurezza (colonie, uova, forme giovanili, adulti): guida la diagnosi, perché il
    // lettore delle malattie non conosce gli insetti (cerca la malattia più simile, es. "mal bianco") e il
    // lettore della coltura sbaglia con foglie viste dal rovescio o coperte di insetti
    var tp = res.pest ? top(res.pest, 1)[0] : null, insettoSicuro = !!(tp && tp[0] >= 0.8);
    var ci = insettoSicuro ? DATA.readers.pest.classes[tp[1]] : null, dedotta = null;
    if (!insettoSicuro && res.pest) {  // più specie dello stesso gruppo (es. cocciniglie): sicuro il gruppo
      var gs = gruppoSicuro(res.pest);
      if (gs) { insettoSicuro = true; ci = gs.ci; tp = [gs.p, gs.i]; }
    }
    // acari e galligeni (eriofidi, erinosi, cecidomie) si riconoscono solo dai danni, che somigliano a malattie
    // (verifica sulle foto di prova: senza questa regola il 12% delle malattie vere veniva preso per insetto)
    if (anamnesi.insetti === 'si' && !insettoSicuro && res.pest) {  // l'utente vede insetti: vale la risposta più probabile
      var c00 = DATA.readers.pest.classes[tp[1]], gs2 = gruppoSicuro(res.pest);
      if (!c00.utile) { insettoSicuro = true; ci = gs2 ? gs2.ci : c00; if (gs2) tp = [gs2.p, gs2.i]; }
    }
    if (anamnesi.insetti === 'no') { insettoSicuro = false; ci = null; }
    var daVerificare = null;  // acaro o galligeno: ipotesi da controllare con la lente, non diagnosi
    if (insettoSicuro && !ci.gruppo && SOLO_DANNO.test(ci.name)) { daVerificare = { ci: ci, p: tp[0] }; insettoSicuro = false; ci = null; }
    // se il lettore delle malattie dà almeno il 30% a una malattia vera, l'insetto non la nasconde: due ipotesi
    // (il lettore degli insetti risponde sempre, anche senza insetti nella foto)
    var td1 = top(res.disease, 1)[0], dc1 = DATA.readers.disease.classes[td1[1]];
    // pianta sana per il lettore delle malattie (50% o più): l'insetto proposto non basta (il lettore degli
    // insetti risponde anche su foglie sane); resta da verificare con la lente
    var sanaPrima = dc1.cause === 'sano' && td1[0] >= THRESHOLD;
    if (insettoSicuro && sanaPrima && anamnesi.insetti !== 'si' && !ci.utile) { daVerificare = daVerificare || { ci: ci, p: tp[0] }; insettoSicuro = false; ci = null; }
    var conflitto = insettoSicuro && !ci.utile && anamnesi.insetti !== 'si' && td1[0] >= 0.3 && ['insetto', 'acaro', 'sano'].indexOf(dc1.cause) < 0;
    if (anamnesi.insetti === 'no') daVerificare = null;
    if (ci && !ci.ospiti && !ci.gruppo) ci = Object.assign({}, ci, { ospiti: ospitiDaNome(ci.name) });
    if (insettoSicuro && !conflitto && !ci.utile && !crop && ci.ospiti && ci.ospiti.length) dedotta = colturaDaInsetto(ci, res);
    // risposta incerta: quale altra foto della stessa pianta aiuterebbe di più (strategia "più foto"): l'elenco sta dentro
    // «Rendi la diagnosi più precisa»; i pulsanti per aggiungerle sono sotto l'esito
    var nfo0 = res.nFoto || 1, t20 = top(res.disease, 2), DC0 = DATA.readers.disease.classes, suggerimento = '', insettoDopo = conflitto ? false : insettoSicuro;
    if (nfo0 < MAX_FOTO && !insettoDopo && (td1[0] < 0.6 || t20[1][0] >= 0.25)) {
      var nomi2 = t20.map(function (x) { return (DC0[x[1]].name || '') + ' ' + (DC0[x[1]].label || ''); }).join(' ');
      var agrumiIns = DATA.chiave && DATA.chiave.insetti_riquadri && colturaPerInsettiRiquadri(res, DATA.chiave.insetti_riquadri) &&
        (dc1.cause === 'sano' || /fumaggine|sooty|insett|cocciniglia|afid|cotonello|aleurod|greasy|macchia grassa/i.test(nomi2));
      var scatti = scattiConsigliati(res, agrumiIns || anamnesi.insetti === 'si');
      var fra = t20.filter(function (x) { return x[0] >= 0.1; }).map(function (x) { return esc(DC0[x[1]].name || DC0[x[1]].label); });
      suggerimento = '<p><strong>Risposta incerta' + (nfo0 > 1 ? ' anche con ' + nfo0 + ' foto' : '') + '.</strong> ' +
        (fra.length > 1 ? 'Per decidere fra ' + fra.join(' e ') + ', aggiungi' : 'Aggiungi') + ' foto della stessa pianta:</p><ul class="scatti">' +
        scatti.map(function (x) { return '<li><strong>' + esc(x.cosa) + '</strong>' + (x.cerca ? ': ' + esc(x.cerca) : '') + '</li>'; }).join('') +
        '</ul><p class="muted">Inquadra la parte che riempie la foto, ben a fuoco, con luce naturale. Le foto si uniscono e la diagnosi diventa più sicura.</p>';
    } else if (nfo0 < MAX_FOTO && dc1.cause === 'sano' && !insettoDopo && DATA.chiave && DATA.chiave.insetti_riquadri &&
               colturaPerInsettiRiquadri(res, DATA.chiave.insetti_riquadri)) {
      // agrume sano nella foto intera: le colonie piccole di afidi e cocciniglie (poca melata, poca fumaggine) in una
      // foto dell'albero occupano pochi punti e sfuggono; da vicino il lettore degli insetti le vede
      suggerimento = '<p><strong>Sugli agrumi controlla anche da vicino.</strong> Colonie piccole di afidi o cocciniglie, con poca melata ' +
        'e poca fumaggine, in una foto della chioma si vedono appena. Se trovi foglie appiccicose, formiche che salgono o puntini scuri sui ' +
        'germogli, aggiungi una foto ravvicinata dei germogli, dei boccioli e del rovescio di una foglia.</p>';
    }
    h += ragionamento(res, { crop: crop, dedotta: dedotta, ci: ci, pIns: tp ? tp[0] : 0, insettoSicuro: insettoSicuro, conflitto: conflitto, daVerificare: daVerificare, suggerimento: suggerimento });
    if (!insettoSicuro || conflitto) h += pareriHtml(res) + domandeDecisive(res);
    if (conflitto) insettoSicuro = false;
    // i lettori, la causa e il collegamento coltura-malattia sono dettagli tecnici: in fondo, in un riquadro chiuso
    var hAlto = h; h = '';
    HEADS.forEach(function (hd) {
      var R = DATA.readers[hd], t = top(res[hd], 3), best = R.classes[t[0][1]];
      var ok = t[0][0] >= THRESHOLD;
      if (hd === 'plant' && dedotta && (dedotta.cambiata || !ok)) {  // la coltura proposta non ospita l'insetto
        answers.plant = dedotta.cls;
        h += '<div class="reader"><h3>Coltura: ' + esc(dedotta.nome) + (dedotta.gruppo ? ' (' + esc(dedotta.gruppo) + ')' : '') + '</h3><p>Dedotta dall\'insetto: ' + esc(ci.name) +
          ' vive solo su ' + esc(dedotta.ospitiNomi.join(', ')) + '. Il lettore della coltura ' + (dedotta.cambiata ? 'proponeva ' : 'era incerto: ') + esc(best.name) + ' (' + pct(t[0][0]) +
          (dedotta.cambiata ? '), ma sbaglia' : '); sbaglia facilmente') + ' con foglie viste dal rovescio, controluce o coperte di insetti. Se è un\'altra coltura, indicala nel ' + MENU_COLTURA + ' e ripeti l\'analisi.</p></div>';
        return;
      }
      if (hd === 'plant' && !crop && (res.cropDubbia || (res.cropIndizi && res.cropIndizi.malattia))) {  // la malattia smentisce la coltura vista
        var cx = res.cropIndizi || res.cropDubbia, giusta = res.cropIndizi ? R.classes.filter(function (c) { return c.label === cx.label; })[0] : null;
        answers.plant = giusta || null;
        h += '<div class="reader"><h3>Coltura: ' + (giusta ? 'probabilmente ' + esc(giusta.name) : 'da indicare') + '</h3><p>Il lettore della coltura propone ' + esc(best.name) + ' (' + pct(t[0][0]) + '), ma ' +
          esc(cx.da) + ' (' + pct(cx.pDa) + ') non la colpisce' + (giusta ? ' e colpisce ' + esc(giusta.name) : '') + '. Se è un\'altra coltura, indicala nel ' + MENU_COLTURA + ' e ripeti l\'analisi.</p></div>';
        return;
      }
      if (hd === 'disease' && insettoSicuro && !ci.utile) {
        answers.disease = { label: 'danno:insetto', name: 'Danno da insetto o acaro: ' + ci.name };
        h += '<div class="reader"><h3>Malattia o danno: danno da insetto o acaro</h3><p><strong>' + esc(ci.name) + '</strong>. Colonie, melata, fumaggine, ' +
          'ingiallimenti e deformazioni nella foto sono causati da questo parassita: non serve un trattamento contro malattie.</p>' +
          '<details><summary class="muted">Che cosa avrebbe detto il lettore delle malattie (non conosce gli insetti)</summary>';
        t.forEach(function (x) {
          var c = R.classes[x[1]];
          h += '<div class="cand"><div class="bar"><span style="width:' + (x[0] * 100).toFixed(1) + '%"></span><em>' + esc(c.name) + '</em></div><div class="p">' + pct(x[0]) + '</div></div>';
        });
        h += '</details></div>';
        return;
      }
      if (hd === 'plant' && crop) {  // coltura indicata dall'utente: il lettore resta come confronto
        var mine = R.classes.filter(function (c) { return c.label === crop; })[0];
        answers.plant = mine || null;
        var altra = best.label !== crop && t[0][0] >= COLTURA_FOTO;
        h += '<div class="reader"><h3>Coltura indicata da te: ' + esc(mine ? mine.name : crop) + '</h3><p class="muted">Il lettore della coltura direbbe: ' +
          esc(best.name) + ' (' + pct(t[0][0]) + '). Le malattie sono cercate solo tra quelle viste su questa coltura.</p>' +
          (altra ? '<p class="warn crit">La foto sembra ' + esc(best.name) + ', non ' + esc(mine ? mine.name : crop) + '.' +
            (colturaDaMemoria ? ' La coltura è quella ricordata dall\'ultima foto: se hai cambiato campo, cambiala e rifai l\'analisi.' : ' Controlla la coltura scelta.') + '</p>' : '') +
          '</div>';
        return;
      }
      if (hd === 'disease') best = perColtura(best, crop || (answers.plant && answers.plant.label));
      // organismo da quarantena assente in Europa: non lo si scrive come risposta del lettore né nel referto
      var assenteUE = hd === 'disease' && ok && best.reg != null && DATA.lab && /^A1/.test((DATA.lab.organismi_regolamentati[best.reg] || {}).lista_eppo || '');
      if (assenteUE) ok = false;
      answers[hd] = ok ? best : null;
      h += '<div class="reader"><h3>' + esc(READER_LABELS[hd]) + ': ' + esc(ok ? best.name : (assenteUE ? 'non determinabile' : 'non determinabile')) + '</h3>';
      if (assenteUE) h += '<p class="warn crit">Il lettore propone ' + esc(best.name) + ', un organismo da quarantena mai trovato in Italia né in Europa: prima vanno escluse le cause comuni con sintomi simili (vedi il ragionamento in alto).</p>';
      if (ok && hd === 'plant' && window.ColtureNuove && ColtureNuove.ePerNuova(best.label)) h += '<p class="muted">' + esc(ColtureNuove.nota(best.label)) + '</p>';
      else if (ok && hd !== 'deficiency') h += '<p>' + sureNote(hd, t[0][0], hd === 'disease' && crop) + '</p>';
      t.forEach(function (x) {
        var c = hd === 'disease' ? perColtura(R.classes[x[1]], crop || (answers.plant && answers.plant.label)) : R.classes[x[1]];
        h += '<div class="cand"><div class="bar"><span style="width:' + (x[0] * 100).toFixed(1) + '%"></span><em>' + esc(c.name) + '</em></div><div class="p">' + pct(x[0]) + '</div></div>';
      });
      var lev = (hd === 'disease' || hd === 'plant') ? hypLevel(hd, hd === 'disease' ? '99' : '95', hd === 'disease' && crop) : null;
      if (lev) {
        var set = hypSet(res[hd], lev);
        if (hd === 'disease') dset = set;
        var notaNuove = hd === 'plant' && window.ColtureNuove && set.some(function (x) { return ColtureNuove.ePerNuova(R.classes[x[1]].label); })
          ? '<p class="muted">Tra le ipotesi c\'è una coltura aggiunta dopo il modello: la percentuale qui sopra è misurata sulle colture del modello, non su quelle aggiunte.</p>' : '';
        h += hypHtml(set, function (i) { return hd === 'disease' ? perColtura(R.classes[i], crop || (answers.plant && answers.plant.label)).name : R.classes[i].name; }, lev, hd === 'disease' ? 99 : 95, 'Ipotesi', notaNuove);
      }
      var field = R.field && (R.field.plantdoc || R.field.inatag);
      var nNuoveR = hd === 'plant' && window.ColtureNuove && ColtureNuove.attivo() ? ColtureNuove.nuove().length : 0;  // misure del modello: valgono per le sue colture
      h += '<p class="muted">Affidabilità sul test' + (nNuoveR ? ' (colture del modello)' : '') + ': ' + pct(R.test_accuracy) + (R.test_note ? ' (' + esc(R.test_note) + ')' : '') + (field ? '; su foto di campo: ' + pct(field.accuracy) : '') + '.</p></div>';
    });
    var dannoInsetto = insettoSicuro && !ci.utile;
    var cz = dannoInsetto ? { html: '<div class="reader"><h3>Causa dei sintomi: ' + (/acar|ragnet|eriofid/i.test(ci.name) ? 'acaro' : 'insetto') + '</h3></div>', best: null, pests: 1, ids: [] } : causeBlock(res.disease);
    answers.cause = cz.best;
    h += cz.html;
    var cropUsata = crop || (answers.plant && answers.plant.label);
    var lk = dannoInsetto ? { html: '', open: true } : linkBlock(res, crop, answers.plant && answers.plant.label);
    var hTec = h; h = hAlto;
    // un solo punto di arrivo per «Prodotti e dosi»: il primo blocco di difesa (insetto, malattia o carenza)
    var ancoraDif = false, ancora = function (html) { if (!html || ancoraDif) return html; ancoraDif = true; return '<div id="dif-blocco">' + html + '</div>'; };
    if (insettoSicuro && crop) h += coerenzaOspiti(ci, res, crop);  // coltura indicata che non ospita l'insetto
    var pb = pestBlock(res.pest, (cz.pests || 0) >= 0.3 || lk.open || insettoSicuro || conflitto, cropUsata, dannoInsetto ? null : res.disease);
    h += insettoSicuro ? ancora(pb) : pb;
    if (lk.html) h += /Difesa contro/.test(lk.html) ? ancora(lk.html) : lk.html;  // dal danno all'insetto, con la difesa: contenuto principale
    if (res.pest) hTec += '<div class="reader"><p><button type="button" class="secondary" id="zone-pest">Cerca più insetti nella foto (analisi per zone)</button></p>' +
      '<p class="muted">Il lettore degli insetti dà una risposta per volta: con più parassiti nella stessa foto (es. aleurodidi e cocciniglie) l\'analisi per zone li cerca in ogni parte dell\'immagine.</p><div id="zone-out"></div></div>';
    // laboratorio: cause possibili, quante ipotesi, organismi regolamentati tra le malattie più probabili
    if (!dannoInsetto) {
      var l95 = hypLevel('disease', '95', crop), regs = regsIn('disease', (l95 ? hypSet(res.disease, l95) : top(res.disease, 1)).filter(function (x) { return x[0] >= 0.1; }));
      h += labBlock(cz.ids || [], dset ? dset.length : 1, regs);
    }
    var cropNow = crop || (answers.plant && answers.plant.label);
    if (cropNow && organ) h += woodNote(cropNow, organ);
    var td = top(res.disease, 1)[0], dc = DATA.readers.disease.classes[td[1]];
    if (!dannoInsetto && td[0] >= THRESHOLD && dc.cause !== 'sano') {
      var dd = difesaBlock('disease', dc.label, crop, answers.plant && answers.plant.label), lz = lezLink('disease', dc.label);
      h += dd ? ancora(lz + dd) : lz;  // «Prodotti e dosi» porta solo dove c'è davvero una difesa
    }
    if (answers.deficiency && !/nessun/i.test(answers.deficiency.label)) h += ancora(lezLink('deficiency', answers.deficiency.label) + carenzaBlock(answers.deficiency.label, answers.deficiency.name, dc.cause === 'nutrizionale'));
    h += '<details class="reader scheda"><summary><strong>Referto: scheda, sintomi e misure</strong></summary>' + referto(answers, organ) + '</details>';
    h += '<details class="reader tecnici"' + (/class="warn crit/.test(hTec) ? ' open' : '') + '><summary><strong>Dettagli tecnici: cosa legge ogni lettore</strong></summary>' + hTec + '</details>';
    // le azioni stanno sotto l'esito, in alto (il segnaposto lo ha lasciato ragionamento)
    // da confermare: l'azione principale è aggiungere una foto, i prodotti restano a un tocco
    h = h.replace(/<!--azioni:(\w+)-->/, function (m, tono) {
      var altra = tono === 'dubbio' && (res.nFoto || 1) < MAX_FOTO, prim = [], sec = [];
      if (altra) { prim.push('<button type="button" class="add-cam pieno">Scatta un\'altra foto</button>'); sec.push('<button type="button" class="secondary add-gal">Dalla galleria</button>'); }
      if (ancoraDif) (altra ? sec : prim).push('<button type="button" id="go-dif" class="' + (altra ? 'secondary' : 'pieno') + '">Prodotti e dosi</button>');
      if (tono === 'malato') sec.push('<button type="button" class="secondary" id="go-tank">Prepara la botte</button>');
      sec.push('<button type="button" class="secondary" id="condividi">Condividi</button>');
      // le azioni secondarie vanno a coppie: se sono dispari l'ultima occupa tutta la riga, senza celle vuote
      if (sec.length % 2) sec[sec.length - 1] = sec[sec.length - 1].replace('class="secondary', 'class="secondary larga');
      return '<div class="azioni">' + prim.join('') + sec.join('') + '</div><p class="muted" id="condividi-esito"></p>';
    });
    var unsure = HEADS.some(function (hd) { return !answers[hd]; });
    lastPred = {};
    HEADS.concat(lastRes.pest ? ['pest'] : []).forEach(function (hd) { lastPred[hd] = top(lastRes[hd], 3).map(function (x) { return { label: DATA.readers[hd].classes[x[1]].label, p: Math.round(x[0] * 1e4) / 1e4 }; }); });
    h += contribForm(unsure, answers);
    h += dalNomeHtml(res);
    h += scattoHtml();
    h += '<p class="muted">Analisi in ' + secs.toFixed(1) + ' s sul dispositivo. Strumento di supporto alla decisione: per virus, viroidi, batteri e nematodi serve la conferma di laboratorio.</p></section>';
    $('out').innerHTML = h;
    if (!anamnesi._risposta) $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if ($('zone-pest')) $('zone-pest').addEventListener('click', function () { zonePest(res.crop); });
    if ($('btn-secondo')) $('btn-secondo').addEventListener('click', scaricaSecondo);
    // aggiungere foto della stessa pianta: dalla fotocamera (una) o dalla galleria (anche più insieme)
    [].forEach.call(document.querySelectorAll('#out .add-cam, #out .add-gal'), function (b) {
      b.addEventListener('click', function () {
        aggiungiFoto = true;
        $('cam-status').textContent = 'Le foto che scegli ora si uniscono alle ' + serieFoto.length + ' già analizzate.';
        $(b.classList.contains('add-cam') ? 'file-cam' : 'file').click();
      });
    });
    var rifai = function (serie) { serieFoto = serie; ridisegna(lastSecs); };
    if ($('reset-foto')) $('reset-foto').addEventListener('click', function () { rifai(serieFoto.slice(-1)); });
    [].forEach.call(document.querySelectorAll('#out .togli-foto'), function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-i');
        rifai(serieFoto.filter(function (x, j) { return j !== i; }));
      });
    });
    [].forEach.call(document.querySelectorAll('#out .anam button[data-k]'), function (b) {
      b.addEventListener('click', function () {
        anamnesi[b.getAttribute('data-k')] = anamnesi[b.getAttribute('data-k')] === b.getAttribute('data-v') ? undefined : b.getAttribute('data-v');
        anamnesi._risposta = true; render(lastRes, lastSecs);
        var c = document.querySelector('#out .sintesi'); if (c) c.scrollIntoView({ block: 'start' });
      });
    });
    if ($('go-tank')) $('go-tank').addEventListener('click', function () { showTab('tank'); });
    if ($('go-dif')) $('go-dif').addEventListener('click', function () {
      var d = $('dif-blocco'), det = d && d.querySelector('details'); if (det) det.open = true;
      if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    // condividi: testo del ragionamento (senza le domande) da mandare al tecnico o al consulente
    $('condividi').addEventListener('click', function () {
      var box = document.querySelector('#out .sintesi'), righe = [], v = box && box.querySelector('.verdetto');
      // l'esito in alto, poi i passi del ragionamento (anche chiusi); conclusione e cosa fare sono già nell'esito
      var testoDi = function (el) { return (el.innerText || el.textContent).trim().replace(/\n+/g, '\n   '); };
      // i passi chiusi non hanno impaginazione: si apre il riquadro per un attimo, così gli elenchi vanno a capo
      var det = box && box.querySelector('details.ragion'), aperto = det && det.open;
      var dp = v && v.querySelector('details.v-perche'), apertoP = dp && dp.open;
      if (det) det.open = true;
      if (dp) dp.open = true;
      if (box) [].slice.call(box.querySelectorAll('ol.passi > li'), 0, -2).forEach(function (li, i) { righe.push((i + 1) + '. ' + testoDi(li)); });
      var corpo = v ? [].map.call(v.children, function (el) { return el.matches && el.matches('.azioni, #condividi-esito') ? '' : testoDi(el); }).filter(Boolean) : [];
      if (det) det.open = aperto;
      if (dp) dp.open = apertoP;
      var testo = 'Diagnosi PlantCare (' + new Date().toLocaleDateString('it-IT') + ')\n\n' + (v ? corpo.join('\n') + '\n\nCome ci arriva:\n' : '') + righe.join('\n') +
        '\n\nStrumento di supporto alla decisione: conferma con il tecnico; per virus, batteri e organismi regolamentati serve il laboratorio.';
      if (navigator.share) navigator.share({ title: 'Diagnosi PlantCare', text: testo }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(testo).then(function () { $('condividi-esito').textContent = 'Testo copiato: incollalo in un messaggio o in una mail.'; }, function () { $('condividi-esito').textContent = testo; });
      else $('condividi-esito').textContent = testo;
    });
    if ($('go-tank2')) $('go-tank2').addEventListener('click', function (ev) { ev.preventDefault(); showTab('tank'); });
    wireConsLinks($('out'));
    wireDosi($('out')); wireFasi($('out'));
    wireContrib();
  }

  // ------------------------------------------------------------------ contributi per migliorare la rete
  var PROVINCES = ['', 'Reggio Calabria', 'Catanzaro', 'Cosenza', 'Crotone', 'Vibo Valentia', 'Agrigento', 'Caltanissetta',
    'Catania', 'Enna', 'Messina', 'Palermo', 'Ragusa', 'Siracusa', 'Trapani', 'Altra provincia'];
  function selectOf(id, head, chosen) {
    var o = '<option value="">Non so</option>';
    DATA.readers[head].classes.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'it'); }).forEach(function (c) {
      o += '<option value="' + esc(c.label) + '"' + (chosen && chosen.label === c.label ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    });
    if (head === 'disease') o += '<option value="altro:non_in_elenco">Altro, non in elenco (scrivilo nelle note)</option>';
    return '<select id="' + id + '">' + o + '</select>';
  }
  function contribForm(unsure, answers) {
    var organ = $('organ').value;
    var org = '<option value="">Non indicato</option>' + DATA.organs.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === organ ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('');
    return '<details class="reader" id="cb"><summary><strong>' +
      (unsure ? 'Risposta incerta: aiuta a migliorare la rete' : 'Il risultato è sbagliato? Aiuta a migliorare la rete') + '</strong></summary>' +
      '<p class="muted">Indica la risposta corretta. La foto resta nel telefono finché non invii i contributi dalla scheda Info.</p>' +
      '<label>Coltura' + selectOf('cb-plant', 'plant', answers.plant) + '</label>' +
      '<label>Malattia o danno' + selectOf('cb-disease', 'disease', answers.disease) + '</label>' +
      '<label>Stato nutrizionale' + selectOf('cb-def', 'deficiency', answers.deficiency) + '</label>' +
      '<div class="row"><label>Organo<select id="cb-organ">' + org + '</select></label>' +
      '<label>Provincia<select id="cb-prov">' + PROVINCES.map(function (p) { return '<option>' + esc(p) + '</option>'; }).join('') + '</select></label></div>' +
      '<label>Diagnosi confermata da<select id="cb-src"><option value="visual_only">Solo osservazione</option><option value="expert">Agronomo o tecnico</option><option value="lab">Analisi di laboratorio</option></select></label>' +
      '<label>Note <span class="muted">(senza dati personali)</span><textarea id="cb-note" rows="2" maxlength="300"></textarea></label>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><input type="checkbox" id="cb-ok" style="width:auto;margin-top:4px"> <span class="muted">Ho il consenso del titolare del campo, la foto non contiene persone, targhe o dati personali, e accetto che sia usata per addestrare la rete.</span></label>' +
      '<p><button type="button" id="cb-save">Salva contributo</button></p><p class="muted" id="cb-status"></p></details>';
  }
  function wireContrib() {
    $('cb-save').addEventListener('click', function () {
      if (!$('cb-ok').checked) { $('cb-status').textContent = 'Serve il consenso per salvare il contributo.'; return; }
      if (!lastPhoto) { $('cb-status').textContent = 'Nessuna foto da salvare.'; return; }
      var item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), date: new Date().toISOString().slice(0, 10),
        photo: lastPhoto, predicted: lastPred,
        correct: { plant: $('cb-plant').value, disease: $('cb-disease').value, deficiency: $('cb-def').value },
        organ: $('cb-organ').value, province: $('cb-prov').value, diagnosis_source: $('cb-src').value, note: $('cb-note').value.trim() };
      dbPut(item).then(function () {
        $('cb-status').textContent = 'Contributo salvato. Invialo dalla scheda Info quando vuoi.'; $('cb-save').disabled = true; refreshCount();
      }).catch(function () { $('cb-status').textContent = 'Salvataggio non riuscito: memoria del browser non disponibile.'; });
    });
  }
  // archivio locale (IndexedDB)
  function db() {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open('plantcare', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('contributi', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); };
    });
  }
  function dbTx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, ko) {
        var tx = d.transaction('contributi', mode), st = tx.objectStore('contributi'), out = fn(st);
        tx.oncomplete = function () { ok(out && out.result !== undefined ? out.result : out); }; tx.onerror = function () { ko(tx.error); };
      });
    });
  }
  function dbPut(item) { return dbTx('readwrite', function (st) { return st.put(item); }); }
  function dbAll() { return dbTx('readonly', function (st) { return st.getAll(); }); }
  function dbClear() { return dbTx('readwrite', function (st) { return st.clear(); }); }
  function refreshCount() {
    return dbAll().then(function (all) { var el = $('cb-count'); if (el) el.textContent = String(all.length); return all; }).catch(function () { return []; });
  }
  function exportContrib() {
    refreshCount().then(function (all) {
      if (!all.length) { $('cb-export-status').textContent = 'Nessun contributo da inviare.'; return; }
      var payload = { schema: 'plantcare-contributi/1', app_model: 'readers_dinov2+efficientnet_b0', created: new Date().toISOString(), items: all };
      var name = 'plantcare-contributi-' + new Date().toISOString().slice(0, 10) + '.json';
      var file = new File([JSON.stringify(payload)], name, { type: 'application/json' });
      var done = function () { $('cb-export-status').textContent = all.length + ' contributi pronti. Dopo l\'invio puoi svuotare l\'elenco.'; $('cb-clear').hidden = false; };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Contributi PlantCare' }).then(done).catch(function () {});
      } else {
        var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); done();
      }
    });
  }

  function wireInfo() {
    if ($('ai-ripara')) {
      $('ai-ripara').addEventListener('click', function () { if (window.Guardia) Guardia.ripara(); else location.reload(); });
      var mostraRegistro = function () {  // si aggiorna ogni volta che si apre la sezione
        var reg = window.Guardia ? Guardia.elenco() : [];
        $('ai-registro').textContent = reg.length ? 'Ultimi problemi registrati: ' + reg.slice(-8).map(function (r) {
          return new Date(r.t).toLocaleString('it-IT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' ' + r.tipo + ': ' + r.msg + (r.dove ? ' (' + r.dove + ')' : '');
        }).join(' · ') : '';
        $('ai-registro-vuota').hidden = !reg.length;
      };
      $('info-aiuto').addEventListener('toggle', mostraRegistro);
      $('ai-registro-vuota').addEventListener('click', function () { Guardia.cancella(); mostraRegistro(); });
      mostraRegistro();
    }
    $('cb-export').addEventListener('click', exportContrib);
    $('cb-clear').addEventListener('click', function () {
      if (!confirm('Svuotare l\'elenco dei contributi già inviati?')) return;
      dbClear().then(function () { $('cb-clear').hidden = true; $('cb-export-status').textContent = 'Elenco svuotato.'; refreshCount(); });
    });
    refreshCount();
  }

  function referto(a, organ) {
    var s = '<div class="reader"><h3>Referto</h3>';
    if (a.plant) s += '<p><strong>Coltura:</strong> ' + esc(a.plant.name) + '</p>';
    var d = a.disease, card = d && d.card;
    if (d) s += '<p><strong>Malattia o danno:</strong> ' + esc(d.name) + (card && card.agent ? ' (<em>' + esc(card.agent) + '</em>)' : '') + '</p>';
    if (a.cause && a.cause.id !== 'sano') s += '<p><strong>Causa probabile dei sintomi:</strong> ' + esc(a.cause.name) + ' (' + pct(a.cause.p) + ')</p>';
    if (a.deficiency) s += '<p><strong>Stato nutrizionale:</strong> ' + esc(a.deficiency.name) + '</p>';
    if (card) {
      var k = card.knowledge;
      if (k && k.cause) s += '<p><strong>Causa:</strong> ' + esc(k.cause) + '</p>';
      if (k && k.vectors && k.vectors.length) s += '<p><strong>Provocata da:</strong> ' + esc(k.vectors.map(function (v) { return v.name; }).join(', ')) + '</p>';
      else if (card.pathogen_type && card.pathogen_type.id !== 'healthy') s += '<p><strong>Tipo di agente:</strong> ' + esc(card.pathogen_type.label) + '</p>';
      if (card.symptoms) s += '<p class="muted">Sintomi: ' + esc(card.symptoms) + '</p>';
      if (organ && card.organs && card.organs.length && card.pathogen_type.id !== 'healthy') {
        var ids = card.organs.map(function (o) { return o.id; });
        if (ids.indexOf(organ) < 0) s += '<div class="warn">Questa malattia è descritta su: ' + esc(card.organs.map(function (o) { return o.label; }).join(', ')) + '. Sull\'organo indicato la diagnosi è meno probabile.</div>';
        else if (card.organ_symptoms && card.organ_symptoms[organ]) s += '<p class="muted">Su questo organo: ' + esc(card.organ_symptoms[organ]) + '</p>';
      }
      if (k && k.management && k.management.length) {
        s += '<p><strong>Misure (' + (k.sources_verified ? 'fonti verificate' : 'fonti parziali') + '):</strong></p><ul>';
        k.management.forEach(function (m) { s += '<li>' + esc(m.text) + '</li>'; });
        s += '</ul>';
        if (k.sources && k.sources.length) s += '<p class="muted">Fonti: ' + k.sources.map(function (x) { return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>'; }).join(' · ') + '</p>';
      } else if (card.pathogen_type && card.pathogen_type.id === 'healthy') {
        s += '<p>Nessun intervento necessario.</p>';
      } else {
        s += '<p class="muted">Misure: da completare con il tecnico.</p>';
      }
      if (card.lab_note) s += '<div class="warn lab">' + esc(card.lab_note) + '</div>';
    }
    if (!a.plant || !a.disease) s += '<div class="warn">Per uno o più lettori la confidenza è insufficiente: serve una foto più nitida, ravvicinata e a fuoco.</div>';
    return s + '</div>';
  }

  // ------------------------------------------------------------------ fotocamera e file
  $('cam-start').addEventListener('click', function () {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then(function (st) {
        stream = st; var v = $('video');
        v.setAttribute('playsinline', ''); v.muted = true; v.srcObject = st; v.hidden = false;
        $('cam-stop').disabled = false;
        $('cam-status').textContent = 'Avvio della fotocamera…';
        // su iPhone e su alcuni Android il video non parte da solo: senza immagini lo scatto resterebbe vuoto
        var pronto = function () {
          if (!v.videoWidth) return;
          $('cam-shot').disabled = false;
          $('cam-status').textContent = 'Inquadra la parte colpita al centro e premi "Scatta e analizza".';
        };
        v.onloadedmetadata = pronto; v.onplaying = pronto;
        var p = v.play(); if (p && p.catch) p.catch(function () {});
        setTimeout(function () {
          if (stream === st && !v.videoWidth)
            $('cam-status').textContent = 'La fotocamera non manda immagini: usa "Scatta una foto".';
        }, 4000);
        ready.then(function () { return loadModel(true); }).catch(function () {});  // scarica il modello mentre si inquadra
      })
      .catch(function () { $('cam-status').textContent = 'Fotocamera non disponibile o permesso negato: usa "Scatta una foto" o "Scegli dalla galleria".'; });
  });
  $('cam-stop').addEventListener('click', function () {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; $('video').hidden = true; $('cam-shot').disabled = true; $('cam-stop').disabled = true; $('cam-status').textContent = '';
  });
  $('cam-shot').addEventListener('click', function () {
    var v = $('video'), w = v.videoWidth, h = v.videoHeight, c = document.createElement('canvas');
    if (!w || !h) {
      $('cam-status').textContent = 'La fotocamera non è ancora pronta: attendi un secondo o usa "Scatta una foto".';
      return;
    }
    c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
    // si spegne la fotocamera: la foto scattata resta sotto, con il quadrato da spostare
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; v.hidden = true; $('cam-shot').disabled = true; $('cam-stop').disabled = true;
    $('cam-status').textContent = 'Foto scattata: il risultato compare qui sotto.';
    showPicker(c, w, h, c.toDataURL('image/jpeg', 0.9));
    if (!aggiungiFoto) scatto = null;  // foto appena scattata: data di oggi, nessun GPS
    analyze(c, w, h);
  });
  // Una foto da 50 megapixel decodificata pesa 200 MB: con sei foto insieme il telefono finiva la memoria e la pagina si
  // chiudeva. Ogni foto si legge una alla volta e si tiene a 2048 px sul lato lungo (basta: il modello guarda 224 px).
  var LATO_FOTO = 2048, urlFoto = [];
  function caricaFoto(f) {  // { img, w, h, url, exif }: immagine ridotta e dati EXIF; null se il formato non si legge
    return new Promise(function (ok) {
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, LATO_FOTO / Math.max(w, h));
        leggiExif(f).then(function (e) {
          if (k === 1) { urlFoto.push(url); return ok({ img: img, w: w, h: h, url: url, exif: e }); }
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
          var cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, c.width, c.height);
          img.src = ''; URL.revokeObjectURL(url);  // la foto grande si lascia andare subito
          var fine = function (u) { urlFoto.push(u); ok({ img: c, w: c.width, h: c.height, url: u, exif: e }); };
          if (c.toBlob) c.toBlob(function (bl) { fine(bl ? URL.createObjectURL(bl) : c.toDataURL('image/jpeg', 0.9)); }, 'image/jpeg', 0.9);
          else fine(c.toDataURL('image/jpeg', 0.9));
        });
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }
  function fromFile(input) {
    var files = Array.prototype.slice.call(input.files || []);
    input.value = '';  // la stessa foto si può scegliere di nuovo
    if (!files.length) return;
    // più foto della stessa pianta scelte insieme: al più MAX_FOTO in tutto (con quelle già unite, se si aggiunge)
    var unisci = aggiungiFoto && serieFoto.length > 0, posto = MAX_FOTO - (unisci ? serieFoto.length : 0);
    if (posto < 1) { unisci = false; posto = MAX_FOTO; }
    var tolte = Math.max(0, files.length - posto);
    files = files.slice(0, posto);
    urlFoto.forEach(function (u) { if (u.indexOf('blob:') === 0) URL.revokeObjectURL(u); }); urlFoto = [];  // anteprime della scelta di prima
    var lette = [];
    files.reduce(function (pr, f) {  // una alla volta: mai più di una foto grande in memoria
      return pr.then(function () { return caricaFoto(f).then(function (x) { lette.push(x); }); });
    }, Promise.resolve()).then(function () {
      var foto = lette.filter(Boolean);
      var nota = (tolte ? 'Al più ' + MAX_FOTO + ' foto per pianta: ' + tolte + (tolte > 1 ? ' foto escluse. ' : ' foto esclusa. ') : '') +
        (foto.length < files.length ? 'Formato di ' + (files.length - foto.length) + ' foto non leggibile: prova a sceglierle in JPEG.' : '');
      $('cam-status').textContent = nota;
      if (!foto.length) return;
      if (foto.length === 1) {  // una foto: si può spostare il quadrato sulla parte colpita
        var x = foto[0];
        showPicker(x.img, x.w, x.h, x.url);
        if (!unisci) scatto = x.exif;  // le foto aggiunte alla stessa pianta tengono data e luogo della prima
        else if (!scatto) scatto = x.exif;
        aggiungiFoto = unisci;
        return analyze(x.img, x.w, x.h);
      }
      $('preview').innerHTML = '<p class="muted">' + foto.length + ' foto della stessa pianta: si analizzano una dopo l\'altra e si uniscono.</p>' +
        '<div class="miniature">' + foto.map(function (x, i) { return '<figure><img alt="Foto ' + (i + 1) + '" src="' + x.url + '"></figure>'; }).join('') + '</div>';
      if (!unisci) { scatto = null; serieFoto = []; }
      return foto.reduce(function (pr, x, i) {
        return pr.then(function () {
          if (!scatto) scatto = x.exif;
          aggiungiFoto = unisci || i > 0;
          return analyze(x.img, x.w, x.h, null, { i: i, n: foto.length, ultimo: i === foto.length - 1 });
        });
      }, Promise.resolve());
    });
  }
  // i pulsanti in alto iniziano una pianta nuova; per aggiungere foto alla stessa ci sono quelli sotto il risultato
  ['btn-cam', 'btn-gal'].forEach(function (id) { if ($(id)) $(id).addEventListener('click', function () { aggiungiFoto = false; }); });
  $('file').addEventListener('change', function () { fromFile($('file')); });
  $('file-cam').addEventListener('change', function () { fromFile($('file-cam')); });

  // ------------------------------------------------------------------ zona da analizzare
  // Con più foglie, sfondo o terreno nella foto il lettore sbaglia di più: l'utente sposta il
  // quadrato sulla parte colpita (trascinandolo) e lo rimpicciolisce con il cursore.
  var pick = null;
  function placeSquare() {
    var q = $('pick-sq'); if (!q || !pick) return;
    q.style.left = (pick.x / pick.w * 100) + '%'; q.style.top = (pick.y / pick.h * 100) + '%';
    q.style.width = (pick.s / pick.w * 100) + '%'; q.style.height = (pick.s / pick.h * 100) + '%';
  }
  function clampSquare() {
    pick.x = Math.min(Math.max(pick.x, 0), pick.w - pick.s);
    pick.y = Math.min(Math.max(pick.y, 0), pick.h - pick.s);
  }
  function showPicker(source, w, h, url) {
    var s = Math.min(w, h);
    pick = { source: source, w: w, h: h, s: s, x: (w - s) / 2, y: (h - s) / 2 };
    $('preview').innerHTML = '<div class="pick" id="pick" style="max-width:' + Math.round(400 * w / h) + 'px">' +
      '<img alt="Foto scelta" src="' + url + '"><div class="sq" id="pick-sq" role="presentation"></div></div>' +
      '<label class="muted" for="pick-size">Viene analizzata la zona nel quadrato. Con più foglie o sfondo, trascina il quadrato sulla parte colpita e rimpiccioliscilo:</label>' +
      '<input id="pick-size" type="range" min="15" max="100" value="100" aria-label="Dimensione del quadrato">' +
      '<div class="row"><button type="button" id="pick-go">Analizza la zona scelta</button></div>';
    placeSquare();
    var sq = $('pick-sq'), box = $('pick'), drag = null;
    sq.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, px: pick.x, py: pick.y }; sq.setPointerCapture(e.pointerId); e.preventDefault();
    });
    sq.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var k = pick.w / box.clientWidth;  // pixel dello schermo -> pixel della foto
      pick.x = drag.px + (e.clientX - drag.x) * k; pick.y = drag.py + (e.clientY - drag.y) * k;
      clampSquare(); placeSquare();
    });
    sq.addEventListener('pointerup', function () { drag = null; });
    sq.addEventListener('pointercancel', function () { drag = null; });
    $('pick-size').addEventListener('input', function () {
      var cx = pick.x + pick.s / 2, cy = pick.y + pick.s / 2;
      pick.s = Math.min(w, h) * $('pick-size').value / 100;
      pick.x = cx - pick.s / 2; pick.y = cy - pick.s / 2; clampSquare(); placeSquare();
    });
    $('pick-go').addEventListener('click', function () {
      analyze(pick.source, pick.w, pick.h, { x: pick.x, y: pick.y, s: pick.s });
    });
  }

  // ------------------------------------------------------------------ quiz
  var qCur = null, qItem = null, ultima = null, giro = null;
  function nameOf(head, label) {
    return classOf(head, label).name;
  }
  var SEEN_KEY = 'plantcare-quiz-viste';
  function quizSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function quizSeenSave(o) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(o)); } catch (e) { /* senza memoria si va avanti lo stesso */ } }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  $('q-new').addEventListener('click', function () { iniziaGiro(); });
  // giri da 10, ripasso a distanza (app/quiz_giri.js) e foto segnalate: tutto resta in questo telefono
  var RIP_KEY = 'plantcare-quiz-ripasso', SEGN_KEY = 'plantcare-quiz-segnalate', GIRI_KEY = 'plantcare-quiz-giri';
  function leggi(k, vuoto) { try { return JSON.parse(localStorage.getItem(k) || 'null') || vuoto; } catch (e) { return vuoto; } }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* senza memoria si va avanti */ } }
  function oggi() { return QuizGiri.giorno(new Date()); }
  function dataBreve(g) { var a = g.split('-'); return new Date(+a[0], +a[1] - 1, +a[2], 12).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }); }
  function chiaveQ(item) { return item.head + '|' + item.label; }
  // in cima: il ripasso di oggi (o quando torna il prossimo); in fondo: le foto segnalate
  function aggiornaQuiz() {
    var piano = leggi(RIP_KEY, {}), n = QuizGiri.scadute(piano, oggi()).length, prox = QuizGiri.prossimo(piano, oggi()), box = $('q-ripasso');
    box.innerHTML = n ? '<button type="button" class="secondary" id="q-ripasso-vai">Ripasso di oggi: ' + n + (n === 1 ? ' argomento' : ' argomenti') + '</button>'
      : prox ? '<p class="muted small">Prossimo ripasso: ' + esc(dataBreve(prox)) + '.</p>' : '';
    box.hidden = !box.innerHTML;
    if (n) $('q-ripasso-vai').addEventListener('click', function () { iniziaGiro(true); });
    var s = Object.keys(leggi(SEGN_KEY, {})).length, f = $('q-segnalate');
    f.hidden = !s;
    if (s) {
      f.innerHTML = 'Foto segnalate: ' + s + ' (non te le mostro più). <button type="button" class="link" id="q-copia">Copia l\'elenco</button> per mandarmelo: le tolgo dal quiz.';
      $('q-copia').addEventListener('click', function () {
        var testo = QuizGiri.elenco(leggi(SEGN_KEY, {}));
        var fallito = function () { f.innerHTML = 'Copia a mano questo elenco:<textarea rows="5" readonly>' + esc(testo) + '</textarea>'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(testo).then(function () { $('q-copia').textContent = 'Copiato ✓'; }, fallito);
        else fallito();
      });
    }
  }
  function iniziaGiro(soloRipasso, quante) {
    var chiavi = soloRipasso ? QuizGiri.scadute(leggi(RIP_KEY, {}), oggi()).slice(0, QuizGiri.DOMANDE) : null;
    giro = { n: chiavi ? chiavi.length : quante || QuizGiri.DOMANDE, ok: 0, tot: 0, errori: [], ripasso: chiavi, finito: false };
    $('q-new').textContent = 'Ricomincia il giro';
    $('tab-quiz').classList.add('in-giro');
    $('q-fine').hidden = true;
    nextQuestion();
  }
  // toccando una foto del quiz si apre grande (stesso velo delle lezioni); si chiude toccandola o con Esc
  function apriFoto(src, didascalia) {
    var v = document.createElement('div');
    v.className = 'lz-zoom q-grande'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Foto ingrandita');
    v.innerHTML = '<button type="button" class="lz-zoom-x" aria-label="Chiudi">&times;</button><img alt="" src="' + esc(src) + '">' +
      (didascalia ? '<div class="lz-zoom-c">' + didascalia + '</div>' : '');
    var tasto = function (e) { if (e.key === 'Escape') chiudi(); };
    var chiudi = function () { if (v.parentNode) v.parentNode.removeChild(v); document.removeEventListener('keydown', tasto); };
    v.addEventListener('click', chiudi); document.addEventListener('keydown', tasto);
    document.body.appendChild(v);
  }
  $('q-foto').addEventListener('click', function () { if ($('q-img').getAttribute('src')) apriFoto($('q-img').getAttribute('src'), ''); });
  // «Foto sbagliata?»: non torna più su questo telefono; se avevi già risposto, quella risposta non conta
  $('q-sbagliata').addEventListener('click', function () {
    var item = qItem; if (!item) return;
    var s = leggi(SEGN_KEY, {}); s[item.img] = chiaveQ(item); scrivi(SEGN_KEY, s);
    $('q-sbagliata').disabled = true;
    if (qCur) { qCur = null; aggiornaQuiz(); nextQuestion(); return; }
    if (ultima && giro) {
      giro.tot--; if (ultima.giusta) giro.ok--; else giro.errori.pop();
      scrivi(RIP_KEY, ultima.piano); quizErrorsSave(ultima.errori);
      ultima = null;
      $('q-score').textContent = testoPunti();
    }
    $('q-exp').innerHTML = '<div class="reader"><p><strong>Segnata.</strong> Non la rivedrai e questa risposta non conta.</p>' + avanti() + '</div>';
    collegaAvanti();
    aggiornaQuiz();
  });
  function testoPunti() { return giro && giro.tot ? 'In questo giro: ' + giro.ok + ' giust' + (giro.ok === 1 ? 'a' : 'e') + ' su ' + giro.tot : ''; }
  function avanti() {
    return '<p class="q-avanti"><button type="button" id="q-next">' + (giro && giro.tot >= giro.n ? 'Vedi il risultato' : 'Avanti') + ' &rarr;</button></p>';
  }
  function collegaAvanti() { if ($('q-next')) $('q-next').addEventListener('click', function () { nextQuestion(); }); }
  var N_RISPOSTE = 5, recenti = [];  // risposte per domanda; specie delle ultime domande (non tornano subito)
  // argomenti sbagliati: tornano più spesso finché non si risponde giusto (memoria nel telefono)
  var ERR_KEY = 'plantcare-quiz-errori';
  function quizErrors() { try { return JSON.parse(localStorage.getItem(ERR_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function quizErrorsSave(o) { try { localStorage.setItem(ERR_KEY, JSON.stringify(o)); } catch (e) { /* senza memoria si va avanti */ } }
  function pickWeighted(list, w) {
    var tot = list.reduce(function (a, x) { return a + w(x); }, 0), r = Math.random() * tot;
    for (var i = 0; i < list.length; i++) { r -= w(list[i]); if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  // Chiavi che rendono due classi la stessa risposta: stesso nome, stessa specie scientifica (es. "Rogna
  // dell'olivo (Pseudomonas savastanoi pv. savastanoi)" e "Rogna (Pseudomonas savastanoi)"), stessa voce della
  // tassonomia o alias nelle schede del quiz. Due così non devono comparire insieme tra le risposte.
  function chiaviEquivalenti(head, label) {
    var c = classOf(head, label), nome = nameOf(head, label), out = ['n:' + nome.toLowerCase()];
    var m = /\(([A-Z][a-z]+ [a-z]+)/.exec(nome) || /\(([A-Z][a-z]+ [a-z]+)/.exec(c.name || '');
    if (m) out.push('s:' + m[1].toLowerCase());
    if (/^inat:[a-z]+_[a-z]+$/.test(label)) out.push('s:' + label.slice(5).replace('_', ' '));
    if (c.taxonomy_id) out.push('t:' + c.taxonomy_id);
    var A = (DATA.quizTips || {}).alias || {};
    if (A[label]) out.push('a:' + A[label]);
    return out;
  }
  function nextQuestion() {
    if (!giro || giro.finito) { iniziaGiro(); return; }
    ready.then(function () {
      if (giro.tot >= giro.n) { mostraRisultato(); return; }
      var cat = $('q-cat').value;
      var corso = cat.indexOf('corso:') === 0 ? corsoDa(cat.slice(6)) : null;
      var segnalate = leggi(SEGN_KEY, {});
      var buone = DATA.quiz.filter(function (q) { return !segnalate[q.img]; });
      var seen = quizSeen(), errs = quizErrors(), review = false, item = null;
      if (giro.ripasso) {
        // il ripasso di oggi: un argomento per domanda, con una foto di quella classe (meglio se non ancora vista)
        while (!item && giro.tot < giro.n) {
          var k = giro.ripasso[giro.tot], lista = buone.filter(function (q) { return chiaveQ(q) === k; });
          if (!lista.length) { var piano = leggi(RIP_KEY, {}); delete piano[k]; scrivi(RIP_KEY, piano); giro.ripasso.splice(giro.tot, 1); giro.n--; continue; }
          var nuoveFoto = lista.filter(function (q) { return !seen[q.img]; });
          item = pickWeighted(nuoveFoto.length ? nuoveFoto : lista, function () { return 1; });
          review = true;
        }
        if (!item) { mostraRisultato(); return; }
      } else {
        var pool = buone.filter(function (q) {
          if (corso) return Corsi.contiene(corso, q);
          if (cat.indexOf('gruppo:') === 0) return Visita.nelGruppo(q, cat.slice(7));
          if (cat === 'organ') return q.organ && q.organ !== 'leaf';
          if (cat === 'cal') return q.cal || q.sud;
          return cat === 'any' || q.head === cat;
        });
        if (!pool.length) { $('q-text').textContent = 'Nessuna foto per questa categoria.'; $('q-box').hidden = false; return; }
        // foto non ancora viste per prime; quando sono finite si ricomincia
        var fresh = pool.filter(function (q) { return !seen[q.img]; });
        if (!fresh.length) { pool.forEach(function (q) { delete seen[q.img]; }); fresh = pool; }
        // 4 domande su 10 di ripasso se ci sono errori; delle altre, 7 su 10 su colture, malattie e insetti tipici del
        // Sud e della Calabria, 2 su 10 su quelli del Disciplinare calabrese, 1 su 10 sul resto. Dentro ogni gruppo si
        // sceglie prima la specie e poi la foto, così compaiono tutte le specie e non solo quelle con più foto.
        var wrong = pool.filter(function (q) { return errs[chiaveQ(q)]; });
        if (wrong.length && Math.random() < 0.4) {
          var wf = wrong.filter(function (q) { return !seen[q.img]; });
          item = pickWeighted(wf.length ? wf : wrong, function (q) { return errs[chiaveQ(q)]; });
          review = true;
        } else {
          var tiers = [fresh.filter(function (q) { return q.sud; }), fresh.filter(function (q) { return q.cal && !q.sud; }),
                       fresh.filter(function (q) { return !q.cal && !q.sud; })];
          var probs = [0.7, 0.2, 0.1], r = Math.random(), src = null;
          for (var t = 0; t < 3; t++) { if (tiers[t].length && r < probs[t]) { src = tiers[t]; break; } r -= probs[t]; }
          if (!src) src = tiers.filter(function (x) { return x.length; })[0];
          var byClass = {};
          src.forEach(function (q) { (byClass[chiaveQ(q)] = byClass[chiaveQ(q)] || []).push(q); });
          // le specie delle ultime domande non tornano subito, così le foto cambiano di più
          var keys = Object.keys(byClass), nuove = keys.filter(function (k) { return recenti.indexOf(k) < 0; });
          if (nuove.length) keys = nuove;
          var list = byClass[keys[Math.floor(Math.random() * keys.length)]];
          // dentro la specie, più spesso le foto difficili: quelle su cui anche il modello esita (d alto)
          item = pickWeighted(list, function (q) { return 0.4 + (q.d != null ? q.d : 0.3); });
        }
      }
      recenti.push(chiaveQ(item)); if (recenti.length > 15) recenti.shift();
      seen[item.img] = 1; quizSeenSave(seen);
      var labels = {};
      DATA.quiz.forEach(function (q) { if (q.head === item.head) labels[q.label] = q.plant; });
      var others = Object.keys(labels).filter(function (l) { return l !== item.label; });
      if (item.head === 'disease' || item.head === 'pest') {
        var same = others.filter(function (l) { return labels[l] === item.plant; });
        if (same.length >= 3) others = same;
      }
      // risposte sbagliate: prima 3 tra quelle che si confondono di più con la giusta (dal controllo del modello sulle
      // foto del quiz, configs/quiz_verifica.json), poi a caso tra le altre della stessa coltura
      var simili = (((DATA.quizTips || {}).simili || {})[chiaveQ(item)] || []).filter(function (l) { return l in labels && l !== item.label; });
      var opts = [item.label], usate = {};
      chiaviEquivalenti(item.head, item.label).forEach(function (k) { usate[k] = true; });
      var nSimili = 0;
      simili.concat(shuffle(others)).forEach(function (l, i) {
        var ks = chiaviEquivalenti(item.head, l), simile = i < simili.length;
        if (simile && nSimili >= 3) return;
        if (opts.length < N_RISPOSTE && opts.indexOf(l) < 0 && !ks.some(function (k) { return usate[k]; })) {
          opts.push(l); ks.forEach(function (k) { usate[k] = true; }); if (simile) nSimili++;
        }
      });
      if (opts.length < 4) { $('q-text').textContent = 'Classi insufficienti: scegli un\'altra categoria.'; return; }
      qCur = { item: item, opts: shuffle(opts) }; qItem = item; ultima = null;
      var questions = { plant: 'Quale coltura è?', disease: 'Quale malattia o danno si vede?', deficiency: 'Che disturbo nutrizionale si vede?', pest: 'Quale insetto o acaro è?' };
      var organ = item.organ && DATA.organs.filter(function (o) { return o.id === item.organ; })[0];
      $('q-passo').textContent = (giro.ripasso ? 'Ripasso di oggi · ' : '') + 'Domanda ' + (giro.tot + 1) + ' di ' + giro.n;
      $('q-score').textContent = testoPunti();
      $('q-text').textContent = (review && !giro.ripasso ? 'Ripasso, l\'ultima volta qui hai sbagliato. ' : '') + (item.danno ? 'Di quale insetto o acaro è questo danno?' : questions[item.head]) + (organ ? ' (parte della pianta: ' + organ.label.toLowerCase() + ')' : '');
      $('q-img').src = 'app/quiz/' + item.img;
      $('q-credit').innerHTML = 'Foto: ' + esc(item.credit) + (item.obs ? ' (<a href="' + esc(item.obs) + '" target="_blank" rel="noopener">fonte</a>)' : '');
      $('q-sbagliata').disabled = false;
      $('q-exp').innerHTML = '';
      var box = $('q-opts'); box.innerHTML = '';
      qCur.opts.forEach(function (l) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = nameOf(item.head, l);
        b.addEventListener('click', function () { answer(l, b); });
        box.appendChild(b);
      });
      $('q-box').hidden = false;
      $('q-box').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  // una foto d'esempio di una classe, per il confronto: tipica (il modello non esita) e della stessa coltura
  function fotoEsempio(head, label, plant) {
    var segnalate = leggi(SEGN_KEY, {});
    var l = DATA.quiz.filter(function (q) { return q.head === head && q.label === label && !segnalate[q.img]; });
    var stessa = l.filter(function (q) { return q.plant === plant; });
    return (stessa.length ? stessa : l).sort(function (a, b) { return (a.d != null ? a.d : 0.3) - (b.d != null ? b.d : 0.3); })[0] || null;
  }
  function confronto(item, scelta) {
    var es = fotoEsempio(item.head, scelta, item.plant);
    if (!es) return '';
    var fig = function (img, classe, testo) { return '<figure><button type="button" class="q-zoom" data-src="app/quiz/' + esc(img) + '"><img alt="" src="app/quiz/' + esc(img) + '"></button><figcaption><span class="' + classe + '">' + testo + '</span></figcaption></figure>'; };
    return '<div class="q-confronto">' + fig(es.img, 'q-ko', 'La tua: ' + esc(nameOf(item.head, scelta))) +
      fig(item.img, 'q-ok', 'Era: ' + esc(nameOf(item.head, item.label))) + '</div>';
  }
  function videoLezione(item) {
    var l = DATA.lezioni && DATA.lezioni.per_classe && DATA.lezioni.per_classe[chiaveQ(item)];
    return l && l.length ? '<a href="#" class="go-lez q-video" data-lz="' + esc(l[0]) + '">▶ Guarda la video-lezione</a>' : '';
  }
  function mostraRisultato() {
    giro.finito = true; qCur = null; qItem = null;
    $('q-box').hidden = true; $('q-score').textContent = '';
    var storia = leggi(GIRI_KEY, []);
    if (giro.tot) { storia = QuizGiri.registraGiro(storia, giro.ok, giro.tot, oggi()); scrivi(GIRI_KEY, storia); }
    var h = '<div class="q-risultato"><p class="q-voto">' + giro.ok + ' su ' + giro.tot + '</p><p>' +
      (!giro.tot ? 'Niente da ripassare.' : !giro.errori.length ? 'Tutte giuste!' : 'Gli errori tornano nel «Ripasso di oggi»: domani, poi dopo 3 e 7 giorni.') + '</p>';
    if (giro.errori.length) h += '<ul class="q-errori">' + giro.errori.map(function (e) {
      return '<li><button type="button" class="q-zoom" data-src="app/quiz/' + esc(e.item.img) + '"><img alt="" src="app/quiz/' + esc(e.item.img) + '"></button><div><strong>' + esc(nameOf(e.item.head, e.item.label)) + '</strong><br><span class="muted">hai scelto ' + esc(nameOf(e.item.head, e.scelta)) + '</span><br>' + videoLezione(e.item) + '</div></li>';
    }).join('') + '</ul>';
    if (storia.length > 1) h += '<p class="muted small">Ultimi giri: ' + storia.slice(-6).map(function (g) { return g[1] + '/' + g[2]; }).join(' · ') + '</p>';
    h += '<div class="row"><button type="button" id="q-rifai">Nuovo giro</button></div></div>';
    $('q-fine').innerHTML = h; $('q-fine').hidden = false;
    $('q-new').textContent = 'Inizia un giro di 10';
    $('tab-quiz').classList.remove('in-giro');
    $('q-rifai').addEventListener('click', function () { iniziaGiro(); });
    collegaZoom($('q-fine'));
    aggiornaQuiz();
    $('q-fine').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function collegaZoom(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.q-zoom'), function (b) {
      b.addEventListener('click', function () { apriFoto(b.getAttribute('data-src'), ''); });
    });
  }

  // Scheda in sintesi dopo la risposta (malattie e insetti): cos'è, gruppo, colture, causa, se serve il
  // laboratorio, se è regolamentato, dove compare nelle norme di difesa della Calabria. Solo dati con fonte.
  function quizSummary(item) {
    var c = classOf(item.head, item.label), s = item.sum || {}, lines = [], cn = DATA.causes || {};
    var kindOf = function (cl) { return cl === 'Insecta' ? 'insetto' : cl === 'Arachnida' ? 'acaro' : null; };
    if (s.name) lines.push('<em>' + esc(s.name) + '</em>' + (s.ordine ? ', ordine ' + esc(s.ordine) : '') + (s.famiglia ? ', famiglia ' + esc(s.famiglia) : '') +
      (kindOf(s.classe) ? ' (' + kindOf(s.classe) + ')' : '') + '.');
    var cause = s.causa || c.cause;
    if (cause && cn[cause] && cause !== 'non_specificato') lines.push('Causa: ' + esc(cn[cause]).toLowerCase() + '.');
    if (c.card && c.card.agent) lines.push('Agente: <em>' + esc(c.card.agent) + '</em>.');
    if (c.crops && c.crops.length) {
      var pn = c.crops.map(function (k) { var p = DATA.readers.plant.classes.filter(function (x) { return x.label === k; })[0]; return p ? p.name : null; }).filter(Boolean);
      if (pn.length) lines.push('Colture su cui l\'abbiamo in foto: ' + esc(pn.slice(0, 6).join(', ')) + '.');
    }
    if (c.group && item.head === 'pest' && !s.name) lines.push('Insetto dannoso di ' + esc(c.group) + ' nel dataset IP102.');
    if (c.card && c.card.organs && c.card.organs.length) lines.push('Organi colpiti: ' + esc(c.card.organs.map(function (o) { return o.label; }).join(', ')) + '.');
    var A = DATA.lab && DATA.lab.analisi_per_causa[cause];
    if (A && A.quando === 'sempre') lines.push('Conferma: ' + esc(A.testo));
    if (c.reg != null && DATA.lab) { var o = DATA.lab.organismi_regolamentati[c.reg]; lines.push('<strong>' + esc(o.ue) + '</strong> (EPPO: ' + esc(o.lista_eppo) + ').'); }

    return lines.length ? '<div class="hyp"><p><strong>In sintesi:</strong></p><p class="muted">' + lines.join('<br>') + '</p></div>' : '';
  }
  // Scheda del quiz dopo la risposta: descrizione, generazioni, cosa guardare subito, come si distingue,
  // in Calabria, lotta (configs/schede_quiz.yaml; prodotti e criteri dal Disciplinare della Calabria).
  // Prodotti Gowan con una sostanza della riga del Disciplinare e un uso registrato su quella coltura (catalogo).
  function gowanPerRiga(r) {
    var cat = DATA.cat; if (!cat) return [];
    var norm = function (x) { return String(x || '').toLowerCase().replace(/[^a-z]/g, ''); };
    var chiave = function (n) { var k = norm(String(n).split('(')[0]); return /thuringiensis/.test(k) ? 'thuringiensis' : k.length > 8 ? k.slice(-8) : k; };
    var colt = {}; cat.colture.forEach(function (c, i) { if ((c.sezioni || []).indexOf(r.coltura) >= 0) colt[i] = 1; });
    var reg = {}; cat.usi.forEach(function (u) { if (colt[u.c]) reg[u.p] = 1; });
    var sost = r.sostanze.map(function (x) { return norm(x.s); }), out = [];
    cat.prodotti.forEach(function (p, i) {
      if (!reg[i] || !p.sostanze) return;
      var hit = p.sostanze.filter(function (x) { var k = chiave(x.nome); return k.length >= 4 && sost.some(function (t) { return t.indexOf(k) >= 0; }); })[0];
      if (hit) out.push({ nome: p.nome, pagina: p.pagina, sostanza: hit.nome.split('(')[0].trim() });
    });
    return out;
  }
  // Agrofarmaci di altri fornitori (Mormino) con una sostanza della riga del Disciplinare e la coltura nella scheda
  function altriPerRiga(r) {
    var F = (DATA.quizTips || {}).fornitori; if (!F) return [];
    var sost = r.sostanze.map(function (x) { return x.s.toLowerCase(); }).join(' | '), col = r.coltura.toUpperCase(), out = [];
    (F.agrofarmaci || []).forEach(function (a) {
      if (!a.sostanze.some(function (k) { return sost.indexOf(k === 'rame' ? 'ram' : k) >= 0; })) return;
      var dose = null;
      Object.keys(a.dosi || {}).forEach(function (g) { if (!dose && new RegExp(F.gruppi_colture[g] || g).test(col)) dose = a.dosi[g]; });
      if (dose) out.push({ nome: a.nome, pagina: a.pagina, fornitore: F.fonti[a.fornitore].nome, sostanza: a.sostanze.join(' + '), dose: dose });
    });
    return out;
  }
  function concimiPer(label) {
    var F = (DATA.quizTips || {}).fornitori;
    return F && F.concimi && F.concimi[label] ? F.concimi[label].map(function (c) { return Object.assign({ fonte: F.fonti[c.fornitore].nome }, c); }) : [];
  }
  function schedaQuiz(item) {
    var T = DATA.quizTips || {}, sc = (T.schede || {})[item.label] || {}, c = classOf(item.head, item.label), sez = [];
    var add = function (tit, testo) { if (testo) sez.push('<p><strong>' + tit + ':</strong> ' + testo + '</p>'); };
    var card = c.card || {};
    add('Descrizione', esc(sc.descrizione || (card.knowledge && card.knowledge.cause) || ''));
    var DANNO = { fungo: 'macchie, muffe e marciumi riducono le foglie che fanno fotosintesi e rovinano i frutti: meno resa e qualità.',
      batterio: 'macchie, cancri e disseccamenti di foglie, rami e frutti; si diffonde con acqua, ferite e attrezzi.',
      virus: 'piante nane e deformate, frutti piccoli o macchiati; non si cura: la pianta infetta resta infetta.',
      insetto: 'sottrae linfa o mangia foglie, frutti e germogli; alcuni producono melata e fumaggine o trasmettono virus.',
      acaro: 'le punture svuotano le cellule: foglie decolorate che seccano, frutti macchiati.' };
    var kind = item.head === 'pest' ? (/acar|ragnet|eriofi/i.test(c.name || '') ? 'acaro' : 'insetto') : c.cause;
    add('Perché è dannoso', esc(sc.danno || (DANNO[kind] ? 'In generale, ' + DANNO[kind] : '')));
    if (item.head === 'pest') add('Generazioni', esc(sc.generazioni || ''));
    var defTip = item.head === 'deficiency' ? (T.deficiencies || {})[item.label] : '';
    add('Cosa guardare subito', esc(sc.guarda || card.symptoms || defTip || ''));
    var dist = (sc.simili || []).map(esc);
    (T.pairs || []).forEach(function (p) {
      var i = p.labels.indexOf(item.label);
      if (i >= 0) { var o = classOf(item.head, p.labels[1 - i]); dist.push('con ' + esc(o.name) + ': ' + esc(p.tip)); }
    });
    if (dist.length) sez.push('<p><strong>Come si distingue:</strong></p><ul><li>' + dist.slice(0, 4).join('</li><li>') + '</li></ul>');
    add('In Calabria', esc(sc.calabria || ''));
    // lotta: principi dalla scheda, poi criteri e sostanze del Disciplinare (o lo schema delle carenze)
    var lotta = [];
    if (sc.lotta) lotta.push(esc(sc.lotta));
    var D = DATA.difesa, e = D && D.classi[item.head + '|' + item.label], viste = {}, gowan = {}, altri = {};
    if (e) Object.keys(e).forEach(function (k) {
      e[k].r.forEach(function (i) {
        if (viste[i] || Object.keys(viste).length >= 2) return; viste[i] = 1;
        var r = D.righe[i], ord = { biologico: 0, naturale: 1, sintesi: 2 };
        var sost = r.sostanze.filter(function (x) { return !/:$|^dispositivi/i.test(x.s); }).slice().sort(function (a, b) { return ord[a.t] - ord[b.t]; })
          .map(function (x) { return x.s.replace(/[()]/g, '').trim() + (x.t === 'sintesi' ? '' : ' (' + x.t + ')'); });
        var crit = (r.criteri || '').replace(/\s+/g, ' ');
        lotta.push('<em>Disciplinare Calabria, ' + esc(r.coltura.charAt(0) + r.coltura.slice(1).toLowerCase()) + '</em>: ' +
          esc(crit) + (sost.length ? ' Sostanze ammesse: ' + esc(sost.slice(0, 10).join(', ')) + '.' : ''));
        gowanPerRiga(r).forEach(function (g) { if (!gowan[g.nome]) gowan[g.nome] = g; });
        altriPerRiga(r).forEach(function (g) { if (!altri[g.nome]) altri[g.nome] = g; });
      });
    });
    var gl = Object.keys(gowan).map(function (k) { return gowan[k]; });
    if (gl.length) lotta.push('<strong>Prodotti Gowan utili</strong> (registrati sulla coltura, con una sostanza ammessa dal Disciplinare): ' +
      gl.slice(0, 6).map(function (g) { return '<a href="' + esc(g.pagina) + '" target="_blank" rel="noopener">' + esc(g.nome) + '</a> (' + esc(g.sostanza) + ')'; }).join(', ') +
      '. Controlla in etichetta che l\'avversità sia indicata, la dose e l\'intervallo di sicurezza; la scheda Consigli li ordina per fase.');
    var al = Object.keys(altri).map(function (k) { return altri[k]; });
    if (al.length) lotta.push('<strong>Altri prodotti (Mormino)</strong> con una sostanza ammessa e la coltura in etichetta: ' +
      al.slice(0, 5).map(function (g) { return '<a href="' + esc(g.pagina) + '" target="_blank" rel="noopener">' + esc(g.nome) + '</a> (' + esc(g.sostanza) + ', ' + esc(g.dose) + ' indicativi)'; }).join(', ') +
      '. Verifica in etichetta avversità e dose.');
    var cz = item.head === 'deficiency' ? concimiPer(item.label) : [];
    if (cz.length) lotta.push('<strong>Concimi utili</strong> (Mormino, AIFAR): ' +
      cz.map(function (c) { return '<a href="' + esc(c.pagina) + '" target="_blank" rel="noopener">' + esc(c.nome) + '</a> (' + esc(c.fonte) + ': ' + esc(c.contenuto) + ')'; }).join('; ') +
      '. Dose secondo l\'etichetta e il piano di concimazione basato sulle analisi.');
    var K = item.head === 'deficiency' && DATA.carenze && DATA.carenze[item.label];
    if (K && !sc.lotta) lotta.push(esc(K.forma) + '.');
    if (lotta.length) sez.push('<p><strong>Lotta:</strong></p><ul><li>' + lotta.join('</li><li>') + '</li></ul>');
    else if (item.head !== 'deficiency') sez.push('<p class="muted">Lotta: non compare nelle norme di difesa della Calabria; vedi la scheda Consigli o il bollettino fitosanitario.</p>');
    if (!sez.length) return '';
    return '<div class="hyp"><p><strong>Scheda</strong></p>' + sez.join('') +
      '<p class="muted">Indicazioni di massima: per i trattamenti valgono il bollettino fitosanitario e l\'etichetta del prodotto.</p></div>';
  }
  // classe del lettore se presente, altrimenti dati della foto del quiz (es. insetti IP102)
  function classOf(head, label) {
    var R = DATA.readers[head], c = R && R.classes.filter(function (x) { return x.label === label; })[0];
    if (c) return c;
    var q = DATA.quiz.filter(function (x) { return x.head === head && x.label === label; })[0];
    return q ? { label: label, name: q.name || label, group: q.plant } : { label: label, name: label };
  }
  function symptomsOf(c) {
    var card = c.card;
    return card ? (card.symptoms || (card.knowledge && card.knowledge.cause) || '') : '';
  }
  // Perché la risposta scelta è sbagliata: differenza specifica se nota, altrimenti sintomi e causa a confronto.
  function explainWrong(head, label, choice) {
    var T = DATA.quizTips || {}, good = classOf(head, label), bad = classOf(head, choice), h = '<p><strong>Perché no:</strong> ';
    if (head === 'plant') {
      h += 'la foto mostra ' + esc(good.name) + (good.family ? ' (famiglia ' + esc(good.family) + ')' : '') + ', non ' + esc(bad.name) +
        (bad.family ? ' (famiglia ' + esc(bad.family) + ')' : '') + '.';
      if (good.family && bad.family && good.family === bad.family) h += ' Sono della stessa famiglia: guarda la forma e il margine della foglia, la nervatura e il portamento.';
      return h + '</p>';
    }
    if (head === 'pest') {
      h += 'hai scelto ' + esc(bad.name) + ', ma è ' + esc(good.name) + '.</p>';
      if (good.group && bad.group && good.group !== bad.group) h += '<p class="muted">' + esc(good.name) + ' è un fitofago tipico di ' + esc(good.group) + '; ' + esc(bad.name) + ' invece di ' + esc(bad.group) + '.</p>';
      else if (good.group) h += '<p class="muted">Sono entrambi fitofagi di ' + esc(good.group) + ': confronta forma del corpo, colore, ali, antenne e zampe, e lo stadio (larva, ninfa o adulto).</p>';
      return h;
    }
    if (head === 'deficiency') {
      var d = T.deficiencies || {};
      h += 'hai scelto ' + esc(bad.name) + ', ma è ' + esc(good.name) + '.</p>';
      if (d[label]) h += '<p class="muted">' + esc(d[label]) + '</p>';
      if (d[choice]) h += '<p class="muted">Invece: ' + esc(d[choice]) + '</p>';
      return h;
    }
    h += 'hai scelto ' + esc(bad.name) + ', ma è ' + esc(good.name) + '.</p>';
    var pair = (T.pairs || []).filter(function (p) { return p.labels.indexOf(label) >= 0 && p.labels.indexOf(choice) >= 0; })[0];
    if (pair) h += '<p><strong>Come distinguerle:</strong> ' + esc(pair.tip) + '</p>' + (pair.fonte ? '<p class="muted">Fonte: ' + esc(pair.fonte) + '.</p>' : '');
    var cn = DATA.causes || {};
    if (bad.cause === 'sano') {
      h += '<p><strong>La pianta non è sana.</strong> ' + esc((T.cause_tips || {})[good.cause] || 'Guarda macchie, ingiallimenti, deformazioni e appassimenti.') + '</p>';
    } else if (good.cause === 'sano') {
      h += '<p><strong>La pianta è sana:</strong> non ci sono macchie, muffe, fori, ingiallimenti o deformazioni. Piccole differenze di colore o riflessi della luce non sono sintomi.</p>';
    } else if (good.cause && bad.cause && good.cause !== bad.cause && good.cause !== 'non_specificato' && bad.cause !== 'non_specificato') {
      h += '<p><strong>La causa è diversa:</strong> ' + esc(cn[good.cause] || good.cause) + ', non ' + esc(cn[bad.cause] || bad.cause) + '.</p>';
      var ct = (T.cause_tips || {})[good.cause];
      if (ct) h += '<p class="muted">' + esc(ct) + '</p>';
    } else if (good.cause && good.cause !== 'non_specificato') {
      h += '<p><strong>Causa:</strong> ' + esc(cn[good.cause] || good.cause) + '.</p>';
      var ct2 = (T.cause_tips || {})[good.cause];
      if (ct2) h += '<p class="muted">' + esc(ct2) + '</p>';
    }
    var start = h;
    if (!pair) {
      var sg = symptomsOf(good), sb = symptomsOf(bad);
      if (sg) h += '<p class="muted">' + esc(good.name) + ': ' + esc(sg) + '</p>';
      if (sb) h += '<p class="muted">' + esc(bad.name) + ': ' + esc(sb) + '</p>';
    }
    if (h.indexOf('<p', h.indexOf('</p>')) < 0) h += '<p class="muted">Gli autori del dataset hanno classificato questa foto come ' + esc(good.name) + '. Guarda di nuovo la foto: forma, colore e distribuzione dei sintomi sono quelli tipici di questa classe.</p>';
    return h;
  }
  function answer(choice) {
    if (!qCur) return;
    var q = qCur; qCur = null;
    var kq = chiaviEquivalenti(q.item.head, q.item.label);
    var right = choice === q.item.label || chiaviEquivalenti(q.item.head, choice).some(function (k) { return kq.indexOf(k) >= 0; });
    Array.prototype.forEach.call($('q-opts').children, function (b, i) {
      b.disabled = true;
      if (q.opts[i] === q.item.label) b.classList.add('ok'); else if (q.opts[i] === choice) b.classList.add('ko');
    });
    giro.tot++; if (right) giro.ok++; else giro.errori.push({ item: q.item, scelta: choice });
    // com'era prima, se poi la foto viene segnalata
    ultima = { giusta: right, piano: leggi(RIP_KEY, {}), errori: quizErrors() };
    // storico per i corsi (prima di aggiornare il ripasso: la prima volta parte dagli argomenti già da ripassare)
    var st = storicoCorsi(); Corsi.registra(st, q.item, right); storicoCorsiSave(st);
    var errs = quizErrors(), ek = chiaveQ(q.item);
    if (right) { if (errs[ek]) { errs[ek]--; if (errs[ek] <= 0) delete errs[ek]; } } else { errs[ek] = Math.min(5, (errs[ek] || 0) + 2); }
    quizErrorsSave(errs);
    scrivi(RIP_KEY, QuizGiri.risposta(leggi(RIP_KEY, {}), ek, right, oggi()));
    $('q-score').textContent = testoPunti();
    var qc = classOf(q.item.head, q.item.label);
    var h = '<div class="reader q-esito"><p class="q-verdetto"><strong class="' + (right ? 'q-ok">Corretto!' : 'q-ko">Sbagliato.') + '</strong> ' +
      (right ? '' : 'Era ') + '<strong>' + esc(nameOf(q.item.head, q.item.label)) + '</strong></p>';
    if (!right) h += confronto(q.item, choice) + explainWrong(q.item.head, q.item.label, choice);
    var video = videoLezione(q.item);
    if (video) h += '<p>' + video + '</p>';
    if (q.item.head === 'deficiency') h += '<p class="muted small">Etichetta degli autori del dataset; la conferma richiede l\'analisi fogliare.</p>';
    var scheda = '';
    if ((q.item.head === 'disease' && qc.cause !== 'sano') || q.item.head === 'pest') scheda += quizSummary(q.item);
    if ((q.item.head === 'disease' && qc.cause !== 'sano') || q.item.head === 'pest' ||
        (q.item.head === 'deficiency' && q.item.label !== 'nessun_disturbo_nutrizionale')) scheda += schedaQuiz(q.item);
    if (scheda) h += '<details class="q-scheda"><summary>Scheda completa: cos\'è, come si distingue, lotta</summary>' + scheda + '</details>';
    var dv = !right && DATA.corsi && Corsi.dove(DATA.corsi.corsi, q.item);
    if (dv) h += '<p class="small">Per ripassare: <a href="#" id="q-corso">corso «' + esc(dv.corso.titolo) + '», lezione «' + esc(dv.corso.lezioni[dv.lezione].titolo) + '»</a>.</p>';
    $('q-exp').innerHTML = h + avanti() + '</div>';
    collegaAvanti();
    collegaZoom($('q-exp'));
    // il minimo scorrimento che mostra l'esito sopra il pulsante «Avanti»
    $('q-exp').querySelector('.q-verdetto').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (dv) $('q-corso').addEventListener('click', function (e) { e.preventDefault(); apriCorso(dv.corso.id, dv.lezione); });
    aggiornaQuiz();
  }

  // ------------------------------------------------------------------ corsi
  // Corsi di riconoscimento (app/data/corsi.json, da configs/corsi.yaml con scripts/corsi.py): lezioni con le foto
  // del quiz. Quali consigliare lo decide app/corsi.js dallo storico delle risposte, che resta nel telefono.
  var STORICO_KEY = 'plantcare-corsi-storico', coAperto = null;
  function storicoCorsi() {
    try { var t = localStorage.getItem(STORICO_KEY); if (t) return JSON.parse(t) || {}; } catch (e) { return {}; }
    return Corsi.daErrori(quizErrors());
  }
  function storicoCorsiSave(o) { try { localStorage.setItem(STORICO_KEY, JSON.stringify(o)); } catch (e) { /* senza memoria si va avanti */ } }
  var corsiReady = getJSON('corsi.json').then(function (d) {
    DATA.corsi = d;
    // il quiz si può fare anche solo sulle foto di un corso
    var g = document.createElement('optgroup'); g.label = 'Solo le foto di un corso';
    d.corsi.forEach(function (c) { var op = document.createElement('option'); op.value = 'corso:' + c.id; op.textContent = 'Corso: ' + c.titolo; g.appendChild(op); });
    $('q-cat').appendChild(g);
    return d;
  });
  corsiReady.catch(function () { DATA.corsi = null; });

  // ------------------------------------------------------------------ schemi animati (lezioni)
  // Come agiscono i prodotti e come si capiscono malattie, insetti e carenze: app/data/lezioni.json (da configs/lezioni_*.yaml
  // con scripts/lezioni.py), disegni e comandi in app/lezioni.js. Quali lezioni hai già visto resta solo su questo telefono.
  var LEZ_KEY = 'plantcare-lezioni-viste', lzAperta = null;
  var lezReady = getJSON('lezioni.json').then(function (d) { DATA.lezioni = d; return d; });
  lezReady.catch(function () { DATA.lezioni = null; });
  function lezOk() { return !!(window.Lezioni && DATA.lezioni); }  // anche se un file non si carica, il resto dell'app va avanti
  function lezViste() { try { return JSON.parse(localStorage.getItem(LEZ_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function lezSegna(l) { var v = lezViste(); v[l.id] = 1; try { localStorage.setItem(LEZ_KEY, JSON.stringify(v)); } catch (e) { /* senza memoria si va avanti */ } }
  function apriLezione(id, da, dove) {
    lzAperta = { id: id, da: da || null, dove: dove || null, tab: tabAttiva === 'corsi' ? null : tabAttiva };
    if ($('tab-corsi').hidden) showTab('corsi'); else initCorsi();
  }
  function collegaLezioni(box, da) {
    Array.prototype.forEach.call(box.querySelectorAll('[data-lz]'), function (b) {
      b.addEventListener('click', function () {
        // da un corso: ci si torna al capitolo (o alla scheda della classe) da cui si è partiti
        var d = da && b.closest && b.closest('details.lez'), dove = null;
        if (da && coAperto && coAperto.id === da && coAperto.scheda) dove = { lez: coAperto.lezione, k: coAperto.scheda };
        else if (d) dove = { lez: +d.id.replace('co-lez-', '') };
        apriLezione(b.getAttribute('data-lz'), da, dove);
      });
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.go-lez');
    if (a) { e.preventDefault(); apriLezione(a.getAttribute('data-lz'), null); }
  });
  // le tre viste della scheda Corsi: elenco (con gli schemi), un corso, una lezione animata
  function vistaCorsi(v) {
    $('co-cons').hidden = $('co-lista').hidden = $('co-schemi').hidden = $('co-prima').hidden = v !== 'lista';
    $('co-corso').hidden = v !== 'corso'; $('co-lezione').hidden = v !== 'lezione';
    $('co-salta').hidden = v !== 'lista';
    if (v !== 'lezione' && window.Lezioni) Lezioni.ferma();
  }
  Array.prototype.forEach.call(document.querySelectorAll('#co-salta [data-vai]'), function (b) {
    b.addEventListener('click', function () {
      var el = $(b.getAttribute('data-vai'));
      if (el && !el.hidden) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  function renderSchemi() {
    var box = $('co-schemi'), forn = null;
    if (!lezOk()) { box.hidden = true; return; }
    box.innerHTML = Lezioni.htmlHub(DATA.lezioni, lezViste(), { mese: new Date().getMonth() + 1 });
    collegaLezioni(box, null);
    if (window.LezioniRete) LezioniRete.collegaSalva(box, [], DATA.lezioni);
    var cerca = function () {
      $('lz-risultati').innerHTML = Lezioni.htmlRisultati(DATA.lezioni, $('lz-cerca').value, forn, lezViste());
      collegaLezioni($('lz-risultati'), null);
    };
    $('lz-cerca').addEventListener('input', cerca);
    Array.prototype.forEach.call(box.querySelectorAll('.lz-forn'), function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-f'); forn = forn === f ? null : f;
        Array.prototype.forEach.call(box.querySelectorAll('.lz-forn'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-f') === forn)); });
        cerca();
      });
    });
  }
  function renderLezione() {
    var l = Lezioni.lezioneDa(DATA.lezioni, lzAperta.id), da = lzAperta.da && corsoDa(lzAperta.da), tab = !da && lzAperta.tab;
    scrivi(ULT_KEY, { t: 'lezione', id: l.id });
    vistaCorsi('lezione');
    Lezioni.apriPagina($('co-lezione'), l, DATA.lezioni, { indietro: da ? (lzAperta.dove && lzAperta.dove.k ? 'Torna alla scheda «' + nomeK(lzAperta.dove.k) + '»' : 'Torna al corso «' + da.titolo + '»') : (tab ? 'Indietro' : 'Tutti i corsi'), alFinale: lezSegna });
    $('lz-back').addEventListener('click', function () {
      var dove = lzAperta && lzAperta.dove;
      lzAperta = null; Lezioni.ferma();
      if (da) coAperto = { id: da.id, lezione: dove ? dove.lez : null, scheda: dove && dove.k ? dove.k : null };
      if (tab) showTab(tab); else initCorsi();
      window.scrollTo(0, 0);
    });
    window.scrollTo(0, 0);
  }
  function corsoDa(id) { return DATA.corsi ? DATA.corsi.corsi.filter(function (c) { return c.id === id; })[0] || null : null; }
  var nomeK = function (k) { var i = k.indexOf('|'); return nameOf(k.slice(0, i), k.slice(i + 1)); };
  var creditoDi = null;
  function credito(img) {
    if (!creditoDi) { creditoDi = {}; DATA.quiz.forEach(function (q) { creditoDi[q.img] = q.credit; }); }
    return creditoDi[img] || '';
  }
  function initCorsi() {
    Promise.all([corsiReady, lezReady.catch(function () { return null; })]).then(function () { return ready; }).then(function () {
      if (lzAperta) {
        if (lezOk() && Lezioni.lezioneDa(DATA.lezioni, lzAperta.id)) { renderLezione(); return; }
        lzAperta = null;
      }
      if (coAperto && corsoDa(coAperto.id)) {
        if (coAperto.scheda && (DATA.corsi.classi[coAperto.scheda] || null)) renderScheda(coAperto.id, coAperto.lezione, coAperto.scheda);
        else renderCorso(coAperto.id, coAperto.lezione);
      } else { coAperto = null; renderCorsi(); }
    }, function () { $('co-top').textContent = 'Corsi non disponibili: ricarica la pagina.'; });
  }
  function apriCorso(id, lezione) { coAperto = { id: id, lezione: lezione }; if ($('tab-corsi').hidden) showTab('corsi'); else initCorsi(); }
  var elenco = function (ks, n) {
    var nomi = ks.slice(0, n).map(function (k) { return esc(nomeK(k)); });
    return nomi.join(', ') + (ks.length > n ? ' e altri ' + (ks.length - n) : '');
  };
  function corsoBox(c, s, consigliato) {
    var h = '<button type="button" class="co-item' + (consigliato ? ' cons' : '') + '" data-corso="' + esc(c.id) + '"' +
      (consigliato && s.lezione != null ? ' data-lez="' + s.lezione + '"' : '') + '><strong>' + esc(c.titolo) + '</strong>';
    if (!consigliato && s.daRipassare.length) h += '<span class="tag-ko">' + s.daRipassare.length + ' da ripassare</span>';
    else if (s.tot >= 10 && s.quota >= 0.9 && !s.daRipassare.length) h += '<span class="tag-ok">lo conosci bene</span>';
    h += '<p class="muted">' + esc(c.breve) + ' · ' + c.lezioni.length + ' lezioni, ' + c.n_classi + ' specie o casi, ' + c.n_foto + ' foto</p>';
    if (s.tot) h += '<div class="progress"><span style="width:' + Math.round(100 * s.quota) + '%"></span></div><p class="small muted">Nel quiz: ' + s.ok + ' giuste su ' + s.tot + '</p>';
    if (consigliato) {
      h += '<p class="small">Da ripassare: ' + elenco(s.daRipassare, 4) + '.</p>';
      if (s.lezione != null) h += '<p class="small"><strong>Parti dalla lezione «' + esc(c.lezioni[s.lezione].titolo) + '»</strong></p>';
    }
    return h + '</button>';
  }
  function collegaCorsi(box) {
    Array.prototype.forEach.call(box.querySelectorAll('[data-corso]'), function (b) {
      b.addEventListener('click', function () {
        var l = b.getAttribute('data-lez');
        apriCorso(b.getAttribute('data-corso'), l == null ? null : +l);
      });
    });
  }
  // ------------------------------------------------------------------ «Continua da dove eri» e «Prima della visita»
  var ULT_KEY = 'plantcare-ultima', visG = null;  // la coltura scelta vale finché l'app resta aperta
  function renderPrima() {
    if (!window.Visita) { $('co-prima').hidden = true; return; }
    var c = Visita.continua(leggi(ULT_KEY, null), DATA.lezioni, lezViste(), DATA.corsi && DATA.corsi.corsi), box = $('co-continua');
    box.innerHTML = c ? '<button type="button" class="vis-continua"' + (c.lz ? ' data-lz="' + esc(c.lz) + '"' : '') + '><span>' + esc(c.testo) + '</span><strong>&#9654; ' + esc(c.titolo) + '</strong></button>' : '';
    if (c && c.lz) collegaLezioni(box, null);
    else if (c) box.querySelector('button').addEventListener('click', function () { apriCorso(c.corso, c.lez); });
    $('co-visita-gruppi').innerHTML = Visita.GRUPPI.map(function (g) {
      return '<button type="button" data-g="' + g[0] + '" aria-pressed="' + (g[0] === visG) + '">' + g[1] + '</button>';
    }).join('');
    Array.prototype.forEach.call($('co-visita-gruppi').children, function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-g'); visG = visG === g ? null : g;  // un secondo tocco richiude
        Array.prototype.forEach.call($('co-visita-gruppi').children, function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-g') === visG)); });
        disegnaVisita();
      });
    });
    disegnaVisita();
  }
  // i prodotti per una voce del calendario: Gowan nell'ordine dei «Consigli», gli altri fornitori dal Disciplinare
  function prodottiVisita(v) {
    var out = { gowan: [], altri: [] };
    if (!DATA.cat) return out;
    try {
      out.gowan = Consigli.ordina(CS, { coltura: v.coltura, avversita: v.id, disciplinare: true, ambito: 'campo' }).scelti
        .slice(0, 4).map(function (s) { var p = DATA.cat.prodotti[s.p]; return { nome: p.nome, pagina: p.pagina }; });
    } catch (e) { /* avversità senza usi nel catalogo */ }
    var visti = {};
    v.r.forEach(function (i) {
      altriPerRiga(DATA.cat.righe[i]).forEach(function (a) { if (!visti[a.nome] && out.altri.length < 3) { visti[a.nome] = 1; out.altri.push(a); } });
    });
    return out;
  }
  function disegnaVisita() {
    var box = $('co-visita'), g = visG;
    if (!g) { box.innerHTML = ''; return; }
    var niente = function () { return null; };
    Promise.all([calendario(), catReady.catch(niente), ready.catch(niente), lezReady.catch(niente)]).then(function (a) {
      if (g !== visG) return;  // nel frattempo si è scelta un'altra coltura
      box.innerHTML = Visita.html({ cal: a[0], m: new Date().getMonth() + 1, g: g, lezioni: DATA.lezioni, prodotti: DATA.cat ? prodottiVisita : null });
      collegaLezioni(box, null);
      box.querySelector('[data-q]').addEventListener('click', function () { $('q-cat').value = 'gruppo:' + g; showTab('quiz'); iniziaGiro(false, 5); });
      box.querySelector('[data-cal]').addEventListener('click', function () { CalendarioMese.scegli(g); showTab('mese'); });
    }, function () { box.innerHTML = '<p class="muted">Non riesco a caricare il calendario: riprova.</p>'; });
  }
  function renderCorsi() {
    var C = DATA.corsi.corsi, st = storicoCorsi(), n = Corsi.risposte(st), cons = Corsi.consigliati(C, st, 3), h;
    vistaCorsi('lista'); renderSchemi(); renderPrima();
    if (!n) h = '<p>Non hai ancora risposto al quiz. Fai qualche domanda: qui compariranno i corsi da seguire in base alle risposte sbagliate.</p>' +
      '<div class="row"><button type="button" id="co-vai">Vai al quiz</button></div>';
    else if (!cons.length) h = '<p class="ok"><strong>Niente da ripassare.</strong> Su ' + n + ' risposte al quiz hai già rimediato a tutti gli errori. Prova un\'altra categoria del quiz o segui un corso qui sotto.</p>';
    else h = '<h3>Consigliati per te</h3><p class="muted">Dalle tue ' + n + ' risposte al quiz: prima i corsi in cui hai più risposte sbagliate ancora da ripassare.</p>' +
      cons.map(function (x) { return corsoBox(x.corso, x.stato, true); }).join('');
    $('co-top').innerHTML = h;
    if ($('co-vai')) $('co-vai').addEventListener('click', function () { showTab('quiz'); iniziaGiro(); });
    var gruppo = function (tipo, titolo) {
      return '<h3>' + titolo + '</h3>' + C.filter(function (c) { return c.tipo === tipo; }).map(function (c) { return corsoBox(c, Corsi.stato(c, st), false); }).join('');
    };
    $('co-lista').innerHTML = '<h2>Tutti i corsi</h2>' + gruppo('argomento', 'Per argomento') + gruppo('coltura', 'Per coltura') +
      (n ? '<details class="more"><summary>Azzera i progressi</summary><p class="muted">Cancella lo storico delle risposte usato per i consigli (il ripasso del quiz resta).</p>' +
        '<button type="button" class="secondary" id="co-reset">Azzera</button></details>' : '');
    collegaCorsi($('co-top')); collegaCorsi($('co-lista'));
    if ($('co-reset')) $('co-reset').addEventListener('click', function () { storicoCorsiSave({}); renderCorsi(); });
  }
  function renderCorso(id, lezione) {
    scrivi(ULT_KEY, { t: 'corso', id: id, lez: lezione });
    if (coAperto) coAperto.scheda = null;
    var c = corsoDa(id), st = storicoCorsi(), s = Corsi.stato(c, st), info = DATA.corsi.classi, ko = {};
    s.daRipassare.forEach(function (k) { ko[k] = true; });
    var apri = lezione != null ? lezione : (s.lezione != null ? s.lezione : 0);
    var h = '<p><button type="button" class="secondary" id="co-back">&larr; Tutti i corsi</button></p><h2>' + esc(c.titolo) + '</h2>' +
      '<p class="muted">' + esc(c.perche) + '</p>';
    if (s.tot) h += '<div class="progress"><span style="width:' + Math.round(100 * s.quota) + '%"></span></div><p class="small muted">Nel quiz: ' + s.ok + ' giuste su ' + s.tot +
      (s.daRipassare.length ? '. Da ripassare (bordo rosso): ' + elenco(s.daRipassare, 6) : '') + '.</p>';
    c.lezioni.forEach(function (le, i) {
      var nKo = le.classi.filter(function (x) { return ko[x[0]]; }).length;
      h += '<details class="lez"' + (i === apri ? ' open' : '') + ' id="co-lez-' + i + '"><summary>' + (i + 1) + '. ' + esc(le.titolo) +
        (le.classi.length ? ' <span class="muted small">(' + le.classi.length + ')</span>' : '') + (nKo ? '<span class="tag-ko">' + nKo + ' da ripassare</span>' : '') + '</summary>';
      if (lezOk()) h += Lezioni.htmlPerCapitolo(DATA.lezioni, c.id, le.titolo, lezViste());
      if (le.testo && le.testo.length) h += '<ul class="testo">' + le.testo.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
      if (le.classi.length) h += '<div class="co-classi">' + le.classi.map(function (x) {
        var k = x[0], nome = nomeK(k), ik = info[k] || {}, g = ik.guarda, cr = credito(x[1]);
        var viste = [];
        (ik.foto || []).forEach(function (f) { var v = VISTA_NOME[f[1]]; if (v && viste.indexOf(v) < 0) viste.push(v); });
        return '<figure class="cls' + (ko[k] ? ' ko' : '') + '" data-cls="' + esc(k) + '" data-lez="' + i + '" tabindex="0" role="button">' +
          '<img loading="lazy" src="app/quiz/' + esc(x[1]) + '" alt="' + esc(nome) + '">' +
          '<figcaption><strong>' + esc(nome) + '</strong>' + (ko[k] ? '<span class="tag-ko" style="margin:2px 0 0">da ripassare</span>' : '') +
          (g ? '<span class="muted">' + esc(g) + '</span>' : '') +
          '<span class="apri">Apri la scheda' + ((ik.foto || []).length > 1 ? ' · ' + ik.foto.length + ' foto' + (viste.length ? ': ' + esc(viste.join(', ').toLowerCase()) : '') : '') + ' ›</span>' +
          (cr ? '<span class="muted cr">Foto: ' + esc(cr) + '</span>' : '') + '</figcaption></figure>';
      }).join('') + '</div>';
      h += '</details>';
    });
    if (c.coppie && c.coppie.length) {
      var lab = {};
      Object.keys(Corsi.membri(c)).forEach(function (k) { lab[k.slice(k.indexOf('|') + 1)] = k; });
      h += '<h3 style="margin-top:14px">Come si distinguono</h3>' + c.coppie.filter(function (p) { return lab[p.a] && lab[p.b]; }).map(function (p) {
        return '<div class="coppia"><p><strong>' + esc(nomeK(lab[p.a])) + '</strong> o <strong>' + esc(nomeK(lab[p.b])) + '</strong>?</p><p class="muted">' + esc(p.tip) + '</p></div>';
      }).join('');
    }
    if (lezOk()) h += Lezioni.htmlCollegate(DATA.lezioni, c.id, lezViste());
    h += '<div class="row"><button type="button" id="co-quiz">Esercitati: quiz solo su questo corso</button></div>';
    $('co-corso').innerHTML = h;
    vistaCorsi('corso');
    if (lezOk()) collegaLezioni($('co-corso'), c.id);
    $('co-back').addEventListener('click', function () { coAperto = null; renderCorsi(); window.scrollTo(0, 0); });
    $('co-quiz').addEventListener('click', function () { $('q-cat').value = 'corso:' + c.id; showTab('quiz'); iniziaGiro(); });
    Array.prototype.forEach.call($('co-corso').querySelectorAll('[data-cls]'), function (f) {
      var vai = function () { renderScheda(c.id, +f.getAttribute('data-lez'), f.getAttribute('data-cls')); };
      f.addEventListener('click', vai);
      f.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vai(); } });
    });
    var el = lezione != null && $('co-lez-' + lezione);
    if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 0); else window.scrollTo(0, 0);
  }

  // scheda di una classe: galleria per vista (organi della pianta, stadi dell'insetto), mesi al Sud, testi approfonditi
  var VISTA_NOME = { piantina: 'Piantina', foglia: 'Foglia', fiore: 'Fiore', frutto: 'Frutto', tronco: 'Tronco o fusto',
    'radice o tubero': 'Radici, tuberi, bulbi', 'pianta intera': 'Pianta intera', 'ramo o tronco': 'Ramo o tronco',
    'radice o colletto': 'Radice o colletto', uova: 'Uova', larva: 'Larva', ninfa: 'Neanide o ninfa', pupa: 'Pupa',
    adulto: 'Adulto', colonia: 'Colonia', danno: 'Danno' };
  var MESI = ['G', 'F', 'M', 'A', 'M', 'G', 'L', 'A', 'S', 'O', 'N', 'D'];
  function renderScheda(id, lez, k) {
    coAperto = { id: id, lezione: lez, scheda: k };
    var c = corsoDa(id), ik = DATA.corsi.classi[k] || {}, st = storicoCorsi(), nome = nomeK(k);
    var ko = Corsi.stato(c, st).daRipassare.indexOf(k) >= 0, piante = c.piante;
    var foto = (ik.foto || []).slice();
    if (piante) foto.sort(function (a, b) { return (piante.indexOf(a[2]) < 0) - (piante.indexOf(b[2]) < 0); });
    var h = '<p><button type="button" class="secondary" id="co-back2">&larr; ' + esc(c.titolo) + '</button></p><h2>' + esc(nome) + '</h2>' +
      (ko ? '<p><span class="tag-ko" style="margin:0">da ripassare</span> nel quiz l\'ultima volta l\'hai sbagliata.</p>' : '');
    if (foto.length) h += '<div class="co-gal">' + foto.map(function (f) {
      var cr = f[3] || credito(f[0]), v = VISTA_NOME[f[1]];
      return '<figure><img loading="lazy" src="app/quiz/' + esc(f[0]) + '" alt="' + esc(nome + (v ? ' - ' + v : '')) + '"><figcaption>' +
        (v ? '<strong>' + esc(v) + '</strong>' : '') + (cr ? '<span class="muted cr">' + esc(cr) + '</span>' : '') + '</figcaption></figure>';
    }).join('') + '</div>';
    if (ik.mesi) {
      var mx = Math.max.apply(null, ik.mesi) || 1;
      h += '<h3>Quando si vede al Sud</h3><div class="mesi">' + ik.mesi.map(function (v, i) {
        var a = Math.max(0.08, v / mx);
        return '<span style="background:rgba(0,133,62,' + a.toFixed(2) + ')' + (a > 0.55 ? ';color:#fff' : '') + '" title="' + esc(String(v)) + '">' + MESI[i] + '</span>';
      }).join('') + '</div><p class="small muted">Osservazioni su iNaturalist nel Sud Italia mese per mese: più scuro, più frequente.</p>';
    }
    if (ik.sezioni && ik.sezioni.length) h += '<div class="co-sez">' + ik.sezioni.map(function (s) {
      return '<h3>' + esc(s[0]) + '</h3><ul>' + s[1].map(function (r) {
        return '<li>' + (Array.isArray(r) ? '<strong>' + esc(r[0]) + ':</strong> ' + esc(r[1]) : esc(r)) + '</li>';
      }).join('') + '</ul>';
    }).join('') + '</div>';
    else if (ik.guarda) h += '<p>' + esc(ik.guarda) + '</p>';
    if (lezOk()) h += Lezioni.htmlPerClasse(DATA.lezioni, k, lezViste());
    h += '<div class="row"><button type="button" id="co-quiz2">Esercitati: quiz su questo corso</button></div>';
    $('co-corso').innerHTML = h;
    vistaCorsi('corso');
    if (lezOk()) collegaLezioni($('co-corso'), c.id);
    $('co-back2').addEventListener('click', function () { renderCorso(id, lez); });
    $('co-quiz2').addEventListener('click', function () { $('q-cat').value = 'corso:' + c.id; showTab('quiz'); iniziaGiro(); });
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ consigli
  var csInit = false, csPending = null;
  function initConsigli() {
    if (!CS) return;
    if (!csInit) {
      csInit = true;
      var cat = DATA.cat, byName = function (a, b) { return a.nome.localeCompare(b.nome, 'it'); };
      var cal = cat.colture.filter(function (c) { return c.sezioni.length; }).sort(byName);
      var alt = cat.colture.filter(function (c) { return !c.sezioni.length; }).sort(byName);
      $('cs-crop').innerHTML = '<option value="">Scegli la coltura</option>' +
        '<optgroup label="Colture del Disciplinare della Calabria">' + cal.map(function (c) { return opt(c.nome, c.nome); }).join('') + '</optgroup>' +
        '<optgroup label="Altre colture con prodotti Gowan registrati">' + alt.map(function (c) { return opt(c.nome, c.nome); }).join('') + '</optgroup>';
      $('cs-crop').disabled = false; csCrop();  // i menu successivi dicono «Prima scegli la coltura»
      $('cs-last').innerHTML = '<option value="">Nessuno o non so</option>' + cat.prodotti.filter(function (p) { return p.codici && p.codici.length; })
        .map(function (p) { return opt(p.nome, p.nome + ' (' + p.codici.join(' + ') + ')'); }).join('');
      $('cs-status').textContent = '';  // resta solo per «Caricamento…» e per l'errore; le fonti stanno in «Fonti e aggiornamento dei dati»
      $('cs-fonti').textContent = 'Catalogo Gowan: ' + cat.prodotti.length + ' prodotti e ' + cat.usi.length + ' usi registrati. ' + normeText();
      $('cs-crop').addEventListener('change', function () { csCrop(); });
      $('cs-adv').addEventListener('change', function () { csAdv(); });
      ['cs-phase', 'cs-sit'].forEach(function (id) { $(id).addEventListener('change', csReady); });
      $('cs-go').addEventListener('click', function () { csRun(null); });
    }
    if (csPending) { var p = csPending; csPending = null; $('cs-crop').value = p.c; csCrop(); $('cs-adv').value = p.a; csAdv(); }
  }
  function openConsigli(crop, adv) { csPending = { c: crop, a: adv }; showTab('consigli'); }
  // un menu che aspetta una scelta precedente dice quale, invece di restare vuoto
  function inAttesa(sel, testo) { sel.innerHTML = '<option value="">' + testo + '</option>'; sel.disabled = true; }
  function csCrop() {
    var crop = $('cs-crop').value, adv = $('cs-adv'), ph = $('cs-phase');
    $('cs-out').innerHTML = '';
    if (!crop) { inAttesa(adv, 'Prima scegli la coltura'); inAttesa(ph, 'Prima scegli la coltura'); inAttesa($('cs-sit'), 'Prima scegli la malattia'); csReady(); return; }
    var list = Consigli.avversita(CS, crop), c = CS.cat.colture[CS.colture[crop].i];
    var grp = function (t) {
      return list.filter(function (e) { return e.t === t; }).map(function (e) {
        return opt(e.id, e.nome + (e.u.length ? '' : ' — nessun prodotto Gowan registrato'));
      }).join('');
    };
    adv.innerHTML = '<option value="">Scegli la malattia o il parassita</option><optgroup label="Malattie (funghi, batteri, virus)">' + grp('malattia') +
      '</optgroup><optgroup label="Insetti, acari e altri parassiti">' + grp('insetto') + '</optgroup>';
    adv.disabled = false;
    ph.innerHTML = '<option value="">Scegli la fase</option>' + Consigli.fasi(CS, crop).map(function (f) {
      return opt(f.id, (f.n ? f.n + '. ' : '') + f.nome + (f.bbch ? ' (BBCH ' + f.bbch[0] + (f.bbch[1] !== f.bbch[0] ? '-' + f.bbch[1] : '') + ')' : ''));
    }).join('');
    ph.disabled = false;
    $('cs-disc').disabled = !c.sezioni.length;
    $('cs-disc').parentNode.title = c.sezioni.length ? '' : 'Il Disciplinare della Calabria non tratta questa coltura';
    csAdv();
  }
  function csAdv() {
    var crop = $('cs-crop').value, id = $('cs-adv').value, sit = $('cs-sit');
    if (!crop || !id) { inAttesa(sit, crop ? 'Prima scegli la malattia o il parassita' : 'Prima scegli la coltura'); csReady(); return; }
    var e = Consigli.avversita(CS, crop).filter(function (x) { return x.id === id; })[0];
    sit.innerHTML = Consigli.situazioni(CS, e.t).map(function (x) { return opt(x.id, x.nome); }).join('');
    sit.disabled = false;
    csReady();
  }
  function csReady() { $('cs-go').disabled = !($('cs-crop').value && $('cs-adv').value && $('cs-phase').value && $('cs-sit').value); }
  function csQuery() {
    return { coltura: $('cs-crop').value, avversita: $('cs-adv').value, fase: $('cs-phase').value, situazione: $('cs-sit').value,
             ambito: $('cs-amb').value, giorni: num($('cs-days').value), bio: $('cs-bio').checked,
             disciplinare: $('cs-disc').checked && !$('cs-disc').disabled, ultimo: $('cs-last').value || null, obiettivo: $('cs-goal').value || null };
  }
  function rangeTxt(r) { return r[0] === r[1] ? String(r[0]) : r[0] + '-' + r[1]; }
  function bbchTxt(w) { return w.map(function (x) { return x[0] + '-' + (x[1] === 99 ? 'raccolta' : x[1]); }).join(' e '); }
  var DOSE_MODO = { min: 'dose minima dell\'etichetta, per la prevenzione', media: 'dose intermedia dell\'etichetta', max: 'dose massima dell\'etichetta, per l\'attacco in corso' };
  function ueTxt(p) {
    return Object.keys(p.ue || {}).map(function (k) {
      var e = p.ue[k];
      return e.nome + ': ' + (e.stato === 'Approved' ? 'approvata' + (e.scadenza ? ' fino al ' + e.scadenza : '') : e.stato === 'Not approved' ? 'NON approvata' : 'in valutazione') +
        (e.candidata_sostituzione ? ', candidata alla sostituzione' : '') + (e.basso_rischio ? ', a basso rischio' : '');
    }).join('; ');
  }
  function srcLinksIds(ids) {
    return (ids || []).filter(function (s) { return DATA.sources[s]; }).map(function (s) {
      return '<a href="' + esc(DATA.sources[s].url) + '" target="_blank" rel="noopener">' + esc(DATA.sources[s].title) + '</a>';
    }).join(' · ');
  }
  function productCard(rc, s, opz, main) {
    var p = rc.prodotto, d = rc.dose;
    var x = '<div class="' + (main ? 'pick-card' : 'alt-card') + '">';
    x += '<p class="' + (main ? 'big' : '') + '">' + (main ? '1ª scelta: ' : '') + '<strong><a href="' + esc(p.pagina) + '" target="_blank" rel="noopener">' + esc(p.nome) + '</a></strong>' +
      (p.bio ? '<span class="badge">BIO</span>' : '') + '</p>';
    x += '<p class="muted">' + esc(p.tipo || '') + (p.composizione ? ' — ' + esc(p.composizione) : '') + (p.codici && p.codici.length ? ' · gruppo ' + esc(p.codici.join(' + ')) : '') + '</p>';
    var pos = s.motivi.filter(function (m) { return m.peso > 0; }), neg = s.motivi.filter(function (m) { return m.peso < 0; });
    if (pos.length || neg.length) x += '<ul class="why">' + pos.map(function (m) { return '<li>✓ ' + esc(m.testo) + '</li>'; }).join('') +
      neg.map(function (m) { return '<li>⚠ ' + esc(m.testo) + '</li>'; }).join('') + '</ul>';
    x += '<div class="dose-box"><p><strong>Dose:</strong> ' + [d.per_hl ? '<strong>' + esc(fmtQ(d.per_hl)) + '</strong> per ettolitro' : null,
      d.per_ha ? '<strong>' + esc(fmtQ(d.per_ha)) + '</strong> per ettaro' : null].filter(Boolean).join(' · ') + '</p>';
    x += '<p class="muted">' + esc(DOSE_MODO[d.modo] || '') + '. In etichetta: ' + esc([d.etichetta_hl, d.etichetta_ha].filter(Boolean).join(' · ').replace(/\./g, ',')) + '.</p>';
    if (d.totale) x += '<p>Per ' + esc(fmtN(opz.ettari)) + ' ha servono <strong>' + esc(fmtQ(d.totale)) + '</strong> di prodotto.</p>';
    if (d.botte) x += '<p>In una botte da ' + esc(opz.botte) + ' l: <strong>' + esc(fmtQ(d.botte)) + '</strong>' + (d.botte_ettari ? ' (una botte tratta ' + esc(fmtN(d.botte_ettari)) + ' ha)' : '') + '.</p>';
    if (rc.acqua_etichetta) x += '<p class="muted">L\'etichetta indica ' + rangeTxt(rc.acqua_etichetta) + ' l/ha di acqua.</p>';
    x += '</div>';
    var t = [];
    if (rc.n_max) t.push('al massimo ' + rc.n_max + ' trattamenti');
    else if (rc.n_tipico) t.push(rangeTxt(rc.n_tipico) + ' trattamenti');
    if (rc.intervallo) t.push('ogni ' + rangeTxt(rc.intervallo) + ' giorni');
    if (rc.phi != null) t.push('intervallo di sicurezza ' + (rc.phi === 0 ? 'non necessario' : rc.phi + ' giorni'));
    if (rc.phi_fase) t.push(rc.phi_fase);
    if (rc.bbch) t.push('stadi BBCH ' + bbchTxt(rc.bbch));
    if (t.length) x += '<p><strong>Dall\'etichetta:</strong> ' + esc(t.join('; ')) + '.</p>';
    if (rc.dose_nota) x += '<p class="muted">Etichetta: «' + esc(rc.dose_nota) + '»</p>';
    rc.disciplinare.forEach(function (dd) { if (dd.limiti.length) x += '<p><strong>Disciplinare:</strong> ' + esc(dd.sostanza) + ': ' + esc(dd.limiti.join('; ')) + '.</p>'; });
    if (rc.rame_kg_ha != null) x += '<p>Rame metallo: <strong>' + esc(fmtN(rc.rame_kg_ha)) + ' kg/ha</strong> per trattamento. ' + esc(rc.rame_limite || '') + '</p>';
    if (p.api) x += '<p class="muted">Api: «' + esc(p.api) + '» (etichetta)</p>';
    var ue = ueTxt(p);
    if (ue) x += '<p class="muted">Banca dati UE: ' + esc(ue) + '.</p>';
    s.avvisi.concat(rc.avvisi).forEach(function (a) { x += '<div class="warn">' + esc(a) + '</div>'; });
    x += '<details><summary>Uso registrato, nota d\'etichetta e miscele</summary><p><strong>Uso registrato:</strong> ' + esc(rc.registrato) + ' (' + esc(rc.uso.s === 'serra' ? 'in serra' : 'in pieno campo') + ').</p>' +
      (rc.nota ? '<p class="muted">' + esc(rc.nota) + '</p>' : '') + (p.compatibilita ? '<p><strong>Miscele:</strong> ' + esc(p.compatibilita) + '</p>' : '') +
      (p.etichetta ? '<p class="muted"><a href="' + esc(p.etichetta) + '" target="_blank" rel="noopener">Etichetta</a>' + (p.etichetta_validita ? ': ' + esc(p.etichetta_validita) : '') + '</p>' : '') + '</details>';
    x += main ? '<div class="row"><button type="button" id="cs-tank-go">Porta nella botte</button></div>'
              : '<p><button type="button" class="secondary cs-use" data-p="' + esc(p.nome) + '">Ricetta con questo prodotto</button></p>';
    return x + '</div>';
  }
  function csRun(pick) {
    var q = csQuery(), res;
    try { res = Consigli.ordina(CS, q); } catch (e) { $('cs-out').innerHTML = '<div class="card warn">' + esc(e.message) + '</div>'; return; }
    var cat = DATA.cat, opz = { ettari: num($('cs-ha').value), acqua: num($('cs-water').value), botte: num($('cs-tank').value) };
    var h = '<section class="card"><h2>Ricetta: ' + esc(q.coltura) + ' — ' + esc(res.avversita.nome) + '</h2>';
    h += '<p class="muted">' + [res.fase ? 'Fase: ' + res.fase.nome : null, 'Situazione: ' + res.situazione.nome, q.ambito === 'serra' ? 'in serra' : 'in pieno campo',
      q.bio ? 'produzione biologica' : null, q.disciplinare && res.righe.length ? 'Disciplinare Calabria' : null,
      q.giorni != null ? q.giorni + ' giorni alla raccolta' : null].filter(Boolean).map(esc).join(' · ') + '</p>';
    res.righe.forEach(function (r) {
      var crit = /^AVVERSIT/i.test(r.criteri || '') ? '' : r.criteri;  // intestazione della tabella letta come testo
      if (crit || r.generale) h += '<div class="dif"><h4>Quando intervenire (Disciplinare Calabria, ' + esc(cat.fonti.disciplinare.versione) + ', ' +
        esc(r.coltura.charAt(0) + r.coltura.slice(1).toLowerCase()) + ', pag. ' + r.pagina + ')</h4>' +
        (crit ? '<p>' + esc(crit) + '</p>' : '') + (r.generale ? '<p class="muted"><strong>Note e limiti:</strong> ' + esc(r.generale) + '</p>' : '') + '</div>';
    });
    h += '<p>' + esc(res.situazione.consiglio) + '</p>';
    var s0 = res.scelti.filter(function (x) { return x.prodotto === pick; })[0] || res.scelti[0], rc = null;
    if (!s0) {
      h += '<div class="warn">' + (res.avversita.u.length ? 'Con le condizioni scelte nessun prodotto Gowan registrato è utilizzabile: vedi i motivi qui sotto.'
        : 'Nessun prodotto Gowan è registrato per questa avversità su questa coltura.') + '</div>';
      res.righe.forEach(function (r) {
        if (r.sostanze.length) h += '<p><strong>Il Disciplinare ammette:</strong> ' + esc(r.sostanze.map(function (x) { return x.s; }).join(', ')) + '.</p>';
      });
    } else {
      rc = Consigli.ricetta(CS, q, s0, opz);
      h += productCard(rc, s0, opz, true);
      if (rc.coadiuvanti.length) {
        h += '<h3>Da aggiungere nella botte</h3>';
        rc.coadiuvanti.forEach(function (c) {
          h += '<p><strong><a href="' + esc(c.pagina) + '" target="_blank" rel="noopener">' + esc(c.nome) + '</a></strong> — ' + esc(c.tipo) + '. Dose: ' + esc(c.dose || '') +
            (c.per_ha ? '; con la tua acqua: <strong>' + esc(fmtQ(c.per_ha)) + '</strong> per ettaro' + (c.botte ? ', <strong>' + esc(fmtQ(c.botte)) + '</strong> nella botte' : '') : '') + '.</p>';
        });
      }
      var alts = res.scelti.filter(function (x) { return x !== s0; });
      if (alts.length) {
        h += '<h3>In alternativa, in ordine di preferenza</h3>';
        alts.slice(0, 3).forEach(function (a) { h += productCard(Consigli.ricetta(CS, q, a, opz), a, opz, false); });
        if (alts.length > 3) {
          h += '<details><summary>Altri prodotti utilizzabili (' + (alts.length - 3) + ')</summary>';
          alts.slice(3).forEach(function (a) { h += productCard(Consigli.ricetta(CS, q, a, opz), a, opz, false); });
          h += '</details>';
        }
      }
      if (res.alternanza.length > 1) h += '<h3>Strategia contro le resistenze</h3><p>Alterna prodotti di gruppi diversi, per esempio: <strong>' + esc(res.alternanza.join(' → ')) +
        '</strong>' + (rc.intervallo ? ', con l\'intervallo indicato in etichetta (' + rangeTxt(rc.intervallo) + ' giorni per ' + esc(s0.prodotto) + ')' : '') + '. I rameici e i biologici si possono ripetere nei limiti di etichetta.</p>';
      if (rc.nutrizionali.length) {
        h += '<h3>Nutrizione e biostimolanti (facoltativi)</h3>';
        rc.nutrizionali.forEach(function (n) {
          var u = n.uso, d = [u.fogliare ? 'fogliare ' + u.fogliare : null, u.fogliare_ha ? 'fogliare ' + u.fogliare_ha : null, u.radicale ? 'fertirrigazione ' + u.radicale : null].filter(Boolean).join(', ');
          h += '<div class="alt-card"><p><strong><a href="' + esc(n.pagina) + '" target="_blank" rel="noopener">' + esc(n.nome) + '</a></strong> — ' + esc(n.tipo) + '</p><p>' + esc(n.scopo) + '</p>' +
            '<p><strong>Dose:</strong> ' + esc(d) + '; ' + esc(u.epoca) + '.</p>' + (n.separato ? '<div class="warn">' + esc(n.separato) + '</div>' : '') +
            (n.avvertenze.length ? '<p class="muted">' + esc(n.avvertenze.join(' ')) + '</p>' : '') + '</div>';
        });
        h += '<p class="muted">' + esc(cat.nutrizionali.avvertenza) + '</p>';
      }
    }
    if (res.esclusi.length) {
      h += '<details><summary>Prodotti registrati ma esclusi (' + res.esclusi.length + ')</summary><ul>' + res.esclusi.map(function (x) {
        return '<li><strong>' + esc(x.prodotto) + '</strong>: ' + esc(x.motivo) + '</li>';
      }).join('') + '</ul></details>';
    }
    var c = cat.colture[CS.colture[q.coltura].i], pr = c.programma && cat.programmi[c.programma], fd = cat.fonti.disciplinare;
    h += '<p class="muted">Fonti: ' + [pr ? '<a href="' + esc(pr.url) + '" target="_blank" rel="noopener">' + esc(pr.titolo) + '</a>' : null,
      res.righe.length ? '<a href="' + esc(fd.url) + '" target="_blank" rel="noopener">' + esc(fd.titolo) + '</a>' : null,
      cat.fonti.ue && cat.fonti.ue.url ? '<a href="' + esc(cat.fonti.ue.url) + '" target="_blank" rel="noopener">EU Pesticides Database</a>' : null,
      esc(cat.fonti.gowan.fonte) + ' (' + esc(cat.fonti.gowan.consultato) + ')', srcLinksIds(['dir_2009_128_ce', 'frac_code_list', 'irac_moa'])].filter(Boolean).join(' · ') + '</p>';
    h += '<p class="muted">' + esc(cat.regole.avvertenza) + '</p></section>';
    h += '<p><button type="button" class="secondary" id="cs-cal">Prepara il piano dei trattamenti</button></p>';
    $('cs-out').innerHTML = h;
    if ($('cs-cal')) $('cs-cal').addEventListener('click', function () { openCalendario(q.coltura, q.avversita, q.fase); });
    $('cs-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
    Array.prototype.forEach.call(document.querySelectorAll('.cs-use'), function (b) { b.addEventListener('click', function () { csRun(b.getAttribute('data-p')); }); });
    if (rc && $('cs-tank-go')) $('cs-tank-go').addEventListener('click', function () { fillTank(rc.botte, q.coltura, opz); });
  }

  // ------------------------------------------------------------------ botte
  var UNITS = ['g/hl', 'ml/hl', 'kg/ha', 'l/ha', 'g/ha', 'ml/ha', '%'];
  var tankInit = false;
  function initTank() {
    if (!tankInit) {
      tankInit = true;
      $('tk-legal').textContent = Sprayer.LEGAL_NOTE;
      catReady.then(function () {
        var sel = $('tk-crop');
        DATA.cat.colture.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'it'); }).forEach(function (c) {
          var o = document.createElement('option'); o.value = c.nome; o.textContent = c.nome; sel.appendChild(o);
        });
        Array.prototype.forEach.call(document.querySelectorAll('.tk-row'), function (r) { fillPicker(r); });
      }, function () {});
      $('tk-crop').addEventListener('change', function () { Array.prototype.forEach.call(document.querySelectorAll('.tk-row'), refreshUses); });
    }
    if (!$('tk-rows').children.length) addRow();
  }
  function fillPicker(d) {
    var sel = d.querySelector('.tk-pick'), cur = sel.value;
    if (!DATA.cat || sel.querySelector('optgroup')) return;
    var g = document.createElement('optgroup'); g.label = 'Catalogo Gowan';
    DATA.cat.prodotti.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'it'); }).forEach(function (p) {
      var o = document.createElement('option'); o.value = p.nome; o.textContent = p.nome + (p.tipo ? ' — ' + p.tipo : ''); g.appendChild(o);
    });
    sel.insertBefore(g, sel.querySelector('option[value="__altro"]'));
    sel.value = cur;
  }
  function product(name) { return DATA.cat && CS && CS.prodotti[name] != null ? DATA.cat.prodotti[CS.prodotti[name]] : null; }
  function coadiuvante(name) { return ((DATA.cat && DATA.cat.coadiuvanti) || []).filter(function (c) { return c.nome === name; })[0] || null; }
  function addRow(pre) {
    if ($('tk-rows').children.length >= 8) return null;
    var d = document.createElement('div'); d.className = 'reader tk-row';
    d.innerHTML = '<label>Prodotto<select class="tk-pick"><option value="">Scegli dal catalogo Gowan…</option><option value="__altro">Altro prodotto: scrivo i dati dell\'etichetta</option></select></label>' +
      '<p class="muted tk-info"></p>' +
      '<label class="tk-use-l" hidden>Uso registrato sulla coltura <span class="muted">(propone la dose)</span><select class="tk-use"></select></label>' +
      '<div class="tk-manual" hidden><label>Nome commerciale<input class="tk-name" maxlength="120"></label>' +
      '<div class="row"><label>Formulazione<select class="tk-form">' + DATA.rules.formulation_order.order.map(function (f) { return opt(f.id, f.label); }).join('') + '</select></label>' +
      '<label>Tipo<select class="tk-cat">' + DATA.rules.categories.map(function (c) { return opt(c.id, c.label); }).join('') + '</select></label></div>' +
      '<div class="row"><label>Dose massima in etichetta <span class="muted">(stessa unità)</span><input class="tk-max" type="number" min="0" step="any" inputmode="decimal"></label>' +
      '<label>Rame g/kg o g/l <span class="muted">(rameici)</span><input class="tk-cug" type="number" min="0" step="any" inputmode="decimal"></label></div></div>' +
      '<div class="row"><label>Dose<input class="tk-dose" type="number" min="0" step="any" inputmode="decimal"></label>' +
      '<label>Unità<select class="tk-unit">' + UNITS.map(function (u) { return opt(u, u); }).join('') + '</select></label></div>' +
      '<p class="muted tk-range"></p><p><button type="button" class="secondary tk-del">Rimuovi</button></p>';
    d.querySelector('.tk-form').value = 'OTHER';
    d.querySelector('.tk-del').addEventListener('click', function () { d.remove(); });
    d.querySelector('.tk-pick').addEventListener('change', function () { pickProduct(d); });
    d.querySelector('.tk-use').addEventListener('change', function () { applyUse(d); });
    $('tk-rows').appendChild(d);
    fillPicker(d);
    if (pre) {
      if (product(pre.name) || coadiuvante(pre.name)) { d.querySelector('.tk-pick').value = pre.name; pickProduct(d, true); }
      else { d.querySelector('.tk-pick').value = '__altro'; pickProduct(d, true); d.querySelector('.tk-name').value = pre.name; }
      d.querySelector('.tk-dose').value = pre.dose;
      d.querySelector('.tk-unit').value = pre.unit;
      d.dataset.max = pre.label_max != null ? pre.label_max : '';
      d.dataset.maxha = pre.label_max_ha ? JSON.stringify(pre.label_max_ha) : '';
      d.dataset.form = pre.formulation || 'OTHER'; d.dataset.cat = pre.category || 'altro'; d.dataset.cug = pre.copper_g_per_unit || '';
      if (pre.uso != null && d.querySelector('.tk-use option[value="' + pre.uso + '"]')) d.querySelector('.tk-use').value = String(pre.uso);
      d.querySelector('.tk-range').textContent = pre.label_max != null ? 'Dose massima di etichetta: ' + fmtN(pre.label_max) + ' ' + pre.unit +
        (pre.label_max_ha ? ' (al massimo ' + fmtN(pre.label_max_ha.value) + ' ' + pre.label_max_ha.unit + ')' : '') + '.' : '';
    }
    return d;
  }
  var FORM_LABEL = function (id) { var f = DATA.rules.formulation_order.order.filter(function (x) { return x.id === id; })[0]; return f ? f.label : id; };
  function pickProduct(d, keep) {
    var v = d.querySelector('.tk-pick').value, man = d.querySelector('.tk-manual'), info = d.querySelector('.tk-info');
    d.dataset.max = d.dataset.maxha = d.dataset.cug = ''; d.dataset.form = 'OTHER'; d.dataset.cat = 'altro';
    info.textContent = ''; d.querySelector('.tk-range').textContent = '';
    man.hidden = v !== '__altro';
    var p = product(v), c = coadiuvante(v);
    if (p) {
      d.dataset.form = p.form || 'OTHER'; d.dataset.cat = p.categoria || 'altro'; d.dataset.cug = p.rame_g || '';
      info.textContent = [FORM_LABEL(p.form || 'OTHER'), p.tipo, p.rame_g ? 'rame ' + fmtN(p.rame_g) + (p.liquido ? ' g/l' : ' g/kg') : null, p.bio ? 'BIO' : null].filter(Boolean).join(' · ');
    }
    if ((v === 'MAGO' || (c && !p)) && c && c.dose_hl && !keep) {
      d.dataset.form = 'ADJ'; d.querySelector('.tk-unit').value = 'ml/hl'; d.querySelector('.tk-dose').value = c.dose_hl[0];
      d.dataset.max = c.dose_hl[1]; d.dataset.maxha = JSON.stringify({ value: c.max_ha / 1000, unit: 'l/ha' });
      d.querySelector('.tk-range').textContent = 'Dose di etichetta: ' + c.dose + '.';
    }
    refreshUses(d);
  }
  function refreshUses(d) {
    var p = product(d.querySelector('.tk-pick').value), crop = $('tk-crop').value, lab = d.querySelector('.tk-use-l'), sel = d.querySelector('.tk-use');
    lab.hidden = true; sel.innerHTML = '';
    if (!p) return;
    if (!crop) { if (!d.querySelector('.tk-range').textContent) d.querySelector('.tk-range').textContent = 'Indica la coltura al passo 1 per vedere gli usi registrati e le dosi.'; return; }
    var ci = CS.colture[crop] ? CS.colture[crop].i : -1, pi = CS.prodotti[p.nome], seen = {}, opts = [];
    DATA.cat.usi.forEach(function (u, i) {
      if (u.p !== pi || u.c !== ci) return;
      var label = DATA.cat.testi[u.a] + (u.s === 'serra' ? ' (serra)' : '') + ' — ' + ([u.hl ? doseTxt(u.hl) : null, u.ha ? doseTxt(u.ha) : null].filter(Boolean).join(' · ') || 'dose: vedi etichetta');
      if (seen[label]) return; seen[label] = 1;
      opts.push(opt(i, label));
    });
    if (!opts.length) { d.querySelector('.tk-range').textContent = 'Nessun uso registrato di ' + p.nome + ' su ' + crop + ': controlla l\'etichetta.'; return; }
    sel.innerHTML = '<option value="">Scegli l\'avversità</option>' + opts.join('');
    lab.hidden = false;
  }
  function doseTxt(r) { return (r[3] ? 'max ' : '') + (r[0] === r[1] || r[3] ? fmtN(r[1]) : fmtN(r[0]) + '-' + fmtN(r[1])) + ' ' + r[2]; }
  var TO_TANK = { 'g/hl': ['g/hl', 1], 'kg/hl': ['g/hl', 1000], 'ml/hl': ['ml/hl', 1], 'l/hl': ['ml/hl', 1000],
                  'g/ha': ['g/ha', 1], 'kg/ha': ['kg/ha', 1], 'ml/ha': ['ml/ha', 1], 'l/ha': ['l/ha', 1] };
  function applyUse(d) {
    var i = d.querySelector('.tk-use').value;
    if (i === '') return;
    var u = DATA.cat.usi[Number(i)];
    if (!u.hl && !u.ha) { d.querySelector('.tk-range').textContent = 'Per questo uso la dose non è sul sito Gowan: leggila nell\'etichetta e scrivila qui.'; return; }
    // con la dose a ettaro in etichetta si propone quella: l'etichetta chiede di rispettarla con qualunque volume d'acqua
    var r = u.ha || u.hl, t = TO_TANK[r[2]];
    d.querySelector('.tk-unit').value = t[0];
    d.querySelector('.tk-dose').value = Math.round((r[3] ? r[1] : r[0]) * t[1] * 1000) / 1000;
    d.dataset.max = Math.round(r[1] * t[1] * 1000) / 1000;
    d.dataset.maxha = '';
    var x = ['Dose di etichetta: ' + [u.hl ? doseTxt(u.hl) : null, u.ha ? doseTxt(u.ha) : null].filter(Boolean).join(' · ')];
    if (u.phi != null) x.push('intervallo di sicurezza ' + (u.phi === 0 ? 'non necessario' : u.phi + ' giorni'));
    if (u.phi_fase) x.push((DATA.cat.regole.limiti_fase[u.phi_fase] || {}).testo || u.phi_fase);
    if (u.n_max) x.push('al massimo ' + u.n_max + ' trattamenti');
    d.querySelector('.tk-range').textContent = x.join('; ') + '. Proposta la dose minima' + (u.ha ? ' a ettaro' : '') + ': modificala entro i limiti.';
  }
  function fillTank(rows, crop, opz) {
    ready.then(function () {
      initTank();
      $('tk-rows').innerHTML = '';
      if (opz.botte) $('tk-vol').value = opz.botte;
      if (opz.acqua) $('tk-wha').value = opz.acqua;
      catReady.then(function () { $('tk-crop').value = crop || ''; rows.forEach(function (r) { addRow(r); }); }, function () { rows.forEach(function (r) { addRow(r); }); });
      $('tk-out').innerHTML = '';
      showTab('tank');
    });
  }
  $('tk-add').addEventListener('click', function () { ready.then(function () { addRow(); }); });
  $('tk-calc').addEventListener('click', function () {
    var products = Array.prototype.map.call(document.querySelectorAll('.tk-row'), function (r) {
      var v = r.querySelector('.tk-pick').value, manual = v === '__altro' || v === '';
      var maxha = r.dataset.maxha ? JSON.parse(r.dataset.maxha) : null;
      return { name: manual ? (r.querySelector('.tk-name').value.trim() || 'Prodotto') : v, dose: num(r.querySelector('.tk-dose').value),
        unit: r.querySelector('.tk-unit').value, formulation: manual ? r.querySelector('.tk-form').value : (r.dataset.form || 'OTHER'),
        category: manual ? r.querySelector('.tk-cat').value : (r.dataset.cat || 'altro'),
        label_max: manual ? num(r.querySelector('.tk-max').value) : num(r.dataset.max),
        copper_g_per_unit: manual ? num(r.querySelector('.tk-cug').value) : num(r.dataset.cug), label_max_ha: manual ? null : maxha };
    });
    var j, vol = num($('tk-vol').value);
    try {
      j = Sprayer.computeTank(vol, products, num($('tk-wha').value), num($('tk-temp').value), num($('tk-cu').value), DATA.rules);
    } catch (e) { $('tk-out').innerHTML = '<div class="card warn">' + esc(e.message) + '</div>'; return; }
    var h = '<section class="card"><h2>Risultato</h2>';
    j.errors.forEach(function (e) { h += '<div class="warn lab">' + esc(e) + '</div>'; });
    if (j.area_ha != null) h += '<p class="big">Una botte da ' + esc(vol) + ' l tratta ' + esc(fmtN(j.area_ha)) + ' ha <span class="muted">(' + Math.round(j.area_ha * 10000) + ' m²)</span></p>';
    var left = j.products.slice();
    var take = function (name) { for (var i = 0; i < left.length; i++) if (left[i].name === name) return left.splice(i, 1)[0]; return null; };
    h += '<h3>Come preparare la botte</h3><ol class="prep"><li>Riempi la botte d\'acqua per circa metà e accendi l\'agitatore.</li>';
    j.order.forEach(function (o) {
      var p = take(o.name);
      if (p) h += '<li>Aggiungi <strong>' + esc(fmtN(p.amount.value) + ' ' + p.amount.unit) + '</strong> di <strong>' + esc(o.name) + '</strong>' + (p.over_label ? ' ⚠' : '') +
        ' <span class="muted">(' + esc(o.formulation) + ')</span> e aspetta che sia ben sciolto o disperso.</li>';
    });
    h += '<li>Completa con l\'acqua fino a ' + esc(vol) + ' litri, sempre con l\'agitatore acceso, e tratta subito.</li></ol>';
    h += '<table><tr><th>Prodotto</th><th class="n">Nella botte</th><th class="n">Per ettaro</th></tr>';
    j.products.forEach(function (p) {
      h += '<tr><td>' + esc(p.name) + (p.over_label ? ' ⚠' : '') + '<br><span class="muted">' + esc(fmtN(p.dose) + ' ' + p.unit) + '</span></td><td class="n"><strong>' +
        esc(fmtN(p.amount.value) + ' ' + p.amount.unit) + '</strong></td><td class="n">' + (p.per_ha ? esc(fmtN(p.per_ha.value) + ' ' + p.per_ha.unit) : '–') + '</td></tr>';
    });
    h += '</table>';
    if (j.copper_kg_ha != null) h += '<p>Rame metallo distribuito: <strong>' + esc(fmtN(j.copper_kg_ha)) + ' kg/ha</strong></p>';
    if (j.warnings.length) h += '<h3>Attenzioni</h3>';
    j.warnings.forEach(function (w) { h += '<div class="warn' + (w.level === 'incompatibile' ? ' lab' : '') + '">' + esc(w.text).replace(/(\d)\.(\d)/g, '$1,$2') + '</div>'; });
    h += '<details><summary>Regole generali di preparazione</summary><ul>' + j.procedure.map(function (p) { return '<li>' + esc(p.text) + '</li>'; }).join('') + '</ul></details>';
    var ids = {};
    j.warnings.forEach(function (w) { w.sources.forEach(function (s) { ids[s] = 1; }); });
    j.order_sources.forEach(function (s) { ids[s] = 1; });
    j.procedure.forEach(function (p) { p.sources.forEach(function (s) { ids[s] = 1; }); });
    var links = srcLinksIds(Object.keys(ids));
    if (links) h += '<p class="muted">Fonti: ' + links + '</p>';
    h += '<p class="muted">' + esc(j.legal_note) + '</p></section>';
    $('tk-out').innerHTML = h;
  });

  // ------------------------------------------------------------------ info
  // risultati del modello pubblicato sulle foto di campo (configs/valutazione_web.yaml)
  function valHtml() {
    var v = DATA.val, R = DATA.readers;
    if (!v || !R) return '';
    var names = { plant: 'Coltura', disease: 'Malattia', pest: 'Insetti e acari', deficiency: 'Carenze' };
    var h = '<table><tr><th>Lettore e foto di prova</th><th class="n">Giuste</th></tr>';
    ['plant', 'disease', 'pest', 'deficiency'].forEach(function (hd) {
      if (!R[hd]) return;
      var nNuove = hd === 'plant' && window.ColtureNuove && ColtureNuove.attivo() ? ColtureNuove.nuove().length : 0;  // colture del lettore supplementare: non fanno parte di queste misure
      h += '<tr><td colspan="2"><strong>' + names[hd] + '</strong> <span class="muted">(' + (R[hd].classes.length - nNuove) + ' classi' + (nNuove ? ' del modello, più ' + nNuove + ' colture nuove con un lettore supplementare' : '') + '; prova mista con foto di laboratorio: ' + pct(R[hd].test_accuracy) + (R[hd].test_note ? ', ' + esc(R[hd].test_note) : '') + ')</span></td></tr>';
      v.prove.filter(function (p) { return p.lettore === hd; }).forEach(function (p) {
        h += '<tr><td>' + esc(p.nome) + (p.prima ? ' <span class="muted">¹</span>' : '') + '</td><td class="n">' + pct(p.accuratezza) + '</td></tr>';
      });
    });
    return h + '</table><p class="muted">Modello ' + esc(v.modello) + ' del ' + esc(v.data.split('-').reverse().join('/')) + '. La prova mista include foto di laboratorio ed è ottimistica; ' +
      'le foto di campo sono più vicine all\'uso reale. La prova "esperti del Sud" usa foto di bollettini, riviste e tesi (legno, cancri, essudati) che il modello non ha mai visto: ' +
      'è la più difficile e mostra dove serve ancora lavoro.' + (v.prove.some(function (p) { return p.prima; }) ? ' ¹ Misurata su un modello precedente.' : '') + ' Le carenze hanno pochi esempi: indicazione preliminare. Quando il lettore non è sicuro mostra più ipotesi invece di una sola.</p>';
  }
  function quizHtml() {
    var q = DATA.quiz || [];
    if (!q.length) return '';
    var cls = {}, sud = 0;
    q.forEach(function (x) { cls[x.head + '|' + x.label] = 1; if (x.sud) sud++; });
    return '<p>Quiz: <strong>' + q.length.toLocaleString('it-IT') + ' foto</strong> di ' + Object.keys(cls).length + ' colture, malattie, carenze e insetti; ' +
      Math.round(sud / q.length * 100) + '% su colture tipiche del Sud Italia e della Calabria, che escono in 7 domande su 10.</p>';
  }

  function renderInfo() {
    $('info').innerHTML = '<h2>Aiuta a migliorare la rete</h2>' +
      '<p>Contributi salvati in questo telefono: <strong id="cb-count">0</strong>.</p>' +
      '<p class="muted">Inviali al responsabile del progetto (mail, WhatsApp, Drive): servono a riaddestrare la rete sulle foto reali dei campi calabresi e siciliani.</p>' +
      '<div class="row"><button type="button" id="cb-export">Invia contributi</button><button type="button" class="secondary" id="cb-clear" hidden>Svuota elenco</button></div>' +
      '<p class="muted" id="cb-export-status"></p>' +
      '<details class="more" id="info-aiuto"><summary>Se l\'app si blocca o si chiude</summary>' +
      '<p class="muted">L\'analisi usa molta memoria. Se l\'app si chiude o resta ferma: chiudi le altre app e le schede del browser, riapri l\'app e fotografa una pianta alla volta. Se continua, tocca «Ripara l\'app» (con internet attivo): toglie le copie vecchie e riparte; il modello resta nel telefono.</p>' +
      '<div class="row"><button type="button" class="secondary" id="ai-ripara">Ripara l\'app</button><button type="button" class="secondary" id="ai-registro-vuota" hidden>Cancella il registro</button></div>' +
      '<p class="muted small" id="ai-registro"></p></details>' +
      '<details class="more"><summary>Come funziona</summary>' +
      '<p><strong>Lettore.</strong> Una rete neurale riconosce coltura, malattia o danno, carenze e insetti. Usa quattro estrattori di immagini: DINOv2 ed EfficientNet-B0, BioCLIP (organismi viventi) e l\'estrattore di Pl@ntNet addestrato su circa 1,4 milioni di foto della flora dell\'Europa sud-occidentale (PlantCLEF 2024, Goëau, Bonnet, Joly e altri, Zenodo 10.5281/zenodo.10848263, licenza CC BY 4.0). Per ogni domanda decidono più lettori calibrati, addestrati da un gruppo più grande di lettori, e ne conta la media. ' +
      'La rete gira nel browser con ONNX Runtime Web: la foto non lascia il dispositivo. È addestrata su raccolte scientifiche aperte e su foto di campo del Sud Italia, anche di ARSAC, riviste e tesi, verificate a vista una per una.</p>' +
      '<div id="info-secondo">' + secondoInfo() + '</div>' +
      '<div id="info-val">' + valHtml() + '</div>' +
      '<p><strong>Consigli.</strong> Scegli coltura, avversità, fase e situazione: l\'app ordina i prodotti Gowan registrati come un tecnico della difesa integrata e prepara la ricetta. ' +
      '<p><strong>Calendario.</strong> Da coltura, avversità (o carenza), fase di partenza e data di raccolta prepara le date dei trattamenti: rispetta numero massimo e intervalli dell\'etichetta, limiti del Disciplinare (anche quelli comuni a un gruppo di sostanze), carenze, fasi ammesse, alternanza FRAC/IRAC e rame massimo; si può aggiungere al calendario del telefono.</p>' +
      'Non è una rete neurale: sono regole scritte con le loro fonti, cioè etichette, programmi Gowan, Disciplinare della Calabria e banca dati UE. Ogni prodotto mostra il motivo della sua posizione.</p>' +
      '<p><strong>Botte.</strong> Prodotti dal catalogo Gowan o scritti a mano: quantità per la botte e per ettaro, ordine di carico, incompatibilità, rame, limiti di etichetta.</p>' +
      '<div id="info-quiz">' + quizHtml() + '</div>' +
      '</details><details class="more"><summary>Fonti dei dati</summary><ul>' +
      '<li>PlantVillage (Hughes e Salathé, 2015); PlantDoc (Singh et al., 2020, CC BY 4.0); PlantWild; dataset Project-AgML (UC Davis, CC BY 4.0 / MIT) e iNatAg</li>' +
      '<li>iNaturalist e Observation.org: foto con licenza aperta e autore citato, con le osservazioni della Calabria e dell\'Italia per prime</li>' +
      '<li>Bugwood (Università della Georgia), DiaMOS, FieldVitis, virus della vite</li>' +
      '<li>Dataset aperti di campo (CC BY 4.0) da Mendeley Data e Zenodo: esca della vite (Università Politecnica delle Marche), agrumi di Fès, limone, peronospora della vite (Merlot; Spagna e Norvegia), peperone (progetto EU EWA-BELT)</li>' +
      '<li>Solo per l\'addestramento, non ripubblicate: foto di ARSAC, Servizio fitosanitario, riviste, tesi UNIRC, Europe PMC e dispense universitarie, verificate a vista una per una (art. 70-ter, legge sul diritto d\'autore)</li>' +
      '<li>IP102 (Wu et al., 2019): solo uso accademico; EPPO Global Database: uso didattico</li></ul>' +
      '<p class="muted">Conoscenze agronomiche: Disciplinare di produzione integrata della Regione Calabria 2026 (aggiornamento di agosto), bollettini ARSAC, schede EPPO, EFSA, banca dati UE dei pesticidi, etichette e programmi Gowan Italia, Università Mediterranea di Reggio Calabria e altre università del Sud. Elenco completo e livello di verifica nel repository.</p>' +
      '</details><details class="more"><summary>Norme e aggiornamenti</summary><p class="muted" id="info-norme">' + esc(normeText()) + '</p>' +
      '<p class="muted">Ogni giorno un controllo automatico cerca un nuovo Disciplinare della Calabria sul sito ARSAC e lo stato delle sostanze attive nella banca dati UE, ogni settimana le etichette Gowan; le novità diventano una proposta di aggiornamento che una persona controlla prima della pubblicazione.</p>' +
      '</details><h2 style="margin-top:16px">Avvertenze</h2><p class="muted">Strumento di supporto alla decisione, non una diagnosi. Per virus, viroidi, batteri e nematodi serve la conferma di laboratorio. Dosi e compatibilità dei prodotti sono quelle dell\'etichetta autorizzata.</p>' +
      '<p class="muted">Motore: ONNX Runtime Web 1.20.1 (licenza MIT). Codice: <a href="https://github.com/ringhiosaverio-code/riconoscimentopiantemalattiecarenze" target="_blank" rel="noopener">repository</a>, licenza Apache-2.0.</p>';
  }
  window.__plantcareAvviato = true;  // la guardia (app/guardia.js) sa che l'app è partita
})();
