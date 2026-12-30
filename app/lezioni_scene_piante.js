/* Schemi animati su le piante e le colture: si aggiungono alle scene di app/lezioni_scene.js (stesse regole: viewBox 360 x 220, passi con data-p).
   I testi delle lezioni sono in configs/lezioni_piante.yaml. */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  if (typeof module !== 'undefined' && module.exports) require('./lezioni_scene_pezzi.js');
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, gm = H.gm, arrow = H.arrow, svg = H.svg;
  var goccia = H.goccia, croce = H.croce, spunta = H.spunta, fogliaTop = H.fogliaTop, fogliaSezione = H.fogliaSezione;
  var N = function (v) { return Math.round(v * 10) / 10; };

  // ---------------------------------------------------------------- pezzi di disegno per le piante (s = scala)
  var F = {};
  // righe di testo centrate (una sotto l'altra)
  var ln = function (x, y, righe, c, dy) { return righe.map(function (r, i) { return txt(x, y + i * (dy || 12), r, c || 'ts tm'); }).join(''); };
  // disegno scalato: se è ingrandito i contorni sottili diventano ancora più sottili (classi wf e wg)
  var gs = function (rot, s, inner) {
    if ((s || 1) > 1.7) inner = inner.replace(/\bw1\b/g, 'wf').replace(/\bw2\b/g, 'wg');
    return '<g transform="rotate(' + (rot || 0) + ') scale(' + (s || 1) + ')">' + inner + '</g>';
  };
  // foglia stretta e lunga (olivo), la punta a destra; base in (x, y)
  F.lanceolata = function (x, y, L, c, rot) {
    var h = L * 0.1;
    return at(x, y, gs(rot, 1, path('M0,0 C' + N(L * 0.3) + ',' + N(-h * 1.6) + ' ' + N(L * 0.7) + ',' + N(-h * 1.3) + ' ' + L + ',0 C' + N(L * 0.7) + ',' + N(h * 1.3) + ' ' + N(L * 0.3) + ',' + N(h * 1.6) + ' 0,0Z', (c || 'fL2') + ' sL2 w1') + line(0, 0, N(L * 0.94), 0, 'sW w1')));
  };
  // foglia con il margine dentato: n denti per lato
  F.dentata = function (x, y, L, hh, c, rot, n) {
    n = n || 9;
    var top = [], bot = [], i, t, w, d;
    for (i = 0; i <= n; i++) {
      t = i / n; w = hh * Math.sin(Math.PI * Math.pow(t, 0.8));
      d = (i % 2 && i < n) ? 2.1 * Math.sin(Math.PI * t) : 0;
      top.push(N(L * t) + ',' + N(-(w + d))); bot.push(N(L * t) + ',' + N(w + d));
    }
    return at(x, y, gs(rot, 1, path('M' + top.join(' L') + ' L' + bot.reverse().join(' L') + 'Z', (c || 'fL3') + ' sL2 w1') + line(0, 0, N(L * 0.94), 0, 'sW w1')));
  };
  // foglia di vite: cinque lobi, il picciolo in (x, y) e la lamina verso l'alto
  F.lobata = function (x, y, s, c, rot) {
    return at(x, y, gs(rot, s, path('M0,0 L-13,-4 L-16,-13 L-8,-12 L-12,-25 L-3,-19 L0,-31 L3,-19 L12,-25 L8,-12 L16,-13 L13,-4Z', (c || 'fL3') + ' sL2 w1') + line(0, 0, 0, -25, 'sW w1') + line(0, -4, -11, -14, 'sW w1') + line(0, -4, 11, -14, 'sW w1')));
  };
  // foglia di fico: tre lobi tondi
  F.fico = function (x, y, s, c, rot) {
    return at(x, y, gs(rot, s, ell(-9, -10, 6, 10, (c || 'fL3') + ' sL2 w1', -38) + ell(9, -10, 6, 10, (c || 'fL3') + ' sL2 w1', 38) + ell(0, -15, 7, 13, (c || 'fL3') + ' sL2 w1') + circ(0, -6, 7, c || 'fL3') + line(0, 0, 0, -22, 'sW w1')));
  };
  // foglia composta (pomodoro): asse con foglioline a coppie e una in cima, verso l'alto
  F.composta = function (x, y, s, c, rot) {
    var d = line(0, 0, 0, -44, 'sL2 w2'), k;
    [[-11, 9], [-22, 8.2], [-32, 7]].forEach(function (p) {
      d += ell(-p[1] * 0.9, p[0], p[1] * 0.95, 4.3, (c || 'fL3') + ' sL2 w1', -28) + ell(p[1] * 0.9, p[0], p[1] * 0.95, 4.3, (c || 'fL3') + ' sL2 w1', 28);
    });
    d += ell(0, -47, 4.8, 8.4, (c || 'fL3') + ' sL2 w1');
    return at(x, y, gs(rot, s, d));
  };
  // foglia di agrume: lamina ovale e picciolo alato (la piccola ala prima della lamina), verso destra
  F.agrume = function (x, y, s, c, rot, ala) {
    return at(x, y, gs(rot, s, line(-12, 0, 0, 0, 'sL2 w2') + ell(5, 0, 5, 3.6, ala || 'fO sL2 w1') + ell(27, 0, 17, 9.5, (c || 'fL2') + ' sL2 w1') + line(10, 0, 40, 0, 'sW w1')));
  };
  // peli sul bordo di una foglia ovale (centro cx, cy; raggi rx, ry)
  F.peli = function (cx, cy, rx, ry, n) {
    var s = '', i, a;
    for (i = 0; i < (n || 16); i++) { a = i * 2 * Math.PI / (n || 16); s += line(N(cx + rx * Math.cos(a)), N(cy + ry * Math.sin(a)), N(cx + (rx + 3.2) * Math.cos(a)), N(cy + (ry + 3.2) * Math.sin(a)), 'sN w1'); }
    return s;
  };
  // fiori
  F.fioreSessile = function (x, y, r, c) { return H.fiore(x, y, r, c || 'fK o6 sN w1'); };
  F.fioreAntere = function (x, y, r) {
    var s = H.fiore(x, y, r, 'fW sN w1'), i;
    for (i = 0; i < 6; i++) s += circ(N(x + Math.cos(i * 1.047) * r * 0.42), N(y + Math.sin(i * 1.047) * r * 0.42), N(r * 0.13), 'fS');
    return s;
  };
  F.bocciolo = function (x, y, s, c, rot) { return at(x, y, gs(rot, s, ell(0, 0, 3.4, 6.2, c || 'fS o8') + ell(0, 2.6, 3.1, 3.6, 'fW o8'))); };
  // un ramo di una pianta con foglie alterne, opposte o a rosetta (tipo), lungo L, verso destra; base in (x, y)
  F.ramoFoglie = function (x, y, L, tipo) {
    var d = line(0, 0, L, 0, 'sA w3'), i, n = 4;
    if (tipo === 'alterne') for (i = 0; i < n; i++) { d += fogliaTop(10 + i * (L - 14) / n, 0, 18, 'fL3', i % 2 ? 62 : -62); }
    if (tipo === 'opposte') for (i = 0; i < n - 1; i++) { d += fogliaTop(14 + i * (L - 20) / (n - 1), 0, 18, 'fL3', 62) + fogliaTop(14 + i * (L - 20) / (n - 1), 0, 18, 'fL3', -62); }
    return at(x, y, d);
  };
  F.rosetta = function (x, y, r) {
    var d = '', i;
    for (i = 0; i < 8; i++) d += '<g transform="rotate(' + (i * 45) + ')">' + fogliaTop(2, 0, r, i % 2 ? 'fL3' : 'fL', 0) + '</g>';
    return at(x, y, d + circ(0, 0, 2.5, 'fL2'));
  };
  // albero nei vari momenti dell'anno: tipo olivo|agrume|frutteto, stato riposo|germogli|fiori|verdi|maturi; la base del tronco in (x, y)
  F.albero = function (x, y, s, tipo, stato) {
    var cc = { olivo: 'fL3', agrume: 'fL2', frutteto: 'fL3' }[tipo] || 'fL3';
    var pts = [[-12, -40], [9, -44], [0, -31], [16, -29], [-18, -28], [-4, -50], [20, -38], [-21, -37], [6, -37]];
    var d = rect(-3, -26, 6, 26, 'fA', 2), i;
    if (stato === 'riposo' && tipo === 'frutteto') {
      d += path('M0,-26 C-6,-34 -14,-40 -22,-46 M0,-26 C4,-36 6,-44 4,-54 M0,-26 C8,-32 16,-38 24,-44 M-8,-36 C-14,-38 -20,-36 -24,-32 M6,-38 C14,-42 20,-40 26,-36', 'sA w2 nf');
    } else if (stato === 'germogli') {
      d += path('M0,-26 C-6,-34 -14,-40 -22,-46 M0,-26 C4,-36 6,-44 4,-54 M0,-26 C8,-32 16,-38 24,-44', 'sA w2 nf');
      [[-22, -46], [4, -54], [24, -44], [-14, -40], [14, -39], [-4, -42]].forEach(function (p) { d += ell(p[0], p[1], 4.6, 3, 'fL', -30); });
    } else {
      d += ell(0, -40, 25, 19, cc) + ell(-15, -30, 13, 10, cc) + ell(15, -30, 13, 10, cc);
      if (stato === 'nuovi') for (i = 0; i < 9; i++) d += ell(N(pts[i][0] * 1.08), pts[i][1] - 3, 4.8, 2.6, 'fL4 sL2 w1', -35);
      if (stato === 'fiori') for (i = 0; i < 8; i++) d += H.fiore(pts[i][0], pts[i][1], 3.4, tipo === 'frutteto' ? 'fK o6 sN w1' : 'fW sN w1');
      if (stato === 'verdi') for (i = 0; i < 7; i++) d += circ(pts[i][0], pts[i][1], tipo === 'olivo' ? 2.3 : 3.4, 'fL sL2 w1');
      if (stato === 'maturi') for (i = 0; i < 7; i++) d += circ(pts[i][0], pts[i][1], tipo === 'olivo' ? 2.6 : 3.8, { olivo: 'fS', agrume: 'fO', frutteto: 'fK' }[tipo] || 'fK');
    }
    return at(x, y, gs(0, s, d));
  };
  // la vite con il palo: stato pianto|germogli|fiori|acini|invaiatura|riposo
  F.vite = function (x, y, s, stato) {
    var d = rect(-2, -44, 4, 44, 'fA', 1) + line(-34, -34, 34, -34, 'sA w2') + path('M-30,-34 C-20,-48 -10,-30 0,-38 C10,-46 20,-30 30,-36', 'sA w2 nf');
    if (stato === 'riposo') return at(x, y, gs(0, s, d + path('M-30,-34 C-34,-26 -32,-18 -30,-12 M30,-36 C34,-28 32,-20 30,-14', 'sA w2 nf')));
    if (stato === 'pianto') d += goccia(-16, -26, 'fP') + goccia(12, -27, 'fP') + [[-26, -38], [-8, -40], [8, -40], [24, -38]].map(function (p) { return ell(p[0], p[1], 2.4, 3.4, 'fA'); }).join('');
    else if (stato === 'germogli') d += [[-24, -40], [-6, -42], [10, -42], [26, -40]].map(function (p) { return fogliaTop(p[0], p[1], 10, 'fL', -80); }).join('');
    else {
      d += fogliaTop(-22, -40, 16, 'fL3', -50) + fogliaTop(-4, -40, 16, 'fL3', -130) + fogliaTop(14, -38, 16, 'fL3', -40) + fogliaTop(26, -38, 14, 'fL3', -110);
      if (stato === 'fiori') d += [[-14, -33], [8, -33]].map(function (p) { return circ(p[0], p[1], 2.2, 'fY') + circ(p[0] - 3, p[1] + 3.5, 2.2, 'fY') + circ(p[0] + 3, p[1] + 3.5, 2.2, 'fY') + circ(p[0], p[1] + 7, 2.2, 'fY'); }).join('');
      if (stato === 'acini') d += H.grappolo(-14, -33, 0.9, 'fL') + H.grappolo(8, -33, 0.8, 'fL');
      if (stato === 'invaiatura' || stato === 'maturi') d += H.grappolo(-14, -33, 0.9, 'fS') + H.grappolo(8, -33, 0.8, 'fS');
    }
    return at(x, y, gs(0, s, d));
  };
  // ortaggio nei vari momenti: stato semenzaio|piantina|crescita|fiori|frutti|maturi|fine
  F.orto = function (x, y, s, stato) {
    var d = '';
    if (stato === 'semenzaio') {
      d += rect(-26, -8, 52, 10, 'fA', 2);
      [-18, -6, 6, 18].forEach(function (px) { d += line(px, -8, px, -18, 'sL2 w2') + fogliaTop(px, -16, 8, 'fL3', -40) + fogliaTop(px, -16, 8, 'fL3', -140); });
    } else if (stato === 'piantina') {
      d += line(0, 0, 0, -22, 'sL2 w3') + fogliaTop(0, -12, 16, 'fL3', -30) + fogliaTop(0, -16, 16, 'fL3', -150) + fogliaTop(0, -22, 12, 'fL3', -80);
    } else if (stato === 'fine') {
      d += line(0, 0, 0, -36, 'sA w3') + fogliaTop(0, -12, 18, 'fA o8', -40) + fogliaTop(0, -20, 18, 'fA o8', -140) + fogliaTop(0, -30, 14, 'fY o8', -70) + circ(-14, -4, 4, 'fK o6') + circ(15, -3, 4, 'fK o6');
    } else {
      d += line(0, 0, 0, -40, 'sL2 w3') + fogliaTop(0, -10, 20, 'fL3', -35) + fogliaTop(0, -18, 20, 'fL3', -145) + fogliaTop(0, -28, 18, 'fL3', -60) + fogliaTop(0, -36, 14, 'fL3', -125);
      if (stato === 'fiori') d += H.fiore(8, -34, 3.4, 'fY sN w1') + H.fiore(-9, -26, 3.4, 'fY sN w1');
      if (stato === 'frutti') d += circ(9, -12, 5, 'fL sL2 w1') + circ(-10, -20, 4.6, 'fL sL2 w1');
      if (stato === 'maturi') d += circ(9, -12, 5.4, 'fK') + circ(-10, -20, 5, 'fK') + circ(11, -26, 4.2, 'fO');
    }
    return at(x, y, gs(0, s, d));
  };
  // fasi di un ciclo (orto): nomi in fila, quella attuale evidenziata
  F.barraCiclo = function (x, y, w, nomi, i) {
    var n = nomi.length, cw = w / n, s = '', k;
    for (k = 0; k < n; k++) s += rect(N(x + k * cw + 1), y, N(cw - 2), 22, (k === i ? 'fO' : 'fW') + ' sN w1', 7) + txt(N(x + k * cw + cw / 2), y + 14.5, nomi[k], (k === i ? 'tw ' : '') + 'ts tm');
    return s;
  };
  // barra del tempo dell'anno con una fascia evidenziata (e le altre in chiaro): fasce = [[dal mese, al mese]] di un colore c
  F.barraAnno = function (x, y, w, fasce, c) {
    var cw = w / 12, s = '', i;
    for (i = 0; i < 12; i++) s += rect(N(x + i * cw), y, N(cw), 14, 'fW sN w1') + txt(N(x + i * cw + cw / 2), y + 10.5, H.MESI.charAt(i), 'ts tm');
    fasce.forEach(function (f) { s += rect(N(x + (f[0] - 1) * cw), y + 16, N((f[1] - f[0] + 1) * cw), 7, c || 'fO', 3); });
    return s;
  };


  // ================================================================ gli organi della pianta
  S.organi_pianta = {
    passi: 6, etichetta: 'Gli organi della pianta e il loro compito: le radici assorbono acqua e minerali che salgono nello xilema fino alle foglie; le foglie con gli stomi, più numerosi sul rovescio, fanno entrare l\'aria e fanno gli zuccheri, che il floema porta a frutti, germogli e radici; il fiore dopo l\'impollinazione diventa frutto con i semi; ogni organo ha i suoi problemi tipici',
    svg: function () {
      var x0 = 108, yS = 154;
      var pianta = rect(8, yS, 200, 56, 'fA o3', 6) + H.radici(x0, yS, 1.4) + rect(x0 - 4, yS - 66, 8, 66, 'fA', 2) +
        path('M' + x0 + ',' + (yS - 50) + ' C' + (x0 - 14) + ',' + (yS - 56) + ' ' + (x0 - 28) + ',' + (yS - 66) + ' ' + (x0 - 38) + ',' + (yS - 76) + ' M' + x0 + ',' + (yS - 52) + ' C' + (x0 + 14) + ',' + (yS - 58) + ' ' + (x0 + 28) + ',' + (yS - 68) + ' ' + (x0 + 38) + ',' + (yS - 78), 'sA w3 nf') +
        ell(x0, yS - 84, 44, 25, 'fL3') + ell(x0 - 30, yS - 72, 24, 16, 'fL3') + ell(x0 + 30, yS - 72, 24, 16, 'fL3') +
        fogliaTop(x0 - 44, yS - 88, 16, 'fL2', -160) + fogliaTop(x0 + 4, yS - 104, 16, 'fL2', -70) + fogliaTop(x0 + 16, yS - 96, 16, 'fL2', -20) + fogliaTop(x0 - 14, yS - 98, 14, 'fL2', -120) +
        H.fiore(x0 - 34, yS - 92, 4.4, 'fW sN w1') + H.fiore(x0 - 22, yS - 76, 4, 'fW sN w1') + H.frutto(x0 + 30, yS - 76, 6.5, 'fO') + H.frutto(x0 + 40, yS - 64, 5.5, 'fO');
      var chipL = function (y, t, tx, ty) { return H.chip(262, y, 112, t) + line(206, y, tx, ty, 'sN w1 tratti'); };
      var o = g('1-2,4', pianta);
      o += g('1', txt(180, 20, 'una pianta, cinque organi', 'tb tm') + txt(180, 36, 'ognuno ha il suo compito e i suoi problemi', 'ts tm') +
        chipL(62, 'foglie', x0 + 16, yS - 100) + chipL(88, 'fiori', x0 - 30, yS - 90) + chipL(114, 'frutti', x0 + 36, yS - 72) + chipL(140, 'tronco e rami', x0 + 4, yS - 34) + chipL(176, 'radici', x0 + 22, yS + 22) +
        txt(180, 206, 'tutto è collegato da vasi che portano acqua e zuccheri', 'ts tm'));
      o += g('2', txt(180, 20, 'dalle radici alle foglie: lo xilema', 'tb tm') + txt(180, 36, 'acqua e minerali salgono', 'ts tm') +
        arrow(x0 - 14, yS - 6, x0 - 14, yS - 76, 'P') + arrow(x0 + 14, yS - 6, x0 + 14, yS - 76, 'P') +
        arrow(x0 - 56, yS + 34, x0 - 38, yS + 24, 'P') + arrow(x0 + 56, yS + 34, x0 + 38, yS + 24, 'P') + goccia(x0 - 62, yS + 38, 'fP') + goccia(x0 + 62, yS + 38, 'fP') +
        H.chip(272, 66, 100, 'xilema', 'fW') + ln(272, 92, ['acqua e minerali', 'salgono dalle radici', 'fino alle foglie']) +
        H.chip(272, 142, 100, 'radici', 'fW') + ln(272, 168, ['assorbono acqua', 'e minerali dal terreno']));
      var sez = fogliaSezione(80, 50);
      var stomi = '';
      [90, 150, 210, 270].forEach(function (px) { stomi += rect(px - 5, 126, 10, 9, 'fW', 3); });
      o += g('3', txt(180, 20, 'la foglia: aria, luce e zuccheri', 'tb tm') + txt(180, 36, 'gli stomi sono i pori sul rovescio', 'ts tm') +
        H.sole(44, 62, 9) + arrow(86, 54, 86, 78, 'Y') + arrow(120, 54, 120, 78, 'Y') + sez + stomi +
        arrow(90, 160, 90, 138, 'N') + arrow(210, 160, 210, 138, 'N') + arrow(150, 138, 150, 160, 'P') + arrow(270, 138, 270, 160, 'P') +
        txt(150, 108, 'zuccheri', 'tb tm') + txt(150, 120, 'fatti con la luce', 'ts tm') +
        txt(150, 176, 'entra aria (CO2)', 'ts tm') + txt(240, 176, 'esce vapore acqueo', 'ts tm') +
        txt(180, 196, 'di solito gli stomi sono più numerosi sul rovescio', 'tb tm') + txt(180, 210, 'e sotto la foglia si cercano acari, aleurodidi e muffe', 'ts tm'));
      o += g('4', txt(180, 20, 'dalle foglie al resto: il floema', 'tb tm') + txt(180, 36, 'gli zuccheri vanno dove servono', 'ts tm') +
        arrow(x0 + 14, yS - 66, x0 + 14, yS - 12, 'O') + arrow(x0 + 10, yS - 98, x0 + 28, yS - 86, 'O') + arrow(x0 - 12, yS - 96, x0 - 30, yS - 104, 'O') + arrow(x0 + 20, yS - 8, x0 + 34, yS + 12, 'O') +
        H.chip(272, 66, 100, 'floema', 'fW') + ln(272, 92, ['zuccheri fatti dalle foglie', 'verso frutti, germogli', 'e radici']) +
        at(236, 150, '<g transform="scale(2.2)">' + H.afide(0, 0, 'fO') + '</g>') + ln(290, 148, ['gli afidi bevono', 'questa linfa']) + ln(272, 182, ['(per questo lasciano la melata)'], 'ts tm'));
      var cc = function (x0c, titolo, sotto, inner) { return rect(x0c, 48, 78, 112, 'fW sN w1', 10) + txt(x0c + 39, 64, titolo, 'tb tm') + inner + ln(x0c + 39, 130, sotto); };
      o += g('5', txt(180, 20, 'dal fiore al frutto', 'tb tm') + txt(180, 36, 'il frutto nasce dall\'ovario del fiore', 'ts tm') +
        cc(12, 'fiore', ['con l\'ovario', 'alla base'], H.fiore(51, 96, 14, 'fW sN w1') + ell(51, 120, 5, 6.5, 'fL sL2 w1')) +
        cc(98, 'polline', ['il polline', 'arriva sul fiore'], H.fiore(137, 104, 11, 'fW sN w1') + at(150, 86, '<g transform="scale(1.9)">' + H.ape(0, 0) + '</g>')) +
        cc(184, 'allegagione', ['dopo la', 'fecondazione', 'l\'ovario ingrossa'], circ(223, 104, 12, 'fL sL2 w1') + ell(216, 94, 4, 2.2, 'fW sN w1', -30) + ell(231, 94, 4, 2.2, 'fW sN w1', 30) + line(223, 92, 224, 84, 'sL2 w2')) +
        cc(270, 'frutto', ['protegge i semi', 'mentre crescono'], circ(309, 104, 17, 'fO') + circ(309, 104, 12, 'fY o8') + [[303, 100], [313, 99], [308, 108], [316, 108]].map(function (p) { return ell(p[0], p[1], 1.5, 2.4, 'fA'); }).join('')) +
        arrow(90, 104, 98, 104, 'N') + arrow(176, 104, 184, 104, 'N') + arrow(262, 104, 270, 104, 'N') +
        txt(180, 186, 'dopo l\'allegagione il frutto cresce e matura', 'tb tm') + txt(180, 202, 'in fioritura arrivano le api: niente insetticidi dannosi per loro', 'ts tm'));
      var riga = function (y, icona, organo, prob) { return rect(8, y, 344, 25, 'fW sN w1', 8) + icona + txt(46, y + 16.5, organo, 'tb') + txt(160, y + 16.5, prob, 'ts'); };
      o += g('6', txt(180, 20, 'dove guardare, organo per organo', 'tb tm') + txt(180, 36, 'ogni parte della pianta ha i suoi problemi tipici', 'ts tm') +
        riga(44, H.radici(26, 52, 0.42), 'radici e colletto', 'marciumi, nematodi (galle)') +
        riga(72, rect(22, 77, 8, 16, 'fA', 2) + path('M26,80 C20,78 18,74 16,72 M26,82 C32,80 34,76 36,74', 'sA w2 nf'), 'tronco e rami', 'cancri, gommosi, rodilegno') +
        riga(100, fogliaTop(15, 118, 22, 'fL3', -22), 'foglie', 'macchie, muffe, afidi, acari') +
        riga(128, H.fiore(26, 141, 6, 'fW sN w1'), 'fiori', 'monilia, colpo di fuoco, tripidi') +
        riga(156, H.frutto(26, 170, 6, 'fK'), 'frutti', 'mosche, carpocapsa, marciumi') +
        txt(180, 204, 'guarda sempre più di un organo prima di decidere', 'tb tm'));
      return svg(o, S.organi_pianta.etichetta);
    }
  };


  // ================================================================ la scala BBCH
  // icone delle fasi principali per gli alberi da frutto (centrate in x, y)
  var faseIcona = function (n, x, y) {
    switch (n) {
      case 0: return line(x - 17, y + 12, x + 15, y - 9, 'sA w3') + ell(x + 5, y - 3, 5, 8.5, 'fA', 42) + ell(x + 9, y - 11, 2.6, 4.2, 'fL', 42);
      case 1: return line(x - 16, y + 12, x + 14, y - 8, 'sA w3') + fogliaTop(x - 8, y + 6, 18, 'fL3', -75) + fogliaTop(x, y + 1, 18, 'fL3', -20) + fogliaTop(x + 6, y - 4, 16, 'fL3', 30);
      case 3: return line(x, y + 18, x, y - 18, 'sL2 w2') + fogliaTop(x, y + 10, 14, 'fL3', -30) + fogliaTop(x, y + 4, 14, 'fL3', -150) + fogliaTop(x, y - 3, 14, 'fL3', -30) + fogliaTop(x, y - 9, 13, 'fL3', -150) + fogliaTop(x, y - 15, 12, 'fL3', -60);
      case 5: return line(x - 16, y + 12, x + 15, y - 8, 'sA w3') + circ(x - 4, y - 2, 4.6, 'fK o6') + circ(x + 5, y - 6, 4.6, 'fK o6') + circ(x + 1, y + 6, 4.2, 'fK o6') + ell(x - 4, y + 1, 2.4, 1.6, 'fL3');
      case 6: return H.fiore(x, y, 13, 'fW sN w1');
      case 7: return H.frutto(x, y + 4, 9, 'fL');
      case 8: return H.frutto(x, y + 4, 11.5, 'fK');
      default: return line(x - 12, y + 16, x + 10, y - 14, 'sA w2') + fogliaTop(x - 14, y - 8, 22, 'fO', 24) + path('M' + (x + 4) + ',' + (y - 4) + ' l6,-4', 'sA w2 nf');
    }
  };
  S.fasi_bbch = {
    passi: 5, etichetta: 'La scala BBCH dà a tutte le colture lo stesso codice per le fasi di sviluppo: la prima cifra è la fase principale da 0 a 9, la seconda il punto dentro la fase; per gli alberi da frutto 0 gemme, 1 foglie, 3 germogli, 5 fiori, 6 fioritura, 7 frutti, 8 maturazione, 9 riposo; ogni fase ha le sue avversità e le etichette indicano spesso l\'intervallo di fasi',
    svg: function () {
      var o = '';
      var scala = function (x0, tit, forma) {
        var f = forma === 0 ? circ(x0 + 54, 92, 9, 'fP') : forma === 1 ? rect(x0 + 45, 83, 18, 18, 'fO', 3) : path('M' + (x0 + 54) + ',82 l10,18 l-20,0 Z', 'fS');
        return rect(x0, 46, 108, 62, 'fW sN w1', 10) + txt(x0 + 54, 62, tit, 'tb tm') + f + circ(x0 + 24, 92, 4, 'fK o8') + circ(x0 + 84, 92, 4, 'fL') ;
      };
      o += g('1', txt(180, 20, 'una lingua sola per le fasi', 'tb tm') + txt(180, 36, 'prima ogni sistema aveva il suo codice', 'ts tm') +
        scala(10, 'scala Baggiolini', 0) + scala(126, 'scala Fleckinger', 1) + scala(242, 'altre scale', 2) +
        arrow(64, 112, 150, 128, 'N') + arrow(180, 112, 180, 128, 'N') + arrow(296, 112, 210, 128, 'N') +
        rect(40, 130, 280, 52, 'fP', 12) + txt(180, 150, 'BBCH', 'tw tb tm') + txt(180, 164, 'Biologische Bundesanstalt, Bundessortenamt', 'tw ts tm') + txt(180, 175, 'und Chemische Industrie', 'tw ts tm') +
        txt(180, 198, 'nata in Germania nel 1990', 'tb tm') + txt(180, 212, 'un codice comune al posto di tanti sistemi diversi', 'ts tm'));
      var nomi = { 0: 'gemme', 1: 'foglie', 3: 'germogli', 5: 'bottoni fiorali', 6: 'fioritura', 7: 'frutti', 8: 'maturazione', 9: 'caduta e riposo' };
      var griglia = '';
      [0, 1, 3, 5, 6, 7, 8, 9].forEach(function (n, i) {
        var cx = 10 + (i % 4) * 86, cy = 44 + Math.floor(i / 4) * 68;
        griglia += rect(cx, cy, 82, 62, 'fW sN w1', 10) + txt(cx + 10, cy + 15, String(n), 'tb') + faseIcona(n, cx + 46, cy + 30) + txt(cx + 41, cy + 56, nomi[n], 'ts tm');
      });
      o += g('2', txt(180, 20, 'le fasi principali, da 0 a 9', 'tb tm') + txt(180, 36, 'qui per gli alberi da frutto', 'ts tm') + griglia +
        txt(180, 192, 'mancano il 2 (accestimento) e il 4 (parti da raccogliere):', 'ts tm') + txt(180, 206, 'non servono agli alberi da frutto', 'ts tm'));
      var N2 = function (x, y, n) { return circ(x, y, 15, 'fN') + txt(x, y + 4, String(n), 'tb tm').replace('class="t tb tm"', 'class="t tb tm" style="fill:var(--bg,#fff)"'); };
      var righello = rect(84, 142, 236, 12, 'fO o6', 3) + line(40, 148, 320, 148, 'sN w2');
      [[50, 40], [53, 84], [55, 114], [60, 187], [65, 261], [69, 320]].forEach(function (p) { righello += line(p[1], 142, p[1], 154, 'sN w2') + txt(p[1], 168, String(p[0]), 'ts tm'); });
      o += g('3', txt(180, 20, 'il codice a due cifre', 'tb tm') + txt(180, 36, 'prima la fase, poi il punto dentro la fase', 'ts tm') +
        circ(34, 66, 15, 'fP') + txt(34, 70.5, '5', 'tw tb tm') + txt(58, 62, 'prima cifra: la fase principale', 'tb') + txt(58, 75, '5 = comparsa dei fiori, 6 = fioritura', 'ts') +
        circ(34, 102, 15, 'fO') + txt(34, 106.5, '3', 'tw tb tm') + txt(58, 98, 'seconda cifra: il punto nella fase', 'tb') + txt(58, 111, 'da 0 (inizio) a 9 (fine) della fase', 'ts') +
        txt(180, 134, 'da BBCH 53 a 69', 'tb tm') + righello + circ(84, 148, 5, 'fK') + circ(320, 148, 5, 'fK') +
        txt(84, 182, 'bottoni fiorali', 'ts tm') + txt(318, 182, 'fine fioritura', 'ts te') +
        txt(180, 206, 'cioè dai bottoni fiorali alla fine della fioritura', 'tb tm'));
      var pann = function (x0, titolo, icona, righe) { return rect(x0, 48, 108, 110, 'fW sN w1', 10) + txt(x0 + 54, 64, titolo, 'tb tm') + icona + ln(x0 + 54, 126, righe); };
      o += g('4', txt(180, 20, 'ogni fase ha le sue avversità', 'tb tm') + txt(180, 36, 'sapere la fase dice cosa cercare', 'ts tm') +
        pann(10, 'germogli teneri', faseIcona(3, 64, 92) + at(88, 82, '<g transform="scale(1.7)">' + H.afide(0, 0, 'fO') + '</g>'), ['afidi', 'minatrici']) +
        pann(126, 'fioritura', H.fiore(180, 96, 15, 'fW sN w1'), ['monilia,', 'colpo di fuoco,', 'tignole antofaghe']) +
        pann(242, 'maturazione', H.frutto(296, 100, 14, 'fK') + at(322, 84, '<g transform="scale(1.8)">' + ell(0, 0, 4.5, 3, 'fA') + circ(-5, 0, 2.2, 'fA') + ell(0, -3.2, 4.6, 1.9, 'fW sN w1', -18) + ell(1, -3, 4.6, 1.9, 'fW sN w1', 14) + '</g>'), ['mosche della', 'frutta, marciumi']) +
        txt(180, 184, 'germogli, fiori e frutti hanno nemici diversi', 'tb tm') + txt(180, 200, 'per questo il calendario dei controlli segue le fasi', 'ts tm'));
      var etich = rect(12, 46, 150, 114, 'fW sN w1', 10) + rect(12, 46, 150, 22, 'fP', 10) + rect(12, 58, 150, 10, 'fP') + txt(87, 61, 'ETICHETTA DEL PRODOTTO', 'tw ts tm') +
        txt(24, 86, 'Epoca di impiego', 'ts') + rect(24, 92, 126, 20, 'fO', 10) + txt(87, 106, 'BBCH 53-69', 'tw tb tm') + rect(24, 124, 100, 5, 'fG o6', 2) + rect(24, 136, 126, 5, 'fG o6', 2) + rect(24, 148, 80, 5, 'fG o6', 2);
      var mini = '';
      [[3, 0], [5, 1], [6, 1], [7, 0], [8, 0]].forEach(function (f, i) {
        var cx = 218 + (i % 2) * 70, cy = 66 + Math.floor(i / 2) * 44;
        mini += rect(cx - 30, cy - 22, 60, 40, f[1] ? 'fO o3 sO w2' : 'fW sN w1', 8) + faseIcona(f[0], cx, cy - 2) + (f[1] ? spunta(cx + 18, cy - 14) : '');
      });
      o += g('5', txt(180, 20, 'dalla fase al calendario', 'tb tm') + txt(180, 36, 'etichetta e Disciplinare indicano la fase', 'ts tm') + etich + mini +
        arrow(164, 104, 184, 96, 'O') +
        txt(180, 186, 'controlla la fase della pianta prima di decidere', 'tb tm') + txt(180, 202, 'stessa scala per tante colture: è un codice accettato dall\'EPPO', 'ts tm'));
      return svg(o, S.fasi_bbch.etichetta);
    }
  };


  // ================================================================ riconoscere la coltura
  S.riconoscere_coltura = {
    passi: 6, etichetta: 'Come si riconosce una coltura: prima l\'insieme (albero, arbusto, rampicante o erba, sempreverde o caduca), poi la foglia (semplice o composta, margine intero, dentato o lobato, picciolo alato degli agrumi, consistenza), la disposizione delle foglie, viticci, spine e lattice, poi fiori, frutti e tronco; attenzione al rovescio, al controluce e alle piantine',
    svg: function () {
      var o = '';
      var arbusto = '';
      [-18, -9, 0, 9, 18].forEach(function (dx) { arbusto += path('M0,0 C' + N(dx * 0.2) + ',-12 ' + N(dx * 0.7) + ',-22 ' + N(dx * 1.4) + ',-32', 'sA w2 nf') + ell(N(dx * 1.4), -35, 6, 4.2, 'fL3', dx * 2); });
      var rampi = F.vite(0, 0, 0.8, 'acini') + path('M30,-26 c6,-6 12,0 8,6 c-4,4 -9,-1 -5,-4', 'sL2 w2 nf');
      var cardI = function (i, titolo, icona, righe) { var x0 = 8 + i * 88; return rect(x0, 44, 80, 104, 'fW sN w1', 10) + icona.replace(/__X__/g, x0 + 40) + txt(x0 + 40, 118, titolo, 'tb tm') + ln(x0 + 40, 131, righe, 'ts tm', 11); };
      o += g('1', txt(180, 20, 'prima l\'insieme della pianta', 'tb tm') + txt(180, 36, 'poi si guardano le sue parti', 'ts tm') +
        cardI(0, 'albero', F.albero(48, 102, 0.85, 'frutteto', 'maturi'), ['un fusto', 'olivo, agrumi']) +
        cardI(1, 'arbusto', at(136, 102, arbusto), ['più fusti', 'dalla base']) +
        cardI(2, 'rampicante', at(220, 102, rampi), ['si appoggia', 'vite, kiwi']) +
        cardI(3, 'erba', F.orto(308, 102, 1, 'maturi'), ['fusto tenero', 'es. pomodoro']) +
        rect(8, 156, 170, 32, 'fW sN w1', 10) + F.albero(32, 180, 0.38, 'olivo', 'riposo') + txt(52, 168, 'sempreverde', 'tb') + txt(52, 180, 'olivo, agrumi', 'ts') +
        rect(182, 156, 170, 32, 'fW sN w1', 10) + F.albero(206, 180, 0.38, 'frutteto', 'riposo') + txt(226, 168, 'caduca', 'tb') + txt(226, 180, 'vite, pesco, fico', 'ts') +
        txt(180, 208, 'sempreverde: ha foglie tutto l\'anno; caduca: le perde in inverno', 'ts tm'));
      var cardL = function (i, titolo, icona, righe) { var x0 = 8 + i * 88; return rect(x0, 44, 80, 120, 'fW sN w1', 10) + icona + txt(x0 + 40, 126, titolo, 'tb tm') + ln(x0 + 40, 139, righe, 'ts tm', 11); };
      o += g('2', txt(180, 20, 'la foglia: forma e margine', 'tb tm') + txt(180, 36, 'una lamina sola o tante foglioline', 'ts tm') +
        cardL(0, 'intero', F.lanceolata(18, 98, 58, 'fL2', -32), ['margine liscio', 'olivo']) +
        cardL(1, 'dentato', F.dentata(106, 100, 56, 10, 'fL3', -32), ['bordo a denti', 'pesco, susino']) +
        cardL(2, 'lobato', F.lobata(220, 104, 1.8, 'fL3', 0), ['bordo a lobi', 'vite, fico']) +
        cardL(3, 'composta', F.composta(308, 108, 1.25, 'fL3', 0), ['tante foglioline', 'pomodoro, patata']) +
        txt(180, 188, 'semplice: una sola lamina; composta: divisa in foglioline', 'tb tm') + txt(180, 204, 'il margine di una foglia semplice può essere intero, dentato o lobato', 'ts tm'));
      o += g('3', txt(180, 20, 'picciolo e consistenza', 'tb tm') + txt(180, 36, 'i dettagli che distinguono colture simili', 'ts tm') +
        rect(8, 44, 170, 122, 'fW sN w1', 10) + F.agrume(44, 100, 2.2, 'fL2', 0, 'fO sL2 w1') + txt(93, 64, 'picciolo alato', 'tb tm') + line(68, 68, 56, 91, 'sN w1') +
        ln(93, 138, ['agrumi: ala più o meno larga', 'secondo la specie']) +
        rect(186, 44, 166, 122, 'fW sN w1', 10) + line(186, 105, 352, 105, 'sN w1 o3') +
        at(222, 78, '<g transform="scale(1.15)">' + ell(0, 0, 17, 9.5, 'fL2 sL2 w1') + line(-16, 0, 16, 0, 'sW w1') + '</g>') + line(236, 62, 244, 56, 'sY w2') + line(242, 68, 252, 62, 'sY w2') +
        txt(296, 76, 'coriacea e lucida', 'tb tm') + txt(296, 89, 'agrumi, olivo', 'ts tm') +
        at(222, 134, '<g transform="scale(1.15)">' + ell(0, 0, 17, 9.5, 'fL3 sL2 w1') + line(-16, 0, 16, 0, 'sW w1') + F.peli(0, 0, 17, 9.5, 18) + '</g>') +
        txt(296, 130, 'sottile e pelosa', 'tb tm') + txt(296, 143, 'pomodoro', 'ts tm') +
        txt(180, 190, 'anche l\'odore, strofinando la foglia, aiuta', 'tb tm') + txt(180, 205, 'guarda picciolo e consistenza prima di decidere', 'ts tm'));
      var spir = path('M0,0 c6,-8 14,0 9,7 c-5,5 -12,-1 -6,-5', 'sL2 w2 nf');
      var chipI = function (cx, icona, t) { return rect(cx - 56, 160, 112, 26, 'fW sN w1', 13) + icona + txt(cx + 8, 177, t, 'ts tm'); };
      o += g('4', txt(180, 20, 'come sono disposte le foglie', 'tb tm') + txt(180, 36, 'una per nodo, due per nodo o tutte alla base', 'ts tm') +
        rect(8, 44, 108, 106, 'fW sN w1', 10) + F.ramoFoglie(20, 92, 88, 'alterne') + txt(62, 128, 'alterne', 'tb tm') + txt(62, 141, 'una foglia per nodo', 'ts tm') +
        rect(126, 44, 108, 106, 'fW sN w1', 10) + F.ramoFoglie(138, 92, 88, 'opposte') + txt(180, 128, 'opposte', 'tb tm') + txt(180, 141, 'due foglie per nodo', 'ts tm') +
        rect(244, 44, 108, 106, 'fW sN w1', 10) + F.rosetta(298, 88, 30) + txt(298, 128, 'a rosetta', 'tb tm') + txt(298, 141, 'tutte alla base', 'ts tm') +
        chipI(64, at(28, 180, spir), 'viticci (vite)') + chipI(180, path('M118,184 l6,-12 l6,12 Z', 'fA'), 'spine') + chipI(296, goccia(256, 178, 'fW sN w1'), 'lattice (fico)') +
        txt(180, 204, 'e poi si guardano viticci, spine e lattice', 'tb tm'));
      var cardF = function (i, riga, icona, righe) { var x0 = 8 + i * 118, y0 = riga ? 114 : 44; return rect(x0, y0, 108, 66, 'fW sN w1', 10) + icona.replace(/__X__/g, x0 + 54).replace(/__Y__/g, y0) + ln(x0 + 54, y0 + 47, righe, 'ts tm', 11); };
      var fiorePesco = F.fioreSessile(0, 0, 11), fioreLim = F.bocciolo(-16, 4, 1.7, 'fS o8', -20) + F.bocciolo(-2, 2, 1.7, 'fS o8', 8) + F.bocciolo(12, 5, 1.7, 'fS o8', 25) + H.fiore(26, -2, 7, 'fW sN w1');
      var tronco = function (px, py, c) { return rect(px - 9, py, 18, 30, c || 'fA', 3); };
      o += g('5', txt(180, 20, 'fiore, frutto e tronco', 'tb tm') + txt(180, 36, 'i caratteri più sicuri quando ci sono', 'ts tm') +
        cardF(0, 0, at(62, 64, fiorePesco), ['pesco: rosa,', 'attaccato al ramo']) + cardF(1, 0, at(180, 64, F.fioreAntere(0, 0, 11)), ['pero: bianco con', 'antere viola']) + cardF(2, 0, at(296, 66, fioreLim), ['limone: boccioli', 'violacei']) +
        cardF(0, 1, tronco(62, 118, 'fA') + [124, 131, 138, 145].map(function (yy) { return line(54, yy, 70, yy, 'sN w1'); }).join(''), ['ciliegio:', 'corteccia ad anelli']) +
        cardF(1, 1, tronco(180, 118, 'fA') + path('M172,120 c-4,8 2,14 -2,24 M188,120 c4,8 -2,14 2,24 M180,120 c-2,10 3,14 0,24', 'sN w1 nf o6'), ['vite: corteccia', 'sfogliata a strisce']) +
        cardF(2, 1, tronco(296, 118, 'fG o8').replace('height="30"', 'height="24"') + goccia(296, 148, 'fW sN w1'), ['fico: lattice', 'bianco dai tagli']) +
        txt(180, 200, 'fiori e frutti tolgono quasi ogni dubbio', 'tb tm') + txt(180, 214, 'sotto terra si riconoscono patata, cipolla e finocchio', 'ts tm'));
      var fl = function (cx, c, vena) { return ell(cx, 96, 21, 30, c + ' sL2 w1') + line(cx, 126, cx, 68, vena || 'sW w1') + line(cx, 112, cx - 12, 98, vena || 'sW w1') + line(cx, 112, cx + 12, 98, vena || 'sW w1') + line(cx, 98, cx - 10, 84, vena || 'sW w1') + line(cx, 98, cx + 10, 84, vena || 'sW w1'); };
      o += g('6', txt(180, 20, 'attenzione alle trappole', 'tb tm') + txt(180, 36, 'la stessa foglia può sembrare diversa', 'ts tm') +
        rect(8, 44, 200, 124, 'fW sN w1', 10) + fl(48, 'fL3') + fl(108, 'fL4', 'sL2 w2') + fl(168, 'fY o8', 'sL2 w1') +
        txt(48, 140, 'sopra', 'tb tm') + txt(108, 140, 'sotto', 'tb tm') + txt(168, 140, 'controluce', 'tb tm') +
        txt(108, 153, 'il colore cambia e le nervature', 'ts tm') + txt(108, 164, 'sembrano diverse', 'ts tm') +
        rect(216, 44, 136, 124, 'fW sN w1', 10) + line(284, 140, 284, 98, 'sL2 w2') + ell(272, 108, 10, 5.6, 'fL sL2 w1', -12) + ell(296, 108, 10, 5.6, 'fL sL2 w1', 12) +
        F.dentata(284, 98, 24, 5.2, 'fL3', -68) + F.dentata(284, 98, 24, 5.2, 'fL3', -112) +
        txt(284, 62, 'piantina', 'tb tm') + txt(246, 126, 'cotiledoni', 'ts tm') + txt(284, 150, 'le prime foglie non', 'ts tm') + txt(284, 162, 'sono quelle vere', 'ts tm') +
        txt(180, 186, 'sapere la coltura cambia tutto', 'tb tm') + txt(180, 202, 'malattie possibili, prodotti registrati e soglie dipendono da lei', 'ts tm'));
      return svg(o, S.riconoscere_coltura.etichetta);
    }
  };


  // ================================================================ carenze: come si distinguono
  // foglie col disegno delle carenze: lamina ovale verso l'alto con la base in (x, y), larga w e alta h
  var C = {};
  C.base = function (x, y, w, h, fill) { return ell(x, N(y - h / 2), N(w / 2), N(h / 2), 'fL sL2 w1') + (fill ? ell(x, N(y - h / 2), N(w / 2), N(h / 2), fill) : ''); };
  C.nerv = function (x, y, w, h, cls, coppie) {
    var s = line(x, y, x, N(y - h * 0.95), cls.replace('w1', 'w2')), i, t;
    for (i = 0; i < (coppie || 3); i++) {
      t = 0.16 + i * (0.56 / (coppie || 3));
      s += line(x, N(y - h * t), N(x + w * 0.34 * (1 - t * 0.6)), N(y - h * (t + 0.16)), cls) + line(x, N(y - h * t), N(x - w * 0.34 * (1 - t * 0.6)), N(y - h * (t + 0.16)), cls);
    }
    return s;
  };
  C.azoto = function (x, y, w, h) { return C.base(x, y, w, h, 'fY o8') + C.nerv(x, y, w, h, 'sY w1'); };
  C.magnesio = function (x, y, w, h) { return C.base(x, y, w, h, 'fY o8') + path('M' + x + ',' + N(y - 1) + ' L' + N(x - w * 0.3) + ',' + N(y - h * 0.18) + ' L' + x + ',' + N(y - h * 0.68) + ' L' + N(x + w * 0.3) + ',' + N(y - h * 0.18) + 'Z', 'fL sL2 w1') + line(x, y, x, N(y - h * 0.9), 'sL2 w1'); };
  C.ferro = function (x, y, w, h) { return C.base(x, y, w, h, 'fY o8') + C.nerv(x, y, w, h, 'sL2 w1', 5); };
  C.manganese = function (x, y, w, h) { return ell(x, N(y - h / 2), N(w / 2), N(h / 2), 'fL4 sL2 w1') + C.nerv(x, y, w, h, 'sL2 w3 o6', 3); };
  C.sana = function (x, y, w, h) { return C.base(x, y, w, h, 'fL3') + line(x, y, x, N(y - h * 0.9), 'sW w1'); };
  C.zinco = function (x, y, s) {
    var d = '', i;
    for (i = 0; i < 7; i++) d += '<g transform="rotate(' + (i * 51 - 150) + ')">' + ell(15, 0, 14, 3.6, 'fL3 sL2 w1') + ell(17, 0, 5, 1.5, 'fY o8') + ell(11, 0, 3, 1.1, 'fY o8') + '</g>';
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + d + circ(0, 0, 2.6, 'fL2') + '</g>');
  };
  C.greening = function (x, y, w, h) { return C.base(x, y, w, h, '') + ell(N(x - w * 0.18), N(y - h * 0.32), N(w * 0.17), N(h * 0.11), 'fY o8') + ell(N(x + w * 0.2), N(y - h * 0.58), N(w * 0.15), N(h * 0.13), 'fY o8') + ell(N(x - w * 0.06), N(y - h * 0.8), N(w * 0.14), N(h * 0.09), 'fY o8') + line(x, y, x, N(y - h * 0.9), 'sW w1'); };
  C.pomodoroBER = function (x, y, r) { return at(x, y, circ(0, 0, r, 'fK') + ell(0, N(-r * 0.92), N(r * 0.4), N(r * 0.16), 'fL2') + ell(0, N(r * 0.8), N(r * 0.46), N(r * 0.24), 'fA sN w1') + ell(0, N(r * 0.8), N(r * 0.28), N(r * 0.12), 'fN o6')); };
  S.carenze_confronto = {
    passi: 5, etichetta: 'Come si riconoscono le carenze: tre domande (dove, che disegno, quanto è regolare); foglie vecchie con azoto (giallo uniforme) e magnesio (V verde rovesciata alla base); foglie giovani con ferro (nervature verdi fini e nette) e manganese (disegno meno netto); zinco (foglie piccole, strette, a rosetta) e calcio (marciume apicale); eccesso di azoto (verde scuro, più afidi), foglia sana e il dubbio tra zinco e greening',
    svg: function () {
      var o = '';
      var q = function (i, titolo, icona, righe) { var x0 = 8 + i * 118; return rect(x0, 44, 108, 124, 'fW sN w1', 10) + txt(x0 + 54, 61, titolo, 'tb tm') + icona + ln(x0 + 54, 128, righe, 'ts tm', 11); };
      var pianta = line(0, 8, 0, -34, 'sL2 w3') + fogliaTop(0, 2, 16, 'fY o8 sL2 w1', -28) + fogliaTop(0, 0, 16, 'fY o8', -152) + fogliaTop(0, -14, 15, 'fL3', -30) + fogliaTop(0, -14, 15, 'fL3', -150) + fogliaTop(0, -28, 13, 'fL3', -60);
      o += g('1', txt(180, 20, 'tre domande davanti alla foglia', 'tb tm') + txt(180, 36, 'prima si guarda, poi si conferma', 'ts tm') +
        q(0, '1. dove?', at(80, 100, pianta) + txt(60, 74, 'giovani', 'ts te') + txt(60, 104, 'vecchie', 'ts te'), ['vecchie in basso', 'o giovani in cima']) +
        q(1, '2. che disegno?', C.azoto(146, 104, 22, 34) + C.ferro(180, 104, 22, 34) + C.manganese(214, 104, 22, 34), ['giallo uniforme,', 'tra le nervature,', 'o nervature verdi']) +
        q(2, '3. regolare?', C.ferro(274, 98, 24, 32) + C.base(328, 98, 24, 32, '') + [[322, 76, 3], [334, 84, 2.4], [326, 92, 2], [335, 70, 2]].map(function (m) { return circ(m[0], m[1], m[2], 'fA'); }).join('') + spunta(274, 106) + croce(328, 109, 4), ['stesso disegno su', 'tante foglie: carenza;', 'macchie irregolari:', 'malattia o insetti']) +
        txt(180, 186, 'poi la conferma è l\'analisi delle foglie', 'tb tm') + txt(180, 202, 'spesso la causa è il terreno: calcare, ristagni, siccità, pH alto', 'ts tm'));
      var big = function (i, titolo, foglia, righe) { var x0 = 8 + i * 176; return rect(x0, 44, 168, 124, 'fW sN w1', 10) + txt(x0 + 84, 61, titolo, 'tb tm') + foglia.replace(/__X__/g, x0 + 38) + ln(x0 + 126, 96, righe, 'ts tm', 11.5); };
      o += g('2', txt(180, 20, 'foglie vecchie: azoto e magnesio', 'tb tm') + txt(180, 36, 'sono elementi mobili: partono dalle vecchie', 'ts tm') +
        rect(8, 44, 168, 124, 'fW sN w1', 10) + txt(92, 61, 'azoto', 'tb tm') + C.azoto(52, 150, 56, 80) + ln(132, 92, ['giallo uniforme,', 'anche le', 'nervature;', 'pianta stentata', 'e chiara'], 'ts tm', 11.5) +
        rect(184, 44, 168, 124, 'fW sN w1', 10) + txt(268, 61, 'magnesio', 'tb tm') + C.magnesio(228, 150, 56, 80) + ln(308, 92, ['una V verde', 'rovesciata alla', 'base; punta e', 'lati gialli', '(tipico agrumi)'], 'ts tm', 11.5) +
        txt(180, 192, 'la pianta li sposta verso le foglie nuove', 'tb tm') + txt(180, 207, 'quindi il sintomo compare prima in basso', 'ts tm'));
      o += g('3', txt(180, 20, 'foglie giovani: ferro e manganese', 'tb tm') + txt(180, 36, 'sono poco mobili: restano dove sono', 'ts tm') +
        rect(8, 44, 168, 124, 'fW sN w1', 10) + txt(92, 61, 'ferro', 'tb tm') + C.ferro(52, 150, 56, 80) + ln(132, 92, ['giovani gialle', 'con nervature', 'verdi fini e nette', '(clorosi ferrica,', 'terreni calcarei)'], 'ts tm', 11.5) +
        rect(184, 44, 168, 124, 'fW sN w1', 10) + txt(268, 61, 'manganese', 'tb tm') + C.manganese(228, 150, 56, 80) + ln(308, 92, ['giovani: nervature', 'verdi su fondo', 'verde chiaro,', 'disegno meno', 'netto del ferro'], 'ts tm', 11.5) +
        txt(180, 192, 'se il disegno è fine e netto pensa al ferro', 'tb tm') + txt(180, 207, 'ma conferma sempre con l\'analisi', 'ts tm'));
      o += g('4', txt(180, 20, 'zinco e calcio', 'tb tm') + txt(180, 36, 'due carenze che si leggono in modo diverso', 'ts tm') +
        rect(8, 44, 168, 124, 'fW sN w1', 10) + txt(92, 61, 'zinco', 'tb tm') + C.zinco(50, 116, 1.1) + ln(133, 92, ['foglie piccole,', 'strette, a', 'rosetta, con', 'chiazze gialle', 'tra le nervature'], 'ts tm', 11.5) +
        rect(184, 44, 168, 124, 'fW sN w1', 10) + txt(268, 61, 'calcio', 'tb tm') + C.pomodoroBER(228, 112, 26) + ln(308, 92, ['marciume apicale:', 'macchia scura e', 'secca all\'apice', 'di pomodoro e', 'peperone'], 'ts tm', 11.5) +
        txt(180, 190, 'il calcio arriva al frutto con l\'acqua', 'tb tm') + txt(180, 205, 'conta l\'irrigazione irregolare più della mancanza nel terreno', 'ts tm'));
      var af = at(0, 0, H.afide(0, 0, 'fO'));
      var tre = function (i, titolo, icona, righe) { var x0 = 8 + i * 118; return rect(x0, 44, 108, 124, 'fW sN w1', 10) + txt(x0 + 54, 61, titolo, 'tb tm') + icona + ln(x0 + 54, 126, righe, 'ts tm', 11.5); };
      o += g('5', txt(180, 20, 'eccessi, foglie sane e dubbi', 'tb tm') + txt(180, 36, 'non ogni foglia diversa è una carenza', 'ts tm') +
        tre(0, 'troppo azoto', ell(62, 88, 26, 15, 'fL2 sL2 w1', -20) + at(54, 84, '<g transform="scale(1.3)">' + H.afide(0, 0, 'fO') + '</g>') + at(76, 94, '<g transform="scale(1.3)">' + H.afide(0, 0, 'fO') + '</g>'), ['verde scuro, grandi', 'e tenere; più afidi']) +
        tre(1, 'foglia sana', C.sana(180, 108, 36, 50), ['uniforme e verde,', 'senza disegni']) +
        tre(2, 'zinco o greening', C.zinco(268, 100, 0.8) + txt(298, 104, '?', 'tb tm') + C.greening(322, 118, 22, 32), ['a volte si somigliano:', 'serve l\'analisi']) +
        txt(180, 190, 'una foglia con piccole differenze di tono', 'tb tm') + txt(180, 205, 'con la luce non è un sintomo', 'ts tm'));
      return svg(o, S.carenze_confronto.etichetta);
    }
  };


  // ================================================================ l'anno di ogni coltura
  var AN = {};
  AN.fase = function (tipo, f, barra) {
    var glifo = tipo === 'vite' ? F.vite(67, 182, 1.6, f.stato) : tipo === 'orto' ? F.orto(67, 182, 1.9, f.stato) : F.albero(67, 182, 1.4, tipo, f.stato);
    var o = txt(180, 20, f.titolo, 'tb tm') + txt(180, 36, f.sub, 'ts tm') + barra + rect(8, 70, 118, 122, 'fW sN w1', 10) + glifo + rect(134, 70, 218, 122, 'fW sN w1', 10);
    var n = f.voci.length, passo = n >= 5 ? 23.5 : n === 4 ? 28 : n === 3 ? 35 : 42, y0 = n >= 5 ? 83 : n === 4 ? 88 : n === 3 ? 92 : 100;
    f.voci.forEach(function (v, i) {
      var y = y0 + i * passo + (v[1] ? 0 : 5);
      o += circ(145, y - 4, 2.8, 'fO') + txt(153, y, v[0], 'tb') + (v[1] ? txt(153, N(y + 10.5), v[1], 'ts') : '');
    });
    return o + txt(180, 205, f.chiave[0], 'tb tm') + txt(180, 217, f.chiave[1], 'ts tm');
  };
  AN.scena = function (tipo, fasi, etichetta, ciclo) {
    var o = '';
    fasi.forEach(function (f, i) { o += g(String(i + 1), AN.fase(tipo, f, ciclo ? F.barraCiclo(8, 44, 344, ciclo, i) : F.barraAnno(8, 44, 344, f.mesi, 'fO'))); });
    return svg(o, etichetta);
  };

  var anno_olivo = [
    { titolo: "Inverno: dopo potatura e gelate", sub: "dicembre-febbraio · cosa guardare", mesi: [[12, 12], [1, 2]], stato: "riposo",
      voci: [["rogna", "sui rami, dopo potatura e gelate"], ["occhio di pavone", "sulle foglie"], ["tignola", "fillofaga: mina le foglie"], ["cocciniglia", "mezzo grano di pepe, sui rametti"]],
      chiave: ["controlla i rami dopo potatura e gelate", "le ferite sono la porta d'ingresso della rogna"] },
    { titolo: "Ripresa vegetativa e mignolatura", sub: "marzo-aprile · cosa guardare", mesi: [[3, 4]], stato: "nuovi",
      voci: [["occhio di pavone", "con le piogge"], ["tignola antofaga", "sulle mignole, i fiori in boccio"], ["margaronia", "sui germogli giovani"]],
      chiave: ["l'occhio di pavone ama l'umidità", "le sue spore viaggiano con la pioggia"] },
    { titolo: "Fioritura e allegagione", sub: "maggio-giugno · cosa guardare", mesi: [[5, 6]], stato: "fiori",
      voci: [["tignola carpofaga", "cascola di frutticini"], ["sputacchina", "primi adulti: vettore di Xylella"], ["cocciniglia", "le neanidi, le giovani mobili"]],
      chiave: ["rami che seccano a settori sulla chioma", "vanno segnalati per la Xylella"] },
    { titolo: "Indurimento del nocciolo e accrescimento", sub: "luglio-settembre · cosa guardare", mesi: [[7, 9]], stato: "verdi",
      voci: [["mosca delle olive", "appena le drupe sono recettive"], ["cecidomia e tripide", "da controllare in estate"], ["il caldo estremo", "oltre 35 °C gli adulti si fermano"]],
      chiave: ["la mosca arriva appena", "le drupe sono recettive"] },
    { titolo: "Invaiatura e raccolta", sub: "ottobre-dicembre · cosa guardare", mesi: [[10, 12]], stato: "maturi",
      voci: [["mosca delle olive", "generazioni autunnali"], ["lebbra", "marciume delle drupe, con le piogge"], ["occhio di pavone", "ancora sulle foglie"]],
      chiave: ["nelle annate di forte attacco", "raccogliere presto"] }
  ];
  S.anno_olivo = { passi: 5, etichetta: "L'anno nell'oliveto in cinque fasi: inverno (rogna, occhio di pavone, tignola fillofaga, cocciniglia), ripresa e mignolatura (occhio di pavone, tignola antofaga, margaronia), fioritura e allegagione (tignola carpofaga, sputacchina, cocciniglia), indurimento del nocciolo e accrescimento (mosca delle olive, cecidomia, tripide) e invaiatura e raccolta (mosca, lebbra, occhio di pavone)",
    svg: function () { return AN.scena("olivo", anno_olivo, S.anno_olivo.etichetta); } };

  var anno_agrumi = [
    { titolo: "Inverno: riposo relativo e raccolta", sub: "dicembre-febbraio · cosa guardare", mesi: [[12, 12], [1, 2]], stato: "maturi",
      voci: [["mal secco del limone", "dopo freddo e vento"], ["gommosi al colletto", "con i ristagni d'acqua"], ["cocciniglie svernanti", "sui rami"], ["carenze di ferro", "dopo le piogge"]],
      chiave: ["freddo e vento feriscono la pianta", "e da lì entra il mal secco"] },
    { titolo: "Germogliamento primaverile", sub: "marzo-aprile · BBCH 0-1 · cosa guardare", mesi: [[3, 4]], stato: "nuovi",
      voci: [["afide verde e nero", "sui germogli"], ["minatrice serpentina", "le prime mine"], ["tripidi", "sui germogli giovani"]],
      chiave: ["controlla 100 germogli", "e segna quanti hanno afidi o mine"] },
    { titolo: "Fioritura", sub: "aprile-maggio · BBCH 6 · cosa guardare", mesi: [[4, 5]], stato: "fiori",
      voci: [["tripidi", "sui fiori"], ["tignola della zagara", "Prays citri, sul limone"], ["le api", "arrivano sui fiori per impollinare"]],
      chiave: ["in fioritura arrivano le api:", "niente insetticidi dannosi per loro"] },
    { titolo: "Allegagione e accrescimento", sub: "maggio-agosto · BBCH 7 · cosa guardare", mesi: [[5, 8]], stato: "verdi",
      voci: [["cocciniglie", "neanidi mobili, giugno-luglio"], ["aleurodidi", "sotto le foglie"], ["ragnetto rosso e acaro texano", "con il caldo"], ["minatrice", "sui flussi estivi"], ["melanosi", "sui frutticini, con le piogge"]],
      chiave: ["il caldo fa partire gli acari", "le piogge, la melanosi"] },
    { titolo: "Invaiatura e maturazione", sub: "settembre-dicembre · BBCH 8 · cosa guardare", mesi: [[9, 12]], stato: "maturi",
      voci: [["mosca della frutta", "sulle varietà precoci"], ["cocciniglia rossa", "sui frutti"], ["cotonello", "al calice del frutto"], ["antracnosi e marciumi", "dopo le piogge"]],
      chiave: ["sui frutti guarda il calice", "e dopo le piogge i marciumi"] }
  ];
  S.anno_agrumi = { passi: 5, etichetta: "L'anno nell'agrumeto in cinque fasi: inverno (mal secco, gommosi, cocciniglie svernanti, carenze di ferro), germogliamento (afidi, minatrice, tripidi), fioritura (tripidi, tignola della zagara, attenzione alle api), allegagione e accrescimento (cocciniglie, aleurodidi, acari, minatrice, melanosi) e invaiatura e maturazione (mosca della frutta, cocciniglia rossa, cotonello, antracnosi e marciumi)",
    svg: function () { return AN.scena("agrume", anno_agrumi, S.anno_agrumi.etichetta); } };

  var anno_vite = [
    { titolo: "Pianto e germogliamento", sub: "marzo-aprile · BBCH 0-9 · cosa guardare", mesi: [[3, 4]], stato: "pianto",
      voci: [["erinosi e acariosi", "sulle prime foglie"], ["nottue", "rodono le gemme"], ["oidio", "germogli bandiera"]],
      chiave: ["i germogli bandiera sono l'oidio", "che ha passato l'inverno nelle gemme"] },
    { titolo: "Germogli di 10-30 cm e grappoli visibili", sub: "aprile-maggio · BBCH 12-57 · cosa guardare", mesi: [[4, 5]], stato: "germogli",
      voci: [["peronospora e oidio", "prime infezioni, dopo le piogge"], ["tignoletta", "prima generazione, sui fiori"]],
      chiave: ["le macchie d'olio compaiono", "7-10 giorni dopo l'infezione"] },
    { titolo: "Fioritura e allegagione", sub: "maggio-giugno · BBCH 61-71 · cosa guardare", mesi: [[5, 6]], stato: "fiori",
      voci: [["peronospora e oidio", "è la fase più delicata"], ["tignoletta", "nidi sui grappoli"]],
      chiave: ["in fioritura i grappoli", "sono i più delicati"] },
    { titolo: "Chiusura del grappolo e invaiatura", sub: "luglio · BBCH 77-83 · cosa guardare", mesi: [[7, 7]], stato: "invaiatura",
      voci: [["oidio", "sugli acini"], ["tignoletta", "seconda generazione"], ["cicaline", "bordi gialli o rossi accartocciati"], ["scottature", "da sole e caldo"]],
      chiave: ["bordi gialli o rossi: cicaline", "se a settori su tutta la pianta, giallumi da segnalare"] },
    { titolo: "Maturazione e vendemmia", sub: "agosto-ottobre · BBCH 85-89 · cosa guardare", mesi: [[8, 10]], stato: "maturi",
      voci: [["tignoletta", "terza generazione"], ["muffa grigia", "con le piogge"], ["marciume acido", "con le piogge"], ["peronospora", "a mosaico sulle foglie"]],
      chiave: ["con le piogge vicino alla vendemmia", "controlla i grappoli"] },
    { titolo: "Riposo", sub: "novembre-febbraio · cosa guardare", mesi: [[11, 12], [1, 2]], stato: "riposo",
      voci: [["potatura", "è il momento dei tagli"], ["mal dell'esca e cancri del legno", "entrano dai tagli"]],
      chiave: ["i tagli di potatura sono", "la porta d'ingresso dei funghi del legno"] }
  ];
  S.anno_vite = { passi: 6, etichetta: "L'anno nel vigneto in sei fasi: pianto e germogliamento (erinosi, nottue, germogli bandiera di oidio), germogli di 10-30 cm (peronospora, oidio, prima generazione di tignoletta), fioritura e allegagione (la fase più delicata), chiusura del grappolo e invaiatura (oidio, tignoletta, cicaline, scottature), maturazione e vendemmia (tignoletta, muffa grigia, marciume acido, peronospora a mosaico) e riposo (potatura, mal dell'esca)",
    svg: function () { return AN.scena("vite", anno_vite, S.anno_vite.etichetta); } };

  var anno_orto = [
    { titolo: "Semenzaio e piantina", sub: "prima del trapianto · cosa guardare", stato: "semenzaio",
      voci: [["marciumi del colletto", "moria delle piantine"], ["afidi, tripidi, aleurodidi", "portano virus"], ["lumache e nottue terricole", "tagliano le piantine"]],
      chiave: ["i virus entrano presto:", "afidi, tripidi e aleurodidi li portano"] },
    { titolo: "Trapianto e accrescimento", sub: "dopo il trapianto · cosa guardare", stato: "crescita",
      voci: [["altiche e dorifora", "su melanzana e patata"], ["cavolaia e nottue", "sui cavoli"], ["Tuta absoluta", "sul pomodoro"], ["minatrici fogliari", "mine nelle foglie"]],
      chiave: ["ogni ortaggio ha i suoi insetti:", "prima si riconosce la coltura"] },
    { titolo: "Fioritura e allegagione", sub: "fiori e primi frutti · cosa guardare", stato: "fiori",
      voci: [["oidio", "anche Leveillula, sotto le foglie"], ["peronospora", "con piogge e notti umide"], ["cascola dei fiori", "con il caldo"]],
      chiave: ["su pomodoro e peperone", "guarda anche sotto le foglie"] },
    { titolo: "Ingrossamento e maturazione dei frutti", sub: "frutti in crescita · cosa guardare", stato: "maturi",
      voci: [["nottua e piralide", "larve dentro i frutti (Helicoverpa)"], ["marciume apicale", "calcio e irrigazione irregolare"], ["alternaria e ragnetto rosso", "il ragnetto con il caldo secco"]],
      chiave: ["il marciume apicale non è una malattia:", "dipende da calcio e irrigazione irregolare"] },
    { titolo: "Fine ciclo e serre d'inverno", sub: "dopo la raccolta · cosa guardare", stato: "fine",
      voci: [["muffa grigia e peronospora", "in serra"], ["aleurodidi e virus", "in serra"], ["residui da togliere", "ospitano patogeni e insetti"]],
      chiave: ["a fine ciclo togli i residui", "e controlla la serra anche d'inverno"] }
  ];
  S.anno_orticole = { passi: 5, etichetta: "L'anno nell'orto in cinque fasi: semenzaio e piantina (marciumi del colletto, afidi, tripidi, aleurodidi, lumache), trapianto e accrescimento (altiche, dorifora, cavolaia, Tuta absoluta, minatrici), fioritura e allegagione (oidio, peronospora, cascola), ingrossamento e maturazione dei frutti (nottua, piralide, marciume apicale, alternaria, ragnetto rosso) e fine ciclo e serre d'inverno (muffa grigia, peronospora, aleurodidi, virus, residui)",
    svg: function () { return AN.scena("orto", anno_orto, S.anno_orticole.etichetta, ["semenzaio", "trapianto", "fioritura", "frutti", "fine ciclo"]); } };

  var anno_frutteto = [
    { titolo: "Caduta delle foglie e riposo", sub: "novembre-febbraio · cosa guardare", mesi: [[11, 12], [1, 2]], stato: "riposo",
      voci: [["cancri e gommosi", "sui rami"], ["cocciniglie svernanti", "San José e bianca del pesco"], ["afidi e ragnetto rosso", "passano l'inverno come uova"], ["trattamenti al bruno", "rame contro bolla e corineo"]],
      chiave: ["senza foglie i rami si vedono bene:", "cancri e cocciniglie"] },
    { titolo: "Rigonfiamento delle gemme e fioritura", sub: "febbraio-aprile · BBCH 51-69 · cosa guardare", mesi: [[2, 4]], stato: "fiori",
      voci: [["bolla del pesco", ""], ["monilia", "sui fiori"], ["colpo di fuoco", "su pero e melo"], ["ticchiolatura", "dalle orecchiette di topo"], ["afidi", "sui germogli"]],
      chiave: ["il colpo di fuoco è un batterio:", "guarda pero e melo in fioritura"] },
    { titolo: "Allegagione e accrescimento", sub: "aprile-giugno · BBCH 71-79 · cosa guardare", mesi: [[4, 6]], stato: "verdi",
      voci: [["carpocapsa e cidie", "i primi voli si vedono in trappola"], ["oidio", ""], ["tentredini", "sui frutticini"], ["ticchiolatura", "secondaria"]],
      chiave: ["le trappole dicono", "quando volano gli adulti"] },
    { titolo: "Maturazione e raccolta", sub: "giugno-settembre · BBCH 81-89 · cosa guardare", mesi: [[6, 9]], stato: "maturi",
      voci: [["mosca della frutta", ""], ["Drosophila suzukii", "su ciliegie e piccoli frutti"], ["monilia", "sui frutti feriti"], ["cimici", ""]],
      chiave: ["i frutti feriti", "sono il punto d'ingresso della monilia"] },
    { titolo: "Dopo la raccolta", sub: "subito dopo la raccolta · cosa guardare", mesi: [], stato: "chioma",
      voci: [["acari", ""], ["cocciniglie", ""], ["minatrici", ""]],
      chiave: ["le foglie servono ancora alla pianta", "controllale prima che cadano"] }
  ];
  S.anno_frutteto = { passi: 5, etichetta: "L'anno nel frutteto in cinque fasi: caduta delle foglie e riposo (cancri, gommosi, cocciniglie svernanti, uova di afidi), rigonfiamento delle gemme e fioritura (bolla, monilia, colpo di fuoco, ticchiolatura, afidi), allegagione e accrescimento (carpocapsa, cidie, oidio, tentredini), maturazione e raccolta (mosche della frutta, Drosophila suzukii, monilia, cimici) e dopo la raccolta (acari, cocciniglie, minatrici)",
    svg: function () { return AN.scena("frutteto", anno_frutteto, S.anno_frutteto.etichetta); } };


  // ================================================================ non è sempre una malattia (stress, clima, pianta sana)
  var PL = {};
  PL.pianta = function (x, y, c, s) { return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + line(0, 0, 0, -20, 'sL2 w2') + fogliaTop(0, -7, 12, c, -35) + fogliaTop(0, -7, 12, c, -145) + fogliaTop(0, -15, 11, c, -80) + '</g>'); };
  PL.foglia = function (x, y, rx, ry, rot, c, bordo) { return at(x, y, '<g transform="rotate(' + (rot || 0) + ')">' + (bordo ? ell(0, 0, rx, ry, bordo + ' sL2 w1') : '') + ell(0, 0, bordo ? N(rx * 0.78) : rx, bordo ? N(ry * 0.66) : ry, c + ' sL2 w1') + line(N(-rx * 0.9), 0, N(rx * 0.9), 0, 'sW w1') + '</g>'); };
  S.stress_non_malattia = {
    passi: 5, etichetta: 'Quando non è una malattia: un danno da clima colpisce tutte le piante della stessa esposizione, compare insieme e non si allarga; le scottature sono sul lato esposto al sole; siccità e vento seccano i margini di tante foglie senza muffe né alone; una malattia parte da pochi punti e si allarga nel tempo, spesso dopo le piogge; riflessi, gocce e polvere non sono sintomi e conviene confrontare con le piante vicine',
    svg: function () {
      var o = '', campo = '', c, r;
      for (c = 0; c < 5; c++) for (r = 0; r < 2; r++) campo += PL.pianta(86 + c * 52, 100 + r * 34, c < 2 ? 'fA' : 'fL3', 1.15);
      o += g('1', txt(180, 20, 'un danno da clima colpisce un lato intero', 'tb tm') + txt(180, 36, 'tutte le piante con la stessa esposizione, insieme', 'ts tm') +
        rect(8, 44, 344, 112, 'fW sN w1', 10) + campo + H.sole(32, 66, 9) + path('M14,92 q8,-6 16,0 t16,0 t16,0', 'sP w1 nf') + path('M14,108 q8,-6 16,0 t16,0 t16,0', 'sP w1 nf') + path('M14,124 q8,-6 16,0 t16,0 t16,0', 'sP w1 nf') +
        path('M74,142 v4 h80 v-4', 'sN w1 nf') + txt(114, 154, 'lato al sole e al vento', 'ts tm') + path('M178,142 v4 h142 v-4', 'sN w1 nf') + txt(249, 154, 'lato riparato', 'ts tm') +
        txt(180, 180, 'compaiono tutte insieme e non si allargano', 'tb tm') + txt(180, 196, 'è un danno non parassitario: lato al sole o filari al vento', 'ts tm'));
      var frutto = at(120, 104, circ(0, 0, 34, 'fK') + ell(-15, 0, 11, 17, 'fY o6') + ell(-15, 1, 6, 10, 'fA o6') + line(0, -34, 2, -42, 'sL2 w2') + ell(6, -40, 5, 2.4, 'fL3', -20));
      o += g('2', txt(180, 20, 'scottature: solo dal lato del sole', 'tb tm') + txt(180, 36, 'zone sbiancate o bronzate sul lato esposto', 'ts tm') +
        rect(8, 44, 344, 118, 'fW sN w1', 10) + H.sole(40, 72, 10) + arrow(58, 82, 84, 98, 'Y') + frutto +
        txt(78, 152, 'lato al sole', 'ts tm') + txt(162, 152, 'lato in ombra', 'ts tm') +
        PL.foglia(250, 96, 36, 17, -12, 'fL3') + ell(236, 100, 14, 9, 'fA o8', -12) + txt(250, 134, 'macchia bronzata solo', 'ts tm') + txt(250, 146, 'dal lato del sole', 'ts tm') +
        txt(180, 182, 'sul frutto confronta il lato al sole con quello in ombra', 'tb tm') + txt(180, 198, 'se i due lati sono diversi, di solito è una scottatura', 'ts tm'));
      var sec = function (x, y, rot) { return PL.foglia(x, y, 24, 12, rot, 'fL3', 'fA o8'); };
      o += g('3', txt(180, 20, 'siccità e vento: margini secchi', 'tb tm') + txt(180, 36, 'su tante foglie insieme', 'ts tm') +
        rect(8, 44, 214, 118, 'fW sN w1', 10) + sec(46, 84, -14) + sec(110, 78, 10) + sec(176, 86, -6) + sec(70, 118, 8) + sec(140, 120, -16) + spunta(190, 124) +
        txt(115, 150, 'margini secchi, senza muffe né alone', 'ts tm') +
        rect(230, 44, 122, 118, 'fW sN w1', 10) + PL.foglia(291, 90, 34, 17, 0, 'fL3') + circ(280, 90, 7, 'fA') + circ(280, 90, 11, 'nf sY w2') + [[300, 84], [305, 94], [296, 99]].map(function (p) { return circ(p[0], p[1], 1.6, 'fG'); }).join('') + croce(291, 124, 5) +
        txt(291, 142, 'macchie con alone', 'ts tm') + txt(291, 153, 'o muffa: altro', 'ts tm') +
        txt(180, 184, 'senza muffe né alone: pensa prima a siccità e vento', 'tb tm') + txt(180, 200, 'con alone o muffa guarda meglio: può essere una malattia', 'ts tm'));
      var pt = function (x, n, quanti) { var s = PL.pianta(x, 112, 'fL3', 1.9), i, P = [[x - 10, 98], [x + 11, 96], [x - 4, 86], [x + 4, 106], [x - 18, 90], [x + 17, 108], [x + 1, 94]]; for (i = 0; i < quanti; i++) s += circ(P[i][0], P[i][1], 2.6, 'fA sN w1'); return s; };
      o += g('4', txt(180, 20, 'una malattia parte da pochi punti', 'tb tm') + txt(180, 36, 'e si allarga nel tempo', 'ts tm') +
        rect(8, 44, 344, 112, 'fW sN w1', 10) + pt(64, 0, 1) + arrow(100, 100, 128, 100, 'N') + pt(180, 0, 3) + arrow(216, 100, 244, 100, 'N') + pt(296, 0, 7) +
        H.nuvola(296, 58, 0.8, 'fG') + H.pioggia(296, 66, 3) +
        txt(64, 146, 'all\'inizio', 'ts tm') + txt(180, 146, 'col tempo', 'ts tm') + txt(296, 146, 'spesso dopo le piogge', 'ts tm') +
        txt(180, 180, 'il danno da clima compare tutto insieme', 'tb tm') + txt(180, 196, 'la malattia cresce giorno dopo giorno', 'ts tm'));
      o += g('5', txt(180, 20, 'pianta sana: non tutto è un sintomo', 'tb tm') + txt(180, 36, 'riflessi, gocce e polvere sono normali', 'ts tm') +
        rect(8, 44, 188, 112, 'fW sN w1', 10) + PL.foglia(100, 100, 64, 30, -8, 'fL3') + ell(78, 88, 20, 4, 'fL4 o8', -14) + goccia(116, 96, 'fP') + goccia(126, 112, 'fP') + [[64, 112], [72, 118], [88, 124], [104, 120], [140, 100], [146, 108]].map(function (p) { return circ(p[0], p[1], 1.2, 'fS o6'); }).join('') +
        rect(204, 44, 148, 112, 'fW sN w1', 10) + spunta(214, 70) + txt(226, 74, 'riflessi di luce', 'ts') + spunta(214, 96) + txt(226, 100, 'gocce d\'acqua', 'ts') + spunta(214, 122) + txt(226, 126, 'polvere sulla foglia', 'ts') + txt(278, 146, 'non sono sintomi', 'tb tm') +
        txt(180, 180, 'confronta con le piante vicine della stessa varietà', 'tb tm') + txt(180, 196, 'ogni varietà ha il suo colore e la sua forma', 'ts tm'));
      return svg(o, S.stress_non_malattia.etichetta);
    }
  };


  // ================================================================ leggere il danno (insetti)
  var DN = {};
  DN.scheda = function (x0, w, y0, h) { return rect(x0, y0, w, h, 'fW sN w1', 10); };
  S.leggere_danno = {
    passi: 5, etichetta: 'Leggere il danno senza vedere l\'insetto: fori e margini rosi sono di larve o coleotteri, le gallerie sotto la pagina di minatrici; foglie accartocciate e appiccicose di afidi, psille o aleurodidi; la fumaggine nera sta sulla melata e l\'insetto va cercato sopra; punteggiatura chiara e bronzatura sono di acari o tripidi, punture e marciume interno dei frutti di mosche della frutta; l\'insetto si cerca dove il danno è fresco',
    svg: function () {
      var o = '';
      var foro = function (x, y, r) { return circ(x, y, r, 'fW sL2 w1'); };
      o += g('1', txt(180, 20, 'fori, margini rosi e gallerie', 'tb tm') + txt(180, 36, 'due danni che si somigliano ma non sono uguali', 'ts tm') +
        DN.scheda(8, 168, 44, 118) + PL.foglia(92, 88, 50, 26, -6, 'fL3') + foro(76, 80, 4) + foro(98, 92, 5) + foro(112, 78, 3.5) + circ(48, 88, 7, 'fW') + circ(60, 110, 6, 'fW') + circ(128, 108, 6, 'fW') + H.bruco(64, 124, 5, 'fO') +
        txt(92, 146, 'fori e margini rosi', 'tb tm') + txt(92, 158, 'larve o coleotteri', 'ts tm') +
        DN.scheda(184, 168, 44, 118) + PL.foglia(268, 88, 50, 26, 6, 'fL3') + path('M232,98 C244,76 256,108 268,88 C280,68 290,100 304,80', 'sW w2 nf') + circ(304, 80, 2, 'fO') +
        txt(268, 146, 'gallerie sotto la pagina', 'tb tm') + txt(268, 158, 'minatrici', 'ts tm') +
        txt(180, 186, 'fori con escrementi vicino: cerca le larve', 'tb tm') + txt(180, 202, 'anche di notte, con una torcia', 'ts tm'));
      var curva = path('M24,118 C34,64 106,56 126,100 C104,86 56,92 24,118Z', 'fL3 sL2 w1') + path('M30,112 C54,92 92,84 116,96', 'sL2 w1 nf');
      var psilla = function (x, y) { return at(x, y, ell(0, 0, 4.6, 3, 'fL') + ell(-2, -3.4, 4.6, 2.2, 'fW sN w1', -30) + circ(-5, -1, 1.5, 'fL')); };
      var aleur = function (x, y) { return at(x, y, ell(0, 0, 3.8, 2.6, 'fY') + ell(-2.6, -3.4, 4.6, 2.4, 'fW sN w1', -25) + ell(2.6, -3.4, 4.6, 2.4, 'fW sN w1', 25)); };
      o += g('2', txt(180, 20, 'foglie accartocciate e appiccicose', 'tb tm') + txt(180, 36, 'il danno di chi succhia la linfa', 'ts tm') +
        DN.scheda(8, 160, 44, 118) + curva + goccia(52, 122, 'fY o8') + goccia(74, 128, 'fY o8') + goccia(96, 118, 'fY o8') + goccia(112, 130, 'fY o8') + txt(88, 146, 'la parte appiccicosa', 'ts tm') + txt(88, 157, 'è la melata', 'ts tm') +
        DN.scheda(176, 176, 44, 118) + H.afide(206, 72, 'fO') + txt(264, 76, 'afidi', 'tb') + psilla(206, 106) + txt(264, 110, 'psille', 'tb') + aleur(206, 140) + txt(264, 144, 'aleurodidi', 'tb') +
        txt(180, 186, 'afidi, psille o aleurodidi', 'tb tm') + txt(180, 202, 'cercali sulle foglie giovani e sotto la pagina', 'ts tm'));
      var scud = function (x, y) { return at(x, y, ell(0, 0, 6, 4, 'fA sN w1') + circ(0, 0, 1.6, 'fK')); };
      o += g('3', txt(180, 20, 'melata e fumaggine', 'tb tm') + txt(180, 36, 'l\'insetto sta di solito più in alto del danno', 'ts tm') +
        DN.scheda(8, 214, 44, 118) + path('M24,66 C70,52 130,60 200,52', 'sA w3 nf') + scud(80, 59) + scud(128, 58) + goccia(80, 82, 'fY o8') + goccia(130, 90, 'fY o8') + PL.foglia(116, 124, 78, 14, 0, 'fL2') + [[70, 120], [86, 126], [104, 120], [120, 126], [140, 120], [158, 126]].map(function (p) { return H.segno('fumaggine', p[0], p[1], 5); }).join('') +
        txt(56, 148, 'insetto sul ramo', 'ts tm') + txt(170, 148, 'fumaggine nera sotto', 'ts tm') +
        DN.scheda(230, 122, 44, 118) + PL.foglia(291, 92, 40, 20, -8, 'fO o8') + circ(276, 90, 6, 'fY') + scud(276, 90) + circ(294, 86, 6, 'fY') + scud(294, 86) + circ(284, 104, 6, 'fY') + scud(284, 104) + txt(291, 134, 'macchie gialle tonde', 'ts tm') + txt(291, 146, 'sotto ogni scudetto', 'ts tm') +
        txt(180, 186, 'dove c\'è fumaggine, cerca sopra', 'tb tm') + txt(180, 202, 'l\'insetto che fa la melata può stare sui rami o sulle foglie più in alto', 'ts tm'));
      var puntini = function () { var s = '', i, q = 7, rnd = function () { q = (q * 1103515245 + 12345) % 2147483648; return q / 2147483648; }; for (i = 0; i < 30; i++) s += circ(N(50 + rnd() * 84), N(74 + rnd() * 46), 1.5, 'fY'); return s; };
      o += g('4', txt(180, 20, 'punteggiature, bronzature e punture', 'tb tm') + txt(180, 36, 'piccoli segni, sulla foglia e dentro il frutto', 'ts tm') +
        DN.scheda(8, 168, 44, 118) + PL.foglia(92, 96, 56, 30, -4, 'fL3') + ell(92, 96, 38, 18, 'fA o3') + puntini() + txt(92, 146, 'punteggiatura chiara', 'tb tm') + txt(92, 158, 'e bronzatura: acari o tripidi', 'ts tm') +
        DN.scheda(184, 168, 44, 118) + at(268, 94, circ(0, 0, 34, 'fO') + ell(0, 4, 16, 14, 'fA') + circ(-4, 2, 2, 'fK') + circ(6, 6, 2, 'fK') + circ(-22, -14, 1.8, 'fA') + circ(18, -20, 1.8, 'fA') + circ(24, 8, 1.8, 'fA')) +
        txt(268, 146, 'punture e marciume interno', 'tb tm') + txt(268, 158, 'mosche della frutta', 'ts tm') +
        txt(180, 186, 'segni piccoli, ma ben leggibili', 'tb tm') + txt(180, 202, 'una lente aiuta a vedere la punteggiatura', 'ts tm'));
      var carta = function (i, titolo, riga, ico) { var x0 = 8 + i * 118; return DN.scheda(x0, 108, 44, 118) + ico.replace(/__X__/g, x0 + 54) + txt(x0 + 54, 140, titolo, 'tb tm') + txt(x0 + 54, 152, riga, 'ts tm'); };
      o += g('5', txt(180, 20, 'dove cercare l\'insetto', 'tb tm') + txt(180, 36, 'dove il danno è fresco', 'ts tm') +
        carta(0, 'germogli giovani', 'danno appena fatto', at(62, 108, line(0, 0, 0, -44, 'sL2 w3') + fogliaTop(0, -14, 20, 'fL', -40) + fogliaTop(0, -22, 20, 'fL', -140) + fogliaTop(0, -34, 16, 'fL', -75) + H.afide(10, -24, 'fO'))) +
        carta(1, 'pagina inferiore', 'sotto la foglia', at(180, 80, PL.foglia(0, 6, 34, 17, 0, 'fL4') + [[-18, 8], [-4, 14], [10, 4], [20, 14], [-10, 0]].map(function (p) { return circ(p[0], p[1] + 4, 2, 'fO'); }).join('')) + H.lente(196, 100, 11)) +
        carta(2, 'interno dei frutti', 'frutto tagliato', at(298, 92, circ(0, 0, 28, 'fO') + circ(0, 0, 22, 'fY o8') + H.bruco(-10, 2, 3, 'fL4'))) +
        txt(180, 186, 'cerca l\'insetto dove il danno è fresco', 'tb tm') + txt(180, 202, 'è lì che si trova ancora', 'ts tm'));
      return svg(o, S.leggere_danno.etichetta);
    }
  };


  // ================================================================ riconoscere gli agrumi
  var AG = {};
  // una foglia di agrume con il rametto e il picciolo; ala = 'grande' | 'piccola' | 'nessuna' | (vuoto: il picciolo senza ala disegnata);
  // forma = 'stretta' | 'appuntita' | 'ovale' | (vuoto: ovale media). La punta è a destra; l'origine è dove il picciolo tocca la lamina.
  AG.foglia = function (x, y, s, ala, c, forma, rot) {
    var d = line(-32, 5, -17, 0, 'sA w3') + line(-17, 0, 0, 0, 'sL2 w2'), lam, cc = (c || 'fL2') + ' sL2 w1';
    if (ala === 'grande') d += ell(-7, 0, 9, 7.4, 'fO sL2 w1');
    if (ala === 'piccola') d += ell(-6, 0, 5.2, 3.6, 'fO sL2 w1');
    if (forma === 'stretta') lam = ell(14, 0, 14, 5.4, cc) + line(0, 0, 26, 0, 'sW w1');
    else if (forma === 'appuntita') lam = path('M0,0 C6,-12 30,-13 46,0 C30,13 6,12 0,0Z', cc) + line(0, 0, 44, 0, 'sW w1') + line(10, 0, 22, -6, 'sW w1') + line(10, 0, 22, 6, 'sW w1') + line(24, 0, 34, -4, 'sW w1') + line(24, 0, 34, 4, 'sW w1');
    else if (forma === 'ovale') lam = ell(24, 0, 24, 14, cc) + line(0, 0, 46, 0, 'sW w1') + line(10, 0, 22, -8, 'sW w1') + line(10, 0, 22, 8, 'sW w1') + line(26, 0, 36, -7, 'sW w1') + line(26, 0, 36, 7, 'sW w1');
    else lam = ell(17, 0, 17, 9.5, cc) + line(0, 0, 32, 0, 'sW w1') + line(8, 0, 18, -6, 'sW w1') + line(8, 0, 18, 6, 'sW w1') + line(20, 0, 27, -4, 'sW w1') + line(20, 0, 27, 4, 'sW w1');
    return at(x, y, gs(rot, s, d + lam));
  };
  S.riconoscere_agrumi = {
    passi: 6, etichetta: 'Come si riconosce un agrume: la foglia è coriacea, lucida e profuma se strofinata; il picciolo ha un\'ala larga (arancio amaro, pompelmo), piccola (arancio dolce) o quasi assente (limone, mandarino); il mandarino ha foglie piccole e strette su rametti fitti; il limone foglie grandi e appuntite con germogli rossastri e boccioli violacei; il cedro foglie grandi e ovali e spine robuste; alla fine si mettono insieme tutti gli indizi.',
    svg: function () {
      var o = '', seed = 11, k = 0, i, px, py;
      var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      // passo 1: la foglia
      var vene = '', gh = '';
      [-52, -22, 8, 38].forEach(function (vx) { vene += line(vx, 0, vx + 24, -27, 'sW w1 o6') + line(vx, 0, vx + 24, 27, 'sW w1 o6'); });
      while (k < 16) { px = (rnd() * 2 - 1) * 66; py = (rnd() * 2 - 1) * 31; if (Math.abs(py) > 5 && px * px / 4900 + py * py / 1100 < 1) { gh += circ(N(px), N(py), 1.5, 'fY o8'); k++; } }
      var foglia1 = at(112, 106, '<g transform="rotate(-8)">' + ell(0, 0, 80, 40, 'fL2 sL2 w1') + line(-80, 0, 80, 0, 'sW w1') + line(-80, 0, -94, 0, 'sL2 w2') + vene + gh + path('M-58,-14 q18,-16 46,-18', 'sY w2 nf o8') + '</g>');
      var dito = at(148, 100, '<g transform="rotate(38)">' + rect(0, -5.5, 36, 11, 'fK o8', 5.5) + '</g>');
      var aroma = path('M138,92 q-6,-6 0,-12 q6,-6 0,-12', 'sO w2 nf') + path('M150,90 q-6,-6 0,-12 q6,-6 0,-12', 'sO w2 nf') + path('M162,92 q-6,-6 0,-12 q6,-6 0,-12', 'sO w2 nf');
      o += g('1', txt(180, 20, 'la foglia di un agrume', 'tb tm') + txt(180, 36, 'si riconosce già con le mani', 'ts tm') +
        rect(8, 44, 344, 118, 'fW sN w1', 10) + foglia1 + dito + gm('1', 'su', 0, -5, aroma) +
        circ(214, 64, 3, 'fO') + txt(222, 68, 'coriacea e lucida', 'tb') + txt(222, 80, 'consistenza di cuoio', 'ts') +
        circ(214, 96, 3, 'fO') + txt(222, 100, 'sempreverde', 'tb') + txt(222, 112, 'ha foglie tutto l\'anno', 'ts') +
        circ(214, 128, 3, 'fO') + txt(222, 132, 'ghiandole oleifere', 'tb') + txt(222, 144, 'strofinata, profuma', 'ts') +
        txt(180, 186, 'primo indizio: dura, lucida e profumata', 'tb tm') + txt(180, 202, 'poi si guarda il picciolo', 'ts tm'));
      // passo 2: il picciolo
      var cardA = function (i, ala, titolo, righe, etich) {
        var x0 = 8 + i * 116;
        return rect(x0, 44, 112, 122, 'fW sN w1', 10) + AG.foglia(x0 + 52, 96, 1.5, ala, 'fL2') + (etich ? txt(x0 + 42, 64, 'ala', 'ts tm') + line(x0 + 42, 68, x0 + 42, 82, 'sN w1') : '') +
          txt(x0 + 56, 134, titolo, 'tb tm') + ln(x0 + 56, 147, righe, 'ts tm', 11);
      };
      o += g('2', txt(180, 20, 'il picciolo: il carattere chiave', 'tb tm') + txt(180, 36, 'quanto è larga l\'ala sotto la lamina?', 'ts tm') +
        cardA(0, 'grande', 'ala larga', ['arancio amaro,', 'pompelmo'], true) + cardA(1, 'piccola', 'ala piccola', ['arancio dolce'], true) + cardA(2, 'nessuna', 'quasi senza ala', ['limone,', 'mandarino'], false) +
        txt(180, 190, 'il picciolo è il carattere chiave', 'tb tm') + txt(180, 206, 'guarda l\'ala, poi la forma della foglia e il profumo', 'ts tm'));
      // passo 3: il mandarino
      var P0 = [24, 142], P1 = [70, 128], P2 = [120, 112], P3 = [198, 92];
      var bez = function (t) { var u = 1 - t; return [u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0], u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]]; };
      var ramo = path('M24,142 C70,128 120,112 198,92', 'sA w2 nf');
      for (i = 0; i < 9; i++) {
        var pp = bez(0.1 + i * 0.1), dir = i % 2 ? 1 : -1;
        ramo += at(N(pp[0]), N(pp[1]), '<g transform="rotate(' + (dir > 0 ? 38 : -72) + ')">' + line(0, 0, 9, 0, 'sA w1') + ell(20, 0, 11, 4.4, 'fL2 sL2 w1') + line(10, 0, 30, 0, 'sW w1') + '</g>');
      }
      ramo += at(198, 92, '<g transform="rotate(-15)">' + ell(11, 0, 11, 4.4, 'fL2 sL2 w1') + line(0, 0, 21, 0, 'sW w1') + '</g>');
      o += g('3', txt(180, 20, 'il mandarino', 'tb tm') + txt(180, 36, 'foglie piccole e strette su rametti fitti', 'ts tm') +
        rect(8, 44, 206, 120, 'fW sN w1', 10) + ramo + txt(96, 66, 'rametti sottili e fitti', 'ts tm') + line(96, 70, 80, 104, 'sN w1 o6') +
        rect(222, 44, 130, 120, 'fW sN w1', 10) + ell(287, 104, 25, 14, 'nf sN w1 tratti') + ell(287, 104, 15, 5.6, 'fL2 sL2 w1') + line(272, 104, 302, 104, 'sW w1') +
        txt(287, 68, 'altri agrumi', 'ts tm') + line(287, 72, 287, 88, 'sN w1 o6') + txt(287, 140, 'mandarino:', 'tb tm') + txt(287, 153, 'più piccola e stretta', 'ts tm') +
        txt(180, 188, 'picciolo quasi senza ala', 'tb tm') + txt(180, 204, 'insieme: una chioma di foglie minute', 'ts tm'));
      // passo 4: il limone
      var fiorB = F.bocciolo(0, 0, 2.6, 'fS o8', 0);
      o += g('4', txt(180, 20, 'il limone', 'tb tm') + txt(180, 36, 'foglie appuntite, germogli rossastri, boccioli violacei', 'ts tm') +
        rect(8, 44, 216, 122, 'fW sN w1', 10) + AG.foglia(64, 106, 1.5, 'nessuna', 'fL2', 'appuntita', 0) +
        line(168, 134, 168, 92, 'sA w2') + fogliaTop(168, 126, 24, 'fK o7', -62) + fogliaTop(168, 112, 24, 'fK o7', 62) + fogliaTop(168, 98, 22, 'fK o7', 0) +
        txt(72, 140, 'foglie grandi', 'tb tm') + txt(72, 153, 'e appuntite', 'ts tm') + txt(168, 146, 'nuova vegetazione', 'ts tm') + txt(168, 159, 'rossastra', 'tb tm') +
        rect(232, 44, 120, 122, 'fW sN w1', 10) + line(250, 128, 336, 104, 'sA w2') + line(262, 112, 262, 125, 'sL2 w2') + line(290, 106, 290, 117, 'sL2 w2') + line(318, 98, 318, 109, 'sL2 w2') +
        at(262, 98, '<g transform="rotate(-8)">' + fiorB + '</g>') + at(290, 92, '<g transform="rotate(4)">' + fiorB + '</g>') + at(318, 84, '<g transform="rotate(12)">' + fiorB + '</g>') +
        txt(292, 144, 'boccioli violacei', 'tb tm') + txt(292, 157, 'quando ci sono', 'ts tm') +
        txt(180, 188, 'picciolo quasi senza ala', 'tb tm') + txt(180, 204, 'foglie più grandi di quelle del mandarino', 'ts tm'));
      // passo 5: il cedro
      var spina = function (x, y, rot) { return at(x, y, '<g transform="rotate(' + rot + ')">' + path('M-3,0 L0,-18 L3,0Z', 'fA sA w1') + '</g>'); };
      o += g('5', txt(180, 20, 'il cedro', 'tb tm') + txt(180, 36, 'foglie grandi e ovali, rami con spine robuste', 'ts tm') +
        rect(8, 44, 170, 122, 'fW sN w1', 10) + AG.foglia(62, 100, 1.5, '', 'fL2', 'ovale', 0) + txt(93, 142, 'foglie grandi', 'tb tm') + txt(93, 155, 'e ovali', 'ts tm') +
        rect(186, 44, 166, 122, 'fW sN w1', 10) + path('M196,140 C230,128 280,112 340,92', 'sA w3 nf') +
        spina(222, 132, -30) + spina(252, 122, 36) + spina(282, 110, -28) + spina(312, 100, 34) + line(234, 127, 238, 116, 'sA w1') + ell(240, 111, 13, 6.5, 'fL2 sL2 w1', -30) + line(298, 105, 301, 92, 'sA w1') + ell(303, 87, 13, 6.5, 'fL2 sL2 w1', -30) +
        txt(269, 150, 'spine robuste', 'tb tm') + txt(269, 161, 'sul ramo', 'ts tm') +
        txt(180, 188, 'con il cedro si guarda anche il ramo', 'tb tm') + txt(180, 204, 'non solo la foglia', 'ts tm'));
      // passo 6: tutti gli indizi insieme
      var riga = function (i, ala, forma, nome, indizio, c) {
        var y0 = 33 + i * 31;
        return rect(8, y0, 344, 28, 'fW sN w1', 8) + AG.foglia(40, y0 + 14, 0.5, ala, c || 'fL2', forma, 0) + txt(70, y0 + 12, nome, 'tb') + txt(70, y0 + 23, indizio, 'ts');
      };
      o += g('6', txt(180, 20, 'mettere insieme gli indizi', 'tb tm') +
        riga(0, 'grande', '', 'arancio amaro e pompelmo', 'ala del picciolo grande e larga') +
        riga(1, 'piccola', '', 'arancio dolce', 'ala del picciolo piccola') +
        riga(2, 'nessuna', 'appuntita', 'limone', 'quasi senza ala, foglie appuntite, germogli rossastri') +
        riga(3, 'nessuna', 'stretta', 'mandarino', 'quasi senza ala, foglie strette, rametti fitti') +
        riga(4, '', 'ovale', 'cedro', 'foglie grandi e ovali, rami con spine robuste') +
        txt(180, 205, 'nessun carattere basta da solo', 'tb tm') + txt(180, 217, 'fiori e frutti, quando ci sono, tolgono quasi ogni dubbio', 'ts tm'));
      return svg(o, S.riconoscere_agrumi.etichetta);
    }
  };


  // ================================================================ riconoscere le orticole
  var OR = {};
  // trattini (peli) intorno a un'ellisse ruotata: centro, raggi, rotazione in gradi, numero e lunghezza
  OR.peli = function (cx, cy, rx, ry, rot, n, lung) {
    var s = '', i, a, ca = Math.cos(rot * Math.PI / 180), sa = Math.sin(rot * Math.PI / 180), x1, y1, x2, y2, l = lung || 2.8;
    for (i = 0; i < n; i++) {
      a = i * 2 * Math.PI / n;
      x1 = rx * Math.cos(a); y1 = ry * Math.sin(a); x2 = (rx + l) * Math.cos(a); y2 = (ry + l) * Math.sin(a);
      s += line(N(cx + x1 * ca - y1 * sa), N(cy + x1 * sa + y1 * ca), N(cx + x2 * ca - y2 * sa), N(cy + x2 * sa + y2 * ca), 'sN w1');
    }
    return s;
  };
  // foglia composta (pomodoro, patata) verso l'alto; peli = con i peli
  OR.composta = function (x, y, s, c, peli) {
    var d = line(0, 0, 0, -44, 'sL2 w2');
    [[-11, 9], [-22, 8.2], [-32, 7]].forEach(function (p) {
      var cx = p[1] * 0.9, rx = p[1] * 0.95;
      d += ell(N(-cx), p[0], N(rx), 4.3, (c || 'fL3') + ' sL2 w1', -28) + ell(N(cx), p[0], N(rx), 4.3, (c || 'fL3') + ' sL2 w1', 28);
      if (peli) d += OR.peli(N(-cx), p[0], N(rx), 4.3, -28, 14) + OR.peli(N(cx), p[0], N(rx), 4.3, 28, 14);
    });
    d += ell(0, -47, 4.8, 8.4, (c || 'fL3') + ' sL2 w1');
    if (peli) d += OR.peli(0, -47, 4.8, 8.4, 0, 10);
    return at(x, y, gs(0, s, d));
  };
  // foglia grande e intera, lanuginosa (melanzana)
  OR.melanzana = function (x, y, s) {
    var d = ell(0, 0, 27, 17, 'fL3 sL2 w1') + line(-26, 0, 26, 0, 'sW w1') + line(-12, 0, -2, -11, 'sW w1') + line(-12, 0, -2, 11, 'sW w1') + line(4, 0, 14, -9, 'sW w1') + line(4, 0, 14, 9, 'sW w1') + OR.peli(0, 0, 27, 17, 0, 34, 3);
    return at(x, y, '<g transform="rotate(-8)">' + gs(0, s, d) + '</g>');
  };
  // foglia intera, liscia e lucida (peperone)
  OR.peperone = function (x, y, s) {
    var d = path('M-24,0 C-16,-15 10,-16 28,0 C10,16 -16,15 -24,0Z', 'fL2 sL2 w1') + line(-24, 0, 26, 0, 'sW w1') + line(-8, 0, 2, -9, 'sW w1') + line(-8, 0, 2, 9, 'sW w1') + line(8, 0, 16, -6, 'sW w1') + line(8, 0, 16, 6, 'sW w1') +
      path('M-12,-9 q10,-5 24,-3', 'sY w2 nf') + path('M-8,8 q8,3 18,1', 'sY w1 nf o8');
    return at(x, y, '<g transform="rotate(-8)">' + gs(0, s, d) + '</g>');
  };
  // foglia grande e ruvida di cucurbitacea (zucchina, melone, cetriolo)
  OR.zucca = function (x, y, s) {
    var d = path('M0,0 C-26,-2 -36,-24 -24,-37 C-16,-46 -5,-39 0,-45 C5,-39 16,-46 24,-37 C36,-24 26,-2 0,0Z', 'fL3 sL2 w1') + line(0, 0, 0, -38, 'sW w1') + line(0, -6, -20, -28, 'sW w1') + line(0, -6, 20, -28, 'sW w1') + line(0, -4, -26, -12, 'sW w1') + line(0, -4, 26, -12, 'sW w1');
    [[-14, -12], [10, -14], [-8, -26], [14, -30], [-20, -20], [22, -18], [0, -20], [-4, -36], [6, -6], [-12, -4], [-18, -30], [18, -8]].forEach(function (p) { d += circ(p[0], p[1], 1.1, 'fN o6'); });
    return at(x, y, gs(0, s, d));
  };
  // foglia di anguria: profondamente lobata
  OR.anguria = function (x, y, s) {
    var d = path('M0,0 L-12,-6 L-26,-4 L-17,-13 L-30,-19 L-14,-23 L-20,-36 L-6,-29 L0,-46 L6,-29 L20,-36 L14,-23 L30,-19 L17,-13 L26,-4 L12,-6Z', 'fL3 sL2 w1') +
      line(0, 0, 0, -42, 'sW w1') + line(0, -4, -22, -6, 'sW w1') + line(0, -4, 22, -6, 'sW w1') + line(0, -12, -24, -18, 'sW w1') + line(0, -12, 24, -18, 'sW w1') + line(0, -22, -14, -32, 'sW w1') + line(0, -22, 14, -32, 'sW w1');
    return at(x, y, gs(0, s, d));
  };
  // foglia di cavolo: larga, spessa e cerosa, grigio-azzurra
  OR.cavolo = function (x, y, s) {
    var d = path('M0,0 C-30,-6 -38,-40 -20,-52 C-6,-60 6,-60 20,-52 C38,-40 30,-6 0,0Z', 'fT sL2 w1') + line(0, 0, 0, -52, 'sW w3') + line(0, -10, -18, -26, 'sW w2') + line(0, -10, 18, -26, 'sW w2') + line(0, -26, -14, -40, 'sW w2') + line(0, -26, 14, -40, 'sW w2') +
      path('M-24,-14 q4,-10 12,-14', 'sW w2 nf o6') + path('M24,-14 q-4,-10 -12,-14', 'sW w2 nf o6');
    return at(x, y, gs(0, s, d));
  };
  // la cipolla: bulbo e foglie cave e tubolari, con la sezione di una foglia
  OR.cipolla = function (x, y, s) {
    var d = rect(-12, -66, 7, 52, 'fL3 sL2 w1', 3.5) + rect(-3, -76, 7, 62, 'fL3 sL2 w1', 3.5) + rect(6, -62, 7, 48, 'fL3 sL2 w1', 3.5) + ell(0, -6, 17, 14, 'fO o8 sA w1') + path('M-6,6 q0,6 -4,10 M0,8 q0,7 0,12 M6,6 q0,6 4,10', 'sA w1 nf');
    return at(x, y, gs(0, s, d));
  };
  // la fava: foglia composta e fusto quadrangolare (sezione a quadrato)
  OR.fava = function (x, y, s) {
    var d = line(0, 0, 0, -50, 'sL2 w2') + ell(-10, -14, 11, 6.5, 'fL4 sL2 w1', -30) + ell(10, -14, 11, 6.5, 'fL4 sL2 w1', 30) + ell(-10, -30, 11, 6.5, 'fL4 sL2 w1', -30) + ell(10, -30, 11, 6.5, 'fL4 sL2 w1', 30) + ell(0, -52, 6, 9, 'fL4 sL2 w1');
    return at(x, y, gs(0, s, d));
  };
  S.riconoscere_orticole = {
    passi: 5, etichetta: 'Come si riconoscono le orticole: prima la famiglia (solanacee, cucurbitacee, crucifere, poi cipolla e fava), poi la foglia: pomodoro con foglia composta, pelosa e odorosa, patata composta più liscia, melanzana grande, intera e lanuginosa, peperone intera, liscia e lucida; cucurbitacee con foglie grandi e ruvide e anguria lobata; cavoli con foglie spesse, cerose e grigio-azzurre, cipolla con foglie cave e tubolari, fava con fusto quadrangolare; infine radici, tuberi, bulbi e cotiledoni delle piantine.',
    svg: function () {
      var o = '', i;
      // passo 1: le famiglie
      var cardF = function (i, icona, nome, righe) {
        var x0 = 8 + i * 116;
        return rect(x0, 44, 112, 104, 'fW sN w1', 10) + at(x0 + 56, 82, icona) + txt(x0 + 56, 120, nome, 'tb tm') + ln(x0 + 56, 133, righe, 'ts tm', 11);
      };
      var pomodoro = circ(0, 2, 17, 'fK') + ell(-5, -13, 6, 2.6, 'fL3 sL2 w1', -20) + ell(5, -13, 6, 2.6, 'fL3 sL2 w1', 20) + line(0, -14, 0, -20, 'sL2 w2') + path('M-9,-4 q3,-5 8,-6', 'sW w2 nf o6');
      var zucchina = ell(0, 0, 32, 11.5, 'fL2 sL2 w1', -20) + path('M-26,5 q24,-8 48,-22', 'sW w2 nf o6') + path('M-22,10 q24,-8 46,-22', 'sW w1 nf o6') + ell(27, -12, 4, 3, 'fL3 sL2 w1', -20) + line(30, -14, 35, -20, 'sL2 w2');
      var cavolo = circ(0, 0, 19, 'fT sL2 w1') + path('M-14,4 C-8,-12 8,-12 14,4', 'sW w2 nf') + path('M-9,-5 C-4,-14 4,-14 9,-5', 'sW w2 nf') + line(0, 19, 0, 26, 'sA w2');
      o += g('1', txt(180, 20, 'nell\'orto: prima la famiglia', 'tb tm') + txt(180, 36, 'poi la specie, dalla foglia', 'ts tm') +
        cardF(0, pomodoro, 'solanacee', ['pomodoro, patata,', 'melanzana, peperone']) + cardF(1, zucchina, 'cucurbitacee', ['zucchina, anguria,', 'melone, cetriolo']) + cardF(2, cavolo, 'crucifere', ['cavoli,', 'broccolo']) +
        rect(8, 154, 344, 22, 'fW sN w1', 11) + txt(180, 169, 'poi cipolla e fava, ognuna con i suoi caratteri', 'ts tm') +
        txt(180, 196, 'prima la famiglia, poi la specie', 'tb tm') + txt(180, 212, 'la foglia dice già molto', 'ts tm'));
      // passo 2: le solanacee
      var cardS = function (i, icona, nome, righe) {
        var x0 = 8 + i * 87;
        return rect(x0, 44, 82, 122, 'fW sN w1', 10) + icona.replace(/__X__/g, x0 + 41) + txt(x0 + 41, 134, nome, 'tb tm') + ln(x0 + 41, 147, righe, 'ts tm', 11);
      };
      var odore = path('M22,-40 q-4,-5 0,-10 q4,-5 0,-10', 'sO w2 nf') + path('M30,-36 q-4,-5 0,-10 q4,-5 0,-10', 'sO w2 nf');
      o += g('2', txt(180, 20, 'le solanacee: quattro foglie diverse', 'tb tm') + txt(180, 36, 'composta o intera, pelosa o liscia', 'ts tm') +
        cardS(0, OR.composta(8 + 41, 116, 1.0, 'fL3', true) + at(8 + 41, 116, odore), 'pomodoro', ['composta,', 'pelosa, odorosa']) +
        cardS(1, OR.composta(95 + 41, 116, 1.0, 'fL3', false), 'patata', ['composta,', 'più liscia']) +
        cardS(2, OR.melanzana(182 + 41, 90, 1.15), 'melanzana', ['grande, intera,', 'lanuginosa']) +
        cardS(3, OR.peperone(269 + 41, 90, 1.25), 'peperone', ['intera, liscia', 'e lucida']) +
        txt(180, 190, 'prima composta o intera, poi pelosa o liscia', 'tb tm') + txt(180, 206, 'pomodoro e patata composte; melanzana e peperone intere', 'ts tm'));
      // passo 3: le cucurbitacee
      var tendril = path('M0,0 c8,-8 18,0 12,8 c-6,6 -14,-2 -8,-6', 'sL2 w2 nf');
      o += g('3', txt(180, 20, 'le cucurbitacee: grandi e ruvide', 'tb tm') + txt(180, 36, 'zucchina, anguria, melone e cetriolo', 'ts tm') +
        rect(8, 44, 176, 122, 'fW sN w1', 10) + path('M16,142 C60,136 110,148 176,140', 'sA w2 nf') + line(70, 112, 70, 139, 'sL2 w2') + OR.zucca(70, 112, 1.15) +
        at(128, 120, '<g transform="scale(1.4)">' + tendril + '</g>') + line(112, 140, 128, 124, 'sL2 w1') + txt(150, 92, 'viticci', 'ts tm') + line(142, 96, 140, 112, 'sN w1 o6') +
        txt(96, 160, 'foglia grande e ruvida', 'tb tm') +
        rect(192, 44, 160, 122, 'fW sN w1', 10) + line(272, 112, 272, 130, 'sL2 w2') + OR.anguria(272, 112, 1.2) + txt(272, 142, 'anguria:', 'tb tm') + txt(272, 155, 'profondamente lobata', 'ts tm') +
        txt(180, 190, 'portamento strisciante o con viticci', 'tb tm') + txt(180, 206, 'la foglia ruvida e grande è il segno comune', 'ts tm'));
      // passo 4: crucifere, cipolla, fava
      var cardC = function (i, icona, nome, righe) {
        var x0 = 8 + i * 116;
        return rect(x0, 44, 112, 122, 'fW sN w1', 10) + icona.replace(/__X__/g, x0 + 56) + txt(x0 + 56, 124, nome, 'tb tm') + ln(x0 + 56, 137, righe, 'ts tm', 11);
      };
      var sezCipolla = at(8 + 116 + 86, 66, circ(0, 0, 9, 'fL3 sL2 w1') + circ(0, 0, 4.6, 'fW sL2 w1') + txt(0, 20, 'cava', 'ts tm'));
      var sezFava = at(8 + 232 + 86, 66, rect(-7, -7, 14, 14, 'fL3 sL2 w1', 1) + txt(0, 20, 'fusto', 'ts tm'));
      o += g('4', txt(180, 20, 'cavoli, cipolla e fava', 'tb tm') + txt(180, 36, 'tre foglie facili da riconoscere', 'ts tm') +
        cardC(0, OR.cavolo(8 + 56, 106, 0.85), 'crucifere', ['spesse e cerose,', 'grigio-azzurre']) +
        cardC(1, OR.cipolla(124 + 44, 100, 0.7), 'cipolla', ['foglie cave', 'e tubolari']) + sezCipolla +
        cardC(2, OR.fava(240 + 40, 108, 0.95), 'fava', ['foglie composte', 'grigio-verdi']) + sezFava +
        txt(180, 190, 'cavoli e broccolo: foglie spesse e cerose', 'tb tm') + txt(180, 206, 'la fava ha anche il fusto quadrangolare', 'ts tm'));
      // passo 5: sotto terra e la piantina
      var suolo = rect(14, 100, 204, 62, 'fA o3') + line(14, 100, 218, 100, 'sA w2');
      var patata = at(52, 126, ell(0, 0, 17, 11, 'fY o8 sA w1', -10) + circ(-6, -2, 1.3, 'fA') + circ(6, 3, 1.3, 'fA') + circ(-1, 5, 1.3, 'fA')) + line(52, 100, 52, 114, 'sL2 w1') + OR.composta(52, 100, 0.5, 'fL3', false);
      var cipolla = at(116, 122, ell(0, 0, 13, 15, 'fO o8 sA w1') + path('M-6,13 q0,6 -4,10 M0,14 q0,7 0,12 M6,13 q0,6 4,10', 'sA w1 nf')) + rect(112, 62, 5, 40, 'fL3 sL2 w1', 2.5) + rect(119, 70, 5, 32, 'fL3 sL2 w1', 2.5);
      var finocchio = at(180, 112, ell(0, 0, 14, 12, 'fL4 o8 sL2 w1') + path('M-6,10 q0,6 -3,9 M0,11 q0,7 0,11 M6,10 q0,6 3,9', 'sA w1 nf')) + path('M180,100 C176,86 172,76 168,66 M180,100 C180,84 182,74 184,62 M180,100 C184,88 190,78 196,70', 'sL2 w1 nf') + path('M168,66 l-3,-5 M168,66 l3,-5 M184,62 l-3,-5 M184,62 l3,-5 M196,70 l-3,-5 M196,70 l3,-5', 'sL2 w1 nf');
      o += g('5', txt(180, 20, 'radici, tuberi e bulbi', 'tb tm') + txt(180, 36, 'e le prime foglie della piantina', 'ts tm') +
        rect(8, 44, 216, 122, 'fW sN w1', 10) + suolo + patata + cipolla + finocchio +
        txt(52, 154, 'patata', 'tb tm') + txt(116, 154, 'cipolla', 'tb tm') + txt(180, 154, 'finocchio', 'tb tm') +
        rect(232, 44, 120, 122, 'fW sN w1', 10) + rect(238, 136, 108, 24, 'fA o3') + line(238, 136, 346, 136, 'sA w2') + line(292, 136, 292, 102, 'sL2 w2') +
        ell(278, 104, 11, 5, 'fL4 sL2 w1', -14) + ell(306, 104, 11, 5, 'fL4 sL2 w1', 14) + F.dentata(292, 100, 24, 5, 'fL3', -66, 7) + F.dentata(292, 100, 24, 5, 'fL3', -114, 7) +
        txt(292, 60, 'prime foglie vere', 'ts tm') + line(292, 64, 292, 72, 'sN w1 o6') + txt(262, 124, 'cotiledoni', 'ts tm') + line(268, 114, 272, 108, 'sN w1 o6') +
        txt(180, 190, 'nei vivai guarda il cartellino', 'tb tm') + txt(180, 206, 'oppure aspetta le prime foglie vere', 'ts tm'));
      return svg(o, S.riconoscere_orticole.etichetta);
    }
  };


  // ================================================================ riconoscere i fruttiferi
  var FR = {};
  // foglia di drupacea: picciolo con due piccole ghiandole e lamina dentellata; verso destra, il picciolo comincia in (x, y)
  FR.drupacea = function (x, y, L, hh, c, rot, n) {
    return at(x, y, '<g transform="rotate(' + (rot || 0) + ')">' + line(0, 0, 11, 0, 'sL2 w2') + F.dentata(11, 0, L, hh, c || 'fL3', 0, n || 9) + circ(7.5, -2.6, 2, 'fO') + circ(7.5, 2.6, 2, 'fO') + '</g>');
  };
  // un frutto a nocciolo tagliato (pesca): polpa, nocciolo e seme
  FR.pesca = function (x, y, s) {
    return at(x, y, gs(0, s, circ(0, 0, 24, 'fO sA w1') + path('M0,-24 C-6,-12 -6,12 0,24', 'sA w1 nf o6') + ell(0, 2, 9, 12, 'fA sA w1') + ell(0, 2, 3.4, 6, 'fW o8')));
  };
  FR.mela = function (x, y, s) {
    return at(x, y, gs(0, s, path('M0,-12 C-6,-20 -26,-18 -26,2 C-26,20 -12,28 0,23 C12,28 26,20 26,2 C26,-18 6,-20 0,-12Z', 'fK sA w1') + line(0, -12, 2, -22, 'sA w2') + ell(8, -20, 7, 3.2, 'fL3 sL2 w1', -25)));
  };
  FR.pera = function (x, y, s) {
    return at(x, y, gs(0, s, path('M0,-26 C7,-26 9,-14 13,-6 C23,6 21,26 0,26 C-21,26 -23,6 -13,-6 C-9,-14 -7,-26 0,-26Z', 'fL sL2 w1') + line(0, -26, 1, -34, 'sA w2') + ell(7, -32, 6, 2.8, 'fL3 sL2 w1', -25)));
  };
  // foglia vista da sotto, coperta di peli corti (melo, kiwi): rx, ry = raggi della lamina
  FR.pelosa = function (x, y, rx, ry, c, n) {
    var d = ell(0, 0, rx, ry, (c || 'fL4') + ' sL2 w1') + line(-rx + 2, 0, rx - 2, 0, 'sW w1') + line(-rx * 0.4, 0, rx * 0.1, -ry * 0.7, 'sW w1') + line(-rx * 0.4, 0, rx * 0.1, ry * 0.7, 'sW w1') + line(rx * 0.1, 0, rx * 0.55, -ry * 0.55, 'sW w1') + line(rx * 0.1, 0, rx * 0.55, ry * 0.55, 'sW w1') + OR.peli(0, 0, rx, ry, 0, n || 40, 3);
    var seed = 5, i, px, py, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (i = 0; i < 22; i++) { px = (rnd() * 2 - 1) * rx * 0.8; py = (rnd() * 2 - 1) * ry * 0.8; if (px * px / (rx * rx * 0.64) + py * py / (ry * ry * 0.64) < 1) d += line(N(px), N(py), N(px + 2.4), N(py - 1.6), 'sN w1 o6'); }
    return at(x, y, d);
  };
  S.riconoscere_fruttiferi = {
    passi: 5, etichetta: 'Come si riconoscono i fruttiferi: drupacee (frutti a nocciolo: pesco, albicocco, susino, ciliegio, mandorlo) con foglie dentellate e ghiandole sul picciolo, pesco e mandorlo con foglie lunghe e strette; pomacee (melo con la pagina inferiore pelosa, pero con foglie lucide e glabre e picciolo lungo); fico con foglie grandi, ruvide, lobate e lattice bianco, melograno con foglie piccole, lucide e opposte, kiwi liana con foglie tonde e pelose sotto; infine la tabella degli indizi.',
    svg: function () {
      var o = '', i;
      // passo 1: due gruppi
      var cardG = function (i, icona, nome, righe) {
        var x0 = 8 + i * 116;
        return rect(x0, 44, 112, 120, 'fW sN w1', 10) + icona + txt(x0 + 56, 122, nome, 'tb tm') + ln(x0 + 56, 135, righe, 'ts tm', 11);
      };
      var altri = F.fico(240 + 24, 100, 0.8, 'fL3', 0) + at(240 + 58, 86, ell(0, 0, 8, 4, 'fL2 sL2 w1', -35) + ell(0, 11, 8, 4, 'fL2 sL2 w1', 35)) + FR.pelosa(240 + 90, 88, 11, 10, 'fL4', 22);
      o += g('1', txt(180, 20, 'due grandi gruppi di alberi da frutto', 'tb tm') + txt(180, 36, 'drupacee (frutti a nocciolo) e pomacee', 'ts tm') +
        cardG(0, FR.pesca(8 + 56, 87, 0.9) + txt(8 + 56, 58, 'nocciolo', 'ts tm') + line(8 + 56, 61, 8 + 56, 79, 'sN w1 o6'), 'drupacee', ['pesco, albicocco,', 'susino, ciliegio,', 'mandorlo']) +
        cardG(1, FR.mela(124 + 36, 84, 0.85) + FR.pera(124 + 78, 86, 0.85), 'pomacee', ['melo,', 'pero']) +
        cardG(2, altri, 'altri frutti', ['fico, melograno,', 'kiwi']) +
        txt(180, 188, 'poi fico, melograno e kiwi', 'tb tm') + txt(180, 204, 'ognuno ha una foglia tutta sua', 'ts tm'));
      // passo 2: le drupacee
      var trave = rect(240, 118, 28, 40, 'fA', 3) + [126, 134, 142, 150].map(function (yy) { return line(240, yy, 268, yy, 'sN w1'); }).join('');
      o += g('2', txt(180, 20, 'drupacee: foglie dentellate', 'tb tm') + txt(180, 36, 'semplici, con piccole ghiandole sul picciolo', 'ts tm') +
        rect(8, 44, 214, 122, 'fW sN w1', 10) + FR.drupacea(18, 82, 76, 8, 'fL3', 0, 11) + FR.drupacea(18, 134, 50, 17, 'fL3', 0, 9) +
        txt(42, 62, 'ghiandole', 'ts tm') + line(30, 66, 26, 78, 'sN w1 o6') +
        txt(118, 76, 'pesco, mandorlo', 'tb') + txt(118, 88, 'foglie lunghe', 'ts') + txt(118, 99, 'e strette', 'ts') +
        txt(118, 128, 'altre drupacee', 'tb') + txt(118, 140, 'foglie dentellate', 'ts') +
        rect(230, 44, 122, 58, 'fW sN w1', 10) + line(240, 90, 288, 64, 'sA w3') + F.fioreSessile(256, 81, 7) + F.fioreSessile(276, 70, 7) +
        txt(296, 66, 'pesco', 'tb') + txt(296, 77, 'fiore rosa', 'ts') + txt(296, 87, 'attaccato', 'ts') + txt(296, 97, 'al ramo', 'ts') +
        rect(230, 108, 122, 58, 'fW sN w1', 10) + trave + txt(278, 130, 'ciliegio', 'tb') + txt(278, 142, 'corteccia', 'ts') + txt(278, 153, 'ad anelli', 'ts') +
        txt(180, 190, 'pesco e mandorlo: foglie lunghe e strette', 'tb tm') + txt(180, 206, 'per le altre si guardano fiore e corteccia', 'ts tm'));
      // passo 3: le pomacee
      o += g('3', txt(180, 20, 'le pomacee: melo e pero', 'tb tm') + txt(180, 36, 'foglie ovali, ma diverse sotto e nel picciolo', 'ts tm') +
        rect(8, 44, 170, 122, 'fW sN w1', 10) + FR.pelosa(93, 88, 44, 27, 'fL4', 56) + txt(93, 134, 'melo', 'tb tm') + txt(93, 147, 'pagina inferiore', 'ts tm') + txt(93, 158, 'pelosa', 'ts tm') +
        rect(182, 44, 170, 122, 'fW sN w1', 10) + line(222, 94, 190, 104, 'sL2 w2') + at(268, 86, '<g transform="rotate(-6)">' + ell(0, 0, 44, 26, 'fL2 sL2 w1') + line(-44, 0, 44, 0, 'sW w1') + line(-22, 0, -4, -17, 'sW w1') + line(-22, 0, -4, 17, 'sW w1') + line(6, 0, 24, -14, 'sW w1') + line(6, 0, 24, 14, 'sW w1') + path('M-28,-12 q14,-12 40,-14', 'sY w2 nf o8') + path('M-22,12 q12,6 30,4', 'sY w1 nf o6') + '</g>') +
        txt(267, 134, 'pero', 'tb tm') + txt(267, 147, 'lucida e glabra,', 'ts tm') + txt(267, 158, 'picciolo lungo', 'ts tm') +
        txt(180, 190, 'melo: sotto pelosa. pero: lucida e glabra', 'tb tm') + txt(180, 206, 'glabra vuol dire senza peli', 'ts tm'));
      // passo 4: fico, melograno, kiwi
      var cardH = function (i, icona, nome, righe) {
        var x0 = 8 + i * 116;
        return rect(x0, 44, 112, 122, 'fW sN w1', 10) + icona + txt(x0 + 56, 120, nome, 'tb tm') + ln(x0 + 56, 133, righe, 'ts tm', 11);
      };
      var fico = F.fico(8 + 56, 88, 1.35, 'fL3', 0) + line(8 + 56, 88, 8 + 56, 95, 'sL2 w2') + goccia(8 + 56, 99, 'fW sN w1');
      var nodo = function (px, py) { return at(px, py, '<g transform="rotate(-24)">' + ell(10, -6, 10, 4.4, 'fL2 sL2 w1', -30) + ell(10, 6, 10, 4.4, 'fL2 sL2 w1', 30) + path('M3,-8 q6,-3 12,-3', 'sY w1 nf o8') + '</g>'); };
      var melograno = line(124 + 16, 100, 124 + 100, 66, 'sA w2') + nodo(124 + 24, 94) + nodo(124 + 52, 83) + nodo(124 + 80, 72);
      var liana = path('M0,0 c9,-4 9,-11 0,-14 c-9,-3 -9,-10 0,-13 c9,-3 9,-10 0,-13 c-9,-3 -9,-10 0,-13', 'sA w2 nf');
      var kiwi = FR.pelosa(240 + 38, 84, 24, 22, 'fL4', 36) + line(240 + 38, 106, 240 + 38, 108, 'sA w1') + line(240 + 88, 112, 240 + 88, 50, 'sA w3') + at(240 + 88, 110, liana);
      o += g('4', txt(180, 20, 'fico, melograno e kiwi', 'tb tm') + txt(180, 36, 'ognuno ha una foglia tutta sua', 'ts tm') +
        cardH(0, fico, 'fico', ['grande, ruvida,', 'lobata, con lattice', 'bianco']) + cardH(1, melograno, 'melograno', ['piccole, lucide,', 'opposte']) + cardH(2, kiwi, 'kiwi', ['tonda, pelosa sotto,', 'è una liana']) +
        txt(180, 190, 'foglia lobata e lattice bianco: è il fico', 'tb tm') + txt(180, 206, 'il lattice esce da foglie, rami e frutti', 'ts tm'));
      // passo 5: la tabella degli indizi
      var riga = function (i, icona, clue, nome) {
        var y0 = 28 + i * 29;
        return rect(8, y0, 344, 26, 'fW sN w1', 8) + icona(y0 + 13) + txt(58, y0 + 16, clue, 'ts') + txt(342, y0 + 16, nome, 'tb te');
      };
      var iDent = function (yy) { return FR.drupacea(12, yy, 24, 6, 'fL3', 0, 7); };
      var iMelo = function (yy) { return FR.pelosa(32, yy, 14, 8, 'fL4', 18); };
      var iPero = function (yy) { return line(14, yy + 3, 22, yy, 'sL2 w2') + at(36, yy, ell(0, 0, 14, 8, 'fL2 sL2 w1') + path('M-6,-3 q5,-3 11,-3', 'sY w1 nf o8')); };
      var iFico = function (yy) { return F.fico(32, yy + 9, 0.5, 'fL3', 0); };
      var iMelog = function (yy) { return at(32, yy, ell(-6, -5, 8, 3.4, 'fL2 sL2 w1', -30) + ell(-6, 5, 8, 3.4, 'fL2 sL2 w1', 30) + ell(10, -5, 8, 3.4, 'fL2 sL2 w1', -30) + ell(10, 5, 8, 3.4, 'fL2 sL2 w1', 30)); };
      var iKiwi = function (yy) { return FR.pelosa(32, yy, 11, 10, 'fL4', 20); };
      o += g('5', txt(180, 16, 'dalla foglia alla pianta', 'tb tm') +
        riga(0, iDent, 'dentellata, ghiandole sul picciolo', 'drupacea') +
        riga(1, iMelo, 'ovale, pagina inferiore pelosa', 'melo') +
        riga(2, iPero, 'ovale, lucida e glabra, picciolo lungo', 'pero') +
        riga(3, iFico, 'grande, ruvida, lobata, con lattice bianco', 'fico') +
        riga(4, iMelog, 'piccola, lucida, opposta', 'melograno') +
        riga(5, iKiwi, 'tonda, pelosa sotto, su una liana', 'kiwi') +
        txt(180, 213, 'poi si controllano picciolo, fiore, frutto e corteccia', 'ts tm'));
      return svg(o, S.riconoscere_fruttiferi.etichetta);
    }
  };

  // ================================================================ mais, soia e banano
  S.mais_soia_banano = {
    passi: 5, etichetta: 'Il mais è una graminacea annuale alta 1,5-3 metri con foglie lunghe a nastro, alterne, con la nervatura centrale chiara e il margine ondulato; ha il pennacchio maschile in cima, la spiga femminile con le sete sul lato del fusto e radici fascicolate con radici aeree alla base; la soia è una leguminosa estiva con foglie di tre foglioline ovali e pelose, fiori piccoli bianchi o viola e baccelli pelosi con 2-3 semi; il banano è una grande erba con uno pseudofusto di guaine, foglie enormi che si lacerano col vento, infiorescenza pendula con brattee viola e polloni; il mais ha elateridi e nottue alla nascita, piralide, afidi, ruggine ed elmintosporiosi alla levata, diabrotica e ferretti alle radici',
    svg: function () {
      var o = '';
      var P3 = function (i, inner) { return rect(8 + i * 118, 46, 108, 116, 'fW sN w1', 10) + inner; };
      var fMais = function (lato, y, lung, c) {
        var x0 = 100, xe = x0 + lato * lung;
        return path('M' + x0 + ',' + y + ' C' + N(x0 + lato * 28) + ',' + (y - 28) + ' ' + N(x0 + lato * lung * 0.62) + ',' + (y - 36) + ' ' + xe + ',' + (y - 14) + ' C' + N(x0 + lato * lung * 0.62) + ',' + (y - 24) + ' ' + N(x0 + lato * 28) + ',' + (y - 10) + ' ' + x0 + ',' + (y + 4) + 'Z', c || 'fL3 sL2 w1') +
          path('M' + x0 + ',' + (y - 2) + ' C' + N(x0 + lato * 28) + ',' + (y - 19) + ' ' + N(x0 + lato * lung * 0.62) + ',' + (y - 30) + ' ' + N(xe - lato * 6) + ',' + (y - 15), 'nf sY w1');
      };
      o += g('1', txt(180, 20, 'mais: la foglia a nastro', 'tb tm') + txt(180, 36, 'graminacea annuale alta 1,5-3 m, con un fusto unico', 'ts tm') +
        line(100, 172, 100, 60, 'sL2 w4') + fMais(-1, 156, 80) + fMais(1, 134, 84) + fMais(-1, 112, 74) + fMais(1, 92, 66) + fMais(-1, 76, 50) +
        circ(262, 112, 48, 'fW sN w2') + path('M222,86 Q230,80 238,86 T254,86 T270,86 T286,86 T302,86 L302,138 Q294,144 286,138 T270,138 T254,138 T238,138 T222,138Z', 'fL3 sL2 w1') + line(222, 112, 302, 112, 'sY w3') +
        line(150, 124, 218, 106, 'sN w1 tratti') + txt(100, 190, 'foglie alterne a nastro', 'ts tm') + txt(262, 176, 'nervatura centrale chiara', 'tb tm') + txt(262, 190, 'margine ondulato', 'ts tm') +
        txt(180, 210, 'la nervatura sostiene la foglia e aiuta la fotosintesi', 'ts tm'));
      o += g('2', txt(180, 20, 'mais: fiori, spiga e radici', 'tb tm') + txt(180, 36, 'fusto a culmo pieno, con nodi', 'ts tm') +
        rect(0, 162, 360, 58, 'fA o3') + line(100, 162, 100, 62, 'sL2 w4') + fMais(-1, 140, 60) + fMais(1, 118, 62) +
        path('M100,62 C92,46 84,44 78,48 M100,62 C100,46 100,42 100,38 M100,62 C108,46 116,44 122,48', 'nf sA w2') + [[80, 50], [92, 46], [100, 42], [108, 46], [120, 50]].map(function (p) { return circ(p[0], p[1], 1.6, 'fY'); }).join('') +
        ell(116, 112, 9, 20, 'fL4 sL2 w1', -14) + path('M120,92 C128,84 134,80 140,74 M122,94 C132,90 140,88 146,84 M118,92 C122,82 124,76 126,70', 'nf sY w1') +
        path('M100,150 L86,166 M100,152 L114,166', 'nf sA w2') + path('M100,166 C92,176 82,184 74,196 M100,166 C100,180 100,190 100,200 M100,166 C108,176 118,184 126,196', 'nf sA w2') +
        txt(190, 54, 'pennacchio maschile', 'tb') + txt(190, 66, 'in cima alla pianta', 'ts') + line(186, 52, 126, 46, 'sN w1') +
        txt(190, 106, 'spiga femminile', 'tb') + txt(190, 118, 'con i «capelli» (le sete),', 'ts') + txt(190, 130, 'chicchi in file nelle brattee', 'ts') + line(186, 108, 130, 108, 'sN w1') +
        txt(190, 158, 'radici aeree alla base', 'tb') + line(186, 156, 112, 162, 'sN w1') + txt(190, 192, 'radici fascicolate', 'ts') + line(186, 190, 130, 190, 'sN w1'));
      o += g('3', txt(180, 20, 'soia: tre foglioline pelose', 'tb tm') + txt(180, 36, 'leguminosa annuale estiva, in pieno campo', 'ts tm') +
        P3(0, txt(62, 62, 'foglia composta', 'tb tm') + line(62, 144, 62, 110, 'sL2 w2') + ell(62, 88, 14, 23, 'fL3 sL2 w1') + ell(40, 114, 12, 20, 'fL3 sL2 w1', -60) + ell(84, 114, 12, 20, 'fL3 sL2 w1', 60) + txt(62, 148, 'tre foglioline', 'ts tm') + txt(62, 159, 'ovali e pelose', 'ts tm')) +
        P3(1, txt(180, 62, 'fiori piccoli', 'tb tm') + line(140, 136, 210, 84, 'sL2 w3') + fogliaTop(148, 128, 30, 'fL3', -44) + H.fiore(176, 110, 6, 'fW sN w1') + H.fiore(192, 100, 5, 'fS sN w1') + txt(180, 148, 'bianchi o viola,', 'ts tm') + txt(180, 159, 'all\'ascella delle foglie', 'ts tm')) +
        P3(2, txt(298, 62, 'baccelli', 'tb tm') + '<g transform="rotate(-35 298 104)">' + ell(298, 104, 11, 34, 'fL4 sL2 w1') + circ(298, 88, 6, 'fL3 sL2 w1') + circ(298, 104, 6, 'fL3 sL2 w1') + circ(298, 120, 6, 'fL3 sL2 w1') + [[288, 90], [308, 96], [287, 112], [309, 118]].map(function (p) { return line(p[0], p[1], p[0] + (p[0] < 298 ? -3 : 3), p[1] - 2, 'sA w1'); }).join('') + '</g>' + txt(298, 148, 'pelosi, con', 'ts tm') + txt(298, 159, '2-3 semi', 'ts tm')) +
        txt(180, 192, 'erbacea annuale con fusto eretto e peloso', 'tb tm') + txt(180, 208, 'semina in primavera, raccolta a fine estate', 'ts tm'));
      o += g('4', txt(180, 20, 'banano: un\'erba gigante', 'tb tm') + txt(180, 36, 'il «tronco» non è legno', 'ts tm') +
        rect(0, 166, 360, 54, 'fA o3') + rect(76, 92, 28, 76, 'fL4 sL2 w2', 9) + path('M76,112 C90,120 90,120 104,112 M76,132 C90,140 90,140 104,132 M76,152 C90,160 90,160 104,152', 'nf sL2 w1') +
        path('M90,94 C66,66 34,62 12,84 C38,82 66,90 90,104Z', 'fL3 sL2 w1') + path('M90,94 C112,62 144,58 168,78 C142,80 114,90 90,104Z', 'fL3 sL2 w1') + path('M90,94 C84,72 90,54 100,40 C102,62 100,82 90,102Z', 'fL3 sL2 w1') +
        line(30, 78, 36, 92, 'sW w2') + line(46, 72, 50, 88, 'sW w2') + line(138, 70, 132, 86, 'sW w2') + line(154, 74, 146, 88, 'sW w2') +
        path('M104,96 C118,106 126,126 126,146', 'nf sA w3') + ell(126, 154, 9, 13, 'fS') + ell(121, 150, 6, 11, 'fS o8', 10) + ell(136, 118, 3.4, 9, 'fY sA w1', -15) + ell(140, 128, 3.4, 9, 'fY sA w1', -15) + ell(142, 138, 3.4, 9, 'fY sA w1', -15) +
        txt(190, 56, 'pseudofusto di guaine', 'tb') + txt(190, 68, 'fusto vero: rizoma sotterraneo', 'ts') + line(186, 60, 108, 110, 'sN w1') +
        txt(190, 96, 'foglie enormi a nastro', 'tb') + txt(190, 108, 'si lacerano col vento', 'ts') + line(186, 98, 150, 82, 'sN w1') +
        txt(190, 136, 'infiorescenza pendula', 'tb') + txt(190, 148, 'brattee viola e caschi di bacche', 'ts') + line(186, 140, 150, 146, 'sN w1') +
        txt(190, 176, 'ogni pseudofusto fruttifica', 'ts') + txt(190, 188, 'una volta, poi i polloni', 'tb') +
        txt(180, 210, 'la strelitzia ha foglie più piccole e coriacee', 'ts tm'));
      var riga = function (x0, y, nome, l1, l2) { return rect(x0, y, 56, 22, 'fW sN w1', 7) + txt(x0 + 28, y + 14.5, nome, 'ts tm') + txt(x0 + 62, y + 9, l1, 'ts') + (l2 ? txt(x0 + 62, y + 21, l2, 'ts') : ''); };
      o += g('5', txt(180, 20, 'l\'anno della coltura e i problemi', 'tb tm') + txt(180, 36, 'dalla nascita alla raccolta', 'ts tm') +
        rect(6, 44, 204, 138, 'fW sN w1', 10) + txt(108, 60, 'mais', 'tb tm') +
        riga(12, 68, 'nascita', 'elateridi e nottue grigie:', 'tagliano le piantine') + riga(12, 98, 'levata', 'piralide, afidi, ruggine', 'ed elmintosporiosi') +
        riga(12, 128, 'fioritura', 'pennacchio e sete,', 'riempimento della granella') + riga(12, 158, 'raccolta', 'a fine estate', '') +
        rect(216, 44, 138, 138, 'fW sN w1', 10) + txt(285, 60, 'soia', 'tb tm') +
        riga(222, 68, 'semina', 'in primavera', '') + riga(222, 98, 'fioritura', 'in estate', '') + riga(222, 128, 'raccolta', 'a fine estate', '') +
        txt(180, 198, 'sulle radici del mais: diabrotica e ferretti', 'tb tm') + txt(180, 212, 'nel fusto: gallerie della piralide e rotture', 'ts tm'));
      return svg(o, S.mais_soia_banano.etichetta);
    }
  };

})(typeof window !== 'undefined' ? window : this);
