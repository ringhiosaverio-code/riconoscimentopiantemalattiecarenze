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
    leguminose: '<path d="M6 18c0-7 5-12 12-12 0 7-5 12-12 12z"/><circle cx="10" cy="14" r="1.6"/><circle cx="13.5" cy="10.5" r="1.6"/>',
    foraggere: '<path d="M4 21h16M7 21c0-6-1-9-4-11M12 21V7M17 21c0-6 1-9 4-11M12 12c-2-2-3-4-3-7 2 1 3 3 3 7zM12 12c2-2 3-4 3-7-2 1-3 3-3 7z"/>',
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
  var MESI_LUNGHI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  // «questo mese in Calabria»: solo le cose che le lezioni (e le loro fonti) scrivono per quel mese
  function htmlMese(dati, mese, viste) {
    if (!dati.mesi || !mese) return '';
    var voci = dati.mesi.filter(function (x) { return x.mesi.indexOf(mese) >= 0; });
    return '<div class="lz-mese"><h3>Questo mese in Calabria <span class="muted small">(' + MESI_LUNGHI[mese - 1] + ')</span></h3>' +
      (voci.length ? '<ul>' + voci.map(function (x) {
        var l = lezioneDa(dati, x.lezione);
        return '<li>' + esc(x.testo) + (l ? ' <button type="button" class="lz-chip" data-lz="' + esc(l.id) + '">&#9654; ' + esc(l.titolo.split(':')[0]) + '</button>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="muted small">Le fonti delle lezioni non indicano niente di particolare per questo mese.</p>') + '</div>';
  }
  function htmlHub(dati, viste, opz) {
    opz = opz || {};
    var h = '<h2>Video-lezioni</h2>' +
      '<label for="lz-cerca"><span class="muted">Cerca: peronospora, afidi, olivo, sulla, rame, FRAC 3, ferro…</span>' +
      '<input type="search" id="lz-cerca" autocomplete="off" placeholder="Malattia, insetto, coltura, prodotto o codice"></label>' +
      '<div class="row" style="margin-top:6px">' + Object.keys(FORN).map(function (f) { return '<button type="button" class="secondary lz-forn" data-f="' + f + '" aria-pressed="false">' + FORN[f] + '</button>'; }).join('') + '</div>' +
      '<div id="lz-risultati" aria-live="polite"></div>' + htmlMese(dati, opz.mese, viste) +
      '<p class="muted small">Si guardano come un video, con la voce (artificiale), e finiscono con le domande.</p><div id="lz-gruppi">';
    dati.gruppi.forEach(function (g) {
      var ls = dati.lezioni.filter(function (l) { return l.gruppo === g.id; }), nv = ls.filter(function (l) { return viste && viste[l.id]; }).length;
      h += '<details class="lz-gruppo" data-g="' + esc(g.id) + '"><summary>' + icona(g.id) + '<strong>' + esc(g.titolo) + '</strong> <span class="muted small">' + ls.length + (ls.length === 1 ? ' lezione' : ' lezioni') +
        (nv ? ' · ' + nv + (nv === 1 ? ' vista' : ' viste') : '') + '</span></summary><p class="muted small">' + esc(g.breve) + '</p>' +
        (g.id === 'calabria' ? '<div class="lz-salva" data-gruppo="' + esc(g.id) + '"></div>' : '') +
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
    return '<h3 style="margin-top:14px">Video-lezioni collegate</h3><p class="muted small">Per capire il perché di quello che si vede in questo corso.</p>' +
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
    var h = '<h3 id="lz-sez-prod">Prodotti che lavorano così</h3><p class="muted small">Dai cataloghi dei tre fornitori dell\'app. Per ogni prodotto contano l\'etichetta, la coltura e l\'avversità per cui è registrato.</p>';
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
  // le domande sul testo, poi quelle con le foto vere (quiz_foto, da scripts/lezioni.py): credito sotto la foto
  function htmlVerifica(l) {
    var tutte = (l.verifica || []).concat(l.quiz_foto || []);
    if (!tutte.length) return '';
    return '<h3 id="lz-quiz">Verifica quello che hai capito</h3>' + tutte.map(function (v, k) {
      return '<div class="lz-ver" data-giusta="' + v.giusta + '"><p><strong>' + (k + 1) + '. ' + esc(v.domanda) + '</strong></p>' +
        (v.img ? '<figure class="lz-qf"><img loading="lazy" src="app/' + esc(v.img) + '" alt="Foto della domanda ' + (k + 1) + '"><figcaption class="muted">' + esc(v.c) + '</figcaption></figure>' : '') +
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
    var h = '<h3 id="lz-sez-foto">Foto reali di campo</h3><p class="muted small">' + n + ' foto reali, una per ogni stadio dell\'insetto, organo della pianta o fase della coltura: quasi tutte scattate in campo da altre persone, alcune (per esempio foglie staccate su fondo scuro) vengono da raccolte scientifiche. Sotto ognuna: autore e licenza (e, quando c\'è, mese e luogo dello scatto). Toccala per ingrandirla. Sono esempi per riconoscere, non diagnosi.</p>';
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
  function apriZoom(src, alt, didascalia) {
    var doc = root.document, vel = doc.createElement('div');
    vel.className = 'lz-zoom'; vel.setAttribute('role', 'dialog'); vel.setAttribute('aria-label', 'Foto ingrandita');
    vel.innerHTML = '<button type="button" class="lz-zoom-x" aria-label="Chiudi">&times;</button><img alt="' + esc(alt) + '" src="' + esc(src) + '"><div class="lz-zoom-c">' + didascalia + '</div>';
    var tasto = function (e) { if (e.key === 'Escape') chiudi(); };
    var chiudi = function () { if (vel.parentNode) vel.parentNode.removeChild(vel); doc.removeEventListener('keydown', tasto); };
    vel.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('a')) chiudi(); });
    doc.addEventListener('keydown', tasto);
    (doc.fullscreenElement || doc.body).appendChild(vel);
  }
  function collegaFoto(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.lz-fig img'), function (im) {
      im.addEventListener('click', function () { apriZoom(im.getAttribute('src'), im.alt, im.parentNode.querySelector('figcaption').innerHTML); });
    });
  }
  // le voci della barra in cima alla lezione: solo le sezioni che ci sono
  function htmlSalta(l) {
    var v = [['lz-anim', 'Video'], ['lz-testo', 'Testo']];
    if ((l.foto && l.foto.length) || l.foto_nota) v.push(['lz-sez-foto', 'Foto']);
    if (l.prodotti && l.prodotti.length) v.push(['lz-sez-prod', 'Prodotti']);
    if ((l.verifica && l.verifica.length) || (l.quiz_foto && l.quiz_foto.length)) v.push(['lz-quiz', 'Quiz']);
    return '<nav class="lz-salta" aria-label="Vai a">' + v.map(function (x) { return '<button type="button" data-vai="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</nav>';
  }
  function htmlLezione(l, dati, opz) {
    opz = opz || {};
    var pa = paroleUtili(l, dati.parole);
    var h = '<p class="lz-indietro"><button type="button" class="secondary" id="lz-back">&larr; ' + esc(opz.indietro || 'Tutti i corsi') + '</button></p><h2 class="lz-titolo">' + esc(l.titolo) + '</h2>' +
      htmlSalta(l) + '<div id="lz-anim"></div><div class="lz-azioni"><details class="lz-invia-d" id="lz-invia-d"><summary>Invia al cliente</summary><div id="lz-invia"></div></details>' +
      '<div class="lz-salva" id="lz-salva"></div></div>' +
      '<div id="lz-testo">' + lista('In parole semplici', l.semplice) + '</div>' + lista('Da ricordare', l.ricorda) + lista('Attenzione', l.attenzione, 'lz-att') + htmlFoto(l) +
      '<details class="more"><summary>Tutti i passi, scritti</summary><ol>' + l.passi.map(function (s) { return '<li><strong>' + esc(s.titolo) + '.</strong> ' + esc(s.testo) + '</li>'; }).join('') + '</ol></details>' +
      htmlProdottiLezione(l, dati);
    if (pa.length) h += '<details class="more"><summary>Parole utili</summary><dl class="lz-par">' + pa.map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + esc(dati.parole[k]) + '</dd>'; }).join('') + '</dl></details>';
    h += htmlVerifica(l);
    if (l.fonti && l.fonti.length) h += '<details class="more"><summary>Fonti</summary><ul>' + l.fonti.map(function (f) { return '<li><a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.titolo) + '</a></li>'; }).join('') + '</ul></details>';
    return h + '<p class="muted small" style="margin-top:12px">' + esc(dati.avvertenza) + '</p>';
  }

  // ---------------------------------------------------------------- la lezione come un video: le diapositive
  // introduzione («in parole semplici»), i passi dello schema, le foto vere, il riassunto
  var PAUSA_FOTO = 3500, PAUSA_FINE = 700, VELOCITA = [1, 1.2, 0.85];
  function fotoDalVivo(l, n) {
    n = n || 4;
    var gall = (l.foto || []).filter(function (g) { return g.voci.length; }), tutte = [], i, out = [];
    gall.forEach(function (g) { tutte = tutte.concat(g.voci); });
    // la prima galleria segue il ciclo (stadi dell'insetto, fasi della coltura): se basta, si prendono da lì, distribuite
    var base = gall.length && gall[0].voci.length >= n ? gall[0].voci : tutte;
    if (base.length <= n) return base.slice();
    for (i = 0; i < n; i++) out.push(base[Math.round(i * (base.length - 1) / (n - 1))]);
    return out;
  }
  function diapositive(l) {
    var d = [{ k: 'i', tipo: 'intro' }], foto = fotoDalVivo(l);
    l.passi.forEach(function (s, i) { d.push({ k: String(i + 1), tipo: 'passo', i: i }); });
    if (foto.length >= 2) d.push({ k: 'v', tipo: 'foto', foto: foto });
    if (l.ricorda && l.ricorda.length) d.push({ k: 'r', tipo: 'riassunto' });
    return d;
  }
  function titoloDiapositiva(l, d) {
    return d.tipo === 'intro' ? 'In parole semplici' : d.tipo === 'passo' ? l.passi[d.i].titolo : d.tipo === 'foto' ? 'Dal vivo' : 'Da ricordare';
  }
  function testoDiapositiva(l, d) {
    if (d.tipo === 'intro') return [l.titolo, l.breve].concat(l.semplice || []).join('. ').replace(/([.!?:])\./g, '$1');
    if (d.tipo === 'passo') return l.passi[d.i].titolo + '. ' + l.passi[d.i].testo;
    if (d.tipo === 'riassunto') return ['Da ricordare.'].concat(l.ricorda).join(' ');
    return 'Adesso guarda le foto vere.';
  }
  // le frasi di un passo come le ha lette la voce (inizi in voce.s, calcolati da scripts/lezioni_voce.py)
  function frasiPasso(testo, voce) {
    var s = voce && voce.s;
    if (!s || !s.length) return [testo];
    return s.map(function (a, i) { return testo.slice(a, i + 1 < s.length ? s[i + 1] : testo.length).trim(); });
  }
  // le parole del glossario nel testo diventano toccabili (la prima volta che compaiono)
  function marcaParole(testo, parole, visti) {
    var chiavi = Object.keys(parole || {}).sort(function (a, b) { return b.length - a.length; });
    if (!chiavi.length) return esc(testo);
    var radici = chiavi.map(function (k) { return (k.length > 5 ? k.slice(0, -1) : k).toLowerCase(); });
    var rx = new RegExp('(' + radici.map(function (r) { return r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')[a-zàèéìòù]*', 'gi');
    var out = '', ult = 0, m, i;
    visti = visti || {};
    while ((m = rx.exec(testo))) {
      if (m.index > 0 && /[a-zàèéìòù]/i.test(testo.charAt(m.index - 1))) continue;  // solo dall'inizio della parola
      i = radici.indexOf(m[1].toLowerCase());
      if (i < 0 || visti[chiavi[i]]) continue;
      visti[chiavi[i]] = 1;
      out += esc(testo.slice(ult, m.index)) + '<button type="button" class="lz-gl" data-k="' + esc(chiavi[i]) + '">' + esc(m[0]) + '</button>';
      ult = m.index + m[0].length;
    }
    return out + esc(testo.slice(ult));
  }
  function voceFoto(l, img) {
    var v = null;
    (l.foto || []).forEach(function (g) { g.voci.forEach(function (x) { if (!v && x.img === img) v = x; }); });
    return v;
  }
  // come si chiama quello che si vede in una foto: il gruppo (malattia, specie, momento) e poi la parte o lo stadio
  function nomeFoto(v) { return v.g && String(v.e).toLowerCase().indexOf(String(v.g).toLowerCase()) < 0 ? v.g + ' — ' + v.e.toLowerCase() : v.e; }
  function htmlCarta(l, d, quiz) {
    var li = function (t, j) { return '<li class="lz-fr" data-j="' + j + '">' + esc(t) + '</li>'; };
    if (d.tipo === 'intro') return '<div class="lz-carta"><p class="lz-carta-k">In parole semplici</p><p class="lz-carta-t lz-fr" data-j="0">' + esc(l.titolo) + '</p>' +
      '<p class="lz-carta-b lz-fr" data-j="1">' + esc(l.breve) + '</p><ul>' + (l.semplice || []).map(function (t, i) { return li(t, i + 2); }).join('') + '</ul></div>';
    return '<div class="lz-carta lz-carta-r"><p class="lz-carta-t lz-fr" data-j="0">Da ricordare</p><ul>' + (l.ricorda || []).map(function (t, i) { return li(t, i + 1); }).join('') + '</ul>' +
      (quiz ? '<p><button type="button" class="lz-al-quiz">Prova il quiz &darr;</button></p>' : '') + '</div>';
  }

  // ---------------------------------------------------------------- il lettore
  var attiva = null;
  function ferma() { if (attiva) { attiva.distruggi(); attiva = null; } }
  function memoria(k, v) {
    try { if (v === undefined) return root.localStorage.getItem(k); root.localStorage.setItem(k, v); } catch (e) { /* senza memoria si va avanti */ }
    return null;
  }
  var ICO_INTERO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
  var ICO_ESCI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function monta(box, l, opz) {
    ferma();
    opz = opz || {};
    var doc = root.document, dati = opz.dati || {}, sc = Scene.scene[l.scena], n = l.passi.length, dia = diapositive(l), ultimoPasso = n;
    var p = 0, gioca = false, timer = null, timerFoto = null, finito = false, spento = false, giro = 0, iFoto = 0;
    var parlatoFinito = false, fotoFinite = true, pieno = null, schermo = null, sintesi = null, avviato = false;
    var rete = root.LezioniRete, base = dati.voce_base || '', audio = root.Audio ? new root.Audio() : null;
    var comune = dati.voce_comune || {};
    function voceDi(d) { return d.tipo === 'foto' ? comune.dal : (l.voce || {})[d.k]; }
    var registrata = !!(audio && rete && base && l.voce);
    var voceOn = memoria('plantcare-voce') !== 'no', vel = VELOCITA.indexOf(+memoria('plantcare-voce-vel'));
    if (vel < 0) vel = 0;
    var sint = function () { return !!(root.speechSynthesis && root.SpeechSynthesisUtterance); };
    function voceItaliana() {
      if (!sint() || !root.speechSynthesis.getVoices) return null;
      return root.speechSynthesis.getVoices().filter(function (v) { return /^it([-_]|$)/i.test(v.lang); })[0] || null;
    }

    box.innerHTML = '<div class="lz" tabindex="-1"><div class="lz-scena lz-svg">' + (sc ? sc.svg() : '') + '<div class="lz-strato" hidden></div></div>' +
      '<div class="lz-barra" role="group" aria-label="Comandi della lezione"><div class="lz-tempo" aria-hidden="true"><span></span></div>' +
      '<button type="button" class="secondary lz-prec" aria-label="Indietro">&lsaquo;</button>' +
      '<button type="button" class="lz-play">&#9654; Avvia</button>' +
      '<button type="button" class="secondary lz-succ" aria-label="Avanti">&rsaquo;</button>' +
      '<button type="button" class="secondary lz-intero" aria-label="Schermo intero">' + ICO_INTERO + '</button>' +
      '<span class="lz-dots">' + dia.map(function (d, i) { return '<button type="button" class="lz-dot" data-i="' + i + '" aria-label="' + esc((i + 1) + ' di ' + dia.length + ': ' + titoloDiapositiva(l, d)) + '"></button>'; }).join('') + '</span>' +
      '<span class="lz-opz"><button type="button" class="secondary lz-voce" aria-pressed="false">Voce</button><button type="button" class="secondary lz-vel">1&times;</button>' +
      '<span class="muted small lz-nota">' + (registrata ? 'voce artificiale' : '') + '</span></span></div>' +
      '<div class="lz-did" aria-live="polite"><h3></h3><p></p><p class="lz-gl-def small" hidden></p><div class="lz-mini"></div></div></div>';

    var el = box.querySelector('.lz'), q = function (c) { return el.querySelector(c); };
    var svgEl = q('svg'), strato = q('.lz-strato'), bPrec = q('.lz-prec'), bSucc = q('.lz-succ'), bPlay = q('.lz-play'), bVoce = q('.lz-voce'), bVel = q('.lz-vel'), bPieno = q('.lz-intero');
    var tit = q('.lz-did h3'), tes = q('.lz-did p'), def = q('.lz-gl-def'), mini = q('.lz-mini'), barra = q('.lz-tempo span'), nota = q('.lz-nota');
    var dots = Array.prototype.slice.call(el.querySelectorAll('.lz-dot'));

    function disegno(passo) {
      if (!svgEl) return;
      var els = svgEl.querySelectorAll('.e'), i;
      for (i = 0; i < els.length; i++) els[i].classList.remove('on');
      void svgEl.getBoundingClientRect();  // così i movimenti e le animazioni ripartono
      for (i = 0; i < els.length; i++) if (visibile(els[i].getAttribute('data-p'), passo)) els[i].classList.add('on');
    }
    function illumina(j) {
      Array.prototype.forEach.call(el.querySelectorAll('.lz-fr'), function (e) {
        var ora = +e.getAttribute('data-j') === j;
        e.classList.toggle('ora', ora);
        var c = ora && e.closest ? e.closest('.lz-strato') : null;  // nei riquadri la frase letta resta in vista
        if (c) c.scrollTop = Math.max(0, e.offsetTop - c.clientHeight / 2 + e.offsetHeight / 2);
      });
    }
    function mostraFoto(k) {
      var d = dia[p], v = d.foto[k];
      iFoto = k;
      strato.innerHTML = '<figure class="lz-vivo"><img src="app/' + esc(v.img) + '" alt="' + esc(nomeFoto(v)) + '"><figcaption><strong>' + esc(nomeFoto(v)) + '</strong> <span class="cr">' + esc(v.c) + '</span></figcaption></figure>';
      tes.textContent = 'Foto ' + (k + 1) + ' di ' + d.foto.length + ': tocca per la successiva.';
    }
    function mostraDiapositiva() {
      var d = dia[p], v = voceDi(d);
      strato.hidden = d.tipo === 'passo';
      if (d.tipo === 'passo') strato.innerHTML = '';
      if (svgEl) svgEl.style.display = d.tipo === 'passo' ? '' : 'none';
      el.setAttribute('data-tipo', d.tipo);
      tit.textContent = ''; tes.textContent = ''; mini.innerHTML = ''; def.hidden = true; barra.style.width = '0';
      var h = (p + 1) + '/' + dia.length + ' · ' + titoloDiapositiva(l, d);
      if (d.tipo === 'passo') {
        disegno(d.i + 1);
        tit.innerHTML = '<span class="lz-fr" data-j="0">' + esc(h) + '</span>';
        var visti = {};
        tes.innerHTML = frasiPasso(l.passi[d.i].testo, v).map(function (f, j) { return '<span class="lz-fr" data-j="' + (j + 1) + '">' + marcaParole(f, dati.parole, visti) + '</span>'; }).join(' ');
        mini.innerHTML = (l.passi[d.i].vedi || []).map(function (img) {
          var f = voceFoto(l, img);
          return f ? '<button type="button" class="lz-mini-b" data-img="' + esc(img) + '"><img loading="lazy" src="app/' + esc(img) + '" alt=""><span>Dal vivo: ' + esc(nomeFoto(f)) + '</span></button>' : '';
        }).join('');
      } else {
        tit.textContent = h;
        if (d.tipo === 'foto') mostraFoto(0);
        else strato.innerHTML = htmlCarta(l, d, l.verifica && l.verifica.length);
      }
      dots.forEach(function (b, k) { b.setAttribute('aria-current', k === p ? 'step' : 'false'); b.classList.toggle('fatto', k < p); });
      bPrec.disabled = p === 0; bSucc.disabled = p === dia.length - 1;
    }
    function fermaTimer() { if (timer) { clearTimeout(timer); timer = null; } if (timerFoto) { clearTimeout(timerFoto); timerFoto = null; } }
    function tacci() {
      giro++;
      if (audio) { try { audio.pause(); } catch (e) { /* niente */ } }
      sintesi = null;
      if (sint()) { try { root.speechSynthesis.cancel(); } catch (e) { /* la voce non è indispensabile */ } }
    }
    function etichettaPlay(fine) { bPlay.innerHTML = gioca ? '&#10074;&#10074; Pausa' : (fine ? '&#8635; Rivedi' : '&#9654; Avvia'); }
    function forseAvanti() { if (gioca && parlatoFinito && fotoFinite) { if (timer) clearTimeout(timer); timer = setTimeout(avanti, PAUSA_FINE); } }
    function fineParlato() { parlatoFinito = true; barra.style.width = '100%'; forseAvanti(); }
    function aTempo(testo) { timer = setTimeout(fineParlato, durataPasso(testo)); }
    function scorriFoto(k) {
      timerFoto = setTimeout(function () {
        if (k + 1 < dia[p].foto.length) { mostraFoto(k + 1); scorriFoto(k + 1); } else { fotoFinite = true; forseAvanti(); }
      }, PAUSA_FOTO);
    }
    function parla(testo) {
      if (!sint()) return aTempo(testo);
      var u = new root.SpeechSynthesisUtterance(testo), v = voceItaliana(), mio = giro;
      u.lang = 'it-IT'; u.rate = 0.95 * VELOCITA[vel]; if (v) u.voice = v;
      u.onend = u.onerror = function () { if (mio === giro && !spento) fineParlato(); };
      sintesi = u;
      root.speechSynthesis.speak(u);
    }
    function senzaRegistrata(testo) {
      nota.textContent = 'Voce registrata non disponibile: senza rete salva prima la lezione.';
      if (voceItaliana()) parla(testo); else aTempo(testo);
    }
    function suona(url, testo) {
      var mio = giro;
      var parti = function (u) {
        if (mio !== giro || spento) return;
        audio.src = u; audio.playbackRate = VELOCITA[vel]; audio.giro = mio;
        var pr = audio.play();
        // NotAllowedError: il telefono vuole un tocco; altri errori (file rovinato, formato): si va con la voce del telefono
        if (pr && pr.catch) pr.catch(function (e) { if (mio !== giro) return; if (e && e.name === 'NotAllowedError') pausa(); else senzaRegistrata(testo); });
      };
      var gia = rete.pronto(url);
      if (gia) return parti(gia);
      rete.audio(url).then(parti, function () { if (mio === giro && !spento) senzaRegistrata(testo); });
    }
    function anticipa(i) {  // prepara l'audio della diapositiva dopo, così parte subito
      var d = dia[i], v = d && voceDi(d);
      if (registrata && voceOn && v) rete.audio(base + v.f).catch(function () {});
    }
    function recita() {
      var d = dia[p], v = voceDi(d), testo = testoDiapositiva(l, d);
      fermaTimer(); tacci(); illumina(-1);
      parlatoFinito = false; fotoFinite = d.tipo !== 'foto';
      if (d.tipo === 'foto') { mostraFoto(0); scorriFoto(0); }
      if (voceOn && registrata && v) { suona(base + v.f, testo); anticipa(p + 1); }
      else if (voceOn && voceItaliana()) parla(testo);
      else aTempo(testo);
    }
    function vai(i) {
      p = Math.max(0, Math.min(dia.length - 1, i));
      fermaTimer(); tacci();
      mostraDiapositiva();
      if (gioca) recita();
      if (p >= ultimoPasso && !finito) { finito = true; if (opz.alFinale) opz.alFinale(l); }
    }
    function pausa(fine) { gioca = false; fermaTimer(); if (audio) { try { audio.pause(); } catch (e) { /* niente */ } } if (sintesi) tacci(); etichettaPlay(fine); }
    function avanti() { if (p >= dia.length - 1) { pausa(true); return; } vai(p + 1); }
    function sblocca() {  // i telefoni lasciano suonare solo dopo un tocco: si «apre» l'audio subito, poi arriva il file
      if (!audio || avviato || !registrata || audio.giro === giro) return;
      avviato = true; audio.src = rete.silenzio(); audio.giro = -1;
      var pr = audio.play(); if (pr && pr.catch) pr.catch(function () { avviato = false; });
    }
    function avvia() {
      sblocca();
      if (p >= dia.length - 1) vai(0);
      gioca = true; etichettaPlay();
      if (audio && audio.paused && audio.giro === giro && audio.currentTime > 0 && !audio.ended) {  // riprende dal punto
        audio.play(); if (dia[p].tipo === 'foto' && !fotoFinite) scorriFoto(iFoto); return;
      }
      recita();
    }
    function aggiornaVoce() {
      if (spento) return;
      bVoce.hidden = !registrata && !voceItaliana(); bVel.hidden = bVoce.hidden;
      bVoce.setAttribute('aria-pressed', voceOn ? 'true' : 'false'); bVoce.textContent = voceOn ? 'Voce: sì' : 'Voce: no';
      bVel.textContent = String(VELOCITA[vel]).replace('.', ',') + '×'; bVel.setAttribute('aria-label', 'Velocità ' + bVel.textContent);
    }

    if (audio) {
      audio.preload = 'auto';
      audio.addEventListener('ended', function () { if (audio.giro === giro && !spento) fineParlato(); });
      audio.addEventListener('timeupdate', function () {
        if (audio.giro !== giro) return;
        var v = voceDi(dia[p]), t = (v && v.t) || [], j = 0, i;
        for (i = 0; i < t.length; i++) if (audio.currentTime >= t[i] - 0.05) j = i;
        illumina(j);
        if (audio.duration) barra.style.width = Math.min(100, 100 * audio.currentTime / audio.duration) + '%';
      });
    }
    bPlay.addEventListener('click', function () { if (gioca) pausa(); else avvia(); });
    bPrec.addEventListener('click', function () { sblocca(); vai(p - 1); });
    bSucc.addEventListener('click', function () { sblocca(); vai(p + 1); });
    dots.forEach(function (d) { d.addEventListener('click', function () { sblocca(); vai(+d.getAttribute('data-i')); }); });
    bVoce.addEventListener('click', function () {
      voceOn = !voceOn; memoria('plantcare-voce', voceOn ? 'si' : 'no'); aggiornaVoce(); sblocca();
      if (gioca) recita(); else tacci();
    });
    bVel.addEventListener('click', function () {
      vel = (vel + 1) % VELOCITA.length; memoria('plantcare-voce-vel', VELOCITA[vel]); aggiornaVoce();
      if (audio) audio.playbackRate = VELOCITA[vel];
    });
    el.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.lz-gl, .lz-mini-b, .lz-vivo img, .lz-al-quiz') : null;
      if (!t) return;
      if (t.classList.contains('lz-gl')) {
        var k = t.getAttribute('data-k');
        if (gioca) pausa();
        def.innerHTML = '<strong>' + esc(k) + '</strong>: ' + esc((dati.parole || {})[k] || ''); def.hidden = false;
      } else if (t.classList.contains('lz-mini-b')) {
        var f = voceFoto(l, t.getAttribute('data-img'));
        if (gioca) pausa();
        if (f) apriZoom('app/' + f.img, nomeFoto(f), '<strong>' + esc(nomeFoto(f)) + '</strong><span class="muted cr">' + esc(f.c) + '</span>');
      } else if (t.classList.contains('lz-al-quiz')) {
        schermoIntero(false);
        var qz = doc && doc.getElementById('lz-quiz'); if (qz) qz.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {  // foto nella diapositiva «Dal vivo»: la successiva
        var d = dia[p];
        if (timerFoto) { clearTimeout(timerFoto); timerFoto = null; }
        mostraFoto((iFoto + 1) % d.foto.length);
        if (gioca && !fotoFinite) scorriFoto(iFoto);
      }
    });
    function schermoIntero(si) {
      if (!doc || !!pieno === !!si) return;
      if (si) {
        pieno = doc.createComment('lezione'); el.parentNode.insertBefore(pieno, el);
        schermo = doc.createElement('div'); schermo.className = 'lz-schermo'; schermo.appendChild(el); doc.body.appendChild(schermo);
        el.classList.add('lz-pieno'); doc.body.classList.add('lz-blocca');
        if (schermo.requestFullscreen) schermo.requestFullscreen().then(function () {
          var o = root.screen && root.screen.orientation; if (o && o.lock) o.lock('landscape').catch(function () {});
        }, function () {});
      } else {
        if (pieno.parentNode) { pieno.parentNode.insertBefore(el, pieno); pieno.parentNode.removeChild(pieno); }
        if (schermo.parentNode) schermo.parentNode.removeChild(schermo);
        pieno = null; schermo = null; el.classList.remove('lz-pieno'); doc.body.classList.remove('lz-blocca');
        if (doc.fullscreenElement && doc.exitFullscreen) doc.exitFullscreen().catch(function () {});
      }
      bPieno.innerHTML = pieno ? ICO_ESCI : ICO_INTERO; bPieno.setAttribute('aria-label', pieno ? 'Esci dallo schermo intero' : 'Schermo intero');
      if (pieno) el.focus();
    }
    bPieno.addEventListener('click', function () { schermoIntero(!pieno); });
    var tasti = function (e) {
      if (e.key === 'ArrowRight') vai(p + 1); else if (e.key === 'ArrowLeft') vai(p - 1); else if (e.key === 'Escape' && pieno) schermoIntero(false);
    };
    el.addEventListener('keydown', tasti);
    var nascosta = function () { if (doc && doc.hidden) pausa(); };
    var fuoriPieno = function () { if (doc && !doc.fullscreenElement && pieno && doc.body.classList.contains('lz-blocca') && el.dataset.fs) schermoIntero(false); el.dataset.fs = doc.fullscreenElement ? '1' : ''; };
    if (doc) { doc.addEventListener('visibilitychange', nascosta); doc.addEventListener('fullscreenchange', fuoriPieno); }
    if (sint() && root.speechSynthesis.addEventListener) root.speechSynthesis.addEventListener('voiceschanged', aggiornaVoce);
    aggiornaVoce();
    vai(0);
    etichettaPlay();
    anticipa(0);
    var ctrl = {
      vai: vai, avvia: avvia, pausa: pausa, passo: function () { return p; }, inCorso: function () { return gioca; }, schermoIntero: schermoIntero,
      distruggi: function () {
        schermoIntero(false); spento = true; gioca = false; fermaTimer(); tacci();
        if (doc) { doc.removeEventListener('visibilitychange', nascosta); doc.removeEventListener('fullscreenchange', fuoriPieno); }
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
  function collegaQuizFoto(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.lz-qf img'), function (im) {
      im.addEventListener('click', function () { apriZoom(im.getAttribute('src'), im.alt, '<span class="muted cr">' + esc(im.parentNode.querySelector('figcaption').textContent) + '</span>'); });
    });
  }
  // la barra «Video · Testo · Foto · Prodotti · Quiz» in cima alla lezione
  function collegaSalta(box) {
    var nav = box.querySelector('.lz-salta'), sub = root.document && root.document.querySelector('nav.sub:not([hidden])');
    if (nav && sub) nav.style.top = (sub.offsetHeight + 12) + 'px';  // sotto il selettore «Impara», che resta in cima
    Array.prototype.forEach.call(box.querySelectorAll('.lz-salta [data-vai]'), function (b) {
      b.addEventListener('click', function () {
        var e = box.querySelector('#' + b.getAttribute('data-vai'));
        if (!e) return;
        if (e.tagName === 'DETAILS') e.open = true;
        e.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }
  // la pagina intera di una lezione dentro `box`: testi, lettore, foto, domande
  function apriPagina(box, l, dati, opz) {
    ferma();
    box.innerHTML = htmlLezione(l, dati, opz);
    var anim = box.querySelector('#lz-anim');
    if (anim) monta(anim, l, Object.assign({ dati: dati }, opz || {}));
    // «Invia al cliente»: immagini, PDF e video della lezione (app/condividi.js, se è caricato)
    if (root.Condividi && box.querySelector('#lz-invia')) root.Condividi.pannello(box.querySelector('#lz-invia'), l, dati);
    else if (box.querySelector('#lz-invia-d')) box.querySelector('#lz-invia-d').hidden = true;
    collegaVerifica(box);
    collegaSalta(box);
    if (root.LezioniRete) root.LezioniRete.collegaSalva(box, [l], dati);
    if (root.document) { collegaFoto(box); collegaQuizFoto(box); }
  }

  var API = {
    FORN: FORN, esc: esc, norm: norm, intervalli: intervalli, visibile: visibile, elementiPerPasso: elementiPerPasso, passoMassimo: passoMassimo,
    passiScene: passiScene, durataPasso: durataPasso, lezioneDa: lezioneDa, prodottoDa: prodottoDa, prodottoPerNome: prodottoPerNome,
    trovaProdotti: trovaProdotti, trovaLezioni: trovaLezioni, paroleUtili: paroleUtili, perCapitolo: perCapitolo,
    htmlPerCapitolo: htmlPerCapitolo, lezioniClasse: lezioniClasse, htmlPerClasse: htmlPerClasse, linkClasse: linkClasse, htmlHub: htmlHub, htmlCollegate: htmlCollegate, htmlRisultati: htmlRisultati,
    linkProdotto: linkProdotto, htmlProdottiLezione: htmlProdottiLezione, htmlVerifica: htmlVerifica, htmlFoto: htmlFoto, htmlLezione: htmlLezione,
    htmlSalta: htmlSalta, nomeFoto: nomeFoto, diapositive: diapositive, titoloDiapositiva: titoloDiapositiva, testoDiapositiva: testoDiapositiva, fotoDalVivo: fotoDalVivo,
    frasiPasso: frasiPasso, marcaParole: marcaParole, htmlCarta: htmlCarta, htmlMese: htmlMese,
    monta: monta, apriPagina: apriPagina, ferma: ferma, Scene: Scene
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Lezioni = API;
})(typeof window !== 'undefined' ? window : this);
