/* Schemi animati su gli insetti e gli acari: si aggiungono alle scene di app/lezioni_scene.js (stesse regole: viewBox 360 x 220, passi con data-p).
   I testi delle lezioni sono in configs/lezioni_insetti.yaml. */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  if (typeof module !== 'undefined' && module.exports) require('./lezioni_scene_pezzi.js');
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, gm = H.gm, arrow = H.arrow, svg = H.svg;
  var goccia = H.goccia, croce = H.croce, spunta = H.spunta, fogliaTop = H.fogliaTop, fogliaSezione = H.fogliaSezione;
  var N = function (v) { return Math.round(v * 10) / 10; };

  // ---------------------------------------------------------------- pezzi di disegno per gli insetti (centrati in x, y; s = scala)
  var sc = H.scala, I = {};
  // se il disegno è ingrandito, i contorni sottili diventano ancora più sottili (classi wf e wg) per non diventare pesanti
  var gira = function (rot, s, inner) {
    if ((s || 1) > 1.7) inner = inner.replace(/\bw1\b/g, 'wf').replace(/\bw2\b/g, 'wg');
    return '<g transform="rotate(' + (rot || 0) + ') scale(' + (s || 1) + ')">' + inner + '</g>';
  };
  I.uovo = function (x, y, c, s) { return at(x, y, gira(0, s, ell(0, 0, 3.4, 4.8, c || 'fW sN w1'))); };
  // afide: corpo a pera, due cornetti sul dorso, zampe; ali facoltative
  I.afide = function (x, y, c, s, ali, rot) {
    var z = '', i;
    for (i = -1; i <= 1; i++) z += line(i * 3, 3, i * 4.5, 8, 'sN w1');
    return at(x, y, gira(rot, s, z + ell(0, 0, 7, 5, c || 'fO') + circ(-7, -1, 2.6, c || 'fO') + line(-9, -3, -12, -7, 'sN w1') + line(4, -3, 6.5, -6.5, 'sN w2') + line(6.4, -2.2, 9, -5.6, 'sN w2') +
      (ali ? ell(-1, -6.2, 7.4, 2.3, 'fW sN w1', -16) + ell(2, -5, 7.4, 2.1, 'fW sN w1', 10) : '')));
  };
  I.scudo = function (x, y, r, c) { return at(x, y, circ(0, 0, r, c || 'fA') + circ(0, 0, r * 0.62, 'nf sN w1 o6') + circ(-r * 0.12, -r * 0.1, r * 0.22, 'fY o8')); };
  I.virgola = function (x, y, s, rot) { return at(x, y, gira(rot, s, path('M-7,2 C-6,-4 2,-5 7,-2 C4,2 -2,5 -7,2Z', 'fA') + path('M-6,1.4 C-3,-2 1,-3 5,-2', 'nf sN w1 o6'))); };
  I.cupola = function (x, y, r, c) { return at(x, y, ell(0, 0, r * 1.25, r, c || 'fA') + ell(-r * 0.3, -r * 0.35, r * 0.45, r * 0.25, 'fW o6')); };
  I.cotonello = function (x, y, s) {
    var f = '';
    [[-6, -3], [-3, -6], [1, -7], [5, -4], [7, 0], [5, 4], [1, 6], [-3, 5], [-7, 2]].forEach(function (p) { f += circ(p[0], p[1], 2.8, 'fW sN w1'); });
    return at(x, y, gira(0, s, f + ell(0, 0, 6, 4, 'fW') + ell(0, 0, 3.4, 2.2, 'fK o6')));
  };
  I.crawler = function (x, y, s, rot) {
    var z = '', i;
    for (i = -1; i <= 1; i++) z += line(i * 2.4, 2, i * 3.2, 5, 'sN w1');
    return at(x, y, gira(rot, s, z + ell(0, 0, 4.2, 2.6, 'fY sN w1') + line(-4, -1, -6.5, -3.5, 'sN w1') + line(-4, 0.5, -6.8, -1, 'sN w1')));
  };
  I.aleurodide = function (x, y, s, rot) { return at(x, y, gira(rot, s, ell(-3.4, -3, 4.2, 2.2, 'fW sN w1', -30) + ell(3.4, -3, 4.2, 2.2, 'fW sN w1', 30) + ell(0, 0.6, 3.2, 1.8, 'fY sN w1'))); };
  I.neanidePiatta = function (x, y, s, c) { return at(x, y, gira(0, s, ell(0, 0, 5, 3.2, (c || 'fL4') + ' sL2 w1'))); };
  I.pupario = function (x, y, s) { return at(x, y, gira(0, s, ell(0, 0, 5, 3.4, 'fN') + ell(0, 0, 3, 1.8, 'fY o8'))); };
  I.tripide = function (x, y, s, rot) {
    var fr = '', i;
    for (i = 0; i < 8; i++) fr += line(-5 + i * 2.2, -2.5, -5.4 + i * 2.2, -3.9, 'sN w1') + line(-5 + i * 2.2, 2.5, -5.4 + i * 2.2, 3.9, 'sN w1');
    return at(x, y, gira(rot, s, ell(3, -1.6, 9, 0.9, 'fW sN w1', -3) + ell(3, 1.6, 9, 0.9, 'fW sN w1', 3) + fr + ell(0, 0, 8.5, 1.7, 'fA') + circ(-9, 0, 1.9, 'fA') + line(-10.5, -1, -13, -3, 'sN w1') + line(-10.5, 1, -13, 3, 'sN w1')));
  };
  I.cicalina = function (x, y, s, c) {
    return at(x, y, gira(0, s, line(-2, 3, -4, 8, 'sN w1') + line(2, 3, 2, 8, 'sN w1') + line(5, 3, 11, 9, 'sN w1') + line(9, 9, 12, 6, 'sN w1') + ell(0, 0, 10, 3.6, c || 'fL', -10) + ell(2, -2.6, 9, 2.6, 'fW sN w1', -10) + circ(-10, 1, 3, c || 'fL') + line(-12, -1, -15, -4, 'sN w1')));
  };
  I.cimice = function (x, y, s, c) {
    var l = '';
    [-6, 0, 6].forEach(function (yy) { l += line(-7, yy, -12, yy + 3, 'sN w1') + line(7, yy, 12, yy + 3, 'sN w1'); });
    return at(x, y, gira(0, s, l + path('M0,-9 C7,-9 10,-4 9.5,3 C9,10 4,12 0,12 C-4,12 -9,10 -9.5,3 C-10,-4 -7,-9 0,-9Z', c || 'fA') + path('M-5,-3 L0,6 L5,-3', 'nf sN w1 o6') + circ(0, -10, 3, c || 'fA') + line(-1.5, -12, -4, -17, 'sN w1') + line(1.5, -12, 4, -17, 'sN w1')));
  };
  I.mosca = function (x, y, s, rot, bande) {
    var b = bande ? line(-7.4, -1, -3.4, -1, 'sY w2') + line(-7.2, 3, -3.2, 3, 'sY w2') + line(7.4, -1, 3.4, -1, 'sY w2') + line(7.2, 3, 3.2, 3, 'sY w2') : '';
    return at(x, y, gira(rot, s, ell(-5, 3, 2.6, 7, 'fW sN w1', 14) + ell(5, 3, 2.6, 7, 'fW sN w1', -14) + b + ell(0, 3, 3.2, 5.6, 'fA') + circ(0, -3.6, 3.2, 'fN') + circ(0, -8, 2.6, 'fO') + circ(-1.5, -8.6, 0.8, 'fN') + circ(1.5, -8.6, 0.8, 'fN')));
  };
  I.tignola = function (x, y, s, rot) {
    return at(x, y, gira(rot, s, path('M0,-6 C-8,-5 -9,6 -6,10 L6,10 C9,6 8,-5 0,-6Z', 'fA') + path('M-7,0 L0,5 L7,0 M-7,5 L0,9 L7,5', 'nf sN w1 o6') + circ(0, -8, 2.2, 'fA') + line(-1, -10, -4, -14, 'sN w1') + line(1, -10, 4, -14, 'sN w1')));
  };
  I.pupa = function (x, y, s, c) { return at(x, y, gira(0, s, ell(0, 0, 4.4, 8, c || 'fA') + line(-4, -3, 4, -3, 'sN w1') + line(-4.4, 1, 4.4, 1, 'sN w1') + line(-3.6, 5, 3.6, 5, 'sN w1'))); };
  I.acaro = function (x, y, s, c) {
    var z = '', i;
    [-1, 1].forEach(function (d) { for (i = 0; i < 4; i++) z += line(d * 2.6, -3 + i * 2.2, d * 6.4, -4.6 + i * 3.4, 'sN w1'); });
    return at(x, y, gira(0, s, z + circ(0, 0, 3.6, c || 'fK') + circ(0, -3.4, 1.8, c || 'fK')));
  };
  I.eriofide = function (x, y, s, rot) { return at(x, y, gira(rot, s, ell(0, 0, 7, 1.8, 'fW sN w1') + line(-5, 1, -7, 3.2, 'sN w1') + line(-3, 1, -4.6, 3.4, 'sN w1') + line(-5, -1, -7, -3.2, 'sN w1') + line(-3, -1, -4.6, -3.4, 'sN w1'))); };
  I.coleottero = function (x, y, s, c, rot) {
    var l = '';
    [-3, 1.5, 6].forEach(function (yy) { l += line(-5, yy, -9, yy + 2, 'sN w1') + line(5, yy, 9, yy + 2, 'sN w1'); });
    return at(x, y, gira(rot, s, l + ell(0, 2, 5.4, 7.6, c || 'fN') + line(0, -5.4, 0, 9.6, 'sN w1') + ell(0, -6, 4, 2.6, c || 'fN') + circ(0, -9.6, 2.2, c || 'fN') + line(-1, -11, -3, -14, 'sN w1') + line(1, -11, 3, -14, 'sN w1')));
  };
  I.punteruolo = function (x, y, s, c, rot) {
    var l = '';
    [-2, 2.5, 7].forEach(function (yy) { l += line(-5, yy, -9, yy + 2, 'sN w1') + line(5, yy, 9, yy + 2, 'sN w1'); });
    return at(x, y, gira(rot, s, l + ell(0, 3, 5.6, 8.4, c || 'fK') + line(0, -5, 0, 10.4, 'sN w1 o6') + ell(0, -6, 3.8, 3, c || 'fK') + circ(0, -9.4, 2.4, c || 'fK') + path('M0,-11 C-1,-17 2,-21 5,-23', 'nf sN w2')));
  };
  I.formica = function (x, y, s, rot) {
    var l = '';
    [-2, 0, 2].forEach(function (k) { l += line(-2 + k, 1, -3 + k * 2, 6, 'sN w1') + line(-2 + k, -1, -3 + k * 2, -6, 'sN w1'); });
    return at(x, y, gira(rot, s, l + ell(7, 0, 4.4, 3.2, 'fN') + circ(0, 0, 2.2, 'fN') + circ(-5, 0, 2.6, 'fN') + line(-6.6, -1.6, -10, -4, 'sN w1') + line(-6.6, 1.6, -10, 4, 'sN w1')));
  };
  I.crisopa = function (x, y, s) { return at(x, y, gira(0, s, ell(-4, -3, 3.4, 10, 'fL4 sL2 w1 o8', 30) + ell(4, -3, 3.4, 10, 'fL4 sL2 w1 o8', -30) + ell(0, 0, 1.8, 7, 'fL3') + circ(0, -8, 1.8, 'fL3') + line(-1, -9, -3, -14, 'sL2 w1') + line(1, -9, 3, -14, 'sL2 w1'))); };
  I.sirfide = function (x, y, s) { return at(x, y, gira(0, s, ell(-5, 2, 2.4, 6.4, 'fW sN w1', 14) + ell(5, 2, 2.4, 6.4, 'fW sN w1', -14) + ell(0, 3, 3.4, 6, 'fY') + line(-3.2, 1, 3.2, 1, 'sN w2') + line(-3.4, 4.6, 3.4, 4.6, 'sN w2') + line(-3, 7.6, 3, 7.6, 'sN w2') + circ(0, -3, 2.8, 'fN') + circ(0, -6.4, 2.2, 'fN'))); };
  I.parassitoide = function (x, y, s, rot) { return at(x, y, gira(rot, s, ell(-3, -2, 6, 1.6, 'fW sN w1', -25) + ell(3, -2, 6, 1.6, 'fW sN w1', 25) + ell(0, 5, 1.8, 4, 'fN') + circ(0, -1.4, 1.8, 'fN') + circ(0, -4.4, 1.6, 'fN') + line(0, 9, 0, 13, 'sN w1'))); };
  I.mummia = function (x, y, s) { return at(x, y, gira(0, s, ell(0, 0, 6.4, 4.6, 'fY sA w1') + circ(3, -1.2, 1.3, 'fN') + line(-6, 3, -8, 6, 'sN w1') + line(-2, 4, -3, 7, 'sN w1'))); };
  I.fitoseide = function (x, y, s) {
    var z = '', i;
    [-1, 1].forEach(function (d) { for (i = 0; i < 4; i++) z += line(d * 2.6, -3 + i * 2.2, d * 7, -5 + i * 3.4, 'sN w1'); });
    return at(x, y, gira(0, s, z + path('M0,-5 C5,-3 5,4 0,6 C-5,4 -5,-3 0,-5Z', 'fW sN w1')));
  };
  // trappole: cartoncino colla (gialla o azzurra) con insetti attaccati, e trappola a feromoni a tetto
  I.cartoncino = function (x, y, w, h, c, punti) {
    var d = '';
    (punti || []).forEach(function (p) { d += circ(N(p[0] * w), N(p[1] * h), 1.5, 'fN'); });
    return at(x, y, rect(N(-w / 2), N(-h / 2), w, h, c + ' sN w1', 3) + '<g transform="translate(' + N(-w / 2) + ' ' + N(-h / 2) + ')">' + d + '</g>' + line(0, N(-h / 2), 0, N(-h / 2 - 8), 'sN w1'));
  };
  I.trappolaFer = function (x, y, s) {
    return at(x, y, gira(0, s, path('M-20,10 L0,-14 L20,10 Z', 'fW sN w2') + rect(-14, 4, 28, 6, 'fY sN w1') + circ(-8, 7, 1.2, 'fN') + circ(-1, 7, 1.2, 'fN') + circ(6, 7, 1.2, 'fN') + circ(0, -2, 3, 'fK o8') + line(0, -14, 0, -22, 'sN w1')));
  };
  I.particella = function (x, y, c) { return at(x, y, circ(0, 0, 4.4, c || 'fK') + line(0, -4.4, 0, -7, 'sK w1') + line(0, 4.4, 0, 7, 'sK w1') + line(-4.4, 0, -7, 0, 'sK w1') + line(4.4, 0, 7, 0, 'sK w1')); };
  // un rametto di colore legno e un germoglio con foglie
  I.ramo = function (x1, y1, x2, y2, sp) { return line(x1, y1, x2, y2, 'sA w' + (sp || 6)); };
  Object.keys(I).forEach(function (k) { H['i_' + k] = I[k]; });

  // ================================================================ afidi
  S.afidi = {
    passi: 5, etichetta: 'Gli afidi sono insetti piccoli a forma di pera che succhiano la linfa zuccherina dei germogli con lo stiletto; lo zucchero in eccesso esce come melata, che attira formiche e fumaggine; le colonie crescono con femmine che partoriscono piccoli già vivi e con forme alate che colonizzano altre piante; trasmettono virus e hanno molti nemici naturali',
    svg: function () {
      var germoglio = function (px, py) {
        return path('M' + px + ',' + (py + 100) + ' C' + px + ',' + (py + 60) + ' ' + (px - 2) + ',' + (py + 24) + ' ' + (px + 6) + ',' + py, 'sL2 w4 nf') +
          fogliaTop(px, py + 76, 52, 'fL3', -32) + fogliaTop(px, py + 88, 48, 'fL3', 212) + fogliaTop(px + 1, py + 52, 40, 'fL3', 216) + fogliaTop(px + 2, py + 38, 36, 'fL3', -36);
      };
      var colonia = function (px, py, s) {
        var c = '', cols = ['fL', 'fN', 'fL', 'fG', 'fL', 'fL', 'fN'];
        [[6, 0], [0, 12], [12, 12], [-4, 26], [10, 28], [4, 40], [-1, 52]].forEach(function (p, i) { c += I.afide(px + p[0] * (s || 1), py + p[1] * (s || 1), cols[i], 1.2, false, 86 + (i % 3) * 5); });
        return c;
      };
      var o = '';
      o += g('1', germoglio(70, 44) + colonia(70, 46) + txt(180, 20, 'piccoli, a forma di pera, in colonie', 'tb tm') + txt(70, 186, 'colonie sui germogli', 'ts tm') + txt(70, 199, 'verdi, nere o grigie', 'ts tm') +
        I.afide(256, 112, 'fL', 4.4, false, 0) + line(228, 110, 214, 134, 'sN w2') + txt(204, 150, 'stiletto', 'tb tm') + txt(204, 163, 'per pungere', 'ts tm') +
        line(298, 80, 290, 94, 'sN w1') + txt(296, 70, 'due cornetti (sifoni)', 'tb tm') + txt(262, 186, '1-3 mm', 'ts tm') + txt(262, 199, 'colonie con tutti gli stadi', 'ts tm'));
      o += g('2', rect(138, 56, 74, 130, 'fL4 sL2 w2', 12) + rect(146, 64, 12, 114, 'fT o6 sT w1', 6) + rect(170, 64, 12, 114, 'fY o6 sA w1', 6) + rect(194, 64, 12, 114, 'fY o6 sA w1', 6) +
        path('M176,70 L176,172', 'sA w2 nf tratti fluisce') + path('M200,70 L200,172', 'sA w2 nf tratti fluisce') +
        I.afide(266, 98, 'fL', 2.6, false, 0) + line(248, 102, 204, 118, 'sN w2') + circ(201, 119, 2.4, 'fK') +
        txt(70, 100, 'linfa zuccherina', 'tb tm') + txt(70, 114, 'nei vasi del floema', 'ts tm') + line(110, 108, 168, 118, 'sA w1') +
        txt(180, 20, 'pungono e succhiano la linfa', 'tb tm') + txt(180, 36, 'lo stiletto arriva fino ai vasi', 'ts tm') +
        path('M246,160 C256,148 292,148 304,158 C294,170 258,172 246,160Z', 'fL3 sL2 w3') + path('M250,160 C268,156 290,156 300,158', 'nf sL2 w1') + txt(276, 188, 'foglie accartocciate', 'tb tm') + txt(276, 201, 'e germogli stentati', 'ts tm') +
        txt(70, 160, 'tolgono linfa', 'ts tm') + txt(70, 173, 'e indeboliscono la pianta', 'ts tm'));
      var gocce = function (xs, y0) { return xs.map(function (x, i) { return '<g class="cade" style="animation-delay:' + (i * 0.4) + 's">' + goccia(x, y0, 'fY') + '</g>'; }).join(''); };
      o += g('3', fogliaTop(24, 84, 190, 'fL3', 2) + [66, 98, 130, 162].map(function (x, i) { return I.afide(x, 78 + i * 0.6, 'fL', 1.6, false, 0); }).join('') + I.formica(240, 86, 1.7, 0) +
        fogliaTop(50, 172, 200, 'fL4', -3) + gocce([70, 102, 134, 166], 112) +
        [[96, 168], [140, 172], [186, 166]].map(function (c, i) { return '<g class="tardi">' + H.segno('fumaggine', c[0], c[1], 6 + (i % 2)) + '</g>'; }).join('') +
        txt(180, 20, 'lo zucchero in eccesso: la melata', 'tb tm') + txt(180, 36, 'gocce appiccicose che cadono sulle foglie sotto', 'ts tm') +
        txt(300, 62, 'formiche: salgono', 'tb tm') + txt(300, 75, 'e difendono gli afidi', 'ts tm') + txt(180, 214, 'sulla melata cresce la fumaggine', 'tb tm'));
      var pannello = function (x0, titolo, inner, r1, r2) { return rect(x0, 46, 108, 128, 'fW sN w1', 10) + txt(x0 + 54, 62, titolo, 'tb tm') + inner + txt(x0 + 54, 150, r1, 'ts tm') + txt(x0 + 54, 163, r2, 'ts tm'); };
      o += g('4', txt(180, 22, 'perché le colonie crescono così in fretta', 'tb tm') +
        pannello(6, 'estate', I.afide(48, 104, 'fL', 2.6, false, 0) + I.afide(88, 92, 'fL3', 1.4, false, 0) + I.afide(90, 116, 'fL3', 1.4, false, 0), 'senza maschio:', 'piccoli già vivi') +
        pannello(126, 'affollamento', I.afide(158, 108, 'fL', 1.6, false, 0) + I.afide(178, 120, 'fL', 1.6, false, 0) + I.afide(196, 106, 'fL', 1.6, false, 0) + I.afide(214, 122, 'fL', 1.6, false, 0) + '<g class="deriva">' + I.afide(206, 86, 'fL', 2, true, -20) + '</g>', 'forme alate', 'volano altrove') +
        pannello(246, 'autunno', path('M262,112 C284,98 314,100 336,110', 'sA w5 nf') + [[276, 104], [286, 100], [296, 100], [306, 102], [316, 105], [282, 110], [294, 108], [308, 110]].map(function (p) { return ell(p[0], p[1], 2.2, 3.2, 'fN'); }).join(''), 'uova nere sui rami', 'passano l\'inverno') +
        arrow(115, 110, 125, 110, 'N') + arrow(235, 110, 245, 110, 'N') +
        txt(180, 194, 'dove l\'inverno è mite si può continuare anche senza uova', 'ts tm'));
      o += g('5', txt(180, 22, 'virus e nemici naturali', 'tb tm') +
        rect(8, 40, 166, 130, 'fW sN w1', 10) + txt(91, 56, 'trasmettono virus', 'tb tm') + I.afide(40, 100, 'fL', 2, false, 0) + I.particella(56, 94) + arrow(66, 100, 92, 100, 'K') +
        fogliaTop(98, 104, 62, 'fL', -8) + ell(118, 99, 6, 4, 'fY') + ell(134, 95, 5, 3.4, 'fY') + ell(148, 98, 4, 3, 'fY') +
        txt(91, 140, 'circa il 28% dei virus', 'ts tm') + txt(91, 153, 'delle piante noti', 'ts tm') +
        rect(186, 40, 166, 130, 'fW sN w1', 10) + txt(269, 56, 'chi li mangia', 'tb tm') +
        at(214, 84, H.scala(1.8, H.coccinella(0, 0))) + I.crisopa(269, 84, 1.7) + I.sirfide(324, 84, 1.8) + I.mummia(232, 130, 2.2) + I.parassitoide(306, 130, 1.8, 20) +
        txt(214, 108, 'coccinelle', 'ts tm') + txt(269, 108, 'crisope', 'ts tm') + txt(324, 108, 'sirfidi', 'ts tm') + txt(232, 150, 'mummie dorate', 'ts tm') + txt(306, 150, 'parassitoidi', 'ts tm') +
        rect(40, 182, 280, 22, 'fK', 11) + txt(180, 197, 'prima di trattare: cerca gli utili tra gli afidi', 'tw tb tm'));
      return svg(o, S.afidi.etichetta);
    }
  };

  // ================================================================ cocciniglie
  S.cocciniglie = {
    passi: 5, etichetta: 'Le cocciniglie sono insetti succhiatori che da adulti restano fermi sotto uno scudetto, un guscio o un batuffolo di cera; la neanide mobile (crawler) è lo stadio scoperto e più facile da colpire; diaspidi senza melata, lecanidi e cotonelli con melata, fumaggine e formiche; si controllano su rami, foglie e frutti',
    svg: function () {
      var ramo = function (x1, x2, y) { return line(x1, y, x2, y, 'sA w6'); };
      var pannello = function (x0, titolo, inner, r1, r2) { return rect(x0, 40, 100, 138, 'fW sN w1', 10) + txt(x0 + 50, 58, titolo, 'tb tm') + inner + txt(x0 + 50, 150, r1, 'ts tm') + txt(x0 + 50, 163, r2, 'ts tm'); };
      var o = '';
      o += g('1', txt(180, 22, 'tre tipi di cocciniglie', 'tb tm') +
        pannello(8, 'diaspidi', ramo(16, 100, 108) + I.scudo(40, 98, 13) + I.virgola(76, 100, 2, -8), 'scudetto piatto', 'nessuna melata') +
        pannello(130, 'lecanidi', ramo(138, 222, 108) + I.cupola(162, 98, 12) + I.cupola(198, 100, 9) + goccia(180, 128, 'fY'), 'corpo a cupola', 'tanta melata') +
        pannello(252, 'cotonelli', ramo(260, 344, 108) + I.cotonello(286, 96, 2) + I.cotonello(324, 98, 1.6), 'cera bianca', 'tanta melata') +
        txt(180, 198, 'da adulte restano ferme: scudetti, gusci o batuffoli', 'ts tm'));
      var cella = function (x0, titolo, inner, r1, r2) { return rect(x0, 46, 82, 118, 'fW sN w1', 10) + at(x0 + 41, 96, inner) + txt(x0 + 41, 128, r1, 'tb tm') + txt(x0 + 41, 141, r2, 'ts tm') + txt(x0 + 41, 62, titolo, 'tb tm'); };
      o += g('2', txt(180, 22, 'come si sviluppano', 'tb tm') +
        cella(7, '1', path('M-15,0 Q0,-24 15,0 Z', 'fA') + ell(-8, 5, 3.2, 3.6, 'fW sN w1') + ell(0, 6, 3.2, 3.6, 'fW sN w1') + ell(8, 5, 3.2, 3.6, 'fW sN w1'), 'uova', 'sotto lo scudetto') +
        cella(95, '2', I.crawler(0, 0, 3), 'crawler', 'cammina') +
        cella(183, '3', I.crawler(0, 0, 3) + ell(0, 0, 18, 11, 'nf sN w1 tratti'), 'si fissa', 'e si copre') +
        cella(271, '4', I.scudo(0, 0, 15), 'adulta', 'immobile') +
        arrow(90, 100, 94, 100, 'N') + arrow(178, 100, 182, 100, 'N') + arrow(266, 100, 270, 100, 'N') +
        txt(180, 190, 'solo la prima età (neanide mobile) cammina', 'tb tm') + txt(180, 205, 'poi si fissa e resta ferma', 'ts tm'));
      o += g('3', txt(180, 22, 'è il momento in cui si colpiscono meglio', 'tb tm') +
        rect(10, 36, 166, 118, 'fW sN w1', 10) + I.crawler(93, 112, 3) + '<g class="cade">' + goccia(93, 68, 'fP') + '</g>' + spunta(150, 56) + txt(93, 142, 'crawler: scoperto', 'tb tm') +
        rect(184, 36, 166, 118, 'fW sN w1', 10) + I.scudo(267, 112, 20) + '<g class="cade">' + goccia(267, 68, 'fP o6') + '</g>' + croce(326, 56, 6) + txt(267, 142, 'adulta: protetta', 'tb tm') +
        line(90, 172, 270, 172, 'sA w8') + rect(150, 162, 60, 20, 'fY sN w1', 2) + [[158, 168], [168, 176], [178, 169], [190, 176], [200, 168]].map(function (p) { return circ(p[0], p[1], 1.5, 'fN'); }).join('') +
        txt(110, 198, 'nastro biadesivo sul ramo', 'ts tm') + txt(250, 198, 'per contare le neanidi mobili', 'ts tm'));
      var gocceC = function (xs, y0) { return xs.map(function (x, i) { return '<g class="cade" style="animation-delay:' + (i * 0.4) + 's">' + goccia(x, y0, 'fY') + '</g>'; }).join(''); };
      o += g('4', txt(180, 22, 'la melata le distingue', 'tb tm') +
        rect(8, 38, 166, 150, 'fW sN w1', 10) + txt(91, 54, 'diaspidi', 'tb tm') + ramo(24, 158, 80) + I.scudo(60, 74, 9) + I.virgola(96, 75, 1.4, -8) + I.scudo(130, 74, 8) + fogliaTop(30, 130, 120, 'fL3', 0) + txt(91, 172, 'foglie pulite: nessuna melata', 'ts tm') +
        rect(186, 38, 166, 150, 'fW sN w1', 10) + txt(269, 54, 'lecanidi e cotonelli', 'tb tm') + ramo(202, 336, 80) + I.cupola(228, 72, 8) + I.cotonello(262, 72, 1.3) + I.cupola(292, 74, 7) + gocceC([230, 262, 292], 94) +
        fogliaTop(208, 144, 120, 'fL3', 0) + [[240, 140], [270, 146], [300, 140]].map(function (c) { return H.segno('fumaggine', c[0], c[1], 6); }).join('') + I.formica(326, 72, 1.5, 0) +
        txt(269, 172, 'melata, fumaggine, formiche', 'ts tm'));
      o += g('5', txt(180, 22, 'dove guardare', 'tb tm') +
        H.frutto(78, 90, 28, 'fY') + I.cotonello(78, 112, 1.5) + txt(78, 150, 'ombelico dei frutti', 'tb tm') + txt(78, 163, 'e grappoli (cotonelli)', 'ts tm') +
        line(170, 100, 344, 100, 'sA w8') + I.scudo(206, 92, 11) + circ(209, 90, 2.4, 'fN') + I.scudo(268, 92, 11) + I.virgola(312, 93, 1.6, -8) + H.lente(214, 84, 18) +
        txt(258, 130, 'rami e foglie', 'tb tm') + txt(212, 150, 'un forellino tondo:', 'ts tm') + txt(212, 163, 'è uscito un parassitoide', 'ts tm') +
        rect(40, 178, 280, 24, 'fK', 12) + txt(180, 194, 'lente 10x: conta, poi guarda gli utili', 'tw tb tm'));
      return svg(o, S.cocciniglie.etichetta);
    }
  };

  // ================================================================ aleurodidi
  S.aleurodidi = {
    passi: 5, etichetta: 'Gli aleurodidi (mosche bianche) sono adulti bianchi di 1-2 mm che volano a nuvola scuotendo la pianta; i giovani, piatti e fermi, stanno sotto le foglie; producono melata e fumaggine; alcuni, come Bemisia tabaci, trasmettono virus; si controllano con trappole gialle e guardando sotto le foglie',
    svg: function () {
      var o = '';
      var pianta = path('M180,196 L180,128', 'sL2 w5 nf') + fogliaTop(180, 150, 70, 'fL3', -50) + fogliaTop(180, 150, 70, 'fL3', 230) + fogliaTop(180, 168, 76, 'fL3', -20) + fogliaTop(180, 168, 76, 'fL3', 200) + fogliaTop(180, 134, 54, 'fL3', -80) + fogliaTop(180, 134, 54, 'fL3', 260);
      var nuvola = '';
      [[130, 90, 0], [160, 70, 20], [200, 80, -15], [230, 100, 30], [116, 116, -20], [250, 126, 10], [146, 104, 15], [212, 112, -10], [180, 96, 0], [100, 80, 25], [262, 84, -25], [180, 60, 0], [140, 130, 20], [224, 134, -20]].forEach(function (p, i) {
        nuvola += (i % 3 === 0 ? '<g class="deriva' + (i % 2 ? ' d2' : '') + '">' : '<g>') + I.aleurodide(p[0], p[1], 1.5, p[2]) + '</g>';
      });
      o += g('1', pianta + nuvola + path('M96,166 q-9,8 0,16 q9,8 0,16', 'nf sN w1') + path('M264,166 q9,8 0,16 q-9,8 0,16', 'nf sN w1') +
        txt(180, 20, 'adulti bianchi di 1-2 mm', 'tb tm') + txt(180, 36, 'scuoti la pianta: si alza una nuvola bianca', 'ts tm'));
      var foglia = fogliaTop(28, 104, 290, 'fL2', 0) + path('M40,104 L300,104', 'sL2 w1') + [[100, 78], [150, 130], [200, 78], [250, 128], [120, 126]].map(function (p) { return path('M' + p[0] + ',104 L' + (p[0] + 30) + ',' + p[1], 'nf sL2 w1'); }).join('');
      o += g('2', foglia + [[88, 96], [96, 106], [104, 94], [112, 104]].map(function (p) { return I.uovo(p[0], p[1], 'fW sN w1', 1.1); }).join('') +
        I.crawler(144, 106, 2.4) + [[176, 92], [192, 114], [208, 94], [224, 116]].map(function (p) { return I.neanidePiatta(p[0], p[1], 2.2); }).join('') +
        [[252, 100], [268, 116], [284, 98]].map(function (p) { return I.pupario(p[0], p[1], 2); }).join('') +
        txt(180, 20, 'sotto la foglia: i giovani', 'tb tm') + txt(180, 36, 'piatti e fermi, a gruppi', 'ts tm') +
        I.uovo(40, 186, 'fW sN w1', 1.3) + I.crawler(112, 186, 1.8) + I.neanidePiatta(180, 186, 1.8) + I.pupario(248, 186, 1.8) + I.aleurodide(318, 186, 1.8) +
        txt(40, 207, 'uova', 'ts tm') + txt(112, 207, 'cammina', 'ts tm') + txt(180, 207, 'neanidi piatte', 'ts tm') + txt(248, 207, 'pupa', 'ts tm') + txt(318, 207, 'adulto alato', 'ts tm') +
        arrow(56, 186, 90, 186, 'N') + arrow(130, 186, 154, 186, 'N') + arrow(204, 186, 228, 186, 'N') + arrow(270, 186, 296, 186, 'N'));
      var pannello = function (x0, titolo, inner, r1, r2) { return rect(x0, 46, 164, 130, 'fW sN w1', 10) + txt(x0 + 82, 62, titolo, 'tb tm') + inner + txt(x0 + 82, 150, r1, 'ts tm') + txt(x0 + 82, 163, r2, 'ts tm'); };
      var fiocchi = '';
      [[34, 96], [54, 88], [74, 100], [94, 90], [112, 102], [60, 112], [90, 114]].forEach(function (p) { fiocchi += circ(p[0] + 8, p[1], 4.4, 'fW sN w1') + circ(p[0] + 12, p[1] - 3, 3, 'fW sN w1'); });
      var spinosi = '';
      [[200, 96], [224, 108], [248, 94], [268, 108], [296, 96], [318, 108]].forEach(function (p) { spinosi += ell(p[0], p[1], 8, 5.4, 'nf sN w2') + I.pupario(p[0], p[1], 1.3); });
      o += g('3', txt(180, 22, 'melata, fumaggine e cera', 'tb tm') +
        pannello(8, 'fioccoso (agrumi)', fogliaTop(14, 100, 150, 'fL3', 0) + fiocchi, 'filamenti cerosi bianchi', 'e tanta melata') +
        pannello(188, 'spinoso', fogliaTop(194, 102, 150, 'fL3', 0) + spinosi, 'pupari neri con spine', 'e frangia bianca') +
        goccia(138, 192, 'fY') + arrow(150, 192, 186, 192, 'N') + H.segno('fumaggine', 206, 192, 7) + txt(180, 212, 'la melata porta la fumaggine', 'ts tm'));
      o += g('4', txt(180, 20, 'trasmettono virus', 'tb tm') + txt(180, 36, 'Bemisia tabaci: ad esempio l\'accartocciamento giallo del pomodoro', 'ts tm') +
        path('M64,196 L64,112', 'sL2 w4 nf') + fogliaTop(64, 140, 50, 'fY o8', -30) + fogliaTop(64, 156, 50, 'fY o8', 210) + fogliaTop(64, 124, 40, 'fY o8', -50) + path('M70,138 q10,-8 20,-2', 'nf sL2 w2') +
        I.particella(46, 102) + I.particella(86, 116) + txt(64, 212, 'pianta infetta', 'ts tm') +
        '<g class="mv" style="--dx:96px;--dy:6px">' + I.aleurodide(118, 100, 2.2, 0) + '</g>' + arrow(110, 150, 232, 150, 'N') + txt(172, 138, 'punge e passa il virus', 'ts tm') +
        path('M296,196 L296,126', 'sL2 w4 nf') + fogliaTop(296, 156, 50, 'fL3', -30) + fogliaTop(296, 168, 50, 'fL3', 210) + fogliaTop(296, 140, 40, 'fL3', -50) + I.particella(310, 146, 'fK') + txt(296, 212, 'pianta sana', 'ts tm'));
      o += g('5', txt(180, 20, 'come si controllano', 'tb tm') +
        I.cartoncino(76, 100, 70, 92, 'fY', [[0.2, 0.2], [0.6, 0.3], [0.4, 0.5], [0.75, 0.62], [0.28, 0.72], [0.55, 0.82]]) + [[0.3, 0.3], [0.5, 0.58], [0.7, 0.42]].map(function (p) { return I.aleurodide(41 + p[0] * 70, 54 + p[1] * 92, 0.9, 0); }).join('') +
        txt(76, 168, 'trappola gialla', 'tb tm') + txt(76, 181, 'conta gli adulti', 'ts tm') +
        fogliaTop(160, 110, 150, 'fL2', 0) + I.neanidePiatta(214, 104, 1.4) + I.neanidePiatta(232, 112, 1.4) + I.pupario(252, 102, 1.3) + H.lente(244, 90, 24) +
        txt(250, 168, 'rovescio delle foglie', 'tb tm') + txt(250, 181, 'con la lente: i giovani', 'ts tm') + txt(180, 208, 'controlla anche melata, fumaggine e utili', 'ts tm'));
      return svg(o, S.aleurodidi.etichetta);
    }
  };

  // ================================================================ tripidi
  S.tripidi = {
    passi: 5, etichetta: 'I tripidi sono insetti sottilissimi di 1-2 mm con ali frangiate che raschiano e succhiano il contenuto delle cellule: zone argentate con puntini neri, cicatrici sui frutti; larve e adulti si nutrono, prepupa e pupa no; il ciclo dura circa due settimane; alcuni trasmettono virus; si controllano con trappole azzurre e guardando i fiori',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'sottilissimi, con ali frangiate', 'tb tm') + I.tripide(180, 104, 5.6, 0) +
        line(228, 84, 240, 66, 'sN w1') + txt(268, 62, 'ali frangiate', 'tb tm') + line(120, 112, 106, 134, 'sN w1') + txt(92, 148, 'bocca a stiletto', 'tb tm') + txt(92, 161, '(tre stiletti)', 'ts tm') +
        txt(250, 148, '1-2 mm', 'tb tm') +
        H.fiore(36, 188, 11, 'fY') + txt(72, 192, 'nei fiori', 'ts tm') + fogliaTop(236, 190, 50, 'fL3', 0) + txt(322, 194, 'sulle foglie', 'ts tm'));
      var dp = function (x, y) { return circ(x, y, 1.1, 'fN'); };
      o += g('2', txt(180, 20, 'raschiano e succhiano le cellule', 'tb tm') +
        rect(8, 40, 108, 138, 'fW sN w1', 10) + fogliaTop(16, 108, 92, 'fL3', 0) + ell(48, 100, 12, 6, 'fG o6') + ell(78, 112, 10, 5, 'fG o6') + [[44, 98], [50, 102], [76, 110], [82, 114], [56, 100]].map(function (p) { return dp(p[0], p[1]); }).join('') + txt(62, 152, 'zone argentate', 'tb tm') + txt(62, 165, 'con puntini neri', 'ts tm') +
        rect(126, 40, 108, 138, 'fW sN w1', 10) + H.frutto(180, 100, 26, 'fL3') + path('M164,94 q8,-6 14,2 M178,112 q8,-4 16,2 M170,104 l6,6', 'nf sA w2') + txt(180, 152, 'sui frutti', 'tb tm') + txt(180, 165, 'rugginosità e cicatrici', 'ts tm') +
        rect(244, 40, 108, 138, 'fW sN w1', 10) + H.fiore(298, 94, 16, 'fY') + I.tripide(286, 96, 1.6, -30) + I.tripide(306, 104, 1.6, 40) + txt(298, 152, 'nei fiori', 'tb tm') + txt(298, 165, 'si nascondono', 'ts tm') +
        txt(180, 202, 'puntini neri: sono i loro escrementi', 'ts tm'));
      var cella = function (x0, titolo, inner, mangia, r1) {
        return rect(x0, 48, 82, 104, 'fW sN w1', 10) + txt(x0 + 41, 64, titolo, 'tb tm') + inner + rect(x0 + 8, 122, 66, 18, mangia ? 'fK' : 'fG', 9) + txt(x0 + 41, 134.5, r1, 'tw ts tm');
      };
      o += g('3', txt(180, 22, 'il ciclo: circa due settimane', 'tb tm') +
        cella(7, 'uovo', I.uovo(48, 96, 'fW sN w1', 1.8), false, 'non si nutre') +
        cella(95, 'larva', ell(138, 96, 17, 4.2, 'fY sA w1') + circ(122, 96, 4.4, 'fY sA w1') + circ(121, 95, 0.9, 'fN'), true, 'si nutre') +
        cella(183, 'pupa', I.pupa(224, 96, 1.5, 'fY'), false, 'non si nutre') +
        cella(271, 'adulto', I.tripide(312, 96, 2.2, 0), true, 'si nutre') +
        arrow(90, 100, 94, 100, 'N') + arrow(178, 100, 182, 100, 'N') + arrow(266, 100, 270, 100, 'N') +
        txt(180, 182, 'larve e adulti si nutrono; prepupa e pupa no', 'tb tm') + txt(180, 198, 'tante generazioni insieme: gli attacchi crescono in fretta', 'ts tm'));
      o += g('4', txt(180, 20, 'alcuni trasmettono virus', 'tb tm') + txt(180, 36, 'il tripide occidentale dei fiori e l\'avvizzimento maculato del pomodoro', 'ts tm') +
        I.tripide(66, 96, 3.2, 0) + I.particella(38, 122) + arrow(114, 100, 172, 100, 'K') +
        path('M240,196 L240,120', 'sL2 w4 nf') + fogliaTop(240, 156, 56, 'fL3', -30) + fogliaTop(240, 172, 52, 'fL3', 210) + fogliaTop(240, 140, 44, 'fL3', -60) +
        H.segno('anelli', 262, 138, 4) + H.segno('secca', 218, 168, 5) + H.segno('anelli', 232, 128, 3) + H.segno('secca', 270, 160, 4) +
        txt(70, 150, 'puntura sul fiore', 'tb tm') + txt(70, 163, 'e sulle foglie', 'ts tm') + txt(240, 212, 'avvizzimento maculato', 'tb tm') +
        rect(40, 176, 126, 20, 'fG o3', 10) + txt(103, 190, 'nessun fungo: un virus', 'ts tm'));
      o += g('5', txt(180, 20, 'come si controllano', 'tb tm') +
        I.cartoncino(60, 96, 64, 86, 'fP o8', [[0.25, 0.22], [0.6, 0.3], [0.4, 0.55], [0.72, 0.65], [0.3, 0.8]]) + txt(60, 160, 'azzurra', 'tb tm') + txt(60, 173, 'per i tripidi', 'ts tm') +
        I.cartoncino(150, 96, 64, 86, 'fY', [[0.25, 0.22], [0.6, 0.3], [0.4, 0.55], [0.72, 0.65], [0.3, 0.8]]) + txt(150, 160, 'gialla', 'tb tm') + txt(150, 173, 'afidi, aleurodidi,', 'ts tm') + txt(150, 186, 'minatrici', 'ts tm') +
        H.fiore(264, 96, 22, 'fY') + I.tripide(258, 92, 2, -30) + I.tripide(274, 104, 2, 30) + H.lente(286, 76, 22) + txt(266, 160, 'guarda nei fiori', 'tb tm') + txt(266, 173, 'e sotto le foglie', 'ts tm') +
        txt(180, 208, 'la soglia è nel Disciplinare', 'ts tm'));
      return svg(o, S.tripidi.etichetta);
    }
  };


  // ================================================================ cicaline e sputacchine
  S.cicaline = {
    passi: 5, etichetta: 'Le cicaline saltano e volano di lato; pungono e succhiano e fanno accartocciare i bordi delle foglie; le sputacchine vivono da giovani in una schiuma sulle erbe; alcune portano batteri e fitoplasmi nei vasi della pianta (Xylella con lo xilema, flavescenza dorata con il floema); la lotta alla flavescenza dorata è obbligatoria nelle zone indicate',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'saltano e volano via di lato', 'tb tm') + txt(180, 36, 'quando tocchi la foglia', 'ts tm') +
        fogliaTop(40, 130, 200, 'fL3', -8) + I.cicalina(120, 108, 2.4, 'fL') + path('M146,96 C170,56 210,52 244,82', 'nf sN w2 tratti') + arrow(238, 76, 252, 90, 'N') +
        '<g class="mv" style="--dx:-30px;--dy:-14px">' + I.cicalina(282, 80, 1.6, 'fL') + '</g>' + I.cicalina(294, 152, 1.9, 'fL4') + path('M270,170 l-8,-6 M278,174 l-8,-2', 'nf sN w1') +
        txt(110, 176, 'adulta: salta e vola', 'tb tm') + txt(292, 188, 'forme giovani:', 'tb tm') + txt(292, 201, 'camminano di sbieco', 'ts tm'));
      o += g('2', txt(180, 20, 'pungono e succhiano la foglia', 'tb tm') + txt(180, 36, 'il bordo ingiallisce o arrossa e si accartoccia', 'ts tm') +
        fogliaTop(60, 112, 240, 'fL3', 0) + at(60, 112, path('M0,0 C67,-48 180,-48 240,0', 'nf sK w4 o8') + path('M0,0 C67,48 180,48 240,0', 'nf sY w4 o8')) + I.cicalina(170, 100, 2, 'fL') +
        rect(30, 176, 300, 26, 'fK', 13) + txt(180, 187, 'a settori su tutta la pianta: forse giallumi', 'tw tb tm') + txt(180, 198, 'da segnalare al Servizio fitosanitario', 'tw ts tm'));
      var schiuma = function (px, py, r) { return circ(px, py, r, 'fW sN w1') + circ(px + r * 0.9, py + r * 0.4, r * 0.8, 'fW sN w1') + circ(px - r * 0.8, py + r * 0.5, r * 0.7, 'fW sN w1') + circ(px + r * 0.2, py - r * 0.8, r * 0.7, 'fW sN w1'); };
      var erba = function (px) { return line(px, 160, px - 2, 96, 'sL2 w2') + line(px + 6, 160, px + 10, 104, 'sL2 w2') + line(px - 6, 160, px - 12, 110, 'sL2 w2'); };
      o += g('3', txt(180, 20, 'sputacchine: le forme giovani', 'tb tm') + txt(180, 36, 'in primavera dentro una schiuma bianca sulle erbe', 'ts tm') +
        erba(50) + erba(110) + erba(170) + erba(230) + erba(290) + rect(0, 160, 360, 26, 'fA o3') +
        schiuma(74, 120, 11) + schiuma(196, 128, 12) + schiuma(262, 116, 9) + I.crawler(196, 130, 2) + I.crawler(74, 122, 1.6) +
        I.cicalina(320, 120, 1.8, 'fA') + txt(320, 168, 'adulti marroni', 'ts tm') + txt(320, 180, 'che saltano', 'ts tm') +
        txt(180, 206, 'la neanide succhia la linfa dentro la schiuma', 'ts tm'));
      o += g('4', txt(180, 20, 'alcune portano malattie dei vasi', 'tb tm') +
        rect(8, 40, 166, 140, 'fW sN w1', 10) + txt(91, 56, 'Xylella (olivo)', 'tb tm') + rect(60, 66, 62, 56, 'fL4 sL2 w2', 8) + rect(70, 70, 10, 48, 'fT o6 sT w1', 5) + rect(88, 70, 10, 48, 'fT o6 sT w1', 5) + rect(106, 70, 10, 48, 'fT o6 sT w1', 5) + circ(75, 82, 2.2, 'fO') + circ(93, 98, 2.2, 'fO') + circ(111, 86, 2.2, 'fO') +
        I.cicalina(148, 90, 1.6, 'fA') + txt(91, 138, 'batterio nello xilema', 'ts tm') + txt(91, 152, 'vettore: sputacchina', 'ts tm') + txt(91, 168, 'e altre cicaline', 'ts tm') +
        rect(186, 40, 166, 140, 'fW sN w1', 10) + txt(269, 56, 'flavescenza dorata (vite)', 'tb tm') + rect(238, 66, 62, 56, 'fL4 sL2 w2', 8) + rect(248, 70, 10, 48, 'fY o6 sA w1', 5) + rect(266, 70, 10, 48, 'fY o6 sA w1', 5) + rect(284, 70, 10, 48, 'fY o6 sA w1', 5) + circ(253, 84, 2.2, 'fS') + circ(271, 100, 2.2, 'fS') + circ(289, 88, 2.2, 'fS') +
        I.cicalina(326, 90, 1.6, 'fL4') + txt(269, 138, 'fitoplasma nel floema', 'ts tm') + txt(269, 152, 'vettore: Scaphoideus titanus', 'ts tm') + txt(269, 168, 'ninfa prende, adulta porta', 'ts tm') +
        txt(180, 202, 'i sintomi compaiono mesi o anni dopo l\'infezione', 'ts tm'));
      o += g('5', txt(180, 20, 'metcalfa e controlli', 'tb tm') +
        rect(6, 38, 142, 128, 'fW sN w1', 10) + txt(77, 54, 'metcalfa', 'tb tm') + I.cicalina(44, 96, 2, 'fG') + ell(104, 96, 12, 7, 'fW sN w1 o8') + circ(98, 94, 3, 'fW sN w1') + circ(108, 90, 3, 'fW sN w1') + circ(112, 98, 3, 'fW sN w1') + goccia(104, 118, 'fY') +
        txt(77, 140, 'adulti grigi a cuneo,', 'ts tm') + txt(77, 153, 'giovani con cera e melata', 'ts tm') +
        I.cartoncino(190, 90, 46, 64, 'fY', [[0.2, 0.2], [0.6, 0.3], [0.4, 0.5], [0.7, 0.7], [0.3, 0.8]]) + txt(190, 136, 'trappole gialle', 'tb tm') + txt(190, 149, 'per contare', 'ts tm') + txt(190, 160, 'gli adulti', 'ts tm') +
        rect(238, 46, 116, 116, 'fK o8', 10) + txt(296, 66, 'flavescenza dorata', 'tw tb tm') + txt(296, 86, 'Scaphoideus:', 'tw ts tm') + txt(296, 99, 'lotta obbligatoria', 'tw tb tm') + txt(296, 114, 'dove indica il', 'tw ts tm') + txt(296, 127, 'Servizio fitosanitario', 'tw ts tm') +
        txt(180, 192, 'segui sempre le indicazioni regionali', 'tb tm') + txt(180, 208, 'zone e interventi li decide il Servizio fitosanitario', 'ts tm'));
      return svg(o, S.cicaline.etichetta);
    }
  };

  // ================================================================ cimici
  S.cimici = {
    passi: 5, etichetta: 'Le cimici hanno il corpo a scudo e pungono frutti e semi: macchie infossate e frutti deformati; le uova stanno a gruppi sotto le foglie, le neanidi nascono vicine; la cimicetta del mandorlo punteggia le foglie di bianco; molte specie sono polifaghe e in autunno cercano riparo',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'corpo a scudo, antenne e zampe lunghe', 'tb tm') + I.cimice(180, 108, 4.4, 'fA') +
        txt(70, 78, 'molte emettono', 'ts tm') + txt(70, 91, 'un odore sgradevole', 'ts tm') + txt(290, 48, 'antenne lunghe', 'ts tm') + line(236, 44, 206, 38, 'sN w1') +
        txt(180, 196, 'apparato a stiletto: pungono e succhiano', 'ts tm') + txt(180, 210, 'metamorfosi incompleta: uova, neanidi, adulti', 'ts tm'));
      o += g('2', txt(180, 20, 'pungono frutti e semi', 'tb tm') + txt(180, 36, 'macchie infossate e frutti deformati', 'ts tm') +
        H.frutto(90, 100, 36, 'fO') + [[74, 90], [104, 112], [82, 118], [98, 84]].map(function (p) { return circ(p[0], p[1], 3.4, 'fA') + circ(p[0], p[1], 1.6, 'fK o6'); }).join('') + I.cimice(132, 70, 1.5, 'fA') +
        txt(90, 160, 'pesche e pere', 'tb tm') + txt(90, 173, 'cimice asiatica', 'ts tm') +
        ell(240, 100, 22, 26, 'fA') + path('M226,84 q10,-8 22,0', 'nf sN w1 o6') + circ(244, 96, 4, 'fK o6') + circ(232, 112, 3.2, 'fK o6') + I.cimice(284, 80, 1.5, 'fA') + txt(250, 160, 'nocciole', 'tb tm') + txt(250, 173, 'cimice del nocciolo', 'ts tm') +
        txt(180, 206, 'tante specie: attaccano molte colture', 'ts tm'));
      var uova = function (px, py) { var s = ''; [[0, 0], [7, 0], [14, 0], [3.5, 6], [10.5, 6], [0, 12], [7, 12], [14, 12]].forEach(function (p) { s += circ(px + p[0], py + p[1], 3, 'fW sN w1'); }); return s; };
      o += g('3', txt(180, 20, 'uova a gruppi sotto le foglie', 'tb tm') + txt(180, 36, 'le neanidi nascono vicine e crescono per mute', 'ts tm') +
        fogliaTop(24, 96, 190, 'fL2', 0) + uova(96, 92) + uova(140, 98) + [[72, 128], [88, 132], [104, 126]].map(function (p, i) { return I.cimice(p[0], p[1], 0.7, 'fL4'); }).join('') +
        I.cimice(246, 104, 0.9, 'fL4') + I.cimice(284, 104, 1.2, 'fL3') + I.cimice(326, 104, 1.6, 'fA') + arrow(256, 104, 268, 104, 'N') + arrow(298, 104, 308, 104, 'N') +
        txt(240, 138, 'piccola', 'ts tm') + txt(288, 138, 'più grande', 'ts tm') + txt(332, 138, 'adulto', 'ts tm') + txt(96, 176, 'uova a gruppi', 'ts tm') + txt(96, 189, 'e neanidi appena nate', 'ts tm') + txt(286, 164, 'crescono per mute', 'tb tm'));
      o += g('4', txt(180, 20, 'cimicetta del mandorlo', 'tb tm') + txt(180, 36, 'foglie punteggiate di bianco, escrementi neri sotto', 'ts tm') +
        rect(10, 48, 166, 120, 'fW sN w1', 10) + txt(93, 64, 'sopra', 'tb tm') + fogliaTop(24, 120, 140, 'fL3', 0) + [[50, 112], [70, 124], [90, 108], [104, 122], [124, 112], [60, 134], [112, 132]].map(function (p) { return circ(p[0], p[1], 2.2, 'fW sN w1'); }).join('') +
        rect(186, 48, 166, 120, 'fW sN w1', 10) + txt(269, 64, 'sotto', 'tb tm') + fogliaTop(200, 120, 140, 'fL2', 0) + [[226, 112], [246, 124], [266, 108], [280, 122], [300, 112]].map(function (p) { return circ(p[0], p[1], 2, 'fN'); }).join('') + I.cimice(256, 140, 0.9, 'fL4') +
        txt(180, 192, 'quando la foto mostra solo la punteggiatura,', 'ts tm') + txt(180, 206, 'guarda sotto la foglia con la lente', 'tb tm'));
      o += g('5', txt(180, 20, 'dove guardare', 'tb tm') +
        rect(8, 40, 108, 122, 'fW sN w1', 10) + txt(62, 56, 'estate', 'tb tm') + fogliaTop(18, 112, 80, 'fL2', 0) + uova(40, 104) + txt(62, 142, 'uova e neanidi', 'ts tm') + txt(62, 154, 'sotto le foglie', 'ts tm') +
        rect(126, 40, 108, 122, 'fW sN w1', 10) + txt(180, 56, 'sui frutti', 'tb tm') + H.frutto(180, 100, 24, 'fO') + circ(170, 96, 3, 'fA') + circ(188, 108, 3, 'fA') + I.cimice(204, 80, 1, 'fA') + txt(180, 142, 'macchie infossate', 'ts tm') + txt(180, 154, 'adulti sui frutti', 'ts tm') +
        rect(244, 40, 108, 122, 'fW sN w1', 10) + txt(298, 56, 'autunno', 'tb tm') + rect(262, 78, 72, 52, 'fT o6 sN w1', 4) + rect(272, 96, 18, 34, 'fA sN w1', 2) + circ(300, 100, 6, 'fW sN w1') + I.cimice(318, 76, 0.9, 'fA') + txt(298, 142, 'cercano riparo,', 'ts tm') + txt(298, 154, 'anche nelle case', 'ts tm') +
        txt(180, 190, 'sono polifaghe: passano da una coltura all\'altra', 'tb tm') + txt(180, 206, 'controlla frutti e foglie con regolarità', 'ts tm'));
      return svg(o, S.cimici.etichetta);
    }
  };

  // ================================================================ minatrici
  S.minatrici = {
    passi: 5, etichetta: 'Le minatrici sono larve che vivono dentro la foglia, tra le due pagine, e scavano gallerie serpentine (minatrice degli agrumi, Liriomyza) o mine larghe a chiazza (Tuta absoluta); controluce la mina è trasparente e si vede la larva con gli escrementi neri; colpiscono soprattutto le foglie tenere e hanno molte generazioni',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'la larva vive dentro la foglia', 'tb tm') + txt(180, 36, 'tra la pagina superiore e quella inferiore', 'ts tm') +
        rect(30, 76, 300, 74, 'fL2 sL2 w2', 12) + rect(32, 80, 296, 12, 'fL4', 6) + rect(32, 132, 296, 14, 'fL3', 6) + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return circ(52 + i * 24, 116, 6, 'fL3 o7'); }).join('') +
        path('M44,106 C80,98 100,122 140,108 C180,94 200,122 250,108', 'nf sA w2') + ell(268, 108, 14, 6, 'fY sA w1') + circ(256, 108, 4, 'fY sA w1') +
        txt(58, 66, 'pagina superiore', 'ts') + txt(58, 168, 'pagina inferiore', 'ts') + line(268, 72, 268, 100, 'sN w1') + txt(268, 66, 'larva', 'tb tm') + txt(150, 192, 'si nutre del tessuto verde: lascia una galleria', 'tb tm') + txt(180, 208, 'protetta da ogni lato', 'ts tm'));
      o += g('2', txt(180, 20, 'due tipi di mine', 'tb tm') +
        rect(8, 38, 166, 142, 'fW sN w1', 10) + txt(91, 54, 'galleria serpentina', 'tb tm') + fogliaTop(22, 118, 140, 'fL3', 0) + path('M50,118 C60,100 78,98 82,114 C86,130 104,132 108,116 C112,100 130,98 138,112', 'nf sA w2') + circ(139, 112, 2.6, 'fY sA w1') + txt(91, 160, 'minatrice degli agrumi,', 'ts tm') + txt(91, 172, 'Liriomyza', 'ts tm') +
        rect(186, 38, 166, 142, 'fW sN w1', 10) + txt(269, 54, 'mina a chiazza', 'tb tm') + fogliaTop(200, 118, 140, 'fL3', 0) + path('M232,108 C244,88 272,92 282,104 C292,118 280,134 258,134 C238,132 226,124 232,108Z', 'fA o8') + [[248, 112], [262, 118], [270, 108]].map(function (p) { return circ(p[0], p[1], 1.4, 'fN'); }).join('') + txt(269, 160, 'Tuta absoluta', 'ts tm') + txt(269, 172, 'pomodoro', 'ts tm') +
        txt(180, 202, 'cambia la forma, non il metodo: la larva sta dentro', 'ts tm'));
      o += g('3', txt(180, 20, 'dall\'uovo alla mina', 'tb tm') + txt(180, 36, 'esempio: la Tuta absoluta sul pomodoro', 'ts tm') +
        rect(10, 48, 108, 118, 'fW sN w1', 10) + txt(64, 64, '1 uova', 'tb tm') + fogliaTop(22, 118, 84, 'fL3', 0) + I.uovo(48, 108, 'fW sN w1', 1.1) + I.uovo(60, 120, 'fW sN w1', 1.1) + I.uovo(72, 110, 'fW sN w1', 1.1) + txt(64, 148, 'sulla pagina', 'ts tm') + txt(64, 160, 'superiore delle foglie', 'ts tm') +
        rect(126, 48, 108, 118, 'fW sN w1', 10) + txt(180, 64, '2 la larva entra', 'tb tm') + fogliaTop(138, 118, 84, 'fL3', 0) + ell(172, 112, 10, 3.4, 'fY sA w1') + path('M176,112 C184,104 196,106 204,112', 'nf sA w2') + txt(180, 148, 'dopo 4-5 giorni', 'ts tm') + txt(180, 160, 'penetra nella foglia', 'ts tm') +
        rect(244, 48, 108, 118, 'fW sN w1', 10) + txt(298, 64, '3 mine', 'tb tm') + fogliaTop(256, 118, 84, 'fL3', 0) + path('M284,110 C292,92 312,96 318,108 C322,120 308,130 292,128 C280,126 276,118 284,110Z', 'fA o8') + txt(298, 148, 'mine sottili', 'ts tm') + txt(298, 160, 'e irregolari', 'ts tm') +
        arrow(118, 106, 126, 106, 'N') + arrow(234, 106, 242, 106, 'N') + txt(180, 190, 'quando la larva è matura esce dalla mina e si trasforma in pupa', 'ts tm') + txt(180, 206, 'la minatrice degli agrumi ripiega la foglia', 'ts tm'));
      o += g('4', txt(180, 20, 'guarda la foglia controluce', 'tb tm') + txt(180, 36, 'la mina è trasparente: si vede la larva e gli escrementi', 'ts tm') +
        H.sole(300, 70, 14) + path('M278,86 L240,100', 'nf sY w3 tratti') + fogliaTop(36, 130, 230, 'fL4', -4) + path('M70,124 C100,100 130,146 160,118 C190,92 206,140 236,112', 'nf sY w5 o8') + circ(236, 112, 5, 'fY sA w1') + [[100, 116], [130, 134], [160, 120], [190, 112]].map(function (p) { return circ(p[0], p[1], 1.4, 'fN'); }).join('') +
        txt(250, 154, 'larva', 'tb tm') + txt(124, 160, 'escrementi neri', 'ts tm') + txt(180, 200, 'senza luce dietro la mina si vede solo una scia chiara', 'ts tm'));
      o += g('5', txt(180, 20, 'quando e come controllare', 'tb tm') +
        rect(8, 38, 166, 124, 'fW sN w1', 10) + txt(91, 54, 'foglie tenere', 'tb tm') + path('M34,150 C34,110 34,100 36,80', 'sL2 w3 nf') + fogliaTop(36, 100, 36, 'fL4', -40) + fogliaTop(36, 118, 36, 'fL4', 220) + fogliaTop(36, 136, 36, 'fL3', -30) + path('M52,104 C56,94 64,98 64,106', 'nf sA w1') + txt(120, 92, 'vivai e impianti', 'ts tm') + txt(120, 105, 'giovani; germogli', 'ts tm') + txt(120, 118, 'di primavera', 'ts tm') + txt(120, 131, 'e di estate', 'ts tm') +
        rect(186, 38, 166, 124, 'fW sN w1', 10) + txt(269, 54, 'molte generazioni', 'tb tm') + I.cartoncino(224, 106, 40, 60, 'fY', [[0.3, 0.2], [0.6, 0.4], [0.4, 0.7]]) + txt(300, 94, 'trappole gialle', 'ts tm') + txt(300, 107, 'per gli adulti', 'ts tm') + txt(300, 126, 'gradi giorno:', 'ts tm') + txt(300, 138, 'prevedono la schiusa', 'ts tm') +
        txt(180, 188, 'la Tuta resta attiva anche nell\'inverno mediterraneo', 'tb tm') + txt(180, 204, 'conta le foglie con mine su un campione', 'ts tm'));
      return svg(o, S.minatrici.etichetta);
    }
  };

  // ================================================================ mosche della frutta
  S.mosche_frutta = {
    passi: 5, etichetta: 'Nelle mosche della frutta la femmina punge il frutto e depone l\'uovo; la larva scava la polpa e il frutto marcisce o cade; la larva matura esce per diventare pupa; mosca delle olive e mosca mediterranea della frutta; si controllano con trappole e campioni di frutti e si interviene prima che la larva entri nel frutto',
    svg: function () {
      var oliva = function (px, py, s) { return at(px, py, H.scala(s || 1, ell(0, 0, 16, 22, 'fL2') + ell(-5, -6, 4, 8, 'fL4 o6', 20))); };
      var o = '';
      o += g('1', txt(180, 20, 'la femmina punge il frutto', 'tb tm') + txt(180, 36, 'e depone l\'uovo sotto la buccia', 'ts tm') +
        oliva(100, 112, 2.2) + I.mosca(158, 82, 2.4, -120, false) + circ(128, 100, 3, 'fW sN w1') + txt(100, 190, 'mosca delle olive', 'tb tm') + txt(100, 203, 'punture triangolari', 'ts tm') +
        H.frutto(270, 114, 34, 'fO') + I.mosca(316, 78, 2.4, -50, true) + circ(246, 104, 3, 'fW sN w1') + txt(270, 190, 'mosca mediterranea', 'tb tm') + txt(270, 203, 'ali con bande gialle', 'ts tm'));
      o += g('2', txt(180, 20, 'la larva scava la polpa', 'tb tm') + txt(180, 36, 'il frutto si rovina, marcisce o cade', 'ts tm') +
        ell(110, 112, 40, 56, 'fL2 sL2 w2') + ell(110, 112, 14, 32, 'fA o6') + path('M96,84 C116,96 90,116 112,130', 'nf sA w3') + ell(112, 132, 12, 4.2, 'fY sA w1') + circ(100, 132, 4, 'fY sA w1') +
        txt(210, 80, 'larva', 'tb tm') + line(190, 86, 124, 128, 'sN w1') + txt(210, 112, 'polpa rosa:', 'ts tm') + txt(210, 125, 'galleria scura', 'ts tm') +
        H.frutto(280, 128, 30, 'fO') + path('M262,126 q10,-8 20,2 q8,8 -4,18', 'nf sA w3') + txt(280, 178, 'frutto che marcisce', 'ts tm') +
        txt(180, 206, 'la larva è dentro: da fuori si vede solo la puntura', 'tb tm'));
      o += g('3', txt(180, 20, 'il ciclo', 'tb tm') + txt(180, 36, 'uovo e larva dentro il frutto, pupa fuori', 'ts tm') +
        rect(8, 48, 82, 118, 'fW sN w1', 10) + txt(49, 64, 'uovo', 'tb tm') + ell(49, 110, 22, 28, 'fL2 sL2 w1') + circ(49, 100, 3, 'fW sN w1') + txt(49, 150, 'nel frutto', 'ts tm') +
        rect(96, 48, 82, 118, 'fW sN w1', 10) + txt(137, 64, 'larva', 'tb tm') + ell(137, 110, 22, 28, 'fL2 sL2 w1') + path('M128,98 C142,104 128,116 142,124', 'nf sA w3') + txt(137, 150, 'si nutre di polpa', 'ts tm') +
        rect(184, 48, 82, 118, 'fW sN w1', 10) + txt(225, 64, 'pupa', 'tb tm') + rect(196, 126, 58, 16, 'fA o6', 4) + I.pupa(225, 108, 1.5, 'fA') + txt(225, 154, 'fuori dal frutto', 'ts tm') +
        rect(272, 48, 82, 118, 'fW sN w1', 10) + txt(313, 64, 'adulto', 'tb tm') + I.mosca(313, 108, 2.4, 0, true) + txt(313, 150, 'vola e depone', 'ts tm') +
        arrow(90, 106, 96, 106, 'N') + arrow(178, 106, 184, 106, 'N') + arrow(266, 106, 272, 106, 'N') +
        txt(180, 192, 'più generazioni all\'anno: i frutti si riattaccano di continuo', 'ts tm'));
      o += g('4', txt(180, 20, 'come si riconoscono i danni', 'tb tm') +
        rect(8, 38, 166, 128, 'fW sN w1', 10) + txt(91, 54, 'mosca delle olive', 'tb tm') + oliva(56, 108, 1.5) + path('M50,94 l6,-6 l6,6 z', 'fN o6') + oliva(126, 108, 1.5) + circ(130, 112, 5, 'fN') +
        txt(56, 150, 'puntura', 'ts tm') + txt(56, 161, 'triangolare', 'ts tm') + txt(126, 150, 'foro di uscita', 'ts tm') + txt(126, 161, 'tondo', 'ts tm') +
        rect(186, 38, 166, 128, 'fW sN w1', 10) + txt(269, 54, 'mosca mediterranea', 'tb tm') + H.frutto(224, 104, 22, 'fO') + H.frutto(272, 106, 20, 'fY') + H.frutto(318, 104, 18, 'fK') + txt(224, 144, 'pesche', 'ts tm') + txt(270, 144, 'agrumi', 'ts tm') + txt(318, 144, 'fichi', 'ts tm') + txt(269, 161, 'e cachi', 'ts tm') +
        txt(180, 192, 'attacca centinaia di frutti e ortaggi diversi', 'tb tm') + txt(180, 208, 'i frutti cadono o non si vendono', 'ts tm'));
      o += g('5', txt(180, 20, 'come si controllano', 'tb tm') +
        rect(8, 38, 108, 124, 'fW sN w1', 10) + txt(62, 54, 'trappole', 'tb tm') + rect(34, 70, 56, 46, 'fY sN w2', 8) + I.mosca(62, 96, 1.5, 0, false) + txt(62, 134, 'alimentari o gialle', 'ts tm') + txt(62, 147, 'catturano gli adulti', 'ts tm') +
        rect(126, 38, 108, 124, 'fW sN w1', 10) + txt(180, 54, 'campione di frutti', 'tb tm') + oliva(150, 100, 0.9) + oliva(180, 100, 0.9) + oliva(210, 100, 0.9) + path('M144,98 l6,-6 l6,6 z', 'fN o6') + txt(180, 134, 'si contano punture', 'ts tm') + txt(180, 147, 'e larve vive', 'ts tm') +
        rect(244, 38, 108, 124, 'fK o8', 10) + txt(298, 60, 'il momento', 'tw tb tm') + txt(298, 82, 'alla schiusa delle uova,', 'tw ts tm') + txt(298, 95, 'prima che la larva', 'tw ts tm') + txt(298, 108, 'entri nel frutto', 'tw ts tm') + txt(298, 138, 'poi la larva è protetta', 'tw ts tm') +
        txt(180, 190, 'la soglia è nel Disciplinare', 'tb tm') + txt(180, 206, 'contro gli adulti: trappole, esche, confusione sessuale', 'ts tm'));
      return svg(o, S.mosche_frutta.etichetta);
    }
  };

})(typeof window !== 'undefined' ? window : this);
