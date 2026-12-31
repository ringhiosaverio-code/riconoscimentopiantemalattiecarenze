/* Lezioni animate della scheda Corsi: come agiscono i prodotti (Gowan, Mormino, AIFAR) e come si capiscono malattie, insetti e carenze.
   I testi e le domande sono in app/data/lezioni.json (da configs/lezioni_*.yaml con scripts/lezioni.py); gli schemi disegnati sono in
   app/lezioni_scene.js. Qui ci sono: le funzioni pure (passi, ricerca dei prodotti, pagine in HTML) e il comando a passi con voce.
   Le funzioni pure si provano con node (tests/test_lezioni.py). */
(function (root) {
  'use strict';
  var Scene = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  var FORN = { gowan: 'Gowan', mormino: 'Mormino', aifar: 'AIFAR' };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // per cercare: minuscole, senza accenti, solo lettere e cifre
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim(); }

  // ---------------------------------------------------------------- i passi di uno schema
  // data-p = «2» (solo il passo 2), «2-4» (dal 2 al 4), «3-» (dal 3 in poi), «-3» (fino al 3), «1,4-5» (più intervalli)
  function intervalli(spec) {
    return String(spec).split(',').map(function (t) {
      var m = /^\s*(\d*)(-?)(\d*)\s*$/.exec(t);
      if (!m || (!m[1] && !m[3])) return null;
      var a = m[1] ? +m[1] : 1;
      return [a, m[2] ? (m[3] ? +m[3] : Infinity) : a];
    }).filter(Boolean);
  }
  function visibile(spec, p) { return intervalli(spec).some(function (r) { return p >= r[0] && p <= r[1]; }); }
  // per ogni passo 1..n, quanti elementi del disegno sono visibili (nessun passo deve restare vuoto)
  function elementiPerPasso(svg, n) {
    var re = /data-p="([^"]*)"/g, m, specs = [], out = [], p;
    while ((m = re.exec(svg))) specs.push(m[1]);
    for (p = 1; p <= n; p++) out.push(specs.filter(function (s) { return visibile(s, p); }).length);
    return out;
  }
  // il passo più alto nominato nel disegno (gli intervalli aperti non contano)
  function passoMassimo(svg) {
    var re = /data-p="([^"]*)"/g, m, mx = 0;
    while ((m = re.exec(svg))) intervalli(m[1]).forEach(function (r) { mx = Math.max(mx, r[0], isFinite(r[1]) ? r[1] : 0); });
    return mx;
  }
  function passiScene() {
    var o = {};
    Object.keys(Scene.scene).forEach(function (k) { o[k] = Scene.scene[k].passi; });
    return o;
  }
  // quanto resta fermo un passo quando si va da soli: il tempo di leggerlo
  function durataPasso(testo) { return Math.max(4500, Math.min(16000, 2800 + 62 * String(testo || '').length)); }

  // ---------------------------------------------------------------- dati
  function lezioneDa(dati, id) { return dati.lezioni.filter(function (l) { return l.id === id; })[0] || null; }
  function prodottoDa(dati, id) { return dati.prodotti.filter(function (p) { return p.id === id; })[0] || null; }
  function prodottoPerNome(dati, nome) { var n = norm(nome); return dati.prodotti.filter(function (p) { return norm(p.nome) === n; })[0] || null; }
  // «frac 3», «irac 3a», «frac m01», «frac p 07»: si cercano tra i codici interi, non tra le parole (così «frac 5» non trova
  // anche FRAC 50, «irac 3» trova IRAC 3A e «frac m1» trova FRAC M01)
  function codiceUnito(s) { return String(s).replace(/ /g, '').replace(/([a-z])0+(\d)/g, '$1$2'); }
  function haCodice(p, q) {
    return (p.codici || []).some(function (c) {
      var g = codiceUnito(norm(c));
      return g.indexOf(q) === 0 && (g.length === q.length || !(/\d$/.test(q) && /\d/.test(g.charAt(q.length))));
    });
  }
  function trovaProdotti(dati, q, forn) {
    var toks = norm(q).split(' ').filter(Boolean), codici = [], parole = [], i, c;
    for (i = 0; i < toks.length; i++) {
      if ((toks[i] === 'frac' || toks[i] === 'irac') && i + 1 < toks.length && /^[a-z0-9]{1,3}$/.test(toks[i + 1])) {
        c = toks[i] + toks[++i];
        if (/^[a-z]+$/.test(toks[i]) && i + 1 < toks.length && /^\d{1,3}[a-z]?$/.test(toks[i + 1])) c += toks[++i];  // «p 07»
        codici.push(codiceUnito(c));
      } else parole.push(toks[i]);
    }
    return dati.prodotti.filter(function (p) {
      if (forn && p.fornitore !== forn) return false;
      var h = norm([p.nome, p.composizione, p.tipo, (p.codici || []).join(' '), FORN[p.fornitore], (p.carenze || []).join(' ')].join(' '));
      return parole.every(function (t) { return h.indexOf(t) >= 0; }) && codici.every(function (k) { return haCodice(p, k); });
    });
  }
  // cerca tra le lezioni: ogni parola della ricerca deve comparire nel titolo, nel riassunto, nei titoli dei passi o nelle parole chiave;
  // vengono prima le lezioni dove le parole stanno nei posti che contano di più (titolo 3, riassunto 2, titoli dei passi 1,5, parole chiave 1)
  function trovaLezioni(dati, q) {
    var toks = norm(q).split(' ').filter(function (w) { return w.length > 1; });
    if (!toks.length) return [];
    var trovate = [];
    dati.lezioni.forEach(function (l, i) {
      var campi = [[3, norm(l.titolo)], [2, norm(l.breve)], [1.5, norm(l.passi.map(function (s) { return s.titolo; }).join(' '))], [1, norm((l.chiavi || []).join(' '))]];
      var tot = 0, k, best;
      for (k = 0; k < toks.length; k++) {
        best = 0;
        campi.forEach(function (c) { if (c[0] > best && c[1].indexOf(toks[k]) >= 0) best = c[0]; });
        if (!best) return;
        tot += best;
      }
      trovate.push({ l: l, s: tot, i: i });
    });
    trovate.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    return trovate.slice(0, 12).map(function (r) { return r.l; });
  }
  // il testo di una lezione, in minuscolo: per trovare le parole del glossario
  function paroleUtili(l, parole) {
    var t = ' ' + norm([l.titolo, l.breve].concat(l.passi.map(function (s) { return s.titolo + ' ' + s.testo; }), l.semplice || [], l.ricorda || []).join(' ')) + ' ';
    return Object.keys(parole || {}).filter(function (k) {
      var s = norm(k); s = s.length > 5 ? s.slice(0, -1) : s;
      return t.indexOf(' ' + s) >= 0;
    });
  }

  // ---------------------------------------------------------------- pagine in HTML
  function nPassi(l) { return l.passi.length + (l.passi.length === 1 ? ' passo' : ' passi'); }
  function voceLezione(l, viste) {
    var np = (l.prodotti || []).length;
    return '<button type="button" class="lz-item" data-lz="' + esc(l.id) + '"><strong>' + esc(l.titolo) + '</strong>' +
      (viste && viste[l.id] ? '<span class="tag-ok">vista</span>' : '') +
      '<p class="muted">' + esc(l.breve) + '</p><p class="small muted">' + nPassi(l) + (np ? ' · ' + np + (np === 1 ? ' prodotto' : ' prodotti') : '') + '</p></button>';
  }
  // icona di ogni gruppo nell'elenco (tratti semplici, il colore lo dà lo stile)
  var ICO = {
    piante: '<path d="M5 19c0-9 6-14 14-14 0 8-5 14-14 14z"/><path d="M5 19l8-8"/>',
    malattie: '<circle cx="12" cy="12" r="5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    insetti: '<ellipse cx="12" cy="14" rx="4.2" ry="6"/><path d="M12 8V5M9.6 6.2L8 4M14.4 6.2L16 4M7.8 12H4M7.8 16H4M16.2 12H20M16.2 16H20"/>',
    prodotti: '<path d="M9.5 3h5M10.5 3v6.2L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L13.5 9.2V3"/><path d="M8 15h8"/>',
    rame: '<path d="M12 3l7 3v5.2c0 4.6-3 7.6-7 9.8-4-2.2-7-5.2-7-9.8V6z"/>',
    principi: '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/>',
    calabria: '<path d="M12 21s-6-5.6-6-10.5a6 6 0 0 1 12 0C18 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>',
    nutrienti: '<path d="M12 21v-9"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6z"/><path d="M12 15c0-3.5 2.5-5.5 7-5.5 0 3.5-2.5 5.5-7 5.5z"/>'
  };
  function icona(g) { return ICO[g] ? '<span class="lz-ico" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICO[g] + '</svg></span>' : ''; }
  function htmlHub(dati, viste) {
    var h = '<h2>Video-lezioni</h2><p class="muted intro">Schemi animati, passo per passo, su piante e colture, malattie, insetti e acari, e su come agiscono i prodotti Gowan, Mormino e AIFAR. Si guardano a passi (con voce, se il telefono ha una voce italiana) e finiscono con due domande.</p>' +
      '<label for="lz-cerca"><span class="muted">Cerca uno schema o un prodotto: peronospora, afidi, olivo, rame, FRAC 3, ferro…</span>' +
      '<input type="search" id="lz-cerca" autocomplete="off" placeholder="Malattia, insetto, coltura, prodotto o codice"></label>' +
      '<div class="row" style="margin-top:6px">' + Object.keys(FORN).map(function (f) { return '<button type="button" class="secondary lz-forn" data-f="' + f + '" aria-pressed="false">' + FORN[f] + '</button>'; }).join('') + '</div>' +
      '<div id="lz-risultati" aria-live="polite"></div><div id="lz-gruppi">';
    dati.gruppi.forEach(function (g) {
      var ls = dati.lezioni.filter(function (l) { return l.gruppo === g.id; }), nv = ls.filter(function (l) { return viste && viste[l.id]; }).length;
      h += '<details class="lz-gruppo" data-g="' + esc(g.id) + '"><summary>' + icona(g.id) + '<strong>' + esc(g.titolo) + '</strong> <span class="muted small">' + ls.length + (ls.length === 1 ? ' schema' : ' schemi') +
        (nv ? ' · ' + nv + (nv === 1 ? ' visto' : ' visti') : '') + '</span></summary><p class="muted small">' + esc(g.breve) + '</p>' +
        ls.map(function (l) { return voceLezione(l, viste); }).join('') + '</details>';
    });
    return h + '</div>';
  }
  // le lezioni legate a un capitolo del corso si vedono dentro il capitolo, le altre in fondo al corso
  function perCapitolo(dati, corsoId, titolo) {
    return dati.lezioni.filter(function (l) { return (l.capitoli || []).some(function (c) { return c[0] === corsoId && c[1] === titolo; }); });
  }
  function htmlCollegate(dati, corsoId, viste) {
    var ids = (dati.corsi && dati.corsi[corsoId]) || [];
    var ls = ids.map(function (i) { return lezioneDa(dati, i); }).filter(function (l) {
      return l && !(l.capitoli || []).some(function (c) { return c[0] === corsoId; });
    });
    if (!ls.length) return '';
    return '<h3 style="margin-top:14px">Schemi animati collegati</h3><p class="muted small">Per capire il perché di quello che si vede in questo corso.</p>' +
      ls.map(function (l) { return voceLezione(l, viste); }).join('');
  }
  // dentro un capitolo del corso: i pulsanti delle video-lezioni di quel capitolo
  function htmlPerCapitolo(dati, corsoId, titolo, viste) {
    var ls = perCapitolo(dati, corsoId, titolo);
    if (!ls.length) return '';
    return '<div class="lz-cap">' + ls.map(function (l) {
      return '<button type="button" class="lz-chip lz-vai" data-lz="' + esc(l.id) + '">&#9654; Video-lezione: ' + esc(l.titolo.split(':')[0]) + (viste && viste[l.id] ? ' (vista)' : '') + '</button>';
    }).join(' ') + '</div>';
  }
  // le lezioni che riguardano una malattia, un insetto, una carenza o una coltura (chiave «head|label»)
  function lezioniClasse(dati, k) {
    return ((dati.per_classe || {})[k] || []).map(function (i) { return lezioneDa(dati, i); }).filter(Boolean);
  }
  function htmlPerClasse(dati, k, viste) {
    var ls = lezioniClasse(dati, k).slice(0, 4);
    if (!ls.length) return '';
    return '<h3>Video-lezioni</h3><p class="muted small">Per capire come nasce, come si sviluppa e dove si guarda.</p>' + ls.map(function (l) { return voceLezione(l, viste); }).join('');
  }
  // il collegamento da mettere accanto al nome di una diagnosi dell'app («Video-lezione ▶»)
  function linkClasse(dati, head, label) {
    var ls = lezioniClasse(dati, head + '|' + label).slice(0, 2);
    return ls.map(function (l) { return '<a href="#" class="go-lez" data-lz="' + esc(l.id) + '">Video-lezione: ' + esc(l.titolo.split(':')[0]) + ' ▶</a>'; }).join(' · ');
  }
  function linkLezioni(dati, p) {
    return (p.lezioni || []).map(function (i) { var l = lezioneDa(dati, i); return l ? '<button type="button" class="secondary lz-chip" data-lz="' + esc(l.id) + '">' + esc(l.titolo.split(':')[0]) + '</button>' : ''; }).join(' ');
  }
  function infoProdotto(p) {
    var s = [];
    if (p.composizione) s.push(esc(p.composizione));
    if (p.codici && p.codici.length) s.push('Codice di resistenza: ' + esc(p.codici.join(' + ')));
    if (p.carenze && p.carenze.length) s.push('Per: ' + esc(p.carenze.join(', ')));
    return s.join(' · ');
  }
  function htmlRisultati(dati, q, forn, viste) {
    var rs = trovaProdotti(dati, q, forn), ls = forn ? [] : trovaLezioni(dati, q), h = '';
    if (!norm(q) && !forn) return '';
    if (!rs.length && !ls.length) return '<p class="muted">Niente trovato: prova con un pezzo del nome, con la malattia o l\'insetto, con la sostanza o con il codice (per esempio FRAC 3).</p>';
    if (ls.length) h += '<p class="muted small">' + ls.length + (ls.length === 1 ? ' video-lezione' : ' video-lezioni') + '</p>' + ls.map(function (l) { return voceLezione(l, viste); }).join('');
    if (rs.length) h += '<p class="muted small">' + rs.length + (rs.length === 1 ? ' prodotto' : ' prodotti') + (rs.length > 30 ? ' (i primi 30)' : '') + '</p>' + rs.slice(0, 30).map(function (p) {
      return '<div class="lz-r"><p><strong>' + esc(p.nome) + '</strong> <span class="muted small">' + esc(FORN[p.fornitore] || p.fornitore) + (p.tipo ? ' · ' + esc(p.tipo) : '') + '</span></p>' +
        '<p class="small">' + infoProdotto(p) + '</p>' + (p.lezioni.length ? '<p class="small muted">Come agisce:</p><div class="lz-prod">' + linkLezioni(dati, p) + '</div>' : '') + '</div>';
    }).join('');
    return h;
  }
  // «Come agisce»: il collegamento da mettere accanto a un prodotto dell'app (la prima lezione è quella più specifica)
  function linkProdotto(dati, nome) {
    var p = dati && prodottoPerNome(dati, nome);
    if (!p || !p.lezioni.length) return '';
    return ' <a href="#" class="go-lez" data-lz="' + esc(p.lezioni[0]) + '">Come agisce ▶</a>';
  }
  function chipProdotto(p) {
    return p.pagina ? '<a class="forn-' + esc(p.fornitore) + '" href="' + esc(p.pagina) + '" target="_blank" rel="noopener">' + esc(p.nome) + '</a>' : '<span class="lz-chip forn-' + esc(p.fornitore) + '">' + esc(p.nome) + '</span>';
  }
  function htmlProdottiLezione(l, dati) {
    var ps = (l.prodotti || []).map(function (id) { return prodottoDa(dati, id); }).filter(Boolean);
    if (!ps.length) return '';
    var h = '<h3>Prodotti che lavorano così</h3><p class="muted small">Dai cataloghi dei tre fornitori dell\'app. Per ogni prodotto contano l\'etichetta, la coltura e l\'avversità per cui è registrato.</p>';
    var gruppi = '';
    Object.keys(FORN).forEach(function (f) {
      var xs = ps.filter(function (p) { return p.fornitore === f; });
      if (xs.length) gruppi += '<p style="margin:8px 0 0"><strong>' + FORN[f] + '</strong> <span class="muted small">(' + xs.length + ')</span></p><div class="lz-prod">' + xs.map(chipProdotto).join('') + '</div>';
    });
    h += ps.length > 12 ? '<details class="more"><summary>Mostra i ' + ps.length + ' prodotti</summary>' + gruppi + '</details>' : gruppi;
    h += '<details class="more"><summary>Composizione, codici e frasi dell\'etichetta (' + ps.length + ')</summary><ul>' + ps.map(function (p) {
      return '<li><strong>' + esc(p.nome) + '</strong> — ' + infoProdotto(p) + (p.citazioni && p.citazioni.length ? '<br><span class="muted small">Dall\'etichetta: «' + esc(p.citazioni[0]) + '»</span>' : '') +
        (p.bersagli ? '<br><span class="muted small">Dal catalogo: ' + esc(p.bersagli) + '</span>' : '') + '</li>';
    }).join('') + '</ul></details>';
    return h;
  }
  function lista(titolo, voci, classe) {
    return voci && voci.length ? '<div class="lz-box' + (classe ? ' ' + classe : '') + '"><h3>' + esc(titolo) + '</h3><ul>' + voci.map(function (v) { return '<li>' + esc(v) + '</li>'; }).join('') + '</ul></div>' : '';
  }
  function htmlVerifica(l) {
    if (!l.verifica || !l.verifica.length) return '';
    return '<h3>Verifica quello che hai capito</h3>' + l.verifica.map(function (v, k) {
      return '<div class="lz-ver" data-giusta="' + v.giusta + '"><p><strong>' + (k + 1) + '. ' + esc(v.domanda) + '</strong></p>' +
        v.opzioni.map(function (o, i) { return '<button type="button" class="opt" data-i="' + i + '">' + esc(o) + '</button>'; }).join('') +
        '<p class="perche" hidden><strong class="esito"></strong> ' + esc(v.perche) + '</p></div>';
    }).join('');
  }
  // foto reali di campo (app/foto_lezioni, scelte da scripts/lezioni_foto.py): una per stadio dell'insetto e per fase della coltura
  var MESI_NOME = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  function figuraFoto(g, v) {
    var dove = [v.m ? MESI_NOME[v.m - 1] : '', v.l || ''].filter(Boolean).join(' · ');
    return '<figure class="lz-fig"><img loading="lazy" src="app/' + esc(v.img) + '" alt="' + esc((v.g ? v.g + ' - ' : '') + v.e) + '"><figcaption><strong>' + esc(v.e) + '</strong>' +
      (dove ? '<span class="muted">' + esc(dove) + '</span>' : '') +
      '<span class="muted cr">' + esc(v.c) + (/^https?:\/\//.test(v.o || '') ? ' · <a href="' + esc(v.o) + '" target="_blank" rel="noopener">fonte</a>' : '') + '</span></figcaption></figure>';
  }
  function htmlFoto(l) {
    if ((!l.foto || !l.foto.length) && l.foto_nota) return '<h3>Foto reali di campo</h3><p class="muted small">' + esc(l.foto_nota) + '</p>';
    if (!l.foto || !l.foto.length) return '';
    var n = l.foto.reduce(function (a, g) { return a + g.voci.length; }, 0);
    var h = '<h3>Foto reali di campo</h3><p class="muted small">' + n + ' foto reali, una per ogni stadio dell\'insetto, organo della pianta o fase della coltura: quasi tutte scattate in campo da altre persone, alcune (per esempio foglie staccate su fondo scuro) vengono da raccolte scientifiche. Sotto ognuna: autore e licenza (e, quando c\'è, mese e luogo dello scatto). Toccala per ingrandirla. Sono esempi per riconoscere, non diagnosi.</p>';
    l.foto.forEach(function (g, i) {
      h += '<details class="more lz-foto"' + (i === 0 ? ' open' : '') + '><summary>' + esc(g.titolo) + ' <span class="muted small">(' + g.voci.length + ')</span></summary>' +
        (g.nota ? '<p class="muted small">' + esc(g.nota) + '</p>' : '');
      var ult = null, aperto = false;
      g.voci.forEach(function (v) {
        if (!aperto || (v.g && v.g !== ult)) {
          if (aperto) h += '</div>';
          if (v.g) h += '<h4 class="lz-fase">' + esc(v.g) + '</h4>';
          h += '<div class="lz-fg">'; aperto = true; ult = v.g;
        }
        h += figuraFoto(g, v);
      });
      h += (aperto ? '</div>' : '') + '</details>';
    });
    return h;
  }
  // toccando una foto si apre grande, con la didascalia; si chiude toccando fuori, con la X o con Esc
  function collegaFoto(box) {
    var doc = root.document;
    Array.prototype.forEach.call(box.querySelectorAll('.lz-fig img'), function (im) {
      im.addEventListener('click', function () {
        var vel = doc.createElement('div');
        vel.className = 'lz-zoom'; vel.setAttribute('role', 'dialog'); vel.setAttribute('aria-label', 'Foto ingrandita');
        vel.innerHTML = '<button type="button" class="lz-zoom-x" aria-label="Chiudi">&times;</button><img alt="' + esc(im.alt) + '" src="' + esc(im.getAttribute('src')) + '"><div class="lz-zoom-c">' + im.parentNode.querySelector('figcaption').innerHTML + '</div>';
        var tasto = function (e) { if (e.key === 'Escape') chiudi(); };
        var chiudi = function () { if (vel.parentNode) vel.parentNode.removeChild(vel); doc.removeEventListener('keydown', tasto); };
        vel.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('a')) chiudi(); });
        doc.addEventListener('keydown', tasto);
        doc.body.appendChild(vel);
      });
    });
  }
  function htmlLezione(l, dati, opz) {
    opz = opz || {};
    var pa = paroleUtili(l, dati.parole);
    var h = '<p><button type="button" class="secondary" id="lz-back">&larr; ' + esc(opz.indietro || 'Tutti i corsi') + '</button></p><h2>' + esc(l.titolo) + '</h2><p class="muted">' + esc(l.breve) + '</p>' +
      '<div id="lz-anim"></div><div id="lz-invia"></div>' + lista('In parole semplici', l.semplice) + lista('Da ricordare', l.ricorda) + lista('Attenzione', l.attenzione, 'lz-att') + htmlFoto(l) +
      '<details class="more"><summary>Tutti i passi, scritti</summary><ol>' + l.passi.map(function (s) { return '<li><strong>' + esc(s.titolo) + '.</strong> ' + esc(s.testo) + '</li>'; }).join('') + '</ol></details>' +
      htmlProdottiLezione(l, dati);
    if (pa.length) h += '<details class="more"><summary>Parole utili</summary><dl class="lz-par">' + pa.map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + esc(dati.parole[k]) + '</dd>'; }).join('') + '</dl></details>';
    h += htmlVerifica(l);
    var altre = (l.corsi || []).length ? '' : '';
    if (l.fonti && l.fonti.length) h += '<details class="more"><summary>Fonti</summary><ul>' + l.fonti.map(function (f) { return '<li><a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.titolo) + '</a></li>'; }).join('') + '</ul></details>';
    return h + altre + '<p class="muted small" style="margin-top:12px">' + esc(dati.avvertenza) + '</p>';
  }

  // ---------------------------------------------------------------- il comando a passi
  var attiva = null;
  function ferma() { if (attiva) { attiva.distruggi(); attiva = null; } }

  function monta(box, l, opz) {
    ferma();
    opz = opz || {};
    var sc = Scene.scene[l.scena], passi = l.passi, n = passi.length, p = 0, gioca = false, timer = null, voceOn = false, ultima = null, viva = false, finito = false, spento = false;
    var sint = function () { return !!(root.speechSynthesis && root.SpeechSynthesisUtterance); };
    box.innerHTML = '<div class="lz"><div class="lz-scena lz-svg">' + (sc ? sc.svg() : '') + '</div>' +
      '<div class="lz-barra" role="group" aria-label="Comandi della lezione">' +
      '<button type="button" class="secondary lz-prec" aria-label="Passo precedente">&lsaquo;</button>' +
      '<button type="button" class="lz-play">&#9654; Avvia</button>' +
      '<button type="button" class="secondary lz-succ" aria-label="Passo successivo">&rsaquo;</button>' +
      '<span class="lz-dots">' + passi.map(function (s, i) { return '<button type="button" class="lz-dot" data-i="' + i + '" aria-label="Passo ' + (i + 1) + ' di ' + n + ': ' + esc(s.titolo) + '"></button>'; }).join('') + '</span>' +
      '<button type="button" class="secondary lz-voce" aria-pressed="false" hidden>Voce</button></div>' +
      '<div class="lz-did" aria-live="polite"><h3></h3><p></p></div></div>';
    var svgEl = box.querySelector('svg'), q = function (c) { return box.querySelector(c); };
    var bPrec = q('.lz-prec'), bSucc = q('.lz-succ'), bPlay = q('.lz-play'), bVoce = q('.lz-voce'), tit = q('.lz-did h3'), tes = q('.lz-did p');
    var dots = Array.prototype.slice.call(box.querySelectorAll('.lz-dot'));

    function mostra(passo) {
      if (!svgEl) return;
      var els = svgEl.querySelectorAll('.e'), i;
      for (i = 0; i < els.length; i++) els[i].classList.remove('on');
      void svgEl.getBoundingClientRect();  // così i movimenti e le animazioni ripartono
      for (i = 0; i < els.length; i++) if (visibile(els[i].getAttribute('data-p'), passo)) els[i].classList.add('on');
    }
    function fermaTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    function tacci() { viva = false; ultima = null; if (sint()) { try { root.speechSynthesis.cancel(); } catch (e) { /* la voce non è indispensabile */ } } }
    function voceItaliana() {
      if (!sint() || !root.speechSynthesis.getVoices) return null;
      return root.speechSynthesis.getVoices().filter(function (v) { return /^it([-_]|$)/i.test(v.lang); })[0] || null;
    }
    function parla(testo) {
      tacci();
      if (!sint()) return;
      var u = new root.SpeechSynthesisUtterance(testo), v = voceItaliana();
      u.lang = 'it-IT'; u.rate = 0.95; if (v) u.voice = v;
      var fine = function () { if (u !== ultima || spento) return; viva = false; if (gioca) { fermaTimer(); timer = setTimeout(avanti, 700); } };
      u.onend = fine; u.onerror = fine;
      ultima = u; viva = true;
      root.speechSynthesis.speak(u);
    }
    function etichettaPlay(fine) { bPlay.innerHTML = gioca ? '&#10074;&#10074; Pausa' : (fine ? '&#8635; Rivedi' : '&#9654; Avvia'); }
    function programma() {
      fermaTimer();
      if (!gioca || (voceOn && viva)) return;
      timer = setTimeout(avanti, durataPasso(passi[p].testo));
    }
    function vai(i) {
      p = Math.max(0, Math.min(n - 1, i));
      mostra(p + 1);
      tit.textContent = (p + 1) + '/' + n + ' · ' + passi[p].titolo;
      tes.textContent = passi[p].testo;
      dots.forEach(function (d, k) { d.setAttribute('aria-current', k === p ? 'step' : 'false'); d.classList.toggle('fatto', k < p); });
      bPrec.disabled = p === 0; bSucc.disabled = p === n - 1;
      if (voceOn) parla(passi[p].titolo + '. ' + passi[p].testo);
      if (p === n - 1 && !finito) { finito = true; if (opz.alFinale) opz.alFinale(l); }
    }
    function pausa(fine) { gioca = false; fermaTimer(); if (voceOn) tacci(); etichettaPlay(fine); }
    function avanti() { if (p >= n - 1) { pausa(true); return; } vai(p + 1); programma(); }
    function avvia() { if (p >= n - 1) vai(0); gioca = true; etichettaPlay(); if (voceOn && !viva) parla(passi[p].titolo + '. ' + passi[p].testo); programma(); }
    function aggiornaVoce() { if (spento) return; bVoce.hidden = !voceItaliana(); }

    bPlay.addEventListener('click', function () { if (gioca) pausa(); else avvia(); });
    bPrec.addEventListener('click', function () { vai(p - 1); programma(); });
    bSucc.addEventListener('click', function () { vai(p + 1); programma(); });
    dots.forEach(function (d) { d.addEventListener('click', function () { vai(+d.getAttribute('data-i')); programma(); }); });
    bVoce.addEventListener('click', function () {
      voceOn = !voceOn; bVoce.setAttribute('aria-pressed', voceOn ? 'true' : 'false'); bVoce.textContent = voceOn ? 'Voce: sì' : 'Voce';
      if (voceOn) parla(passi[p].titolo + '. ' + passi[p].testo); else { tacci(); programma(); }
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { vai(p + 1); programma(); } else if (e.key === 'ArrowLeft') { vai(p - 1); programma(); }
    });
    var nascosta = function () { if (root.document && root.document.hidden) pausa(); };
    if (root.document) root.document.addEventListener('visibilitychange', nascosta);
    if (sint() && root.speechSynthesis.addEventListener) root.speechSynthesis.addEventListener('voiceschanged', aggiornaVoce);
    aggiornaVoce();
    vai(0);
    etichettaPlay();
    var ctrl = {
      vai: vai, avvia: avvia, pausa: pausa, passo: function () { return p; }, inCorso: function () { return gioca; },
      distruggi: function () {
        spento = true; gioca = false; fermaTimer(); tacci();
        if (root.document) root.document.removeEventListener('visibilitychange', nascosta);
        if (sint() && root.speechSynthesis.removeEventListener) root.speechSynthesis.removeEventListener('voiceschanged', aggiornaVoce);
      }
    };
    attiva = ctrl;
    return ctrl;
  }

  function collegaVerifica(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.lz-ver'), function (qz) {
      var giusta = +qz.getAttribute('data-giusta'), bs = Array.prototype.slice.call(qz.querySelectorAll('.opt'));
      bs.forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-i');
          bs.forEach(function (x) { var k = +x.getAttribute('data-i'); if (k === giusta) x.classList.add('ok'); else if (k === i) x.classList.add('ko'); x.disabled = true; });
          var pp = qz.querySelector('.perche');
          pp.querySelector('.esito').textContent = i === giusta ? 'Giusto.' : 'Non proprio.';
          pp.hidden = false;
        });
      });
    });
  }
  // la pagina intera di una lezione dentro `box`: testi, schema a passi, domande
  function apriPagina(box, l, dati, opz) {
    ferma();
    box.innerHTML = htmlLezione(l, dati, opz);
    var anim = box.querySelector('#lz-anim');
    if (anim) monta(anim, l, opz);
    // «Invia al cliente»: immagini, PDF e video della lezione (app/condividi.js, se è caricato)
    if (root.Condividi && box.querySelector('#lz-invia')) root.Condividi.pannello(box.querySelector('#lz-invia'), l, dati);
    collegaVerifica(box);
    if (root.document) collegaFoto(box);
  }

  var API = {
    FORN: FORN, esc: esc, norm: norm, intervalli: intervalli, visibile: visibile, elementiPerPasso: elementiPerPasso, passoMassimo: passoMassimo,
    passiScene: passiScene, durataPasso: durataPasso, lezioneDa: lezioneDa, prodottoDa: prodottoDa, prodottoPerNome: prodottoPerNome,
    trovaProdotti: trovaProdotti, trovaLezioni: trovaLezioni, paroleUtili: paroleUtili, perCapitolo: perCapitolo,
    htmlPerCapitolo: htmlPerCapitolo, lezioniClasse: lezioniClasse, htmlPerClasse: htmlPerClasse, linkClasse: linkClasse, htmlHub: htmlHub, htmlCollegate: htmlCollegate, htmlRisultati: htmlRisultati,
    linkProdotto: linkProdotto, htmlProdottiLezione: htmlProdottiLezione, htmlVerifica: htmlVerifica, htmlFoto: htmlFoto, htmlLezione: htmlLezione,
    monta: monta, apriPagina: apriPagina, ferma: ferma, Scene: Scene
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Lezioni = API;
})(typeof window !== 'undefined' ? window : this);
