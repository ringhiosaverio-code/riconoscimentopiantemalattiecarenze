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
  // c.nmax: quanti trattamenti l'anno (quadrati colorati, fino a 6 oppure fino a 8), c.n6, c.chip6[3], c.s6
  L.limiti = function (c) {
    return function (p) {
      var o = X.cap(p, c.c6), q = '', i, tot = c.nmax > 6 ? 8 : 6, pas = tot === 8 ? 36 : 44, lar = tot === 8 ? 30 : 38, x0 = tot === 8 ? 39 : 48;
      for (i = 0; i < tot; i++) q += i < c.nmax ? rect(x0 + i * pas, 32, lar, 26, 'fP', 4) + txt(x0 + lar / 2 + i * pas, 50, String(i + 1), 'tw tb tm') : rect(x0 + i * pas, 32, lar, 26, 'fG o3', 4) + croce(x0 + lar / 2 + i * pas, 45, 5);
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

  // ================================================================ lotto C: i prodotti biologici (Ibisco, Polyversum, Remedier, Astrel WDG)
  // Pannelli: P2 = due riquadri affiancati, P3 = tre, P4 = quattro (stesse misure delle altre scene)
  var P2 = function (i, inner) { return rect(8 + i * 178, 44, 166, 122, 'fW sN w1', 10) + inner; };
  var P3 = function (i, inner) { return rect(8 + i * 118, 46, 108, 116, 'fW sN w1', 10) + inner; };
  var P4 = function (i, inner) { return rect(8 + i * 88, 44, 80, 118, 'fW sN w1', 10) + inner; };
  // punto di una curva di Bézier cubica (per mettere i microrganismi lungo una radice)
  var bez = function (a, t) {
    var u = 1 - t;
    return [u * u * u * a[0] + 3 * u * u * t * a[2] + 3 * u * t * t * a[4] + t * t * t * a[6], u * u * u * a[1] + 3 * u * u * t * a[3] + 3 * u * t * t * a[5] + t * t * t * a[7]];
  };
  // recettore: una Y sulla membrana in (x, y); rot 0 verso l'alto, -90 verso sinistra, 90 verso destra, 180 verso il basso
  X.recettore = function (x, y, rot) {
    return at(x, y, '<g transform="rotate(' + (rot || 0) + ')">' + line(0, 0, 0, -7, 'sN w2') + line(0, -7, -4, -12, 'sN w2') + line(0, -7, 4, -12, 'sN w2') + '</g>');
  };
  // frammento di parete: pallino con + (COS, blu) o - (OGA, arancio)
  X.frammento = function (x, y, tipo) {
    return circ(x, y, 5, tipo === 'cos' ? 'fP' : 'fO') + path('M' + N(x - 2.4) + ',' + y + ' h4.8' + (tipo === 'cos' ? ' M' + x + ',' + N(y - 2.4) + ' v4.8' : ''), 'sW w1 nf');
  };
  // ifa del fungo dannoso: tubo viola con il centro chiaro, da (x1, y) a (x2, y)
  X.ifaFungo = function (x1, x2, y) { return line(x1, y, x2, y, 'sS w8') + line(x1, y, x2, y, 'sW w3'); };

  // ---------------------------------------------------------------- COS-OGA: i due frammenti e i recettori
  // c.c2, c.f1 (fungo), c.f2 (pianta), c.cella, c.t2a, c.t2b, c.t2c
  T.cosoga_frammenti = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = '', i;
      s += rect(12, 54, 118, 20, 'fS o6 sS w2', 10) + txt(71, 48, c.f1, 'ts tm') + ingranaggio(122, 80, 4.5, 'fG');
      s += X.frammento(150, 62, 'cos') + X.frammento(166, 72, 'cos') + X.frammento(150, 82, 'cos') + txt(158, 100, 'COS', 'tb tm');
      s += rect(12, 122, 118, 18, 'fL3 sL2 w2', 6) + txt(71, 154, c.f2, 'ts tm') + ingranaggio(122, 116, 4.5, 'fG');
      s += X.frammento(150, 124, 'oga') + X.frammento(166, 134, 'oga') + X.frammento(150, 144, 'oga') + txt(158, 114, 'OGA', 'tb tm');
      s += rect(196, 48, 148, 106, 'fL2', 12) + rect(212, 58, 124, 86, 'fL4 sA w1', 8) + txt(274, 106, c.cella, 'ts tm');
      for (i = 0; i < 4; i++) s += X.recettore(212, 72 + i * 22, -90);
      s += arrow(176, 72, 198, 84, 'P') + arrow(176, 134, 198, 120, 'O');
      return o + g(p, s + txt(180, 174, c.t2a, 'tb tm') + txt(180, 188, c.t2b, 'ts tm') + (c.t2c ? txt(180, 201, c.t2c, 'ts tm') : ''));
    };
  };
  // ---------------------------------------------------------------- COS-OGA: dal segnale alle difese
  // c.c3, c.r[3] = [titolo, sotto], c.t3a, c.t3b, c.t3c
  T.cosoga_segnale = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '';
      s += line(62, 170, 62, 56, 'sL2 w3') + H.fogliaTop(62, 146, 36, 'fL', -30) + H.fogliaTop(62, 104, 40, 'fL', 210) + H.fogliaTop(62, 80, 30, 'fL', -30);
      s += goccia(30, 78, 'fP') + goccia(44, 86, 'fP') + goccia(24, 92, 'fP');
      s += arrow(54, 98, 54, 62, 'O') + arrow(54, 112, 54, 160, 'O') + txt(86, 128, 'segnale', 'ts');
      c.r.forEach(function (r, i) {
        s += rect(140, 44 + i * 40, 206, 34, 'fW sN w1', 8) + circ(158, 61 + i * 40, 7, i === 0 ? 'fP' : i === 1 ? 'fO' : 'fL2') + txt(250, 58 + i * 40, r[0], 'tb tm') + txt(250, 70 + i * 40, r[1], 'ts tm');
      });
      return o + g(p, s + txt(180, 178, c.t3a, 'tb tm') + txt(180, 191, c.t3b, 'ts tm') + (c.t3c ? txt(180, 204, c.t3c, 'ts tm') : ''));
    };
  };
  // ---------------------------------------------------------------- COS-OGA: l'effetto cresce con i trattamenti
  // c.c4, c.n4[3], c.t4a, c.t4b, c.t4c, c.t4d (testi nel riquadro a destra), c.u4 (riga sotto), c.u4b
  T.cosoga_cumulo = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4), s = '', i, hs = [28, 54, 82];
      s += txt(104, 52, c.n4, 'ts tm') + line(30, 134, 180, 134, 'sN w2');
      for (i = 0; i < 3; i++) s += rect(44 + i * 44, 134 - hs[i], 32, hs[i], 'fO', 3) + goccia(60 + i * 44, 146, 'fP') + txt(60 + i * 44, 166, (i + 1) + '°', 'tb tm');
      s += rect(200, 44, 150, 116, 'fW sN w1', 10) + txt(275, 61, c.t4a, 'tb tm') + txt(275, 76, c.t4b, 'ts tm') + txt(275, 88, c.t4c, 'ts tm') + txt(275, 100, c.t4d, 'ts tm') +
        line(214, 108, 336, 108, 'sN w1 tratti') + txt(275, 122, c.e1, 'ts tm') + txt(275, 134, c.e2, 'ts tm') + txt(275, 146, c.e3, 'ts tm');
      return o + g(p, s + txt(180, 188, c.u4, 'tb tm') + txt(180, 201, c.u4b, 'ts tm'));
    };
  };

  // ---------------------------------------------------------------- Pythium oligandrum: avvolge e decompone
  // c.c2, c.l1 (fungo dannoso), c.l1b, c.l2 (Pythium), c.t2a, c.t2b, c.t2c
  T.micoparassita = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = '', i, d = 'M44,106';
      s += X.ifaFungo(20, 340, 106);
      for (i = 0; i < 12; i++) d += ' c3,-14 9,-14 12,0 c3,14 9,14 12,0';
      s += path(d, 'sP w3 nf');
      s += croce(268, 106, 5) + croce(302, 106, 5) + puntino(240, 96, 'fK', 2.2) + puntino(248, 118, 'fK', 2.2) + puntino(282, 95, 'fK', 2.2) + puntino(288, 118, 'fK', 2.2);
      s += txt(86, 56, c.l1, 'tb tm') + txt(86, 68, c.l1b, 'ts tm') + line(86, 74, 86, 98, 'sN w1 tratti');
      s += txt(262, 56, c.l2, 'tb tm') + txt(262, 68, 'ceppo M1', 'ts tm') + line(262, 74, 262, 90, 'sN w1 tratti');
      s += txt(86, 140, 'si avvolge', 'ts tm') + txt(268, 140, 'enzimi idrolitici', 'ts tm') + puntino(210, 137, 'fK', 2.2);
      return o + g(p, s + txt(180, 168, c.t2a, 'tb tm') + txt(180, 182, c.t2b, 'ts tm') + (c.t2c ? txt(180, 196, c.t2c, 'ts tm') : ''));
    };
  };
  // ---------------------------------------------------------------- Pythium oligandrum: difese e crescita (radici di un legume)
  // c.c3, c.d1, c.d1b, c.g1, c.g1b, c.t3a, c.t3b
  T.difese_crescita = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = rect(8, 112, 160, 48, 'fA o3', 8), t;
      s += H.radici(70, 114, 1.3);
      [[0, 0, -4, 12, -14, 20, -22, 30], [0, 0, 0, 14, 2, 22, 0, 34], [0, 0, 4, 12, 14, 20, 22, 30]].forEach(function (a) {
        for (t = 0.3; t < 1.01; t += 0.35) { var q = bez(a, t); s += puntino(N(70 + q[0] * 1.3), N(114 + q[1] * 1.3), 'fP', 2.8); }
      });
      s += H.pianta(70, 112, 1.5, '') + txt(88, 172, 'radice colonizzata', 'ts tm');
      s += rect(180, 44, 168, 56, 'fW sN w1', 8) + path('M200,58 l14,5 v10 q0,10 -14,16 q-14,-6 -14,-16 v-10z', 'fL2') + H.spunta(200, 74) + txt(274, 62, c.d1, 'tb tm') + txt(274, 76, c.d1b, 'ts tm') + txt(274, 88, c.d1c, 'ts tm');
      s += rect(180, 108, 168, 56, 'fW sN w1', 8) + H.pianta(196, 152, 0.7, '') + arrow(208, 138, 224, 132, 'P') + H.pianta(240, 152, 1.1, '') + txt(311, 128, c.g1, 'tb tm') + txt(311, 142, c.g1b, 'ts tm') + txt(311, 154, c.g1c, 'ts tm');
      return o + g(p, s + txt(180, 188, c.t3a, 'tb tm') + txt(180, 201, c.t3b, 'ts tm'));
    };
  };
  // ---------------------------------------------------------------- Pythium oligandrum: il clima conta
  // c.c4, c.k1, c.k1b, c.k2, c.k2b, c.t4a, c.t4b
  T.clima = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4), s = '';
      s += P2(0, H.sole(50, 84, 8) + txt(91, 62, c.k1, 'tb tm') + line(24, 140, 150, 140, 'sN w1') + line(24, 140, 24, 98, 'sN w1') + path('M26,136 C60,134 96,120 146,102', 'sO w3 nf') + arrow(132, 108, 148, 101, 'O') + txt(87, 156, c.k1b, 'ts tm'));
      s += P2(1, H.nuvola(222, 84, 0.9) + H.pioggia(252, 84, 3) + txt(269, 62, c.k2, 'tb tm') + line(202, 140, 328, 140, 'sN w1') + line(202, 140, 202, 98, 'sN w1') + path('M204,104 C236,106 270,122 322,136', 'sP w3 nf') + arrow(308, 130, 324, 137, 'P') + txt(265, 156, c.k2b, 'ts tm'));
      return o + g(p, s + txt(180, 184, c.t4a, 'tb tm') + txt(180, 198, c.t4b, 'ts tm'));
    };
  };

  // ---------------------------------------------------------------- Trichoderma: spazio e enzimi
  // c.c2, c.a1 (titolo), c.a1b, c.a2, c.a2b, c.t2a, c.t2b
  T.trico_armi = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = '', k;
      s += P2(0, rect(22, 108, 138, 22, 'fA o6 sA w1', 11) + txt(91, 62, c.a1, 'tb tm') + txt(91, 150, c.a1b, 'ts tm') + spora(70, 84) + croce(70, 84, 6) + arrow(70, 94, 70, 105, 'K'));
      for (k = 0; k < 10; k++) s += puntino(30 + k * 13.5, 106 + (k % 2) * 2, 'fP', 3.4) + puntino(34 + k * 13.5, 132 - (k % 2) * 2, 'fP', 3.4);
      s += P2(1, txt(263, 62, c.a2, 'tb tm') + X.ifaFungo(206, 320, 104) + path('M206,124 C230,124 244,112 260,106 C276,100 298,98 322,86', 'sP w3 nf') + ingranaggio(262, 106, 5, 'fG') + ingranaggio(286, 98, 4.2, 'fG') + txt(263, 150, c.a2b, 'ts tm'));
      return o + g(p, s + txt(180, 184, c.t2a, 'tb tm') + txt(180, 198, c.t2b, 'ts tm'));
    };
  };
  // ---------------------------------------------------------------- Trichoderma: terreno e radici
  // c.c3, c.t3a, c.t3b, c.t3c, c.b[3] (bersagli)
  T.trico_suolo = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = rect(8, 96, 344, 70, 'fA o3', 10), t;
      s += H.radici(76, 100, 1.6);
      [[0, 0, -4, 12, -14, 20, -22, 30], [0, 0, 0, 14, 2, 22, 0, 34], [0, 0, 4, 12, 14, 20, 22, 30], [-8, 14, -16, 16, -24, 16, -30, 14], [8, 14, 16, 16, 24, 16, 30, 14]].forEach(function (a) {
        for (t = 0.3; t < 1.01; t += 0.35) { var q = bez(a, t); s += puntino(N(76 + q[0] * 1.6), N(100 + q[1] * 1.6), 'fP', 3); }
      });
      s += H.pianta(76, 98, 1.7, '') + spora(150, 120) + croce(150, 120, 7) + spora(150, 148) + croce(150, 148, 7) + spora(24, 138) + croce(24, 138, 7);
      s += rect(176, 100, 168, 64, 'fW sN w1', 8) + txt(260, 114, 'bersagli (etichetta):', 'tb tm') + txt(260, 127, c.b[0], 'ts tm') + txt(260, 138, c.b[1], 'ts tm') + txt(260, 149, c.b[2], 'ts tm') + txt(260, 160, c.b[3], 'ts tm');
      s += puntino(196, 50, 'fP', 4) + txt(206, 53, 'Trichoderma', 'ts') + spora(196, 70) + txt(218, 73, 'fungo dannoso (bloccato)', 'ts');
      return o + g(p, s + txt(180, 180, c.t3a, 'tb tm') + txt(180, 193, c.t3b, 'ts tm') + txt(180, 206, c.t3c, 'ts tm'));
    };
  };
  // ---------------------------------------------------------------- Trichoderma: ferite di potatura e prova di campo
  // c.c4, c.f1, c.f1b, c.f2, c.f2b, c.f2c, c.t4a, c.t4b
  T.trico_ferita = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4), s = '', k;
      s += P2(0, rect(66, 92, 28, 56, 'fA', 3) + ell(80, 92, 14, 5, 'fY o6 sA w1') + txt(87, 62, c.f1, 'tb tm') + txt(87, 158, c.f1b, 'ts tm'));
      for (k = 0; k < 5; k++) s += puntino(70 + k * 6.5, 90 + (k % 2), 'fP', 2.6);
      s += at(46, 70, '<g class="cade">' + goccia(0, 0) + '</g>') + at(114, 74, '<g class="cade" style="animation-delay:.5s">' + goccia(0, 0) + '</g>') + spora(138, 100) + arrow(134, 98, 98, 92, 'S') + croce(116, 95, 5);
      s += P2(1, txt(263, 62, c.f2, 'tb tm') + rect(204, 98, 130, 12, 'fG o3', 6) + rect(226, 98, 108, 12, 'fP', 6) + txt(204, 126, '0%', 'ts tm') + txt(226, 126, '17%', 'ts tm') + txt(334, 126, '100%', 'ts tm') + txt(263, 82, c.f2b, 'ts tm') + txt(263, 142, c.f2c, 'ts tm') + txt(263, 154, c.f2d, 'ts tm'));
      return o + g(p, s + txt(180, 184, c.t4a, 'tb tm') + txt(180, 198, c.t4b, 'ts tm'));
    };
  };

  // ---------------------------------------------------------------- Bt kurstaki: la larva deve mangiare la foglia trattata
  // c.c2, c.b1[2], c.b2[2], c.b3[2], c.t2a, c.t2b
  T.bt_ingestione = function (c) {
    return function (p) {
      var o = X.cap(p, c.c2), s = H.fogliaTop(24, 78, 160, 'fL', -6), i, bx = [[10, 104], [138, 104], [266, 84]], ts = [c.b1, c.b2, c.b3];
      [50, 70, 92, 112, 134, 154].forEach(function (x, j) { s += puntino(x, 76 + (j % 2) * 6 - 3, 'fP', 3); });
      s += H.bruco(220, 72, 5, 'fO', -1) + txt(104, 48, 'foglia trattata', 'ts tm') + H.fogliaTop(262, 100, 50, 'fL4', -35) + txt(300, 50, 'foglia nuova:', 'ts tm') + txt(300, 61, 'senza prodotto', 'ts tm');
      for (i = 0; i < 3; i++) s += rect(bx[i][0], 124, bx[i][1], 38, i === 2 ? 'fW sK w2' : 'fW sN w1', 8) + txt(bx[i][0] + bx[i][1] / 2, 140, ts[i][0], 'tb tm') + txt(bx[i][0] + bx[i][1] / 2, 153, ts[i][1], 'ts tm');
      s += arrow(116, 143, 136, 143, 'N') + arrow(244, 143, 264, 143, 'N');
      return o + g(p, s + txt(180, 184, c.t2a, 'tb tm') + txt(180, 197, c.t2b, 'ts tm'));
    };
  };
  // ---------------------------------------------------------------- Bt kurstaki: nell'intestino, recettori e pori
  // c.c3, c.q[4] = [titolo, sotto], c.t3a, c.t3b, c.t3c
  T.bt_intestino = function (c) {
    return function (p) {
      var o = X.cap(p, c.c3), s = '', i, x;
      for (i = 0; i < 4; i++) {
        x = 8 + i * 88;
        s += P4(i, H.numero(x + 14, 58, i + 1, 'fI') + txt(x + 40, 143, c.q[i][0], 'tb tm') + txt(x + 40, 154, c.q[i][1], 'ts tm'));
      }
      // 1: la tossina si lega ai recettori (due Y sulla membrana)
      s += rect(16, 100, 64, 9, 'fG o6 sN w1', 4) + X.recettore(34, 100, 0) + X.recettore(60, 100, 0) + ell(47, 72, 10, 5, 'fP') + arrow(47, 79, 47, 89, 'P');
      // 2: l'oligomero: quattro unità unite sopra la membrana
      s += rect(104, 100, 64, 9, 'fG o6 sN w1', 4) + X.recettore(112, 100, 0) + X.recettore(160, 100, 0) + circ(130, 82, 5, 'fP') + circ(140, 82, 5, 'fP') + circ(130, 92, 5, 'fP') + circ(140, 92, 5, 'fP');
      // 3: l'oligomero attraversa la membrana: il poro
      s += rect(192, 100, 24, 9, 'fG o6 sN w1', 4) + rect(228, 100, 28, 9, 'fG o6 sN w1', 4) + circ(222, 104.5, 7, 'fP') + circ(222, 104.5, 3, 'fW') + arrow(222, 72, 222, 91, 'P') +
        puntino(214, 120, 'fK', 2) + puntino(229, 125, 'fK', 2) + puntino(220, 131, 'fK', 2);
      // 4: la cellula intestinale non regge più
      s += rect(280, 100, 64, 9, 'fG o6 sN w1', 4) + ell(312, 122, 24, 10, 'fL4 sK w1 tratti') + croce(312, 122, 6) + ell(312, 76, 10, 5, 'fP o6');
      return o + g(p, s + txt(180, 178, c.t3a, 'ts tm') + txt(180, 190, c.t3b, 'ts tm') + txt(180, 202, c.t3c, 'ts tm'));
    };
  };
  // ---------------------------------------------------------------- Bt kurstaki: quando trattare
  // c.c4, c.w[3] = [titolo, riga, riga], c.t4a, c.t4b
  T.bt_quando = function (c) {
    return function (p) {
      var o = X.cap(p, c.c4), s = '', i;
      s += P3(0, H.fogliaTop(26, 100, 50, 'fL', -10) + H.bruco(70, 90, 3, 'fO', 1) + H.bruco(86, 108, 2, 'fO', 1) + ell(30, 118, 3, 4, 'fW sN w1') + ell(40, 120, 3, 4, 'fW sN w1'));
      s += P3(1, H.luna(172, 98, 11) + circ(150, 84, 1.3, 'fY') + circ(190, 76, 1.3, 'fY') + circ(196, 100, 1.3, 'fY') + H.termometro(138, 114, 0.35));
      s += P3(2, H.nuvola(300, 92, 1) + H.pioggia(302, 106, 3) + croce(302, 100, 14));
      for (i = 0; i < 3; i++) s += txt(62 + i * 118, 64, c.w[i][0], 'tb tm') + txt(62 + i * 118, 134, c.w[i][1], 'ts tm') + (c.w[i][2] ? txt(62 + i * 118, 146, c.w[i][2], 'ts tm') : '') + (c.w[i][3] ? txt(62 + i * 118, 158, c.w[i][3], 'ts tm') : '');
      return o + g(p, s + txt(180, 184, c.t4a, 'tb tm') + txt(180, 198, c.t4b, 'ts tm'));
    };
  };

  // ================================================================ COS-OGA (Ibisco, Ibisco Vit)
  var cosoga = {
    nome: 'Ibisco', comp: 'COS-OGA', formtxt: '12,5 g/L · liquido', altri: 'Ibisco Vit: solo vite', forma: 'SL',
    c1: 'COS-OGA: due tipi di frammenti di parete',
    chip: ['elicitore delle difese (catalogo)', 'COS = chitosano · OGA = pectina', 'preventivo · carenza 0 giorni', 'vite, cucurbitacee, solanacee, fragola'],
    s1: '12,5 g/L: l\'etichetta dà le dosi in L/ha',
    c2: 'COS e OGA: l\'allarme che la pianta riconosce',
    f1: 'parete del fungo: chitosano', f2: 'parete della pianta: pectina', cella: 'cellula della pianta',
    t2a: 'frammenti di parete = segnali d\'allarme', t2b: 'il produttore: COS e OGA riproducono l\'allarme', t2c: 'si legano ai recettori e avviano le difese',
    c3: 'dal segnale alle difese',
    r: [['proteine PR', 'soprattutto proteasi tipo subtilisina'], ['acido salicilico', 'geni attivi; jasmonato ed etilene invariati'], ['perossidasi', 'più attività (classe III)']],
    t3a: 'il segnale viaggia su e giù', t3b: 'non il prodotto (dice il produttore)', t3c: 'pomodoro in serra: studio 2016',
    c4: 'ripetere i trattamenti: effetto cumulativo',
    n4: 'difese attivate (schema)', t4a: 'effetto cumulativo', t4b: 'acido salicilico e', t4c: 'perossidasi crescono con', t4d: 'il numero di trattamenti',
    e1: 'pomodoro, 3 trattamenti (2020):', e2: 'stomi: conduttanza dimezzata', e3: 'peso fresco e secco invariato',
    u4: 'si usa prima della malattia, a ripetizione', u4b: 'vite: 2-4 interventi di fila (etichetta)',
    c5: 'sull\'etichetta (vite)', e5a: 'Ibisco Vit: 2-3 L/ha', e5b: 'in prevenzione · da BBCH 05 a BBCH 89', intervallo: '7-8 giorni', phi: '0 giorni', raccolta: 'grappolo',
    e5c: 'volumi medio-alti: si bagnano le due pagine', e5d: 'al mattino, con rugiada e stomi aperti', e5e: 'da solo, in miscela o in alternanza con lo zolfo',
    c6: 'limiti, studi in vigneto e resistenza', nmax: 8, n6: 'vite: al massimo 8 trattamenti l\'anno',
    chip6: ['vigneto siciliano: oidio ridotto del 15% e del 33%', 'varietà sensibili: dose massima e altri meccanismi', 'resistenza: «nessun rischio» lo scrive il produttore'],
    s6: 'catalogo: nessun codice FRAC'
  };
  scena('cos_oga', 'COS-OGA (Ibisco): frammenti di parete che avvisano la pianta; recettori di membrana; proteine PR, acido salicilico e perossidasi; effetto cumulativo con i trattamenti ripetuti; etichetta (vite), studio in vigneto e resistenza', [
    L.prodotto(cosoga), T.cosoga_frammenti(cosoga), T.cosoga_segnale(cosoga), T.cosoga_cumulo(cosoga), L.etichetta(cosoga), L.limiti(cosoga)]);

  // ================================================================ Pythium oligandrum ceppo M1 (Polyversum)
  var pyth = {
    nome: 'Polyversum', comp: 'Pythium oligandrum', formtxt: 'polvere bagnabile', altri: '17,5% · ceppo M1', forma: 'WP',
    c1: 'un oomicete del suolo: ceppo M1',
    chip: ['antagonista ed elicitore (catalogo)', 'micoparassita di più di 20 generi di funghi', 'isolato dal suolo (ceppo selvatico)', 'vite, cereali, fragola, orticole'],
    s1: 'oospore vive: almeno un milione per grammo',
    c2: 'micoparassita: avvolge e decompone', l1: 'fungo dannoso', l1b: 'Botrytis, Fusarium, altri', l2: 'Pythium oligandrum',
    t2a: 'penetra nei tessuti e decompone le cellule', t2b: 'si nutre del fungo e ne occupa lo spazio', t2c: 'colonizza suolo, tessuti e radici (etichetta)',
    c3: 'altri due modi: difese e crescita', d1: 'difese attivate', d1b: 'più di mille geni', d1c: 'nelle radici (legumi)', g1: 'più crescita', g1b: 'due legumi', g1c: 'studio 2023',
    t3a: 'induzione di resistenza e crescita (etichetta)', t3b: 'è uno studio sui legumi, non sulla vite',
    c4: 'il clima conta', k1: 'periodo asciutto', k1b: 'più gradi giorno, più efficacia', k2: 'pioggia e freddo', k2b: 'meno efficacia',
    t4a: 'otto prodotti biologici su vite, tre stagioni', t4b: 'studio 2023 sulla muffa grigia',
    c5: 'sull\'etichetta (vite)', e5a: 'Polyversum: 100-300 g/ha', e5b: '500-1000 L/ha · da BBCH 68 a BBCH 89', intervallo: '5-8 giorni', phi: '0 giorni', raccolta: 'grappolo',
    e5c: 'migliore protezione: 3-4 trattamenti da 80% di fiori aperti', e5d: 'al massimo 4 trattamenti · muffa grigia e marciume acido', e5e: 'infezione favorita: dose più alta e intervalli più brevi',
    c6: 'miscele e limiti', nmax: 4, n6: 'vite: al massimo 4 trattamenti',
    chip6: ['miscela entro 10 ore · Polyversum per ultimo', 'non con rame, folpet, fosfiti, bicarbonato (e altri)', 'altri prodotti: a 7-10 giorni di distanza'],
    s6: 'consigliato il coadiuvante Mago (etichetta)', s6b: 'catalogo: nessun codice FRAC'
  };
  scena('pythium_oligandrum', 'Pythium oligandrum (Polyversum): micoparassita che avvolge e decompone i funghi dannosi; attiva le difese e stimola la crescita; il clima cambia l\'efficacia; etichetta (vite), miscele e limiti', [
    L.prodotto(pyth), T.micoparassita(pyth), T.difese_crescita(pyth), T.clima(pyth), L.etichetta(pyth), L.limiti(pyth)]);

  // ================================================================ Trichoderma asperellum ICC 012 + T. gamsii ICC 080 (Remedier)
  var trico = {
    nome: 'Remedier', comp: 'due Trichoderma', formtxt: 'polvere bagnabile', altri: '2% + 2%', forma: 'WP',
    c1: 'due ceppi di Trichoderma antagonisti',
    chip: ['T. asperellum ICC 012 + T. gamsii ICC 080', 'almeno 3 x 10^7 UFC per grammo', 'antagonista preventivo · FRAC BM02', 'terreno, radici, ferite di potatura'],
    s1: 'carenza 3 giorni · da solo, altri a 10 giorni',
    c2: 'due armi: spazio ed enzimi', a1: 'occupano il posto', a1b: 'niente spazio né cibo', a2: 'enzimi', a2b: 'attaccano la parete del fungo',
    t2a: 'competizione ed enzimi (etichetta)', t2b: 'efficacia incostante: ceppo, pianta, ambiente (2026)',
    c3: 'terreno e radici',
    b: ['Rhizoctonia · Pythium', 'Sclerotinia · Verticillium', 'Phytophthora · Armillaria', 'Thielaviopsis · Sclerotium'],
    t3a: 'da trattare in prevenzione', t3b: 'frumento (2025): radici colonizzate al 100%', t3c: 'sul frumento conta la competizione più della resistenza indotta',
    c4: 'ferite di potatura: la prova di campo', f1: 'taglio di potatura', f1b: 'colonizzato prima del fungo', f2: 'recupero di Trichoderma', f2b: 'dalle piante trattate', f2c: 'nessun prodotto del tutto', f2d: 'efficace su tutto il legno',
    t4a: '250 g/hl sui tagli, entro la fine del pianto', t4b: 'se piove entro 6 ore si ripete · prova 2024: efficacia variabile',
    c5: 'sull\'etichetta (vite e altro)', e5a: 'Remedier: botrite e marciume acido 1 kg/ha', e5b: 'dalla fioritura alla pre-raccolta · 500-1000 L/ha', intervallo: '10-15 giorni', phi: '3 giorni', raccolta: 'grappolo',
    e5c: 'fino a 4 volte · tagli di potatura: 250 g/hl', e5d: 'armillaria: 2,5 kg/ha vicino alle radici, primavera e autunno', e5e: 'anche kiwi, pero, drupacee, nocciolo, carciofo, frumento',
    c6: 'preparazione e limiti', nmax: 4, n6: 'vite (botrite): fino a 4 volte',
    chip6: ['sospensione 24-36 ore prima · terreno almeno 10 °C', 'da solo: altri agrofarmaci a 10 giorni di distanza', 'efficacia variabile con ceppo, ambiente e anno'],
    s6: 'sotto l\'1% di sostanza organica: con concime fluido organico', s6b: 'suolo secco: leggera irrigazione'
  };
  scena('trichoderma', 'Trichoderma (Remedier): due ceppi che tolgono spazio e nutrienti ai funghi dannosi e li attaccano con enzimi; terreno e radici; ferite di potatura e prova di campo; etichetta, preparazione e limiti', [
    L.prodotto(trico), T.trico_armi(trico), T.trico_suolo(trico), T.trico_ferita(trico), L.etichetta(trico), L.limiti(trico)]);

  // ================================================================ Bacillus thuringiensis kurstaki ABTS-351 (Astrel WDG)
  var btk = {
    nome: 'Astrel WDG', comp: 'Bt kurstaki ABTS-351', formtxt: '54% · granuli', altri: '32.000 UI/mg', forma: 'WG',
    c1: 'Bacillus thuringiensis kurstaki in granuli',
    chip: ['insetticida biologico larvicida', 'agisce per ingestione (etichetta)', 'IRAC 11A', 'vite, olivo, agrumi, frutteto, orticole'],
    s1: 'carenza 2 giorni · lepidotteri: tignole, nottue, Plutella',
    c2: 'la larva deve mangiare la foglia trattata',
    b1: ['la larva mangia', 'la foglia trattata'], b2: ['si ferma', 'smette di nutrirsi'], b3: ['muore', 'in 24-72 ore'],
    t2a: 'agisce solo su chi lo mangia (etichetta)', t2b: 'con forte crescita: intervalli più brevi per coprire',
    c3: 'nell\'intestino: recettori e pori',
    q: [['si lega', 'ai recettori'], ['oligomero', 'unità unite'], ['poro', 'nella membrana'], ['la cellula', 'muore']],
    t3a: 'recettori: aminopeptidasi, fosfatasi alcaline,', t3b: 'caderine, trasportatori ABC (rassegna 2025)', t3c: 'ogni ceppo è efficace su pochi lepidotteri',
    c4: 'quando trattare', w: [['prime larve', 'alla comparsa,', 'mangiano di più'], ['di sera', 'ore più fresche', ''], ['asciutto', 'non se piove', 'entro 6 ore']],
    t4a: 'ripetere fino al termine della schiusura delle uova', t4b: 'volumi medio-alti e gocce fini (etichetta)',
    c5: 'sull\'etichetta (vite)', e5a: 'Astrel WDG: 50-100 g/hl', e5b: '500-1000 g/ha · tignoletta, tignola, Eulia', intervallo: '7 giorni', phi: '2 giorni', raccolta: 'grappolo',
    e5c: 'al massimo 8 trattamenti: 1-4 per generazione', e5d: 'vegetazione asciutta · gocce fini · meglio di sera', e5e: 'non con calce e poltiglia bordolese (alcalini)',
    c6: 'limiti e resistenza', nmax: 8, n6: 'vite: al massimo 8 trattamenti, 1-4 per generazione',
    chip6: ['IRAC 11A · resistenza: mutazioni dei recettori', 'molti lepidotteri resistenti ai ceppi commerciali (2023)', 'ogni ceppo colpisce un gruppo ristretto di lepidotteri'],
    s6: 'carenza 2 giorni anche sugli ortaggi freschi'
  };
  scena('bt_kurstaki', 'Bt kurstaki (Astrel WDG): la larva mangia la foglia trattata; la tossina si lega ai recettori dell\'intestino, forma un oligomero e un poro; quando trattare; etichetta (vite), limiti e resistenza', [
    L.prodotto(btk), T.bt_ingestione(btk), T.bt_intestino(btk), T.bt_quando(btk), L.etichetta(btk), L.limiti(btk)]);

  Object.keys(X).forEach(function (k) { H['principi_' + k] = X[k]; });
  H.principi_L = L; H.principi_T = T; H.principi_scena = scena;
})(typeof window !== 'undefined' ? window : this);
