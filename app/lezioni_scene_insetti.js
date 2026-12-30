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
  // ---------------------------------------------------------------- pezzi per le lezioni sui capitoli minori
  // larva senza zampe e senza capo distinto (asticciola): a destra l'estremità più sottile
  I.asticciola = function (x, y, s, rot, c) {
    return at(x, y, gira(rot, s, path('M-9,0 C-8,-3.2 3,-3.6 9,-0.8 C10,0 10,0 9,0.8 C3,3.6 -8,3.2 -9,0Z', c || 'fW sN w1') +
      line(-4.5, -3.1, -4.5, 3.1, 'sN w1 o6') + line(-0.5, -3.4, -0.5, 3.4, 'sN w1 o6') + line(3.5, -2.9, 3.5, 2.9, 'sN w1 o6')));
  };
  // chiocciola (guscio a spirale) e limaccia, rivolte a sinistra
  I.lumaca = function (x, y, s) {
    return at(x, y, gira(0, s, ell(3, 6, 15, 3.2, 'fY sN w1') + circ(-14, 3.6, 3.4, 'fY sN w1') + line(-15, 1.4, -18, -5, 'sN w1') + line(-12.6, 1, -13.6, -5.6, 'sN w1') + circ(-18, -5.6, 1, 'fN') + circ(-13.6, -6.2, 1, 'fN') +
      circ(4, -1, 8.6, 'fA sN w1') + circ(4, -1, 5.4, 'nf sN w1') + circ(4, -1, 2.2, 'nf sN w1')));
  };
  I.limaccia = function (x, y, s) {
    return at(x, y, gira(0, s, path('M-17,6.4 C-16,-2.6 -5,-5.6 6,-4 C14,-3 20,1.6 23,6.4Z', 'fG sN w1') + ell(-7, -1.4, 7, 3, 'fG sN w1 o8') + line(-16.6, 1, -20.6, -5, 'sN w1') + line(-13.4, 0, -16.4, -6.2, 'sN w1') + circ(-20.6, -5.4, 1, 'fN') + circ(-16.4, -6.6, 1, 'fN')));
  };
  // forbicina: corpo allungato bruno e due pinze in fondo (a destra)
  I.forbicina = function (x, y, s, rot) {
    var z = '', i;
    for (i = 0; i < 3; i++) z += line(-6 + i * 5, 2, -8 + i * 5, 6.4, 'sN w1') + line(-6 + i * 5, -2, -8 + i * 5, -6.4, 'sN w1');
    return at(x, y, gira(rot, s, z + ell(0, 0, 12, 3, 'fA sN w1') + circ(-13, 0, 2.6, 'fA sN w1') + line(-14.6, -1.4, -18, -4.6, 'sN w1') + line(-14.6, 1.4, -18, 4.6, 'sN w1') +
      path('M12,-1.2 C16,-5.4 20,-4.8 21.4,-1.6', 'nf sN w2') + path('M12,1.2 C16,5.4 20,4.8 21.4,1.6', 'nf sN w2')));
  };
  // grillotalpa: corpo tozzo e zampe anteriori a pala
  I.grillotalpa = function (x, y, s) {
    return at(x, y, gira(0, s, ell(4, 0, 12, 5, 'fA sN w1') + ell(-9, 0, 6.4, 4.6, 'fA sN w1') + path('M-11,-2.4 C-17,-9 -22,-7 -22.6,-2.6 C-20.4,-3.6 -17,-2.6 -14,-0.4Z', 'fN o8') + path('M-11,2.4 C-17,9 -22,7 -22.6,2.6 C-20.4,3.6 -17,2.6 -14,0.4Z', 'fN o8') +
      line(2, 4.6, 0, 10, 'sN w1') + line(9, 4.6, 11, 10, 'sN w1') + line(2, -4.6, 0, -10, 'sN w1') + line(9, -4.6, 11, -10, 'sN w1') + line(-13, -1.2, -17, -5, 'sN w1')));
  };
  // falena grande (rodilegno): c = colore delle ali, punti = macchie scure
  I.falena = function (x, y, s, c, punti) {
    var p = '';
    (punti || []).forEach(function (q) { p += circ(q[0], q[1], 1.5, 'fN'); });
    return at(x, y, gira(0, s, ell(-9, -3, 10, 5.4, c + ' sN w1', -22) + ell(9, -3, 10, 5.4, c + ' sN w1', 22) + ell(-7, 5, 7.4, 3.8, c + ' sN w1', 24) + ell(7, 5, 7.4, 3.8, c + ' sN w1', -24) + p +
      ell(0, 2, 2.4, 9, 'fN') + circ(0, -8, 2.2, 'fN') + line(-1, -10, -4, -15, 'sN w1') + line(1, -10, 4, -15, 'sN w1')));
  };
  // cinipide: vespetta nera tozza (senza ovopositore lungo)
  I.cinipide = function (x, y, s, rot) {
    return at(x, y, gira(rot, s, ell(-3.4, -3, 6, 1.8, 'fW sN w1', -28) + ell(3.4, -3, 6, 1.8, 'fW sN w1', 28) + ell(0, 4.4, 3, 4.4, 'fN') + circ(0, -0.6, 2, 'fN') + circ(0, -3.6, 1.6, 'fN') + line(-0.8, -5, -3, -8.6, 'sN w1') + line(0.8, -5, 3, -8.6, 'sN w1')));
  };
  // larva di lepidottero o di tentredine di fianco: n segmenti, 3 paia di zampe vere davanti e false zampe sui segmenti indicati
  I.larvaZampe = function (x, y, n, falseZampe, c) {
    var s = '', i;
    for (i = 0; i < n; i++) s += circ(x + i * 9, y - (i % 2) * 1.2, 5.6, (c || 'fL4') + ' sL2 w1');
    for (i = 0; i < 3; i++) s += line(x + i * 9, y + 5, x + i * 9 - 1, y + 10, 'sN w1');
    falseZampe.forEach(function (k) { s += rect(x + k * 9 - 1.8, y + 4.6, 3.6, 6, 'fA sN w1', 1); });
    return s + circ(x - 8, y + 1, 4.4, 'fN') + circ(x - 9.6, y, 1, 'fW');
  };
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


  var rot = function (a, inner) { return '<g transform="rotate(' + a + ')">' + inner + '</g>'; };

  // ================================================================ tignole e tortrici
  S.tignole = {
    passi: 6, etichetta: 'Le tignole sono piccole farfalle: dall\'uovo nasce una larva che entra nei frutti o nei germogli e lascia un foro con la rosura (carpocapsa nelle mele, tignola orientale nel pesco, tignoletta e tignola nei grappoli); la tignola dell\'olivo ha tre generazioni (foglie, fiori, frutti); la carpocapsa passa l\'inverno come larva in un bozzolo; trappole a feromoni e gradi giorno dicono quando intervenire, alla schiusa, prima che la larva entri nel frutto',
    svg: function () {
      var o = '';
      var cella = function (x0, titolo, inner) { return rect(x0, 48, 78, 112, 'fW sN w1', 10) + txt(x0 + 39, 64, titolo, 'tb tm') + inner; };
      o += g('1', txt(180, 20, 'piccole farfalle, larve che scavano', 'tb tm') + txt(180, 36, 'metamorfosi completa: uovo, larva, pupa, adulto', 'ts tm') +
        cella(12, 'uovo', I.uovo(51, 100, 'fW sN w1', 3.6) + txt(51, 142, 'sulla pianta', 'ts tm')) +
        cella(98, 'larva', H.bruco(119, 102, 5, 'fO') + txt(137, 142, 'scava e rode', 'ts tm')) +
        cella(184, 'pupa', I.pupa(223, 102, 2.2, 'fA') + txt(223, 142, 'si trasforma', 'ts tm')) +
        cella(270, 'adulto', I.tignola(309, 106, 2.2, 0) + txt(309, 142, 'vola e depone', 'ts tm')) +
        arrow(90, 104, 98, 104, 'N') + arrow(176, 104, 184, 104, 'N') + arrow(262, 104, 270, 104, 'N') +
        txt(180, 186, 'il danno lo fa la larva, dentro frutti e germogli', 'tb tm') + txt(180, 202, 'l\'adulto vola e depone nuove uova', 'ts tm'));
      o += g('2', txt(180, 20, 'la larva entra nel frutto', 'tb tm') + txt(180, 36, 'e lascia un foro con la rosura', 'ts tm') +
        H.frutto(100, 120, 56, 'fL3') + ell(104, 132, 13, 18, 'fW sN w1 o6') + path('M68,86 C82,92 94,104 104,114', 'nf sA w6 o8') +
        at(80, 98, rot(38, H.bruco(0, 0, 4, 'fO', 1))) + circ(68, 86, 5, 'fA') + [[75, 78], [80, 83], [72, 74], [82, 75], [63, 78]].map(function (p) { return circ(p[0], p[1], 1.7, 'fA'); }).join('') +
        line(190, 82, 80, 84, 'sN w1 tratti') + txt(262, 74, 'foro d\'ingresso', 'tb tm') + txt(262, 87, 'con la rosura', 'ts tm') +
        line(190, 130, 112, 114, 'sN w1 tratti') + txt(262, 124, 'la larva scava', 'tb tm') + txt(262, 137, 'dentro il frutto', 'ts tm') +
        txt(180, 200, 'dentro il frutto la larva è protetta', 'tb tm') + txt(180, 214, 'va colpita prima che entri', 'ts tm'));
      var pan = function (x0, inner) { return rect(x0, 46, 108, 116, 'fW sN w1', 10) + inner; };
      o += g('3', txt(180, 20, 'dove si vedono i danni', 'tb tm') + txt(180, 36, 'foro, germoglio che appassisce, fili di seta', 'ts tm') +
        pan(8, txt(62, 62, 'mela', 'tb tm') + H.frutto(62, 100, 26, 'fL3') + circ(52, 92, 4, 'fA') + [[57, 87], [60, 92], [54, 85]].map(function (p) { return circ(p[0], p[1], 1.3, 'fA'); }).join('') + txt(62, 142, 'carpocapsa:', 'ts tm') + txt(62, 154, 'foro con rosura', 'ts tm')) +
        pan(126, txt(180, 62, 'pesco', 'tb tm') + path('M140,136 C156,124 168,112 184,98', 'nf sA w3') + ell(152, 122, 11, 4, 'fL3', -50) + ell(166, 112, 11, 4, 'fL3', -40) + path('M184,98 C196,92 204,98 206,112', 'nf sA w3') + ell(194, 106, 9, 3.4, 'fA o8', 70) + ell(204, 116, 9, 3.4, 'fA o8', 85) + txt(180, 142, 'tignola orientale:', 'ts tm') + txt(180, 154, 'germoglio appassito', 'ts tm')) +
        pan(244, txt(298, 62, 'vite', 'tb tm') + H.grappolo(298, 90, 2.4, 'fS') + path('M276,84 C290,96 304,104 320,108 M280,96 C294,102 308,112 316,120 M284,76 C296,80 310,86 322,94', 'nf sN w1 o6') + circ(290, 98, 2, 'fA') + circ(306, 108, 2, 'fA') + txt(298, 142, 'tignoletta e tignola:', 'ts tm') + txt(298, 154, 'fili sericei, acini rosi', 'ts tm')) +
        txt(180, 190, 'cerca un foro, una rosura o un filo di seta', 'tb tm') + txt(180, 206, 'la larva è dentro o vicina', 'ts tm'));
      var foglia = function (x, y, rotaz) { return ell(x, y, 30, 5.4, 'fL2 sL2 w1', rotaz); };
      o += g('4', txt(180, 20, 'tignola dell\'olivo: tre generazioni', 'tb tm') + txt(180, 36, 'una sulle foglie, una sui fiori, una sui frutti', 'ts tm') +
        pan(8, txt(62, 62, '1ª: foglie', 'tb tm') + foglia(62, 100, -14) + foglia(62, 118, 10) + path('M46,104 C52,98 58,100 60,106', 'nf sA w1') + txt(62, 148, 'larve nelle foglie', 'ts tm')) +
        pan(126, txt(180, 62, '2ª: fiori', 'tb tm') + path('M180,138 L180,96', 'nf sL2 w2') + [[168, 92], [176, 84], [186, 86], [192, 94], [172, 100], [184, 98], [178, 92], [188, 104], [170, 108]].map(function (p) { return circ(p[0], p[1], 3, 'fW sN w1'); }).join('') + ell(160, 118, 14, 3.6, 'fL2 sL2 w1', -20) + txt(180, 148, 'larve nei fiori', 'ts tm')) +
        pan(244, txt(298, 62, '3ª: frutti', 'tb tm') + ell(280, 98, 9, 13, 'fL2 sL2 w1', 20) + circ(278, 92, 2.4, 'fN') + ell(318, 124, 9, 13, 'fL2 sL2 w1', 70) + ell(296, 128, 9, 13, 'fL2 sL2 w1', 100) + line(262, 134, 334, 134, 'sA w2') + path('M296,110 L300,118', 'nf sN w1 tratti') + txt(298, 80, 'olive forate', 'ts tm') + txt(298, 152, 'olive cadute', 'ts tm')) +
        txt(180, 186, 'le olive colpite cadono a inizio estate', 'tb tm') + txt(180, 202, 'con le trappole segui i voli di ogni generazione', 'ts tm'));
      o += g('5', txt(180, 20, 'l\'inverno della carpocapsa', 'tb tm') + txt(180, 36, 'esempio: la carpocapsa del melo', 'ts tm') +
        pan(8, txt(62, 62, 'inverno', 'tb tm') + rect(18, 78, 88, 54, 'fA', 4) + [[26, 78, 26, 132], [44, 78, 44, 132], [62, 78, 62, 132], [80, 78, 80, 132], [96, 78, 96, 132]].map(function (l) { return line(l[0], l[1], l[2], l[3], 'sA w1 o6'); }).join('') + ell(62, 104, 20, 9, 'fW sN w1') + at(50, 105, H.scala(0.62, H.bruco(0, 0, 4, 'fO', 1))) + txt(62, 146, 'larva in un bozzolo', 'ts tm') + txt(62, 158, 'sotto la corteccia', 'ts tm')) +
        pan(126, txt(180, 62, 'primavera', 'tb tm') + H.termometro(152, 118, 0.7) + I.pupa(198, 96, 2, 'fA') + txt(152, 142, '> 10 °C', 'ts tm') + txt(198, 128, 'pupa', 'ts tm') + txt(180, 154, 'per 7-30 giorni', 'ts tm')) +
        pan(244, txt(298, 62, 'poi gli adulti', 'tb tm') + I.tignola(298, 100, 2.2, 0) + txt(298, 138, '100 gradi giorno', 'ts tm') + txt(298, 150, 'dal 1° gennaio', 'ts tm')) +
        arrow(116, 100, 126, 100, 'N') + arrow(234, 100, 244, 100, 'N') +
        txt(180, 186, 'di solito a fine aprile, ma i tempi cambiano', 'tb tm') + txt(180, 202, 'con la temperatura e con l\'annata', 'ts tm'));
      o += g('6', txt(180, 20, 'come si controllano', 'tb tm') +
        pan(8, txt(62, 62, 'trappole', 'tb tm') + I.trappolaFer(62, 92, 1.1) + txt(62, 120, 'a feromoni:', 'ts tm') + txt(62, 132, 'prendono i maschi;', 'ts tm') + txt(62, 144, 'il picco dei voli', 'ts tm') + txt(62, 156, 'dice quando guardare', 'ts tm')) +
        pan(126, txt(180, 62, 'gradi giorno', 'tb tm') + H.termometro(180, 108, 0.6) + txt(180, 130, 'la somma del caldo', 'ts tm') + txt(180, 142, 'prevede la schiusa', 'ts tm') + txt(180, 154, 'delle uova', 'ts tm')) +
        rect(244, 46, 108, 116, 'fK o8', 10) + txt(298, 62, 'il momento', 'tw tb tm') + txt(298, 90, 'alla schiusa,', 'tw ts tm') + txt(298, 104, 'prima che la larva', 'tw ts tm') + txt(298, 118, 'entri nel frutto', 'tw ts tm') + txt(298, 146, 'poi è protetta', 'tw ts tm') +
        txt(180, 188, 'contro gli adulti: trappole, esche, confusione sessuale', 'tb tm') + txt(180, 204, 'soglie e prodotti sono nel Disciplinare', 'ts tm'));
      return svg(o, S.tignole.etichetta);
    }
  };

  // ================================================================ nottue e altri bruchi
  S.bruchi = {
    passi: 5, etichetta: 'I bruchi che rodono foglie e frutti sono spesso notturni: di giorno si nascondono nel terreno o tra le foglie; la nottua del pomodoro fa fori tondi nelle bacche verdi, le nottue terricole tagliano le piantine al colletto, la cavolaia e la tignola delle crucifere bucano le foglie dei cavoli fino alle sole nervature; si controllano con trappole a feromoni e controllo visivo, e il Bt agisce solo se il bruco lo mangia',
    svg: function () {
      var o = '';
      var pan = function (x0, w, inner) { return rect(x0, 44, w, 122, 'fW sN w1', 10) + inner; };
      o += g('1', txt(180, 20, 'bruchi che rodono, spesso di notte', 'tb tm') +
        pan(8, 168, txt(92, 60, 'di giorno', 'tb tm') + H.sole(144, 82, 9) + path('M62,120 C62,104 62,94 62,86', 'nf sL2 w2') + fogliaTop(62, 96, 34, 'fL3', -25) + fogliaTop(62, 106, 30, 'fL2', 205) + rect(20, 120, 144, 26, 'fA o6', 6) + at(40, 134, H.scala(0.8, H.bruco(0, 0, 5, 'fO', 1))) + txt(92, 160, 'nascosti nel terreno', 'ts tm')) +
        pan(184, 168, txt(268, 60, 'di notte', 'tb tm') + H.luna(322, 82, 9) + fogliaTop(198, 118, 124, 'fL3', 0) + [[238, 93], [254, 90], [272, 92], [290, 97]].map(function (p) { return circ(p[0], p[1], 6, 'fW'); }).join('') + H.bruco(220, 114, 5, 'fO') + txt(268, 160, 'rodono foglie e frutti', 'ts tm')) +
        txt(180, 192, 'si vedono i danni, raramente il bruco', 'tb tm') + txt(180, 208, 'cerca rosure, fori ed escrementi', 'ts tm'));
      o += g('2', txt(180, 20, 'nottua del pomodoro (Helicoverpa)', 'tb tm') + txt(180, 36, 'fori tondi nelle bacche verdi', 'ts tm') +
        H.frutto(100, 118, 46, 'fL3') + circ(84, 104, 9, 'fA') + circ(84, 104, 6, 'fN') + [[72, 94], [76, 112], [96, 112], [70, 102], [94, 94]].map(function (p) { return circ(p[0], p[1], 1.6, 'fA'); }).join('') + at(86, 102, rot(-50, H.bruco(0, 0, 3, 'fO', 1))) +
        circ(272, 152, 20, 'fL3 sL2 w1') + ell(272, 152, 12, 11, 'fW o8') + [[266, 146], [278, 150], [268, 158]].map(function (p) { return circ(p[0], p[1], 1.2, 'fL2'); }).join('') + at(262, 156, H.scala(0.7, H.bruco(0, 0, 4, 'fO', 1))) +
        txt(270, 70, 'fori tondi', 'tb tm') + txt(270, 83, 'nelle bacche verdi', 'ts tm') + txt(270, 102, 'rosura e escrementi', 'ts tm') + txt(270, 124, 'aperta: la larva è dentro', 'ts tm') +
        txt(180, 200, 'il foro è l\'ingresso della larva', 'tb tm') + txt(180, 214, 'dentro il frutto è protetta', 'ts tm'));
      o += g('3', txt(180, 20, 'nottue terricole', 'tb tm') + txt(180, 36, 'tagliano le piantine al colletto', 'ts tm') +
        rect(12, 120, 336, 56, 'fA o6', 0) + line(12, 120, 348, 120, 'sA w2') +
        line(120, 120, 120, 104, 'sL2 w3') + path('M126,114 C150,108 176,110 204,116', 'nf sL2 w3') + ell(168, 108, 14, 5, 'fL3', 8) + ell(196, 112, 12, 5, 'fL3', 20) +
        at(86, 148, H.scala(1.2, H.bruco(0, 0, 5, 'fO', 1))) + path('M110,60 L120,100', 'nf sN w1 tratti') + txt(110, 54, 'colletto', 'tb tm') + txt(180, 84, 'piantina tagliata', 'ts tm') + line(160, 90, 170, 104, 'sN w1') +
        txt(250, 146, 'di giorno il bruco', 'ts tm') + txt(250, 158, 'sta nel terreno', 'ts tm') +
        txt(180, 198, 'di notte esce e taglia lo stelo', 'tb tm') + txt(180, 212, 'la piantina cade a terra', 'ts tm'));
      var cav = function (cx, inner) { return ell(cx, 100, 44, 36, 'fL3 sL2 w1') + inner; };
      var nerv = function (cx) { var s = line(cx, 134, cx, 70, 'sL2 w2'), i; for (i = 0; i < 4; i++) s += line(cx, 126 - i * 14, cx - 24 + i * 3, 114 - i * 16, 'sL2 w1') + line(cx, 126 - i * 14, cx + 24 - i * 3, 114 - i * 16, 'sL2 w1'); return s; };
      o += g('4', txt(180, 20, 'cavolaia e tignola delle crucifere', 'tb tm') + txt(180, 36, 'fori nelle foglie dei cavoli fino alle sole nervature', 'ts tm') +
        cav(66, nerv(66)) +
        cav(180, [[160, 90], [188, 82], [196, 106], [168, 116], [150, 104], [182, 126]].map(function (p, i) { return circ(p[0], p[1], 4 + (i % 3) * 1.6, 'fW'); }).join('') + nerv(180) + H.bruco(166, 104, 3, 'fL4') + at(190, 120, H.scala(0.8, H.bruco(0, 0, 3, 'fY', 1)))) +
        ell(294, 100, 44, 36, 'fW o3') + nerv(294) + [[272, 100], [316, 92], [300, 118]].map(function (p) { return circ(p[0], p[1], 3, 'fL3'); }).join('') +
        arrow(116, 100, 134, 100, 'N') + arrow(228, 100, 246, 100, 'N') +
        txt(66, 160, 'foglia intera', 'ts tm') + txt(180, 160, 'fori e bruchi', 'ts tm') + txt(294, 160, 'restano le nervature', 'ts tm') +
        txt(180, 200, 'cerca i bruchi sulle foglie bucate', 'tb tm'));
      o += g('5', txt(180, 20, 'come si controllano', 'tb tm') +
        pan(8, 108, txt(62, 60, 'trappole', 'tb tm') + I.trappolaFer(62, 94, 1.1) + txt(62, 124, 'a feromoni: prendono', 'ts tm') + txt(62, 136, 'i maschi di tortrici,', 'ts tm') + txt(62, 148, 'tignole e nottue', 'ts tm')) +
        pan(126, 108, txt(180, 60, 'controllo visivo', 'tb tm') + H.lente(168, 92, 14) + fogliaTop(160, 112, 40, 'fL3', 0) + txt(180, 130, 'rosure, fori con rosura,', 'ts tm') + txt(180, 142, 'foglie legate dalla seta,', 'ts tm') + txt(180, 154, 'escrementi', 'ts tm')) +
        rect(244, 44, 108, 122, 'fK o8', 10) + txt(298, 60, 'Bt', 'tw tb tm') + txt(298, 86, 'agisce solo se il', 'tw ts tm') + txt(298, 99, 'bruco lo mangia:', 'tw ts tm') + txt(298, 112, 'deve stare sulla', 'tw ts tm') + txt(298, 125, 'foglia che rode', 'tw ts tm') + txt(298, 152, 'lezione sui prodotti', 'tw ts tm') +
        txt(180, 192, 'trattare sullo stadio giusto', 'tb tm') + txt(180, 208, 'ovicida o larvicida alla schiusa delle uova', 'ts tm'));
      return svg(o, S.bruchi.etichetta);
    }
  };

  // ================================================================ coleotteri
  S.coleotteri = {
    passi: 5, etichetta: 'I coleotteri hanno le ali anteriori dure (elitre) che coprono il corpo; adulti e larve possono essere dannosi; i punteruoli e i curculionidi hanno il capo allungato a rostro (punteruolo rosso delle palme, oziorrinco che rode a semicerchio i margini delle foglie); gli scolitidi fanno piccoli fori sui rami con rosura e le altiche forellini rotondi sulle foglie; le larve nel terreno (ferretti, vermi bianchi) rodono radici e tuberi',
    svg: function () {
      var o = '';
      var pan = function (x0, w, inner) { return rect(x0, 44, w, 122, 'fW sN w1', 10) + inner; };
      o += g('1', txt(180, 20, 'coleotteri: ali anteriori dure', 'tb tm') + txt(180, 36, 'le elitre coprono il corpo come uno scudo', 'ts tm') +
        I.coleottero(96, 112, 4.6, 'fA', 0) + line(112, 112, 180, 100, 'sN w1 tratti') + txt(256, 96, 'elitre', 'tb tm') + txt(256, 109, 'ali anteriori dure', 'ts tm') + txt(256, 121, 'che coprono il corpo', 'ts tm') +
        txt(180, 190, 'adulti e larve possono essere entrambi dannosi', 'tb tm') + txt(180, 206, 'metamorfosi completa: la larva è molto diversa', 'ts tm'));
      o += g('2', txt(180, 20, 'punteruoli e curculionidi', 'tb tm') + txt(180, 36, 'il capo è allungato a rostro', 'ts tm') +
        pan(8, 168, I.punteruolo(74, 108, 2.4, 'fK', 0) + line(86, 52, 130, 62, 'sN w1 tratti') + txt(152, 66, 'rostro', 'tb tm') + txt(92, 148, 'punteruolo rosso', 'tb tm') + txt(92, 160, 'delle palme', 'ts tm')) +
        pan(184, 168, path('M200,108 C220,68 300,68 330,108 C300,142 220,142 200,108Z', 'fL3 sL2 w1') + line(204, 108, 326, 108, 'sL2 w1') + [[244, 80], [260, 77], [276, 79]].map(function (p) { return circ(p[0], p[1], 6, 'fW'); }).join('') + I.coleottero(300, 74, 1.5, 'fN', 220) + txt(268, 148, 'oziorrinco: rode a semicerchio', 'ts tm') + txt(268, 160, 'i margini delle foglie', 'ts tm')) +
        txt(180, 192, 'dal rostro si riconoscono i punteruoli', 'tb tm') + txt(180, 208, 'il danno è sulle foglie o dentro il fusto', 'ts tm'));
      var riga = function (y, icona, nome, nota) { return icona + txt(206, y - 2, nome, 'tb') + (nota ? txt(206, y + 10, nota, 'ts') : ''); };
      o += g('3', txt(180, 20, 'punteruolo rosso: dentro la palma', 'tb tm') + txt(180, 36, 'la larva scava gallerie lungo il fusto', 'ts tm') +
        rect(36, 48, 80, 124, 'fA sA w2', 8) + [[50, 48, 50, 172], [66, 48, 66, 172], [82, 48, 82, 172], [98, 48, 98, 172]].map(function (l) { return line(l[0], l[1], l[2], l[3], 'sA w1 o6'); }).join('') +
        path('M60,64 C80,74 52,94 78,108 C96,120 70,134 84,146', 'nf sN w5 o8') + at(66, 100, H.scala(0.9, H.bruco(0, 0, 4, 'fY', 1))) + ell(80, 152, 14, 8, 'fW sN w1') + line(70, 150, 90, 154, 'sA w1') + line(72, 156, 88, 148, 'sA w1') +
        riga(66, I.uovo(176, 62, 'fW sN w1', 3.4), 'uovo') + riga(100, at(172, 98, H.scala(0.8, H.bruco(0, 0, 4, 'fY', 1))), 'larva', 'scava gallerie nel fusto') +
        riga(134, I.pupa(180, 132, 1.7, 'fA'), 'pupa', 'in un bozzolo di fibre') + riga(166, I.punteruolo(178, 168, 1.2, 'fK', 90), 'adulto') +
        txt(180, 200, 'all\'inizio non ci sono segni visibili', 'tb tm') + txt(180, 214, 'e questo favorisce la diffusione', 'ts tm'));
      o += g('4', txt(180, 20, 'scolitidi e altiche', 'tb tm') + txt(180, 36, 'piccoli coleotteri, danni piccoli ma riconoscibili', 'ts tm') +
        pan(8, 168, line(26, 148, 150, 86, 'sA w8') + [[56, 133], [76, 123], [96, 113], [116, 103], [136, 93]].map(function (p) { return circ(p[0], p[1] - 3, 1.7, 'fN') + circ(p[0] + 2, p[1] + 5, 1.1, 'fA o8') + circ(p[0] - 2, p[1] + 8, 1, 'fA o8'); }).join('') + txt(92, 146, 'scolitidi', 'tb tm') + txt(92, 158, 'piccoli fori con rosura', 'ts tm')) +
        pan(184, 168, fogliaTop(204, 106, 124, 'fL3', 0) + [[236, 98], [252, 112], [270, 96], [288, 106], [262, 104], [306, 100]].map(function (p) { return circ(p[0], p[1], 2.2, 'fW'); }).join('') + I.coleottero(318, 70, 1.3, 'fT', 30) + txt(268, 146, 'altiche', 'tb tm') + txt(268, 158, 'forellini rotondi', 'ts tm')) +
        txt(180, 192, 'fleotribo e ilesino sull\'olivo', 'tb tm') + txt(180, 208, 'la lente aiuta a vedere l\'insetto', 'ts tm'));
      o += g('5', txt(180, 20, 'larve nel terreno', 'tb tm') + txt(180, 36, 'ferretti e vermi bianchi rodono radici e tuberi', 'ts tm') +
        rect(12, 96, 336, 78, 'fA o6', 0) + line(12, 96, 348, 96, 'sA w2') + line(60, 96, 60, 66, 'sL2 w3') + ell(48, 76, 12, 5, 'fL3', 30) + ell(74, 70, 12, 5, 'fL3', -30) +
        line(60, 96, 40, 120, 'sA w1') + line(60, 96, 60, 124, 'sA w1') + line(60, 96, 82, 122, 'sA w1') +
        ell(150, 130, 36, 24, 'fY sA w1') + [[134, 122], [150, 138], [164, 124], [142, 134]].map(function (p) { return ell(p[0], p[1], 3.4, 2.4, 'fA'); }).join('') +
        rect(216, 122, 50, 7, 'fY sA w1', 3.5) + [226, 236, 246, 256].map(function (x) { return line(x, 122, x, 129, 'sA w1'); }).join('') + line(216, 125, 208, 122, 'sA w1') +
        path('M312,116 C290,116 290,148 312,148', 'nf sN w8') + path('M312,116 C290,116 290,148 312,148', 'nf sW w6') + circ(314, 116, 5, 'fA sN w1') +
        txt(150, 168, 'tubero rosicchiato', 'ts tm') + txt(242, 150, 'ferretto', 'tb tm') + txt(296, 168, 'verme bianco', 'tb tm') +
        txt(180, 192, 'per vederli bisogna guardare nel terreno', 'tb tm') + txt(180, 208, 'sopra la pianta mostra solo il danno', 'ts tm'));
      return svg(o, S.coleotteri.etichetta);
    }
  };


  // ---- pezzi in più per gli acari, gli insetti utili e il monitoraggio
  I.acaroLarva = function (x, y, s, c) {
    var z = '', i;
    [-1, 1].forEach(function (d) { for (i = 0; i < 3; i++) z += line(d * 2.6, -2 + i * 2.6, d * 6.2, -3.4 + i * 3.8, 'sN w1'); });
    return at(x, y, gira(0, s, z + circ(0, 0, 3.2, c || 'fK') + circ(0, -3, 1.6, c || 'fK')));
  };
  I.cocc = function (x, y, s) {
    return at(x, y, gira(0, s, ell(0, 1, 6.4, 7, 'fK') + line(0, -6, 0, 8, 'sN w1') + circ(-2.6, -1, 1.2, 'fN') + circ(2.6, 2, 1.2, 'fN') + circ(-2.4, 4, 1.1, 'fN') + circ(2.4, -2.6, 1.1, 'fN') + circ(0, -7.4, 2.8, 'fN') + line(-1, -10, -3, -13, 'sN w1') + line(1, -10, 3, -13, 'sN w1')));
  };
  I.coccLarva = function (x, y, s, rotaz) {
    var d = '', i;
    for (i = 0; i < 5; i++) d += ell(0, -8 + i * 4.4, 3, 2.6, 'fN') + circ(-2, -8 + i * 4.4, 0.9, 'fO') + circ(2, -8 + i * 4.4, 0.9, 'fO') + line(-3, -8 + i * 4.4, -5, -9 + i * 4.4, 'sN w1') + line(3, -8 + i * 4.4, 5, -9 + i * 4.4, 'sN w1');
    return at(x, y, gira(rotaz, s, d + circ(0, -11.4, 2, 'fN')));
  };
  I.sirfLarva = function (x, y, s, rotaz) { return at(x, y, gira(rotaz, s, path('M-7,0 C-6,-3.4 3,-4 8,-1 C3,3.4 -6,3.4 -7,0Z', 'fL4 sL2 w1') + line(-4, 0, 4, -0.6, 'sL2 w1 o6') + circ(7.6, -1, 0.9, 'fN'))); };
  I.crisLarva = function (x, y, s, rotaz) {
    var l = '', i;
    for (i = 0; i < 3; i++) l += line(-3 + i * 3, 2, -4 + i * 3, 5, 'sN w1') + line(-3 + i * 3, -2, -4 + i * 3, -5, 'sN w1');
    return at(x, y, gira(rotaz, s, l + ell(0, 0, 7, 2.8, 'fA sN w1') + circ(7.4, 0, 1.6, 'fA sN w1') + path('M8.6,-1 C12,-4 13.4,-2.4 11.6,-0.6 M8.6,1 C12,4 13.4,2.4 11.6,0.6', 'nf sN w1')));
  };
  I.germoglio = function (x, y, s) { return at(x, y, gira(0, s, line(0, 10, 0, -8, 'sL2 w2') + ell(-5, -1, 5, 2.4, 'fL3', -30) + ell(5, -3, 5, 2.4, 'fL3', 30) + ell(0, -9.6, 2.4, 3.8, 'fL4'))); };
  var P3 = function (i, inner) { return rect(8 + i * 118, 46, 108, 116, 'fW sN w1', 10) + inner; };
  var P2 = function (i, inner) { return rect(8 + i * 178, 44, 166, 122, 'fW sN w1', 10) + inner; };

  // ================================================================ ragnetti rossi
  S.ragnetti = {
    passi: 6, etichetta: 'I ragnetti rossi non sono insetti: hanno otto zampe e sono lunghi circa mezzo millimetro; dall\'uovo nascono una larva con sei zampe, due ninfe e l\'adulto, e a 30 gradi una generazione dura 7-10 giorni; pungono le cellule della foglia e le svuotano, per cui compaiono puntini gialli e poi la bronzatura; con attacchi forti ci sono fili di seta sui germogli; esplodono con il caldo secco, la polvere e dopo i trattamenti che uccidono gli acari predatori (fitoseidi)',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'acari: otto zampe, mezzo millimetro', 'tb tm') + txt(180, 36, 'non sono insetti: gli insetti hanno sei zampe', 'ts tm') +
        rect(10, 46, 160, 118, 'fW sN w1', 10) + txt(90, 62, 'insetto', 'tb tm') + I.formica(90, 108, 3.4, 0) + txt(90, 152, '6 zampe', 'tb tm') +
        rect(190, 46, 160, 118, 'fW sN w1', 10) + txt(270, 62, 'ragnetto rosso', 'tb tm') + I.acaro(270, 106, 5.4, 'fK') + txt(270, 152, '8 zampe', 'tb tm') + H.lente(322, 136, 8) +
        txt(180, 192, 'ragnetti rossi: circa mezzo millimetro', 'tb tm') + txt(180, 208, 'si vedono con una lente di ingrandimento', 'ts tm'));
      var cl = function (x0, titolo, sotto, inner) { return rect(x0, 48, 60, 108, 'fW sN w1', 10) + txt(x0 + 30, 64, titolo, 'tb tm') + inner + (sotto ? txt(x0 + 30, 142, sotto, 'ts tm') : ''); };
      o += g('2', txt(180, 20, 'uovo, larva, ninfe, adulto', 'tb tm') + txt(180, 36, 'la larva ha 6 zampe, ninfe e adulto ne hanno 8', 'ts tm') +
        cl(10, 'uovo', '', circ(40, 104, 6, 'fK o6 sK w1')) + cl(80, 'larva', '6 zampe', I.acaroLarva(110, 104, 2.4, 'fK')) + cl(150, 'ninfa', '8 zampe', I.acaro(180, 104, 1.9, 'fK')) +
        cl(220, 'ninfa', '8 zampe', I.acaro(250, 104, 2.4, 'fK')) + cl(290, 'adulto', '8 zampe', I.acaro(320, 104, 3, 'fK')) +
        arrow(70, 104, 80, 104, 'N') + arrow(140, 104, 150, 104, 'N') + arrow(210, 104, 220, 104, 'N') + arrow(280, 104, 290, 104, 'N') +
        H.termometro(112, 196, 0.9) + txt(236, 184, 'a 30 °C una generazione', 'tb tm') + txt(236, 198, 'dura 7-10 giorni', 'tb tm') + txt(236, 212, 'in estate le generazioni si susseguono', 'ts tm'));
      o += g('3', txt(180, 20, 'pungono le cellule e le svuotano', 'tb tm') + txt(180, 36, 'la foglia perde clorofilla: poi i puntini chiari', 'ts tm') +
        fogliaSezione(62, 74) + ell(150, 118, 11, 8, 'fW o8') + ell(138, 108, 8, 6, 'fW o7') + ell(164, 106, 8, 6, 'fW o7') + line(150, 141, 150, 118, 'sN w2') + I.acaro(150, 152, 2.4, 'fK') +
        txt(66, 166, 'acaro sul rovescio', 'ts tm') + line(116, 162, 136, 154, 'sN w1') + txt(268, 166, 'cellule svuotate', 'ts tm') + line(250, 154, 160, 124, 'sN w1 tratti') +
        txt(180, 194, 'sopra la foglia compaiono puntini chiari', 'tb tm') + txt(180, 210, 'meno clorofilla, meno fotosintesi', 'ts tm'));
      var punti = [[14, -6], [28, 2], [20, 8], [40, -8], [52, 0], [36, 10], [62, -4], [70, 6], [46, 12]];
      o += g('4', txt(180, 20, 'dal puntino al bronzo', 'tb tm') + txt(180, 36, 'foglie punteggiate di giallo, poi bronzate', 'ts tm') +
        fogliaTop(24, 104, 92, 'fL3', 0) + fogliaTop(134, 104, 92, 'fL3', 0) + punti.map(function (p) { return circ(134 + p[0], 104 + p[1], 1.8, 'fY'); }).join('') +
        fogliaTop(244, 104, 92, 'fA', 0) + punti.map(function (p) { return circ(244 + p[0], 104 + p[1], 2.4, 'fY o6'); }).join('') +
        arrow(118, 104, 132, 104, 'N') + arrow(228, 104, 242, 104, 'N') +
        txt(70, 148, 'foglia sana', 'ts tm') + txt(180, 148, 'punteggiatura gialla', 'ts tm') + txt(290, 148, 'bronzatura', 'ts tm') +
        txt(180, 186, 'con attacchi forti le foglie cadono', 'tb tm') + txt(180, 202, 'e il raccolto cala', 'ts tm'));
      o += g('5', txt(180, 20, 'fili di seta e agrumi', 'tb tm') +
        P2(0, at(30, -22, path('M40,150 C60,122 80,102 112,80', 'nf sL2 w3') + fogliaTop(58, 126, 40, 'fL3', -40) + fogliaTop(76, 110, 36, 'fL3', -30) + fogliaTop(94, 94, 30, 'fL3', -20) +
          path('M50,130 C68,112 88,118 104,98 M64,142 C86,122 102,116 130,102 M84,96 C100,102 122,100 142,90 M56,118 C70,100 90,92 112,84', 'nf sN w1 o6') + I.acaro(72, 116, 0.9, 'fK') + I.acaro(102, 104, 0.9, 'fK') + I.acaro(120, 94, 0.9, 'fK') + I.acaro(92, 120, 0.9, 'fK')) +
          txt(92, 56, 'germogli', 'tb tm') + txt(92, 148, 'fili di seta', 'tb tm') + txt(92, 160, 'sottili ragnatele', 'ts tm')) +
        P2(1, txt(269, 60, 'agrumi', 'tb tm') + fogliaTop(206, 106, 70, 'fL4', 0) + ell(246, 106, 24, 8, 'fW o6') + H.frutto(312, 98, 18, 'fO') + ell(306, 92, 7, 5, 'fW o6') + ell(318, 106, 6, 4, 'fW o6') +
          txt(269, 142, 'foglie argentee o grigie', 'ts tm') + txt(269, 154, 'e frutti scoloriti', 'ts tm')) +
        txt(180, 192, 'ragnetto rosso e acaro texano sugli agrumi', 'tb tm') + txt(180, 208, 'con attacchi forti: ragnatele sui germogli', 'ts tm'));
      o += g('6', txt(180, 20, 'quando esplodono', 'tb tm') +
        P3(0, txt(62, 62, 'caldo secco', 'tb tm') + H.sole(40, 96, 10) + H.termometro(88, 112, 0.85) + txt(62, 138, 'cicli più brevi', 'ts tm') + txt(62, 150, 'più generazioni', 'ts tm')) +
        P3(1, txt(180, 62, 'polvere', 'tb tm') + [[160, 104, 9], [176, 98, 11], [194, 104, 9], [170, 112, 8], [188, 114, 7], [204, 96, 6]].map(function (c) { return circ(c[0], c[1], c[2], 'fA o6'); }).join('') + [[150, 92], [208, 110], [166, 86], [196, 124]].map(function (p) { return circ(p[0], p[1], 1.5, 'fA'); }).join('') + txt(180, 142, 'sulle foglie', 'ts tm') + txt(180, 154, 'e sui germogli', 'ts tm')) +
        rect(244, 46, 108, 116, 'fK o8', 10) + txt(298, 62, 'senza predatori', 'tw tb tm') + I.fitoseide(298, 98, 2.2) + line(282, 82, 314, 114, 'sW w3') + line(282, 114, 314, 82, 'sW w3') + txt(298, 138, 'dopo trattamenti che', 'tw ts tm') + txt(298, 150, 'uccidono i fitoseidi', 'tw ts tm') +
        txt(180, 190, 'proteggere i predatori è la prima difesa', 'tb tm') + txt(180, 206, 'i fitoseidi sono acari che mangiano i ragnetti', 'ts tm'));
      return svg(o, S.ragnetti.etichetta);
    }
  };

  // ================================================================ eriofidi
  S.eriofidi = {
    passi: 5, etichetta: 'Gli eriofidi sono acari lunghi circa 0,2 millimetri, invisibili anche con la lente: si riconoscono dal danno; vivono liberi sulla superficie, dentro galle oppure in rifugi come le gemme; l\'erinosi della vite ha bollosità sopra la foglia e feltro bianco-rosato sotto, da non confondere con la peronospora; l\'eriofide rugginoso del pomodoro bronzo fusti e foglie basse dal basso verso l\'alto; molti sono parassiti importanti e alcuni portano virus',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'eriofidi: ancora più piccoli', 'tb tm') + txt(180, 36, 'acari allungati di circa 0,2 mm', 'ts tm') +
        P2(0, txt(91, 62, 'ragnetto rosso', 'tb tm') + I.acaro(91, 102, 4.2, 'fK') + txt(91, 144, '0,5 mm', 'tb tm') + txt(91, 156, 'si vede con la lente', 'ts tm')) +
        P2(1, txt(269, 62, 'eriofide', 'tb tm') + I.eriofide(269, 102, 2.6, 0) + circ(269, 102, 22, 'nf sN w1 tratti') + txt(269, 144, '0,2 mm', 'tb tm') + txt(269, 156, 'neppure con la lente', 'ts tm')) +
        txt(180, 190, 'si riconoscono dal danno', 'tb tm') + txt(180, 206, 'erinosi, galle, rugginosità dei frutti, foglie deformate', 'ts tm'));
      o += g('2', txt(180, 20, 'tre modi di vivere', 'tb tm') + txt(180, 36, 'in superficie, dentro galle, in rifugi come le gemme', 'ts tm') +
        P3(0, txt(62, 62, 'vagranti', 'tb tm') + fogliaTop(20, 104, 84, 'fL3', 0) + I.eriofide(46, 100, 1.2, 20) + I.eriofide(64, 108, 1.2, -10) + I.eriofide(80, 98, 1.2, 40) + I.eriofide(54, 112, 1.2, 70) + I.eriofide(86, 110, 1.2, 0) + txt(62, 142, 'vivono liberi', 'ts tm') + txt(62, 154, 'sulla foglia', 'ts tm')) +
        P3(1, txt(180, 62, 'galligeni', 'tb tm') + fogliaTop(138, 106, 84, 'fL3', 0) + circ(162, 98, 8, 'fK o8') + circ(186, 94, 6, 'fK o8') + circ(204, 100, 7, 'fK o8') + circ(162, 98, 3, 'fW o8') + I.eriofide(162, 98, 0.8, 30) + txt(180, 142, 'fanno galle', 'ts tm') + txt(180, 154, 'e vivono dentro', 'ts tm')) +
        P3(2, txt(298, 62, 'in rifugio', 'tb tm') + ell(298, 100, 14, 22, 'fA sA w1') + path('M284,92 C292,104 304,104 312,92 M286,104 C294,114 302,114 310,104 M290,116 C296,122 300,122 306,116', 'nf sN w1 o6') + I.eriofide(292, 96, 0.9, 10) + I.eriofide(304, 108, 0.9, -20) + I.eriofide(296, 118, 0.9, 30) + txt(298, 142, 'nelle gemme', 'ts tm') + txt(298, 154, 'e nelle fessure', 'ts tm')) +
        txt(180, 188, 'molti sono parassiti importanti', 'tb tm') + txt(180, 204, 'alcuni trasmettono virus alle piante', 'ts tm'));
      var buboll = function (x0, y0, w) { w = w || 64; var k = w / 64; return fogliaTop(x0, y0, w, 'fL3', 0) + [[12, -6], [26, 2], [20, 8], [38, -4], [46, 4], [32, 10], [52, -2]].map(function (p) { return circ(N(x0 + p[0] * k), N(y0 + p[1] * k), N(3.4 * k), 'fL4 sL2 w1'); }).join(''); };
      o += g('3', txt(180, 20, 'erinosi o peronospora?', 'tb tm') + txt(180, 36, 'sulla vite si somigliano: il feltro non si toglie', 'ts tm') +
        P2(0, txt(91, 60, 'erinosi (acaro)', 'tb tm') + buboll(18, 100) + fogliaTop(94, 100, 64, 'fL2', 0) + [[16, -6], [30, 2], [24, 8], [42, -4], [34, 10]].map(function (p) { return circ(94 + p[0], 100 + p[1], 6, 'fW o8') + circ(94 + p[0], 100 + p[1], 4, 'fK o3'); }).join('') +
          txt(50, 136, 'sopra: bollosità', 'ts tm') + txt(126, 136, 'sotto: feltro', 'ts tm') + txt(126, 148, 'bianco-rosato', 'ts tm') + txt(91, 158, 'il feltro non si toglie', 'ts tm')) +
        P2(1, txt(269, 60, 'peronospora (fungo)', 'tb tm') + fogliaTop(196, 100, 64, 'fL3', 0) + [[24, -2], [40, 4]].map(function (p) { return circ(196 + p[0], 100 + p[1], 8, 'fY o7 sA w1'); }).join('') + fogliaTop(272, 100, 64, 'fL2', 0) + [[16, -6], [30, 2], [24, 8], [42, -4], [34, 10], [50, 2]].map(function (p) { return circ(272 + p[0], 100 + p[1], 3.2, 'fW'); }).join('') +
          txt(228, 136, 'sopra: macchie', 'ts tm') + txt(228, 148, 'd\'olio', 'ts tm') + txt(304, 136, 'sotto: muffa', 'ts tm') + txt(304, 148, 'bianca', 'ts tm')) +
        txt(180, 192, 'non confonderle', 'tb tm') + txt(180, 208, 'senza macchie d\'olio sopra, pensa all\'erinosi', 'ts tm'));
      var foglieP = function (cx, y, c1, rot1) { return ell(cx - 18, y, 18, 6, c1, -rot1) + ell(cx + 18, y, 18, 6, c1, rot1); };
      o += g('4', txt(180, 20, 'eriofide rugginoso del pomodoro', 'tb tm') + txt(180, 36, 'fusti e foglie basse bronzati e lucidi', 'ts tm') +
        line(110, 168, 110, 60, 'sL2 w4') + foglieP(110, 150, 'fA', 20) + foglieP(110, 128, 'fA', 20) + foglieP(110, 106, 'fL4', 20) + foglieP(110, 84, 'fL3', 20) + foglieP(110, 64, 'fL3', 20) +
        arrow(212, 156, 212, 70, 'K') + txt(290, 96, 'dal basso', 'tb tm') + txt(290, 109, 'verso l\'alto', 'tb tm') + txt(290, 132, 'il bronzo sale', 'ts tm') + txt(290, 144, 'di foglia in foglia', 'ts tm') +
        txt(180, 196, 'non è una malattia da funghi: è un acaro', 'tb tm') + txt(180, 212, 'si riconosce dal colore bronzato e lucido', 'ts tm'));
      var cardE = function (x0, y0, titolo, riga, icona) { return rect(x0, y0, 170, 62, 'fW sN w1', 10) + icona + txt(x0 + 122, y0 + 26, titolo, 'tb tm') + txt(x0 + 122, y0 + 40, riga, 'ts tm'); };
      o += g('5', txt(180, 20, 'si riconoscono dal danno', 'tb tm') + txt(180, 36, 'quattro segni tipici degli eriofidi', 'ts tm') +
        cardE(6, 44, 'erinosi della vite', 'bollosità e feltro', buboll(14, 78, 56)) +
        cardE(184, 44, 'galle', 'sulle foglie', fogliaTop(192, 78, 56, 'fL3', 0) + circ(208, 72, 5, 'fK o8') + circ(222, 68, 4.4, 'fK o8') + circ(232, 76, 4.4, 'fK o8')) +
        cardE(6, 112, 'rugginosità', 'dei frutti', H.frutto(40, 144, 20, 'fL3') + ell(34, 140, 9, 6, 'fA o8') + ell(46, 150, 7, 5, 'fA o8')) +
        cardE(184, 112, 'foglie deformate', 'arricciate o piccole', path('M192,150 C200,128 224,130 236,142 C228,156 208,162 192,150Z', 'fL3 sL2 w1') + path('M200,146 C208,140 222,140 230,144', 'nf sL2 w1')) +
        txt(180, 196, 'il danno ti dice chi è passato', 'tb tm') + txt(180, 212, 'l\'acaro è troppo piccolo per essere visto', 'ts tm'));
      return svg(o, S.eriofidi.etichetta);
    }
  };


  // ================================================================ insetti utili
  S.utili = {
    passi: 5, etichetta: 'Gli insetti e gli acari utili sono i nemici naturali dei parassiti: coccinelle, sirfidi, crisope, parassitoidi, acari fitoseidi; spesso bastano loro; la coccinella passa da uovo, larva e pupa ad adulta e larve e adulte mangiano afidi; nei sirfidi e nelle crisope sono le larve a essere predatrici; i parassitoidi sono piccole vespe la cui larva vive dentro l\'ospite e lascia mummie dorate con fori d\'uscita; i trattamenti che colpiscono anche gli alleati possono far tornare i parassiti più numerosi',
    svg: function () {
      var o = '';
      var cardU = function (x0, y0, icona, nome, r1, r2) { return rect(x0, y0, 166, 46, 'fW sN w1', 10) + icona + txt(x0 + 52, y0 + 15, nome, 'tb') + txt(x0 + 52, y0 + 28, r1, 'ts') + (r2 ? txt(x0 + 52, y0 + 40, r2, 'ts') : ''); };
      o += g('1', txt(180, 20, 'gli alleati: i nemici naturali', 'tb tm') + txt(180, 36, 'tra gli insetti e gli acari c\'è chi lavora per te', 'ts tm') +
        cardU(8, 44, I.cocc(32, 67, 1.7), 'coccinella', 'larve e adulte', 'mangiano afidi') + cardU(186, 44, I.sirfide(210, 67, 1.9), 'sirfide', 'la larva', 'mangia afidi') +
        cardU(8, 94, I.crisopa(32, 117, 1.8), 'crisopa', 'la larva è', 'predatrice') + cardU(186, 94, I.parassitoide(210, 119, 1.9, 0), 'parassitoide', 'vive dentro', 'afidi e cocciniglie') +
        cardU(8, 144, I.fitoseide(32, 167, 1.9), 'fitoseide', 'acaro predatore:', 'mangia i ragnetti') + cardU(186, 144, I.formica(210, 167, 1.5, 0), 'formiche', 'allevano gli afidi e', 'disturbano gli alleati') +
        txt(180, 212, 'controlla anche i nemici naturali: spesso bastano loro', 'tb tm'));
      var cc = function (x0, titolo, sotto, inner) { return rect(x0, 48, 78, 112, 'fW sN w1', 10) + txt(x0 + 39, 64, titolo, 'tb tm') + inner + txt(x0 + 39, 142, sotto, 'ts tm'); };
      o += g('2', txt(180, 20, 'coccinelle: da uovo ad adulta', 'tb tm') + txt(180, 36, 'uovo, quattro età di larva, pupa, adulta', 'ts tm') +
        cc(12, 'uova', 'in gruppo', ell(51, 112, 26, 4, 'fL3') + [[40, 100], [48, 98], [56, 99], [63, 101]].map(function (p) { return ell(p[0], p[1], 3, 5, 'fY sA w1'); }).join('')) +
        cc(98, 'larva', 'mangia afidi', I.coccLarva(137, 102, 2.1, 90)) +
        cc(184, 'pupa', 'ferma sulla foglia', ell(223, 122, 28, 4, 'fL3') + ell(223, 108, 8, 12, 'fO sA w1') + circ(220, 104, 1.6, 'fN') + circ(226, 110, 1.6, 'fN')) +
        cc(270, 'adulta', 'mangia afidi', I.cocc(309, 104, 2.8)) +
        arrow(90, 104, 98, 104, 'N') + arrow(176, 104, 184, 104, 'N') + arrow(262, 104, 270, 104, 'N') +
        txt(180, 186, 'larva e adulta sono predatrici di afidi', 'tb tm') + txt(180, 202, 'tra gli afidi sono un buon segno', 'ts tm'));
      o += g('3', txt(180, 20, 'sirfidi e crisope', 'tb tm') + txt(180, 36, 'sono le larve a fare da predatori', 'ts tm') +
        P2(0, txt(91, 60, 'sirfide', 'tb tm') + I.sirfide(44, 98, 2.6) + fogliaTop(76, 112, 90, 'fL2', 0) + I.afide(98, 108, 'fO', 0.9, false, 0) + I.afide(146, 106, 'fO', 0.9, false, 0) + I.sirfLarva(122, 114, 3, 0) + txt(91, 142, 'la larva mangia afidi', 'ts tm') + txt(91, 154, 'uova vicino alle colonie', 'ts tm')) +
        P2(1, txt(269, 60, 'crisopa', 'tb tm') + I.crisopa(222, 96, 2.4) + I.crisLarva(286, 104, 3, 0) + [[316, 112], [324, 118], [318, 124]].map(function (p) { return circ(p[0], p[1], 3, 'fW sN w1'); }).join('') + txt(269, 142, 'larva: divora uova', 'ts tm') + txt(269, 154, 'adulto: nettare e polline', 'ts tm')) +
        txt(180, 192, 'in campo si riconoscono le larve tra gli afidi', 'tb tm') + txt(180, 208, 'se ci sono, non c\'è bisogno di aiutarle', 'ts tm'));
      o += g('4', txt(180, 20, 'parassitoidi: piccole vespe', 'tb tm') + txt(180, 36, 'la larva della vespina vive dentro l\'ospite', 'ts tm') +
        P3(0, txt(62, 62, 'depone', 'tb tm') + I.parassitoide(40, 96, 2.6, -40) + I.afide(86, 114, 'fO', 1.6, false, 0) + circ(80, 108, 2, 'fW sN w1') + txt(62, 142, 'un uovo', 'ts tm') + txt(62, 154, 'dentro l\'ospite', 'ts tm')) +
        P3(1, txt(180, 62, 'mummia', 'tb tm') + I.mummia(180, 100, 3.8) + txt(180, 142, 'l\'ospite diventa', 'ts tm') + txt(180, 154, 'una mummia dorata', 'ts tm')) +
        P3(2, txt(298, 62, 'esce la vespina', 'tb tm') + I.mummia(288, 106, 3.4) + circ(298, 98, 4.4, 'fN') + I.parassitoide(326, 80, 2, 35) + txt(298, 142, 'foro d\'uscita', 'ts tm') + txt(298, 154, 'nella mummia', 'ts tm')) +
        arrow(116, 104, 126, 104, 'N') + arrow(234, 104, 244, 104, 'N') +
        txt(180, 190, 'afidi mummificati dorati, cocciniglie con fori', 'tb tm') + txt(180, 206, 'sono un buon segno: lasciali lavorare', 'ts tm'));
      var af = function (pts) { return pts.map(function (p) { return I.afide(p[0], p[1], 'fO', 0.9, false, 0); }).join(''); };
      var co = function (pts) { return pts.map(function (p) { return I.cocc(p[0], p[1], 0.95); }).join(''); };
      o += g('5', txt(180, 20, 'proteggi gli alleati', 'tb tm') + txt(180, 36, 'i trattamenti colpiscono anche loro', 'ts tm') +
        P3(0, txt(62, 62, 'prima', 'tb tm') + af([[40, 88], [74, 84], [54, 104]]) + co([[84, 110], [40, 124], [68, 128]]) + txt(62, 148, 'parassiti e alleati', 'ts tm') + txt(62, 160, 'in equilibrio', 'ts tm')) +
        P3(1, txt(180, 62, 'dopo il trattamento', 'tb tm') + af([[170, 100]]) + goccia(150, 84, 'fP') + goccia(196, 82, 'fP') + goccia(180, 120, 'fP') + txt(180, 148, 'muoiono anche', 'ts tm') + txt(180, 160, 'gli alleati', 'ts tm')) +
        rect(244, 46, 108, 116, 'fK o8', 10) + txt(298, 62, 'poi', 'tw tb tm') + af([[270, 88], [304, 84], [284, 102], [322, 100], [268, 118], [300, 120], [326, 122]]) + txt(298, 142, 'i parassiti possono', 'tw ts tm') + txt(298, 154, 'tornare più numerosi', 'tw ts tm') +
        arrow(116, 104, 126, 104, 'N') + arrow(234, 104, 244, 104, 'N') +
        txt(180, 190, 'fitoseidi uccisi: i ragnetti esplodono', 'tb tm') + txt(180, 206, 'le formiche allevano afidi e disturbano i nemici naturali', 'ts tm'));
      return svg(o, S.utili.etichetta);
    }
  };

  // ================================================================ monitoraggio
  S.monitoraggio = {
    passi: 5, etichetta: 'Per decidere si controlla e si conta: germogli e rovescio delle foglie con una lente 10x su un campione, da confrontare con la soglia del Disciplinare; trappole cromotropiche gialle e blu e nastri biadesivi; trappole a feromoni il cui picco dei voli dice quando cercare uova e larve; la somma termica in gradi giorno che prevede la schiusa; il controllo visivo di rosure, fori, mine, seta ed escrementi, di melata, formiche, fumaggine e dei nemici naturali',
    svg: function () {
      var o = '';
      var occ = [1, 4, 7];
      var righe = '';
      var i;
      for (i = 0; i < 10; i++) {
        var cx = 84 + (i % 5) * 54, cy = i < 5 ? 80 : 128;
        righe += I.germoglio(cx, cy, 1.9);
        if (occ.indexOf(i) >= 0) righe += circ(cx, cy, 24, 'nf sK w2') + I.afide(cx - 9, cy - 2, 'fO', 0.75, false, 0) + I.afide(cx + 9, cy + 5, 'fO', 0.75, false, 0);
      }
      o += g('1', txt(180, 20, 'si conta su un campione', 'tb tm') + txt(180, 36, 'germogli e rovescio delle foglie, con una lente 10x', 'ts tm') +
        H.lente(34, 100, 12) + righe + txt(180, 168, 'qui 3 germogli occupati su 10', 'ts tm') +
        txt(180, 190, 'esempio: 100 germogli di un campione', 'tb tm') + txt(180, 206, 'poi si confronta con la soglia del Disciplinare', 'ts tm'));
      o += g('2', txt(180, 20, 'trappole di colore', 'tb tm') + txt(180, 36, 'il colore attira famiglie diverse', 'ts tm') +
        P3(0, txt(62, 60, 'gialle', 'tb tm') + I.cartoncino(62, 96, 38, 52, 'fY', [[0.2, 0.2], [0.6, 0.3], [0.4, 0.5], [0.7, 0.7], [0.3, 0.8]]) + txt(62, 134, 'aleurodidi, cicaline,', 'ts tm') + txt(62, 146, 'psille, afidi alati', 'ts tm')) +
        P3(1, txt(180, 60, 'blu', 'tb tm') + I.cartoncino(180, 96, 38, 52, 'fP', [[0.3, 0.2], [0.6, 0.4], [0.4, 0.7]]) + txt(180, 134, 'tripidi', 'ts tm') + txt(180, 146, 'ne prendono di più', 'ts tm')) +
        P3(2, txt(298, 60, 'nastri biadesivi', 'tb tm') + line(262, 126, 336, 84, 'sA w8') + rect(290, 92, 26, 14, 'fW sN w1', 2) + I.crawler(298, 99, 0.9, 0) + I.crawler(308, 102, 0.9, 0) + txt(298, 138, 'sui rami: neanidi', 'ts tm') + txt(298, 150, 'mobili di cocciniglie', 'ts tm')) +
        txt(180, 190, 'blu per i tripidi: ne catturano più delle gialle', 'tb tm') + txt(180, 206, 'gialle per afidi, aleurodidi e minatrici', 'ts tm'));
      var alt = [4, 6, 12, 22, 38, 52, 44, 30, 18, 10, 6, 3];
      o += g('3', txt(180, 20, 'trappole a feromoni', 'tb tm') + txt(180, 36, 'catturano i maschi: si vede quando volano', 'ts tm') +
        rect(8, 46, 108, 116, 'fW sN w1', 10) + I.trappolaFer(62, 88, 1.3) + txt(62, 124, 'prende i maschi', 'ts tm') + txt(62, 136, 'di tortrici, tignole', 'ts tm') + txt(62, 148, 'e nottue', 'ts tm') +
        rect(124, 46, 228, 116, 'fW sN w1', 10) + txt(238, 62, 'catture nel tempo', 'tb tm') + line(140, 148, 338, 148, 'sN w1') +
        alt.map(function (h, k) { return rect(146 + k * 16, N(148 - h * 1.2), 12, N(h * 1.2), k === 5 ? 'fK' : 'fY sA w1', 2); }).join('') +
        txt(238, 160, 'settimane', 'ts tm') + txt(232, 80, 'picco dei voli', 'tb tm') + line(232, 84, 232, 88, 'sN w1') +
        txt(180, 188, 'il picco dice quando cercare uova e larve', 'tb tm') + txt(180, 204, 'mosche della frutta: trappole alimentari e campioni di frutti', 'ts tm'));
      o += g('4', txt(180, 20, 'i gradi giorno', 'tb tm') + txt(180, 36, 'si conta il caldo per prevedere la schiusa', 'ts tm') +
        rect(8, 46, 236, 122, 'fW sN w1', 10) + line(40, 64, 40, 152, 'sN w1') + line(40, 152, 228, 152, 'sN w1') +
        path('M40,152 C80,150 100,142 130,122 C160,100 184,84 226,76', 'nf sK w3') + line(40, 100, 168, 100, 'sN w1 tratti') + line(168, 100, 168, 152, 'sN w1 tratti') + circ(168, 100, 4, 'fK') +
        txt(92, 94, 'schiusa prevista', 'ts tm') + txt(168, 164, 'quel giorno', 'ts tm') + txt(46, 60, 'caldo accumulato', 'ts') + txt(228, 148, 'giorni', 'te') +
        txt(298, 78, 'gradi giorno:', 'tb tm') + txt(298, 92, 'somma del caldo,', 'ts tm') + txt(298, 104, 'giorno dopo giorno', 'ts tm') + txt(298, 128, 'per carpocapsa,', 'ts tm') + txt(298, 140, 'tignoletta e Tuta', 'ts tm') + txt(298, 152, 'prevede la schiusa', 'ts tm') +
        txt(180, 192, 'esempio: 100 gradi giorno dal 1° gennaio', 'tb tm') + txt(180, 208, 'per i primi adulti della carpocapsa', 'ts tm'));
      var riga = function (x0, y, icona, testo) { return icona + txt(x0 + 38, y + 4, testo, 'ts'); };
      o += g('5', txt(180, 20, 'controllo visivo e segnali', 'tb tm') + txt(180, 36, 'a volte si vede il segno, non l\'insetto', 'ts tm') +
        P2(0, txt(91, 60, 'segnali indiretti', 'tb tm') + riga(8, 80, goccia(26, 80, 'fY'), 'melata: foglie appiccicose') + riga(8, 102, I.formica(26, 102, 0.9, 0), 'formiche sul tronco') + riga(8, 124, H.segno('fumaggine', 26, 124, 7), 'fumaggine') + riga(8, 148, I.cocc(26, 148, 0.8), 'nemici naturali presenti')) +
        P2(1, txt(269, 60, 'segni delle larve', 'tb tm') + riga(186, 80, [[18, 78], [26, 82], [22, 86]].map(function (p) { return circ(186 + p[0], p[1] - 2, 1.6, 'fA'); }).join(''), 'rosure e fori con rosura') + riga(186, 102, path('M198,102 C204,96 210,108 216,100', 'nf sA w2'), 'mine nelle foglie') + riga(186, 124, path('M196,126 C200,116 214,116 218,126 C210,130 202,130 196,126Z', 'fL3 sL2 w1'), 'foglie legate dalla seta') + riga(186, 148, [[200, 148], [206, 150], [212, 147]].map(function (p) { return circ(p[0], p[1], 1.8, 'fN'); }).join(''), 'escrementi')) +
        txt(180, 192, 'poi si confronta con la soglia del Disciplinare', 'tb tm') + txt(180, 208, 'sopra la soglia si valuta l\'intervento', 'ts tm'));
      return svg(o, S.monitoraggio.etichetta);
    }
  };

  // ================================================================ psille
  S.psille = {
    passi: 5, etichetta: 'Le psille sono insetti di 2-4 millimetri simili a piccole cicale: l\'adulto salta e vola e tiene le ali a tetto; dall\'uovo sui germogli nascono ninfe piatte, in cinque stadi, ferme in gruppo sui tessuti teneri, coperte di cera o immerse nella melata; sul pero la psilla Cacopsylla pyri diffonde il fitoplasma della moria, sugli agrumi Diaphorina citri e Trioza erytreae trasmettono i batteri del greening e sono da quarantena',
    svg: function () {
      var o = '', k;
      o += g('1', txt(180, 20, 'psille: minuscole cicale', 'tb tm') + txt(180, 36, 'l\'adulto è lungo 2-4 mm, salta e vola', 'ts tm') +
        P2(0, txt(91, 62, 'adulto', 'tb tm') + I.cicalina(80, 112, 3.4, 'fL') + path('M98,98 C110,74 134,76 144,100', 'nf sN w1 tratti') + arrow(139, 90, 144, 103, 'N') + txt(91, 158, 'ali a tetto sul corpo', 'ts tm')) +
        P2(1, txt(269, 62, 'punge e beve la linfa', 'tb tm') + I.germoglio(250, 118, 3) + I.cicalina(296, 96, 1.5, 'fL') + line(287, 101, 262, 112, 'sN w1') + txt(269, 158, 'anche le forme giovani', 'ts tm')) +
        txt(180, 192, 'ninfe e adulti pungono insieme', 'tb tm') + txt(180, 208, 'tutti gli stadi si nutrono di linfa', 'ts tm'));
      var uova = [[78, 96], [104, 90], [90, 80], [100, 106]];
      o += g('2', txt(180, 20, 'dall\'uovo alla ninfa piatta', 'tb tm') + txt(180, 36, 'si cercano sui germogli in accrescimento, da fine inverno', 'ts tm') +
        P2(0, txt(91, 62, 'uova sulle gemme', 'tb tm') + I.germoglio(91, 122, 3) + uova.map(function (p) { return I.uovo(p[0], p[1] + 4, 'fO sN w1', 1.1); }).join('') + txt(91, 158, 'gialle, allungate', 'ts tm')) +
        P2(1, txt(269, 62, 'ninfe: cinque stadi', 'tb tm') + [0, 1, 2, 3, 4].map(function (j) { return I.neanidePiatta(209 + j * 28, 104, 1.5 + j * 0.28, j < 3 ? 'fY' : 'fA') + txt(209 + j * 28, 132, String(j + 1), 'ts tm'); }).join('') + txt(269, 152, 'piatte e larghe, gialle poi brune', 'ts tm')) +
        txt(180, 192, 'ferme in gruppo sui tessuti teneri', 'tb tm') + txt(180, 208, 'con gli abbozzi delle ali', 'ts tm'));
      var ciglia = function (cx, cy) { var d = '', i, a; for (i = 0; i < 10; i++) { a = i * Math.PI / 5; d += line(N(cx + Math.cos(a) * 16), N(cy + Math.sin(a) * 10), N(cx + Math.cos(a) * 22), N(cy + Math.sin(a) * 15), 'sN w1 o6') + circ(N(cx + Math.cos(a) * 24), N(cy + Math.sin(a) * 17), 3, 'fW sN w1'); } return d; };
      o += g('3', txt(180, 20, 'cera e melata', 'tb tm') + txt(180, 36, 'i segni che si vedono sui germogli', 'ts tm') +
        P3(0, txt(62, 62, 'cera bianca', 'tb tm') + ciglia(62, 102) + I.neanidePiatta(62, 102, 2.4, 'fA') + txt(62, 142, 'filamenti cerosi', 'ts tm') + txt(62, 154, 'intorno alla ninfa', 'ts tm')) +
        P3(1, txt(180, 62, 'cotonello', 'tb tm') + path('M138,126 C158,112 196,108 224,98', 'nf sA w3') + [[152, 114], [176, 107], [200, 103]].map(function (p) { return circ(p[0], p[1], 6, 'fL3 o6') + I.cotonello(p[0], p[1] - 2, 1.4); }).join('') + txt(180, 142, 'fiocchi bianchi su', 'ts tm') + txt(180, 154, 'mignole e germogli', 'ts tm')) +
        P3(2, txt(298, 62, 'psilla del pero', 'tb tm') + fogliaTop(256, 118, 84, 'fL3', 0) + [[274, 108], [292, 114], [310, 108]].map(function (p) { return goccia(p[0], p[1], 'fP o8') + I.neanidePiatta(p[0], p[1] + 3, 0.9, 'fY'); }).join('') + [[322, 122], [284, 124]].map(function (p) { return circ(p[0], p[1], 2.4, 'fN o6'); }).join('') + txt(298, 142, 'ninfe nella melata', 'ts tm') + txt(298, 154, 'e fumaggine', 'ts tm')) +
        txt(180, 192, 'cera o melata: si guardano i germogli teneri', 'tb tm') + txt(180, 208, 'sulla melata può crescere la fumaggine', 'ts tm'));
      var griglia = '';
      for (k = 0; k < 63; k++) griglia += rect(216 + (k % 9) * 12, 70 + Math.floor(k / 9) * 12, 10, 10, k < 46 ? 'fK sN w1' : 'fW sN w1', 2);
      o += g('4', txt(180, 20, 'sul pero: la moria', 'tb tm') + txt(180, 36, 'la psilla diffonde il fitoplasma (Ca. Phytoplasma pyri)', 'ts tm') +
        rect(8, 44, 170, 116, 'fW sN w1', 10) + txt(93, 62, 'psilla del pero', 'tb tm') + I.cicalina(42, 100, 2.4, 'fL') + arrow(70, 100, 96, 100, 'K') + H.albero(130, 148, 1.1, 'frutteto', true) +
        txt(93, 156, 'pero con la moria', 'ts tm') +
        rect(186, 44, 166, 116, 'fW sN w1', 10) + txt(269, 62, '63 gruppi di psille', 'tb tm') + griglia +
        txt(180, 180, '46 gruppi su 63 con il fitoplasma (in rosso)', 'tb tm') + txt(180, 194, 'Campania, Basilicata e Calabria', 'ts tm') + txt(180, 208, 'quale specie lo trasmetta meglio è ancora poco noto', 'ts tm'));
      o += g('5', txt(180, 20, 'psille degli agrumi: il greening', 'tb tm') + txt(180, 36, 'trasmettono i batteri dell\'huanglongbing', 'ts tm') +
        P2(0, txt(91, 62, 'Diaphorina citri', 'tb tm') + I.cicalina(91, 94, 3, 'fL') + txt(91, 128, 'vettore più efficiente di', 'ts tm') + txt(91, 140, '«Ca. L. asiaticus»,', 'ts tm') + txt(91, 152, 'il più aggressivo', 'ts tm')) +
        P2(1, txt(269, 62, 'Trioza erytreae', 'tb tm') + I.cicalina(269, 94, 3, 'fL3') + txt(269, 128, 'in Europa continentale', 'ts tm') + txt(269, 140, 'dal 2014: dalla Galizia', 'ts tm') + txt(269, 152, 'a Lisbona', 'ts tm')) +
        rect(50, 172, 260, 22, 'fK', 11) + txt(180, 187, 'da quarantena: vanno segnalate', 'tw tb tm') +
        txt(180, 210, 'vedere la psilla non vuol dire avere la malattia', 'ts tm'));
      return svg(o, S.psille.etichetta);
    }
  };

  // ================================================================ rodilegno
  S.rodilegno = {
    passi: 5, etichetta: 'I rodilegno sono falene grandi: lo Zeuzera (rodilegno giallo) è bianco con punti blu-neri, il Cossus (rodilegno rosso) è grigio, e le uova sono deposte a gruppi nelle fessure della corteccia; la larva entra nel ramo, scava gallerie e cresce fino a 6-10 centimetri; vive nel legno per anni, da 1-3 secondo il corso a 2-5 secondo uno studio sul rodilegno rosso; da fuori si vedono fori con rosura ed escrementi alla base del ramo, rametti che seccano e rami che si spezzano; si guarda in estate e si segue il volo con le trappole a feromoni',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'due falene grandi', 'tb tm') + txt(180, 36, 'l\'adulto non fa danni: depone le uova', 'ts tm') +
        P2(0, txt(91, 62, 'Zeuzera', 'tb tm') + txt(91, 75, 'rodilegno giallo', 'ts tm') + I.falena(91, 120, 2.4, 'fW', [[-12, -4], [-6, -8], [-15, 3], [-8, 2], [6, -9], [12, -3], [8, 3], [14, 5]]) + txt(91, 158, 'bianca a punti blu-neri', 'ts tm')) +
        P2(1, txt(269, 62, 'Cossus', 'tb tm') + txt(269, 75, 'rodilegno rosso', 'ts tm') + I.falena(269, 120, 2.4, 'fG', [[-10, -5], [10, -5]]) + txt(269, 158, 'grigia', 'ts tm')) +
        rect(70, 170, 220, 18, 'fA sA w1', 6) + path('M148,170 L156,184 L164,170 M194,170 L200,183 L208,170', 'nf sN w1') + [[154, 178], [159, 180], [158, 175], [200, 177], [205, 179]].map(function (p) { return I.uovo(p[0], p[1], 'fW sN w1', 0.95); }).join('') +
        txt(180, 206, 'uova a gruppi nelle fessure della corteccia', 'tb tm'));
      var ramo = rect(14, 78, 332, 62, 'fA sA w2', 18) + rect(22, 86, 316, 46, 'fY o3', 12);
      var galleria = path('M64,80 C66,100 78,110 104,110 L316,110', 'nf sN w8 o3');
      o += g('2', txt(180, 20, 'la larva entra nel legno', 'tb tm') + txt(180, 36, 'scava gallerie nel ramo o nel tronco', 'ts tm') +
        ramo + galleria + I.uovo(52, 72, 'fW sN w1', 0.9) + arrow(54, 78, 62, 94, 'N') + H.bruco(96, 109, 3, 'fL4') + 
        '<g transform="translate(190 109)">' + H.bruco(0, 0, 7, 'fY') + '</g>' + [[196, 105], [214, 104], [232, 105]].map(function (p) { return circ(p[0], p[1], 1.2, 'fN'); }).join('') +
        txt(70, 62, 'uovo', 'ts tm') + txt(112, 160, 'piccolo bruco', 'ts tm') + txt(230, 160, 'cresce fino a 6-10 cm', 'tb tm') +
        txt(180, 186, 'rossa o gialla con punti neri', 'ts tm') + txt(180, 204, 'tre paia di zampe vere e false zampe, come ogni bruco', 'ts tm'));
      var X = function (a) { return 56 + a * 54; };
      o += g('3', txt(180, 20, 'quanti anni vive nel legno?', 'tb tm') + txt(180, 36, 'le due fonti non danno lo stesso numero', 'ts tm') +
        [0, 1, 2, 3, 4, 5].map(function (a) { return line(X(a), 56, X(a), 146, 'sN w1 o3 tratti') + txt(X(a), 160, String(a), 'ts tm'); }).join('') + txt(336, 160, 'anni', 'ts') +
        rect(X(1), 62, X(3) - X(1), 26, 'fL4 sL2 w1', 8) + txt((X(1) + X(3)) / 2, 79, 'corso: 1-3 anni', 'tb tm') +
        rect(X(2), 100, X(5) - X(2), 26, 'fO sN w1', 8) + txt((X(2) + X(5)) / 2, 117, 'studio: 2-5 anni', 'tb tm') + txt((X(2) + X(5)) / 2, 138, 'sul rodilegno rosso', 'ts tm') +
        txt(180, 186, 'non c\'è un numero unico', 'tb tm') + txt(180, 204, 'la larva resta nel legno più di un anno', 'ts tm'));
      o += g('4', txt(180, 20, 'cosa si vede da fuori', 'tb tm') + txt(180, 36, 'il danno lo fa la larva, dentro il legno', 'ts tm') +
        P3(0, txt(62, 62, 'fori e rosura', 'tb tm') + rect(16, 80, 92, 24, 'fA sA w1', 8) + circ(52, 92, 4.4, 'fN') + ell(52, 112, 12, 4.6, 'fY o8 sA w1') + [[40, 114], [64, 114], [46, 118], [58, 118]].map(function (p) { return ell(p[0], p[1], 2.4, 1.4, 'fA'); }).join('') + txt(62, 142, 'rosura ed escrementi', 'ts tm') + txt(62, 154, 'alla base del ramo', 'ts tm')) +
        P3(1, txt(180, 62, 'rametti secchi', 'tb tm') + line(136, 132, 214, 82, 'sA w3') + fogliaTop(148, 124, 26, 'fL3', -38) + fogliaTop(176, 106, 26, 'fA', -34) + fogliaTop(194, 94, 24, 'fA', -28) + fogliaTop(168, 114, 22, 'fA', -78) + txt(180, 148, 'rametti che seccano', 'ts tm') + txt(180, 160, 'in estate', 'ts tm')) +
        P3(2, txt(298, 62, 'rami spezzati', 'tb tm') + path('M254,92 L296,88 L292,98 L302,106 L254,110Z', 'fA sA w1') + path('M310,104 L318,98 L342,124 L332,136 L312,114Z', 'fA sA w1') + line(292, 98, 286, 112, 'sN w1 o6') + txt(298, 148, 'rami che si spezzano', 'ts tm') + txt(298, 160, 'piante giovani', 'ts tm')) +
        txt(180, 192, 'fori con rosura alla base dei rami', 'tb tm') + txt(180, 208, 'il segno tipico: pensa ai rodilegno', 'ts tm'));
      o += g('5', txt(180, 20, 'quando guardare e come seguirli', 'tb tm') + H.mesi(30, 30, 300, [[6, 8, 'fO']], 14) + txt(180, 68, 'in estate: rametti che seccano e fori con rosura', 'ts tm') +
        rect(8, 76, 170, 98, 'fW sN w1', 10) + txt(93, 92, 'trappole a feromoni', 'tb tm') + I.trappolaFer(93, 132, 1.5) + txt(93, 166, 'seguono il volo degli adulti', 'ts tm') +
        rect(186, 76, 166, 98, 'fW sN w1', 10) + txt(269, 92, 'studio sui noci in Iran', 'tb tm') +
        arrow(202, 128, 202, 104, 'K') + txt(214, 110, 'temperature più alte', 'ts') + txt(214, 124, 'più danno', 'tb') +
        arrow(202, 138, 202, 162, 'P') + txt(214, 148, 'umidità e giorni di gelo', 'ts') + txt(214, 162, 'meno danno', 'tb') +
        txt(180, 194, 'si guarda in estate e si segue il volo', 'tb tm') + txt(180, 210, 'con le trappole a feromoni', 'ts tm'));
      return svg(o, S.rodilegno.etichetta);
    }
  };

  // ================================================================ mosche delle radici, cecidomie, tentredini e cinipidi
  S.mosche_cecidomie = {
    passi: 6, etichetta: 'Le larve delle mosche della cipolla e del cavolo sono senza zampe e vivono nel colletto, nelle radici o nel bulbo, e la piantina appassisce; la cecidomia dell\'olivo forma piccole galle verrucose su entrambe le pagine della foglia, con una sola larva in ciascuna; per decidere si campionano presto foglie e infiorescenze; le larve delle tentredini sembrano bruchi ma hanno più di cinque paia di false zampe; il cinipide del castagno depone nelle gemme in estate, le larve svernano e a primavera formano galle verdi o rosate, poi secche e legnose; i metodi più efficaci sono le varietà resistenti e il parassitoide Torymus sinensis',
    svg: function () {
      var o = '';
      var radiciC = path('M91,110 C88,126 80,138 74,152 M91,110 C94,128 102,140 110,154 M91,110 C91,128 90,140 90,156', 'sA w2 nf');
      o += g('1', txt(180, 20, 'mosche delle radici', 'tb tm') + txt(180, 36, 'mosca del cavolo e mosca della cipolla (Delia)', 'ts tm') +
        P2(0, rect(10, 108, 162, 56, 'fA o3') + txt(91, 62, 'cavolo', 'tb tm') + line(91, 108, 91, 86, 'sL2 w3') + fogliaTop(91, 90, 32, 'fL3', 158) + fogliaTop(91, 90, 32, 'fL3', 22) + radiciC +
          I.uovo(82, 106, 'fW sN w1', 0.7) + I.uovo(100, 106, 'fW sN w1', 0.7) + I.asticciola(100, 122, 1.4, 25) + I.asticciola(80, 130, 1.3, 155) + txt(91, 158, 'larve nel colletto', 'ts tm')) +
        P2(1, rect(188, 108, 162, 56, 'fA o3') + txt(269, 62, 'cipolla', 'tb tm') + line(262, 112, 258, 82, 'sL2 w3') + line(269, 110, 269, 76, 'sL2 w3') + line(276, 112, 282, 84, 'sL2 w3') +
          ell(269, 128, 24, 19, 'fW sN w1') + ell(269, 130, 14, 5, 'fA o6') + I.asticciola(269, 130, 1.7, 0) + path('M258,146 L255,156 M269,148 L269,158 M280,146 L283,156', 'nf sA w2') + txt(269, 158, 'larve nel bulbo', 'ts tm')) +
        txt(180, 192, 'larve senza zampe, danno sotto terra', 'tb tm') + txt(180, 208, 'la piantina appassisce; 2-4 generazioni l\'anno', 'ts tm'));
      var fogliaO = function (cx, cy, galle, k) {
        k = k || 1;
        return ell(cx, cy, N(62 * k), N(11 * k), 'fL4 sL2 w1', -6) + line(N(cx - 60 * k), N(cy + 6 * k), N(cx + 60 * k), N(cy - 6 * k), 'sL2 w1') + galle.map(function (p) { return circ(N(cx + p[0] * k), N(cy + p[1] * k), N(4.2 * Math.max(k, 0.8)), 'fL3 sL2 w1'); }).join('');
      };
      o += g('2', txt(180, 20, 'cecidomia dell\'olivo (Dasineura oleae)', 'tb tm') + txt(180, 36, 'galle sulle foglie giovani, su entrambe le pagine', 'ts tm') +
        P2(0, txt(91, 60, 'galle sulla foglia', 'tb tm') + fogliaO(91, 90, [[-32, 4], [-10, 0], [16, -4], [38, -8]]) + txt(91, 112, 'pagina superiore', 'ts tm') + fogliaO(91, 134, [[-36, 6], [-14, 2], [10, -1], [34, -5]]) + txt(91, 156, 'pagina inferiore', 'ts tm')) +
        P2(1, txt(269, 60, 'dentro la galla', 'tb tm') + circ(252, 108, 28, 'fL3 sL2 w2') + ell(252, 108, 18, 12, 'fW o8') + I.asticciola(252, 108, 1.7, -20, 'fO sN w1') + circ(276, 94, 2.8, 'fN') + line(281, 91, 296, 84, 'sN w1') + txt(318, 82, 'foro d\'uscita', 'ts tm') +
          txt(269, 154, 'una sola larva per galla', 'ts tm')) +
        txt(180, 192, 'tutto lo sviluppo avviene nella galla', 'tb tm') + txt(180, 208, 'di solito una generazione l\'anno', 'ts tm'));
      var contatore = function (x0, y0, liv, c) { return rect(x0, y0, 80, 8, 'fW sN w1', 4) + rect(x0, y0, liv, 8, c, 4); };
      o += g('3', txt(180, 20, 'quanto danno fa la cecidomia', 'tb tm') + txt(180, 36, 'secondo il corso e secondo il Servizio fitosanitario', 'ts tm') +
        P3(0, txt(62, 62, 'danno modesto', 'tb tm') + txt(62, 75, 'secondo il corso', 'ts tm') + fogliaO(62, 96, [[-20, 3], [24, -2]], 0.7) + contatore(22, 114, 16, 'fL3') + txt(62, 140, 'di solito poche galle', 'ts tm')) +
        P3(1, txt(180, 62, 'attacchi forti', 'tb tm') + txt(180, 75, 'giovani piante', 'ts tm') + fogliaO(180, 96, [[-40, 5], [-26, 2], [-12, 0], [2, -2], [16, -4], [30, -6], [42, -8]], 0.7) + contatore(140, 114, 62, 'fK') + txt(180, 138, 'vegetazione e produzione', 'ts tm') + txt(180, 150, 'dell\'anno compromesse', 'ts tm')) +
        P3(2, txt(298, 62, 'campionare', 'tb tm') + fogliaO(298, 100, [[-20, 3], [20, -3]], 0.7) + H.lente(310, 104, 12) + txt(298, 140, 'foglie e infiorescenze', 'ts tm') + txt(298, 152, 'presto: cerca le larve', 'ts tm')) +
        txt(180, 184, 'le fonti non coincidono', 'tb tm') + txt(180, 198, 'intervento solo con presenze molto elevate', 'ts tm') + txt(180, 211, 'o con forte danno l\'anno prima', 'ts tm'));
      o += g('4', txt(180, 20, 'tentredini: bruchi con più false zampe', 'tb tm') + txt(180, 36, 'sono imenotteri, non farfalle', 'ts tm') +
        P2(0, txt(91, 62, 'bruco di farfalla', 'tb tm') + I.larvaZampe(36, 100, 9, [3, 4, 5, 6, 7], 'fL4') + txt(91, 130, 'fino a 5 paia', 'ts tm') + txt(91, 143, 'di false zampe', 'ts tm')) +
        P2(1, txt(269, 62, 'larva di tentredine', 'tb tm') + I.larvaZampe(214, 100, 9, [3, 4, 5, 6, 7, 8], 'fL3') + txt(269, 130, 'più di 5 paia', 'ts tm') + txt(269, 143, 'di false zampe', 'ts tm')) +
        H.frutto(40, 190, 10, 'fL3') + circ(44, 194, 2.4, 'fN') + txt(60, 188, 'alcune larve scavano nei frutticini', 'tb') + txt(60, 203, 'si controlla dalla fioritura alla caduta dei frutticini', 'ts'));
      var P4 = function (i, inner) { return rect(6 + i * 89, 46, 84, 122, 'fW sN w1', 10) + inner; };
      var gemma = function (x, y, s) { return ell(x, y, 8 * s, 12 * s, 'fA sA w1') + path('M' + N(x - 8 * s) + ',' + N(y - 2 * s) + ' C' + x + ',' + N(y - 8 * s) + ' ' + x + ',' + N(y - 8 * s) + ' ' + N(x + 8 * s) + ',' + N(y - 2 * s), 'nf sA w1 o6'); };
      o += g('5', txt(180, 20, 'cinipide del castagno', 'tb tm') + txt(180, 36, 'una generazione l\'anno, solo femmine', 'ts tm') +
        P4(0, txt(48, 62, 'estate', 'tb tm') + I.cinipide(48, 92, 2, 0) + gemma(48, 130, 1) + circ(46, 128, 1.4, 'fW') + circ(51, 133, 1.4, 'fW') + txt(48, 150, 'uova in gemma', 'ts tm')) +
        P4(1, txt(137, 62, 'inverno', 'tb tm') + gemma(137, 100, 1.3) + ell(137, 104, 4, 6.4, 'fW sN w1') + txt(137, 138, 'larve in gemma', 'ts tm') + txt(137, 151, 'non si vedono', 'ts tm')) +
        P4(2, txt(226, 62, 'primavera', 'tb tm') + line(226, 140, 226, 86, 'sL2 w3') + circ(214, 100, 9, 'fL3 sL2 w1') + circ(238, 94, 8, 'fK o6 sK w1') + circ(220, 122, 7, 'fL3 sL2 w1') + fogliaTop(226, 112, 20, 'fL3', 20) + txt(226, 148, 'galle verdi', 'ts tm') + txt(226, 160, 'o rosate', 'ts tm')) +
        P4(3, txt(315, 62, 'poi', 'tb tm') + line(315, 140, 315, 90, 'sA w3') + circ(303, 104, 8, 'fA sA w1') + circ(327, 98, 7, 'fA sA w1') + circ(309, 124, 6, 'fA sA w1') + txt(315, 148, 'galle secche', 'ts tm') + txt(315, 160, 'e legnose', 'ts tm')) +
        txt(180, 190, 'adulti: vespette nere di 2-3 mm, in estate', 'tb tm') + txt(180, 206, 'uova e larve nelle gemme non si vedono: si vedono le galle', 'ts tm'));
      o += g('6', txt(180, 20, 'cinipide: danno e nemico naturale', 'tb tm') + txt(180, 36, 'secondo la scheda EPPO', 'ts tm') +
        P3(0, txt(62, 62, 'meno foglia', 'tb tm') + fogliaTop(16, 92, 90, 'fL3', 0) + rect(26, 122, 72, 10, 'fW sN w1', 5) + rect(26, 122, 22, 10, 'fL3', 5) + txt(62, 148, 'fino al 70%', 'tb tm') + txt(62, 160, 'di superficie in meno', 'ts tm')) +
        P3(1, txt(180, 62, 'Torymus sinensis', 'tb tm') + I.parassitoide(180, 90, 2.4, 0) + circ(180, 126, 7, 'fL3 sL2 w1') + txt(180, 148, 'parassitoide', 'ts tm') + txt(180, 160, 'in Italia dal 2005', 'ts tm')) +
        P3(2, txt(298, 62, 'metodi efficaci', 'tb tm') + spunta(258, 92) + txt(270, 90, 'varietà', 'ts') + txt(270, 102, 'resistenti', 'ts') + spunta(258, 128) + txt(270, 126, 'controllo', 'ts') + txt(270, 138, 'biologico', 'ts')) +
        txt(180, 186, 'nessun insetticida efficace (corso)', 'tb tm') + txt(180, 202, 'in Calabria dal 2009, oggi contenuto', 'ts tm') + txt(180, 214, 'in gran parte dei castagneti', 'ts tm'));
      return svg(o, S.mosche_cecidomie.etichetta);
    }
  };

  // ================================================================ lumache, forbicine, formiche
  S.lumache_forbicine = {
    passi: 5, etichetta: 'Chiocciole e limacce sono molluschi, non insetti: rodono le foglie in modo irregolare e lasciano scie di bava lucida, di notte e dopo la pioggia; si cercano di sera o con trappole a tegola; sul mais giovane il loro danno somiglia a un danno meccanico, con poco danno la pianta compensa e con danni forti il raccolto cala; le forbicine di notte rodono frutti maturi e germogli ma mangiano anche afidi; le formiche allevano afidi e cocciniglie; il grillotalpa si nutre di molte colture e danneggia anche scavando',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'chiocciole e limacce', 'tb tm') + txt(180, 36, 'molluschi, non insetti', 'ts tm') +
        rect(8, 44, 170, 84, 'fW sN w1', 10) + txt(93, 60, 'chiocciola', 'tb tm') + I.lumaca(93, 90, 2.8) + txt(93, 124, 'con il guscio', 'ts tm') +
        rect(186, 44, 166, 84, 'fW sN w1', 10) + txt(269, 60, 'limaccia', 'tb tm') + I.limaccia(269, 92, 2.8) + txt(269, 124, 'senza guscio', 'ts tm') +
        fogliaTop(20, 176, 124, 'fL3', 0) + [[60, 154], [84, 152], [108, 156]].map(function (p) { return circ(p[0], p[1], 4.6, 'fW'); }).join('') + txt(82, 144, 'rosure irregolari', 'ts tm') +
        path('M156,178 C190,164 230,192 270,174', 'nf sP w3 o6') + I.lumaca(300, 174, 0.9) + txt(220, 198, 'scia di bava lucida', 'ts tm') +
        txt(180, 214, 'uova in nidi nel terreno: i piccoli sono lumache in miniatura', 'ts tm'));
      o += g('2', txt(180, 20, 'quando guardarle e quanto contano', 'tb tm') + txt(180, 36, 'attive con piogge e irrigazioni, poi nascoste', 'ts tm') +
        P2(0, txt(91, 60, 'sera o dopo la pioggia', 'tb tm') + H.luna(36, 88, 9) + H.pioggia(70, 74, 4) + I.lumaca(60, 118, 1.6) + path('M112,138 C112,100 168,100 168,138Z', 'fA sA w2') + I.lumaca(120, 136, 0.7) + txt(91, 158, 'si usano trappole a tegola', 'ts tm')) +
        P2(1, txt(269, 60, 'mais giovane', 'tb tm') + line(210, 140, 210, 74, 'sN w1') + line(210, 140, 338, 140, 'sN w1') + path('M214,112 C230,102 248,100 266,108 C290,120 314,134 336,138', 'nf sO w3') +
          txt(222, 84, 'poco danno:', 'ts') + txt(222, 96, 'compensa', 'ts') + txt(300, 100, 'molto danno:', 'ts tm') + txt(300, 112, 'la resa cala', 'ts tm') + txt(274, 154, 'danno delle limacce →', 'ts tm') + txt(222, 70, 'resa', 'ts tm')) +
        txt(180, 192, 'il danno somiglia a un danno meccanico', 'tb tm') + txt(180, 208, 'dipende da quanto danno e dalle condizioni', 'ts tm'));
      o += g('3', txt(180, 20, 'forbicine: ladre o alleate?', 'tb tm') + txt(180, 36, 'Forficula auricularia', 'ts tm') +
        P3(0, txt(62, 62, 'di giorno', 'tb tm') + rect(22, 78, 80, 32, 'fY sA w1', 4) + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return line(28 + i * 9, 80, 28 + i * 9, 108, 'sA w1'); }).join('') + I.forbicina(60, 124, 1.1, 0) + txt(62, 144, 'nascoste in fessure', 'ts tm') + txt(62, 156, 'e bande di cartone', 'ts tm')) +
        P3(1, txt(180, 62, 'di notte', 'tb tm') + H.luna(146, 82, 8) + H.frutto(190, 104, 14, 'fK') + circ(196, 100, 4.4, 'fW') + I.forbicina(168, 124, 1.1, -10) + txt(180, 144, 'rodono frutti maturi', 'ts tm') + txt(180, 156, 'e germogli', 'ts tm')) +
        P3(2, txt(298, 62, 'predatrici', 'tb tm') + I.afide(270, 96, 'fO', 1.2) + I.afide(288, 104, 'fO', 1.2) + I.forbicina(300, 124, 1.1, 0) + spunta(328, 90) + txt(298, 144, 'mangiano afidi,', 'ts tm') + txt(298, 156, 'cocciniglie e larve', 'ts tm')) +
        txt(180, 186, 'melo: bande collose che le escludevano', 'tb tm') + txt(180, 202, 'hanno fatto salire del 20-25% l\'afide lanigero', 'ts tm') + txt(180, 214, 'sui germogli nuovi', 'ts tm'));
      var fila = [[85, 150], [88, 134], [84, 118], [87, 102], [85, 86]].map(function (p) { return I.formica(p[0], p[1], 1.1, -90); }).join('');
      o += g('4', txt(180, 20, 'formiche: allevano afidi e cocciniglie', 'tb tm') + txt(180, 36, 'salgono sulle piante per la melata', 'ts tm') +
        P2(0, txt(91, 60, 'file sul tronco', 'tb tm') + rect(70, 70, 30, 90, 'fA sA w1', 3) + fila + txt(137, 98, 'segnale di', 'ts tm') + txt(137, 110, 'afidi o', 'ts tm') + txt(137, 122, 'cocciniglie', 'ts tm')) +
        P2(1, txt(269, 60, 'melata e nemici', 'tb tm') + path('M200,150 C230,134 262,124 332,108', 'nf sL2 w3') + I.afide(222, 140, 'fO', 1.1) + I.afide(244, 132, 'fO', 1.1) + goccia(232, 152, 'fY') + I.formica(262, 120, 1.1, -25) +
          H.coccinella(312, 132) + croce(312, 132, 9) + txt(312, 154, 'nemici disturbati', 'ts tm')) +
        txt(180, 192, 'formica argentina (Linepithema humile)', 'tb tm') + txt(180, 208, 'colonie perenni, invasiva nei citreti', 'ts tm'));
      var card = function (x0, y0, titolo, riga, icona) { return rect(x0, y0, 170, 62, 'fW sN w1', 10) + icona + txt(x0 + 122, y0 + 26, titolo, 'tb tm') + txt(x0 + 122, y0 + 40, riga, 'ts tm'); };
      o += g('5', txt(180, 20, 'leggere le tracce', 'tb tm') + txt(180, 36, 'che cosa lascia ciascuno', 'ts tm') +
        card(6, 44, 'molluschi', 'bava e rosure', I.lumaca(40, 78, 1.3) + path('M12,92 C22,96 32,92 60,94', 'nf sP w2 o6')) +
        card(184, 44, 'forbicine', 'rosure di notte', H.frutto(206, 84, 10, 'fK') + circ(210, 80, 3.2, 'fW') + I.forbicina(228, 90, 0.9, 0)) +
        card(6, 112, 'formiche', 'afidi o cocciniglie', I.formica(30, 150, 1.1, 0) + I.formica(44, 142, 1.1, -30)) +
        card(184, 112, 'grillotalpa', 'danneggia scavando', I.grillotalpa(224, 148, 1.4)) +
        txt(180, 196, 'cavallette: alcune specie, come Calliptamus italicus,', 'ts tm') + txt(180, 210, 'possono essere parassiti molto importanti', 'ts tm'));
      return svg(o, S.lumache_forbicine.etichetta);
    }
  };

  // ================================================================ altri acari
  S.altri_acari = {
    passi: 5, etichetta: 'Gli acari sono tanto piccoli che nella foto si vede il danno: il tarsonemide (Polyphagotarsonemus latus) lascia foglie giovani piccole, deformate, indurite e bronzate sotto, con gli apici bloccati, ed è frequente su peperone e melanzana in serra; è polifago e forse un complesso di specie; con la lente si separa dai ragnetti rossi, dagli eriofidi e dai tripidi; sui cereali ci sono due acari, Penthaleus major e Petrobia latens; contro i ragnetti si usano i fitoseidi, contro il tarsonemide si studiano il predatore Neoseiulus californicus e le varietà di peperone resistenti',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 20, 'si vede il danno, non l\'acaro', 'tb tm') + txt(180, 36, 'tarsonemide: attacca le foglie giovani dei germogli', 'ts tm') +
        P2(0, txt(91, 62, 'tarsonemide', 'tb tm') + I.acaro(91, 104, 5, 'fY') + circ(91, 104, 30, 'nf sN w1 tratti') + txt(91, 150, 'Polyphagotarsonemus latus', 'ts tm') + txt(91, 162, 'tanto piccolo: si vede il danno', 'ts tm')) +
        P2(1, txt(269, 62, 'peperone e melanzana', 'tb tm') + path('M200,118 L269,84 L338,118Z', 'fW sN w2') + rect(208, 118, 122, 40, 'fW sN w2') + H.pianta(244, 156, 0.9, 'fK') + H.pianta(296, 156, 0.9, 'fS') + txt(269, 108, 'serra', 'ts tm')) +
        txt(180, 192, 'frequente in serra', 'tb tm') + txt(180, 208, 'sulle foglie giovani, in cima ai germogli', 'ts tm'));
      o += g('2', txt(180, 20, 'foglie piccole, dure, bronzate sotto', 'tb tm') + txt(180, 36, 'e gli apici dei germogli si bloccano', 'ts tm') +
        P2(0, txt(91, 62, 'germoglio', 'tb tm') + line(70, 148, 80, 84, 'sL2 w3') + path('M80,100 C66,88 56,100 62,112 C72,110 78,106 80,100Z', 'fL3 sL2 w1') + path('M80,112 C96,102 106,112 100,124 C90,122 84,118 80,112Z', 'fL3 sL2 w1') + path('M78,88 C70,76 82,70 86,80 C84,84 82,86 78,88Z', 'fL3 sL2 w1') + txt(130, 80, 'apice bloccato', 'ts tm') + line(104, 82, 86, 82, 'sN w1') + txt(91, 158, 'piccole e deformate', 'ts tm')) +
        P2(1, txt(269, 62, 'rovescio della foglia', 'tb tm') + fogliaTop(210, 108, 100, 'fA', 0) + ell(252, 102, 24, 4, 'fW o3') + I.acaro(250, 112, 1.2, 'fY') + txt(269, 158, 'bronzata sotto, indurita', 'ts tm')) +
        H.chip(95, 192, 170, 'polifago: 57 famiglie di piante') + H.chip(270, 192, 170, 'forse un complesso di specie') + txt(180, 210, 'ipotesi di uno studio del 2022', 'ts tm'));
      var web = path('M18,96 L98,118 M24,122 L96,100 M40,92 L70,126', 'nf sN w1 o3');
      o += g('3', txt(180, 20, 'come separarlo da ragnetti e tripidi', 'tb tm') + txt(180, 36, 'con la lente guarda sotto la foglia', 'ts tm') +
        P3(0, txt(62, 62, 'ragnetto rosso', 'tb tm') + fogliaTop(14, 108, 92, 'fL3', 0) + [[30, -6], [44, 2], [56, -4], [68, 3], [80, -2]].map(function (p) { return circ(14 + p[0], 108 + p[1], 2.4, 'fY'); }).join('') + web + I.acaro(58, 124, 1, 'fK') + txt(62, 148, 'puntini gialli', 'ts tm') + txt(62, 160, 'e ragnatele', 'ts tm')) +
        P3(1, txt(180, 62, 'eriofide', 'tb tm') + fogliaTop(132, 108, 92, 'fA', 0) + ell(176, 102, 22, 3.6, 'fW o3') + I.eriofide(178, 124, 1.2, 0) + circ(178, 124, 14, 'nf sN w1 tratti') + txt(180, 148, 'bronzatura', 'ts tm') + txt(180, 160, 'senza ragnatele', 'ts tm')) +
        P3(2, txt(298, 62, 'tripidi', 'tb tm') + fogliaTop(250, 108, 92, 'fL3', 0) + ell(278, 104, 14, 5, 'fW o8') + ell(306, 110, 12, 4, 'fW o8') + [[274, 106], [284, 102], [304, 112], [310, 108]].map(function (p) { return circ(p[0], p[1], 1.3, 'fN'); }).join('') + txt(298, 148, 'argentature con', 'ts tm') + txt(298, 160, 'puntini neri', 'ts tm')) +
        txt(180, 190, 'se la foto mostra solo il danno', 'tb tm') + txt(180, 206, 'serve la lente per vedere se sono acari o tripidi', 'ts tm'));
      o += g('4', txt(180, 20, 'acari dei cereali', 'tb tm') + txt(180, 36, 'due specie riconosciute dall\'app', 'ts tm') +
        rect(8, 44, 170, 86, 'fW sN w1', 10) + txt(93, 60, 'Penthaleus major', 'tb tm') + I.acaro(93, 92, 3.6, 'fP') + txt(93, 122, '«blue oat mite»', 'ts tm') +
        rect(186, 44, 166, 86, 'fW sN w1', 10) + txt(269, 60, 'Petrobia latens', 'tb tm') + I.acaro(269, 92, 3.6, 'fA') + txt(269, 122, '«brown wheat mite»', 'ts tm') +
        txt(180, 146, 'in Colorado è nel campo dalla semina alla raccolta', 'ts tm') + H.mesi(30, 152, 300, [[9, 12, 'fO'], [1, 6, 'fO']], 14) +
        txt(180, 196, 'parassita sporadico dei cereali invernali', 'tb tm') + txt(180, 212, 'ma può fare danni economici', 'ts tm'));
      o += g('5', txt(180, 20, 'predatori e resistenza', 'tb tm') + txt(180, 36, 'ragnetti e tarsonemide si gestiscono in modo diverso', 'ts tm') +
        P2(0, txt(91, 62, 'ragnetti: fitoseidi', 'tb tm') + I.fitoseide(50, 100, 3.2) + arrow(76, 100, 100, 100, 'N') + I.acaro(124, 100, 3.2, 'fK') + txt(91, 128, 'Phytoseiulus, Amblyseius', 'ts tm') + txt(91, 140, 'evitare polvere e stress idrico', 'ts tm') + txt(91, 152, 'acaricidi selettivi oltre soglia', 'ts tm')) +
        P2(1, txt(269, 62, 'tarsonemide', 'tb tm') + I.fitoseide(228, 100, 3.2) + arrow(254, 100, 278, 100, 'N') + I.acaro(300, 100, 3.2, 'fY') + txt(269, 128, 'Neoseiulus californicus', 'ts tm') + txt(269, 140, 'e peperone resistente:', 'ts tm') + txt(269, 152, 'in studio su peperone in serra', 'ts tm')) +
        rect(30, 180, 300, 24, 'fK', 12) + txt(180, 196, 'alta resistenza ad alcuni acaricidi comuni', 'tw tb tm'));
      return svg(o, S.altri_acari.etichetta);
    }
  };

})(typeof window !== 'undefined' ? window : this);
