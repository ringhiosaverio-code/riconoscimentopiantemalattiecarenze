/* Schemi animati sulle malattie delle piante: si aggiungono alle scene di app/lezioni_scene.js (stesse regole: viewBox 360 x 220,
   passi con data-p). I testi delle lezioni sono in configs/lezioni_malattie.yaml. */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, gm = H.gm, arrow = H.arrow, svg = H.svg;
  var spora = H.spora, goccia = H.goccia, croce = H.croce, spunta = H.spunta, fogliaTop = H.fogliaTop, fogliaSezione = H.fogliaSezione, afide = H.afide;

  // ================================================================ fungo, batterio o virus
  S.agente = {
    passi: 5, etichetta: 'Funghi, batteri e virus si riconoscono da ciò che si vede: muffe, polveri e pustole per i funghi; macchie angolose, cancri e rogne per i batteri; mosaico e deformazioni, senza muffa, per i virus',
    svg: function () {
      var batterio = function (px, py, r) { return at(px, py, '<g transform="rotate(' + (r || 0) + ')">' + rect(-8, -3.5, 16, 7, 'fO', 3.5) + line(8, 0, 13, -3, 'sN w1') + line(-8, 0, -13, 3, 'sN w1') + '</g>'); };
      var virus = function (px, py) { return at(px, py, circ(0, 0, 4.4, 'fK') + line(0, -4.4, 0, -7, 'sK w1') + line(0, 4.4, 0, 7, 'sK w1') + line(-4.4, 0, -7, 0, 'sK w1') + line(4.4, 0, 7, 0, 'sK w1')); };
      var pannello = function (px, titolo, riga, icona) { return rect(px - 52, 40, 104, 112, 'fW sN w2', 12) + icona + txt(px, 124, titolo, 'tb tm') + txt(px, 138, riga, 'ts tm'); };
      var o = '';
      o += g('1', txt(180, 22, 'tre modi di far ammalare una pianta', 'tb tm') +
        pannello(64, 'fungo', 'filamenti e spore', H.ifa(30, 82, 46, -12) + H.ifa(34, 100, 40, 10) + spora(80, 62)) +
        pannello(180, 'batterio', 'una cellula sola', batterio(160, 70, -20) + batterio(196, 82, 30) + batterio(172, 100, 80) + batterio(198, 58, 10)) +
        pannello(296, 'virus', 'ancora più piccolo', virus(272, 72) + virus(304, 90) + virus(284, 104) + virus(318, 66)) +
        arrow(60, 176, 300, 176, 'N') + txt(180, 196, 'dal più grande al più piccolo', 'ts tm') + txt(180, 210, 'a occhio nudo si vedono solo i segni sulla pianta', 'ts tm'));
      o += g('2', rect(8, 34, 188, 150, 'fW sN w1', 12) + H.fogliaSegni(24, 116, 156, -4, [['polvere', 0.3, -0.25, 6], ['polvere', 0.43, 0.3, 5], ['pustola', 0.6, -0.35, 4.5], ['pustola', 0.7, 0.25, 4.5], ['anelli', 0.52, 0, 5], ['puntini', 0.84, 0, 3]]) +
        H.lente(170, 62, 11) + txt(102, 22, 'il fungo si vede', 'tb tm') + H.elenco(214, 52, [['polvere', 'polvere bianca', 'oidio'], ['muffa', 'muffa grigia o bianca'], ['pustola', 'pustole colorate', 'ruggini'], ['puntini', 'puntini neri', 'nelle macchie']], 34));
      o += g('3', rect(8, 34, 188, 150, 'fW sN w1', 12) + H.fogliaSegni(24, 116, 156, -4, [['angolare', 0.3, -0.3, 6], ['angolare', 0.5, 0.35, 6], ['angolare', 0.7, -0.2, 6]]) +
        goccia(72, 70, 'fT') + goccia(120, 160, 'fT') + txt(102, 22, 'il batterio si vede dai danni', 'tb tm') +
        H.elenco(214, 52, [['angolare', 'macchie angolose', 'tra le nervature'], ['', 'aspetto oleoso', 'o bagnato, con alone'], ['', 'cancri e rogne', 'sul legno'], ['', 'gocce di essudato', 'gommoso']], 34) + txt(205, 204, 'niente muffa alla lente', 'ts'));
      o += g('4', rect(8, 34, 188, 150, 'fW sN w1', 12) + H.fogliaSegni(24, 116, 156, -4, [['olio', 0.25, -0.2, 9], ['olio', 0.5, 0.25, 8], ['olio', 0.72, -0.15, 7], ['olio', 0.85, 0.2, 5]], 'fL3') +
        afide(150, 62, 'fO') + txt(102, 22, 'il virus lascia segni strani', 'tb tm') +
        H.elenco(214, 52, [['olio', 'mosaico', 'chiazze chiare e scure'], ['', 'foglie arricciate', 'o deformate'], ['', 'piante stentate', 'a macchie nel campo'], ['', 'nessuna muffa', 'e nessun essudato']], 34) + txt(205, 204, 'arriva con i vettori', 'ts'));
      var cas = function (px, titolo, r1, r2, ic) { return rect(px - 54, 46, 108, 132, 'fW sN w2', 12) + ic + txt(px, 112, titolo, 'tb tm') + txt(px, 128, r1, 'ts tm') + txt(px, 141, r2, 'ts tm'); };
      o += g('5', txt(180, 24, 'cosa cambia per chi difende la pianta', 'tb tm') +
        cas(64, 'fungo', 'prodotti per i funghi', 'scelti per specie', H.ifa(40, 80, 34, 0) + spora(86, 80)) +
        cas(180, 'batterio', 'rame e igiene:', 'attrezzi, ferite', batterio(168, 74, -20) + batterio(194, 84, 40)) +
        cas(296, 'virus', 'non si cura:', 'si previene', virus(286, 78) + virus(308, 90)) +
        rect(40, 186, 280, 26, 'fK', 12) + txt(180, 203, 'nel dubbio: foto da vicino e laboratorio', 'tw tb tm'));
      return svg(o, S.agente.etichetta);
    }
  };

  // ================================================================ peronospore
  S.peronospore = {
    passi: 5, etichetta: 'Le oospore passano l\'inverno nelle foglie cadute; con acqua e almeno 10 gradi liberano zoospore che entrano dagli stomi; dopo l\'incubazione compaiono macchie d\'olio sopra e muffa bianca sotto; gli sporangi portati da vento e pioggia fanno nuove infezioni',
    svg: function () {
      var foglia = function (px, py, rot) { return fogliaTop(px, py, 70, 'fL3', rot); };
      var o = '';
      o += g('1', rect(0, 150, 360, 70, 'fA o3') + foglia(40, 170, 8) + foglia(120, 176, -6) + foglia(214, 168, 4) +
        [[70, 170], [88, 168], [76, 176], [150, 178], [168, 176], [236, 170], [254, 172], [244, 178]].map(function (c) { return circ(c[0], c[1], 2.8, 'fS'); }).join('') +
        txt(180, 24, 'inverno: la malattia aspetta', 'tb tm') + txt(180, 42, 'spore da riposo (oospore) nelle foglie malate cadute a terra', 'ts tm') +
        path('M310,40 L310,76 M294,49 L326,67 M326,49 L294,67', 'sP w2 nf') + txt(310, 96, 'freddo', 'ts tm'));
      o += g('2', rect(0, 150, 360, 70, 'fA o3') + foglia(60, 176, 8) + H.pioggia(70, 62, 6) + H.nuvola(70, 40, 1.3) + H.nuvola(160, 36, 1.1) + H.pioggia(160, 58, 5) +
        [[88, 170], [106, 168], [150, 176], [172, 172]].map(function (c) { return circ(c[0], c[1], 2.8, 'fS'); }).join('') +
        gm('2', 2, 0, -34, [[100, 150], [120, 154], [172, 156]].map(function (c) { return ell(c[0], c[1], 4, 2.6, 'fP') + line(c[0] - 4, c[1], c[0] - 9, c[1] + 2, 'sP w1'); }).join('')) +
        H.termometro(300, 100, 0.55) + txt(300, 128, '≥ 10 °C', 'tb tm') + txt(250, 60, 'acqua', 'tb tm') + txt(180, 210, 'le oospore germinano e liberano le zoospore, che nuotano nell\'acqua', 'ts tm'));
      o += g('3', fogliaSezione(70, 80) + ell(150, 164, 5, 3.2, 'fP') + arrow(150, 158, 150, 138, 'P') +
        ell(143, 150, 7, 3.4, 'fL2') + ell(157, 150, 7, 3.4, 'fL2') + txt(180, 24, 'la zoospora entra dagli stomi', 'tb tm') + txt(180, 42, 'sulla pagina inferiore della foglia', 'ts tm') +
        path('M150,116 C146,100 138,96 126,98 M150,116 C156,104 170,100 186,102', 'sS w2 nf') + txt(180, 188, 'il fungo cresce dentro la foglia: per 7-10 giorni non si vede niente', 'ts tm') + txt(180, 204, 'è l\'incubazione', 'tb tm'));
      o += g('4', fogliaTop(22, 100, 140, 'fL3', 0) + H.segno('olio', 70, 96, 10) + H.segno('olio', 110, 106, 9) + H.segno('olio', 135, 94, 7) +
        txt(92, 70, 'sopra', 'tb tm') + txt(92, 148, 'macchie d\'olio', 'ts tm') +
        rect(196, 70, 140, 60, 'fL2', 18) + [[216, 100], [246, 92], [276, 104], [306, 94]].map(function (c) { return H.segno('muffa', c[0], c[1], 8); }).join('') +
        txt(266, 56, 'sotto', 'tb tm') + txt(266, 148, 'muffa bianca', 'ts tm') + txt(180, 190, 'con notte umida e caldo, la muffa compare di notte', 'ts tm') + txt(180, 24, 'i sintomi: due facce della foglia', 'tb tm'));
      o += g('5', txt(180, 22, 'sporangi nuovi, infezioni nuove', 'tb tm') + fogliaTop(40, 150, 90, 'fL3', -10) + fogliaTop(210, 140, 90, 'fL3', 10) + H.segno('olio', 78, 142, 8) +
        [[100, 120], [118, 108], [140, 96]].map(function (c, i) { return '<g class="deriva' + (i ? ' d' + (i + 1) : '') + '">' + ell(c[0], c[1], 5, 3.4, 'fW sN w1') + '</g>'; }).join('') +
        arrow(150, 100, 215, 118, 'N') + H.pioggia(240, 62, 5) + H.nuvola(240, 40, 1.2) + H.segno('olio', 236, 138, 5) +
        txt(60, 190, 'nuove infezioni', 'tb') + txt(60, 204, 'molto più numerose', 'ts') + txt(228, 190, 'si ferma prima:', 'tb') + txt(228, 204, 'foglie protette alla pioggia', 'ts'));
      return svg(o, S.peronospore.etichetta);
    }
  };

  // ================================================================ oidi
  S.oidi = {
    passi: 5, etichetta: 'L\'oidio passa l\'inverno come micelio nelle gemme o come corpi neri sulla corteccia e sulle foglie a terra; in primavera i germogli a bandiera e le ascospore portate dalla pioggia fanno partire le infezioni; il fungo cresce sopra la foglia e non ha bisogno di bagnatura per infettare',
    svg: function () {
      var gemma = function (px, py, c) { return at(px, py, ell(0, 0, 9, 14, c || 'fA') + path('M0,-14 L0,-4', 'sI w1 nf')); };
      var o = '';
      o += g('1', rect(0, 150, 360, 70, 'fA o3') + txt(180, 22, 'inverno: due modi di aspettare', 'tb tm') +
        rect(24, 54, 150, 110, 'fW sN w1', 10) + rect(86, 90, 6, 62, 'fA', 2) + gemma(89, 90, 'fL4') + path('M82,86 C86,80 94,80 98,86', 'sS w2 nf') + txt(99, 74, 'gemma con micelio', 'tb tm') + txt(99, 180, 'dentro le gemme dormienti', 'ts tm') +
        rect(186, 54, 150, 110, 'fW sN w1', 10) + rect(200, 120, 120, 12, 'fA', 3) + [[216, 118], [240, 116], [262, 118], [286, 116], [306, 118]].map(function (c) { return circ(c[0], c[1], 2.8, 'fI'); }).join('') +
        txt(261, 74, 'corpi neri (chasmoteci)', 'tb tm') + txt(261, 180, 'su corteccia, tralci, foglie a terra', 'ts tm'));
      o += g('2', rect(0, 160, 360, 60, 'fA o3') + rect(176, 90, 6, 72, 'fA', 2) + path('M179,92 C170,70 190,50 178,36', 'sL2 w4 nf') + fogliaTop(179, 76, 30, 'fW sN w1', -150) + fogliaTop(178, 56, 30, 'fW sN w1', -30) + fogliaTop(176, 40, 24, 'fW sN w1', -90) +
        txt(180, 22, 'primavera: il germoglio a bandiera', 'tb tm') + txt(180, 186, 'germoglio deformato e coperto di polvere bianca', 'ts tm') +
        [[216, 56], [244, 70], [270, 52], [296, 76]].map(function (c, i) { return '<g class="deriva' + (i % 2 ? ' d2' : '') + '">' + circ(c[0], c[1], 3.2, 'fW sN w1') + '</g>'; }).join('') +
        arrow(200, 70, 300, 98, 'N') + txt(300, 122, 'le spore (conidi)', 'ts tm') + txt(300, 134, 'viaggiano col vento', 'ts tm') + fogliaTop(262, 160, 60, 'fL3', -20));
      o += g('3', rect(0, 160, 360, 60, 'fA o3') + H.nuvola(150, 40, 1.4) + H.pioggia(150, 60, 6) + rect(110, 138, 90, 12, 'fA', 3) + [[126, 136], [148, 134], [170, 136], [190, 134]].map(function (c) { return circ(c[0], c[1], 2.8, 'fI'); }).join('') +
        gm('3', 3, 0, -26, [[130, 130], [160, 126], [186, 130]].map(function (c) { return circ(c[0], c[1], 3, 'fW sN w1'); }).join('')) +
        fogliaTop(230, 150, 90, 'fL3', -8) + txt(180, 22, 'la pioggia apre i corpi neri', 'tb tm') + txt(150, 190, 'l\'acqua libera serve per liberare le ascospore', 'ts tm') + txt(150, 204, 'ma non per infettare dopo', 'tb tm') + txt(275, 120, 'foglie basse', 'ts tm'));
      o += g('4', rect(30, 100, 300, 12, 'fL2', 4) + rect(30, 112, 300, 38, 'fL4', 4) + rect(30, 150, 300, 8, 'fL2', 4) +
        [[60, 96], [100, 98], [140, 94], [200, 98], [250, 96], [300, 94]].map(function (c) { return ell(c[0], c[1], 14, 4, 'fW sN w1'); }).join('') +
        [[100, 98], [250, 96]].map(function (c) { return line(c[0], c[1] + 3, c[0], c[1] + 22, 'sS w2') + circ(c[0], c[1] + 24, 3.4, 'fS'); }).join('') +
        txt(180, 22, 'il fungo sta sopra, e succhia sotto', 'tb tm') + txt(180, 66, 'patina bianca: micelio e conidi', 'ts tm') + arrow(180, 74, 180, 90, 'N') +
        txt(180, 186, 'piccoli «succhiatori» (austori) entrano nelle cellule della pelle', 'ts tm') + txt(180, 202, 'per questo la patina si toglie con un dito', 'tb tm'));
      o += g('5', fogliaTop(24, 130, 150, 'fL3', 0) + H.segno('polvere', 70, 124, 12) + H.segno('polvere', 100, 134, 13) + H.segno('polvere', 135, 124, 10) +
        txt(100, 70, 'polvere bianca', 'tb tm') + txt(100, 84, 'sopra la foglia', 'ts tm') + H.grappolo(262, 70, 1.3, 'fW') + H.grappolo(300, 90, 1.1, 'fL4') + txt(280, 150, 'anche sugli acini', 'ts tm') +
        txt(180, 190, 'ama il caldo con aria umida di notte', 'tb tm') + txt(180, 206, 'non ha bisogno della pioggia: c\'è anche d\'estate', 'ts tm'));
      return svg(o, S.oidi.etichetta);
    }
  };

  // ================================================================ ticchiolatura
  S.ticchiolatura = {
    passi: 5, etichetta: 'La ticchiolatura passa l\'inverno sulle foglie cadute; con la pioggia primaverile le ascospore salgono sulle foglie giovani; l\'infezione dipende dalle ore di bagnatura e dalla temperatura; le macchie producono conidi che fanno infezioni secondarie per tutta la stagione',
    svg: function () {
      var o = '';
      o += g('1', rect(0, 160, 360, 60, 'fA o3') + fogliaTop(30, 190, 80, 'fA', 6) + fogliaTop(130, 194, 80, 'fA', -4) + fogliaTop(230, 188, 80, 'fA', 8) +
        [[60, 186], [80, 184], [160, 190], [180, 188], [262, 184], [282, 186]].map(function (c) { return circ(c[0], c[1], 2.4, 'fI'); }).join('') +
        P_albero(300, 150, 0.9) + txt(150, 22, 'inverno: foglie cadute sotto il melo', 'tb tm') + txt(150, 40, 'sopra svernano i corpi neri (pseudoteci)', 'ts tm') + txt(150, 128, 'foglie a terra', 'ts tm'));
      o += g('2', rect(0, 170, 360, 50, 'fA o3') + fogliaTop(40, 196, 80, 'fA', 6) + [[70, 192], [90, 190]].map(function (c) { return circ(c[0], c[1], 2.4, 'fI'); }).join('') +
        H.nuvola(110, 50, 1.4) + H.pioggia(110, 72, 6) + [[74, 180], [92, 174], [108, 166]].map(function (c, i) { return '<g class="deriva' + (i ? ' d' + (i + 1) : '') + '">' + ell(c[0], c[1], 4, 2.6, 'fW sN w1') + '</g>'; }).join('') +
        arrow(110, 156, 180, 116, 'N') + P_albero(250, 190, 1.2) + fogliaTop(236, 128, 24, 'fL4', -120) + txt(180, 18, 'primavera: la pioggia lancia le ascospore', 'tb tm') + txt(290, 118, 'foglie e fiori giovani', 'ts tm'));
      o += g('3', fogliaTop(26, 130, 150, 'fL3', 0) + path('M30,126 C60,106 100,106 140,120', 'sT w3 nf o6') + goccia(60, 102, 'fT') + goccia(100, 100, 'fT') + goccia(140, 110, 'fT') +
        txt(100, 70, 'foglia bagnata', 'tb tm') + rect(204, 54, 130, 112, 'fW sN w1', 10) + path('M218,152 L218,84 M218,152 L322,152', 'sI w2 nf') + path('M226,90 C240,126 270,142 316,146', 'sK w3 nf') +
        txt(269, 72, 'ore di bagnatura', 'ts tm') + txt(269, 176, 'temperatura', 'ts tm') + txt(180, 200, 'più la foglia resta bagnata, più è facile che l\'infezione riesca', 'ts tm') + txt(180, 212, 'le ore minime dipendono dalla temperatura', 'tb tm'));
      o += g('4', fogliaTop(26, 100, 140, 'fL3', 0) + H.segno('ticchio', 70, 94, 8) + H.segno('ticchio', 104, 108, 7) + H.segno('ticchio', 128, 96, 6) +
        P_frutto(262, 98, 24) + H.segno('ticchio', 252, 94, 4) + H.segno('ticchio', 270, 108, 3.4) + H.segno('ticchio', 264, 84, 3) +
        txt(96, 56, 'sulle foglie', 'tb tm') + txt(262, 56, 'sui frutti', 'tb tm') + txt(180, 160, 'macchie scure e deformazioni', 'ts tm') + txt(180, 190, 'quando si vedono, l\'infezione è già partita giorni prima', 'tb tm'));
      o += g('5', fogliaTop(28, 130, 130, 'fL3', 0) + H.segno('ticchio', 70, 124, 8) + [[90, 100], [110, 86], [136, 76]].map(function (c, i) { return '<g class="deriva' + (i ? ' d' + (i + 1) : '') + '">' + circ(c[0], c[1], 3.4, 'fW sN w1') + '</g>'; }).join('') +
        arrow(150, 100, 210, 120, 'N') + fogliaTop(210, 140, 100, 'fL3', 0) + goccia(246, 120, 'fT') + H.pioggia(300, 62, 4) + H.nuvola(300, 40, 1.1) +
        txt(90, 170, 'le macchie fanno conidi', 'ts tm') + txt(180, 190, 'infezioni secondarie per tutta la stagione', 'tb tm') + txt(180, 206, 'quando il tempo è piovoso', 'ts tm'));
      return svg(o, S.ticchiolatura.etichetta);
    }
  };

  // ================================================================ occhio di pavone dell'olivo
  S.occhio_pavone = {
    passi: 5, etichetta: 'L\'occhio di pavone dell\'olivo passa l\'inverno e l\'estate come infezione nascosta nelle foglie rimaste sull\'albero; infetta in primavera e in autunno entrando dalla cuticola; fa macchie tonde, le foglie ingialliscono e cadono, soprattutto in basso nella chioma',
    svg: function () {
      var foglia = function (px, py, rot, c) { return fogliaTop(px, py, 56, c || 'fL4', rot); };
      var ramo = path('M20,72 C90,64 220,76 340,66', 'sA w5 nf');
      var o = '';
      o += g('1', ramo + foglia(60, 74, 70) + foglia(120, 70, 80) + foglia(180, 74, 95) + foglia(240, 74, 85) + foglia(300, 70, 100) +
        [[84, 124], [150, 120], [224, 126], [290, 120]].map(function (c) { return circ(c[0], c[1], 2.4, 'fS'); }).join('') +
        rect(0, 190, 360, 30, 'fA o3') + fogliaTop(70, 204, 44, 'fA', 6) + fogliaTop(250, 206, 44, 'fA', -4) +
        txt(180, 22, 'le foglie ancora sull\'albero', 'tb tm') + txt(180, 40, 'ospitano la malattia: infezioni nascoste, senza macchie', 'ts tm') +
        txt(180, 176, 'le foglie cadute a terra si decompongono presto', 'ts tm') + circ(52, 148, 2.6, 'fS') + txt(62, 151, 'infezione nascosta', 'ts'));
      o += g('2', txt(180, 22, 'quando infetta: primavera e autunno', 'tb tm') + H.mesi(24, 54, 312, [[3, 6, 'fT', 0], [9, 11, 'fT', 0], [7, 8, 'fO o8', 1], [12, 12, 'fP o6', 1], [1, 2, 'fP o6', 1]]) +
        H.nuvola(100, 112, 1) + H.pioggia(100, 128, 4) + H.nuvola(264, 112, 1) + H.pioggia(264, 128, 4) +
        txt(100, 158, 'primavera', 'tb tm') + txt(264, 158, 'autunno', 'tb tm') + txt(180, 174, 'estate e inverno: la malattia aspetta, nascosta nella foglia', 'ts tm') +
        txt(180, 192, 'senza macchie visibili: la «latenza» dura 16 giorni a 16 °C', 'ts tm') + txt(180, 206, 'e più di 120 giorni a 25 °C', 'ts tm'));
      o += g('3', fogliaSezione(100, 66) + ell(180, 86, 7, 4.6, 'fS') + arrow(180, 94, 180, 108, 'S') + path('M120,112 C150,108 190,110 240,108', 'sS w2 nf') +
        txt(180, 22, 'la spora buca la cuticola', 'tb tm') + txt(180, 40, 'cuticola: lo strato esterno impermeabile della foglia', 'ts tm') + txt(180, 62, 'spora', 'ts tm') +
        txt(180, 184, 'poi il fungo cresce nello strato esterno, sotto la cuticola', 'tb tm') + txt(180, 200, 'e le foglie vicine si infettano con la pioggia', 'ts tm'));
      o += g('4', fogliaTop(22, 112, 190, 'fL4', -4) + H.segno('occhio', 80, 104, 7) + H.segno('occhio', 128, 118, 6) + H.segno('occhio', 170, 106, 6) +
        fogliaTop(226, 76, 100, 'fY', 28) + fogliaTop(236, 150, 96, 'fA o8', -10) +
        txt(112, 56, 'macchie tonde scure sopra', 'tb tm') + txt(112, 160, 'dopo l\'infezione la foglia ingiallisce', 'ts tm') + txt(112, 176, 'e cade', 'tb tm') + txt(290, 190, 'foglie cadute', 'ts tm'));
      o += g('5', H.albero(120, 176, 1.9, 'olivo', false) + rect(64, 108, 112, 40, 'fK o3', 14) +
        [[92, 112], [122, 118], [150, 114]].map(function (c, i) { return '<g class="cade" style="animation-delay:' + i * 0.5 + 's">' + fogliaTop(c[0], c[1], 14, 'fY', 70) + '</g>'; }).join('') +
        txt(268, 70, 'parte bassa', 'tb tm') + txt(268, 84, 'della chioma:', 'tb tm') + txt(268, 100, 'più colpita', 'ts tm') + arrow(228, 124, 184, 130, 'K') +
        txt(268, 160, 'guarda dopo le piogge', 'ts tm') + txt(268, 173, 'di primavera e autunno', 'ts tm') + txt(180, 208, 'gli attacchi gravi e ripetuti fanno cadere molte foglie', 'tb tm'));
      return svg(o, S.occhio_pavone.etichetta);
    }
  };

  // ================================================================ muffa grigia e monilia
  S.muffe = {
    passi: 5, etichetta: 'La muffa grigia e la monilia entrano da fiori, ferite e crepe; l\'aria umida e fresca indebolisce le difese; la muffa grigia fa un feltro grigio e passa da un acino a tutto il grappolo; la monilia fa marciume bruno con cerchi di muffa e frutti mummificati',
    svg: function () {
      var o = '';
      o += g('1', txt(180, 22, 'tre porte aperte', 'tb tm') + rect(24, 40, 96, 116, 'fW sN w1', 10) + H.fiore(72, 76, 15, 'fW sN w1') + line(72, 92, 72, 128, 'sL2 w3') + txt(72, 148, 'fiori', 'tb tm') +
        rect(132, 40, 96, 116, 'fW sN w1', 10) + circ(180, 96, 24, 'fO') + path('M170,78 l6,10 l-6,8 l8,12', 'sK w3 nf') + txt(180, 148, 'ferite e crepe', 'tb tm') +
        rect(240, 40, 96, 116, 'fW sN w1', 10) + [[270, 70], [292, 62], [310, 80], [284, 86], [304, 102]].map(function (c) { return circ(c[0], c[1], 4, 'fW sN w1'); }).join('') + H.frutto(288, 120, 16, 'fL3') + txt(288, 148, 'grandine', 'tb tm') +
        txt(180, 178, 'qui entrano le spore e il fungo parte', 'tb tm') + txt(180, 196, 'anche le punture di insetti aprono la strada', 'ts tm'));
      o += g('2', H.nuvola(110, 56, 1.6) + H.pioggia(110, 82, 5) + goccia(210, 70, 'fT') + goccia(230, 90, 'fT') + goccia(250, 66, 'fT') + goccia(270, 94, 'fT') +
        H.termometro(300, 120, 0.3) + txt(180, 22, 'aria umida e temperature fresche', 'tb tm') + txt(300, 148, 'fresco', 'ts tm') + txt(110, 148, 'umidità alta', 'ts tm') +
        txt(180, 176, 'le difese della pianta si abbassano', 'tb tm') + txt(180, 194, 'e il fungo si diffonde in fretta da un acino a tutto il grappolo', 'ts tm'));
      o += g('3', H.grappolo(130, 70, 2.6, 'fS') + [[112, 70], [128, 82], [146, 76], [120, 98], [140, 108]].map(function (c) { return H.segno('grigia', c[0], c[1], 7); }).join('') +
        '<g class="deriva">' + circ(190, 60, 2.6, 'fG') + '</g><g class="deriva d2">' + circ(210, 80, 2.6, 'fG') + '</g><g class="deriva d3">' + circ(196, 100, 2.6, 'fG') + '</g>' +
        txt(280, 70, 'muffa grigia', 'tb tm') + txt(280, 86, 'feltro grigio e', 'ts tm') + txt(280, 98, 'polveroso sul frutto', 'ts tm') + txt(180, 22, 'Botrytis: dal singolo acino al grappolo', 'tb tm') +
        txt(180, 184, 'se il tempo resta umido, le spore grigie', 'ts tm') + txt(180, 198, 'si spargono e infettano gli acini vicini', 'ts tm'));
      o += g('4', path('M20,60 C100,52 220,66 340,56', 'sA w5 nf') + circ(90, 94, 24, 'fO') + [20, 14, 8].map(function (r) { return circ(90, 94, r, 'nf sA w2'); }).join('') + line(90, 70, 90, 60, 'sA w3') +
        ell(250, 90, 16, 18, 'fA') + path('M238,84 C246,80 254,82 262,88', 'sI w1 nf') + line(250, 72, 250, 58, 'sA w3') +
        txt(90, 138, 'marciume bruno', 'tb tm') + txt(90, 152, 'con cerchi di muffa', 'ts tm') + txt(250, 138, 'frutto mummificato', 'tb tm') + txt(250, 152, 'resta sull\'albero', 'ts tm') +
        txt(180, 22, 'monilia (drupacee, pomacee)', 'tb tm') + txt(180, 188, 'nei cerchi: cuscinetti di spore sul frutto che marcisce', 'ts tm'));
      o += g('5', txt(180, 22, 'come distinguerle e quando guardare', 'tb tm') + rect(20, 38, 150, 110, 'fW sN w1', 10) + circ(95, 84, 28, 'fS') + H.segno('grigia', 84, 76, 12) + H.segno('grigia', 108, 94, 11) + H.segno('grigia', 90, 100, 9) +
        txt(95, 134, 'feltro grigio', 'tb tm') + rect(190, 38, 150, 110, 'fW sN w1', 10) + circ(265, 90, 26, 'fO') + [18, 11, 5].map(function (r) { return circ(265, 90, r, 'nf sA w2'); }).join('') + txt(265, 130, 'cerchi concentrici', 'tb tm') +
        txt(180, 172, 'più rischio dopo piogge, grandine e punture di insetti', 'tb tm') + txt(180, 190, 'soprattutto a maturazione e raccolta', 'ts tm') + txt(180, 208, 'la prevenzione si fa prima delle piogge', 'ts tm'));
      return svg(o, S.muffe.etichetta);
    }
  };

  // ================================================================ batteri
  S.batteriosi = {
    passi: 5, etichetta: 'I batteri vivono sulla superficie della pianta, entrano da ferite e aperture naturali (grandine, gelo, potatura, fiori), si moltiplicano nei tessuti e fanno macchie angolose, cancri e rogne; si diffondono con pioggia, vento e attrezzi',
    svg: function () {
      var asta = function (px, py, r) { return at(px, py, '<g transform="rotate(' + (r || 0) + ')">' + rect(-5, -2, 10, 4, 'fO', 2) + '</g>'); };
      var aste = function (pts) { return pts.map(function (c) { return asta(c[0], c[1], c[2]); }).join(''); };
      var o = '';
      o += g('1', fogliaTop(60, 120, 240, 'fL3', -3) + aste([[110, 108, 10], [124, 118, 70], [150, 104, 30], [176, 114, 100], [200, 104, 0], [226, 116, 40], [250, 108, 80], [138, 122, 20]]) +
        H.nuvola(100, 48, 1.2) + H.pioggia(100, 68, 4) + txt(180, 22, 'prima stanno fuori', 'tb tm') + txt(180, 176, 'vivono sulla superficie di foglie e rametti', 'tb tm') + txt(180, 194, 'e aumentano nei mesi caldi e piovosi', 'ts tm'));
      o += g('2', rect(20, 86, 150, 12, 'fA', 4) + path('M92,86 l4,-8 l4,8', 'sK w2 nf') + H.ferita(96, 92) + txt(95, 124, 'ferite', 'tb tm') + txt(95, 138, 'grandine, gelo, potatura', 'ts tm') +
        rect(190, 96, 140, 10, 'fL2', 3) + ell(260, 96, 6, 3, 'fL3') + arrow(260, 70, 260, 90, 'O') + txt(260, 124, 'aperture naturali', 'tb tm') + txt(260, 138, 'stomi', 'ts tm') +
        H.fiore(60, 56, 9, 'fW sN w1') + arrow(60, 66, 80, 84, 'O') + txt(180, 22, 'le porte d\'ingresso', 'tb tm') + txt(180, 176, 'nel colpo di fuoco entrano anche dal fiore:', 'ts tm') + txt(180, 190, 'umidità o pioggia le spingono verso i nettari', 'ts tm'));
      o += g('3', [0, 1, 2, 3, 4, 5].map(function (i) { return [0, 1, 2].map(function (j) { return rect(40 + i * 46, 50 + j * 36, 42, 32, 'fL4 sL2 w1', 6); }).join(''); }).join('') +
        aste([[63, 66, 0], [64, 70, 90], [110, 92, 30], [112, 100, 110], [156, 134, 20], [200, 70, 60], [204, 78, 120], [248, 100, 10], [250, 108, 80], [292, 134, 40]]) +
        txt(180, 22, 'dentro la pianta si moltiplicano', 'tb tm') + txt(180, 176, 'crescono fra le cellule e nei tessuti', 'tb tm') + txt(180, 194, 'alcuni muovono nei vasi e fanno seccare i rami', 'ts tm'));
      o += g('4', fogliaTop(14, 132, 150, 'fL3', -4) + H.segno('angolare', 54, 126, 6) + H.segno('angolare', 86, 140, 6) + H.segno('angolare', 112, 128, 5) +
        path('M200,126 C240,118 290,124 340,114', 'sA w6 nf') + circ(236, 116, 13, 'fA') + circ(262, 120, 9, 'fA') + goccia(300, 140, 'fO') +
        txt(90, 70, 'macchie angolose', 'tb tm') + txt(90, 84, 'oleose, con alone', 'ts tm') + txt(268, 70, 'rogne e cancri', 'tb tm') + txt(268, 84, 'sul legno', 'ts tm') + txt(268, 168, 'essudati gommosi', 'ts tm') +
        txt(180, 20, 'cosa si vede', 'tb tm') + txt(180, 200, 'alla lente: nessuna muffa e nessuna spora', 'tb tm'));
      o += g('5', txt(180, 22, 'come passano da una pianta all\'altra', 'tb tm') + H.nuvola(70, 54, 1.2) + H.pioggia(70, 72, 4) + txt(70, 120, 'pioggia', 'ts tm') +
        path('M130,60 C150,50 170,50 190,60', 'sT w3 nf tratti fluisce') + txt(160, 80, 'vento', 'ts tm') +
        path('M236,56 L262,84 M262,56 L236,84', 'sN w3 nf') + circ(232, 90, 6, 'nf sN w2') + circ(266, 90, 6, 'nf sN w2') + txt(250, 120, 'forbici', 'ts tm') +
        rect(40, 140, 280, 36, 'fK', 12) + txt(180, 156, 'disinfetta gli attrezzi tra una pianta e l\'altra', 'tw tb tm') + txt(180, 170, 'evita di potare col bagnato', 'tw ts tm') + txt(180, 200, 'i prodotti a base di rame proteggono la superficie', 'ts tm'));
      return svg(o, S.batteriosi.etichetta);
    }
  };

  // ================================================================ fumaggine
  S.fumaggine = {
    passi: 5, etichetta: 'La fumaggine è un fungo che vive sulla melata zuccherina lasciata da afidi, cocciniglie, aleurodidi e psille: non attacca la pianta, ma ne copre le foglie; si combatte l\'insetto, non il fungo',
    svg: function () {
      var coccin = function (px, py) { return at(px, py, H.scala(1.5, ell(0, 0, 7, 5, 'fA') + ell(0, -1, 4, 2.4, 'fW o3'))); };
      var aleur = function (px, py) { return at(px, py, H.scala(1.7, ell(0, 0, 4, 2.6, 'fW sN w1') + ell(-3, -3, 3.4, 2, 'fW sN w1', -30) + ell(3, -3, 3.4, 2, 'fW sN w1', 30))); };
      var ins = function (px, py) { return at(px, py, H.scala(1.5, afide(0, 0, 'fO'))); };
      var foglia = fogliaTop(24, 100, 250, 'fL3', 0);
      var o = '';
      o += g('1', foglia + ins(80, 88) + ins(112, 92) + coccin(160, 102) + coccin(186, 98) + aleur(222, 94) + aleur(242, 98) +
        txt(180, 22, 'insetti che succhiano la linfa', 'tb tm') + txt(80, 70, 'afidi', 'ts tm') + txt(172, 70, 'cocciniglie', 'ts tm') + txt(230, 70, 'aleurodidi', 'ts tm') +
        txt(180, 176, 'si nutrono dello zucchero dei vasi della pianta', 'tb tm') + txt(180, 194, 'e ne tolgono un po\' ogni giorno', 'ts tm'));
      o += g('2', fogliaTop(24, 84, 250, 'fL3', 0) + ins(90, 76) + coccin(170, 84) + aleur(226, 80) + fogliaTop(60, 160, 200, 'fL4', 2) +
        [[92, 100], [172, 104], [226, 100]].map(function (c, i) { return '<g class="cade" style="animation-delay:' + i * 0.45 + 's">' + goccia(c[0], c[1], 'fY') + '</g>'; }).join('') +
        txt(180, 22, 'ne assumono troppo: la melata', 'tb tm') + txt(180, 40, 'lo zucchero in eccesso esce e cade sulle foglie sotto', 'ts tm') + txt(180, 212, 'la foglia sotto diventa lucida e appiccicosa', 'tb tm'));
      o += g('3', fogliaTop(30, 120, 230, 'fL3', -4) + [[70, 112], [110, 126], [150, 110], [190, 120], [230, 112]].map(function (c, i) { return goccia(c[0], c[1], 'fY') + '<g class="tardi">' + H.segno('fumaggine', c[0] + 2, c[1] + 4, 5 + (i % 2)) + '</g>'; }).join('') +
        txt(180, 22, 'il fungo mangia la melata', 'tb tm') + txt(180, 40, 'spore nere dall\'aria si posano sulle gocce e crescono', 'ts tm') + txt(180, 190, 'la fumaggine vive sulla melata, non sulla pianta', 'tb tm') + txt(180, 206, 'per questo si stacca strofinando', 'ts tm'));
      o += g('4', fogliaTop(20, 110, 190, 'fL3', -4) + [[60, 102], [100, 116], [140, 100], [170, 112]].map(function (c) { return H.segno('fumaggine', c[0], c[1], 13); }).join('') +
        ell(90, 106, 26, 7, 'fW o6', -6) + H.frutto(272, 108, 22, 'fO') + H.segno('fumaggine', 264, 106, 12) + H.segno('fumaggine', 282, 116, 8) +
        txt(100, 58, 'patina nera sulle foglie', 'tb tm') + txt(272, 58, 'e sui frutti', 'tb tm') + txt(180, 164, 'copre la foglia e riduce la luce', 'ts tm') + txt(180, 182, 'meno fotosintesi, frutti sporchi', 'tb tm') + txt(180, 200, 'la pianta non viene «mangiata»', 'ts tm'));
      o += g('5', txt(180, 22, 'si interviene all\'inizio della catena', 'tb tm') +
        rect(16, 54, 94, 70, 'fW sK w3', 12) + afide(63, 90, 'fO') + txt(63, 112, 'insetto', 'tb tm') +
        rect(133, 54, 94, 70, 'fW sN w1', 12) + goccia(180, 86, 'fY') + txt(180, 112, 'melata', 'tb tm') +
        rect(250, 54, 94, 70, 'fW sN w1', 12) + H.segno('fumaggine', 297, 88, 13) + txt(297, 112, 'fumaggine', 'tb tm') +
        arrow(112, 90, 131, 90, 'N') + arrow(229, 90, 248, 90, 'N') + rect(30, 138, 66, 20, 'fK', 10) + txt(63, 152, 'trattare qui', 'tw ts tm') +
        txt(180, 182, 'tolto l\'insetto, la melata finisce e la fumaggine si secca', 'tb tm') + txt(180, 200, 'le piogge e il tempo la fanno staccare dalle foglie', 'ts tm'));
      return svg(o, S.fumaggine.etichetta);
    }
  };
  function P_albero(x, y, s) { return H.albero(x, y, s, 'frutteto'); }
  function P_frutto(x, y, r) { return H.frutto(x, y, r, 'fL3'); }
})(typeof window !== 'undefined' ? window : this);
