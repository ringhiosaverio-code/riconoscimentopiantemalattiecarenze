/* Pezzi di disegno in più per le scene dei gruppi «piante», «malattie» e «insetti» (meteo, mesi, frutti, alberi, foglie con
   sintomi, insetti). Si aggiungono a LezioniScene.helpers: i moduli dei gruppi li usano come H.sole(...), H.chioma(...).
   Stesse regole di app/lezioni_scene.js: coordinate nel quadro 360 x 220, colori come classi (f* riempimento, s* contorno). */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  var H = B.helpers, rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, goccia = H.goccia, fogliaTop = H.fogliaTop;
  var N = function (v) { return Math.round(v * 10) / 10; };
  var P = {};

  // ---------------------------------------------------------------- tempo e meteo
  P.sole = function (x, y, r) {
    r = r || 9;
    var s = '', i, a;
    for (i = 0; i < 8; i++) { a = i * Math.PI / 4; s += line(N(Math.cos(a) * (r + 3)), N(Math.sin(a) * (r + 3)), N(Math.cos(a) * (r + 7)), N(Math.sin(a) * (r + 7)), 'sY w2'); }
    return at(x, y, circ(0, 0, r, 'fY') + s);
  };
  P.luna = function (x, y, r) { r = r || 9; return at(x, y, circ(0, 0, r, 'fY') + circ(r * 0.5, -r * 0.3, r * 0.9, 'fW')); };
  P.nuvola = function (x, y, s, c) {
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + circ(-11, 3, 9, c || 'fG') + circ(1, -3, 12, c || 'fG') + circ(14, 4, 8, c || 'fG') + rect(-20, 3, 42, 9, c || 'fG', 4) + '</g>');
  };
  P.pioggia = function (x, y, n) {
    n = n || 4;
    var s = '', i;
    for (i = 0; i < n; i++) s += '<g class="cade" style="animation-delay:' + N(i * 0.37) + 's">' + goccia(N(i * 9 - (n - 1) * 4.5), 0, 'fP') + '</g>';
    return at(x, y, s);
  };
  P.termometro = function (x, y, caldo) {
    var h = 26;
    return at(x, y, rect(-3, -h, 6, h, 'fW sN w1', 3) + rect(-1.5, N(-h * caldo), 3, N(h * caldo), 'fK', 1) + circ(0, 4, 5.5, 'fK sN w1'));
  };
  // etichetta a pastiglia
  P.chip = function (x, y, w, testo, c, tc) { return rect(N(x - w / 2), y - 9, w, 18, (c || 'fW') + ' sN w1', 9) + txt(x, y + 3.5, testo, (tc || '') + ' ts tm'); };
  // asse dei 12 mesi (gennaio-dicembre) con fasce colorate: fasce = [[dal mese, al mese, classe del colore, riga]] con mesi da 1 a 12
  var MESI = 'GFMAMGLASOND';
  P.mesi = function (x, y, w, fasce, h) {
    h = h || 16;
    var cw = w / 12, s = '', i;
    for (i = 0; i < 12; i++) s += rect(N(x + i * cw), y, N(cw), h, 'fW sN w1') + txt(N(x + i * cw + cw / 2), y + h - 4.5, MESI.charAt(i), 'ts tm');
    (fasce || []).forEach(function (f) { s += rect(N(x + (f[0] - 1) * cw), y + h + 3 + (f[3] || 0) * 9, N((f[1] - f[0] + 1) * cw), 7, f[2], 3); });
    return s;
  };

  // ---------------------------------------------------------------- piante, frutti, legno
  P.frutto = function (x, y, r, c) { return at(x, y, circ(0, 0, r, c || 'fK') + line(0, -r, 1, -r - 4, 'sL2 w2') + ell(3.5, -r - 2, 3.5, 1.8, 'fL3', -20)); };
  P.oliva = function (x, y, c, s) { s = s || 1; return at(x, y, ell(0, 0, 4 * s, 6 * s, c || 'fI') + line(0, -6 * s, 1, -9 * s, 'sL2 w1')); };
  P.grappolo = function (x, y, s, c) {
    s = s || 1;
    var d = '', i, j;
    for (j = 0; j < 4; j++) for (i = 0; i <= 3 - j; i++) d += circ(N((i - (3 - j) / 2) * 6 * s), N(j * 5.2 * s), N(3 * s), c || 'fS');
    return at(x, y, d + line(0, -2, 0, N(-6 * s), 'sL2 w2'));
  };
  P.fiore = function (x, y, r, c) {
    r = r || 5;
    var s = '', i;
    for (i = 0; i < 5; i++) s += '<g transform="rotate(' + i * 72 + ')">' + ell(0, N(-r * 0.9), N(r * 0.5), N(r * 0.85), c || 'fW sN w1') + '</g>';
    return at(x, y, s + circ(0, 0, N(r * 0.4), 'fY'));
  };
  // un albero con la chioma: tipo = olivo, agrume, frutteto (s = scala; la base del tronco è in x, y)
  P.albero = function (x, y, s, tipo, frutti) {
    var cc = { olivo: 'fL4', agrume: 'fL2', frutteto: 'fL3' }[tipo] || 'fL3', fr = { olivo: ['fI', 2.4], agrume: ['fO', 3.6], frutteto: ['fK', 3.4] }[tipo] || ['fK', 3];
    var d = rect(-3, -24, 6, 24, 'fA', 2) + ell(0, -36, 24, 18, cc) + ell(-14, -27, 13, 10, cc) + ell(14, -27, 13, 10, cc);
    if (frutti !== false) [[-10, -38], [9, -42], [0, -30], [15, -28], [-17, -27]].forEach(function (p) { d += circ(p[0], p[1], fr[1], fr[0]); });
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + d + '</g>');
  };
  // la vite: palo, filo, tralcio con foglie e un grappolo
  P.vite = function (x, y, s, grappoli) {
    var d = rect(-2, -44, 4, 44, 'fA', 1) + line(-34, -34, 34, -34, 'sA w2') + path('M-30,-34 C-20,-48 -10,-30 0,-38 C10,-46 20,-30 30,-36', 'sL2 w2 nf') +
      fogliaTop(-22, -40, 16, 'fL3', -50) + fogliaTop(-4, -40, 16, 'fL3', -130) + fogliaTop(14, -38, 16, 'fL3', -40) + fogliaTop(26, -38, 14, 'fL3', -110);
    if (grappoli !== false) d += P.grappolo(-14, -33, 0.9, 'fS') + P.grappolo(8, -33, 0.8, 'fS');
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + d + '</g>');
  };
  // un ortaggio giovane: fusto con tre foglie (e un frutto se f)
  P.pianta = function (x, y, s, f) {
    var d = line(0, 0, 0, -26, 'sL2 w3') + fogliaTop(0, -8, 20, 'fL3', -35) + fogliaTop(0, -14, 20, 'fL3', -145) + fogliaTop(0, -24, 18, 'fL3', -80);
    if (f) d += P.frutto(8, -6, 5, f);
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + d + '</g>');
  };
  P.terra = function (y) { return rect(0, y, 360, 220 - y, 'fA o3'); };
  P.radici = function (x, y, s) {
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + path('M0,0 C-4,12 -14,20 -22,30 M0,0 C0,14 2,22 0,34 M0,0 C4,12 14,20 22,30 M-8,14 C-16,16 -24,16 -30,14 M8,14 C16,16 24,16 30,14', 'sA w2 nf') + '</g>');
  };
  P.ferita = function (x, y) { return at(x, y, path('M-4,-8 l3,5 l-4,4 l5,6', 'sK w2 nf') + circ(1, 3, 1.5, 'fK')); };

  // ---------------------------------------------------------------- foglie con sintomi
  // un segno su una foglia, centrato in (x, y), grande r: i nomi sono quelli usati nei corsi
  function segno(tipo, x, y, r) {
    switch (tipo) {
      case 'olio': return ell(x, y, r * 1.5, r, 'fY o8');
      case 'secca': return ell(x, y, r, r * 0.8, 'fA');
      case 'occhio': return circ(x, y, r * 1.5, 'nf sY w2') + circ(x, y, r, 'fI o8');
      case 'anelli': return circ(x, y, r, 'fA') + circ(x, y, r * 0.65, 'nf sI w1') + circ(x, y, r * 0.3, 'nf sI w1');
      case 'polvere': return ell(x, y, r * 1.4, r, 'fW o8');
      case 'muffa': return ell(x, y, r * 1.4, r * 1.1, 'fW') + ell(x + 1, y + 1, r * 0.8, r * 0.6, 'fG o6');
      case 'pustola': return circ(x, y, r * 0.65, 'fO') + circ(x + r * 0.5, y - r * 0.3, r * 0.35, 'fK o8');
      case 'puntini': return circ(x, y, 1, 'fI') + circ(x + 3, y + 2, 1, 'fI') + circ(x - 2, y + 3, 1, 'fI');
      case 'angolare': return path('M' + N(x - r) + ',' + y + ' l' + r + ',' + (-r) + ' l' + r + ',' + r + ' l' + N(-r * 0.6) + ',' + r + ' z', 'fA o8');
      case 'ticchio': return ell(x, y, r * 1.1, r * 0.85, 'fL2') + ell(x + 1, y, r * 0.7, r * 0.5, 'fI o6');
      case 'grigia': return ell(x, y, r * 1.4, r, 'fG o8') + ell(x - 1, y - 1, r * 0.8, r * 0.5, 'fG');
      case 'fumaggine': return ell(x, y, r * 1.6, r * 1.1, 'fI o8');
      case 'buco': return circ(x, y, r * 0.8, 'fW');
    }
    return '';
  }
  P.segno = segno;
  // foglia con segni: lista = [[tipo, u, v, r]] con u lungo la foglia (0-1), v di lato (-1 e 1 sono i bordi) e r grandezza
  P.fogliaSegni = function (x, y, w, rot, lista, c) {
    var h = w * 0.27, s = fogliaTop(0, 0, w, c || 'fL');
    (lista || []).forEach(function (m) { s += segno(m[0], N(m[1] * w), N(m[2] * h * 0.62), m[3] || 4); });
    return at(x, y, '<g transform="rotate(' + (rot || 0) + ')">' + s + '</g>');
  };
  // ifa di un fungo che cresce: filamento con rami
  P.ifa = function (x, y, len, rot) {
    len = len || 30;
    return at(x, y, '<g transform="rotate(' + (rot || 0) + ')">' + path('M0,0 C' + N(len * 0.3) + ',-4 ' + N(len * 0.6) + ',4 ' + len + ',0 M' + N(len * 0.4) + ',0 l8,-9 M' + N(len * 0.65) + ',1 l7,9', 'sS w2 nf') + circ(len, 0, 2.4, 'fS') + '</g>');
  };
  // elenco di voci con un'icona a sinistra: voci = [[tipo di segno o '', riga in grassetto, riga sotto (facoltativa)]]
  P.elenco = function (x, y, voci, dy) {
    dy = dy || 30;
    var s = '';
    voci.forEach(function (v, i) {
      var yy = y + i * dy;
      s += (v[0] ? segno(v[0], x, yy, 4) : '') + txt(x + 15, yy + (v[2] ? -1 : 3), v[1], 'tb') + (v[2] ? txt(x + 15, yy + 11, v[2], 'ts') : '');
    });
    return s;
  };
  P.lente = function (x, y, r) { r = r || 11; return at(x, y, circ(0, 0, r, 'nf sN w3') + circ(0, 0, r - 2, 'fW o3') + line(N(r * 0.72), N(r * 0.72), N(r * 1.7), N(r * 1.7), 'sN w4')); };
  P.cartello = function (x, y, w, h, c) { return rect(N(x - w / 2), N(y - h / 2), w, h, (c || 'fW') + ' sN w1', 8); };
  // pallino numerato (passi, ordine)
  P.numero = function (x, y, n, c) { return circ(x, y, 8, c || 'fI') + txt(x, y + 3.6, String(n), 'tw tb tm'); };

  Object.keys(P).forEach(function (k) { H[k] = P[k]; });
  H.MESI = MESI;
})(typeof window !== 'undefined' ? window : this);
