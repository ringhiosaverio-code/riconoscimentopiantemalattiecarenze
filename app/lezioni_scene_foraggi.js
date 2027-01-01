/* Disegni delle lezioni su leguminose, prati ed erbai (configs/lezioni_leguminose.yaml e lezioni_foraggere.yaml).
   Ogni scena è un elenco di riquadri, uno per passo, fatti con gli stessi pezzi: piante, calendario, clima, usi, elenchi,
   numeri, animali. Le stesse regole di app/lezioni_scene.js: quadro 360 x 220, colori come classi. I numeri scritti qui
   vengono dalle stesse fonti dei testi (lo controlla tests/test_lezioni.py). */
(function (root) {
  'use strict';
  var nodo = typeof module !== 'undefined' && module.exports;
  var B = nodo ? require('./lezioni_scene.js') : root.LezioniScene;
  if (nodo) require('./lezioni_scene_pezzi.js');
  var H = B.helpers, rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, arrow = H.arrow,
    croce = H.croce, spunta = H.spunta, goccia = H.goccia, svg = H.svg;
  var N = function (v) { return Math.round(v * 10) / 10; };
  var RAD = Math.PI / 180;

  // ---------------------------------------------------------------- foglie, fiori, baccelli
  function stelo(x0, y0, x1, y1, w, c) {
    return path('M' + N(x0) + ',' + N(y0) + ' Q' + N((x0 + x1) / 2 + (y1 - y0) * 0.07) + ',' + N((y0 + y1) / 2) + ' ' + N(x1) + ',' + N(y1), (c || 'sL2') + ' nf ' + (w || 'w2'));
  }
  // fogliolina che parte da (x, y) nella direzione rot (gradi, 0 = destra, -90 = su), lunga l e larga w
  function fogliolina(x, y, l, w, rot, c) {
    var cx = x + Math.cos(rot * RAD) * l / 2, cy = y + Math.sin(rot * RAD) * l / 2;
    return ell(N(cx), N(cy), N(l / 2), N(w / 2), c || 'fL3', N(rot));
  }
  function trifoglia(x, y, rot, l, w, c, macchia) {
    var s = '', k = [-55, 0, 55];
    k.forEach(function (d) { s += fogliolina(x, y, l, w, rot + d, c); });
    if (macchia) k.forEach(function (d) { var a = (rot + d) * RAD; s += circ(N(x + Math.cos(a) * l * 0.55), N(y + Math.sin(a) * l * 0.55), N(w * 0.16), 'fL4'); });
    return s;
  }
  function pennata(x, y, rot, len, coppie, l, w, viticcio, c) {
    var ux = Math.cos(rot * RAD), uy = Math.sin(rot * RAD), s = line(N(x), N(y), N(x + ux * len), N(y + uy * len), 'sL2 w1'), i, px, py;
    for (i = 1; i <= coppie; i++) {
      px = x + ux * len * i / (coppie + 0.6); py = y + uy * len * i / (coppie + 0.6);
      s += fogliolina(px, py, l, w, rot - 70, c) + fogliolina(px, py, l, w, rot + 70, c);
    }
    var tx = x + ux * len, ty = y + uy * len;
    if (viticcio) s += path('M' + N(tx) + ',' + N(ty) + ' q' + N(ux * 8) + ',' + N(uy * 8 - 6) + ' ' + N(ux * 11 + 2) + ',' + N(uy * 11) + ' q2,5 -3,5', 'sL2 nf w1');
    else s += fogliolina(tx, ty, l, w, rot, c);
    return s;
  }
  function palmata(x, y, r, c) {
    var s = '', i;
    for (i = 0; i < 7; i++) s += fogliolina(x, y, r, r * 0.26, -200 + i * 36.5, c || 'fL3');
    return s + circ(x, y, 1.6, 'fL2');
  }
  function capolino(x, y, r, c) {
    var s = circ(x, y, r, c), i, a;
    for (i = 0; i < 10; i++) { a = i * 36 * RAD; s += circ(N(x + Math.cos(a) * r), N(y + Math.sin(a) * r), N(r * 0.34), c); }
    return s;
  }
  // grappolo di fiori allungato che sale da (x, y)
  function spiga(x, y, h, w, c) {
    var s = '', i, n = 7, f;
    for (i = 0; i < n; i++) {
      f = 1 - i / (n + 1);
      s += ell(N(x - w * 0.28 * f), N(y - h * i / n), N(w * 0.34 * f), N(h / n * 0.75), c, -30) + ell(N(x + w * 0.28 * f), N(y - h * i / n - 2), N(w * 0.34 * f), N(h / n * 0.75), c, 30);
    }
    return s + ell(x, N(y - h - 2), N(w * 0.14), N(h / n * 0.7), c);
  }
  // fiore a farfalla (fava, pisello, cece, veccia)
  function farfalla(x, y, r, c, macchia) {
    return ell(x, N(y - r * 0.5), r, N(r * 0.75), c || 'fW sN w1') + ell(N(x - r * 0.4), N(y + r * 0.3), N(r * 0.45), N(r * 0.65), c || 'fW sN w1', 25) +
      ell(N(x + r * 0.4), N(y + r * 0.3), N(r * 0.45), N(r * 0.65), c || 'fW sN w1', -25) + (macchia ? circ(x, N(y + r * 0.15), N(r * 0.32), macchia) : '');
  }
  // baccello che pende da (x, y): len, larghezza w, inclinazione rot (90 = in giù)
  function baccello(x, y, len, w, rot, c, semi) {
    var s = '<g transform="translate(' + N(x) + ' ' + N(y) + ') rotate(' + N(rot) + ')">' +
      path('M0,0 C' + N(len * 0.25) + ',' + N(-w * 0.75) + ' ' + N(len * 0.75) + ',' + N(-w * 0.75) + ' ' + N(len) + ',0 C' + N(len * 0.75) + ',' + N(w * 0.75) + ' ' + N(len * 0.25) + ',' + N(w * 0.75) + ' 0,0Z', c || 'fL sL2 w1'), i;
    for (i = 0; i < (semi || 0); i++) s += circ(N(len * (i + 1) / (semi + 1)), 0, N(w * 0.2), 'fL4');
    return s + '</g>';
  }
  function fittone(x, y, prof) {
    return path('M' + x + ',' + y + ' C' + (x - 2) + ',' + N(y + prof * 0.4) + ' ' + (x + 3) + ',' + N(y + prof * 0.7) + ' ' + x + ',' + N(y + prof) +
      ' M' + x + ',' + N(y + prof * 0.25) + ' l-12,9 M' + x + ',' + N(y + prof * 0.45) + ' l13,10 M' + x + ',' + N(y + prof * 0.65) + ' l-9,8', 'sA w2 nf');
  }

  // ---------------------------------------------------------------- le piante (base in 0,0; alte circa 110)
  var PIANTE = {
    medica: function () {
      var s = stelo(0, 0, -18, -92) + stelo(0, 0, 4, -104) + stelo(0, 0, 22, -86);
      [[-7, -36, -150], [-12, -60, -30], [2, -44, -40], [3, -72, -150], [12, -40, -20], [17, -66, -140]].forEach(function (p) { s += trifoglia(p[0], p[1], p[2], 13, 5.5); });
      return s + spiga(-18, -92, 14, 11, 'fS') + spiga(4, -104, 16, 12, 'fS') + spiga(22, -86, 13, 10, 'fS') + fittone(0, 0, 40);
    },
    sulla: function () {
      var s = stelo(0, 0, -14, -88, 'w3') + stelo(0, 0, 14, -96, 'w3');
      s += pennata(-5, -34, 200, 34, 3, 10, 7) + pennata(-9, -58, -35, 32, 3, 10, 7) + pennata(6, -44, -20, 34, 3, 10, 7) + pennata(10, -70, 215, 30, 3, 9, 6);
      return s + spiga(-14, -88, 22, 15, 'fK') + spiga(14, -96, 24, 16, 'fK') + fittone(0, 0, 44);
    },
    alessandrino: function () {
      var s = stelo(0, 0, -16, -82) + stelo(0, 0, 2, -96) + stelo(0, 0, 18, -76);
      [[-6, -30, -160], [-11, -56, -20], [1, -40, -30], [1, -66, -150], [9, -34, -15], [14, -56, -140]].forEach(function (p) { s += trifoglia(p[0], p[1], p[2], 15, 6); });
      return s + capolino(-16, -87, 7, 'fW sN w1') + capolino(2, -101, 7, 'fW sN w1') + capolino(18, -81, 7, 'fW sN w1');
    },
    incarnato: function () {
      var s = stelo(0, 0, -15, -78) + stelo(0, 0, 14, -84);
      [[-7, -30, -160], [-10, -52, -30], [7, -36, -20], [10, -58, -150]].forEach(function (p) { s += trifoglia(p[0], p[1], p[2], 14, 11); });
      return s + ell(-15, -93, 7, 16, 'fK') + ell(14, -99, 7, 17, 'fK') + fittone(0, 0, 26);
    },
    sotterraneo: function () {
      var s = stelo(0, 0, -40, -8) + stelo(0, 0, 40, -6) + stelo(0, 0, -20, -30) + stelo(0, 0, 18, -36);
      s += trifoglia(-40, -8, -120, 15, 12, 'fL3', true) + trifoglia(40, -6, -60, 15, 12, 'fL3', true) + trifoglia(-20, -30, -100, 16, 13, 'fL3', true) + trifoglia(18, -36, -75, 16, 13, 'fL3', true);
      s += farfalla(-30, -10, 4, 'fW sN w1') + path('M-24,-8 q3,8 0,18', 'sL2 nf w1') + ell(-24, 13, 6, 5, 'fA sN w1') + path('M28,-5 q-2,8 1,16', 'sL2 nf w1') + ell(29, 13, 6, 5, 'fA sN w1');
      return s;
    },
    violetto: function () {
      var s = stelo(0, 0, -17, -74) + stelo(0, 0, 3, -88) + stelo(0, 0, 20, -68);
      [[-8, -28, -165], [-12, -50, -30], [2, -38, -35], [2, -62, -150], [11, -30, -15], [16, -50, -145]].forEach(function (p) { s += trifoglia(p[0], p[1], p[2], 15, 9, 'fL3', true); });
      return s + capolino(-17, -80, 8, 'fS') + capolino(3, -95, 9, 'fS') + capolino(20, -74, 8, 'fS') + fittone(0, 0, 30);
    },
    ladino: function () {
      var s = path('M-44,-3 C-20,3 10,-6 44,-2', 'sL2 nf w3') + path('M-34,-2 l0,8 M-6,-2 l1,9 M26,-4 l-1,8', 'sA w1 nf');
      [[-36, -3, -40], [-6, -3, -55], [28, -4, -48]].forEach(function (p) { s += stelo(p[0], p[1], p[0], p[2], 'w1') + trifoglia(p[0], p[2], -90, 16, 13, 'fL3', true); });
      return s + stelo(-20, -1, -18, -66, 'w1') + capolino(-18, -72, 9, 'fW sN w1') + stelo(14, -4, 16, -74, 'w1') + capolino(16, -80, 9, 'fW sN w1');
    },
    lupinella: function () {
      var s = stelo(0, 0, -14, -76) + stelo(0, 0, 16, -82);
      s += pennata(-3, -20, 195, 36, 5, 9, 3.6) + pennata(-8, -44, -25, 34, 5, 9, 3.6) + pennata(5, -30, -18, 36, 5, 9, 3.6) + pennata(11, -56, 210, 32, 5, 8, 3.4);
      return s + spiga(-14, -76, 26, 12, 'fK o6') + spiga(16, -82, 28, 13, 'fK o6') + fittone(0, 0, 40);
    },
    ginestrino: function () {
      var s = stelo(0, 0, -26, -66) + stelo(0, 0, -2, -80) + stelo(0, 0, 26, -58);
      [[-10, -26, -160], [-18, -48, -40], [-1, -36, -30], [-2, -60, -150], [10, -22, -15], [19, -42, -130]].forEach(function (p) { s += trifoglia(p[0], p[1], p[2], 10, 5); });
      [[-26, -66], [-2, -80], [26, -58]].forEach(function (p) { s += farfalla(p[0] - 6, p[1] - 4, 5, 'fY') + farfalla(p[0] + 5, p[1] - 6, 5, 'fY') + farfalla(p[0], p[1] - 11, 5, 'fY'); });
      return s + fittone(0, 0, 36);
    },
    veccia: function () {
      var s = stelo(0, 0, -20, -70) + stelo(0, 0, 6, -96) + stelo(0, 0, 28, -60);
      s += pennata(-9, -30, 190, 32, 5, 9, 3.6, true) + pennata(-14, -54, -30, 34, 5, 9, 3.6, true) + pennata(3, -50, -15, 34, 5, 9, 3.6, true) +
        pennata(4, -76, 205, 32, 5, 9, 3.6, true) + pennata(16, -34, -35, 32, 5, 9, 3.6, true);
      return s + farfalla(-20, -74, 5, 'fS') + farfalla(7, -100, 5, 'fS') + farfalla(29, -64, 5, 'fS');
    },
    fava: function () {
      var s = line(0, 0, 0, -104, 'sL2 w5');
      s += fogliolina(0, -26, 28, 14, -150) + fogliolina(0, -26, 28, 14, -30) + fogliolina(0, -56, 27, 13, -160) + fogliolina(0, -56, 27, 13, -20) +
        fogliolina(0, -84, 24, 12, -145) + fogliolina(0, -84, 24, 12, -35) + fogliolina(0, -104, 20, 10, -100);
      s += farfalla(-7, -70, 5.5, 'fW sN w1', 'fI') + farfalla(8, -74, 5.5, 'fW sN w1', 'fI') + farfalla(-6, -94, 4.5, 'fW sN w1', 'fI');
      return s + baccello(2, -40, 36, 11, 62, 'fL sL2 w1', 3) + baccello(-2, -38, 32, 10, 115, 'fL sL2 w1', 3) + fittone(0, 0, 32);
    },
    pisello: function () {
      var s = stelo(0, 0, -6, -52) + stelo(-6, -52, 8, -98);
      [[-5, -30], [-2, -64], [7, -90]].forEach(function (p, i) {
        var d = i % 2 ? 1 : -1;
        s += fogliolina(p[0], p[1], 15, 12, -90 + d * 20) + fogliolina(p[0], p[1], 15, 12, -90 - d * 55) + pennata(p[0], p[1], d > 0 ? -20 : 200, 34, 2, 13, 8, true);
      });
      return s + farfalla(-12, -68, 6, 'fW sN w1') + baccello(4, -46, 34, 12, 40, 'fL sL2 w1', 5) + baccello(-6, -36, 30, 11, 138, 'fL sL2 w1', 4);
    },
    cece: function () {
      var s = stelo(0, 0, -26, -62) + stelo(0, 0, -4, -80) + stelo(0, 0, 24, -66);
      [[-6, -14, 200], [-16, -38, -40], [-2, -30, -25], [-3, -56, 215], [9, -24, -30], [18, -48, -110], [-26, -62, -130], [-4, -80, -80], [24, -66, -50]].forEach(function (p) { s += pennata(p[0], p[1], p[2], 22, 4, 6, 3.2, false, 'fL'); });
      s += farfalla(-12, -58, 3.5, 'fW sN w1') + farfalla(12, -52, 3.5, 'fW sN w1');
      return s + ell(-19, -24, 7, 9, 'fL4 sL2 w1', 25) + ell(15, -36, 7, 9, 'fL4 sL2 w1', -20) + ell(2, -46, 7, 9, 'fL4 sL2 w1') + fittone(0, 0, 34);
    },
    lenticchia: function () {
      var s = stelo(0, 0, -24, -46) + stelo(0, 0, -6, -62) + stelo(0, 0, 14, -58) + stelo(0, 0, 28, -40);
      [[-10, -18, 210], [-18, -34, -40], [-3, -30, -20], [-4, -48, 215], [7, -28, -30], [11, -46, -130], [20, -28, -20]].forEach(function (p) { s += pennata(p[0], p[1], p[2], 20, 5, 6, 2.2, true, 'fL3'); });
      [[-22, -42], [-8, -58], [13, -54], [26, -36]].forEach(function (p) { s += ell(p[0], p[1] + 4, 5, 3.4, 'fA sL2 w1', 30); });
      return s;
    },
    cicerchia: function () {
      var s = stelo(0, 0, -18, -74, 'w3') + stelo(0, 0, 14, -86, 'w3');
      [[-6, -24, 205], [-12, -50, -40], [5, -34, -30], [10, -62, 215], [-18, -74, -110], [14, -86, -60]].forEach(function (p) {
        s += fogliolina(p[0], p[1], 24, 4, p[2] - 14) + fogliolina(p[0], p[1], 24, 4, p[2] + 14) + path('M' + p[0] + ',' + p[1] + ' q3,-9 9,-8', 'sL2 nf w1');
      });
      return s + farfalla(-4, -54, 6, 'fC1') + baccello(3, -20, 28, 10, 30, 'fL sL2 w1', 3) + baccello(-4, -36, 26, 10, 145, 'fL sL2 w1', 3);
    },
    fagiolo: function () {
      var s = line(0, 0, 0, -96, 'sL2 w3');
      [[-1, -30, -165], [1, -52, -15], [-1, -74, -158], [1, -92, -40]].forEach(function (p) {
        var a = p[2] * RAD, fx = p[0] + Math.cos(a) * 14, fy = p[1] + Math.sin(a) * 14;
        s += line(p[0], p[1], N(fx), N(fy), 'sL2 w1') + trifoglia(N(fx), N(fy), p[2], 19, 15);
      });
      return s + farfalla(9, -70, 4, 'fW sN w1') + baccello(2, -44, 42, 6, 68, 'fL sL2 w1', 5) + baccello(-2, -36, 38, 6, 108, 'fL sL2 w1', 5);
    },
    soia: function () {
      var s = line(0, 0, 0, -94, 'sA w3');
      [[-1, -34, -155], [1, -56, -20], [-1, -78, -150], [1, -92, -55]].forEach(function (p) {
        var a = p[2] * RAD, fx = p[0] + Math.cos(a) * 18, fy = p[1] + Math.sin(a) * 18;
        s += line(p[0], p[1], N(fx), N(fy), 'sL2 w1') + trifoglia(N(fx), N(fy), p[2], 18, 12);
      });
      [[3, -24], [-3, -46], [3, -68]].forEach(function (p, i) {
        var d = i % 2 ? 180 : 0;
        s += baccello(p[0], p[1], 20, 8, d ? 140 : 40, 'fA sN w1', 2) + baccello(p[0], p[1] + 3, 18, 7, d ? 165 : 15, 'fA sN w1', 2);
      });
      return s;
    },
    lupino: function () {
      var s = line(0, 0, 0, -82, 'sL2 w4');
      s += stelo(0, -26, -30, -46, 'w1') + palmata(-30, -46, 19) + stelo(0, -38, 30, -56, 'w1') + palmata(30, -56, 19) + stelo(0, -50, -22, -72, 'w1') + palmata(-22, -72, 16);
      return s + spiga(0, -84, 30, 14, 'fW sN w1') + baccello(3, -14, 26, 10, 10, 'fA sN w1', 3) + fittone(0, 0, 36);
    },
    arachide: function () {
      var s = stelo(0, 0, -36, -34) + stelo(0, 0, -8, -54) + stelo(0, 0, 18, -50) + stelo(0, 0, 38, -28);
      [[-36, -34], [-8, -54], [18, -50], [38, -28], [-18, -22], [14, -24]].forEach(function (p) {
        s += fogliolina(p[0], p[1], 13, 8, -160) + fogliolina(p[0], p[1], 13, 8, -118) + fogliolina(p[0], p[1], 13, 8, -62) + fogliolina(p[0], p[1], 13, 8, -20);
      });
      s += farfalla(-14, -16, 4, 'fY') + farfalla(10, -18, 4, 'fY');
      [[-22, 18, -28], [-2, 24, -8], [24, 16, 22]].forEach(function (p) {
        s += path('M' + p[2] + ',-8 Q' + p[0] + ',0 ' + p[0] + ',' + p[1], 'sL2 nf w1') + ell(p[0] - 3, p[1] + 3, 5, 5.5, 'fA sN w1') + ell(p[0] + 4, p[1] + 7, 5, 5.5, 'fA sN w1');
      });
      return s;
    },
    fienogreco: function () {
      var s = stelo(0, 0, -14, -78) + stelo(0, 0, 12, -90);
      [[-5, -24, -155], [-9, -48, -30], [6, -38, -20], [8, -64, -150]].forEach(function (p) { s += trifoglia(p[0], p[1], p[2], 15, 9); });
      s += farfalla(-14, -78, 4, 'fY o8') + farfalla(12, -90, 4, 'fY o8');
      return s + path('M-12,-68 C-34,-66 -38,-42 -34,-26', 'sA w3 nf') + path('M11,-80 C34,-80 40,-56 38,-38', 'sA w3 nf') + path('M-9,-56 C8,-52 12,-34 10,-18', 'sA w3 nf');
    },
    carrubo: function () {
      var s = rect(-6, -46, 12, 46, 'fA', 3) + ell(0, -76, 44, 34, 'fL2') + ell(-28, -60, 24, 18, 'fL2') + ell(28, -60, 24, 18, 'fL2'), i;
      for (i = 0; i < 12; i++) s += ell(N(-34 + (i * 31) % 70), N(-94 + (i * 17) % 46), 6, 4, 'fL3', (i * 47) % 180);
      [[-22, -58, 100], [-6, -52, 82], [14, -62, 104], [28, -54, 74]].forEach(function (p) { s += baccello(p[0], p[1], 30, 7, p[2], 'fI o8', 0); });
      return s;
    },
    loiessa: function () { return graminacea('loiessa'); },
    loietto: function () { return graminacea('loietto'); },
    festuca: function () { return graminacea('festuca'); },
    mazzolina: function () { return graminacea('mazzolina'); },
    codaditopo: function () { return graminacea('codaditopo'); },
    gramigna: function () {
      var s = path('M-50,-3 C-24,4 8,-7 50,-2', 'sA nf w3') + path('M-38,0 l-2,10 M-8,-2 l0,11 M26,-3 l3,10', 'sA w1 nf');
      [-38, -8, 26].forEach(function (x, i) {
        s += lamina(x, -2, x - 16, -26, 'sL3') + lamina(x, -2, x + 14, -22, 'sL3') + stelo(x, -2, x + 2, -52 - i * 8, 'w1');
        [-150, -118, -62, -30].forEach(function (a) { var r = a * RAD, tx = x + 2, ty = -52 - i * 8; s += line(tx, ty, N(tx + Math.cos(r) * 17), N(ty + Math.sin(r) * 17), 'sS w2'); });
      });
      return s;
    },
    avena: function () { return graminacea('avena'); },
    orzo: function () { return graminacea('orzo'); },
    triticale: function () { return graminacea('triticale'); },
    segale: function () { return graminacea('segale'); },
    mais: function () {
      var s = line(0, 0, 0, -104, 'sL2 w5');
      s += lamina(0, -18, -38, -34, 'sL3', 'w5') + lamina(0, -36, 40, -52, 'sL3', 'w5') + lamina(0, -58, -40, -76, 'sL3', 'w5') + lamina(0, -76, 34, -96, 'sL3', 'w4');
      s += ell(9, -50, 7, 20, 'fY sA w1', 22) + ell(8, -46, 8, 15, 'fL o8', 24) + path('M15,-68 q8,-6 12,2 M15,-68 q10,-2 11,8 M15,-69 q3,-9 10,-7', 'sO nf w1');
      return s + path('M0,-104 l-12,-14 M0,-104 l0,-18 M0,-104 l12,-14 M0,-108 l-7,-10 M0,-108 l8,-10', 'sA w2 nf');
    },
    sorgo: function () {
      var s = line(0, 0, 0, -86, 'sL2 w4');
      s += lamina(0, -20, -36, -40, 'sL3', 'w4') + lamina(0, -40, 36, -62, 'sL3', 'w4') + lamina(0, -60, -32, -82, 'sL3', 'w4');
      for (var i = 0; i < 38; i++) s += circ(N((i % 5 - 2) * 4.6 + (i % 2)), N(-90 - (i % 8) * 3.6), 2.8, i % 3 ? 'fK' : 'fA');
      return s;
    },
    miglio: function () {
      var s = line(0, 0, -2, -82, 'sL2 w3') + lamina(0, -20, -30, -42, 'sL3', 'w3') + lamina(-1, -42, 30, -62, 'sL3', 'w3');
      [[26, -74], [18, -58], [34, -92], [8, -108], [-20, -96], [22, -108]].forEach(function (p) {
        s += path('M-2,-82 Q' + N(p[0] * 0.6) + ',' + (p[1] - 14) + ' ' + p[0] + ',' + p[1], 'sA nf w1') + ell(p[0], p[1] + 3, 3, 6, 'fY sA w1', 12) + ell(p[0] * 0.7, p[1] - 6, 2.6, 5, 'fY sA w1');
      });
      return s;
    },
    panico: function () {
      var s = line(0, 0, 0, -74, 'sL2 w3') + lamina(0, -18, -32, -40, 'sL3', 'w3') + lamina(0, -38, 32, -58, 'sL3', 'w3'), i;
      s += ell(2, -94, 10, 22, 'fY', 8);
      for (i = 0; i < 18; i++) s += line(N(2 + (i % 2 ? 8 : -8)), N(-112 + i * 2.2), N(2 + (i % 2 ? 16 : -16)), N(-116 + i * 2.2), 'sA w1');
      return s;
    },
    colza: function () {
      var s = stelo(0, 0, 0, -88, 'w3') + fogliolina(0, -14, 34, 17, -165, 'fL2') + fogliolina(0, -30, 30, 14, -15, 'fL2') + stelo(0, -46, -20, -84, 'w1') + stelo(0, -58, 20, -96, 'w1');
      [[0, -94], [-20, -88], [20, -100]].forEach(function (p) {
        [[0, 0], [-7, 5], [7, 5], [-3, -7], [6, -5]].forEach(function (q) {
          s += circ(p[0] + q[0] - 2.4, p[1] + q[1], 2.4, 'fY') + circ(p[0] + q[0] + 2.4, p[1] + q[1], 2.4, 'fY') + circ(p[0] + q[0], p[1] + q[1] - 2.4, 2.4, 'fY') + circ(p[0] + q[0], p[1] + q[1] + 2.4, 2.4, 'fY');
        });
      });
      return s + line(0, -46, 18, -62, 'sL3 w3') + line(0, -38, -18, -56, 'sL3 w3') + line(0, -62, -14, -74, 'sL3 w3');
    },
    cavolo: function () {
      var s = line(0, 0, 0, -58, 'sL4 w6');
      [[-165, -20, 44], [-15, -30, 44], [-150, -44, 40], [-30, -52, 40], [-100, -58, 38]].forEach(function (p) {
        s += fogliolina(0, p[1], p[2], p[2] * 0.5, p[0], 'fC2') + line(0, p[1], N(Math.cos(p[0] * RAD) * p[2] * 0.8), N(p[1] + Math.sin(p[0] * RAD) * p[2] * 0.8), 'sL4 w1');
      });
      return s;
    },
    bietola: function () {
      var s = path('M-16,-8 C-18,10 -6,28 0,34 C6,28 18,10 16,-8 C8,-14 -8,-14 -16,-8Z', 'fO sA w1');
      [[-140, 46], [-112, 58], [-84, 62], [-58, 56], [-36, 44]].forEach(function (p) {
        var r = p[0] * RAD, ex = Math.cos(r) * p[1], ey = -8 + Math.sin(r) * p[1];
        s += line(0, -8, N(ex * 0.5), N(-8 + (ey + 8) * 0.5), 'sK w2') + fogliolina(ex * 0.4, -8 + (ey + 8) * 0.4, p[1] * 0.75, p[1] * 0.38, p[0], 'fL3');
      });
      return s;
    },
    cicoria: function () {
      var s = '';
      [[-172, 40], [-148, 46], [-32, 46], [-8, 40], [-125, 38], [-55, 38]].forEach(function (p) { s += fogliolina(0, -4, p[1], p[1] * 0.26, p[0], 'fL3'); });
      s += stelo(0, -6, -8, -100, 'w2') + stelo(-4, -48, 18, -82, 'w1') + stelo(-6, -70, -26, -92, 'w1');
      [[-8, -102], [19, -84], [-27, -94], [-6, -66]].forEach(function (p) {
        var i, a;
        for (i = 0; i < 12; i++) { a = i * 30 * RAD; s += line(p[0], p[1], N(p[0] + Math.cos(a) * 8), N(p[1] + Math.sin(a) * 8), 'sP w2'); }
        s += circ(p[0], p[1], 2.4, 'fC4');
      });
      return s + fittone(0, 0, 34);
    },
    // ------------------------------------------------------------ le erbe velenose
    ferula: function () {
      var s = line(0, 0, 0, -104, 'sL2 w3') + stelo(0, -46, -30, -84, 'w2') + stelo(0, -60, 30, -92, 'w2');
      [[-150, 40], [-120, 36], [-60, 38], [-32, 42], [-170, 34], [-8, 34]].forEach(function (p) {
        var r = p[0] * RAD, ex = Math.cos(r) * p[1], ey = -14 + Math.sin(r) * p[1] * 0.7, i;
        s += line(0, -12, N(ex), N(ey), 'sL2 w1');
        for (i = 1; i <= 4; i++) s += line(N(ex * i / 5), N(-12 + (ey + 12) * i / 5), N(ex * i / 5 + Math.cos(r - 0.9) * 10), N(-12 + (ey + 12) * i / 5 + Math.sin(r - 0.9) * 8), 'sL2 w1');
      });
      [[0, -110, 22], [-30, -90, 16], [30, -98, 16]].forEach(function (u) {
        var i, x;
        for (i = -3; i <= 3; i++) { x = u[0] + i * u[2] / 3.4; s += line(u[0], u[1] + 10, N(x), N(u[1] + Math.abs(i) * 1.4), 'sL2 w1') + circ(N(x), N(u[1] + Math.abs(i) * 1.4), 3.4, 'fY sO w1'); }
      });
      return s + fittone(0, 0, 36);
    },
    colchico: function () {
      var s = ell(0, 14, 11, 13, 'fA sN w1') + fogliolina(6, -2, 58, 13, -68, 'fL2') + fogliolina(10, -2, 52, 12, -44, 'fL2') + fogliolina(2, -2, 60, 13, -86, 'fL2');
      [[-30, -62], [-10, -80], [-44, -40]].forEach(function (p) {
        s += path('M0,4 Q' + N(p[0] * 0.75) + ',' + N(p[1] * 0.35) + ' ' + p[0] + ',' + p[1], 'sL4 nf w3');
        [-34, -12, 12, 34].forEach(function (d) { s += fogliolina(p[0], p[1] + 2, 24, 8, -90 + d, 'fS'); });
        s += circ(p[0], p[1] - 6, 2.4, 'fY');
      });
      return s;
    },
    cicuta: function () {
      var s = line(0, 0, 0, -96, 'sL3 w3') + stelo(0, -44, -30, -80, 'w2') + stelo(0, -58, 30, -86, 'w2');
      [[0, -12], [-1, -28], [1, -50], [0, -72], [-1, -88]].forEach(function (p) { s += circ(p[0], p[1], 2.2, 'fS'); });
      [[-160, 40], [-135, 34], [-45, 36], [-18, 42]].forEach(function (p) {
        var r = p[0] * RAD, ex = Math.cos(r) * p[1], ey = -16 + Math.sin(r) * p[1] * 0.6;
        s += line(0, -14, N(ex), N(ey), 'sL2 w1') + pennata(N(ex * 0.3), N(-14 + (ey + 14) * 0.3), p[0], p[1] * 0.75, 4, 9, 3.4);
      });
      [[0, -106, 20], [-30, -90, 15], [30, -96, 15]].forEach(function (u) {
        var i, x, y;
        for (i = -3; i <= 3; i++) { x = u[0] + i * u[2] / 3.4; y = u[1] + Math.abs(i) * 1.6; s += line(u[0], u[1] + 10, N(x), N(y), 'sL2 w1') + circ(N(x), N(y), 3, 'fW sN w1') + circ(N(x - 3), N(y - 3), 2.2, 'fW sN w1') + circ(N(x + 3), N(y - 3), 2.2, 'fW sN w1'); }
      });
      return s + fittone(0, 0, 30);
    },
    senecio: function () {
      var s = line(0, 0, 0, -78, 'sL2 w3') + stelo(0, -40, -28, -84) + stelo(0, -52, 28, -90) + stelo(0, -70, -8, -102) + stelo(0, -66, 12, -96, 'w1');
      [[-14, -14, -160], [14, -22, -20], [-14, -34, -155], [13, -46, -25], [-10, -58, -150]].forEach(function (p) {
        s += pennata(0, p[1] + 4, p[2], 30, 3, 10, 6);
      });
      [[-28, -88], [28, -94], [-8, -106], [12, -99], [-18, -76]].forEach(function (p) {
        var i, a;
        for (i = 0; i < 9; i++) { a = i * 40 * RAD; s += ell(N(p[0] + Math.cos(a) * 7), N(p[1] + Math.sin(a) * 7), 4, 2, 'fY', N(i * 40)); }
        s += circ(p[0], p[1], 3.6, 'fO');
      });
      return s + fittone(0, 0, 28);
    },
    oleandro: function () {
      var s = stelo(0, 0, -34, -86, 'w3') + stelo(0, 0, 0, -100, 'w3') + stelo(0, 0, 34, -80, 'w3');
      [[-34, -86], [0, -100], [34, -80]].forEach(function (c) {
        [0.34, 0.6, 0.86].forEach(function (f) {
          var x = c[0] * f, y = c[1] * f;
          s += fogliolina(x, y, 30, 7, -158, 'fL2') + fogliolina(x, y, 30, 7, -22, 'fL2') + fogliolina(x, y, 26, 6, -100, 'fL2');
        });
        [[-8, -2], [7, -6], [1, 6], [-3, -11]].forEach(function (d) {
          var i, a, px = c[0] + d[0], py = c[1] - 8 + d[1];
          for (i = 0; i < 5; i++) { a = i * 72 * RAD; s += circ(N(px + Math.cos(a) * 3.6), N(py + Math.sin(a) * 3.6), 3.1, 'fK o7'); }
          s += circ(N(px), N(py), 1.7, 'fY');
        });
      });
      return s;
    },
    felce: function () {
      var s = '';
      [[0, -110, 0], [-44, -74, -1], [44, -80, 1]].forEach(function (f) {
        s += stelo(0, 0, f[0], f[1], 'w2');
        var i, x, y, l, a = Math.atan2(f[1], f[0]) / RAD;
        for (i = 2; i <= 8; i++) {
          x = f[0] * i / 9; y = f[1] * i / 9; l = 34 * (1 - i / 10.5);
          s += pennata(N(x), N(y), N(a - 68), N(l), 3, 7, 3, false, 'fL2') + pennata(N(x), N(y), N(a + 68), N(l), 3, 7, 3, false, 'fL2');
        }
        s += fogliolina(f[0] * 0.9, f[1] * 0.9, 16, 5, a, 'fL2');
      });
      return s + path('M-34,8 C-14,2 12,14 36,6', 'sA w3 nf');
    }
  };
  function lamina(x0, y0, x1, y1, c, w) {
    return path('M' + N(x0) + ',' + N(y0) + ' Q' + N(x0 + (x1 - x0) * 0.45) + ',' + N(y1 - 14) + ' ' + N(x1) + ',' + N(y1), (c || 'sL3') + ' nf ' + (w || 'w3'));
  }
  function graminacea(tipo) {
    var s = lamina(0, 0, -34, -30) + lamina(0, 0, 32, -36) + lamina(0, -6, -20, -52) + lamina(0, -6, 22, -56);
    var culmi = { loiessa: [[-16, -98], [14, -106]], loietto: [[-14, -82], [12, -90]], festuca: [[-14, -96], [14, -104]], mazzolina: [[-14, -92], [16, -100]],
      codaditopo: [[-13, -88], [13, -98]], avena: [[-16, -92], [14, -100]], orzo: [[-13, -78], [13, -84]], triticale: [[-14, -88], [14, -94]], segale: [[-16, -104], [15, -110]] }[tipo];
    culmi.forEach(function (c) {
      var x = c[0], y = c[1], i, d;
      s += stelo(0, 0, x, y, 'w2');
      if (tipo === 'loiessa' || tipo === 'loietto') {
        for (i = 0; i < 7; i++) {
          d = i % 2 ? 1 : -1;
          s += ell(x + d * 3.4, y - i * 5.6, 2.6, 6, 'fL3 sL2 w1', d * 25);
          if (tipo === 'loiessa') s += line(x + d * 5, y - i * 5.6 - 4, x + d * 8, y - i * 5.6 - 15, 'sL2 w1');
        }
      } else if (tipo === 'festuca') {
        [[-12, -8], [13, -14], [-9, -24], [9, -30], [0, -38]].forEach(function (r) { s += path('M' + x + ',' + (y + 6) + ' Q' + x + ',' + (y + r[1]) + ' ' + (x + r[0]) + ',' + (y + r[1]), 'sA nf w1') + ell(x + r[0], y + r[1], 2.6, 6, 'fL sL2 w1', r[0]); });
      } else if (tipo === 'mazzolina') {
        [[-11, -6, 6], [8, -18, 7], [-2, -30, 6]].forEach(function (r) {
          s += line(x, y, x + r[0], y + r[1], 'sL2 w1') + circ(x + r[0], y + r[1], r[2], 'fL3') + circ(x + r[0] + 3, y + r[1] - 4, r[2] * 0.6, 'fL') + circ(x + r[0] - 4, y + r[1] - 3, r[2] * 0.6, 'fL');
        });
      } else if (tipo === 'codaditopo') {
        s += rect(x - 5, y - 36, 10, 36, 'fL sL2 w1', 5);
        for (i = 0; i < 11; i++) s += line(x - 5, y - 33 + i * 3, x + 5, y - 33 + i * 3, 'sL2 w1');
      } else if (tipo === 'avena') {
        [[-14, 2], [14, -6], [-10, -18], [11, -24], [2, -34]].forEach(function (r) {
          s += path('M' + x + ',' + y + ' Q' + (x + r[0] * 0.8) + ',' + (y + r[1] - 14) + ' ' + (x + r[0]) + ',' + (y + r[1]), 'sA nf w1') + ell(x + r[0], y + r[1] + 6, 3, 7.5, 'fY sA w1', -r[0] * 0.6);
        });
      } else {
        var lungo = tipo === 'segale', nd = tipo === 'orzo' ? 6 : 7;
        for (i = 0; i < nd; i++) {
          d = i % 2 ? 1 : -1;
          s += ell(x + d * (lungo ? 2.4 : 3.6), y - i * 5.2, lungo ? 2.4 : 3.6, 5.4, 'fY sA w1', d * 20);
          s += line(x + d * 5, y - i * 5.2 - 3, x + d * (tipo === 'orzo' ? 11 : 9), y - i * 5.2 - (tipo === 'orzo' ? 34 : tipo === 'segale' ? 20 : 17), 'sA w1');
        }
      }
    });
    return s;
  }
  function pianta(nome, s) {
    var f = PIANTE[nome];
    if (!f) throw new Error('pianta sconosciuta: ' + nome);
    return s && s !== 1 ? '<g transform="scale(' + s + ')">' + f() + '</g>' : f();
  }

  // ---------------------------------------------------------------- icone
  function mucca(x, y, s) {
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + rect(-30, -34, 52, 26, 'fW sN w2', 12) + ell(-14, -25, 8, 6, 'fI') + ell(6, -18, 7, 5, 'fI') +
      line(-24, -10, -24, 4, 'sN w3') + line(-14, -10, -14, 4, 'sN w3') + line(8, -10, 8, 4, 'sN w3') + line(17, -10, 17, 4, 'sN w3') +
      rect(20, -44, 18, 20, 'fW sN w2', 7) + ell(29, -27, 8, 5, 'fT') + circ(25, -36, 1.6, 'fI') + circ(33, -36, 1.6, 'fI') + path('M21,-43 l-6,-6 M37,-43 l6,-6', 'sA w2 nf') +
      path('M-30,-30 q-9,8 -7,20', 'sN w2 nf') + ell(-6, -7, 7, 4, 'fT') + '</g>');
  }
  function pecora(x, y, s) {
    var d = line(-12, -8, -12, 4, 'sN w3') + line(-2, -8, -2, 4, 'sN w3') + line(10, -8, 10, 4, 'sN w3');
    [[-14, -18, 11], [-3, -24, 12], [9, -20, 11], [-6, -13, 11], [6, -13, 10]].forEach(function (c) { d += circ(c[0], c[1], c[2], 'fW sG w1'); });
    d += ell(22, -26, 8, 10, 'fI') + ell(16, -32, 5, 3, 'fI', -30) + circ(25, -28, 1.4, 'fW');
    return at(x, y, '<g transform="scale(' + (s || 1) + ')">' + d + '</g>');
  }
  function balla(x, y, r) {
    r = r || 16;
    return at(x, y, circ(0, 0, r, 'fY sA w2') + circ(0, 0, r * 0.66, 'nf sA w1') + circ(0, 0, r * 0.33, 'nf sA w1') + path('M' + N(-r) + ',0 l' + N(r * 0.34) + ',0', 'sA w1 nf'));
  }
  function silo(x, y, w, h) {
    var s = path('M' + N(x - w / 2) + ',' + y + ' L' + N(x - w / 2 + 8) + ',' + (y - h) + ' L' + N(x + w / 2 - 8) + ',' + (y - h) + ' L' + N(x + w / 2) + ',' + y + 'Z', 'fL sA w2'), i;
    for (i = 1; i < 4; i++) s += line(N(x - w / 2 + 8 * i / 4), N(y - h * i / 4), N(x + w / 2 - 8 * i / 4), N(y - h * i / 4), 'sL2 w1');
    s += path('M' + N(x - w / 2 + 6) + ',' + (y - h) + ' Q' + x + ',' + (y - h - 12) + ' ' + N(x + w / 2 - 6) + ',' + (y - h), 'sI w3 nf');
    for (i = 0; i < 3; i++) s += circ(N(x - w * 0.24 + i * w * 0.24), N(y - h - 10), 5, 'nf sI w3');
    return s;
  }
  function granella(x, y, c) {
    var s = '', i, j, n = 0;
    for (j = 0; j < 4; j++) for (i = 0; i < 7 - 2 * j; i++) s += ell(N(x + (i - (6 - 2 * j) / 2) * 7.4), N(y - j * 6), 4, 3.4, (c || (n++ % 3 ? 'fY sA w1' : 'fA sN w1')));
    return s;
  }
  function erbaTagliata(x, y) {
    var s = '', i;
    for (i = -5; i <= 5; i++) s += path('M' + N(x + i * 1.2) + ',' + y + ' Q' + N(x + i * 3) + ',' + (y - 16) + ' ' + N(x + i * 5) + ',' + (y - 26), 'sL3 w2 nf');
    return s + rect(x - 9, y - 10, 18, 5, 'fA', 2);
  }
  function aratro(x, y) {
    return rect(x - 24, y - 6, 48, 12, 'fA', 2) + path('M' + (x - 20) + ',' + (y - 6) + ' q3,-12 10,-14 M' + x + ',' + (y - 6) + ' q3,-10 9,-12 M' + (x + 16) + ',' + (y - 6) + ' q2,-7 7,-9', 'sL3 w3 nf') +
      path('M' + (x - 10) + ',' + (y - 26) + ' a16,16 0 0 1 22,6 l-2,-7 m2,7 l-7,-1', 'sN w2 nf');
  }
  function avviso(x, y) { return path('M' + x + ',' + (y - 13) + ' L' + (x + 14) + ',' + (y + 11) + ' L' + (x - 14) + ',' + (y + 11) + 'Z', 'fY sA w2') + txt(x, y + 8, '!', 'tb tm tn'); }
  function lattiera(x, y) { return path('M' + (x - 12) + ',' + y + ' l0,-22 l5,-8 l0,-7 l14,0 l0,7 l5,8 l0,22 z', 'fW sN w2') + rect(x - 12, y - 14, 24, 14, 'fT o6'); }
  var ICONE = {
    fieno: function (x, y) { return balla(x - 8, y, 15) + balla(x + 16, y + 4, 11); },
    insilato: function (x, y) { return silo(x, y + 16, 62, 28); },
    pascolo: function (x, y) { return line(x - 30, y + 16, x + 30, y + 16, 'sL3 w3') + pecora(x - 2, y + 11, 0.85); },
    mucca: function (x, y) { return mucca(x - 2, y + 13, 0.75); },
    granella: function (x, y) { return granella(x, y + 13); },
    verde: function (x, y) { return erbaTagliata(x, y + 16); },
    sovescio: function (x, y) { return aratro(x, y + 10); },
    latte: function (x, y) { return lattiera(x, y + 18); },
    olio: function (x, y) { return at(x, y, '<g transform="scale(2.2)">' + goccia(0, 0, 'fY') + '</g>'); },
    acqua: function (x, y) { return at(x, y, '<g transform="scale(2.2)">' + goccia(0, 0, 'fP') + '</g>'); },
    secco: function (x, y) { return H.sole(x, y, 10); },
    pioggia: function (x, y) { return H.nuvola(x, y - 8, 0.8) + H.pioggia(x, y + 10, 4); },
    ristagno: function (x, y) { return rect(x - 24, y + 4, 48, 12, 'fA', 2) + ell(x, y + 5, 20, 5, 'fP o8') + stelo(x, y + 4, x, y - 18, 'w2', 'sA') + fogliolina(x, y - 8, 13, 7, 30, 'fY') + fogliolina(x, y - 12, 13, 7, 150, 'fY'); },
    freddo: function (x, y) {
      var s = '', i, a;
      for (i = 0; i < 6; i++) { a = i * 60 * RAD; s += line(x, y, N(x + Math.cos(a) * 15), N(y + Math.sin(a) * 15), 'sP w2') + circ(N(x + Math.cos(a) * 15), N(y + Math.sin(a) * 15), 2, 'fP'); }
      return s;
    },
    caldo: function (x, y) { return H.termometro(x, y + 12, 0.85); },
    terra: function (x, y) { return rect(x - 24, y - 4, 48, 22, 'fA', 3) + circ(x - 12, y + 6, 3, 'fY o8') + circ(x + 4, y + 10, 2.4, 'fW o8') + circ(x + 13, y + 3, 3, 'fG') + stelo(x, y - 4, x, y - 18, 'w2') + fogliolina(x, y - 15, 11, 6, -20) + fogliolina(x, y - 12, 11, 6, -160); },
    sale: function (x, y) { return rect(x - 24, y + 2, 48, 16, 'fA', 3) + [[-14, 0], [-2, -3], [11, 1], [4, 6], [-8, 7]].map(function (p) { return rect(x + p[0], y + p[1], 5, 5, 'fW sG w1', 1); }).join(''); },
    avviso: function (x, y) { return avviso(x, y + 2); },
    si: function (x, y) { return circ(x, y, 15, 'fW sN w1') + spunta(x, y); },
    no: function (x, y) { return circ(x, y, 15, 'fW sN w1') + croce(x, y, 7); },
    insetto: function (x, y) { return at(x, y, ell(0, 0, 10, 13, 'fA sI w1') + line(0, -13, 0, 13, 'sI w1') + circ(0, -15, 5, 'fI') + path('M-9,-6 l-8,-5 M-10,2 l-9,0 M-9,8 l-8,6 M9,-6 l8,-5 M10,2 l9,0 M9,8 l8,6 M-3,-19 l-4,-5 M3,-19 l4,-5', 'sI w1 nf')); },
    afide: function (x, y) { return at(x, y, '<g transform="scale(1.6)">' + H.afide(0, 0, 'fI') + '</g>'); },
    bruco: function (x, y) { return H.bruco(x - 13, y, 4, 'fL3'); },
    fungo: function (x, y) { return fogliolina(x - 22, y + 4, 44, 24, -8, 'fL3') + H.segno('pustola', x - 6, y, 5) + H.segno('pustola', x + 8, y + 5, 4) + H.segno('secca', x + 10, y - 6, 4); },
    virus: function (x, y) { return fogliolina(x - 22, y + 4, 44, 24, -8, 'fL3') + circ(x - 8, y - 2, 5, 'fY o8') + circ(x + 6, y + 4, 6, 'fY o8') + circ(x + 12, y - 7, 4, 'fY o8'); },
    orobanche: function (x, y) {
      return line(x - 24, y + 10, x + 24, y + 10, 'sA w3') + path('M' + (x - 6) + ',' + (y + 12) + ' q4,6 14,3', 'sA w2 nf') + line(x + 9, y + 14, x + 9, y - 16, 'sO w4') +
        [-14, -8, -2, 4].map(function (d, i) { return ell(x + 9 + (i % 2 ? 5 : -5), y + d, 4, 3, 'fS'); }).join('') + line(x - 12, y + 10, x - 12, y - 14, 'sL2 w3') + fogliolina(x - 12, y - 6, 13, 7, -150) + fogliolina(x - 12, y - 10, 13, 7, -30);
    },
    cuscuta: function (x, y) {
      return line(x - 10, y + 16, x - 10, y - 18, 'sL2 w3') + line(x + 8, y + 16, x + 8, y - 12, 'sL2 w3') + path('M' + (x - 20) + ',' + (y + 8) + ' q10,-10 20,0 q-10,8 0,-14 q14,-6 16,6 q-18,6 -6,-16 q10,-6 14,4', 'sO w2 nf') + path('M' + (x - 16) + ',' + (y - 4) + ' q12,8 28,-6', 'sY w2 nf');
    },
    chicco: function (x, y) { return ell(x, y, 13, 9, 'fY sA w2') + circ(x + 3, y - 1, 3.4, 'fI') + path('M' + (x - 9) + ',' + (y - 10) + ' l-4,-6 M' + (x + 10) + ',' + (y - 9) + ' l5,-5', 'sI w1 nf'); },
    muffa: function (x, y) { return balla(x - 2, y + 2, 16) + ell(x + 2, y - 6, 12, 7, 'fG o8') + ell(x - 7, y + 4, 7, 5, 'fW o8'); },
    semina: function (x, y) { return rect(x - 24, y + 6, 48, 10, 'fA', 2) + [-14, -2, 10].map(function (d) { return ell(x + d, y + 4, 3.4, 2.6, 'fY sA w1') + line(x + d, y - 16, x + d, y - 4, 'sA w1'); }).join(''); },
    calendario: function (x, y) { return rect(x - 18, y - 16, 36, 32, 'fW sN w2', 4) + rect(x - 18, y - 16, 36, 9, 'fK', 3) + [-9, 0, 9].map(function (d) { return circ(x + d, y, 2.4, 'fI') + circ(x + d, y + 8, 2.4, 'fI'); }).join(''); }
  };
  function icona(nome, x, y) {
    var f = ICONE[nome];
    if (!f) throw new Error('icona sconosciuta: ' + nome);
    return f(x, y);
  }

  // ---------------------------------------------------------------- i riquadri (uno per passo)
  function titolo(t, s) { return txt(180, 17, t, 'tb tm') + (s ? txt(180, 30, s, 'ts tm') : ''); }
  function righe(x, y, elenco, c, passo) { return elenco.map(function (r, i) { return txt(x, y + i * (passo || 12), r, c); }).join(''); }
  function scheda(x, y, w, h) { return rect(N(x), N(y), N(w), N(h), 'fW sN w1', 10); }

  var PEZZI = {
    // da 1 a 4 piante affiancate: [nome, etichetta, riga sotto]
    piante: function (q) {
      var n = q.lista.length, xs = { 1: [180], 2: [100, 260], 3: [66, 180, 294], 4: [48, 136, 224, 312] }[n], sc = n > 3 ? 0.9 : 1;
      return titolo(q.t, q.s) + H.terra(168) + q.lista.map(function (p, i) {
        return at(xs[i], 168, pianta(p[0], sc)) + rect(xs[i] - (n > 3 ? 43 : 55), 188, n > 3 ? 86 : 110, 30, 'fW o8', 8) + txt(xs[i], 200, p[1], 'tb tm') + (p[2] ? txt(xs[i], 212, p[2], 'ts tm') : '');
      }).join('');
    },
    // una pianta grande a sinistra e le voci a destra: voci = [[riga, riga sotto]]
    ritratto: function (q) {
      var s = titolo(q.t) + H.terra(178) + at(82, 178, pianta(q.pianta, q.sc || 1.2));
      (q.voci || []).forEach(function (v, i) {
        var y = 44 + i * (q.dy || 38);
        s += circ(178, y - 3, 4, 'fL2') + txt(190, y, v[0], 'tb') + (v[1] ? txt(190, y + 12, v[1], 'ts') : '');
      });
      return s;
    },
    // calendario: righe = [[etichetta, [[dal, al, classe]], nota]] con mesi da 1 a 12
    calendario: function (q) {
      var s = titolo(q.t, q.s), x0 = 88, cw = 22, top = 38, mesi = 'GFMAMGLASOND', n = q.righe.length, dy = q.dy || (n > 3 ? 32 : 40), i;
      for (i = 0; i < 12; i++) s += rect(x0 + i * cw, top, cw, 16, 'fW sN w1') + txt(x0 + i * cw + cw / 2, top + 11.5, mesi.charAt(i), 'ts tm');
      for (i = 0; i <= 12; i++) s += line(x0 + i * cw, top + 16, x0 + i * cw, top + 16 + n * dy, 'sG w1 o3');
      q.righe.forEach(function (r, k) {
        var y = top + 22 + k * dy;
        s += txt(8, y + 10, r[0], 'tb') + r[1].map(function (f) { return rect(x0 + (f[0] - 1) * cw + 1, y, (f[1] - f[0] + 1) * cw - 2, 13, f[2], 6); }).join('') + (r[2] ? txt(x0, y + 24, r[2], 'ts') : '');
      });
      return s + (q.nota ? txt(180, 212, q.nota, 'ts tm') : '');
    },
    // riquadri con un'icona: voci = [[icona, titolo, riga1, riga2]] (2 o 3 in fila, 4 in due file)
    schede: function (q) {
      var v = q.voci, n = v.length, s = titolo(q.t, q.s);
      if (n === 4) {
        v.forEach(function (c, i) {
          var x = 8 + (i % 2) * 174, y = 38 + Math.floor(i / 2) * 90;
          s += scheda(x, y, 170, 84) + icona(c[0], x + 36, y + 38) + txt(x + 72, y + 24, c[1], 'tb') + righe(x + 72, y + 40, c.slice(2), 'ts', 13);
        });
      } else {
        var w = n === 2 ? 168 : 110, gap = n === 2 ? 8 : 7;
        v.forEach(function (c, i) {
          var x = (360 - n * w - (n - 1) * gap) / 2 + i * (w + gap);
          s += scheda(x, 40, w, 164) + icona(c[0], x + w / 2, 80) + txt(x + w / 2, 124, c[1], 'tb tm') + righe(x + w / 2, 142, c.slice(2), 'ts tm', 13);
        });
      }
      return s;
    },
    // elenco con icone piccole: voci = [[icona, riga in grassetto, riga sotto]]
    elenco: function (q) {
      var v = q.voci, n = v.length, dy = q.dy || (n > 4 ? 35 : n > 3 ? 44 : 56), y0 = 40 + dy / 2, s = titolo(q.t, q.s);
      v.forEach(function (r, i) {
        var y = y0 + i * dy - 4;
        s += scheda(10, y - dy / 2 + 3, 340, dy - 6) + '<g transform="translate(40 ' + N(y) + ') scale(' + (n > 4 ? 0.7 : 0.85) + ')">' + icona(r[0], 0, 0) + '</g>' +
          txt(76, y - (r[2] ? 2 : -4), r[1], 'tb') + (r[2] ? txt(76, y + 11, r[2], 'ts') : '');
      });
      return s;
    },
    // grandi numeri: voci = [[numero, unità o parola, riga1, riga2]]
    numeri: function (q) {
      var v = q.voci, n = v.length, w = n === 1 ? 240 : n === 2 ? 168 : 110, gap = 8, s = titolo(q.t, q.s);
      v.forEach(function (c, i) {
        var x = (360 - n * w - (n - 1) * gap) / 2 + i * (w + gap);
        s += scheda(x, 44, w, 130) + '<g transform="translate(' + N(x + w / 2) + ' 98) scale(' + (c[0].length > 7 ? 1.6 : 2.1) + ')">' + txt(0, 0, c[0], 'tb tm') + '</g>' +
          txt(x + w / 2, 118, c[1], 'tb tm') + righe(x + w / 2, 140, c.slice(2), 'ts tm', 13);
      });
      return s + (q.nota ? txt(180, 196, q.nota, 'ts tm') : '');
    },
    // tabella: col = intestazioni (la prima colonna è il nome della riga), righe = [[nome, valore, valore...]]
    tabella: function (q) {
      var n = q.col.length, x0 = 10, w0 = q.w0 || 100, w = (340 - w0) / (n - 1), dy = q.dy || (q.righe.length > 5 ? 24 : 30), s = titolo(q.t, q.s), top = 38;
      q.col.forEach(function (c, i) { s += rect(i ? x0 + w0 + (i - 1) * w : x0, top, i ? w : w0, 20, 'fN', 3) + txt(i ? x0 + w0 + (i - 1) * w + w / 2 : x0 + 6, top + 14, c, 'tw tb' + (i ? ' tm' : '')); });
      q.righe.forEach(function (r, k) {
        var y = top + 22 + k * dy;
        s += rect(x0, y, 340, dy - 2, k % 2 ? 'fT o3' : 'fW sN w1', 4);
        r.forEach(function (c, i) { s += txt(i ? x0 + w0 + (i - 1) * w + w / 2 : x0 + 6, y + dy / 2 + 2.5, c, i ? 'ts tm' : 'tb'); });
      });
      return s + (q.nota ? txt(180, 212, q.nota, 'ts tm') : '');
    },
    // un animale con il segnale di attenzione e le righe a destra
    animale: function (q) {
      var s = titolo(q.t, q.s) + scheda(10, 40, 128, 150) + (q.chi === 'pecora' ? pecora(70, 150, 1.6) : mucca(72, 150, 1.35)) + avviso(40, 66);
      (q.righe || []).forEach(function (r, i) {
        var y = 58 + i * (q.dy || 38);
        s += circ(152, y - 3, 3.5, 'fK') + txt(162, y, r[0], 'tb') + (r[1] ? txt(162, y + 12, r[1], 'ts') : '');
      });
      return s + (q.nota ? txt(180, 208, q.nota, 'ts tm') : '');
    },
    // sequenza a frecce: tappe = [[icona, nome, riga]]
    catena: function (q) {
      var v = q.tappe, n = v.length, w = (340 - (n - 1) * 20) / n, s = titolo(q.t, q.s);
      v.forEach(function (c, i) {
        var x = 10 + i * (w + 20);
        s += scheda(x, 56, w, 108) + icona(c[0], x + w / 2, 92) + txt(x + w / 2, 132, c[1], 'tb tm') + (c[2] ? txt(x + w / 2, 148, c[2], 'ts tm') : '') + (i < n - 1 ? arrow(x + w + 3, 108, x + w + 18, 108, 'N') : '');
      });
      return s + (q.nota ? righe(180, 188, [].concat(q.nota), 'ts tm', 13) : '');
    },
    // radici con i noduli: l'azoto dell'aria entra e la pianta dà zuccheri
    noduli: function (q) {
      var s = titolo(q.t, q.s) + rect(0, 112, 360, 108, 'fA o3') + at(110, 112, pianta(q.pianta || 'fava', 0.72));
      s += path('M110,112 C108,140 100,160 78,190 M110,112 C112,142 124,168 150,196 M108,138 C90,146 74,150 52,150 M112,146 C130,152 146,150 168,140 M100,162 C96,180 100,192 104,206', 'sA w3 nf');
      var nod = [[92, 172], [66, 150], [134, 178], [150, 143], [101, 196], [82, 184]];
      nod.forEach(function (p) { s += circ(p[0], p[1], 6, q.spento ? 'fG sA w1' : 'fK o6') + circ(p[0], p[1], 2.4, q.spento ? 'fW' : 'fK'); });
      if (q.frecce) s += '<g class="deriva">' + circ(206, 60, 11, 'fT sP w1') + txt(206, 64, 'N2', 'ts tm tn') + '</g><g class="deriva d2">' + circ(236, 92, 11, 'fT sP w1') + txt(236, 96, 'N2', 'ts tm tn') + '</g>' + arrow(198, 72, 164, 134, 'P') + arrow(228, 104, 172, 140, 'P');
      (q.righe || []).forEach(function (r, i) { s += txt(206, 130 + i * 30, r[0], 'tb') + (r[1] ? txt(206, 142 + i * 30, r[1], 'ts') : ''); });
      return s;
    },
    // il rumine pieno di schiuma: il gas non esce
    rumine: function (q) {
      var s = titolo(q.t, q.s) + mucca(92, 178, 2.1), i;
      s += ell(66, 112, 30, 26, 'fL4 sL2 w2');
      for (i = 0; i < 22; i++) s += circ(N(48 + (i * 13) % 38), N(94 + (i * 7) % 26), 4.4, 'fW sP w1');
      s += '<g class="deriva">' + circ(66, 70, 5, 'fW sP w1') + circ(76, 62, 3.5, 'fW sP w1') + '</g>';
      (q.righe || []).forEach(function (r, k) { var y = 60 + k * 40; s += circ(196, y - 3, 3.5, 'fK') + txt(206, y, r[0], 'tb') + (r[1] ? txt(206, y + 12, r[1], 'ts') : ''); });
      return s;
    }
  };

  function scena(etichetta, quadri) {
    return {
      passi: quadri.length, etichetta: etichetta,
      svg: function () {
        return svg(quadri.map(function (q, i) {
          var f = PEZZI[q.p];
          if (!f) throw new Error('riquadro sconosciuto: ' + q.p);
          return g(String(i + 1), f(q));
        }).join(''), etichetta);
      }
    };
  }

  var DISEGNI = (nodo ? require('./lezioni_disegni_foraggi.js') : root.LezioniDisegniForaggi) || {};
  Object.keys(DISEGNI).forEach(function (k) { B.scene[k] = scena(DISEGNI[k].e, DISEGNI[k].q); });
  var API = { piante: Object.keys(PIANTE), icone: Object.keys(ICONE), riquadri: Object.keys(PEZZI), pianta: pianta, icona: icona };
  if (nodo) module.exports = API; else root.LezioniForaggi = API;
})(typeof window !== 'undefined' ? window : this);
