/* Schemi animati sui principi attivi, uno per uno (gruppo «principi»): si aggiungono alle scene di app/lezioni_scene.js (stesse
   regole: viewBox 360 x 220, passi con data-p: «2» solo il passo 2, «2-4» dal 2 al 4, «3-» dal 3 in poi). I testi delle lezioni
   sono in configs/lezioni_principi.yaml.
   Ogni scena è fatta con gli stessi passi di base, scelti uno per uno (L.*): il prodotto, dove va nella pianta, il bersaglio
   (T.*, un disegno diverso per ogni famiglia di principi attivi), quando agisce, come si legge l'etichetta, limiti e resistenza.
   Colore del prodotto: blu (fP); i pezzi del bersaglio hanno i colori delle scene generali (ergosterolo giallo, enzimi grigi). */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, gm = H.gm, arrow = H.arrow, svg = H.svg;
  var spora = H.spora, croce = H.croce, goccia = H.goccia, puntino = H.puntino, ingranaggio = H.ingranaggio, mattone = H.mattone;
  var N = function (v) { return Math.round(v * 10) / 10; };
  var X = {}, L = {}, T = {};

  // ---------------------------------------------------------------- pezzi
  // didascalia del passo
  X.cap = function (p, t) { return g(p, txt(180, 20, t, 'tb tm')); };
  // flacone (liquidi) e sacchetto (granuli): fascia nel colore del prodotto
  X.bottiglia = function (x, y, cl) {
    return at(x, y, rect(-15, -14, 30, 40, 'fW sN w1', 5) + rect(-6, -24, 12, 11, 'fW sN w1', 2) + rect(-7, -28, 14, 6, 'fN', 2) + rect(-14, -2, 28, 14, cl) +
      line(-9, 19, 9, 19, 'sN w1') + line(-9, 23, 5, 23, 'sN w1'));
  };
  X.sacchetto = function (x, y, cl) {
    return at(x, y, path('M-17,-24 L17,-24 L19,26 L-19,26 Z', 'fW sN w1') + rect(-17, -27, 34, 6, 'fN', 2) + rect(-18, -4, 36, 14, cl) + line(-10, 18, 10, 18, 'sN w1') +
      circ(-27, 29, 2.6, cl) + circ(-21, 32, 2.6, cl) + circ(25, 31, 2.6, cl) + circ(30, 28, 2.6, cl));
  };
  // n pallini del prodotto intorno al punto (x, y), a distanza r, a partire dall'angolo a0 (gradi)
  X.attorno = function (x, y, r, n, a0, cl) {
    var s = '', i, a;
    for (i = 0; i < n; i++) { a = (a0 + i * 360 / n) * Math.PI / 180; s += puntino(N(x + r * Math.cos(a)), N(y + r * Math.sin(a)), cl || 'fP', 4); }
    return s;
  };
  // fila di mattoni di ergosterolo (membrana) con qualche mattone mancante e le gocce che escono
  X.membrana = function (x, y, n, mancano, passo) {
    passo = passo || 16;
    var s = rect(x - 10, y - 8, N(n * passo + 4), 22, 'fW sN w1', 8), i, cx;
    for (i = 0; i < n; i++) {
      cx = x + i * passo;
      if (mancano.indexOf(i) >= 0) s += rect(cx, y, 9, 5, 'nf sK w1 tratti', 1) + goccia(N(cx + 4), y + 30, 'fA');
      else s += mattone(cx, y, 'fY');
    }
    return s;
  };
  // grappolo, frutto: icone della raccolta
  X.raccolta = function (tipo, x, y) {
    return tipo === 'frutto' ? H.frutto(x, y, 10, 'fK') : tipo === 'pomodoro' ? H.frutto(x, y, 10, 'fK') : H.grappolo(x, y, 1.1, 'fS');
  };

  // ---------------------------------------------------------------- passo 1: il prodotto
  // c: nome, comp (composizione), formtxt, altri, chip[4], s1, c1, forma ('WG' = granuli)
  L.prodotto = function (c) {
    return function (p) {
      var granuli = c.forma === 'WG' || c.forma === 'WP';
      var o = X.cap(p, c.c1);
      o += g(p, (granuli ? X.sacchetto(60, 86, 'fP') : X.bottiglia(60, 86, 'fP')) + txt(60, 134, c.nome, 'tb tm') + txt(60, 147, c.comp, 'ts tm') + txt(60, 159, c.formtxt, 'ts tm') +
        (c.altri ? txt(60, 175, c.altri, 'ts tm') : '') +
        c.chip.map(function (t, j) { return rect(128, 36 + j * 28, 216, 22, 'fW sN w1', 11) + txt(236, 51 + j * 28, t, 'ts tm'); }).join('') +
        txt(180, 204, c.s1, 'ts tm'));
      return o;
    };
  };

  // ---------------------------------------------------------------- passo 2: dove va nella pianta
  // c.mov: 'sistemico', 'acropeto', 'contatto', 'translaminare', 'ambimobile'; c.c2; c.t2a (grassetto), c.t2b, c.t2c
  L.movimento = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = H.fogliaSezione(68, 84), gocce = '', dentro = '', x, m = c.mov;
      s += rect(40, 104, 280, 7, 'fW sP w1', 3.5) + rect(40, 114, 280, 7, 'fW sY w1', 3.5);
      [70, 130, 190, 250, 310].forEach(function (px) { gocce += goccia(px, 60); });
      s += gocce;
      if (m === 'contatto') {
        s += rect(34, 63, 292, 5, 'fP o6', 2.5);
      } else if (m === 'translaminare') {
        [80, 140, 200, 260, 310].forEach(function (px) { dentro += puntino(px, 86, 'fP', 3.4); });
        s += gm(p, p, 0, 56, dentro);
      } else {
        [80, 140, 200, 260, 310].forEach(function (px) { dentro += puntino(px, 86, 'fP', 3.4); });
        s += dentro;
        var vaso = '';
        [60, 85, 110].forEach(function (px) { vaso += puntino(px, 107.5, 'fP', 3.4); });
        s += gm(p, p, 190, 0, vaso);
        if (m === 'ambimobile') {
          var ritorno = '';
          [300, 275, 250].forEach(function (px) { ritorno += puntino(px, 117.5, 'fP', 3.4); });
          s += gm(p, p, -190, 0, ritorno);
        }
      }
      o += g(p, s + txt(180, 176, c.t2a, 'tb tm') + txt(180, 190, c.t2b, 'ts tm') + (c.t2c ? txt(180, 203, c.t2c, 'ts tm') : ''));
      return o;
    };
  };

  // ---------------------------------------------------------------- passo: copertura sopra e sistemico dentro (miscele)
  L.miscela = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3m), t = H.fogliaSezione(92, 64), dentro = '';
      t += rect(34, 84, 292, 6, 'fG', 3) + txt(180, 38, c.copertura, 'ts tm');
      [70, 130, 190, 250, 310].forEach(function (px) { dentro += puntino(px, 108, 'fP', 3.6); });
      t += dentro + puntino(100, 128, 'fP', 3.6) + puntino(160, 132, 'fP', 3.6) + puntino(220, 128, 'fP', 3.6) + puntino(280, 132, 'fP', 3.6);
      t += spora(80, 74) + croce(80, 74, 8) + txt(80, 56, 'fermata dal velo', 'ts tm');
      t += path('M214,112 C236,106 258,116 282,110', 'sS w2 nf') + croce(262, 112, 7) + txt(262, 56, c.dentro || 'già dentro: la ferma il sistemico', 'ts tm') + line(262, 60, 262, 100, 'sN w1 tratti');
      o += g(p, t + txt(180, 178, c.t3a, 'tb tm') + txt(180, 192, c.t3b, 'ts tm') + (c.t3c ? txt(180, 205, c.t3c, 'ts tm') : ''));
      return o;
    };
  };

  // ---------------------------------------------------------------- passo: quando agisce (storia di un'infezione)
  // c.fin: [[da, a, colore (P, O, Y), testo]] con da e a tra 0 e 5; c.top: [[x, testo]] note sopra le barre; c.t4a, c.t4b, c.t4c
  L.quando = function (c) {
    return function (p) {
      var xs = [36, 94, 152, 210, 268, 326], nomi = c.stadi || ['spora', 'germina', 'entra', 'incubazione', 'macchie', 'nuove'];
      var o = X.cap(p, c.c4), s = rect(20, 112, 320, 5, 'fN o3', 2);
      xs.forEach(function (x, i) {
        s += circ(x, 114.5, 11, 'fW sN w2') + txt(x, 118.5, String(i + 1), 'tb tm') + txt(x, 140, nomi[i], 'ts tm') + (i === 5 ? txt(x, 151, 'spore', 'ts tm') : '');
      });
      c.fin.forEach(function (f) {
        var xa = xs[f[0]] - 14, xb = xs[f[1]] + 14, w = xb - xa, col = f[2];
        s += path('M' + xa + ',86 q0,-8 8,-8 h' + (w - 16) + ' q8,0 8,8', 's' + col + ' w3 nf') + rect(xa, 62, w, 14, 'f' + col, 7) + txt(N(xa + w / 2), 72, f[3], (col === 'P' ? 'tw' : 'tn') + ' tm tb');
      });
      (c.top || []).forEach(function (t) { s += txt(t[0], 54, t[1], 'ts tm'); });
      o += g(p, s + txt(180, 172, c.t4a, 'tb tm') + txt(180, 186, c.t4b, 'ts tm') + (c.t4c ? txt(180, 199, c.t4c, 'ts tm') : '') + (c.t4d ? txt(180, 212, c.t4d, 'ts tm') : ''));
      return o;
    };
  };

  // ---------------------------------------------------------------- passo: l'etichetta (calendario e carenza)
  L.etichetta = function (c) {
    return function (p) {
      var o = X.cap(p, c.c5), tick = '';
      [60, 120, 180, 240].forEach(function (x) { tick += line(x, 112, x, 124, 'sN w2') + goccia(x, 98, 'fP'); });
      o += g(p, txt(180, 42, c.e5a, 'tb tm') + txt(180, 56, c.e5b, 'ts tm') + line(30, 118, 336, 118, 'sN w2') + tick +
        txt(90, 88, 'ogni ' + c.intervallo, 'ts tm') + line(63, 98, 117, 98, 'sN w1') + path('M240,134 v8 h90 v-8', 'sK w2 nf') + txt(285, 158, 'carenza: ' + c.phi, 'tb tm') +
        X.raccolta(c.raccolta, 330, 104) + txt(330, 84, 'raccolta', 'ts tm') + txt(180, 184, c.e5c || '', 'ts tm') + (c.e5d ? txt(180, 197, c.e5d, 'ts tm') : '') + (c.e5e ? txt(180, 210, c.e5e, 'ts tm') : ''));
      return o;
    };
  };

  // ---------------------------------------------------------------- passo: limiti e resistenza
  // c.nmax: quanti trattamenti l'anno (quadrati colorati, fino a 6), c.n6, c.chip6[3], c.s6
  L.limiti = function (c) {
    return function (p) {
      var o = X.cap(p, c.c6), q = '', i;
      for (i = 0; i < 6; i++) q += i < c.nmax ? rect(48 + i * 44, 32, 38, 26, 'fP', 4) + txt(67 + i * 44, 50, String(i + 1), 'tw tb tm') : rect(48 + i * 44, 32, 38, 26, 'fG o3', 4) + croce(67 + i * 44, 45, 5);
      o += g(p, q + txt(180, 76, c.n6, 'tb tm') +
        c.chip6.map(function (t, j) { return rect(30, 92 + j * 26, 300, 20, 'fW sN w1', 10) + txt(180, 106 + j * 26, t, 'ts tm'); }).join('') +
        txt(180, 190, c.s6, 'ts tm') + (c.s6b ? txt(180, 203, c.s6b, 'ts tm') : ''));
      return o;
    };
  };

  // ---------------------------------------------------------------- bersaglio: triazoli (DMI), enzima C14-demetilasi
  T.dmi = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '';
      s += rect(14, 48, 84, 30, 'fT', 6) + txt(56, 66, 'eburicolo', 'tw tb tm') + arrow(98, 63, 128, 63, 'N');
      s += ingranaggio(150, 63, 14, 'fG') + X.attorno(150, 63, 23, 4, 45) + croce(150, 63, 9);
      s += line(172, 63, 224, 63, 'sN w2 tratti') + rect(228, 48, 112, 30, 'fY o6', 6) + rect(228, 48, 112, 30, 'nf sK w2 tratti', 6) + txt(284, 66, 'ergosterolo', 'tn tb tm');
      s += txt(150, 102, 'C14-demetilasi (CYP51)', 'ts tm') + txt(56, 94, 'si accumula', 'ts tm') + txt(284, 94, 'non si forma', 'ts tm');
      s += line(140, 108, 106, 134, 'sN w1 tratti') + circ(80, 166, 34, 'fW sN w2') + rect(52, 158, 56, 22, 'fG', 10) + circ(80, 169, 7, 'fO') + txt(80, 172, 'Fe', 'tn ts tm') +
        path('M80,140 L88,146 L85,155 L75,155 L72,146Z', 'fP') + line(80, 155, 80, 162, 'sK w2') + txt(80, 212, 'l\'azoto si lega al ferro', 'ts tm');
      s += txt(256, 130, 'membrana del fungo', 'ts tm') + X.membrana(186, 146, 9, [2, 5, 7]) + txt(256, 202, 'senza ergosterolo la membrana perde', 'ts tm');
      return o + g(p, s);
    };
  };

  // ---------------------------------------------------------------- bersaglio: ammine (spiroxamina), più enzimi della stessa catena
  T.ammina = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = txt(180, 42, 'dallo squalene all\'ergosterolo, in più passaggi', 'ts tm'), xs = [40, 110, 180, 250, 320], i, x;
      var nomi = [['epossidasi', 'squalene'], ['ciclasi', 'epossisqualene'], ['C14-demetilasi', 'dei triazoli'], ['Δ14-reduttasi', 'il principale'], ['isomerasi', 'Δ8–Δ7']];
      for (i = 0; i < 5; i++) {
        x = xs[i];
        s += ingranaggio(x, 70, 12, i === 2 ? 'fG o6' : 'fG') + txt(x, 102, nomi[i][0], 'ts tm') + txt(x, 114, nomi[i][1], 'ts tm');
        if (i < 4) s += arrow(x + 19, 70, xs[i + 1] - 19, 70, 'N');
        if (i !== 2) s += X.attorno(x, 70, i === 3 ? 20 : 19, i === 3 ? 4 : 3, i === 3 ? 45 : 90) + croce(x, 70, 7);
      }
      s += txt(180, 134, 'inibisce 4 enzimi diversi, non quello dei triazoli', 'tb tm');
      s += X.membrana(106, 150, 9, [1, 4, 6], 16) + txt(180, 208, 'meno ergosterolo: la membrana del fungo perde', 'ts tm');
      return o + g(p, s);
    };
  };

  // ---------------------------------------------------------------- bersaglio: aryl-fenil-chetoni (metrafenone), la punta dell'ifa
  T.actina = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '', i;
      // ifa sana (sopra): scheletro di filamenti verso la punta
      s += rect(24, 44, 262, 28, 'fW sN w2', 14) + txt(155, 38, 'ifa normale: la punta si allunga', 'ts tm');
      for (i = 0; i < 5; i++) s += path('M' + (40 + i * 42) + ',58 L' + (92 + i * 42) + ',58', 'sP w1 nf fluisce');
      s += arrow(292, 58, 334, 58, 'N') + txt(316, 76, 'cresce', 'ts tm');
      // ifa trattata (sotto): filamenti disordinati, punta gonfia e deformata
      s += path('M24,112 L252,112 C268,108 286,100 300,108 C316,116 314,138 300,142 C286,146 268,138 252,134 L24,134 Z', 'fW sK w2') + txt(155, 98, 'con il prodotto: punta deformata', 'ts tm');
      s += path('M40,122 q20,-8 40,0 t40,0 t40,0', 'sP w1 nf') + path('M60,128 q18,6 36,-2 t36,0', 'sP w1 nf') + txt(300, 160, 'non si allunga', 'ts tm');
      s += X.attorno(300, 124, 24, 4, 10) + txt(180, 178, c.t3a, 'tb tm') + txt(180, 192, c.t3b, 'ts tm') + (c.t3c ? txt(180, 205, c.t3c, 'ts tm') : '');
      return o + g(p, s);
    };
  };

  // ---------------------------------------------------------------- ciclo di una muffa bianca (oidio) e i cinque punti colpiti
  T.oidio = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = '', i;
      var mk = function (x, y, n) { return circ(x, y, 8, 'fP') + txt(x, y + 3.5, n, 'tw tb tm'); };
      // foglia in sezione: epidermide con la cuticola
      s += rect(20, 150, 320, 34, 'fL', 8) + rect(20, 150, 320, 4, 'fA o6', 2);
      for (i = 0; i < 5; i++) s += line(40 + i * 64, 154, 40 + i * 64, 184, 'sL2 w1');
      // conidio, ifa che germina, appressorio, penetrazione e austorio
      s += spora(46, 142) + path('M54,141 q12,-8 26,-2', 'sS w2 nf') + ell(90, 144, 8, 5, 'fS') + line(90, 149, 90, 164, 'sS w2') + circ(90, 169, 5, 'fS') + line(86, 172, 80, 178, 'sS w1') + line(94, 172, 100, 178, 'sS w1');
      // ifa sulla superficie e conidiofori con le catene di spore
      s += path('M98,145 C140,140 190,148 250,144', 'sS w2 nf');
      [150, 190, 230].forEach(function (x) { s += line(x, 145, x, 128, 'sS w2') + ell(x, 124, 5, 3.6, 'fS') + ell(x, 116, 5, 3.6, 'fS'); });
      s += '<g class="deriva">' + spora(290, 124) + '</g><g class="deriva d2">' + spora(316, 108) + '</g>';
      s += mk(46, 118, '1') + mk(90, 120, '2') + mk(118, 170, '3') + mk(126, 126, '4') + mk(190, 96, '5');
      s += txt(180, 36, c.t2s, 'ts tm') + txt(180, 202, '1 germinazione · 2 appressorio · 3 penetrazione', 'ts tm') + txt(180, 214, '4 forma delle ife in superficie · 5 sporulazione', 'ts tm');
      return o + g(p, s);
    };
  };

  // ---------------------------------------------------------------- il fungo è già dentro il tessuto (curativo e bloccante) e le ore a disposizione
  T.dentro = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3d), s = H.fogliaSezione(70, 66), dots = '';
      s += spora(40, 60) + path('M44,64 L58,84', 'sS w2 nf') + path('M58,84 C90,92 120,82 160,92 C190,98 214,92 232,96', 'sS w2 nf') + path('M232,96 C256,100 280,92 312,98', 'sK w2 nf tratti') +
        path('M110,88 q8,10 18,12', 'sS w1 nf') + path('M170,92 q6,12 16,14', 'sS w1 nf');
      [200, 226, 252, 282, 306].forEach(function (x, j) { dots += puntino(x, 84 + (j % 2) * 24, 'fP', 3.6); });
      s += dots + croce(244, 96, 7) + txt(136, 64, 'micelio già dentro la foglia', 'ts tm') + txt(290, 64, 'fermato dal prodotto', 'ts tm');
      // le ore: dall'inizio della pioggia infettante
      s += goccia(36, 154, 'fP') + txt(36, 178, 'ore 0', 'ts tm') + txt(36, 189, 'pioggia', 'ts tm') +
        rect(70, 160, 192, 14, 'fO', 7) + txt(166, 170.5, c.ore, 'tn tb tm') + rect(266, 160, 68, 14, 'fY', 7) + txt(300, 170.5, 'bloccante', 'tn tb tm') +
        txt(196, 192, c.t3b, 'ts tm') + (c.t3c ? txt(196, 205, c.t3c, 'ts tm') : '');
      return o + g(p, s);
    };
  };

  // ---------------------------------------------------------------- tre modi d'uso: calendari con dose e intervallo diversi
  // c.regimi: [{t: testo, dx: distanza in pixel tra le gocce, n: quante, col: classe del riempimento}], c.c4r, c.t4r
  L.regimi = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4r), s = '';
      c.regimi.forEach(function (r, j) {
        var y = 74 + j * 42, i, x;
        s += txt(180, y - 22, r.t, 'ts tm') + line(30, y, 336, y, 'sN w2');
        for (i = 0; i < r.n; i++) { x = 50 + i * r.dx; s += line(x, y - 6, x, y + 6, 'sN w2') + goccia(x, y - 12, r.col || 'fP'); }
        for (i = 1; i <= (r.poi || 0); i++) { x = 50 + (r.n - 1) * r.dx + i * 80; s += line(x, y - 6, x, y + 6, 'sN w2') + goccia(x, y - 12, 'fP o6'); }
      });
      return o + g(p, s + txt(180, 206, c.t4r, 'ts tm'));
    };
  };

  // ---------------------------------------------------------------- perché con il tempo funziona meno: pompe e bersaglio che cambia
  T.pompe = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4p), t = '', i;
      t += txt(206, 36, 'pompe di efflusso: possono espellere il prodotto', 'ts tm') + rect(96, 68, 244, 94, 'fW sN w2', 30) + txt(218, 86, 'cellula del fungo', 'ts tm');
      for (i = 0; i < 4; i++) t += puntino(30 + (i % 2) * 22, 84 + i * 18, 'fP', 4);
      t += arrow(70, 116, 94, 116, 'P');
      [136, 206, 276].forEach(function (x) { t += rect(x - 9, 64, 18, 12, 'fG sN w1', 3) + arrow(x, 62, x, 44, 'K'); });
      t += ingranaggio(190, 122, 13, 'fG') + croce(190, 122, 9) + puntino(160, 122, 'fP', 3.6) + txt(190, 150, 'enzima', 'ts tm') +
        puntino(262, 118, 'fP', 3.6) + puntino(284, 102, 'fP', 3.6) + txt(272, 142, 'ne arriva meno', 'ts tm');
      t += txt(180, 180, c.t4pa, 'tb tm') + txt(180, 194, c.t4pb, 'ts tm') + txt(180, 207, c.t4pc, 'ts tm');
      return o + g(p, t);
    };
  };

  // ================================================================ pezzi del lotto B (antiperonosporici)

  // ---------------------------------------------------------------- passo: il prodotto si fissa nelle cere della cuticola (zoxamide)
  // c.c2, c.t2a, c.t2b, c.t2c
  L.cere = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = H.fogliaSezione(80, 68), i;
      for (i = 0; i < 15; i++) s += puntino(44 + i * 20, 82.5, 'fP', 2.3);
      [96, 156, 216, 276, 330].forEach(function (x, j) { s += '<g class="cade" style="animation-delay:' + N(j * 0.37) + 's">' + goccia(x, 34, 'fT') + '</g>'; });
      s += txt(44, 40, 'pioggia', 'ts tm') + txt(180, 70, 'cere della cuticola', 'ts tm');
      return o + g(p, s + txt(180, 176, c.t2a, 'tb tm') + txt(180, 190, c.t2b, 'ts tm') + (c.t2c ? txt(180, 203, c.t2c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- passo: penetrante e di contatto, assorbito dagli strati superficiali (amisulbrom)
  // c.c2, c.t2a, c.t2b, c.t2c
  L.penetrante = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = H.fogliaSezione(80, 68), gocce = '', dentro = '', i;
      [70, 130, 190, 250, 310].forEach(function (px) { gocce += goccia(px, 58); });
      for (i = 0; i < 10; i++) dentro += puntino(50 + i * 28, 72, 'fP', 2.6);
      s += gocce + gm(p, p, 0, 10.5, dentro);
      return o + g(p, s + txt(180, 176, c.t2a, 'tb tm') + txt(180, 190, c.t2b, 'ts tm') + (c.t2c ? txt(180, 203, c.t2c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- bersaglio: tubulina e fuso della divisione (zoxamide)
  T.tubulina = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '', i;
      var dimero = function (x, y) { return rect(x, y, 8, 12, 'fG', 2) + rect(x + 8, y, 8, 12, 'fT', 2); };
      // senza prodotto: il microtubulo si allunga e il fuso separa i cromosomi
      s += txt(20, 36, 'normale', 'ts');
      for (i = 0; i < 7; i++) s += dimero(20 + i * 17, 42);
      s += arrow(144, 48, 164, 48, 'N') + txt(80, 68, 'il microtubulo si allunga', 'ts tm');
      s += circ(270, 50, 22, 'fW sN w2') + line(250, 50, 266, 44, 'sN w1') + line(250, 50, 266, 56, 'sN w1') + line(290, 50, 274, 44, 'sN w1') + line(290, 50, 274, 56, 'sN w1') +
        puntino(250, 50, 'fN', 2.4) + puntino(290, 50, 'fN', 2.4) + rect(266, 42, 3, 16, 'fK', 1.5) + rect(271, 42, 3, 16, 'fK', 1.5) + txt(270, 84, 'il fuso separa i cromosomi', 'ts tm');
      // con il prodotto: il dimero con lo zoxamide non si attacca, il fuso non si forma
      s += txt(20, 102, 'con il prodotto', 'ts');
      for (i = 0; i < 4; i++) s += dimero(20 + i * 17, 108);
      s += rect(118, 108, 8, 12, 'fG', 2) + rect(126, 108, 8, 12, 'fT', 2) + puntino(130, 102, 'fP', 4.2) + arrow(114, 114, 94, 114, 'N') + croce(104, 114, 6);
      s += txt(20, 138, 'si fissa alla β-tubulina', 'ts') + txt(20, 150, 'il microtubulo non cresce', 'ts');
      s += circ(270, 124, 22, 'fW sN w2');
      [[258, 116, 261, 126], [267, 112, 267, 121], [277, 116, 281, 124], [262, 129, 267, 137], [274, 130, 279, 137], [283, 126, 284, 133]].forEach(function (k) { s += line(k[0], k[1], k[2], k[3], 'sK w2'); });
      s += path('M250,124 L262,124', 'sN w1 nf tratti o3') + path('M290,124 L278,124', 'sN w1 nf tratti o3') + txt(270, 160, 'senza fuso: la mitosi si ferma', 'ts tm');
      return o + g(p, s + txt(180, 180, c.t3a, 'tb tm') + txt(180, 193, c.t3b, 'ts tm') + (c.t3c ? txt(180, 206, c.t3c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- bersaglio: sintesi dell'RNA, meccanismo ancora un'ipotesi (cimoxanil)
  T.acidi = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '';
      s += rect(60, 32, 240, 18, 'fY', 9) + txt(180, 45, 'ipotesi (studio su lievito, 2024)', 'tn tb tm');
      s += ingranaggio(56, 92, 13, 'fG') + X.attorno(56, 92, 23, 4, 45) + croce(56, 92, 9) + txt(56, 126, 'DHFR?', 'tb tm');
      s += '<g class="o3">' + arrow(80, 92, 112, 92, 'N') + rect(120, 82, 12, 8, 'fY', 2) + rect(134, 82, 12, 8, 'fY', 2) + rect(120, 93, 12, 8, 'fY', 2) + rect(134, 93, 12, 8, 'fY', 2) +
        arrow(152, 92, 186, 92, 'N') + path('M194,92 q9,-14 18,0 t18,0 t18,0 t18,0', 'sS w3 nf tratti') + arrow(270, 92, 294, 92, 'N') +
        circ(312, 86, 6, 'fL') + circ(324, 98, 6, 'fL') + circ(306, 100, 5, 'fL') + '</g>';
      s += txt(133, 126, 'mattoni', 'ts tm') + txt(232, 126, 'RNA', 'ts tm') + txt(314, 126, 'proteine', 'ts tm') + txt(180, 152, 'la sintesi dell\'RNA si ferma', 'tb tm');
      return o + g(p, s + txt(180, 176, c.t3a, 'tb tm') + txt(180, 190, c.t3b, 'ts tm') + (c.t3c ? txt(180, 203, c.t3c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- bersaglio: RNA polimerasi I e RNA dei ribosomi (fenilammidi)
  T.rna = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '';
      s += txt(270, 50, 'DNA dei ribosomi (rDNA)', 'ts tm') + line(24, 68, 336, 68, 'sN w1') + line(24, 74, 336, 74, 'sN w1');
      s += path('M142,80 C130,92 118,86 106,94 S84,104 70,100', 'sS w3 nf') + txt(66, 118, 'RNA dei ribosomi (rRNA)', 'ts tm');
      s += ingranaggio(150, 71, 11, 'fG') + X.attorno(150, 71, 21, 4, 45) + croce(150, 71, 8) + txt(150, 42, 'RNA polimerasi I', 'tb tm');
      // tre effetti: il micelio non cresce, meno sporangi, le zoospore non escono
      s += path('M22,140 q10,-10 20,0 t20,0', 'sL2 w3 nf') + path('M62,140 q10,-10 20,0 t12,0', 'sL2 w3 nf tratti o3') + croce(100, 140, 6) + txt(60, 166, 'il micelio non cresce', 'ts tm');
      [150, 165, 180, 195, 210].forEach(function (x, j) { s += (j % 2 === 0) ? ell(x, 138, 6, 9, 'nf sS w1 tratti') : ell(x, 138, 6, 9, 'fS'); });
      s += txt(180, 166, 'meno sporulazione', 'ts tm');
      s += ell(300, 142, 14, 16, 'fW sS w2') + puntino(294, 140, 'fS', 3) + puntino(305, 144, 'fS', 3) + puntino(298, 150, 'fS', 3) + croce(300, 120, 6) + txt(300, 166, 'zoospore non liberate', 'ts tm');
      return o + g(p, s + txt(180, 186, c.t3a, 'tb tm') + txt(180, 199, c.t3b, 'ts tm') + (c.t3c ? txt(180, 212, c.t3c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- bersaglio: sito Qi del complesso III dei mitocondri (amisulbrom)
  T.qi = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '';
      s += ell(180, 98, 150, 50, 'fW sN w2') + rect(40, 94, 280, 8, 'fT', 4) + rect(150, 74, 60, 52, 'fG', 8) + txt(180, 66, 'complesso III (citocromo bc1)', 'ts tm');
      s += circ(166, 84, 6, 'fW sN w1') + txt(147, 87, 'Qo', 'ts te') + circ(194, 116, 6, 'fW sN w1') + puntino(194, 116, 'fP', 4.6) + txt(214, 119, 'Qi', 'tb');
      s += puntino(60, 98, 'fO', 3.2) + puntino(76, 98, 'fO', 3.2) + puntino(92, 98, 'fO', 3.2) + arrow(102, 98, 146, 98, 'O');
      s += path('M214,98 L300,98', 'sO w2 nf tratti o3') + croce(240, 98, 6) + txt(262, 84, 'meno energia (ATP)', 'ts tm');
      s += txt(90, 162, 'Qo: strobilurine (FRAC 11)', 'ts tm') + txt(268, 162, 'Qi: amisulbrom (FRAC 21)', 'ts tm');
      return o + g(p, s + txt(180, 180, c.t3a, 'tb tm') + txt(180, 193, c.t3b, 'ts tm') + (c.t3c ? txt(180, 206, c.t3c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- bersaglio: azione diretta sul patogeno e indiretta sulle difese (fosfonato)
  T.doppia = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '';
      s += rect(14, 30, 160, 118, 'fW sN w1', 10) + txt(94, 47, 'azione diretta', 'tb tm');
      s += path('M28,96 q16,-18 32,0 t32,0 t32,0', 'sS w3 nf') + path('M124,96 q10,-12 20,0', 'sS w3 nf tratti o3') + croce(154, 96, 6);
      s += puntino(44, 76, 'fP', 4) + puntino(76, 116, 'fP', 4) + puntino(108, 76, 'fP', 4) + puntino(132, 116, 'fP', 4) + txt(94, 138, 'frena crescita e sporulazione', 'ts tm');
      s += rect(186, 30, 160, 118, 'fW sN w1', 10) + txt(266, 47, 'azione indiretta', 'tb tm');
      s += rect(214, 60, 104, 56, 'fL4 sL2 w2', 14) + puntino(200, 76, 'fP', 4) + puntino(200, 100, 'fP', 4) + arrow(204, 76, 224, 80, 'P') + arrow(204, 100, 224, 96, 'P');
      s += path('M266,68 l18,6 v14 q0,12 -18,20 q-18,-8 -18,-20 v-14z', 'fL2') + H.spunta(266, 88) + txt(266, 138, 'rafforza le difese (SAR)', 'ts tm');
      return o + g(p, s + txt(180, 170, c.t3a, 'tb tm') + txt(180, 184, c.t3b, 'ts tm') + (c.t3c ? txt(180, 198, c.t3c, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- passo: due partner nella stessa miscela, uno nelle cere e uno nei tessuti (Reboot)
  // c.c2p, c.l1a, c.l1b, c.l1c (primo partner), c.l2a, c.l2b, c.l2c (secondo partner), c.t2pa, c.t2pb, c.t2pc
  L.partner = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2p), s = H.fogliaSezione(98, 56), i;
      for (i = 0; i < 6; i++) s += puntino(46 + i * 25, 100.5, 'fP', 2.3);
      s += spora(62, 80) + croce(88, 82, 6) + txt(106, 42, c.l1a, 'tb tm') + txt(106, 54, c.l1b, 'ts tm') + txt(106, 66, c.l1c, 'ts tm');
      [204, 232, 260, 288, 316].forEach(function (x) { s += puntino(x, 116, 'fP', 3.4); });
      s += path('M196,134 C226,126 252,136 296,128', 'sS w2 nf') + croce(262, 132, 7) + txt(266, 42, c.l2a, 'tb tm') + txt(266, 54, c.l2b, 'ts tm') + txt(266, 66, c.l2c, 'ts tm');
      return o + g(p, s + txt(180, 176, c.t2pa, 'tb tm') + txt(180, 190, c.t2pb, 'ts tm') + (c.t2pc ? txt(180, 203, c.t2pc, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- passo: la vegetazione che cresce dopo il trattamento (Reboot)
  // c.c4g, c.g1, c.g2, c.g3
  L.crescita = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4g), s = path('M120,162 L120,62', 'sL2 w3 nf');
      var foglia = function (y, rot, w, cl, dots) {
        var r = rot * Math.PI / 180, f = H.fogliaTop(120, y, w, cl, rot), d = '', k;
        for (k = 1; k <= dots; k++) d += puntino(N(120 + w * k / (dots + 1) * Math.cos(r)), N(y + w * k / (dots + 1) * Math.sin(r)), 'fP', 2.4);
        return f + d;
      };
      s += foglia(152, -25, 62, 'fL', 4) + foglia(128, 205, 58, 'fL', 4) + foglia(104, -30, 50, 'fL', 3);
      s += foglia(82, 205, 30, 'fL4', 0) + foglia(68, -35, 26, 'fL4', 0) + arrow(120, 58, 120, 44, 'N') + txt(120, 38, 'cresce', 'ts tm');
      s += txt(268, 112, 'foglie già trattate:', 'tb tm') + txt(268, 125, 'hanno il prodotto', 'ts tm') + txt(268, 78, 'foglie nate dopo:', 'tb tm') + txt(268, 91, 'non spruzzate', 'ts tm');
      return o + g(p, s + txt(180, 180, c.g1, 'tb tm') + txt(180, 193, c.g2, 'ts tm') + (c.g3 ? txt(180, 206, c.g3, 'ts tm') : ''));
    };
  };

  // ---------------------------------------------------------------- composizione di una scena
  function compose(nome, passi) {
    return function () {
      var o = '';
      passi.forEach(function (fn, i) { o += fn(String(i + 1)); });
      return svg(o, S[nome].etichetta);
    };
  }
  function scena(nome, etichetta, passi) {
    S[nome] = { passi: passi.length, etichetta: etichetta, svg: compose(nome, passi) };
  }

  // ================================================================ tetraconazolo (Domark 125 Plus, Galileo)
  var tetra = {
    nome: 'Domark 125 Plus', comp: 'tetraconazolo 11,6%', formtxt: 'microemulsione', altri: 'e Galileo (40 g/L)', forma: 'EC',
    c1: 'tetraconazolo: un triazolo sistemico',
    chip: ['codice FRAC 3: triazoli (DMI)', 'fungicida sistemico ad ampio spettro', 'bersaglio: l\'enzima CYP51 del fungo', 'oidi, ticchiolatura, ruggini'],
    s1: 'Domark e Galileo: stesso principio, dosi diverse',
    c2: 'sistemico: entra e si muove nella pianta', mov: 'sistemico',
    t2a: 'l\'etichetta lo definisce sistemico', t2b: 'entra nei tessuti e viene trasportato dentro la pianta', t2c: 'blu: xilema (acqua e sali) · arancio: floema (zuccheri)',
    c3: 'blocca un enzima: manca l\'ergosterolo',
    c4: 'quando agisce: prima e dopo l\'infezione',
    fin: [[0, 1, 'P', 'preventivo'], [2, 3, 'O', 'curativo']],
    t4a: 'Galileo: preventivo e curativo', t4b: 'Domark: l\'etichetta chiede di trattare in via preventiva', t4c: 'curativo: dopo l\'ingresso del fungo, prima dei sintomi',
    c5: 'sull\'etichetta (vite)', e5a: 'Domark: 20-25 ml/hl, in via preventiva', e5b: 'vite, oidio e marciume nero: 240 ml/ha',
    intervallo: '12-14 giorni', phi: '30 giorni', raccolta: 'grappolo',
    e5c: 'melo e pero: ogni 7 giorni fino a frutto noce, carenza 14 giorni', e5d: 'Galileo: 625-750 ml/ha, al massimo 3 trattamenti',
    c6: 'limiti e resistenza', nmax: 3, n6: 'vite: al massimo 3 interventi l\'anno con i triazoli',
    chip6: ['Disciplinare: max 3 interventi, alternando i prodotti', 'resistenza: l\'enzima cambia o se ne fa di più', 'alterna con prodotti che colpiscono altri punti'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  scena('tetraconazolo', 'Tetraconazolo (Domark 125 Plus, Galileo): triazolo sistemico; il suo azoto si lega al ferro dell\'enzima CYP51 e blocca la catena dell\'ergosterolo; azione preventiva e curativa; etichetta (vite) e limiti', [
    L.prodotto(tetra), L.movimento(tetra), T.dmi(tetra), L.quando(tetra), L.etichetta(tetra), L.limiti(tetra)]);

  // ================================================================ penconazolo (Scudex)
  var penco = {
    nome: 'Scudex', comp: 'penconazolo 10,2%', formtxt: 'liquido emulsionabile', forma: 'EC',
    c1: 'penconazolo: un triazolo con tre modi d\'uso',
    chip: ['codice FRAC 3: triazoli (DMI)', 'preventivo, curativo e bloccante', 'assorbito dalla foglia in poche ore', 'vite, melo, pero, pesco, orticole'],
    s1: 'Scudex: penconazolo 10,2% (100 g/L)',
    c2: 'assorbito in poche ore: sistemico', mov: 'sistemico',
    t2a: 'assorbito in poche ore', t2b: 'poi si muove nei tessuti: efficacia prolungata, dice l\'etichetta', t2c: 'trattare nelle ore più fresche (etichetta)',
    c3d: 'il fungo è già dentro: il prodotto lo raggiunge', ore: 'curativo: entro 100 ore', t3b: 'dall\'inizio della pioggia infettante (ticchiolatura del melo)', t3c: 'con i sintomi già visibili: bloccante, dose più alta',
    c4r: 'vite, oidio: tre modi d\'uso dell\'etichetta',
    regimi: [{ t: 'preventivo: 25-30 ml/hl ogni 14-16 giorni', dx: 80, n: 4 }, { t: 'preventivo ravvicinato: 15-20 ml/hl ogni 7-10 giorni', dx: 46, n: 6 }, { t: 'attacco in atto: 50 ml/hl, 2 volte ogni 5-7 giorni', dx: 32, n: 2, col: 'fO', poi: 3 }],
    t4r: 'prima e dopo la fioritura; poi si torna al preventivo',
    c5: 'sull\'etichetta (melo, ticchiolatura)', e5a: 'Scudex: 30-40 ml/hl, in modo preventivo', e5b: 'ogni 7-8 giorni fino a frutto noce, poi ogni 10-14 giorni',
    intervallo: '7-8 giorni', phi: '14 giorni', raccolta: 'frutto',
    e5c: 'curativi: 35-40 ml/hl entro 100 ore dalla pioggia infettante', e5d: 'bloccanti: 2 volte a 7 giorni, con un prodotto di copertura', e5e: 'pre-raccolta: al massimo 3 trattamenti settimanali',
    c6: 'limiti e resistenza', nmax: 4, n6: 'melo: al massimo 4 interventi l\'anno con i triazoli',
    chip6: ['vite: max 3 interventi per il gruppo (Disciplinare)', 'resistenza quantitativa: la sensibilità cala gradualmente', 'nei bloccanti si consiglia un prodotto di copertura'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  scena('penconazolo', 'Penconazolo (Scudex): triazolo sistemico assorbito in poche ore; raggiunge il micelio già dentro la foglia (curativo entro 100 ore, bloccante); tre calendari sulla vite; etichetta del melo e limiti', [
    L.prodotto(penco), L.movimento(penco), T.dentro(penco), L.regimi(penco), L.etichetta(penco), L.limiti(penco)]);

  // ================================================================ tebuconazolo (Viver Elite WG)
  var tebu = {
    nome: 'Viver Elite WG', comp: 'tebuconazolo 25%', formtxt: 'microgranuli (WG)', forma: 'WG',
    c1: 'tebuconazolo: triazolo sistemico a largo spettro',
    chip: ['codice FRAC 3: triazoli (DMI)', 'preventivo, curativo ed eradicante', 'selettivo sugli utili (dichiara Gowan)', 'pomacee, vite, drupacee, orticole'],
    s1: 'microgranuli idrodispersibili: si disperdono in acqua',
    c3m: 'sopra la foglia e dentro la foglia', copertura: 'velo di un prodotto di copertura (contatto)',
    t3a: 'ticchiolatura: miscela con una copertura', t3b: 'l\'etichetta cita fungicidi citotropici o di copertura', t3c: 'verifica che quelli citati siano ancora autorizzati',
    c4: 'quando agisce: preventivo, curativo, eradicante',
    fin: [[0, 1, 'P', 'preventivo'], [2, 3, 'O', 'curativo'], [4, 5, 'Y', 'eradicante']], top: [[181, 'entro 72-96 ore dall\'inizio dell\'infezione']],
    t4a: 'melo e pero: curativo entro 72-96 ore', t4b: 'sempre in miscela con una copertura', t4c: 'preventivo: ogni 6-8 giorni fino a frutto noce, poi ogni 10-15',
    c4p: 'perché con il tempo funziona meno',
    t4pa: 'più cause insieme: resistenza poligenica', t4pb: 'ticchiolatura del melo: mutazioni nei geni delle pompe (ABC, MFS)', t4pc: 'le mutazioni dell\'enzima da sole non bastano a spiegarla',
    c5: 'sull\'etichetta (melo e pero)', e5a: 'Viver Elite: 40-50 g/hl, massimo 0,75 kg/ha', e5b: 'ticchiolatura e oidio: 3 trattamenti l\'anno',
    intervallo: '6-8 giorni', phi: '14 giorni', raccolta: 'frutto',
    e5c: 'vite, oidio: 40 g/hl ogni 10-14 giorni, al massimo 0,4 kg/ha', e5d: 'drupacee, monilia e botrite: 50-75 g/hl, 2 trattamenti', e5e: 'melone: 50 g/hl ogni 7-10 giorni, carenza 7 giorni',
    c6: 'limiti e resistenza', nmax: 3, n6: 'melo e vite: al massimo 3 trattamenti l\'anno',
    chip6: ['melo: 4 per tutti i triazoli, solo 2 con tebuconazolo', 'uva da tavola: max 1 con tebuconazolo e difenoconazolo', 'miscela o alterna con prodotti di altro meccanismo'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  scena('tebuconazolo', 'Tebuconazolo (Viver Elite WG): triazolo sistemico con azione preventiva, curativa ed eradicante; in miscela con una copertura sul melo; la resistenza dei triazoli nella ticchiolatura è poligenica, con pompe e bersaglio; etichetta e limiti', [
    L.prodotto(tebu), L.miscela(tebu), L.quando(tebu), T.pompe(tebu), L.etichetta(tebu), L.limiti(tebu)]);

  // ================================================================ spiroxamina (Pronto)
  var spiro = {
    nome: 'Pronto', comp: 'spiroxamina 50%', formtxt: 'emulsione concentrata', forma: 'EC',
    c1: 'spiroxamina: un\'ammina per l\'oidio della vite',
    chip: ['codice FRAC 5: ammine (spiroketalamine)', 'sistemico, a sistemia acropeta', 'bersaglio: 4 enzimi degli steroli', 'oidio della vite'],
    s1: 'agisce sugli steroli, ma con un meccanismo diverso dai triazoli',
    c2: 'sistemia acropeta: sale verso la punta', mov: 'acropeto',
    t2a: 'acropeta: dal punto di ingresso verso l\'alto', t2b: 'efficacia non influenzata dalle basse temperature', t2c: 'ideale per i trattamenti di apertura (etichetta)',
    c3: 'quattro enzimi della stessa catena',
    c4: 'quando agisce: preventiva, curativa, eradicante',
    fin: [[0, 1, 'P', 'preventiva'], [2, 3, 'O', 'curativa'], [4, 5, 'Y', 'eradicante']],
    t4a: 'etichetta: preventiva, curativa ed eradicante', t4b: 'ma il calendario è preventivo, a turno fisso', t4c: 'solo sull\'oidio della vite',
    c5: 'sull\'etichetta (vite)', e5a: 'Pronto: 60-80 ml/hl, a turno fisso', e5b: 'all\'inizio del germogliamento: non meno di 0,4 L/ha',
    intervallo: '10-14 giorni', phi: '35 giorni', raccolta: 'grappolo',
    e5c: 'uva da vino: carenza 35 giorni; uva da tavola: 14 giorni', e5d: 'dose alta e intervallo breve con condizioni favorevoli', e5e: 'a basso volume: 0,6-0,8 L/ha',
    c6: 'limiti e resistenza', nmax: 3, n6: 'al massimo 3 trattamenti all\'anno',
    chip6: ['alterna con antioidici di meccanismo diverso', 'resistenza: probabilmente di più geni insieme', 'in Europa la sensibilità è rimasta stabile'],
    s6: 'secondo una rassegna del 2021 è l\'unica ammina registrata sull\'oidio della vite'
  };
  scena('spiroxamina', 'Spiroxamina (Pronto): ammina sistemica per l\'oidio della vite; blocca quattro enzimi della catena degli steroli, diversi da quello dei triazoli; sistemia acropeta; calendario e limiti', [
    L.prodotto(spiro), L.movimento(spiro), T.ammina(spiro), L.quando(spiro), L.etichetta(spiro), L.limiti(spiro)]);

  // ================================================================ metrafenone (Nabucco)
  var metra = {
    nome: 'Nabucco', comp: 'metrafenone 42,37%', formtxt: 'sospensione concentrata', forma: 'SC',
    c1: 'metrafenone: un antioidico a sé',
    chip: ['codice FRAC 50: aryl-fenil-chetoni', 'azione preventiva (etichetta)', 'bersaglio: scheletro di actina (ipotesi)', 'oidi di vite, cucurbitacee, solanacee'],
    s1: 'ex gruppo U8: riclassificato come FRAC 50 nel 2018',
    c2: 'cinque punti del ciclo dell\'oidio', t2s: 'colpiti in cinque punti, secondo gli studi su frumento e orzo',
    c3: 'la punta dell\'ifa si deforma',
    t3a: 'FRAC 50: bersaglio non del tutto chiarito', t3b: 'si pensa ai filamenti di actina, lo scheletro della cellula', t3c: 'effetti osservati sull\'oidio di frumento e orzo',
    c4: 'quando agisce: preventivo',
    fin: [[0, 1, 'P', 'preventivo']],
    t4a: 'l\'etichetta: va applicato preventivamente', t4b: 'si usa nei periodi critici di sviluppo della malattia', t4c: 'curativo ed eradicante: non indicati in etichetta',
    c5: 'sull\'etichetta (vite)', e5a: 'Nabucco: 20-25 ml/hl, 0,2-0,25 L/ha', e5b: 'vite, oidio: da applicare in modo preventivo',
    intervallo: '8-12 giorni', phi: '28 giorni', raccolta: 'grappolo',
    e5c: 'cucurbitacee: 20 ml/hl ogni 7-10 giorni, carenza 3 giorni', e5d: 'pomodoro, melanzana, peperone: 30 ml/hl, carenza 3 giorni', e5e: 'prataiolo, tela di ragno: 10 L/ha sul terreno di copertura',
    c6: 'limiti e resistenza', nmax: 3, n6: 'vite: al massimo 3 trattamenti l\'anno (etichetta)',
    chip6: ['Disciplinare, vite da vino: 1 solo intervento l\'anno', 'resistenza vista su vite in Italia (2013)', 'resistenza incrociata con il piriofenone'],
    s6: 'l\'etichetta chiede un programma con meccanismi diversi a rotazione'
  };
  scena('metrafenone', 'Metrafenone (Nabucco): antioidico preventivo del gruppo FRAC 50; interviene in cinque punti del ciclo dell\'oidio e deforma la punta delle ife; la resistenza è già stata vista sulla vite; etichetta e limiti', [
    L.prodotto(metra), T.oidio(metra), T.actina(metra), L.quando(metra), L.etichetta(metra), L.limiti(metra)]);

  // ================================================================ lotto B: antiperonosporici
  // I testi dei disegni dicono solo quello che dicono l'etichetta, le rassegne o il produttore (indicato ogni volta): vedi configs/lezioni_principi.yaml.
  // ================================================================ zoxamide (Zoxium 240 SC)
  var zox = {
    nome: 'Zoxium 240 SC', comp: 'zoxamide 21,8%', formtxt: 'sospensione concentrata', altri: 'in Reboot e Electis R', forma: 'SC',
    c1: 'zoxamide: antiperonosporico preventivo',
    chip: ['FRAC 22: inibitori della β-tubulina', 'azione preventiva (etichetta)', 'si fissa alle cere (dice il produttore)', 'peronospora di vite, patata e orticole'],
    s1: 'stesso principio attivo in tre prodotti',
    c2: 'si fissa nelle cere della cuticola',
    t2a: 'penetra e si diffonde nelle cere in 1-2 ore', t2b: 'resiste al dilavamento: lo dichiara il produttore', t2c: 'nell\'etichetta l\'azione è solo «preventiva»',
    c3: 'blocca la tubulina: la cellula non si divide',
    t3a: 'lo zoxamide si fissa alla β-tubulina', t3b: 'i microtubuli non si montano: niente fuso', t3c: 'la mitosi si ferma (arresto mitotico)',
    c4: 'quando agisce: all\'inizio dell\'infezione',
    fin: [[0, 1, 'P', 'preventivo']],
    t4a: 'blocca la mitosi del tubetto germinativo', t4b: 'delle zoospore: lo dichiara il produttore', t4c: 'va in miscela con prodotti di altro meccanismo',
    c5: 'sull\'etichetta (vite)', e5a: 'Zoxium: 0,625-0,75 L/ha', e5b: 'in miscela con antiperonosporici di altro meccanismo',
    intervallo: '8-10 giorni', phi: '28 giorni', raccolta: 'grappolo',
    e5c: 'al massimo 5 trattamenti l\'anno, 3 consecutivi', e5d: 'cipolla, aglio e cucurbitacee: 4 trattamenti', e5e: 'carenza: 3 giorni su pomodoro e cucurbitacee',
    c6: 'limiti e resistenza', nmax: 5, n6: 'vite: al massimo 5 trattamenti l\'anno',
    chip6: ['Disciplinare, vite da vino: max 4 interventi', 'resistenza vista dove si tratta più di 4 volte', 'mutazioni al codone 239 della β-tubulina'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  scena('zoxamide', 'Zoxamide (Zoxium 240 SC): antiperonosporico preventivo; si fissa nelle cere della cuticola (dice il produttore); si fissa alla β-tubulina e ferma la divisione delle cellule; quando agisce; etichetta (vite) e limiti', [
    L.prodotto(zox), L.cere(zox), T.tubulina(zox), L.quando(zox), L.etichetta(zox), L.limiti(zox)]);

  // ================================================================ cimoxanil (Sarmox 45 DG)
  var cimo = {
    nome: 'Sarmox 45 DG', comp: 'cimoxanil 45%', formtxt: 'granuli (WG)', altri: 'anche in Reboot', forma: 'WG',
    c1: 'cimoxanil: citotropico e translaminare',
    chip: ['FRAC 27: cianoacetamide-ossime', 'preventivo e curativo (etichetta)', 'zoospore e micelio iniziale (etichetta)', 'peronospora di vite, patata e orticole'],
    s1: 'il bersaglio non è del tutto chiarito',
    c2: 'penetra nella foglia: translaminare', mov: 'translaminare',
    t2a: 'citotropico e translaminare (etichetta)', t2b: 'penetra nel mesofillo: da una pagina all\'altra', t2c: 'rassegna 2022: non sistemico, ridistribuzione locale',
    c3: 'blocca la sintesi dell\'RNA (ipotesi)',
    t3a: 'anche il produttore: meccanismo «non ben definito»', t3b: 'studio 2024 su lievito: forse inibisce la DHFR', t3c: 'è un\'ipotesi da confermare sulla peronospora',
    c4: 'quando agisce: prima e subito dopo l\'ingresso',
    fin: [[0, 1, 'P', 'preventivo'], [2, 3, 'O', 'curativo']], top: [[181, 'curativo solo nei primi giorni dopo l\'infezione']],
    t4a: 'etichetta: in via preventiva, appena c\'è pericolo', t4b: 'il produttore: azione parzialmente curativa', t4c: 'sempre in miscela con un prodotto di contatto',
    c5: 'sull\'etichetta (vite)', e5a: 'Sarmox: 300-330 g/ha (30-35 g/hl)', e5b: 'in via preventiva, al massimo 4 trattamenti',
    intervallo: '7 giorni o più', phi: '28 giorni', raccolta: 'grappolo',
    e5c: 'patata e pomodoro: 300-330 g/ha, carenza 7 e 3 giorni', e5d: 'cetriolo, zucchino, lattuga: 300-400 g/ha', e5e: 'compatibile con i prodotti a reazione neutra o acida',
    c6: 'limiti e resistenza', nmax: 4, n6: 'vite: al massimo 4 trattamenti l\'anno (etichetta)',
    chip6: ['Disciplinare, vite: max 3 interventi', 'resistenza segnalata già nel 1997', 'si alterna con altri fungicidi'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  scena('cimoxanil', 'Cimoxanil (Sarmox 45 DG): antiperonosporico citotropico e translaminare; blocca la sintesi dell\'RNA (bersaglio ancora un\'ipotesi); preventivo e curativo nei primi giorni; etichetta (vite) e limiti', [
    L.prodotto(cimo), L.movimento(cimo), T.acidi(cimo), L.quando(cimo), L.etichetta(cimo), L.limiti(cimo)]);

  // ================================================================ Reboot (cimoxanil + zoxamide)
  var reboot = {
    nome: 'Reboot', comp: 'cimoxanil 33%', formtxt: 'zoxamide 33% (WG)', forma: 'WG',
    c1: 'due principi attivi, due meccanismi',
    chip: ['cimoxanil: FRAC 27 · zoxamide: FRAC 22', 'zoxamide nelle cere, cimoxanil dentro', 'in maniera preventiva (etichetta)', 'peronospora di vite, patata e pomodoro'],
    s1: 'ogni partner ha la sua lezione: qui lavorano insieme',
    c2p: 'due partner: uno nelle cere, uno nei tessuti',
    l1a: 'zoxamide', l1b: 'si fissa nelle cere della cuticola', l1c: 'blocca il tubetto della zoospora',
    l2a: 'cimoxanil', l2b: 'penetra nel mesofillo', l2c: 'zoospore e micelio iniziale',
    t2pa: 'complementari: fasi diverse del ciclo del fungo', t2pb: 'il produttore: azione citotropico-translaminare e di copertura', t2pc: 'zoxamide FRAC 22 · cimoxanil FRAC 27',
    c4: 'quando agisce: in maniera preventiva',
    fin: [[0, 2, 'P', 'zoxamide + cimoxanil']], top: [[180, 'dalla germinazione al micelio appena entrato']],
    t4a: 'etichetta: in maniera preventiva, ogni 7-10 giorni', t4b: 'zoxamide: tubetto germinativo · cimoxanil: micelio iniziale', t4c: 'etichetta: massima efficacia sulla protezione del grappolo',
    c4g: 'la vegetazione che cresce: due indicazioni',
    g1: 'le foglie nate dopo il trattamento: senza spray', g2: 'il produttore: il cimoxanil segue la crescita degli organi', g3: 'etichetta: con crescita attiva, miscelare con fosetil-alluminio',
    c5: 'sull\'etichetta (vite)', e5a: 'Reboot: 400-450 g/ha (40-45 g/hl)', e5b: 'in maniera preventiva, ogni 7-10 giorni',
    intervallo: '7-10 giorni', phi: '28 giorni', raccolta: 'grappolo',
    e5c: 'patata: 450 g/ha ogni 7 giorni, carenza 7 giorni', e5d: 'pomodoro: 400-450 g/ha, carenza 3 giorni', e5e: 'pomodoro: dopo BBCH 50 (prima infiorescenza visibile)',
    c6: 'limiti e resistenza', nmax: 3, n6: 'non più di 3 volte consecutive nell\'anno',
    chip6: ['cimoxanil: Disciplinare vite, max 3 interventi', 'zoxamide: Disciplinare vite da vino, max 4', 'rischio basso-medio per entrambi (catalogo)'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  scena('reboot', 'Reboot (cimoxanil + zoxamide): due principi attivi di gruppi diversi, uno nelle cere della cuticola e uno nei tessuti; preventivo, protegge soprattutto il grappolo; la vegetazione che cresce (l\'etichetta consiglia il fosetil-alluminio); etichetta e limiti', [
    L.prodotto(reboot), L.partner(reboot), L.quando(reboot), L.crescita(reboot), L.etichetta(reboot), L.limiti(reboot)]);

  // ================================================================ fenilammidi (Kasko Met, Fantic F NC WG)
  var fenil = {
    nome: 'Kasko Met', comp: 'metalaxil 25%', formtxt: 'polvere bagnabile (WP)', altri: 'e Fantic F NC WG', forma: 'WP',
    c1: 'fenilammidi: metalaxil e benalaxil-M',
    chip: ['FRAC 4: fenilammidi (acilalanine)', 'Kasko Met: sistemico, preventivo', 'Fantic F: benalaxil-M + folpet', 'peronospora di vite, patata e orticole'],
    s1: 'Fantic F: benalaxil-M 3,75% + folpet 48%',
    c2: 'sistemico e locosistemico', mov: 'sistemico',
    t2a: 'Kasko Met: «fungicida sistemico» (etichetta)', t2b: 'sistemico: si sposta nei tessuti, soprattutto lo xilema', t2c: 'Fantic F: locosistemico, si ridistribuisce nella foglia',
    c3: 'blocca l\'RNA polimerasi I: manca l\'RNA dei ribosomi',
    t3a: 'senza ribosomi nuovi la cellula non cresce', t3b: 'micelio fermo, meno sporulazione', t3c: 'zoospore non liberate (Front Plant Sci 2026)',
    c5: 'sull\'etichetta (vite)', e5a: 'Kasko Met: 0,8 kg/ha (80-200 g/hl)', e5b: 'dalla pre-fioritura, al massimo 3 trattamenti',
    intervallo: '10-14 giorni', phi: '14 giorni', raccolta: 'grappolo',
    e5c: 'Fantic F (vite da vino): 2 kg/ha, carenza 28 giorni', e5d: 'Kasko Met su agrumi: 40-80 g/hl o 1,5 kg/ha a goccia', e5e: 'Fantic F non è miscelabile con poltiglia bordolese',
    c6: 'limiti e resistenza', nmax: 3, n6: 'al massimo 3 trattamenti l\'anno (etichette)',
    chip6: ['Disciplinare: max 3 con tutte le fenilammidi', 'rischio di resistenza alto (catalogo)', 'resistenza nota dai primi anni Ottanta'],
    s6: 'valgono sempre l\'etichetta e il Disciplinare del tuo caso'
  };
  var fenilM = {
    c3m: 'Fantic F: copertura e azione locosistemica', copertura: 'folpet: multisito di contatto (produttore)', dentro: 'già dentro: lo ferma il benalaxil-M',
    t3a: 'folpet sopra, benalaxil-M nella foglia', t3b: 'locosistemico: si ridistribuisce dal punto di applicazione', t3c: 'translaminare e di lato, dice il produttore'
  };
  scena('fenilammidi', 'Fenilammidi (Kasko Met, Fantic F NC WG): Kasko Met sistemico e Fantic F locosistemico; bloccano l\'RNA polimerasi I e la sintesi dell\'RNA dei ribosomi; Fantic F unisce una copertura (folpet); etichetta (vite), limiti e resistenza alta', [
    L.prodotto(fenil), L.movimento(fenil), T.rna(fenil), L.miscela(fenilM), L.etichetta(fenil), L.limiti(fenil)]);

  // ================================================================ amisulbrom (Genkotsu)
  var amisul = {
    nome: 'Genkotsu', comp: 'amisulbrom 17,7%', formtxt: 'sospensione concentrata', forma: 'SC',
    c1: 'amisulbrom: un inibitore Qi (QiI)',
    chip: ['FRAC 21: inibitori Qi (sulfonammidi)', 'penetrante e di contatto (etichetta)', 'efficacia preventiva (etichetta)', 'peronospora di vite e di orticole'],
    s1: 'famiglia chimica diversa dalle strobilurine',
    c2: 'sulla foglia: penetrante e di contatto',
    t2a: 'etichetta: penetrante e di contatto', t2b: 'assorbito dagli strati superficiali (produttore)', t2c: 'massima affinità con le cere cuticolari (produttore)',
    c3: 'blocca il sito Qi del complesso III',
    t3a: 'il sito Qi è bloccato: la catena si ferma', t3b: 'il patogeno non produce l\'energia che gli serve', t3c: 'rassegne 2017 e 2020: QiI specifici per gli oomiceti',
    c4: 'quando agisce: soprattutto prima dell\'infezione',
    fin: [[0, 1, 'P', 'preventivo'], [2, 3, 'O', 'curativo']], top: [[181, 'curativo: limitato (etichetta)']],
    t4a: 'efficacia preventiva notevole, curativa limitata', t4b: 'agisce su più stadi: zoospore, conidi, micelio, sporulazione', t4c: 'gli stadi sono dichiarati dal produttore',
    c5: 'sull\'etichetta (vite)', e5a: 'Genkotsu: 0,375 L/ha', e5b: 'in via preventiva, con prodotti di copertura',
    intervallo: '10 giorni', phi: '28 giorni', raccolta: 'grappolo',
    e5c: 'al massimo 3 trattamenti l\'anno, 2 consecutivi', e5d: 'lattuga, pomodoro, melanzana: 0,6 L/ha, carenza 3 giorni', e5e: 'patata: 0,5 L/ha, carenza 7 giorni',
    c6: 'limiti e resistenza', nmax: 3, n6: 'vite: al massimo 3 trattamenti, 2 di fila',
    chip6: ['Disciplinare: max 3 con amisulbrom e cyazofamid', 'resistenza presumibilmente medio-alta (catalogo)', 'in Francia meno sensibili al cyazofamid (2023)'],
    s6: 'scarsamente compatibile con i preparati alcalini'
  };
  scena('amisulbrom', 'Amisulbrom (Genkotsu): inibitore Qi della respirazione dei mitocondri, penetrante e di contatto; blocca il sito Qi del complesso III; soprattutto preventivo; etichetta (vite), limiti e resistenza', [
    L.prodotto(amisul), L.penetrante(amisul), T.qi(amisul), L.quando(amisul), L.etichetta(amisul), L.limiti(amisul)]);

  // ================================================================ fosfonato di potassio (Cuneb)
  var fosf = {
    nome: 'Cuneb', comp: 'fosfonato di potassio', formtxt: '54,5% · liquido solubile', forma: 'SL',
    c1: 'fosfonato di potassio: azione diretta e indiretta',
    chip: ['FRAC P 07: fosfonati', 'sistemico e di contatto (etichetta)', 'xilema e floema: sale e scende', 'vite, agrumi, pomacee, patata, orticole'],
    s1: '54,5% = 790 g/L: l\'etichetta dà le dosi in L/ha',
    c2: 'sale e scende: xilema e floema', mov: 'ambimobile',
    t2a: 'completamente sistemico (Pathogens 2023)', t2b: 'trasportato verso l\'alto e verso il basso', t2c: 'blu: xilema (acqua e sali) · arancio: floema (zuccheri)',
    c3: 'due azioni: sul patogeno e sulle difese',
    t3a: 'diretta: sul patogeno, crescita e sporulazione', t3b: 'indiretta: stimola le difese della pianta (SAR)', t3c: 'meccanismo complesso, non del tutto chiarito',
    c4r: 'vite, agrumi, melo e pero: tre ritmi di etichetta',
    regimi: [{ t: 'vite: ogni 10 giorni, al massimo 3 trattamenti', dx: 56, n: 3 }, { t: 'agrumi: ogni 20 giorni, al massimo 2 trattamenti', dx: 112, n: 2 }, { t: 'melo: ogni 5 giorni, al massimo 3 trattamenti (pero 5-7 giorni)', dx: 28, n: 3 }],
    t4r: 'stessa scala dei giorni nei tre calendari',
    c5: 'sull\'etichetta (vite)', e5a: 'Cuneb: 0,75-2,5 L/ha (250 ml/hl)', e5b: 'dopo BBCH 20, ogni 10 giorni, al massimo 3 trattamenti',
    intervallo: '10 giorni', phi: '15 giorni', raccolta: 'grappolo',
    e5c: 'agrumi: carenza 15 giorni · melo e pero: 35 giorni', e5d: 'patata: 2,5 L/ha, carenza 15 giorni', e5e: 'in miscela valgono le carenze più lunghe',
    c6: 'limiti e resistenza', nmax: 3, n6: 'vite: al massimo 3 trattamenti l\'anno',
    chip6: ['Disciplinare: max 8 interventi con i fosfonati', 'rischio di resistenza basso (catalogo)', 'rassegna 2022: possibili residui nel vino'],
    s6: 'si alterna con prodotti di altro meccanismo (etichetta)'
  };
  scena('fosfonato', 'Fosfonato di potassio (Cuneb): sistemico che sale e scende nello xilema e nel floema; azione diretta sul patogeno e indiretta sulle difese; tre ritmi di etichetta; etichetta (vite) e limiti', [
    L.prodotto(fosf), L.movimento(fosf), T.doppia(fosf), L.regimi(fosf), L.etichetta(fosf), L.limiti(fosf)]);

  Object.keys(X).forEach(function (k) { H['principi_' + k] = X[k]; });
  H.principi_L = L; H.principi_T = T; H.principi_scena = scena;
})(typeof window !== 'undefined' ? window : this);
