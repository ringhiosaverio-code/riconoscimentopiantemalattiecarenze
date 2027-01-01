/* Sezione «Calendario», mese per mese: app/data/calendario.json (da configs/calendario_mesi.yaml con scripts/calendario_mesi.py).
   Difesa: criteri, sostanze e prodotti vengono dal catalogo dell'app (Disciplinare della Calabria); semine, raccolte,
   lavori e segnalazioni ARSAC sono quelli scritti nelle fonti.
   Zona: con una zona scelta (le otto aree dei bollettini ARSAC più la Sila) si scarica app/data/calendario_zone.json
   (da configs/calendario_zone.yaml con scripts/calendario_zone.py): testi dei bollettini di area, colture e avvisi della zona;
   le voci legate a un'altra zona si nascondono. */
(function () {
  'use strict';
  var MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  var GRUPPI = [['tutto', 'Tutto'], ['olivo', 'Olivo'], ['agrumi', 'Agrumi'], ['vite', 'Vite'], ['frutta', 'Frutta'], ['orto', 'Orto'], ['campo', 'Campo e foraggi']];
  var NOMI = { olivo: 'Olivo', agrumi: 'Agrumi', vite: 'Vite', frutta: 'Frutta', orto: 'Orto', campo: 'Campo' };
  var KEY = 'plantcare-cal-gruppo', KEYZ = 'plantcare-cal-zona';
  var COLT = { olivo: 'Olivo', agrumi: 'Agrumi', vite: 'Vite', kiwi: 'Kiwi' };
  var ctx = null, mese = null, gruppo = 'tutto', zona = '', zd = null;  // zd: dati delle zone (null = da scaricare, false = non disponibili)

  function esc(s) { return ctx.esc(s); }
  function inCorso() { return new Date().getMonth() + 1; }
  function ricordato() { try { return localStorage.getItem(KEY) || 'tutto'; } catch (e) { return 'tutto'; } }
  function ricorda(g) { try { localStorage.setItem(KEY, g); } catch (e) { /* senza memoria si va avanti */ } }
  function zonaRicordata() { try { return localStorage.getItem(KEYZ) || ''; } catch (e) { return ''; } }
  function ricordaZona(z) { try { if (z) localStorage.setItem(KEYZ, z); else localStorage.removeItem(KEYZ); } catch (e) { /* senza memoria si va avanti */ } }
  function nomeZona(id) {
    var z = ((ctx && ctx.dati.zone) || []).filter(function (x) { return x.id === id; })[0];
    return z ? z.nome : id;
  }

  // le voci del mese (e del gruppo scelto), nell'ordine dei gruppi
  // con una zona scelta (z) restano le voci di tutte le zone e quelle legate proprio a quella zona
  function delMese(dati, sezione, m, g, z) {
    var ordine = GRUPPI.map(function (x) { return x[0]; });
    return (dati[sezione] || []).filter(function (v) {
      return v.mesi.indexOf(m) >= 0 && (g === 'tutto' || v.gruppo === g) && (!z || !v.zone || v.zone.indexOf(z) >= 0);
    })
      .map(function (v, i) { return { v: v, i: i }; })
      .sort(function (a, b) { return ordine.indexOf(a.v.gruppo) - ordine.indexOf(b.v.gruppo) || a.i - b.i; })
      .map(function (x) { return x.v; });
  }

  function breve(f) {
    if (f.lezione) return 'lezione «' + f.titolo + '»';
    if (/^ARSAC, boll/.test(f.titolo)) return 'bollettini ARSAC ' + (f.titolo.match(/\d{4}/) || [''])[0];
    return f.titolo.split(',')[0];
  }
  function breveZona(f) {  // «ARSAC, Bilancio fitosanitario degli agrumi… (4 dicembre 2025)» → «Bilancio fitosanitario degli agrumi…»
    if (f.lezione) return 'lezione «' + f.titolo + '»';
    var t = f.titolo.replace(/^(ARSAC|Regione Calabria), /, '').replace(/\s*\(.*$/, '');
    return t.length > 52 ? t.slice(0, t.lastIndexOf(' ', 50)) + '…' : t;
  }
  function fontiHtml(ids, F, corto) {
    F = F || ctx.dati.fonti;
    return '<span class="cal-fonti">Fonte: ' + ids.map(function (id) {
      var f = F[id];
      if (!f) return '';
      var nome = (corto || breve)(f);
      return f.lezione ? '<a href="#" class="go-lez" data-lz="' + esc(f.lezione) + '">' + esc(nome) + '</a>'
        : '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" title="' + esc(f.titolo) + '">' + esc(nome) + '</a>';
    }).filter(Boolean).join(' · ') + '</span>';
  }
  function chip(g) { return '<span class="cal-chip cg-' + g + '">' + NOMI[g] + '</span>'; }
  function nomeBreve(s) { return String(s).replace(/\s*\(.*$/, '').trim(); }

  // il dettaglio di una voce di difesa si compone solo quando si apre (catalogo e prodotti)
  function dettaglio(v) {
    var cat = ctx.catalogo(), h = '<p>' + esc(v.testo) + '</p>';
    var righe = cat ? v.r.map(function (i) { return cat.righe[i]; }).filter(Boolean) : [];
    var r = righe.filter(function (x) { return /DA VINO/.test(x.coltura); })[0] || righe[0];
    if (r) {
      var crit = String(r.criteri || '').replace(/\s+/g, ' ').trim(), k = crit.search(/Soglia|Interventi chimici/);
      if (k > 0) crit = crit.slice(k);
      if (crit.length > 420) crit = crit.slice(0, crit.lastIndexOf(' ', 420)) + '…';
      var sost = r.sostanze.map(function (x) { return x.s.replace(/[()]/g, '').trim(); })
        .filter(function (s, i, a) { return s && !/:$|^dispositivi/i.test(s) && a.indexOf(s) === i; });
      if (crit) h += '<p class="muted"><strong>Disciplinare Calabria:</strong> ' + esc(crit) + '</p>';
      if (sost.length) h += '<p><strong>Sostanze ammesse:</strong> ' + esc(sost.slice(0, 12).join(', ')) + (sost.length > 12 ? '…' : '') + '</p>';
      var gowan = {}, altri = {};
      righe.forEach(function (x) {
        ctx.gowan(x).forEach(function (g) { gowan[g.nome] = g; });
        ctx.altri(x).forEach(function (g) { altri[g.nome] = g; });
      });
      var lista = function (o, n) {
        return Object.keys(o).slice(0, n).map(function (k) {
          var g = o[k];
          return '<a href="' + esc(g.pagina) + '" target="_blank" rel="noopener">' + esc(g.nome) + '</a> (' + esc(g.sostanza) + ')';
        }).join(', ');
      };
      if (Object.keys(gowan).length) h += '<p><strong>Prodotti Gowan:</strong> ' + lista(gowan, 6) + '</p>';
      if (Object.keys(altri).length) h += '<p><strong>Altri (Mormino):</strong> ' + lista(altri, 4) + '</p>';
    }
    h += '<div class="row"><button type="button" data-cons>Consiglio per la fase</button>' +
      '<button type="button" class="secondary" data-piano>Piano delle date</button></div>';
    if (v.lezione) h += '<p><a href="#" class="go-lez" data-lz="' + esc(v.lezione) + '">Video-lezione ▶</a></p>';
    return h + '<p class="small">' + fontiHtml(v.fonti) + '</p>';
  }

  function voceDifesa(v, i) {
    return '<details class="cal-v" data-i="' + i + '"><summary>' + chip(v.gruppo) + ' <strong>' + esc(nomeBreve(v.avversita)) + '</strong>' +
      '<span class="cal-coltura">' + esc(v.coltura.replace('-nettarine-percoche', '')) + '</span></summary><div class="cal-corpo"></div></details>';
  }
  function riga(v) {
    return '<li>' + chip(v.gruppo) + ' <strong>' + esc(v.coltura) + '</strong>' + (v.dove ? ' <span class="cal-dove">' + esc(v.dove) + '</span>' : '') +
      (v.zone ? ' <span class="cal-dove cal-zona">solo ' + esc(v.zone.map(nomeZona).join(' e ')) + '</span>' : '') +
      '<br>' + esc(v.testo) + '<br><span class="small">' + fontiHtml(v.fonti) + (v.lezione ? ' · <a href="#" class="go-lez" data-lz="' + esc(v.lezione) + '">video ▶</a>' : '') + '</span></li>';
  }
  function blocco(titolo, voci, vuoto) {
    return '<section class="card"><h2>' + titolo + (voci.length ? ' <span class="cal-n">' + voci.length + '</span>' : '') + '</h2>' +
      (voci.length ? '<ul class="cal-lista">' + voci.map(riga).join('') + '</ul>' : '<p class="muted">' + vuoto + '</p>') + '</section>';
  }

  // ---------------------------------------------------------------- zona (bollettini ARSAC di area, colture e avvisi)
  function dataIt(d) { var p = d.split('-'); return Number(p[2]) + ' ' + MESI[Number(p[1]) - 1].toLowerCase() + ' ' + p[0]; }
  // colture che hanno testi di zona: «tutto» le prende tutte, frutta, orto e campo nessuna
  function gruppoDi(coltura) {
    var c = String(coltura || '').toLowerCase();
    if (/^olivo/.test(c)) return 'olivo';
    if (/^vite|uva/.test(c)) return 'vite';
    if (/actinidia|kiwi/.test(c)) return 'kiwi';
    if (/agrum|arancio|limon|mandarin|clementin|bergamott|cedro|pompel|pomelo|kumquat|chinott|lime\b/.test(c)) return 'agrumi';
    return coltura ? 'altro' : 'tutto';
  }
  function bollettiniDelMese(z, id, m, g) {
    var per = (z.bol && z.bol[id]) || {}, out = [];
    Object.keys(COLT).forEach(function (c) {
      if (g !== 'tutto' && g !== c) return;
      (per[c] || []).forEach(function (v) { if (Number(v.d.slice(5, 7)) === m) out.push({ c: c, v: v }); });
    });
    return out;
  }
  function voceBollettino(x, z) {
    var v = x.v;
    return '<li><strong>' + COLT[x.c] + '</strong> · ' + dataIt(v.d) + (v.n ? ' <span class="muted">(bollettino n. ' + v.n + ')</span>' : '') +
      (v.f ? '<br><span class="cal-k">Fase:</span> ' + esc(v.f) : '') + (v.s ? '<br><span class="cal-k">Situazione:</span> ' + esc(v.s) : '') +
      '<br><span class="small"><a href="' + esc(z.base + v.u) + '" target="_blank" rel="noopener">Bollettino ARSAC (PDF)</a></span></li>';
  }
  function listaFatti(voci, z) {
    return '<ul class="cal-lista">' + voci.map(function (a) {
      return '<li>' + esc(a.t) + '<br><span class="small">' + fontiHtml(a.f, z.fonti, breveZona) + '</span></li>';
    }).join('') + '</ul>';
  }
  // scheda della zona per un mese e un gruppo (g: olivo, agrumi, vite, kiwi, tutto, oppure altro = nessun testo di bollettino)
  function zonaHtml(z, id, m, g) {
    var zn = (z.zone || []).filter(function (x) { return x.id === id; })[0];
    if (!zn) return '';
    var nome = MESI[m - 1].toLowerCase(), bol = bollettiniDelMese(z, id, m, g);
    var avvisi = zn.avvisi.filter(function (a) { return !a.mesi || a.mesi.indexOf(m) >= 0; });
    var h = '<h2>' + esc(zn.nome) + '</h2><p class="muted small">' + esc(zn.arsac) +
      (zn.luoghi.length ? ' · località dei bollettini: ' + esc(zn.luoghi.join(', ')) : '') + '</p>';
    h += '<h3>Cosa scrive l\'ARSAC a ' + nome + ' in questa zona</h3>';
    if (bol.length) h += '<ul class="cal-lista">' + bol.map(function (x) { return voceBollettino(x, z); }).join('') + '</ul>' +
      '<p class="muted small">Testi dei bollettini di area, copiati così come sono: stagioni 2020 e 2021.</p>';
    else if (!zn.col.length) h += '<p class="muted">Per questa zona l\'ARSAC non ha un bollettino di area.</p>';
    else if (g === 'altro') h += '<p class="muted">I bollettini di area riguardano olivo, agrumi e vite: per questa coltura non c\'è un testo di zona.</p>';
    else if (g !== 'tutto' && zn.col.indexOf(g) < 0) h += '<p class="muted">Per ' + (COLT[g] || 'questa coltura').toLowerCase() + ' in questa zona non ho bollettini di area: l\'ARSAC segue ' +
      zn.col.map(function (c) { return COLT[c].toLowerCase(); }).join(', ') + '.</p>';
    else h += '<p class="muted">Tra i bollettini di area che ho letto (2020 e 2021) non ce ne sono per ' + nome + '.</p>';
    if (avvisi.length) h += '<h3>Da sapere a ' + nome + '</h3>' + listaFatti(avvisi, z);
    if (zn.colture.length) h += '<details class="scheda"><summary>Cosa si coltiva e cosa c\'è di particolare</summary>' + listaFatti(zn.colture, z) + '</details>';
    return h + '<p class="muted small">' + esc(z.avvertenza) + '</p>';
  }
  function carica() {
    if (zd !== null || !ctx.zone) return;
    ctx.zone().then(function (d) { zd = d; disegna(); }, function () { zd = false; disegna(); });
  }
  function zonaBox() {
    if (!zona) return '';
    if (zd === null) return '<section class="card cal-zonabox"><p class="muted">Carico i dati della zona…</p></section>';
    if (zd === false) return '<section class="card cal-zonabox"><p class="muted">Dati della zona non disponibili: controlla la rete e riprova.</p></section>';
    return '<section class="card cal-zonabox">' + zonaHtml(zd, zona, mese, gruppo === 'frutta' || gruppo === 'orto' || gruppo === 'campo' ? 'altro' : gruppo) + '</section>';
  }

  function disegna() {
    var el = ctx.el, d = ctx.dati, nome = MESI[mese - 1].toLowerCase();
    var difesa = delMese(d, 'difesa', mese, gruppo, zona), vuoto = 'Per ' + nome + ' le fonti non indicano niente' + (gruppo === 'tutto' ? '.' : ' in questo gruppo.');
    var campo = d.campo.filter(function (c) { return c.mese === mese; });
    el.innerHTML = '<section class="card cal-testa"><div class="cal-mese"><button type="button" class="secondary" data-passo="-1" aria-label="Mese precedente">‹</button>' +
      '<h2>' + MESI[mese - 1] + (mese === inCorso() ? '<span class="cal-ora">questo mese</span>' : '') + '</h2>' +
      '<button type="button" class="secondary" data-passo="1" aria-label="Mese successivo">›</button></div>' +
      '<label class="cal-zsel">Zona <select id="cm-zona"><option value="">Tutta la Calabria</option>' + (d.zone || []).map(function (z) {
        return '<option value="' + esc(z.id) + '"' + (z.id === zona ? ' selected' : '') + '>' + esc(z.nome) + '</option>';
      }).join('') + '</select></label>' +
      '<div class="salta cal-gruppi" role="group" aria-label="Coltura">' + GRUPPI.map(function (g) {
        return '<button type="button" data-g="' + g[0] + '" aria-pressed="' + (g[0] === gruppo) + '">' + g[1] + '</button>';
      }).join('') + '</div></section>' + zonaBox() +
      '<section class="card"><h2>Da controllare e trattare' + (difesa.length ? ' <span class="cal-n">' + difesa.length + '</span>' : '') + '</h2>' +
      (difesa.length ? difesa.map(voceDifesa).join('') : '<p class="muted">' + vuoto + '</p>') + '</section>' +
      blocco('Da seminare e trapiantare', delMese(d, 'semine', mese, gruppo, zona), vuoto) +
      blocco('Da raccogliere', delMese(d, 'raccolte', mese, gruppo, zona), vuoto) +
      blocco('Lavori', delMese(d, 'lavori', mese, gruppo, zona), vuoto) +
      (campo.length ? '<section class="card"><details class="scheda"><summary>Cosa ha segnalato l\'ARSAC a ' + nome + '</summary><ul class="cal-lista">' +
        campo.map(function (c) { return '<li><strong>' + c.anno + '</strong> · ' + esc(c.testo) + '<br><span class="small">' + fontiHtml([c.fonte]) + '</span></li>'; }).join('') +
        '</ul></details></section>' : '') +
      '<p class="muted small">' + esc(d.avvertenza) + ' <a href="' + esc(d.bollettini) + '" target="_blank" rel="noopener">Bollettini ARSAC</a>.</p>';

    Array.prototype.forEach.call(el.querySelectorAll('[data-passo]'), function (b) {
      b.addEventListener('click', function () { mese = (mese - 1 + Number(b.getAttribute('data-passo')) + 12) % 12 + 1; disegna(); });
    });
    var sz = el.querySelector('#cm-zona');
    if (sz) sz.addEventListener('change', function () { impostaZona(sz.value); });
    Array.prototype.forEach.call(el.querySelectorAll('[data-g]'), function (b) {
      b.addEventListener('click', function () { gruppo = b.getAttribute('data-g'); ricorda(gruppo); disegna(); });
    });
    Array.prototype.forEach.call(el.querySelectorAll('details.cal-v'), function (x) {
      x.addEventListener('toggle', function () {
        var corpo = x.querySelector('.cal-corpo');
        if (!x.open || corpo.innerHTML) return;
        var v = difesa[+x.getAttribute('data-i')];
        corpo.innerHTML = dettaglio(v);
        corpo.querySelector('[data-cons]').addEventListener('click', function () { ctx.consigli(v.coltura, v.id); });
        corpo.querySelector('[data-piano]').addEventListener('click', function () { ctx.piano(v.coltura, v.id); });
      });
    });
    var scelto = el.querySelector('.cal-gruppi [aria-pressed="true"]');
    if (scelto && scelto.scrollIntoView && scelto.offsetLeft + scelto.offsetWidth > scelto.parentNode.clientWidth) {
      scelto.parentNode.scrollLeft = scelto.offsetLeft - 16;
    }
  }

  // la zona scelta vale per tutto il calendario (anche per il Piano dei trattamenti): si ricorda sul telefono
  function impostaZona(z) {
    zona = z || ''; ricordaZona(zona);
    if (ctx) { if (zona) carica(); disegna(); }
  }

  // ctx: el, dati, esc, catalogo(), gowan(riga), altri(riga), consigli(coltura, id), piano(coltura, id), zone() (dati delle zone)
  function monta(c) {
    ctx = c;
    if (mese === null) { mese = inCorso(); gruppo = ricordato(); zona = zonaRicordata(); }
    if (zona && !(ctx.dati.zone || []).some(function (x) { return x.id === zona; })) zona = '';
    if (zona) carica();
    disegna();
  }

  // da un'altra scheda: il mese in corso per quella coltura
  function scegli(g) { mese = inCorso(); gruppo = g; ricorda(g); if (ctx) disegna(); }

  window.CalendarioMese = { monta: monta, delMese: delMese, scegli: scegli, MESI: MESI, zonaHtml: zonaHtml, gruppoDi: gruppoDi,
    impostaZona: impostaZona, zonaCorrente: function () { return zona || zonaRicordata(); } };
})();
