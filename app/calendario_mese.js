/* Sezione «Calendario», mese per mese: app/data/calendario.json (da configs/calendario_mesi.yaml con scripts/calendario_mesi.py).
   Difesa: criteri, sostanze e prodotti vengono dal catalogo dell'app (Disciplinare della Calabria); semine, raccolte,
   lavori e segnalazioni ARSAC sono quelli scritti nelle fonti. */
(function () {
  'use strict';
  var MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  var GRUPPI = [['tutto', 'Tutto'], ['olivo', 'Olivo'], ['agrumi', 'Agrumi'], ['vite', 'Vite'], ['frutta', 'Frutta'], ['orto', 'Orto'], ['campo', 'Campo e foraggi']];
  var NOMI = { olivo: 'Olivo', agrumi: 'Agrumi', vite: 'Vite', frutta: 'Frutta', orto: 'Orto', campo: 'Campo' };
  var KEY = 'plantcare-cal-gruppo';
  var ctx = null, mese = null, gruppo = 'tutto';

  function esc(s) { return ctx.esc(s); }
  function inCorso() { return new Date().getMonth() + 1; }
  function ricordato() { try { return localStorage.getItem(KEY) || 'tutto'; } catch (e) { return 'tutto'; } }
  function ricorda(g) { try { localStorage.setItem(KEY, g); } catch (e) { /* senza memoria si va avanti */ } }

  // le voci del mese (e del gruppo scelto), nell'ordine dei gruppi
  function delMese(dati, sezione, m, g) {
    var ordine = GRUPPI.map(function (x) { return x[0]; });
    return (dati[sezione] || []).filter(function (v) { return v.mesi.indexOf(m) >= 0 && (g === 'tutto' || v.gruppo === g); })
      .map(function (v, i) { return { v: v, i: i }; })
      .sort(function (a, b) { return ordine.indexOf(a.v.gruppo) - ordine.indexOf(b.v.gruppo) || a.i - b.i; })
      .map(function (x) { return x.v; });
  }

  function breve(f) {
    if (f.lezione) return 'lezione «' + f.titolo + '»';
    if (/^ARSAC, boll/.test(f.titolo)) return 'bollettini ARSAC ' + (f.titolo.match(/\d{4}/) || [''])[0];
    return f.titolo.split(',')[0];
  }
  function fontiHtml(ids) {
    var F = ctx.dati.fonti;
    return '<span class="cal-fonti">Fonte: ' + ids.map(function (id) {
      var f = F[id];
      if (!f) return '';
      return f.lezione ? '<a href="#" class="go-lez" data-lz="' + esc(f.lezione) + '">' + esc(breve(f)) + '</a>'
        : '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" title="' + esc(f.titolo) + '">' + esc(breve(f)) + '</a>';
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
      '<br>' + esc(v.testo) + '<br><span class="small">' + fontiHtml(v.fonti) + (v.lezione ? ' · <a href="#" class="go-lez" data-lz="' + esc(v.lezione) + '">video ▶</a>' : '') + '</span></li>';
  }
  function blocco(titolo, voci, vuoto) {
    return '<section class="card"><h2>' + titolo + (voci.length ? ' <span class="cal-n">' + voci.length + '</span>' : '') + '</h2>' +
      (voci.length ? '<ul class="cal-lista">' + voci.map(riga).join('') + '</ul>' : '<p class="muted">' + vuoto + '</p>') + '</section>';
  }

  function disegna() {
    var el = ctx.el, d = ctx.dati, nome = MESI[mese - 1].toLowerCase();
    var difesa = delMese(d, 'difesa', mese, gruppo), vuoto = 'Per ' + nome + ' le fonti non indicano niente' + (gruppo === 'tutto' ? '.' : ' in questo gruppo.');
    var campo = d.campo.filter(function (c) { return c.mese === mese; });
    el.innerHTML = '<section class="card cal-testa"><div class="cal-mese"><button type="button" class="secondary" data-passo="-1" aria-label="Mese precedente">‹</button>' +
      '<h2>' + MESI[mese - 1] + (mese === inCorso() ? '<span class="cal-ora">questo mese</span>' : '') + '</h2>' +
      '<button type="button" class="secondary" data-passo="1" aria-label="Mese successivo">›</button></div>' +
      '<div class="salta cal-gruppi" role="group" aria-label="Coltura">' + GRUPPI.map(function (g) {
        return '<button type="button" data-g="' + g[0] + '" aria-pressed="' + (g[0] === gruppo) + '">' + g[1] + '</button>';
      }).join('') + '</div></section>' +
      '<section class="card"><h2>Da controllare e trattare' + (difesa.length ? ' <span class="cal-n">' + difesa.length + '</span>' : '') + '</h2>' +
      (difesa.length ? difesa.map(voceDifesa).join('') : '<p class="muted">' + vuoto + '</p>') + '</section>' +
      blocco('Da seminare e trapiantare', delMese(d, 'semine', mese, gruppo), vuoto) +
      blocco('Da raccogliere', delMese(d, 'raccolte', mese, gruppo), vuoto) +
      blocco('Lavori', delMese(d, 'lavori', mese, gruppo), vuoto) +
      (campo.length ? '<section class="card"><details class="scheda"><summary>Cosa ha segnalato l\'ARSAC a ' + nome + '</summary><ul class="cal-lista">' +
        campo.map(function (c) { return '<li><strong>' + c.anno + '</strong> · ' + esc(c.testo) + '<br><span class="small">' + fontiHtml([c.fonte]) + '</span></li>'; }).join('') +
        '</ul></details></section>' : '') +
      '<p class="muted small">' + esc(d.avvertenza) + ' <a href="' + esc(d.bollettini) + '" target="_blank" rel="noopener">Bollettini ARSAC</a>.</p>';

    Array.prototype.forEach.call(el.querySelectorAll('[data-passo]'), function (b) {
      b.addEventListener('click', function () { mese = (mese - 1 + Number(b.getAttribute('data-passo')) + 12) % 12 + 1; disegna(); });
    });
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

  // ctx: el, dati, esc, catalogo(), gowan(riga), altri(riga), consigli(coltura, id), piano(coltura, id)
  function monta(c) {
    ctx = c;
    if (mese === null) { mese = inCorso(); gruppo = ricordato(); }
    disegna();
  }

  // da un'altra scheda: il mese in corso per quella coltura
  function scegli(g) { mese = inCorso(); gruppo = g; ricorda(g); if (ctx) disegna(); }

  window.CalendarioMese = { monta: monta, delMese: delMese, scegli: scegli, MESI: MESI };
})();
