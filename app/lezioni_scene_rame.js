/* Schemi animati sul rame, sale per sale e prodotto per prodotto: si aggiungono alle scene di app/lezioni_scene.js (stesse regole:
   viewBox 360 x 220, passi con data-p: «2» solo il passo 2, «2-4» dal 2 al 4, «3-» dal 3 in poi). I testi delle lezioni sono in
   configs/lezioni_rame.yaml.
   Colori dei sali (classi fC1...fC4 e sC1...sC4 in app/lezioni.css): 1 idrossido, 2 ossicloruro, 3 solfato tribasico,
   4 solfato di rame della poltiglia bordolese, 5 calce (bianca); fCu è l'ione rame. Sono i colori del disegno: servono a
   riconoscere il sale da un passo all'altro, non sono i colori reali dei prodotti. */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, gm = H.gm, arrow = H.arrow, svg = H.svg;
  var spora = H.spora, croce = H.croce, goccia = H.goccia, ingranaggio = H.ingranaggio;
  var N = function (v) { return Math.round(v * 10) / 10; };
  var R = {};

  // ---------------------------------------------------------------- pezzi del rame
  // ione rame: pallino con il più; s = scala
  R.ione = function (x, y, s) {
    s = s || 1;
    return at(x, y, circ(0, 0, N(4.4 * s), 'fCu') + line(N(-2.2 * s), 0, N(2.2 * s), 0, 'sW w1') + line(0, N(-2.2 * s), 0, N(2.2 * s), 'sW w1'));
  };
  // grano di sale: k = 1 idrossido, 2 ossicloruro, 3 tribasico, 4 solfato della poltiglia, 5 calce
  R.cl = function (k) { return k === 5 ? 'fW sN w1' : 'fC' + k; };
  R.grano = function (x, y, k, r) { return circ(x, y, r || 2.4, k === 5 ? 'fW sN wf' : 'fC' + k); };
  // n grani sparsi in un cerchio (angolo aureo, sempre uguali): kk = i sali, a turno
  R.nuvola = function (cx, cy, rr, n, kk, r) {
    var s = '', i, a, d;
    for (i = 0; i < n; i++) {
      a = i * 2.39996; d = rr * Math.sqrt((i + 0.5) / n);
      s += R.grano(N(cx + d * Math.cos(a)), N(cy + d * Math.sin(a)), kk[i % kk.length], r);
    }
    return s;
  };
  // grani in fila sulla foglia, da x0 a x1, appoggiati a y con qualche altezza diversa
  R.velo = function (x0, x1, y, n, kk, r) {
    var s = '', i;
    for (i = 0; i < n; i++) s += R.grano(N(x0 + (x1 - x0) * (i + 0.5) / n), N(y - ((i * 5) % 3) * 2.2 - 1.6), kk[i % kk.length], r);
    return s;
  };
  // pochi grani grossi, a macchie (particelle grosse: copertura a chiazze)
  R.grossi = function (xs, y, kk, r) {
    return xs.map(function (x, i) { return R.grano(x, y - r + 1, kk[i % kk.length], r); }).join('');
  };
  R.foglia = function (x0, x1) { return rect(x0, 150, x1 - x0, 26, 'fL', 12) + rect(x0, 150, x1 - x0, 4, 'fL2', 2); };
  // flacone (sospensione, SC): fascia del colore del sale, divisa in due se i sali sono due
  R.flacone = function (x, y, k, k2) {
    return at(x, y, rect(-15, -14, 30, 40, 'fW sN w1', 5) + rect(-6, -24, 12, 11, 'fW sN w1', 2) + rect(-7, -28, 14, 6, 'fN', 2) +
      (k2 ? rect(-14, -2, 14, 14, R.cl(k)) + rect(0, -2, 14, 14, R.cl(k2)) : rect(-14, -2, 28, 14, R.cl(k))) + line(-9, 19, 9, 19, 'sN w1') + line(-9, 23, 5, 23, 'sN w1'));
  };
  // sacchetto (granuli idrodispersibili, WG), con qualche granulo davanti
  R.sacco = function (x, y, k, k2) {
    return at(x, y, path('M-17,-24 L17,-24 L19,26 L-19,26 Z', 'fW sN w1') + rect(-17, -27, 34, 6, 'fN', 2) +
      (k2 ? rect(-18, -4, 18, 14, R.cl(k)) + rect(0, -4, 18, 14, R.cl(k2)) : rect(-18, -4, 36, 14, R.cl(k))) + line(-10, 18, 10, 18, 'sN w1') +
      R.grano(-27, 29, k, 2.6) + R.grano(-21, 32, k2 || k, 2.6) + R.grano(25, 31, k, 2.6) + R.grano(30, 28, k2 || k, 2.6));
  };
  // grafico del rilascio: assi e curve (v = veloce, medio, lento; k = colore; tratti = linea tratteggiata)
  var CURVA = {
    veloce: 'M50,170 C56,70 80,48 112,92 C140,130 200,160 322,168',
    medio: 'M50,170 C70,108 112,84 172,98 C232,112 272,140 322,152',
    lento: 'M50,170 C112,168 150,122 212,110 C262,102 300,106 322,110',
    somma: 'M50,170 C60,66 92,56 132,88 C172,118 232,98 322,102'
  };
  R.grafico = function (curve) {
    var s = line(50, 172, 330, 172, 'sN w1') + line(50, 172, 50, 34, 'sN w1') + txt(330, 186, 'tempo', 'ts te') + txt(58, 42, 'ioni rame liberati', 'ts');
    curve.forEach(function (c) {
      s += path(CURVA[c.v], (c.s || 'sC' + c.k) + ' w3 nf' + (c.tratti ? ' tratti' : '')) + txt(c.x, c.y, c.t, 'ts' + (c.m ? ' tm' : ''));
    });
    return s;
  };
  // la rugiada sul velo: una goccia a cupola sulla foglia
  R.cupola = function () { return path('M100,150 C104,96 256,96 260,150 Z', 'fP o3') + path('M100,150 C104,96 256,96 260,150', 'sP w1 nf'); };
  // dove stanno gli ioni intorno alla spora (x, y), in ordine di arrivo
  var POS = [[150, 134], [206, 128], [163, 142], [214, 141], [178, 118], [190, 146], [135, 142], [225, 132], [160, 123], [200, 116], [145, 125], [232, 142]];
  R.ioni = function (p, n) {
    var s = '', i;
    for (i = 0; i < n && i < POS.length; i++) s += gm(p, p, 0, -10, R.ione(POS[i][0], POS[i][1] + 10));
    return s;
  };
  R.cap = function (p, t) { return g(p, txt(180, 20, t, 'tb tm')); };

  // ---------------------------------------------------------------- scena di un prodotto o di un sale (6 passi uguali per tutti)
  // 1 nel prodotto, 2 quanto in fretta e per quanto tempo rilascia, 3 le particelle sulla foglia, 4 la spora incontra gli ioni,
  // 5 come si legge in etichetta (intervalli e carenza), 6 limiti e miscele
  function scenaSale(nome, cfg) {
    return function () {
      var kk = cfg.sali, o = '', i;
      // 1: il prodotto e le particelle ingrandite
      o += R.cap('1', cfg.c1);
      o += g('1', (cfg.forma === 'WG' ? R.sacco(66, 96, kk[0], kk[1]) : R.flacone(66, 96, kk[0], kk[1])) + txt(66, 144, cfg.nome, 'tb tm') +
        txt(66, 157, cfg.cu, 'ts tm') + txt(66, 169, cfg.forma === 'WG' ? 'granuli (WG)' : 'sospensione (SC)', 'ts tm') +
        arrow(108, 98, 186, 98, 'N') + circ(252, 98, 56, 'fW sN w2') + R.nuvola(252, 98, 44, 24, kk, 4.2) + txt(252, 36, 'ingrandito', 'ts tm') +
        cfg.legenda.map(function (l, j) { return circ(206, 172 + j * 13, 4, R.cl(l[0])) + txt(215, 175.5 + j * 13, l[1], 'ts'); }).join(''));
      // 2: rilascio nel tempo
      o += R.cap('2', cfg.c2);
      o += g('2', R.grafico(cfg.curve) + (cfg.extra2 || ''));
      // 3: le particelle sulla foglia, grosse e fini
      o += R.cap('3', cfg.c3);
      var gocce = '';
      [50, 100, 150, 230, 280, 320].forEach(function (x, j) { gocce += at(x, 62 + (j % 2) * 14, '<g class="cade" style="animation-delay:' + N(j * 0.3) + 's">' + goccia(0, 0) + '</g>'); });
      o += g('3', (cfg.ore ? '' : gocce) + R.foglia(20, 175) + R.foglia(185, 340) + (cfg.ore ? R.velo(26, 170, 150, 32, kk, 2.2) + H.luna(60, 96, 11) + txt(60, 124, 'ore fresche', 'ts tm') + H.sole(300, 96, 10) + txt(300, 128, 'ore calde', 'ts tm') : R.grossi(cfg.grosse, 150, kk, 5.4)) + R.velo(190, 336, 150, 34, kk, 2.2) +
        txt(97, 197, cfg.s3a, 'ts tm') + txt(262, 197, cfg.s3b, 'ts tm') + (cfg.s3c ? txt(262, 209, cfg.s3c, 'ts tm') : '') + line(180, 120, 180, 190, 'sN w1 tratti'));
      // 4: la spora incontra gli ioni
      o += R.cap('4', cfg.c4);
      o += g('4', R.foglia(20, 340) + R.velo(28, 332, 150, 38, cfg.deposito || kk, 2.4) + R.cupola() + ell(180, 132, 14, 10, 'fS') + path('M193,134 q6,3 9,-1', 'sS w2 nf') + (cfg.extra4 || '') +
        croce(180, 132, 9) + txt(180, 98, cfg.s4, 'tb tm') + txt(270, 116, 'rugiada', 'ts') + R.ione(262, 132) + txt(271, 135.5, 'ioni rame', 'ts') + txt(180, 197, cfg.t4, 'ts tm') + (cfg.t4b ? txt(180, 209, cfg.t4b, 'ts tm') : ''));
      o += R.ioni('4', cfg.n4);
      // 5: l'etichetta: intervalli e carenza
      o += R.cap('5', cfg.c5);
      var tick = '';
      [60, 120, 180, 240].forEach(function (x) { tick += line(x, 112, x, 124, 'sN w2') + goccia(x, 98, 'fP'); });
      o += g('5', txt(180, 42, cfg.e5a, 'tb tm') + txt(180, 56, cfg.e5b, 'ts tm') + line(30, 118, 336, 118, 'sN w2') + tick +
        txt(90, 88, 'ogni ' + cfg.intervallo, 'ts tm') + line(70, 98, 110, 98, 'sN w1') +
        path('M240,134 v8 h90 v-8', 'sK w2 nf') + txt(285, 158, 'carenza: ' + cfg.phi, 'tb tm') + H.grappolo(330, 104, 1.1, 'fS') + txt(330, 84, 'raccolta', 'ts tm') +
        txt(180, 190, cfg.e5c || '', 'ts tm'));
      // 6: limiti e miscele
      o += R.cap('6', cfg.c6);
      var anni = '';
      for (i = 0; i < 7; i++) anni += rect(70 + i * 32, 152, 28, 22, 'fCu o6', 3) + txt(84 + i * 32, 167, '4', 'tn tm tb');
      o += g('6', R.flacone(66, 70, kk[0], kk[1]) + txt(100, 74, '+', 'tb tm') +
        at(134, 70, rect(-15, -14, 30, 40, 'fW sN w1', 5) + rect(-6, -24, 12, 11, 'fW sN w1', 2) + rect(-7, -28, 14, 6, 'fN', 2) + rect(-14, -2, 28, 14, 'fO')) +
        txt(134, 112, 'alcalino', 'ts tm') + croce(100, 70, 15) + txt(100, 128, 'non si mescolano', 'tb tm') +
        cfg.chip.map(function (t, j) { return rect(190, 38 + j * 26, 160, 18, 'fW sN w1', 9) + txt(270, 50 + j * 26, t, 'ts tm'); }).join('') +
        txt(180, 146, 'rame di tutti i prodotti insieme', 'ts tm') + anni + txt(180, 192, '28 kg/ha in 7 anni, media 4 kg/ha all\'anno', 'tb tm'));
      return svg(o, S[nome].etichetta);
    };
  }

  // ================================================================ airone: idrossido + ossicloruro
  S.rame_airone = {
    passi: 6, etichetta: 'Airone e Grifon: due sali di rame, idrossido (pronto) e ossicloruro (duraturo); particelle finissime; la rugiada libera gli ioni che colpiscono la spora; calendario e limiti di etichetta',
    svg: scenaSale('rame_airone', {
      sali: [1, 2], forma: 'SC', nome: 'Airone Liquido', cu: 'rame metallo 20%',
      legenda: [[1, 'idrossido 10%'], [2, 'ossicloruro 10%']],
      c1: 'nel flacone: due sali di rame',
      c2: 'perché due sali: l\'idea del produttore',
      curve: [{ v: 'veloce', k: 1, t: 'idrossido: subito', x: 112, y: 62 }, { v: 'lento', k: 2, t: 'ossicloruro: a lungo', x: 212, y: 134 },
        { v: 'somma', s: 'sO', tratti: true, t: 'insieme: pronta e persistente', x: 140, y: 82 }],
      c3: 'particelle fini: un velo uniforme',
      grosse: [34, 62, 120, 150], s3a: 'particelle grosse: a macchie', s3b: 'particelle fini: velo uniforme', s3c: '(1,8 µm, dichiarato)',
      c4: 'con la rugiada gli ioni colpiscono la spora',
      s4: 'colpita in molti punti', n4: 9, t4: 'ioni subito dall\'idrossido, poi piano dall\'ossicloruro',
      c5: 'sull\'etichetta (vite)',
      e5a: 'Airone Liquido 2-3 L/ha, in modo preventivo', e5b: 'fino a 4 L/ha con forte pressione o molta pioggia',
      intervallo: '7-8 giorni', phi: '20 giorni', e5c: 'Airone Più: 1,7-2,7 kg/ha ogni 7-10 giorni',
      c6: 'limiti e miscele',
      chip: ['no formulati alcalini, no Thiram', 'in miscela: carenza più lunga', 'dose: solo quella di etichetta']
    })
  };

  // ================================================================ ossicloruro
  S.rame_ossicloruro = {
    passi: 6, etichetta: 'Rame ossicloruro: sale poco solubile in granuli o polvere; le fonti non concordano sulla durata; sulla foglia libera ioni; occhio di pavone dell\'olivo; calendario e limiti',
    svg: scenaSale('rame_ossicloruro', {
      sali: [2], forma: 'WG', nome: 'Cuproram 35 WG', cu: 'rame metallo 35%',
      legenda: [[2, 'ossicloruro 3Cu(OH)₂·CuCl₂']],
      c1: 'nel prodotto: ossicloruro di rame',
      c2: 'quanto dura? le fonti non concordano',
      curve: [{ v: 'medio', k: 2, s: 'sC2', tratti: true, t: 'rassegna: stabile ma breve', x: 190, y: 134 }, { v: 'lento', k: 2, t: 'produttore: a lungo nel tempo', x: 190, y: 96 }],
      c3: 'granuli o polvere',
      grosse: [34, 62, 120, 150], s3a: 'polvere bagnabile (WP)', s3b: 'granuli (WG): particelle fini', s3c: 'adesione e copertura: dichiarate',
      c4: 'olivo: occhio di pavone',
      s4: 'si inizia presto e si ripete', n4: 5, t4: 'nelle foglie infette il rame entra dalle aperture del fungo', t4b: 'e può far cadere le foglie',
      c5: 'sull\'etichetta (vite)',
      e5a: 'Cuproram 1,7-1,9 kg/ha, in modo preventivo', e5b: 'dose alta con forte pressione e molta pioggia',
      intervallo: '7-8 giorni', phi: '21 giorni', e5c: 'Iperion: 2 kg/ha ogni 7-10 giorni, fino a 2,5 kg/ha',
      c6: 'limiti e miscele',
      chip: ['no formulati alcalini', 'in miscela: carenza più lunga', 'utili: l\'EFSA ha chiesto altri dati']
    })
  };

  // ================================================================ idrossido
  S.rame_idrossido = {
    passi: 6, etichetta: 'Rame idrossido: rilascio rapido, granuli fluid bed, ioni subito sulla spora, da ripetere; cultivar non cuprosensibili e ore fresche',
    svg: scenaSale('rame_idrossido', {
      sali: [1], forma: 'WG', nome: 'Assoram Elite', cu: 'rame metallo 20%',
      legenda: [[1, 'idrossido Cu(OH)₂']],
      c1: 'nel prodotto: idrossido di rame',
      c2: 'rilascio rapido: pronto ma breve',
      curve: [{ v: 'veloce', k: 1, t: 'pronto, ma breve', x: 112, y: 62 }],
      extra2: txt(196, 116, 'rischio: danni alla foglia', 'ts') + txt(196, 128, '(fitotossicità, rassegna)', 'ts'),
      c3: 'granuli «fluid bed»',
      grosse: [34, 62, 120, 150], s3a: 'particelle grosse: a macchie', s3b: 'granuli fini: più adesività', s3c: 'meno rame per dose: dichiarato',
      c4: 'la rugiada libera subito gli ioni',
      s4: 'colpita in molti punti', n4: 11, t4: 'rilascio rapido: rame subito, ma il velo si esaurisce prima',
      c5: 'sull\'etichetta (vite)',
      e5a: 'Assoram 2-2,8 kg/ha, in modo preventivo', e5b: 'dose alta con forte pressione e molta pioggia',
      intervallo: '7-8 giorni', phi: '21 giorni', e5c: 'melo, colpo di fuoco: solo cultivar non cuprosensibili',
      c6: 'limiti e miscele',
      chip: ['trattare nelle ore più fresche', 'no antiparassitari alcalini', 'utili: l\'EFSA ha chiesto altri dati']
    })
  };

  // ================================================================ solfato tribasico (con lo zoxamide di Electis)
  S.rame_tribasico = {
    passi: 6, etichetta: 'Rame solfato tribasico: Basiram liquido, Hattrick in microgranuli, Electis con lo zoxamide che blocca la beta-tubulina degli oomiceti; calendario e limiti',
    svg: scenaSale('rame_tribasico', {
      sali: [3], forma: 'SC', nome: 'Basiram Elite', cu: 'rame metallo 12%',
      legenda: [[3, 'solfato tribasico']],
      c1: 'nel prodotto: solfato tribasico di rame',
      c2: 'velocità e durata: dichiarazioni del produttore',
      curve: [{ v: 'medio', k: 3, t: 'equilibrio tra velocità e durata', x: 180, y: 124 }],
      c3: 'liquido o microgranuli',
      grosse: [34, 62, 120, 150], s3a: 'particelle grosse: a macchie', s3b: 'Basiram (SC) e Hattrick (WG)', s3c: 'copertura e adesività: dichiarate',
      c4: 'Electis: rame più zoxamide',
      s4: 'rame e zoxamide insieme', n4: 7, t4: 'rame: molti punti; zoxamide: la tubulina degli oomiceti',
      extra4: path('M168,128 q-12,-2 -22,-12', 'sS w2 nf') + croce(142, 113, 6) + txt(26, 104, 'zoxamide blocca', 'ts') + txt(26, 116, 'la tubulina', 'ts'),
      c5: 'sull\'etichetta (vite)',
      e5a: 'Hattrick 1,4-1,8 kg/ha, in modo preventivo', e5b: 'Electis ogni 8-12 giorni, carenza 28 giorni',
      intervallo: '7-8 giorni', phi: '21 giorni', e5c: 'Electis: non più di 3 trattamenti all\'anno, mai in fioritura',
      c6: 'limiti e miscele',
      chip: ['no antiparassitari alcalini', 'zoxamide: poche volte, alterna', 'utili: l\'EFSA ha chiesto altri dati']
    })
  };

  // ================================================================ poltiglia bordolese
  S.rame_bordolese = {
    passi: 6, etichetta: 'Poltiglia bordolese: solfato di rame e calce, la calce frena il rame libero; granuli Bussola; rilascio graduale; calendario e limiti',
    svg: scenaSale('rame_bordolese', {
      sali: [4, 5], forma: 'WG', nome: 'Bussola WG BLU', cu: 'rame metallo 20%',
      legenda: [[4, 'solfato di rame'], [5, 'calce spenta']],
      c1: 'nel prodotto: solfato di rame e calce',
      c2: 'la calce frena il rame libero',
      curve: [{ v: 'lento', k: 4, t: 'rilascio graduale (produttore)', x: 190, y: 96 }],
      extra2: txt(190, 138, 'calce: meno rame libero subito', 'ts') + txt(190, 150, 'e un velo più stabile (rassegna)', 'ts'),
      c3: 'granuli e foglia',
      ore: true, s3a: 'altri rameici: ore fresche', s3b: 'Bussola: anche ore calde', s3c: 'dichiarazione del produttore',
      c4: 'rilascio graduale degli ioni',
      s4: 'rame anche nei giorni dopo', n4: 4, t4: 'la calce abbassa il rame libero subito disponibile',
      deposito: [4, 5, 4, 4],
      c5: 'sull\'etichetta (vite)',
      e5a: 'Bussola 3,5-5 kg/ha, in modo preventivo', e5b: 'dose alta su varietà sensibili e tendoni, massimo 5 kg/ha',
      intervallo: '7 giorni', phi: '21 giorni', e5c: 'pomodoro e melanzana: 400-600 g/hl, carenza 3 giorni',
      c6: 'limiti, bio e miscele',
      chip: ['no alcalini, no Thiram', 'bio: scheda Gowan (reg. 17642)', 'utili: rischio basso (EFSA)']
    })
  };

  // ================================================================ i quattro sali a confronto
  S.rame_sali = {
    passi: 6, etichetta: 'Il rame che agisce è l\'ione Cu2+; quattro sali (idrossido, ossicloruro, tribasico, poltiglia); sciolto subito o poco a poco; rilascio rapido o lento; la poltiglia con la calce; come si legge l\'etichetta',
    svg: function () {
      var o = '', i;
      // 1: il sale e l'ione
      o += R.cap('1', 'il rame che agisce è un ione');
      o += g('1', circ(78, 104, 24, 'fC2') + R.nuvola(78, 104, 18, 9, [2, 1], 2.6) + txt(78, 148, 'sale di rame', 'tb tm') + txt(78, 161, 'polvere finissima', 'ts tm') +
        arrow(112, 104, 176, 104, 'N') + txt(144, 94, 'con acqua', 'ts tm') +
        at(250, 104, '<g transform="scale(3.4)">' + goccia(0, 0, 'fP o6') + '</g>') + R.ione(250, 112, 2.4) +
        txt(250, 154, 'ione rame Cu²⁺', 'tb tm') + txt(250, 167, 'è lui che colpisce il fungo', 'ts tm') + txt(180, 196, 'il sale resta sulla foglia e libera gli ioni a poco a poco', 'ts tm'));
      // 2: quattro sali
      var sali = [[1, 'idrossido', ['Assoram']], [2, 'ossicloruro', ['Cuproram', 'Iperion']], [3, 'tribasico', ['Basiram', 'Hattrick', 'Electis']], [4, 'poltiglia', ['Bussola']]], q = '';
      o += R.cap('2', 'quattro sali nei prodotti');
      sali.forEach(function (s, j) {
        var x = 52 + j * 85;
        q += R.flacone(x, 76, s[0]) + txt(x, 120, s[1], 'tb tm') + s[2].map(function (n, m) { return txt(x, 134 + m * 12, n, 'ts tm'); }).join('');
      });
      o += g('2', q + path('M52,176 v8 h85 v-8', 'sO w2 nf') + txt(94, 198, 'Airone = idrossido + ossicloruro', 'ts tm'));
      // 3: sciolto o poco a poco
      var vetro = function (x) { return rect(x, 62, 100, 98, 'fW sN w2', 10) + rect(x + 2, 82, 96, 76, 'fP o3', 8); };
      var ioniV = '';
      [[18, 98], [34, 112], [52, 94], [70, 108], [84, 98], [26, 128], [46, 134], [64, 126], [82, 138], [92, 120], [14, 114], [60, 148]].forEach(function (p) { ioniV += R.ione(46 + p[0], p[1] + 2); });
      o += R.cap('3', 'sciolto subito o poco a poco');
      o += g('3', vetro(46) + ioniV + txt(96, 178, 'solfato di rame semplice', 'tb tm') + txt(96, 191, 'si scioglie: molto rame subito', 'ts tm') +
        vetro(214) + R.nuvola(264, 146, 13, 8, [2, 1], 3) + R.ione(244, 118) + R.ione(280, 126) + R.ione(262, 104) +
        txt(264, 178, 'ossicloruro, idrossido', 'tb tm') + txt(264, 191, 'insolubili: velo e ioni nel tempo', 'ts tm'));
      // 4: pronto o duraturo
      o += R.cap('4', 'pronto o duraturo: dipende');
      o += g('4', R.grafico([{ v: 'veloce', k: 1, t: 'rapido: pronto ma breve', x: 112, y: 62 }, { v: 'lento', k: 2, t: 'lento: lungo, ma dilavabile', x: 196, y: 134 }]) +
        H.nuvola(290, 56, 0.8, 'fG') + H.pioggia(290, 70, 3) + txt(290, 98, 'pioggia lunga', 'ts tm'));
      // 5: la poltiglia
      o += R.cap('5', 'la poltiglia: solfato di rame e calce');
      o += g('5', R.nuvola(58, 104, 18, 9, [4], 3.4) + txt(58, 138, 'solfato di rame', 'ts tm') + txt(100, 108, '+', 'tb tm') + R.nuvola(140, 104, 18, 9, [5], 3.4) + txt(140, 138, 'calce', 'ts tm') +
        arrow(172, 104, 214, 104, 'N') + txt(278, 88, 'poltiglia bordolese', 'tb tm') + R.foglia(214, 344) + R.velo(220, 338, 150, 16, [4, 5], 2.6) +
        txt(180, 192, 'la calce abbassa il rame libero subito disponibile', 'ts tm') + txt(180, 206, 'il solfato di calcio aiuta il velo ad attaccarsi', 'ts tm'));
      // 6: l'etichetta
      o += R.cap('6', 'come si legge l\'etichetta');
      o += g('6', rect(30, 34, 300, 74, 'fW sN w2', 12) + txt(46, 56, 'Airone Liquido: rame metallo 20% (272 g/L)', 'tb') + txt(46, 74, 'sale: idrossido + ossicloruro', 'ts') +
        txt(46, 92, 'formulazione: SC liquido, WG granuli, WP polvere', 'ts') +
        txt(180, 132, 'dose × rame = rame per ettaro', 'tb tm') + txt(180, 150, 'Airone Liquido: 2 L/ha × 272 g/L = 544 g', 'ts tm') +
        txt(180, 164, 'Hattrick 30 WG: 1,4 kg/ha × 300 g/kg = 420 g', 'ts tm') + txt(180, 192, 'il limite conta il rame di tutti i prodotti: 28 kg/ha in 7 anni', 'ts tm'));
      return svg(o, S.rame_sali.etichetta);
    }
  };

  // ================================================================ cosa fa il rame al fungo e al batterio
  S.rame_cellula = {
    passi: 6, etichetta: 'Dal velo di rame sulla foglia all\'ione che entra nella cellula: barriera fisica, rilascio con l\'acqua, ingresso con i trasportatori, tanti bersagli insieme, allerta della pianta, trattamenti preventivi e ripetuti',
    svg: function () {
      var o = '', deposito = R.velo(28, 332, 150, 38, [2, 1], 2.4), ferma = '';
      // 1: il velo separa
      o += R.cap('1', 'il velo separa la foglia da spore e batteri');
      o += g('1', R.foglia(20, 340) + deposito + '<g class="deriva">' + spora(80, 70) + '</g><g class="deriva d2">' + spora(276, 62) + '</g>' + spora(180, 112) + croce(180, 112, 9) +
        txt(180, 92, 'barriera fisica', 'tb tm') + txt(180, 197, 'prima ancora di liberare rame, il velo ferma chi arriva', 'ts tm'));
      // 2: gli ioni escono con l'acqua
      o += R.cap('2', 'gli ioni escono con l\'acqua');
      o += g('2', R.foglia(20, 340) + deposito + R.cupola() + txt(180, 98, 'rugiada o pioggia', 'tb tm') + R.ioni('2', 9) +
        txt(300, 70, 'acidi deboli', 'ts tm') + txt(300, 82, 'di piante e microbi', 'ts tm') + arrow(300, 90, 262, 140, 'O') + txt(64, 70, 'accelerano il rilascio:', 'ts tm') + txt(64, 82, 'se ne esce troppo', 'ts tm') +
        txt(64, 94, 'si danneggia la foglia', 'ts tm') + txt(180, 197, 'Cu²⁺ liberato nella goccia', 'ts tm'));
      // 3: l'ione entra
      o += R.cap('3', 'l\'ione entra con i trasportatori');
      o += g('3', ell(222, 116, 92, 60, 'fS o3') + ell(222, 116, 92, 60, 'nf sS w3') + rect(124, 104, 12, 26, 'fW sS w2', 3) + txt(88, 96, 'trasportatore', 'ts tm') +
        R.ione(60, 58) + path('M70,61 L156,72', 'sK w2 nf') + croce(161, 73, 6) + txt(84, 42, 'da solo non passa', 'ts tm') + txt(222, 188, 'cellula del fungo', 'ts tm') +
        gm('3', 3, 100, 0, R.ione(60, 117)) + txt(176, 138, 'ridotto a Cu⁺', 'ts tm') + txt(250, 110, 'dentro il rame', 'ts tm') + txt(250, 122, 'è tossico', 'ts tm'));
      // 4: tanti bersagli
      o += R.cap('4', 'tanti bersagli insieme: multisito (FRAC M01)');
      o += g('4', ell(180, 120, 150, 70, 'fS o3') + ell(180, 120, 150, 70, 'nf sS w3') +
        ingranaggio(100, 104, 11, 'fG') + croce(100, 104, 9) + txt(100, 132, 'enzimi', 'tb tm') + txt(100, 144, 'rame al posto del ferro', 'ts tm') +
        path('M158,92 q8,-12 16,0 t16,0 t16,0', 'sI w2 nf') + croce(190, 92, 6) + txt(190, 118, 'DNA', 'tb tm') +
        circ(266, 106, 10, 'fK') + line(266, 90, 266, 94, 'sK w2') + line(266, 118, 266, 122, 'sK w2') + line(250, 106, 254, 106, 'sK w2') + line(278, 106, 282, 106, 'sK w2') +
        txt(266, 138, 'radicali', 'tb tm') + txt(266, 150, 'dell\'ossigeno', 'ts tm') +
        txt(180, 168, 'membrana e proteine danneggiate', 'ts tm') + txt(180, 180, 'nel fungo cala l\'ergosterolo', 'ts tm') + R.ione(140, 128) + R.ione(212, 142) + R.ione(168, 146));
      // 5: la pianta si accorge
      o += R.cap('5', 'anche la pianta si mette in allerta');
      o += g('5', R.foglia(20, 250) + R.velo(28, 242, 150, 20, [2, 1], 2.4) + R.ione(110, 126) + arrow(124, 126, 250, 126, 'O') + txt(186, 112, 'segnale: meno di 10 nM', 'ts tm') +
        H.pianta(300, 160, 1.6) + circ(300, 118, 30, 'glow') + path('M300,82 L314,86 V98 C314,108 308,112 300,118 C292,112 286,108 286,98 V86 Z', 'fP sN w1') +
        txt(300, 70, 'difese attive', 'tb tm') + txt(180, 197, 'studiato su Arabidopsis e patata contro Phytophthora infestans', 'ts tm'));
      // 6: preventivo e da ripetere
      o += R.cap('6', 'preventivo, da ripetere');
      var tick = '';
      [60, 130, 200, 270].forEach(function (x) { tick += line(x, 62, x, 74, 'sN w2') + goccia(x, 46, 'fP'); });
      o += g('6', line(30, 68, 336, 68, 'sN w2') + tick + txt(180, 92, 'si inizia presto e si ripete (prova sull\'olivo)', 'tb tm') +
        R.foglia(20, 340) + R.velo(28, 332, 150, 38, [2, 1], 2.4) + spora(120, 126) + croce(120, 126, 8) + txt(120, 112, 'prima dell\'ingresso', 'ts tm') +
        txt(250, 112, 'il rame lavora fuori:', 'ts tm') + txt(250, 124, 'etichetta: preventivo', 'ts tm') + txt(180, 197, 'ma esistono ceppi tolleranti al rame', 'ts tm'));
      return svg(o, S.rame_cellula.etichetta);
    }
  };

  Object.keys(R).forEach(function (k) { H['rame_' + k] = R[k]; });
})(typeof window !== 'undefined' ? window : this);
