/* Schemi animati delle lezioni «Come agiscono i prodotti» (app/lezioni.js li mostra, i testi sono in configs/lezioni_prodotti.yaml).
   Ogni scena è un disegno SVG 360 x 220 fatto a passi. Un elemento con data-p="2" compare dal passo 2 in poi, "2-3" solo nei
   passi 2 e 3, "-3" fino al passo 3. Un elemento con data-m="3" e le variabili --dx e --dy si sposta da quel passo (e vi resta).
   I colori sono classi (f* riempimento, s* contorno) definite in index.html, così seguono il tema chiaro e scuro.
   Il numero di passi di una scena deve essere uguale ai passi della lezione (lo controlla tests/test_lezioni.py). */
(function (root) {
  'use strict';
  var N = function (v) { return Math.round(v * 10) / 10; };
  var x; // contatore dei cicli nelle scene
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ---------------------------------------------------------------- pezzi di disegno
  function rect(x, y, w, h, c, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : '') + ' class="' + c + '"/>'; }
  function circ(x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + c + '"/>'; }
  function ell(x, y, rx, ry, c, rot) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" class="' + c + '"' + (rot ? ' transform="rotate(' + rot + ' ' + x + ' ' + y + ')"' : '') + '/>'; }
  function path(d, c) { return '<path d="' + d + '" class="' + c + '"/>'; }
  function line(x1, y1, x2, y2, c) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + c + '"/>'; }
  function txt(x, y, s, c) { return '<text x="' + x + '" y="' + y + '" class="t ' + (c || '') + '">' + esc(s) + '</text>'; }
  function at(x, y, inner, extra) { return '<g transform="translate(' + x + ' ' + y + ')"' + (extra || '') + '>' + inner + '</g>'; }
  // elemento che compare al passo p
  function g(p, inner, c) { return '<g class="e ' + (c || '') + '" data-p="' + p + '">' + inner + '</g>'; }
  // elemento che compare al passo p e si sposta di (dx, dy) dal passo m
  function gm(p, m, dx, dy, inner, c) { return '<g class="e mv ' + (c || '') + '" data-p="' + p + '" data-m="' + m + '" style="--dx:' + dx + 'px;--dy:' + dy + 'px">' + inner + '</g>'; }
  // freccia con la punta piena; col: lettera del colore (N, P, K, O, Y...)
  function arrow(x1, y1, x2, y2, col) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L, h = 7, w = 3.6;
    var bx = x2 - ux * h, by = y2 - uy * h;
    return line(x1, y1, N(bx), N(by), 's' + col + ' w2') +
      '<polygon points="' + N(x2) + ',' + N(y2) + ' ' + N(bx - uy * w) + ',' + N(by + ux * w) + ' ' + N(bx + uy * w) + ',' + N(by - ux * w) + '" class="f' + col + '"/>';
  }
  function croce(x, y, s) { s = s || 6; return line(x - s, y - s, x + s, y + s, 'sK w3') + line(x - s, y + s, x + s, y - s, 'sK w3'); }
  function spunta(x, y) { return path('M' + (x - 6) + ',' + y + ' l4.5,5 l8,-10', 'sO w3 nf'); }
  function spora(x, y, c) { return at(x, y, ell(0, 0, 7, 5, c || 'fS') + path('M6,2 q6,3 9,-1', 'sS w2 nf')); }
  function goccia(x, y, c) { return at(x, y, path('M0,-7 C4,-1 6,2 6,4 A6,6 0 0 1 -6,4 C-6,2 -4,-1 0,-7Z', c || 'fP')); }
  function puntino(x, y, c, r) { return circ(x, y, r || 2.6, c || 'fP'); }
  function mito(x, y, c) { return at(x, y, ell(0, 0, 14, 8, c || 'fO') + path('M-9,0 l3,-4 l3,8 l3,-8 l3,8 l3,-4', 'sW w1 nf')); }
  function ingranaggio(x, y, r, c) {
    var d = '';
    for (var i = 0; i < 8; i++) d += rect(-2.6, -r - 3.4, 5.2, 6.4, c, 1).replace('/>', ' transform="rotate(' + (i * 45) + ')"/>');
    return at(x, y, d + circ(0, 0, r, c) + circ(0, 0, r * 0.38, 'fW'));
  }
  function mattone(x, y, c) { return rect(x, y, 9, 5, c || 'fY', 1); }
  function bruco(x, y, n, c, dir) {
    var s = '';
    for (var i = 0; i < n; i++) s += circ(i * 8 * (dir || 1), (i % 2) * -1.5, 5.2, c || 'fO');
    return at(x, y, s + circ((n - 1) * 8 * (dir || 1) + 4 * (dir || 1), -1, 4.4, 'fK') + circ((n - 1) * 8 * (dir || 1) + 5.6 * (dir || 1), -2, 1, 'fW'));
  }
  function ape(x, y) {
    return at(x, y, ell(0, 0, 8, 5.5, 'fY') + rect(-3, -5.5, 2.2, 11, 'fI') + rect(1.5, -5.4, 2.2, 10.8, 'fI') + ell(-3, -7, 5, 3, 'fW', -20) + ell(3, -7, 5, 3, 'fW', 20));
  }
  function coccinella(x, y) { return at(x, y, ell(0, 0, 7, 6, 'fK') + line(0, -6, 0, 6, 'sI w1') + circ(-2.5, -1, 1.2, 'fI') + circ(2.5, 2, 1.2, 'fI') + circ(0, -7, 2.6, 'fI')); }
  function afide(x, y, c) {
    var z = '';
    for (var i = -1; i <= 1; i++) z += line(i * 3, 3, i * 4.5, 8, 'sN w1') + line(i * 3, 3, i * 4.5 - 1, 8, 'sN w1');
    return at(x, y, z + ell(0, 0, 7, 5, c || 'fO') + circ(-7, -1, 2.6, c || 'fO') + line(-9, -3, -12, -7, 'sN w1'));
  }
  // foglia vista dall'alto, lunga w, con la punta che parte da (x, y); rot in gradi
  function fogliaTop(x, y, w, c, rot) {
    var h = w * 0.27;
    return '<g transform="translate(' + x + ' ' + y + ')' + (rot ? ' rotate(' + rot + ')' : '') + '">' +
      path('M0,0 C' + N(w * 0.28) + ',' + N(-h) + ' ' + N(w * 0.75) + ',' + N(-h) + ' ' + w + ',0 C' + N(w * 0.75) + ',' + N(h) + ' ' + N(w * 0.28) + ',' + N(h) + ' 0,0Z', c || 'fL') +
      line(0, 0, N(w * 0.94), 0, 'sL2 w1') + '</g>';
  }
  function scala(s, inner) { return '<g transform="scale(' + s + ')">' + inner + '</g>'; }
  function svg(inner, etichetta) {
    return '<svg viewBox="0 0 360 220" role="img" aria-label="' + esc(etichetta) + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">' + inner + '</svg>';
  }
  // foglia in sezione: cuticola, tessuto a palizzata, tessuto lacunoso (tra i due passano i vasi)
  function fogliaSezione(y0, h) {
    var s = rect(30, y0, 300, h, 'fL2', 14) + rect(32, y0 + 2, 296, h - 4, 'fL4', 12) + rect(30, y0, 300, 5, 'fA o6', 2) + rect(30, y0 + h - 5, 300, 5, 'fA o6', 2), i;
    for (i = 0; i < 19; i++) s += rect(40 + i * 15.5, y0 + 8, 11, N(h * 0.3), 'fL', 4);
    for (i = 0; i < 12; i++) s += circ(46 + i * 24, N(y0 + h * 0.74 + (i % 2) * 5), 6, 'fL3 o7');
    return s;
  }

  var S = {};
  var API = { helpers: { rect: rect, circ: circ, ell: ell, path: path, line: line, txt: txt, at: at, g: g, gm: gm, arrow: arrow, croce: croce, spunta: spunta,
    spora: spora, goccia: goccia, puntino: puntino, mito: mito, ingranaggio: ingranaggio, mattone: mattone, bruco: bruco, ape: ape, coccinella: coccinella,
    afide: afide, scala: scala, fogliaTop: fogliaTop, fogliaSezione: fogliaSezione, svg: svg, esc: esc }, scene: S };

  // ================================================================ 1. scudo (rame, zolfo, folpet)
  S.scudo = {
    passi: 5, etichetta: 'Una foglia con le spore del fungo; il trattamento forma un velo di prodotto che ferma la spora; la pioggia lo lava via',
    svg: function () {
      var o = rect(20, 150, 320, 26, 'fL', 12) + rect(20, 150, 320, 4, 'fL2', 2) + txt(28, 192, 'foglia', 'ts');
      // passo 1: spore nell'aria
      o += g('1-2', at(80, 62, '<g class="deriva">' + spora(0, 0) + '</g>') + at(240, 48, '<g class="deriva d2">' + spora(0, 0) + '</g>') + at(160, 92, '<g class="deriva d3">' + spora(0, 0) + '</g>') + txt(54, 30, 'spore nell\'aria', 'tb'));
      // passo 2: le gocce e il velo
      var gocce = '';
      [50, 100, 150, 200, 250, 300].forEach(function (x, i) { gocce += at(x, 60 + (i % 2) * 20, '<g class="cade" style="animation-delay:' + (i * 0.3) + 's">' + goccia(0, 0) + '</g>'); });
      o += g('2', gocce + txt(250, 30, 'il trattamento', 'tb'));
      o += g('2-3', rect(20, 145, 320, 6, 'fP o6', 3) + txt(246, 140, 'velo di prodotto (rame, zolfo o folpet)', 'ts tm'));
      // passo 3: una spora sul velo
      o += g('3', spora(120, 136) + croce(120, 136, 8) + puntino(104, 132, 'fP') + puntino(108, 142, 'fP') + puntino(134, 131, 'fP') + puntino(138, 142, 'fP') + puntino(120, 124, 'fP') +
        txt(120, 104, 'la spora si ferma', 'tb tm') + txt(120, 116, 'colpita in tanti punti', 'ts tm'));
      // passo 4: pioggia, velo ridotto, foglia nuova scoperta con una spora che vive
      var pioggia = '';
      [40, 80, 120, 160, 200, 240].forEach(function (x, i) { pioggia += at(x, 40 + (i % 3) * 14, '<g class="cade" style="animation-delay:' + (i * 0.25) + 's">' + line(0, 0, -2, 9, 'sP w2') + '</g>'); });
      o += g('4', pioggia + txt(90, 28, 'pioggia', 'tb'));
      o += g('4', rect(20, 145, 130, 6, 'fP o3', 3) + txt(85, 140, 'velo che si assottiglia', 'ts tm'));
      o += g('4', at(290, 150, path('M0,0 C8,-26 40,-30 56,-8 C40,-4 20,0 0,0Z', 'fL4') + line(0, 0, 50, -12, 'sL2 w1')) + spora(318, 126) + txt(292, 108, 'foglia nuova: scoperta', 'ts tm'));
      // passo 5: multisito
      o += g('5', circ(130, 88, 30, 'fW sN w1') + circ(130, 88, 12, 'fG') + arrow(130, 38, 130, 62, 'P') + arrow(80, 56, 106, 72, 'P') + arrow(180, 56, 154, 72, 'P') +
        arrow(76, 108, 100, 98, 'P') + arrow(184, 108, 160, 98, 'P') + arrow(102, 138, 116, 114, 'P') + arrow(158, 138, 144, 114, 'P') + txt(130, 16, 'multisito: tanti bersagli insieme', 'tb tm') +
        circ(290, 88, 30, 'fW sN w1') + circ(290, 88, 12, 'fG') + arrow(290, 36, 290, 62, 'K') + txt(290, 16, 'bersaglio singolo', 'tb tm') + txt(290, 134, 'il fungo può cambiare', 'ts tm') + txt(290, 145, 'quell\'unico punto', 'ts tm') +
        txt(130, 134, 'cambiarli tutti è molto difficile', 'ts tm'));
      return svg(o, S.scudo.etichetta);
    }
  };

  // ================================================================ 2. movimento nella foglia
  S.movimento = {
    passi: 5, etichetta: 'Sezione di una foglia: il prodotto di contatto resta sopra, il translaminare attraversa, il sistemico sale nei vasi, l\'ambimobile sale e scende',
    svg: function () {
      var o = fogliaSezione(68, 84);
      o += rect(40, 104, 280, 7, 'fW sP w1', 3.5) + rect(40, 114, 280, 7, 'fW sY w1', 3.5);
      o += g('1', txt(40, 54, 'xilema (blu): acqua e sali verso l\'alto', 'ts') + line(60, 57, 60, 103, 'sP w1') + txt(40, 176, 'floema (arancio): zuccheri verso il basso', 'ts') + line(60, 155, 60, 122, 'sY w1') +
        txt(320, 196, 'sezione di una foglia', 'ts te'));
      var gc = '';
      [70, 110, 150, 230, 270, 310].forEach(function (px) { gc += goccia(px, 62); });
      o += g('2', gc + txt(180, 22, 'contatto: resta sulla superficie', 'tb tm') + txt(180, 36, 'la pagina inferiore resta scoperta', 'ts tm'));
      var gt = '';
      [80, 140, 240, 300].forEach(function (px) { gt += puntino(px, 78, 'fP', 3.4); });
      o += gm('3', 3, 0, 66, gt);
      o += g('3', txt(180, 22, 'translaminare: attraversa la foglia', 'tb tm') + txt(180, 36, 'citotropico: resta negli strati superficiali', 'ts tm'));
      var gs = '';
      [60, 85, 110].forEach(function (px) { gs += puntino(px, 107.5, 'fP', 3.4); });
      o += gm('4', 4, 190, 0, gs);
      o += g('4', txt(180, 22, 'sistemico: sale con l\'acqua', 'tb tm') + txt(180, 36, 'arriva anche alle foglie nuove', 'ts tm'));
      var ga = '';
      [300, 275, 250].forEach(function (px) { ga += puntino(px, 117.5, 'fP', 3.4); });
      o += gm('5', 5, -190, 0, ga);
      o += g('5', txt(180, 22, 'ambimobile: su e giù (fosfonati)', 'tb tm') + txt(180, 36, 'fino a colletto e radici', 'ts tm'));
      return svg(o, S.movimento.etichetta);
    }
  };

  // ================================================================ 3. quando agisce un prodotto
  S.quando = {
    passi: 5, etichetta: 'La storia di un\'infezione, dalla spora alle nuove spore, e i momenti in cui agiscono prodotti preventivi, curativi ed eradicanti',
    svg: function () {
      var xs = [36, 94, 152, 210, 268, 326], nomi = ['spora', 'germina', 'entra', 'incubazione', 'macchie', 'nuove spore'];
      var o = rect(20, 112, 320, 5, 'fN o3', 2);
      o += g('1-', rect(145, 100, 100, 30, 'fG o3', 6) + txt(195, 96, 'nessun segno visibile', 'ts tm'));
      xs.forEach(function (x, i) { o += circ(x, 114.5, 11, 'fW sN w2') + txt(x, 118.5, String(i + 1), 'tb tm') + txt(x, 140, nomi[i] === 'nuove spore' ? 'nuove' : nomi[i], 'ts tm') + (nomi[i] === 'nuove spore' ? txt(x, 151, 'spore', 'ts tm') : ''); });
      o += g('2-', path('M28,86 q0,-8 8,-8 h50 q8,0 8,8', 'sP w3 nf') + rect(22, 62, 82, 14, 'fP', 7) + txt(63, 72, 'preventivi', 'tw tm tb'));
      o += g('3-', path('M144,86 q0,-8 8,-8 h50 q8,0 8,8', 'sO w3 nf') + rect(112, 62, 132, 14, 'fO', 7) + txt(178, 72, 'curativi, bloccanti', 'tn tm tb') + txt(178, 56, 'se l\'etichetta lo permette', 'ts tm'));
      o += g('4-', path('M260,86 q0,-8 8,-8 h50 q8,0 8,8', 'sY w3 nf') + rect(254, 62, 90, 14, 'fY', 7) + txt(299, 72, 'eradicanti', 'tn tm tb') + txt(299, 56, 'solo se indicato', 'ts tm'));
      o += g('5', arrow(40, 178, 330, 178, 'K') + txt(185, 196, 'più si aspetta, meno prodotti funzionano', 'tb tm') + rect(40, 160, 40, 8, 'fO', 3) + rect(80, 160, 60, 8, 'fY', 3) + rect(140, 160, 190, 8, 'fK', 3) +
        txt(60, 156, 'tanti', 'ts tm') + txt(235, 156, 'pochi', 'ts tm'));
      return svg(o, S.quando.etichetta);
    }
  };

  // ================================================================ 4. funghi veri: ergosterolo e punta della ifa
  S.funghi_veri = {
    passi: 5, etichetta: 'La membrana di un fungo si costruisce con mattoni di ergosterolo; i triazoli bloccano la fabbrica; il metrafenone deforma la punta della ifa',
    svg: function () {
      var o = '';
      // cellula (passi 1-4)
      var mem = '', ix;
      for (ix = 0; ix < 11; ix++) mem += mattone(30 + ix * 12.4, 44, 'fY') + mattone(30 + ix * 12.4, 150, 'fY');
      for (ix = 0; ix < 5; ix++) mem += rect(26, 56 + ix * 18, 5, 9, 'fY', 1) + rect(166, 56 + ix * 18, 5, 9, 'fY', 1);
      o += g('1-4', rect(24, 42, 150, 118, 'fW sN w2', 20) + circ(80, 100, 16, 'fT') + circ(130, 112, 10, 'fA') + txt(99, 34, 'cellula del fungo', 'tb tm'));
      o += g('1-3', mem + txt(99, 182, 'membrana: mattoni di ergosterolo', 'ts tm'));
      o += g('4', rect(24, 42, 150, 118, 'nf sK w3 tratti', 20) + goccia(60, 168, 'fA') + goccia(120, 172, 'fA') + goccia(160, 164, 'fA') + txt(99, 182, 'la membrana perde', 'ts tm'));
      // fabbrica (passi 2-4)
      o += g('2-4', rect(196, 54, 150, 100, 'fW sN w1', 8) + txt(271, 48, 'la fabbrica dell\'ergosterolo', 'tb tm') +
        rect(204, 88, 36, 22, 'fT', 4) + txt(222, 102, 'inizio', 'ts tm tw') + arrow(240, 99, 262, 99, 'N') + '<g class="gira">' + ingranaggio(282, 99, 15, 'fG') + '</g>' + arrow(298, 99, 322, 99, 'N') + mattone(318, 94, 'fY') +
        txt(282, 128, 'C14-demetilasi', 'ts tm') + txt(282, 138, '(bersaglio dei triazoli)', 'ts tm'));
      // passo 3: triazoli sull'enzima, spiroxamina su altri passaggi della catena
      o += g('3-4', puntino(268, 86, 'fP', 4) + puntino(298, 86, 'fP', 4) + puntino(283, 80, 'fP', 4) + croce(310, 99, 7) + txt(271, 168, 'triazoli: FRAC 3', 'tb tm') + txt(271, 180, 'spiroxamina: FRAC 5, altri enzimi', 'ts tm'));
      // passo 5: la punta della ifa
      o += g('5', path('M20,110 C80,100 140,120 200,108 C250,98 290,104 300,108', 'fW sN w3 nf') + path('M20,124 C80,114 140,134 200,122 C250,112 290,118 300,122', 'sN w3 nf') +
        path('M60,108 L270,106 M60,116 L270,115', 'sP w1 nf fluisce') +
        path('M300,108 C312,98 326,96 334,104 C346,112 342,126 330,128 C318,130 308,124 300,122', 'fY sK w3') + path('M334,104 C340,92 352,92 354,100', 'sK w2 nf') + path('M336,128 C342,140 350,140 352,132', 'sK w2 nf') +
        txt(180, 70, 'metrafenone: FRAC 50', 'tb tm') + txt(180, 84, 'la punta della ifa si deforma e non si allunga', 'ts tm') + txt(180, 168, 'il bersaglio esatto non è del tutto chiarito', 'ts tm') +
        txt(200, 148, 'filamenti dello scheletro (actina)', 'ts tm'));
      return svg(o, S.funghi_veri.etichetta);
    }
  };

  // ================================================================ 5. peronospora: tre bersagli
  S.peronospora = {
    passi: 5, etichetta: 'Una cellula di peronospora con il nucleo, lo scheletro e i mitocondri: i punti colpiti da fenilammidi, zoxamide e amisulbrom; il cimoxanil e i partner multisito',
    svg: function () {
      var nx = 76, tx = 172, mx = 268;
      var o = rect(24, 40, 312, 128, 'fW sN w2', 28) + txt(180, 28, 'cellula di peronospora (oomicete)', 'tb tm');
      o += circ(nx, 100, 28, 'fT') + circ(nx, 100, 11, 'fW') + path('M' + (nx - 24) + ',142 q8,-10 16,0 t16,0 t16,0', 'sN w2 nf') + txt(nx, 160, 'nucleo (RNA)', 'ts tm');
      var mt = '', rotti = '';
      [-36, -18, 0, 18, 36].forEach(function (d) { mt += line(N(tx - d * 0.6), 70, N(tx + d * 0.6), 130, 'sL2 w3'); rotti += line(N(tx - d * 0.6), 70, N(tx - d * 0.35), 92, 'sL2 w3') + line(N(tx + d * 0.35), 108, N(tx + d * 0.6), 130, 'sL2 w3'); });
      o += g('1-2', mt) + g('3-', rotti) + txt(tx, 160, 'scheletro (tubulina)', 'ts tm');
      o += mito(mx, 88, 'fO') + mito(mx + 2, 124, 'fO') + txt(mx, 160, 'mitocondri (energia)', 'ts tm');
      o += g('2', txt(180, 56, 'FRAC 4 (fenilammidi): RNA polimerasi', 'tb tm'));
      o += g('2-', puntino(nx - 18, 74, 'fP', 4.5) + puntino(nx, 68, 'fP', 4.5) + puntino(nx + 18, 74, 'fP', 4.5) + croce(nx, 142, 8));
      o += g('3', txt(180, 56, 'FRAC 22 (zoxamide): tubulina', 'tb tm'));
      o += g('3-', puntino(tx - 28, 100, 'fP', 4.5) + puntino(tx + 28, 100, 'fP', 4.5) + croce(tx, 100, 8));
      o += g('4', txt(180, 56, 'FRAC 21 (amisulbrom): respirazione', 'tb tm'));
      o += g('4-', puntino(mx - 26, 76, 'fP', 4.5) + puntino(mx + 28, 104, 'fP', 4.5) + croce(mx, 106, 8));
      o += g('5', rect(24, 176, 152, 38, 'fK', 10) + txt(100, 191, 'FRAC 27 (cimoxanil)', 'tw tb tm') + txt(100, 205, 'meccanismo non chiarito', 'tw ts tm') +
        rect(184, 176, 152, 38, 'fP', 10) + txt(260, 191, '+ multisito', 'tw tb tm') + txt(260, 205, 'rame, folpet: partner', 'tw ts tm'));
      return svg(o, S.peronospora.etichetta);
    }
  };

  // ================================================================ 6. difese: elicitori e fosfonati
  S.difese = {
    passi: 5, etichetta: 'Un elicitore avvisa la cellula della pianta, che manda il segnale alle altre cellule e rinforza le pareti: quando arriva il patogeno la risposta è pronta',
    svg: function () {
      var o = '';
      var cella = function (x, y, cls, extra) { return rect(x, y, 110, 100, 'fW ' + cls, 18) + circ(x + 38, y + 50, 12, 'fT') + circ(x + 76, y + 62, 8, 'fA') + (extra || ''); };
      o += g('1-3', cella(40, 70, 'sN w2') + cella(210, 70, 'sN w2'));
      o += g('4-', cella(40, 70, 'sO w6') + cella(210, 70, 'sO w6'));
      o += g('1', txt(95, 190, 'difese a riposo', 'tb tm') + '<g class="zzz">' + txt(150, 76, 'z z z', 'tb') + '</g>');
      // 2: elicitore e recettori
      o += g('2', at(40, 20, '<g class="deriva">' + path('M0,0 l10,0 l-5,9z', 'fK') + '</g>') + at(70, 8, '<g class="deriva d2">' + rect(0, 0, 9, 9, 'fL', 1) + '</g>') +
        txt(110, 22, 'elicitore (COS-OGA): pezzi di fungo', 'ts') + txt(110, 33, 'e di parete della pianta', 'ts') +
        path('M60,70 l-5,-9 l5,3 l5,-3z M80,70 l-5,-9 l5,3 l5,-3z', 'fO') + '<circle cx="95" cy="120" r="46" class="glow"/>' + txt(95, 190, 'la cellula riconosce il segnale', 'tb tm'));
      // 3: il segnale va alle altre cellule
      o += g('3', arrow(152, 114, 208, 114, 'Y') + path('M158,96 q14,-12 28,0 M158,132 q14,12 28,0', 'sY w2 nf fluisce') + txt(180, 40, 'segnale (acido salicilico)', 'tb tm') + txt(180, 54, 'a tutta la pianta', 'ts tm') + txt(180, 190, 'resistenza sistemica acquisita', 'tb tm'));
      // 4: barriere
      o += g('4', circ(78, 118, 4, 'fK') + circ(104, 128, 4, 'fK') + circ(248, 118, 4, 'fK') + circ(274, 128, 4, 'fK') + txt(180, 36, 'pareti più spesse', 'tb tm') + txt(180, 50, 'e sostanze contro i patogeni', 'ts tm') + txt(180, 190, 'il lavoro lo fa la pianta', 'tb tm'));
      // 5: arriva il patogeno
      o += g('5', at(180, 36, '<g class="deriva">' + spora(0, 0) + '</g>') + arrow(180, 48, 150, 96, 'K') + croce(150, 100, 8) + txt(180, 190, 'risposta più rapida: serve prima, e ripetuta', 'tb tm'));
      return svg(o, S.difese.etichetta);
    }
  };

  // ================================================================ 7. antagonisti: Trichoderma e Pythium oligandrum
  S.antagonisti = {
    passi: 4, etichetta: 'Microrganismi utili occupano lo spazio della foglia, avvolgono le ife del patogeno e aiutano la pianta a difendersi',
    svg: function () {
      var o = rect(20, 150, 320, 30, 'fL', 12) + rect(20, 150, 320, 4, 'fL2', 2);
      // patogeno
      o += path('M40,150 C60,120 80,140 100,110 C120,84 150,100 170,70', 'sK w3 nf') + path('M170,70 C190,52 210,60 226,40', 'sK w3 nf') + path('M100,110 C124,112 140,122 150,148', 'sK w3 nf') + spora(60, 146, 'fK');
      o += txt(120, 40, 'patogeno', 'tb');
      // alleati
      var al = '', k;
      for (k = 0; k < 16; k++) al += circ(30 + k * 19 + (k % 3) * 3, 142 - (k % 2) * 5, 4.2, 'fO');
      o += g('2', al + txt(262, 120, 'alleati: occupano lo spazio', 'tb tm') + txt(262, 134, 'e consumano il cibo', 'ts tm'));
      o += g('3', path('M80,127 q10,-8 20,0 t20,0 t20,0 t20,0', 'sO w3 nf') + path('M100,110 q8,6 14,-4 t14,-2 t14,2', 'sO w3 nf') + txt(262, 40, 'micoparassitismo', 'tb tm') + txt(262, 54, 'avvolgono le ife e se ne nutrono', 'ts tm'));
      o += g('4', rect(290, 90, 56, 54, 'fW sO w4', 10) + circ(318, 118, 9, 'fT') + arrow(250, 140, 286, 120, 'O') + txt(262, 76, 'la pianta rinforza le difese', 'ts tm') + txt(262, 196, 'vanno messi prima del patogeno', 'tb tm'));
      return svg(o, S.antagonisti.etichetta);
    }
  };

  // ================================================================ 8. nervi: piretroidi e carbammati
  S.nervi = {
    passi: 5, etichetta: 'Un nervo di insetto con i canali del sodio: il piretroide li tiene aperti, il carbammato blocca l\'enzima della sinapsi',
    svg: function () {
      var o = bruco(20, 18, 5, 'fO') + rect(20, 90, 190, 30, 'fW sN w2', 15) + rect(226, 90, 114, 30, 'fW sN w2', 15) + txt(115, 80, 'nervo', 'ts tm') + txt(283, 80, 'nervo vicino', 'ts tm') + txt(218, 138, 'sinapsi', 'ts tm');
      var canale = function (c) { var s = '', k; for (k = 0; k < 4; k++) s += rect(53 + k * 40, 86, 6, 8, c, 1) + rect(53 + k * 40, 116, 6, 8, c, 1); return s; };
      o += g('1-2', canale('fN') + txt(56, 150, 'canali del sodio', 'ts') + arrow(70, 144, 60, 126, 'N'));
      o += g('3-', canale('fK'));
      o += g('1', txt(180, 44, 'le cellule nervose', 'tb tm') + txt(180, 58, 'parlano con piccoli segnali elettrici', 'ts tm'));
      o += g('2', '<g style="--run:150px">' + at(40, 105, '<g class="pulso">' + circ(0, 0, 6, 'fY') + '</g>') + '</g>' + txt(180, 44, 'un segnale, poi calma', 'tb tm'));
      var raffica = '', k;
      for (k = 0; k < 4; k++) raffica += at(40, 105, '<g class="pulso" style="animation-delay:' + (k * 0.4) + 's">' + circ(0, 0, 5, 'fK') + '</g>');
      o += g('3', '<g style="--run:150px">' + raffica + '</g>' + puntino(60, 76, 'fP', 3.5) + puntino(100, 76, 'fP', 3.5) + puntino(140, 76, 'fP', 3.5) +
        txt(180, 36, 'piretroidi (IRAC 3A): canali aperti,', 'tb tm') + txt(180, 50, 'segnali a raffica', 'tb tm') + txt(180, 176, 'tremori, paralisi: effetto abbattente', 'tb tm'));
      var ac = '';
      [[214, 96], [220, 106], [214, 114], [222, 100], [212, 104], [220, 112]].forEach(function (pt) { ac += puntino(pt[0], pt[1], 'fY', 2.8); });
      o += g('4', ac + at(216, 152, ell(0, 0, 11, 7, 'fG') + croce(0, 0, 6)) + puntino(198, 152, 'fP', 3.5) + txt(180, 36, 'carbammati (IRAC 1A):', 'tb tm') + txt(180, 50, 'l\'enzima che spegne il segnale è bloccato', 'tb tm') +
        txt(262, 156, 'enzima', 'ts tm') + txt(180, 188, 'il segnale resta acceso', 'tb tm'));
      o += g('5', rect(70, 146, 220, 50, 'fW sN w1', 10) + ape(110, 172) + coccinella(160, 174) + path('M230,188 l16,-28 l16,28z', 'fY sN w1') + txt(246, 184, '!', 'tb tm') +
        txt(180, 36, 'ampio spettro: contatto e ingestione', 'tb tm') + txt(180, 50, 'attenzione ad api e insetti utili', 'ts tm') + txt(180, 212, 'leggi le frasi dell\'etichetta', 'ts tm'));
      return svg(o, S.nervi.etichetta);
    }
  };

  // ================================================================ 9. Bt
  S.bt = {
    passi: 5, etichetta: 'Una larva mangia la foglia trattata con Bt: nell\'intestino i cristalli si sciolgono e la tossina fa dei pori nella parete',
    svg: function () {
      var o = rect(20, 168, 320, 22, 'fL', 10) + rect(20, 168, 320, 4, 'fL2', 2);
      var cristalli = '';
      [60, 110, 160, 210, 260].forEach(function (x) { cristalli += at(x, 160, path('M0,-5 l5,5 l-5,5 l-5,-5z', 'fP sN w1')); });
      o += g('1-2', cristalli + txt(180, 208, 'cristalli di proteine del batterio', 'ts tm'));
      o += g('1', bruco(30, 150, 6, 'fO') + txt(100, 124, 'una larva sulla foglia', 'tb tm') + path('M240,155 q10,-12 20,0', 'sN w1 nf') + puntino(240, 150, 'fN', 1.5));
      // 2: la larva mangia, i cristalli entrano
      o += g('2', rect(14, 62, 262, 54, 'fO sN w2', 27) + rect(42, 80, 210, 18, 'fW sN w1', 9) + at(30, 90, '<g class="pulso" style="--run:200px">' + path('M0,-5 l5,5 l-5,5 l-5,-5z', 'fP sN w1') + '</g>') +
        circ(286, 86, 18, 'fK') + circ(293, 80, 3, 'fW') + path('M300,96 q18,0 22,18', 'fL sL2 w2') + txt(150, 50, 'la larva mangia: i cristalli arrivano nell\'intestino', 'tb tm'));
      // 3: intestino: cristalli che si sciolgono
      o += g('3', rect(20, 70, 320, 80, 'fW sN w2', 20) + txt(180, 62, 'intestino alcalino della larva', 'tb tm') + at(70, 110, path('M0,-9 l9,9 l-9,9 l-9,-9z', 'fP sN w1')) + arrow(96, 110, 140, 110, 'N') +
        path('M160,100 l6,0 l-3,-7z M176,118 l6,0 l-3,-7z M190,102 l6,0 l-3,-7z M206,120 l6,0 l-3,-7z M222,104 l6,0 l-3,-7z', 'fP') + txt(70, 140, 'cristallo', 'ts tm') + txt(200, 140, 'tossina attivata', 'ts tm'));
      // 4: pori nella parete
      var cellule = '';
      for (x = 0; x < 8; x++) cellule += rect(34 + x * 38, 112, 34, 30, 'fL4 sN w1', 6) + path('M' + (44 + x * 38) + ',112 l5,-8 l5,8', 'sO w2 nf');
      o += g('4', rect(20, 84, 320, 28, 'fW sN w1', 4) + cellule + puntino(70, 126, 'fW', 5) + puntino(146, 126, 'fW', 5) + puntino(222, 126, 'fW', 5) +
        puntino(72, 160, 'fA', 3) + puntino(148, 166, 'fA', 3) + puntino(224, 160, 'fA', 3) + txt(180, 62, 'la tossina si lega ai recettori e fa dei pori', 'tb tm') + txt(180, 76, 'la larva smette di mangiare e muore in pochi giorni', 'ts tm'));
      // 5: selettivo
      o += g('5', bruco(50, 100, 5, 'fO') + spunta(150, 102) + txt(80, 140, 'larva di lepidottero: bersaglio', 'ts tm') + afide(230, 100, 'fO') + croce(264, 98, 8) + txt(240, 140, 'altri insetti: non sono il bersaglio', 'ts tm') +
        txt(180, 46, 'solo per ingestione, solo larve di lepidotteri', 'tb tm') + txt(180, 208, 'si interviene alla comparsa delle prime larve', 'tb tm'));
      return svg(o, S.bt.etichetta);
    }
  };

  // ================================================================ 10. acari
  S.acari = {
    passi: 5, etichetta: 'Il ciclo di un acaro (uovo, larva, ninfa, adulto): i METI colpiscono le forme mobili, l\'exitiazox uova e forme giovani; le generazioni si ripetono in fretta',
    svg: function () {
      var o = arrow(68, 82, 108, 58, 'N') + arrow(150, 48, 210, 48, 'N') + arrow(252, 58, 290, 80, 'N') + path('M298,112 C268,160 92,160 62,114', 'sN w2 nf') + arrow(72, 126, 62, 112, 'N');
      o += circ(56, 96, 10, 'fW sN w2') + ell(130, 48, 13, 9, 'fL4 sN w2') + ell(234, 48, 15, 10, 'fL4 sN w2') + ell(304, 92, 18, 12, 'fK sN w2');
      o += txt(32, 100, 'uovo', 'ts te') + txt(130, 90, 'larva', 'ts tm') + txt(234, 92, 'ninfa', 'ts tm') + txt(304, 62, 'adulto', 'ts tm');
      o += g('2', circ(130, 48, 20, 'nf sK w3') + circ(234, 48, 22, 'nf sK w3') + circ(304, 92, 26, 'nf sK w3') + mito(180, 92, 'fO') + croce(180, 92, 10) + txt(180, 114, 'mitocondri', 'ts tm') +
        txt(180, 184, 'METI (IRAC 21A): fermano i mitocondri', 'tb tm') + txt(180, 198, 'le forme mobili restano senza energia', 'ts tm'));
      o += g('3', circ(56, 96, 19, 'nf sP w3') + circ(130, 48, 22, 'nf sP w3') + circ(234, 48, 24, 'nf sP w3') + txt(180, 184, 'exitiazox (IRAC 10A): uova e forme giovani', 'tb tm') + txt(180, 198, 'blocca lo sviluppo, per contatto', 'ts tm'));
      o += g('4', circ(56, 96, 19, 'nf sP w3') + circ(130, 48, 22, 'nf sP w3') + circ(234, 48, 24, 'nf sP w3') + circ(130, 48, 28, 'nf sK w3') + circ(234, 48, 30, 'nf sK w3') + circ(304, 92, 26, 'nf sK w3') +
        txt(180, 184, 'insieme coprono tutto il ciclo', 'tb tm') + txt(180, 198, 'blu: uova e forme giovani · rosso: forme mobili', 'ts tm'));
      var gen = '', k;
      for (k = 0; k < 14; k++) gen += circ(34 + k * 22, 10, 3 + (k % 3), k % 4 === 3 ? 'fK' : 'fL4');
      o += g('5', gen + txt(180, 184, 'molte generazioni all\'anno: cambia gruppo IRAC', 'tb tm') + txt(180, 198, 'per non selezionare gli acari resistenti', 'ts tm'));
      return svg(o, S.acari.etichetta);
    }
  };

  // ================================================================ 11. chelati (ferro)
  S.chelati = {
    passi: 5, etichetta: 'Nel terreno calcareo il ferro è bloccato; un chelato lo tiene sciolto e lo porta alla radice; EDTA, DTPA ed EDDHA reggono pH diversi',
    svg: function () {
      var suolo = rect(0, 132, 360, 88, 'fA o3') + path('M0,132 q45,-6 90,0 t90,0 t90,0 t90,0', 'sA w2 nf');
      var radice = path('M200,118 l0,44 M200,142 l-24,24 M200,142 l24,20 M200,158 l-12,24', 'sL2 w3 nf') + txt(200, 204, 'radice', 'ts tm');
      var foglia = function (c) { return at(258, 100, path('M0,0 C10,-30 50,-34 70,-10 C50,0 20,4 0,0Z', c) + line(0, 0, 60, -12, 'sL2 w2') + line(20, -2, 40, -18, 'sL2 w1') + line(30, -4, 50, -2, 'sL2 w1')); };
      var pinza = at(120, 152, path('M-12,-10 q-10,10 0,20', 'sP w4 nf') + path('M12,-10 q10,10 0,20', 'sP w4 nf') + circ(0, 0, 6, 'fY'));
      var o = '';
      o += g('1-4', suolo + radice);
      o += g('1-2', circ(66, 160, 6, 'fY') + circ(76, 168, 6, 'fY') + circ(60, 174, 6, 'fY') + circ(72, 180, 6, 'fY') + path('M92,150 l8,-6 l8,6 l-8,6z M30,188 l8,-6 l8,6 l-8,6z', 'fW sN w1') + txt(66, 202, 'ferro bloccato', 'ts tm'));
      o += g('1', txt(180, 24, 'terreno calcareo (pH alto): il ferro si blocca', 'tb tm'));
      o += g('2', croce(150, 164, 7) + txt(180, 24, 'la radice non riesce ad assorbirlo', 'tb tm') + txt(180, 38, 'foglie giovani gialle, con le nervature verdi', 'ts tm'));
      o += g('2-3', foglia('fY'));
      o += g('3', pinza + txt(180, 24, 'il chelato è una pinza che tiene il ferro sciolto', 'tb tm') + txt(120, 184, 'chelato + ferro', 'ts tm'));
      o += gm('4', 4, 52, 6, pinza) + g('4', foglia('fL') + txt(180, 24, 'il chelato porta il ferro alla radice', 'tb tm') + txt(180, 38, 'le foglie nuove tornano verdi', 'ts tm'));
      var X = function (ph) { return N(30 + (ph - 4) / 6 * 300); };
      o += g('5', rect(30, 56, 300, 6, 'fW sN w1', 3) + txt(30, 48, 'pH 4', 'ts') + txt(330, 48, 'pH 10', 'ts te') + txt(180, 24, 'ogni chelato regge fino a un pH diverso', 'tb tm') +
        rect(30, 76, X(6.5) - 30, 16, 'fY', 4) + txt(36, 88, 'EDTA: fino a ~6,5', 'tn ts') + rect(30, 98, X(7.5) - 30, 16, 'fO', 4) + txt(36, 110, 'DTPA: fino a ~7,5', 'tn ts') + rect(30, 120, X(9) - 30, 16, 'fK', 4) + txt(36, 132, 'EDDHA: fino a ~9', 'tw ts') +
        line(X(8), 66, X(8), 148, 'sN w2 tratti') + txt(X(8), 162, 'terreno calcareo', 'ts tm') + txt(X(8), 174, '(pH ~8)', 'ts tm') + txt(180, 206, 'nei terreni calcarei serve l\'EDDHA', 'tb tm'));
      return svg(o, S.chelati.etichetta);
    }
  };

  // ================================================================ 12. coadiuvanti
  S.bagnante = {
    passi: 4, etichetta: 'Una goccia a perla sulla foglia cerata si allarga con il bagnante, resta dopo l\'asciugatura e deriva meno',
    svg: function () {
      var o = rect(20, 150, 320, 20, 'fL', 8) + rect(20, 150, 320, 5, 'fL2', 2);
      var cera = '';
      for (x = 0; x < 20; x++) cera += circ(30 + x * 16, 149, 2, 'fL2');
      o += cera;
      o += g('1', path('M120,150 C120,110 200,110 200,150Z', 'fP o7 sP w2') + txt(160, 94, 'goccia a perla: tocca poco', 'tb tm') + arrow(210, 138, 236, 150, 'N') + txt(160, 190, 'la foglia cerata respinge l\'acqua', 'ts tm'));
      var tens = '';
      [[96, 140], [110, 146], [234, 140], [220, 146], [160, 112]].forEach(function (p) { tens += at(p[0], p[1], circ(0, 0, 3, 'fY') + line(0, 3, 0, 9, 'sY w2')); });
      o += g('2', path('M80,150 C100,134 220,134 240,150Z', 'fP o7 sP w2') + tens + txt(160, 100, 'bagnante: la goccia si allarga', 'tb tm') + txt(160, 190, 'copre una superficie più grande', 'ts tm'));
      o += g('3', rect(80, 146, 160, 4, 'fP o8', 2) + path('M270,40 l-6,16 M290,34 l-6,16 M310,40 l-6,16', 'sP w2 nf cade') + txt(160, 100, 'adesivante: il prodotto resta', 'tb tm') + txt(160, 114, 'anche dopo l\'asciugatura', 'ts tm') + txt(160, 190, 'resiste meglio alla pioggia', 'ts tm'));
      var bolle = '';
      [[50, 90], [66, 76], [82, 92], [60, 62], [90, 70], [40, 74]].forEach(function (p) { bolle += circ(p[0], p[1], 7, 'fW sP w1'); });
      o += g('4', rect(30, 100, 80, 50, 'fA sN w2', 6) + bolle + txt(70, 190, 'antischiuma', 'tb tm') + arrow(210, 70, 300, 70, 'N') + goccia(240, 90, 'fP') + goccia(270, 100, 'fP') + arrow(250, 96, 292, 112, 'N') +
        txt(250, 50, 'antideriva', 'tb tm') + txt(250, 190, 'meno prodotto fuori bersaglio', 'ts tm'));
      return svg(o, S.bagnante.etichetta);
    }
  };

  // ================================================================ 13. resistenza
  S.resistenza = {
    passi: 5, etichetta: 'In una popolazione c\'è qualche individuo meno sensibile: ripetendo lo stesso gruppo si moltiplica, alternando le famiglie si tiene sotto controllo',
    svg: function () {
      var punti = function (n, righe, cls, x0, y0, passo) { var s = '', i; for (i = 0; i < n; i++) s += circ(x0 + (i % righe) * passo, y0 + Math.floor(i / righe) * passo, 6, cls); return s; };
      var o = rect(20, 36, 200, 150, 'fW sN w1', 12);
      o += g('1', punti(35, 7, 'fL4', 40, 62, 26) + circ(118, 114, 6, 'fK'));
      o += g('2', punti(2, 1, 'fL4', 66, 62, 26) + circ(118, 114, 6, 'fK') + circ(146, 114, 6, 'fL4'));
      o += g('3', punti(30, 6, 'fK', 52, 62, 28));
      o += g('4', punti(3, 3, 'fL4', 80, 100, 28));
      o += g('1', txt(120, 28, 'una popolazione: quasi tutti sensibili', 'tb tm') + txt(120, 200, '1 individuo meno sensibile (rosso)', 'ts tm'));
      o += g('2', txt(120, 28, 'dopo il primo trattamento (gruppo A)', 'tb tm') + txt(120, 200, 'restano i meno sensibili', 'ts tm'));
      o += g('3', txt(120, 28, 'ripetendo sempre il gruppo A', 'tb tm') + txt(120, 200, 'i resistenti si moltiplicano', 'ts tm'));
      o += g('4', txt(120, 28, 'cambiando famiglia (gruppo B)', 'tb tm') + txt(120, 200, 'altro bersaglio: popolazione sotto controllo', 'ts tm'));
      // trattamenti a destra
      o += g('2', rect(240, 60, 90, 28, 'fP', 8) + txt(285, 79, 'A', 'tw tm tb'));
      o += g('3', rect(240, 60, 90, 28, 'fP', 8) + txt(285, 79, 'A', 'tw tm tb') + rect(240, 96, 90, 28, 'fP', 8) + txt(285, 115, 'A', 'tw tm tb'));
      o += g('4', rect(240, 60, 90, 28, 'fP', 8) + txt(285, 79, 'A', 'tw tm tb') + rect(240, 96, 90, 28, 'fY', 8) + txt(285, 115, 'B', 'tn tm tb') + rect(240, 132, 90, 28, 'fP', 8) + txt(285, 151, 'A', 'tw tm tb') + rect(240, 168, 90, 28, 'fY', 8) + txt(285, 187, 'B', 'tn tm tb'));
      o += g('5', rect(20, 24, 320, 172, 'fW sN w1', 12) + txt(180, 52, 'le regole pratiche', 'tb tm') + spunta(48, 80) + txt(66, 84, 'leggi il codice FRAC o IRAC in etichetta', 't') + spunta(48, 112) + txt(66, 116, 'alterna le famiglie di prodotto', 't') +
        spunta(48, 144) + txt(66, 148, 'usa un multisito (M) come partner', 't') + spunta(48, 176) + txt(66, 180, 'rispetta dosi e numero massimo di trattamenti', 't'));
      return svg(o, S.resistenza.etichetta);
    }
  };

  // ================================================================ 14. ciclo di una malattia
  S.ciclo_malattia = {
    passi: 6, etichetta: 'Il ciclo di una malattia: tre condizioni insieme, il patogeno che passa l\'inverno nei residui, le infezioni primarie, l\'incubazione, le nuove spore e i punti in cui si interrompe il ciclo',
    svg: function () {
      var o = '';
      var vertice = function (x, y, tit, icona) { return circ(x, y, 25, 'fW sN w2') + at(x, y, icona) + txt(x, y < 100 ? y - 32 : y + 43, tit, 'tb tm'); };
      o += g('1', line(180, 52, 66, 172, 'sN w2') + line(180, 52, 294, 172, 'sN w2') + line(66, 172, 294, 172, 'sN w2') +
        vertice(180, 52, 'pianta sensibile', fogliaTop(-13, 4, 26, 'fL', -25)) + vertice(66, 172, 'patogeno', spora(0, 0)) +
        vertice(294, 172, 'ambiente favorevole', circ(-6, -5, 6, 'fY') + goccia(6, 5)) +
        rect(134, 106, 92, 26, 'fK', 13) + txt(180, 123, 'malattia', 'tw tb tm') + txt(180, 152, 'servono tutte e tre insieme', 'ts tm'));
      var suolo = rect(0, 178, 360, 42, 'fT o3') + path('M0,178 q45,-5 90,0 t90,0 t90,0 t90,0', 'sT w2 nf');
      var rama = path('M-10,70 C70,66 160,58 370,38', 'sA w4 nf') + path('M112,64 l14,-20 M196,55 l10,-24 M270,47 l16,-18', 'sA w3 nf');
      var fiocco = function (px, py) { return at(px, py, line(-5, 0, 5, 0, 'sP w1') + line(0, -5, 0, 5, 'sP w1') + line(-3.5, -3.5, 3.5, 3.5, 'sP w1') + line(-3.5, 3.5, 3.5, -3.5, 'sP w1')); };
      var residui = fogliaTop(36, 172, 62, 'fA', -6) + spora(70, 163) + spora(96, 172) + at(250, 166, circ(0, 0, 14, 'fA') + circ(0, -1, 6, 'fK o6')) + spora(274, 168);
      o += g('2', suolo + rama + fiocco(40, 110) + fiocco(150, 128) + fiocco(250, 104) + fiocco(320, 134) + residui +
        txt(180, 18, 'inverno: la pianta riposa, il patogeno aspetta', 'tb tm') + txt(180, 100, 'nei residui e nel terreno', 'ts tm') + txt(68, 208, 'foglie cadute', 'ts tm') + txt(252, 208, 'frutti mummificati', 'ts tm'));
      var pioggia = '';
      [24, 84, 144, 204, 264, 324].forEach(function (px, i) { pioggia += at(px, 96 + (i % 2) * 14, '<g class="cade" style="animation-delay:' + (i * 0.3) + 's">' + line(0, 0, -2, 9, 'sP w2') + '</g>'); });
      o += g('3', suolo + rama + fogliaTop(96, 66, 46, 'fL', -22) + fogliaTop(176, 58, 46, 'fL', -26) + fogliaTop(254, 50, 46, 'fL', -24) + pioggia +
        fogliaTop(36, 172, 62, 'fA', -6) + spora(70, 163) + path('M82,152 C96,116 140,92 170,72', 'sS w2 nf tratti fluisce') + at(150, 86, '<g class="deriva">' + spora(0, 0) + '</g>') +
        txt(180, 18, 'primavera: pioggia e rugiada portano le spore', 'tb tm') + txt(180, 32, 'sulle foglie giovani (infezioni primarie)', 'ts tm') + txt(250, 140, 'serve bagnatura e temperatura adatta', 'ts tm') + txt(68, 208, 'foglia caduta', 'ts tm'));
      o += g('4', fogliaTop(46, 100, 268, 'fL') + path('M96,100 q18,-14 36,0 t36,0', 'sS w2 nf') + spora(94, 100) + txt(180, 26, 'incubazione: la pianta sembra sana', 'tb tm') +
        '<g class="tardi">' + circ(190, 84, 8, 'fA') + circ(236, 112, 9, 'fA') + circ(262, 90, 6, 'fA') + circ(160, 118, 6, 'fA') + txt(180, 62, 'compaiono le macchie', 'tb tm') + '</g>' +
        rect(48, 172, 262, 8, 'fW sN w1', 4) + rect(48, 172, 170, 8, 'fY o7', 4) + circ(48, 176, 7, 'fK') + circ(310, 176, 7, 'fK') +
        txt(48, 198, 'infezione', 'ts tm') + txt(310, 198, 'sintomi', 'ts tm') + txt(133, 166, 'incubazione: nessun segno', 'ts tm'));
      o += g('5', fogliaTop(18, 124, 130, 'fL') + circ(60, 118, 9, 'fA') + circ(90, 132, 8, 'fA') + circ(116, 118, 7, 'fA') + spora(70, 92) + spora(104, 98) +
        path('M120,100 C170,70 190,66 214,62', 'sS w2 nf tratti fluisce') + path('M124,126 C170,140 190,150 214,160', 'sS w2 nf tratti fluisce') + at(176, 82, '<g class="deriva">' + spora(0, 0) + '</g>') + at(176, 144, '<g class="deriva d2">' + spora(0, 0) + '</g>') +
        fogliaTop(216, 60, 100, 'fL', -8) + fogliaTop(216, 160, 100, 'fL', 8) + '<g class="tardi">' + circ(262, 56, 5, 'fA') + circ(286, 50, 4, 'fA') + circ(262, 170, 5, 'fA') + circ(290, 176, 4, 'fA') + '</g>' +
        txt(180, 20, 'nuove spore: infezioni secondarie', 'tb tm') + txt(180, 208, 'nella stessa stagione il ciclo si ripete più volte', 'ts tm'));
      var tappa = function (px, py, titolo, riga2, c) { return rect(px - 76, py - 22, 152, 44, 'fW ' + c + ' w2', 10) + txt(px, py - 4, titolo, 'tb tm') + txt(px, py + 12, riga2, 'ts tm'); };
      o += g('6', circ(180, 114, 40, 'nf sN w3 tratti') + arrow(150, 86, 168, 78, 'N') + arrow(210, 142, 192, 150, 'N') + txt(180, 112, 'il ciclo', 'tb tm') + txt(180, 126, 'si interrompe', 'ts tm') +
        tappa(88, 44, 'togli i residui', 'foglie, rami, frutti', 'sO') + tappa(272, 44, 'varietà meno sensibili', 'e piante sane', 'sO') + tappa(88, 184, 'potatura e irrigazione', 'meno umido', 'sP') + tappa(272, 184, 'trattamento prima', 'dell\'infezione', 'sP'));
      return svg(o, S.ciclo_malattia.etichetta);
    }
  };

  // ================================================================ 15. gli stadi degli insetti
  S.metamorfosi = {
    passi: 5, etichetta: 'Gli stadi degli insetti: metamorfosi incompleta (uovo, ninfa, adulto) e completa (uovo, larva, pupa, adulto), quale stadio fa danno, il prodotto giusto allo stadio giusto',
    svg: function () {
      var uovo = function (px, py) { return ell(px, py, 5, 7, 'fW sN w1'); };
      var ninfa = function (px, py, s) { return at(px, py, scala(s, afide(0, 0, 'fL4'))); };
      var adulto = function (px, py) { return at(px, py, scala(1.3, afide(0, 0, 'fO') + ell(-2, -7, 7, 3, 'fW sN w1', -25) + ell(4, -7, 7, 3, 'fW sN w1', 25))); };
      var larva = function (px, py) { return bruco(px - 16, py, 5, 'fL4'); };
      var pupa = function (px, py) { return at(px, py, ell(0, 0, 8, 13, 'fA') + line(-6, -4, 6, -4, 'sI w1') + line(-7, 1, 7, 1, 'sI w1') + line(-6, 6, 6, 6, 'sI w1')); };
      var farfalla = function (px, py) { return at(px, py, ell(-9, -3, 10, 7, 'fO', -20) + ell(9, -3, 10, 7, 'fO', 20) + ell(-7, 6, 7, 4, 'fY', 20) + ell(7, 6, 7, 4, 'fY', -20) + ell(0, 0, 2.6, 9, 'fI')); };
      var Y1 = 62, Y2 = 160, o = '';
      o += g('1-4', txt(180, 20, 'metamorfosi incompleta', 'tb tm') + uovo(46, Y1) + ninfa(122, Y1, 0.9) + ninfa(206, Y1, 1.2) + adulto(298, Y1) +
        arrow(60, Y1, 100, Y1, 'N') + arrow(142, Y1, 180, Y1, 'N') + arrow(228, Y1, 268, Y1, 'N') +
        txt(46, Y1 + 28, 'uovo', 'ts tm') + txt(122, Y1 + 28, 'ninfa', 'ts tm') + txt(206, Y1 + 28, 'ninfa più grande', 'ts tm') + txt(298, Y1 + 28, 'adulto alato', 'ts tm'));
      o += g('2-4', txt(180, 118, 'metamorfosi completa', 'tb tm') + uovo(36, Y2) + larva(112, Y2) + pupa(222, Y2) + farfalla(308, Y2) +
        arrow(50, Y2, 78, Y2, 'N') + arrow(150, Y2, 204, Y2, 'N') + arrow(240, Y2, 280, Y2, 'N') +
        txt(36, Y2 + 28, 'uovo', 'ts tm') + txt(114, Y2 + 28, 'larva (bruco)', 'ts tm') + txt(222, Y2 + 28, 'pupa', 'ts tm') + txt(308, Y2 + 28, 'adulto', 'ts tm'));
      o += g('3', ell(122, Y1, 20, 18, 'nf sK w3') + ell(206, Y1, 24, 20, 'nf sK w3') + ell(298, Y1, 24, 20, 'nf sK w3') + ell(114, Y2, 36, 16, 'nf sK w3') +
        txt(180, 104, 'ninfe e adulti pungono e succhiano', 'ts tm') + txt(180, 212, 'in rosso gli stadi che fanno il danno: la larva rode', 'tb tm'));
      o += g('4', goccia(114, 128, 'fP') + txt(114, 144, 'Bt: solo larve', 'tb tm') + rect(290, 126, 36, 22, 'fY sN w1', 4) + line(296, 132, 320, 132, 'sN w1') + line(296, 138, 320, 138, 'sN w1') + line(296, 144, 320, 144, 'sN w1') +
        txt(308, 120, 'trappole: adulti', 'tb tm') + txt(180, 212, 'ogni prodotto lavora su uno stadio preciso', 'tb tm'));
      var cella = function (px, titolo, icona) { return rect(px - 32, 70, 64, 84, 'fW sN w1', 8) + at(px, 108, icona) + txt(px, 144, titolo, 'ts tm'); };
      o += g('5', txt(180, 32, 'nei corsi: una galleria per ogni stadio', 'tb tm') + cella(44, 'uova', uovo(0, 0)) + cella(112, 'larva', scala(0.7, larva(0, 0))) + cella(180, 'ninfa', scala(1.5, afide(0, 0, 'fL4'))) + cella(248, 'pupa', pupa(0, 0)) + cella(316, 'adulto', farfalla(0, 0)) +
        txt(180, 186, 'riconosci l\'insetto dallo stadio che hai davanti', 'ts tm'));
      return svg(o, S.metamorfosi.etichetta);
    }
  };

  // ================================================================ 16. virus
  S.virus = {
    passi: 5, etichetta: 'Un virus usa le cellule della pianta per copiarsi, viaggia con insetti vettori, materiale infetto e attrezzi; non esiste un prodotto che lo cura: si previene',
    svg: function () {
      var particella = function (px, py, c) { return at(px, py, circ(0, 0, 4.4, c || 'fK') + line(0, -4.4, 0, -7, 'sK w1') + line(0, 4.4, 0, 7, 'sK w1') + line(-4.4, 0, -7, 0, 'sK w1') + line(4.4, 0, 7, 0, 'sK w1')); };
      var mosaico = function (px, py, w, rot) { return fogliaTop(px, py, w, 'fL', rot) + at(px, py, '<g transform="rotate(' + (rot || 0) + ')">' + ell(w * 0.3, 0, w * 0.1, w * 0.07, 'fY') + ell(w * 0.55, -w * 0.05, w * 0.09, w * 0.06, 'fY') + ell(w * 0.75, w * 0.03, w * 0.07, w * 0.05, 'fY') + '</g>'); };
      var o = '';
      o += g('1', rect(20, 40, 150, 130, 'fW sN w2', 24) + circ(70, 92, 20, 'fT') + particella(60, 130) + particella(118, 76) + '<g class="tardi">' + particella(98, 120) + particella(132, 140) + particella(46, 70) + particella(110, 104) + particella(86, 150) + '</g>' +
        txt(95, 30, 'dentro la cellula', 'tb tm') + txt(95, 188, 'il virus fa copiare sé stesso', 'ts tm') + mosaico(212, 100, 130, -6) + txt(280, 30, 'segni sulla pianta', 'tb tm') + txt(280, 150, 'mosaico, accartocciamento,', 'ts tm') + txt(280, 163, 'nanismo', 'ts tm'));
      o += g('2-3', rect(0, 196, 360, 24, 'fT o3') + rect(90, 120, 6, 78, 'fL2', 2) + fogliaTop(92, 124, 76, 'fL', -30) + ell(112, 98, 9, 5, 'fY') + ell(130, 88, 8, 5, 'fY') + ell(144, 82, 6, 4, 'fY') + fogliaTop(94, 150, 64, 'fL', 20) + ell(120, 160, 8, 5, 'fY') +
        rect(264, 120, 6, 78, 'fL2', 2) + fogliaTop(266, 124, 76, 'fL', -30) + fogliaTop(268, 150, 64, 'fL', 20) + txt(120, 214, 'pianta malata', 'ts tm') + txt(290, 214, 'pianta sana', 'ts tm'));
      o += g('2', at(126, 96, afide(0, 0, 'fO')) + particella(120, 100) + txt(180, 24, 'il vettore punge la pianta malata', 'tb tm') + txt(180, 40, 'e si porta dietro il virus', 'ts tm') + txt(126, 74, 'afide', 'ts tm'));
      o += gm('3', 3, 120, -10, at(126, 96, afide(0, 0, 'fO')) + particella(120, 100));
      o += g('3', txt(180, 24, 'punge la pianta sana: la infetta', 'tb tm') + txt(180, 40, 'a volte basta una puntura breve', 'ts tm') + '<g class="tardi">' + ell(300, 100, 9, 5, 'fY') + ell(318, 92, 8, 5, 'fY') + '</g>');
      var cartello = function (px, titolo, icona) { return rect(px - 38, 56, 76, 90, 'fW sN w1', 8) + at(px, 92, icona) + txt(px, 132, titolo, 'ts tm'); };
      o += g('4', txt(180, 28, 'altre strade del virus', 'tb tm') + cartello(54, 'talee, marze', line(0, 12, 0, -16, 'sA w3') + fogliaTop(0, -8, 18, 'fL', -40) + particella(6, 6)) + cartello(142, 'semi (alcuni)', ell(0, 0, 6, 10, 'fA') + particella(10, -6)) +
        cartello(230, 'attrezzi', path('M-12,-12 L8,8 M12,-12 L-8,8', 'sN w3 nf') + circ(-12, 12, 5, 'nf sN w2') + circ(12, 12, 5, 'nf sN w2') + particella(0, 0)) + cartello(318, 'erbe infestanti', fogliaTop(-10, 8, 24, 'fL4', -60) + fogliaTop(-10, 8, 22, 'fL4', -110) + particella(8, -6)) +
        txt(180, 176, 'il virus passa anche con materiale e attrezzi', 'ts tm'));
      var scudo = function (px, py, riga1, riga2, icona) { return rect(px - 84, py - 22, 168, 44, 'fW sO w2', 10) + at(px - 66, py, icona) + txt(px + 14, py - 2, riga1, 'tb tm') + txt(px + 14, py + 13, riga2, 'ts tm'); };
      o += g('5', scudo(92, 54, 'materiale certificato', 'sano alla partenza', spunta(0, 4)) + scudo(268, 54, 'elimina piante infette', 'prima che si diffonda', croce(0, 0, 6)) + scudo(92, 114, 'controlla i vettori', 'afidi, mosche bianche', afide(0, 0, 'fO')) + scudo(268, 114, 'pulisci gli attrezzi', 'tra una pianta e l\'altra', circ(0, 0, 6, 'nf sN w2')) +
        rect(60, 150, 240, 36, 'fK', 12) + txt(180, 166, 'nessun fungicida cura un virus', 'tw tb tm') + txt(180, 180, 'conferma sicura: laboratorio', 'tw ts tm') + txt(180, 208, 'si previene, non si cura', 'tb tm'));
      return svg(o, S.virus.etichetta);
    }
  };

  // ================================================================ 17. carenze: mobili e poco mobili
  S.carenze_mobili = {
    passi: 5, etichetta: 'Elementi mobili (azoto, fosforo, potassio, magnesio) e poco mobili (calcio, ferro, boro): il sintomo compare su foglie vecchie o giovani; il calcio sale con la traspirazione',
    svg: function () {
      var pianta = function (cv, cg) {
        var s = rect(177, 40, 6, 150, 'fL2', 3) + path('M180,190 l-26,22 M180,190 l0,26 M180,190 l26,22', 'sA w3 nf');
        s += fogliaTop(178, 168, 82, cv, 200) + fogliaTop(182, 160, 82, cv, -20) + fogliaTop(178, 126, 76, cv, 195) + fogliaTop(182, 120, 76, cv, -15);
        s += fogliaTop(178, 84, 62, cg, 215) + fogliaTop(182, 80, 62, cg, -35) + fogliaTop(180, 50, 46, cg, 240) + fogliaTop(180, 46, 46, cg, -60);
        return s;
      };
      var o = '';
      o += g('1', rect(0, 190, 360, 30, 'fT o3') + pianta('fL3', 'fL4') + arrow(60, 200, 60, 60, 'P') + txt(66, 130, 'acqua e sali', 'ts') + txt(66, 142, 'dalle radici', 'ts') + txt(300, 168, 'foglie vecchie', 'tb tm') + txt(300, 84, 'foglie giovani', 'tb tm') + txt(300, 180, '(in basso)', 'ts tm') + txt(300, 96, '(in alto)', 'ts tm'));
      o += g('2', rect(0, 190, 360, 30, 'fT o3') + pianta('fY', 'fL4') + arrow(120, 150, 120, 80, 'O') + rect(250, 26, 100, 44, 'fW sO w2', 10) + txt(300, 44, 'mobili', 'tb tm') + txt(300, 60, 'N · P · K · Mg', 'ts tm') +
        txt(300, 150, 'il sintomo parte', 'tb tm') + txt(300, 163, 'dalle foglie vecchie', 'tb tm') + txt(300, 178, 'la pianta li sposta in alto', 'ts tm'));
      o += g('3', rect(0, 190, 360, 30, 'fT o3') + pianta('fL3', 'fY') + rect(250, 26, 110, 44, 'fW sP w2', 10) + txt(305, 44, 'poco mobili', 'tb tm') + txt(305, 60, 'Ca · Fe · B · (Zn · Mn)', 'ts tm') +
        txt(300, 150, 'il sintomo compare', 'tb tm') + txt(300, 163, 'sulle foglie giovani', 'tb tm') + txt(300, 178, 'e sui frutti', 'ts tm'));
      o += g('4', rect(0, 190, 360, 30, 'fT o3') + rect(177, 40, 6, 150, 'fL2', 3) + path('M180,190 l-26,22 M180,190 l0,26 M180,190 l26,22', 'sA w3 nf') + fogliaTop(182, 120, 76, 'fL3', -15) + fogliaTop(178, 126, 76, 'fL3', 195) + fogliaTop(182, 80, 62, 'fL4', -35) +
        path('M180,150 C230,140 262,120 268,96', 'sN w2 nf') + circ(276, 104, 22, 'fK') + circ(276, 126, 7, 'fN o6') + path('M62,196 L62,60', 'sP w5 nf') + arrow(62, 100, 62, 60, 'P') +
        path('M62,200 C120,140 200,110 252,96', 'sP w2 nf tratti fluisce') + txt(76, 130, 'xilema', 'ts') + txt(180, 24, 'il calcio sale con la traspirazione', 'tb tm') + txt(180, 38, 'i frutti traspirano poco: ne ricevono poco', 'ts tm') + txt(276, 150, 'marciume apicale,', 'ts tm') + txt(276, 162, 'butteratura amara', 'ts tm'));
      var passo = function (px, py, n, riga1, riga2) { return rect(px - 100, py - 24, 200, 48, 'fW sN w1', 10) + circ(px - 78, py, 12, 'fI') + txt(px - 78, py + 4, String(n), 'tw tb tm') + txt(px + 14, py - 3, riga1, 'tb tm') + txt(px + 14, py + 13, riga2, 'ts tm'); };
      o += g('5', txt(180, 24, 'come usare questa regola', 'tb tm') + passo(180, 62, 1, 'guarda dove compare', 'vecchie o giovani') + passo(180, 122, 2, 'conferma con l\'analisi', 'terreno o foglie') + passo(180, 182, 3, 'solo dopo scegli', 'il concime e la dose') + arrow(180, 90, 180, 96, 'N') + arrow(180, 150, 180, 156, 'N'));
      return svg(o, S.carenze_mobili.etichetta);
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
    // le scene degli altri gruppi si aggiungono a quelle di questo file (nel browser lo fanno i loro <script>)
    require('./lezioni_scene_pezzi.js'); require('./lezioni_scene_piante.js'); require('./lezioni_scene_malattie.js'); require('./lezioni_scene_insetti.js'); require('./lezioni_scene_rame.js'); require('./lezioni_scene_principi.js'); require('./lezioni_scene_calabria.js'); require('./lezioni_scene_foraggi.js');
  } else root.LezioniScene = API;
})(typeof window !== 'undefined' ? window : this);
