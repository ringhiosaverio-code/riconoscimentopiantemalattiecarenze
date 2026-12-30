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
  // ================================================================ ruggini
  S.ruggini = {
    passi: 5, etichetta: 'Le ruggini vivono solo su piante vive: i fili del fungo crescono tra le cellule e le nutrono con gli austori; sotto la foglia si formano pustole arancio piene di spore, sopra macchie gialle; il vento porta le spore e il ciclo si ripete più volte; molte ruggini hanno bisogno di due piante diverse per chiudere il ciclo',
    svg: function () {
      var o = '';
      o += g('1', fogliaSezione(66, 84) + path('M38,106 C86,100 130,112 190,105 C240,99 290,108 322,104', 'sS w2 nf') +
        [70, 118, 166, 226, 276].map(function (x) { return line(x, 106, x, 96, 'sS w1') + circ(x, 92, 3.6, 'fS'); }).join('') +
        txt(180, 24, 'la ruggine vive solo su piante vive', 'tb tm') + txt(180, 42, 'è un parassita obbligato: senza foglia viva non cresce', 'ts tm') +
        txt(306, 62, 'austori', 'ts tm') + line(300, 66, 280, 88, 'sN w1') +
        txt(180, 176, 'i fili del fungo crescono tra le cellule', 'tb tm') + txt(180, 192, 'e mandano «succhiotti» dentro le cellule', 'ts tm') + txt(180, 206, 'per prenderne il nutrimento', 'ts tm'));
      var pann = function (px) { return rect(px, 50, 160, 122, 'fW sN w1', 12); };
      o += g('2', txt(180, 24, 'dopo qualche tempo si vede', 'tb tm') + pann(12) + pann(188) + txt(92, 68, 'sopra', 'tb tm') + txt(268, 68, 'sotto', 'tb tm') +
        H.fogliaSegni(24, 120, 136, -4, [['olio', 0.28, -0.25, 5], ['olio', 0.5, 0.3, 5.5], ['olio', 0.7, -0.2, 4.5], ['olio', 0.85, 0.2, 3.5]], 'fL3') +
        rect(204, 84, 130, 70, 'fL2', 24) + [[228, 108], [250, 100], [272, 114], [294, 102], [316, 110], [240, 126], [284, 128]].map(function (c) { return H.segno('pustola', c[0], c[1], 7); }).join('') +
        txt(92, 190, 'macchie gialle', 'tb tm') + txt(268, 190, 'pustole arancio', 'tb tm') + txt(180, 208, 'la polvere arancio sporca le dita', 'ts tm'));
      o += g('3', txt(180, 24, 'il vento porta le spore', 'tb tm') + txt(180, 42, 'sulle foglie vicine, e anche più lontano', 'ts tm') +
        H.fogliaSegni(12, 128, 84, -8, [['pustola', 0.35, -0.1, 5], ['pustola', 0.6, 0.3, 4.5], ['pustola', 0.8, -0.2, 3.5]], 'fL3') +
        H.fogliaSegni(138, 134, 84, 6, [['pustola', 0.4, 0, 4], ['pustola', 0.7, 0.2, 3.5]], 'fL3') +
        H.fogliaSegni(262, 124, 84, -4, [['pustola', 0.5, 0, 3.5]], 'fL3') +
        arrow(100, 112, 134, 118, 'P') + arrow(226, 118, 258, 112, 'P') + txt(117, 108, 'vento', 'ts tm') + txt(242, 108, 'vento', 'ts tm') +
        [[108, 80], [122, 76], [114, 90]].map(function (c, i) { return '<g class="deriva' + (i ? ' d' + (i + 1) : '') + '">' + ell(c[0], c[1], 3, 2.2, 'fO') + '</g>'; }).join('') +
        H.numero(54, 166, 1) + H.numero(180, 172, 2) + H.numero(304, 162, 3) + txt(180, 200, 'nella stessa stagione il ciclo si ripete più volte', 'tb tm'));
      o += g('4', txt(180, 24, 'molte ruggini cambiano pianta', 'tb tm') + txt(180, 42, 'per chiudere il ciclo servono due specie diverse', 'ts tm') +
        H.albero(70, 150, 1.25, 'frutteto') + rect(287, 132, 6, 20, 'fA', 2) + path('M290,64 L264,114 L316,114Z', 'fL2') + path('M290,88 L258,140 L322,140Z', 'fL2') +
        arrow(120, 94, 240, 94, 'N') + arrow(240, 120, 120, 120, 'N') + txt(180, 111, 'spore', 'ts tm') +
        txt(70, 172, 'melo', 'tb tm') + txt(290, 172, 'ginepro', 'tb tm') +
        txt(180, 192, 'ruggine del melo: melo e ginepro', 'ts tm') + txt(180, 207, 'ruggine del susino: susino (Prunus) e anemone', 'ts tm'));
      o += g('5', txt(180, 22, 'come si riconoscono', 'tb tm') + rect(8, 34, 120, 150, 'fW sN w1', 12) +
        H.fogliaSegni(16, 112, 104, -8, [['pustola', 0.3, -0.25, 5], ['pustola', 0.5, 0.3, 5], ['pustola', 0.7, -0.2, 4.5], ['pustola', 0.85, 0.15, 3.5]], 'fL2') + H.lente(100, 62, 9) +
        H.elenco(144, 54, [['pustola', 'pustole arancio o brune', 'di solito sotto la foglia'], ['olio', 'macchie gialle sopra', 'dove sotto c\'è la pustola']], 34) +
        txt(144, 140, 'ogni ruggine ha le sue piante:', 'tb') + txt(144, 155, 'fava, fagiolo, aglio e cipolla,', 'ts') + txt(144, 168, 'susino, fico, mais, melo', 'ts') +
        txt(180, 206, 'se la pianta è un\'altra, è un\'altra ruggine', 'tb tm'));
      return svg(o, S.ruggini.etichetta);
    }
  };

  // ================================================================ Xylella
  S.xylella = {
    passi: 5, etichetta: 'Xylella fastidiosa vive nello xilema, i vasi che portano l\'acqua; la porta da pianta a pianta la sputacchina (Philaenus spumarius), che si nutre di linfa dello xilema su più di 500 specie; le forme giovani stanno sulle erbe, gli adulti da tarda primavera passano il batterio da olivo a olivo in estate e autunno; le foglie seccano e i rami muoiono; è una malattia da quarantena',
    svg: function () {
      var sput = function (px, py, s) {
        return at(px, py, '<g transform="scale(' + s + ')">' + ell(0, 0, 11, 6.5, 'fA') + ell(-2, -1, 7, 3.6, 'fO o6') + circ(-11, 1, 4.6, 'fA') + circ(-12.5, 0, 1, 'fW') +
          line(-4, 5, -7, 11, 'sA w1') + line(1, 6, 0, 12, 'sA w1') + line(6, 5, 9, 11, 'sA w1') + '</g>');
      };
      var o = '';
      var tubo = function (x) { return rect(x, 60, 18, 104, 'fP o3 sP w1', 9) + path('M' + (x + 9) + ',160 L' + (x + 9) + ',70', 'sP w2 nf tratti fluisce'); };
      var asta = function (x, y) { return ell(x, y, 5.5, 2.6, 'fO sI w1'); };
      o += g('1', rect(108, 52, 144, 120, 'fA o3 sA w1', 10) + [126, 158, 190, 222].map(tubo).join('') +
        [[135, 96], [135, 128], [167, 84], [167, 120], [199, 92], [199, 140], [231, 108], [231, 150]].map(function (c) { return asta(c[0], c[1]); }).join('') +
        txt(180, 22, 'un batterio nei vasi del legno', 'tb tm') + txt(180, 38, 'lo xilema porta l\'acqua dalle radici alle foglie', 'ts tm') +
        txt(54, 104, 'xilema', 'tb tm') + txt(54, 117, 'vasi dell\'acqua', 'ts tm') + line(86, 110, 126, 110, 'sN w1') +
        txt(306, 104, 'Xylella', 'tb tm') + txt(306, 117, 'fastidiosa', 'ts tm') + line(274, 110, 238, 106, 'sN w1') +
        txt(180, 192, 'vive solo lì dentro, nello xilema', 'tb tm') + txt(180, 207, 'dall\'esterno non si vede: serve il laboratorio', 'ts tm'));
      o += g('2', rect(110, 54, 12, 120, 'fL3', 4) + line(116, 60, 116, 168, 'sP w2') + [[116, 88], [116, 120], [116, 148]].map(function (c) { return asta(c[0], c[1]); }).join('') +
        fogliaTop(122, 100, 38, 'fL3', -30) + fogliaTop(110, 130, 38, 'fL3', -150) + sput(160, 110, 1.7) + line(140, 112, 122, 112, 'sN w1') + asta(134, 108) +
        txt(180, 22, 'l\'insetto che porta il batterio', 'tb tm') + txt(180, 38, 'la sputacchina (Philaenus spumarius)', 'ts tm') +
        txt(256, 78, 'si nutre di linfa', 'tb tm') + txt(256, 92, 'dello xilema', 'tb tm') + txt(256, 110, 'su più di 500 specie', 'ts tm') + txt(256, 123, 'coltivate e selvatiche', 'ts tm') +
        txt(256, 148, 'dalla pianta infetta', 'ts tm') + txt(256, 161, 'prende il batterio', 'ts tm') + txt(256, 174, 'e lo tiene nella bocca', 'ts tm') +
        txt(180, 206, 'se la pianta è infetta, l\'insetto si infetta', 'tb tm'));
      var erba = function (x, h) { return line(x, 168, x + 3, 168 - h, 'sL2 w2') + fogliaTop(x + 1, 168 - h * 0.6, 12, 'fL3', -50) + fogliaTop(x + 1, 168 - h * 0.35, 12, 'fL3', -130); };
      o += g('3', txt(180, 22, 'i giovani vivono sulle erbe', 'tb tm') + txt(180, 38, 'in primavera, dentro una schiuma bianca', 'ts tm') + rect(0, 168, 360, 52, 'fA o3') +
        [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(function (x, i) { return erba(x, 56 + (i % 3) * 12); }).join('') +
        [[62, 104], [118, 96], [184, 106], [244, 100], [302, 98]].map(function (c) { return circ(c[0] - 4, c[1] - 3, 5.5, 'fW sN w1') + circ(c[0] + 5, c[1] - 4, 5, 'fW sN w1') + circ(c[0] + 1, c[1] + 3, 5, 'fW sN w1') + ell(c[0], c[1], 4.4, 3, 'fL3 sL2 w1'); }).join('') +
        line(10, 132, 350, 132, 'sK w2 tratti') + rect(84, 138, 192, 20, 'fW sN w1', 10) + txt(180, 152, 'sfalcio o lavorazione del terreno', 'tb tm') +
        txt(180, 188, 'riducono molto i giovani', 'tb tm') + txt(180, 204, 'per gli adulti non ci sono ancora misure soddisfacenti', 'ts tm'));
      o += g('4', txt(180, 22, 'gli adulti passano il batterio all\'olivo', 'tb tm') + H.mesi(20, 36, 320, [[5, 6, 'fY', 0], [6, 11, 'fO', 1]]) +
        rect(20, 78, 10, 8, 'fY', 2) + txt(36, 86, 'tarda primavera: gli adulti escono e prendono il batterio', 'ts') +
        rect(20, 94, 10, 8, 'fO', 2) + txt(36, 102, 'estate e autunno: lo passano da olivo a olivo', 'ts') +
        H.albero(80, 192, 1, 'olivo', false) + H.albero(280, 192, 1, 'olivo', false) + sput(180, 150, 1.5) + arrow(120, 160, 160, 152, 'N') + arrow(200, 152, 240, 160, 'N') +
        txt(180, 126, 'da un olivo all\'altro', 'tb tm') + txt(180, 212, 'così il batterio si diffonde nell\'oliveto', 'ts tm'));
      o += g('5', H.albero(100, 176, 1.9, 'olivo', false) + ell(86, 110, 20, 12, 'fA o6') + ell(120, 118, 16, 10, 'fA o6') + ell(100, 92, 14, 8, 'fA o6') +
        line(78, 130, 66, 108, 'sA w2') + line(122, 132, 138, 108, 'sA w2') +
        txt(180, 22, 'cosa si vede sull\'olivo', 'tb tm') +
        txt(262, 66, 'foglie bruciate', 'tb tm') + txt(262, 80, 'dall\'apice, restano attaccate', 'ts tm') +
        txt(262, 106, 'rami e branche secchi', 'tb tm') + txt(262, 120, 'la chioma secca a settori', 'ts tm') +
        txt(262, 148, 'alcune varietà resistono', 'ts tm') + txt(262, 161, 'meglio di altre', 'ts tm') +
        rect(20, 186, 320, 28, 'fK', 12) + txt(180, 197, 'malattia da quarantena: se la sospetti, segnala', 'tw tb tm') + txt(180, 209, 'al Servizio fitosanitario regionale', 'tw ts tm'));
      return svg(o, S.xylella.etichetta);
    }
  };

  // ================================================================ mal secco degli agrumi
  S.mal_secco = {
    passi: 5, etichetta: 'Il mal secco del limone entra da ferite provocate da grandine, gelo, vento, potatura e raccolta; il fungo raggiunge lo xilema e si diffonde in tutta la pianta; in primavera le nervature ingialliscono, le foglie cadono e i rami seccano; al taglio il legno è arancio-rosato e sui rami secchi compaiono puntini neri; si previene con piante sane, ferite disinfettate e potature in tempo asciutto',
    svg: function () {
      var o = '';
      o += g('1', H.albero(96, 176, 1.9, 'agrume') + H.ferita(66, 132) + H.ferita(104, 120) + H.ferita(130, 138) +
        txt(180, 22, 'entra dalle ferite', 'tb tm') + txt(180, 38, 'qualunque taglio o rottura è una porta aperta', 'ts tm') +
        txt(268, 70, 'grandine, gelo, vento', 'tb tm') + txt(268, 84, 'potatura e raccolta', 'tb tm') + txt(268, 100, 'lavorazioni del terreno', 'ts tm') +
        H.nuvola(268, 126, 1.1) + [[256, 142], [268, 146], [280, 142]].map(function (c) { return circ(c[0], c[1], 2.4, 'fW sN w1'); }).join('') +
        txt(180, 206, 'e con tempo umido e coperto le spore arrivano alla ferita', 'ts tm'));
      var tubo = function (x) { return rect(x, 58, 16, 106, 'fP o3 sP w1', 8); };
      o += g('2', rect(100, 52, 160, 120, 'fA o3 sA w1', 10) + [118, 146, 174, 202, 230].map(tubo).join('') +
        path('M126,150 C124,128 130,110 126,84', 'sS w2 nf') + path('M154,150 C158,126 150,104 156,82', 'sS w2 nf') + path('M182,150 C180,130 186,108 182,86', 'sS w2 nf') +
        [[126, 144], [126, 112], [154, 140], [154, 104], [182, 138], [182, 96]].map(function (c) { return spora(c[0], c[1]); }).join('') +
        H.ferita(110, 176) + arrow(108, 188, 120, 170, 'K') +
        txt(180, 22, 'raggiunge lo xilema e si diffonde', 'tb tm') + txt(180, 38, 'i vasi portano il fungo in tutta la pianta', 'ts tm') +
        txt(310, 100, 'tracheomicosi', 'tb tm') + txt(310, 113, '(fungo nei vasi)', 'ts tm') + line(268, 104, 240, 104, 'sN w1') +
        txt(180, 196, 'Plenodomus tracheiphilus', 'tb tm') + txt(180, 210, 'i sintomi cambiano con il punto dell\'infezione', 'ts tm'));
      var pan = function (px) { return rect(px, 52, 106, 112, 'fW sN w1', 12); };
      o += g('3', txt(180, 22, 'i sintomi: soprattutto in primavera', 'tb tm') + pan(8) + pan(127) + pan(246) +
        fogliaTop(20, 112, 82, 'fL3', -8) + line(24, 110, 98, 104, 'sY w4') + line(46, 108, 60, 90, 'sY w3') + line(66, 106, 84, 128, 'sY w3') + line(36, 109, 52, 130, 'sY w3') +
        txt(61, 150, 'nervature gialle', 'tb tm') +
        fogliaTop(150, 84, 36, 'fL3', 70) + fogliaTop(170, 70, 36, 'fL3', 110) + gm('3', 2, 0, 40, fogliaTop(190, 70, 30, 'fA', 60)) + txt(180, 150, 'foglie che cadono', 'tb tm') +
        path('M262,150 C280,126 300,110 318,84', 'sA w3 nf') + path('M290,118 C300,112 306,100 312,92', 'sA w2 nf') + path('M274,138 C284,134 292,126 296,120', 'sA w2 nf') +
        fogliaTop(296, 112, 18, 'fA', -50) + fogliaTop(306, 100, 16, 'fA', -80) + txt(299, 150, 'rami secchi', 'tb tm') +
        txt(180, 190, 'poi tutta la pianta si dissecca', 'tb tm') + txt(180, 206, 'mal secco vuol dire «malattia secca»', 'ts tm'));
      o += g('4', txt(180, 22, 'come si riconosce un ramo malato', 'tb tm') + rect(14, 50, 154, 116, 'fW sN w1', 12) + rect(184, 50, 162, 116, 'fW sN w1', 12) +
        rect(26, 92, 130, 34, 'fY sA w2', 6) + rect(30, 102, 122, 14, 'fO o8', 5) + path('M34,109 L150,109', 'sK w2 nf') +
        txt(91, 72, 'ramo tagliato', 'tb tm') + txt(91, 148, 'legno arancio-rosato', 'ts tm') + txt(91, 160, 'dentro, al taglio', 'ts tm') +
        path('M198,138 C230,118 268,104 332,76', 'sA w4 nf') + [[222, 122], [240, 114], [262, 104], [284, 94], [304, 86], [320, 80], [254, 116], [276, 106]].map(function (c) { return circ(c[0], c[1] - 3, 2.2, 'fI sW w1'); }).join('') +
        txt(265, 72, 'ramo secco', 'tb tm') + txt(265, 148, 'puntini neri (picnidi)', 'ts tm') + txt(265, 160, 'sul ramo seccato', 'ts tm') +
        txt(180, 190, 'se sospetti il mal secco, taglia il ramo e guarda dentro', 'tb tm') + txt(180, 206, 'così si distingue anche da un danno da siccità', 'ts tm'));
      var riga = function (y, t, t2) { return circ(26, y, 8, 'fL2') + spunta(26, y) + txt(44, y - 1, t, 'tb') + txt(44, y + 12, t2, 'ts'); };
      o += g('5', txt(180, 22, 'come ci si difende', 'tb tm') +
        riga(50, 'piante sane da vivaio certificato', 'e varietà più tolleranti') + riga(88, 'ferite disinfettate con rame', 'quando il clima favorisce l\'infezione') +
        riga(126, 'frangivento e reti antigrandine', 'meno grandine e vento, meno ferite') + riga(164, 'non potare con pioggia o cielo coperto', 'le spore si diffondono con questo tempo') +
        rect(20, 184, 320, 28, 'fK', 12) + txt(180, 195, 'rami malati: si tagliano e si bruciano', 'tw tb tm') + txt(180, 207, 'pianta molto malata: si toglie', 'tw ts tm'));
      return svg(o, S.mal_secco.etichetta);
    }
  };

  // ================================================================ gommosi e marciume del colletto (Phytophthora)
  S.gommosi = {
    passi: 5, etichetta: 'La gommosi e il marciume del colletto degli agrumi sono causati da Phytophthora, un organismo che vive nel terreno; attacca radici e colletto con un marciume, fa uscire gomma dal tronco e dai rami, secca la chioma e fa marcire i frutti; le piante giovani muoiono in fretta, quelle adulte vanno in declino lento; un portinnesto tollerante è la prevenzione più usata',
    svg: function () {
      var o = '';
      var zoo = function (x, y) { return ell(x, y, 5, 2.8, 'fP') + line(x - 5, y, x - 11, y + 2, 'sP w1'); };
      o += g('1', H.terra(120) + H.radici(180, 124, 1.9) + [[96, 142], [130, 168], [226, 150], [262, 176], [300, 140]].map(function (c, i) { return '<g class="deriva' + (i % 3 ? ' d' + (i % 3 + 1) : '') + '">' + zoo(c[0], c[1]) + '</g>'; }).join('') +
        rect(176, 78, 8, 46, 'fA', 2) + ell(180, 62, 32, 18, 'fL2') +
        txt(180, 22, 'un organismo che vive nel terreno', 'tb tm') + txt(180, 38, 'è un oomicete, come le peronospore', 'ts tm') +
        txt(66, 133, 'zoospore: nuotano', 'ts tm') + txt(66, 144, 'nell\'acqua del terreno', 'ts tm') + line(100, 146, 106, 150, 'sN w1') + txt(180, 204, 'Phytophthora: attacca le radici più fini', 'tb tm'));
      o += g('2', H.terra(114) + rect(166, 80, 28, 38, 'fA', 3) + rect(166, 98, 28, 20, 'fI o6', 3) + ell(180, 68, 36, 18, 'fL2') +
        path('M180,122 C170,140 150,152 128,168 M180,122 C180,142 182,156 180,176 M180,122 C190,140 210,152 232,168', 'sA w3 nf') +
        path('M128,168 l-10,6 M180,176 l-6,8 M232,168 l10,6', 'sI w3 nf') + H.ferita(172, 108) + H.ferita(190, 110) +
        txt(180, 22, 'radici e colletto: il marciume', 'tb tm') + txt(180, 38, 'il colletto è la base del tronco, a livello del suolo', 'ts tm') +
        txt(84, 104, 'colletto', 'tb tm') + line(112, 104, 164, 108, 'sN w1') + txt(278, 160, 'radici fini', 'tb tm') + txt(278, 173, 'marce e brune', 'ts tm') +
        txt(180, 206, 'marciume radicale e del colletto (foot rot)', 'tb tm'));
      var goc = function (x, y) { return goccia(x, y, 'fO'); };
      o += g('3', rect(152, 34, 56, 150, 'fA', 6) + path('M152,70 C170,76 190,64 208,70', 'sI w1 nf') + rect(176, 90, 8, 40, 'fO o8', 3) + rect(168, 120, 6, 36, 'fO o8', 3) + rect(190, 108, 6, 30, 'fO o8', 3) +
        goc(180, 134) + goc(171, 160) + goc(193, 142) +
        txt(180, 22, 'sul tronco: la gommosi', 'tb tm') + txt(86, 98, 'gomma che esce', 'tb tm') + txt(86, 112, 'dalla corteccia', 'tb tm') + line(130, 100, 174, 104, 'sN w1') +
        txt(280, 98, 'tronco e rami', 'tb tm') + txt(280, 112, 'colpiti dalla gomma', 'ts tm') + txt(180, 206, 'la corteccia si crepa e imbrunisce', 'tb tm'));
      o += g('4', H.albero(100, 178, 1.7, 'agrume') + ell(82, 108, 22, 12, 'fY o8') + ell(120, 118, 18, 9, 'fY o8') +
        circ(268, 120, 26, 'fO') + circ(268, 120, 26, 'nf sA w1') + ell(274, 124, 14, 12, 'fA') + path('M258,102 C262,96 270,96 274,100', 'sL2 w2 nf') +
        txt(180, 22, 'chioma e frutti', 'tb tm') + txt(100, 52, 'foglie gialle,', 'tb tm') + txt(100, 66, 'chioma che dirada', 'ts tm') +
        txt(268, 170, 'frutti con marciume bruno', 'tb tm') + txt(180, 206, 'a volte colpisce anche la chioma e i frutti', 'ts tm'));
      o += g('5', txt(180, 22, 'giovani e adulte, e la prevenzione', 'tb tm') + rect(10, 34, 164, 128, 'fW sN w1', 12) + rect(186, 34, 164, 128, 'fW sN w1', 12) +
        H.albero(60, 130, 0.9, 'agrume', false) + croce(108, 70, 8) + txt(92, 148, 'pianta giovane', 'tb tm') + txt(120, 124, 'muore in fretta', 'ts tm') +
        H.albero(238, 134, 1.2, 'agrume') + txt(266, 148, 'pianta adulta', 'tb tm') + txt(300, 60, 'declino lento', 'ts tm') + txt(300, 72, 'e cronico', 'ts tm') +
        rect(20, 172, 320, 42, 'fL2', 12) + txt(180, 190, 'portinnesto tollerante: la scelta più usata ed efficace', 'tw tb tm') + txt(180, 204, 'in quasi tutti i principali paesi produttori di agrumi', 'tw ts tm'));
      return svg(o, S.gommosi.etichetta);
    }
  };

  // ================================================================ nematodi
  S.nematodi = {
    passi: 5, etichetta: 'I nematodi galligeni (Meloidogyne) sono vermi microscopici del terreno: i giovani entrano nella radice vicino alla punta, camminano tra le cellule fino al cilindro dei vasi e trasformano le cellule in cellule giganti da cui si nutrono con lo stiletto; dopo 4-6 settimane la femmina depone le uova in una massa gelatinosa; sulle radici restano le galle e la pianta cresce meno e appassisce',
    svg: function () {
      var o = '';
      var verme = function (x, y, rot, s) { var d = 'M-9,0 C-5,-4 -1,4 3,0 C6,-3 8,2 10,0'; return at(x, y, '<g transform="rotate(' + (rot || 0) + ') scale(' + (s || 1) + ')">' + path(d, 'sN w4 nf') + path(d, 'sW w2 nf') + '</g>'); };
      var radice = rect(120, 40, 120, 124, 'fA o6 sA w2', 8) + path('M120,164 C120,196 150,206 180,206 C210,206 240,196 240,164Z', 'fA o6 sA w2') + path('M156,40 L204,40 L204,176 C204,190 192,196 180,196 C168,196 156,190 156,176Z', 'fL4 sL2 w1');
      o += g('1', H.terra(70) + [[66, 150, 20], [120, 184, 80], [262, 156, 150], [300, 190, 40], [60, 196, 120]].map(function (c, i) { return '<g class="deriva' + (i % 3 ? ' d' + (i % 3 + 1) : '') + '">' + verme(c[0], c[1], c[2], 1.7) + '</g>'; }).join('') +
        path('M180,70 C176,104 166,128 150,160 M180,70 C182,108 186,138 184,176 M180,70 C190,104 206,128 222,156', 'sA w3 nf') +
        txt(180, 22, 'vermi microscopici del terreno', 'tb tm') + txt(180, 40, 'si muovono nell\'acqua tra i granelli di terra', 'ts tm') + txt(180, 60, 'nematodi galligeni (Meloidogyne)', 'ts tm') +
        txt(180, 212, 'cercano le radici delle piante', 'tb tm'));
      o += g('2', radice + verme(112, 168, -20, 1.8) + path('M122,164 C132,160 142,158 152,150', 'sT w2 nf tratti') + txt(180, 22, 'entrano vicino alla punta', 'tb tm') + txt(180, 36, 'poi camminano tra le cellule', 'ts tm') +
        txt(52, 196, 'punta della radice', 'ts tm') + line(86, 194, 128, 198, 'sN w1') + txt(300, 100, 'cilindro dei vasi', 'tb tm') + txt(300, 114, 'è la loro meta', 'ts tm') + line(268, 104, 206, 104, 'sN w1'));
      o += g('3', radice + path('M122,164 C132,160 142,158 152,150 C162,146 170,130 178,112', 'sT w2 nf tratti') +
        ell(180, 112, 22, 16, 'fL3 sL2 w2') + ell(180, 112, 10, 7, 'fL2') + [[170, 108], [188, 104], [184, 118], [172, 118], [194, 114]].map(function (c) { return circ(c[0], c[1], 2, 'fS'); }).join('') +
        verme(214, 130, 40, 1.8) + line(205, 123, 194, 116, 'sN w2') +
        txt(180, 22, 'si fermano e si nutrono', 'tb tm') + txt(180, 36, 'trasformano le cellule in cellule giganti', 'ts tm') +
        txt(66, 112, 'cellula gigante', 'tb tm') + line(106, 112, 156, 112, 'sN w1') + txt(298, 150, 'stiletto', 'tb tm') + txt(298, 163, '(la «cannuccia»)', 'ts tm') + line(262, 150, 214, 128, 'sN w1') +
        txt(180, 212, 'la pianta nutre il nematode', 'tb tm'));
      var galla = function (x, y) { return circ(x, y, 14, 'fA sA w2') + ell(x, y + 17, 11, 8, 'fY sY w1') + [[x - 6, y + 16], [x, y + 20], [x + 6, y + 16], [x + 2, y + 14]].map(function (c) { return circ(c[0], c[1], 2.4, 'fW'); }).join(''); };
      o += g('4', path('M20,70 C60,76 90,80 120,84 C170,90 210,86 260,96 C290,102 320,108 346,120', 'sA w8 nf') + galla(100, 84) + galla(186, 90) + galla(268, 98) +
        txt(180, 22, 'dopo 4-6 settimane', 'tb tm') + txt(180, 38, 'la femmina adulta depone le uova', 'ts tm') +
        txt(100, 150, 'galle', 'tb tm') + txt(100, 163, 'sulla radice', 'ts tm') + txt(268, 150, 'massa di uova', 'tb tm') + txt(268, 163, 'gelatinosa', 'ts tm') + line(268, 138, 268, 126, 'sN w1') +
        txt(180, 192, 'ogni ciclo moltiplica i nematodi', 'tb tm') + txt(180, 208, 'e le radici si riempiono di galle', 'ts tm'));
      o += g('5', txt(180, 22, 'cosa si vede', 'tb tm') + rect(10, 34, 164, 150, 'fW sN w1', 12) + rect(186, 34, 164, 150, 'fW sN w1', 12) +
        H.pianta(92, 112, 1.6) + path('M78,76 C70,84 68,92 70,100', 'sA w2 nf') + txt(92, 136, 'sopra', 'tb tm') + txt(92, 150, 'cresce meno, appassisce', 'ts tm') + txt(92, 164, 'e produce meno', 'ts tm') +
        path('M268,56 C266,76 262,92 252,108 M268,56 C270,80 272,96 270,122 M268,56 C276,76 288,92 298,110', 'sA w3 nf') + [[255, 98], [270, 104], [292, 98]].map(function (c) { return circ(c[0], c[1], 5.5, 'fA sA w1'); }).join('') +
        txt(268, 136, 'sotto', 'tb tm') + txt(268, 150, 'radici con galle', 'ts tm') + txt(268, 164, 'si scavano e si guardano', 'ts tm') +
        txt(180, 206, 'senza guardare le radici la causa resta nascosta', 'ts tm'));
      return svg(o, S.nematodi.etichetta);
    }
  };

  // ================================================================ altre malattie da funghi: la patata
  S.funghi_patata = {
    passi: 5, etichetta: 'Davanti a una malattia da fungo poco nota si parte dall\'organo colpito: foglia, stelo e colletto, radici e vasi, tubero; sulla foglia l\'alternaria fa anelli concentrici a bersaglio e riduce la superficie che fa fotosintesi, per cui i tuberi sono meno e più piccoli; la rizoctonia vive nel terreno e nel seme e causa cancro dello stelo e black scurf; la verticilliosi, o potato early dying, è tra le malattie più dannose e peggiora con i nematodi delle lesioni radicali; sul tubero il silver scurf è un difetto della buccia con più umidità del suolo e il marciume secco da Fusarium è una malattia di post-raccolta',
    svg: function () {
      var o = '';
      var N = function (v) { return Math.round(v * 10) / 10; };
      var P2 = function (i, inner) { return rect(8 + i * 178, 44, 166, 122, 'fW sN w1', 10) + inner; };
      var P3 = function (i, inner) { return rect(8 + i * 118, 46, 108, 116, 'fW sN w1', 10) + inner; };
      var verme = function (x, y, rot, s) { var d = 'M-9,0 C-5,-4 -1,4 3,0 C6,-3 8,2 10,0'; return at(x, y, '<g transform="rotate(' + (rot || 0) + ') scale(' + (s || 1) + ')">' + path(d, 'sN w4 nf') + path(d, 'sW w2 nf') + '</g>'); };
      var tubero = function (x, y, rx, ry, c) { return ell(x, y, rx, ry, (c || 'fA') + ' sA w1') + circ(N(x - rx * 0.4), N(y - ry * 0.2), 1, 'fW o6') + circ(N(x + rx * 0.3), N(y + ry * 0.3), 1, 'fW o6'); };
      var pianta = function (cx) { return line(cx, 118, cx, 62, 'sL2 w3') + fogliaTop(cx, 100, 40, 'fL3', -32) + fogliaTop(cx, 90, 40, 'fL3', -148) + fogliaTop(cx, 78, 36, 'fL3', -58) + fogliaTop(cx, 68, 34, 'fL3', -122); };
      o += g('1', txt(180, 20, 'sulla patata: dove sta il danno?', 'tb tm') + txt(180, 36, 'ogni organo dà indizi diversi', 'ts tm') +
        H.terra(118) + pianta(100) + path('M100,118 C92,132 84,140 76,150 M100,118 C100,134 100,142 100,152 M100,118 C108,132 116,140 124,150', 'sA w2 nf') +
        tubero(70, 168, 15, 10) + tubero(106, 176, 17, 11) + tubero(142, 166, 13, 9) +
        H.numero(150, 74, 1) + H.numero(122, 114, 2) + H.numero(64, 138, 3) + H.numero(160, 190, 4) +
        H.numero(218, 58, 1) + txt(232, 56, 'foglia', 'tb') + txt(232, 68, 'alternaria', 'ts') +
        H.numero(218, 94, 2) + txt(232, 92, 'stelo e colletto', 'tb') + txt(232, 104, 'rizoctonia', 'ts') +
        H.numero(218, 130, 3) + txt(232, 128, 'radici e vasi', 'tb') + txt(232, 140, 'verticilliosi', 'ts') +
        H.numero(218, 166, 4) + txt(232, 164, 'tubero', 'tb') + txt(232, 176, 'silver scurf e marciumi', 'ts'));
      o += g('2', txt(180, 20, 'sulla foglia: alternaria', 'tb tm') + txt(180, 36, 'anelli concentrici, l\'effetto «bersaglio»', 'ts tm') +
        rect(8, 44, 170, 130, 'fW sN w1', 10) + fogliaTop(20, 112, 146, 'fL3', 0) + H.segno('anelli', 60, 104, 9) + H.segno('anelli', 94, 116, 10) + H.segno('anelli', 124, 102, 8) + txt(93, 62, 'anelli concentrici', 'tb tm') + txt(93, 164, 'meno foglia che fa fotosintesi', 'ts tm') +
        rect(186, 44, 166, 130, 'fW sN w1', 10) + txt(269, 62, 'tuberi', 'tb tm') + txt(228, 78, 'senza alternaria', 'ts tm') + tubero(204, 100, 13, 9) + tubero(230, 104, 13, 9) + tubero(256, 100, 13, 9) +
        txt(310, 78, 'con alternaria', 'ts tm') + tubero(300, 102, 8, 6) + tubero(318, 106, 8, 6) + arrow(272, 124, 296, 124, 'K') + txt(269, 150, 'meno numerosi e più piccoli', 'ts tm') +
        txt(180, 196, 'diffusa e molto dannosa secondo varietà, meteo e inoculo', 'tb tm') + txt(180, 212, 'riduce la superficie verde della pianta', 'ts tm'));
      o += g('3', txt(180, 20, 'stelo e colletto: rizoctonia', 'tb tm') + txt(180, 36, 'Rhizoctonia solani: nel terreno e nel seme', 'ts tm') +
        P3(0, txt(62, 62, 'cancro dello stelo', 'tb tm') + rect(54, 76, 16, 66, 'fL4 sL2 w1', 4) + ell(62, 118, 9, 14, 'fA sA w1') + ell(62, 118, 4.4, 8, 'fI o6') + rect(10, 142, 104, 16, 'fA o3')) +
        P3(1, txt(180, 62, 'black scurf', 'tb tm') + tubero(180, 106, 32, 22) + [[162, 96, 5, 3], [178, 90, 6, 3.4], [196, 100, 5, 3], [170, 112, 6, 3.4], [190, 116, 5, 3], [180, 104, 4, 2.6]].map(function (p) { return ell(p[0], p[1], p[2], p[3], 'fI'); }).join('') + txt(180, 146, 'croste nere', 'ts tm') + txt(180, 158, 'sul tubero', 'ts tm')) +
        P3(2, txt(298, 62, 'ife e sclerozi', 'tb tm') + H.ifa(262, 96, 36, -10) + H.ifa(266, 112, 30, 12) + [[304, 90], [316, 100], [310, 112], [322, 108]].map(function (p) { return circ(p[0], p[1], 3.4, 'fI'); }).join('') + txt(298, 142, 'il fungo resiste', 'ts tm') + txt(298, 154, 'con gli sclerozi', 'ts tm')) +
        txt(180, 186, 'viaggia con i tuberi da seme', 'tb tm') + txt(180, 202, 'perdita di resa e di qualità', 'ts tm'));
      o += g('4', txt(180, 20, 'radici e vasi: verticilliosi', 'tb tm') + txt(180, 36, 'Verticillium dahliae e V. albo-atrum', 'ts tm') +
        P2(0, txt(91, 62, 'appassimento', 'tb tm') + rect(10, 126, 162, 38, 'fA o3') + line(91, 128, 91, 84, 'sL2 w3') + fogliaTop(91, 92, 34, 'fA o8', 150) + fogliaTop(91, 92, 34, 'fA o8', 30) + fogliaTop(91, 104, 30, 'fY o8', 160) + fogliaTop(91, 104, 30, 'fY o8', 20) + path('M91,128 C86,140 80,146 74,154 M91,128 C94,140 100,146 106,154', 'sA w2 nf') + txt(91, 158, 'la pianta appassisce', 'ts tm')) +
        P2(1, txt(269, 62, 'nematodi delle lesioni', 'tb tm') + rect(188, 76, 162, 80, 'fA o3') + path('M269,78 C262,98 252,112 240,128 M269,78 C270,100 270,112 270,132 M269,78 C278,98 288,112 300,128', 'sA w3 nf') +
          verme(246, 116, -30, 1.4) + verme(296, 114, 40, 1.4) + verme(270, 132, 10, 1.4) + txt(269, 158, 'peggio con Pratylenchus', 'ts tm')) +
        txt(180, 192, 'potato early dying', 'tb tm') + txt(180, 208, 'una delle malattie più dannose: la resa cala', 'ts tm'));
      o += g('5', txt(180, 20, 'sul tubero: silver scurf e marciumi', 'tb tm') + txt(180, 36, 'due problemi diversi della buccia e della polpa', 'ts tm') +
        P2(0, txt(91, 62, 'silver scurf', 'tb tm') + tubero(91, 106, 38, 26) + ell(76, 96, 14, 8, 'fG o8') + ell(102, 112, 16, 9, 'fG o8') + ell(90, 118, 10, 6, 'fG o8') + goccia(48, 74, 'fP') + goccia(60, 80, 'fP') + goccia(134, 76, 'fP') + txt(91, 152, 'difetto della buccia', 'ts tm') + txt(91, 164, 'più umidità, più incidenza', 'ts tm')) +
        P2(1, txt(269, 62, 'marciume secco', 'tb tm') + tubero(269, 100, 38, 26) + ell(256, 100, 18, 13, 'fA o6 sA w1') + path('M242,100 C250,92 262,92 270,100 M246,106 C254,98 264,98 270,106', 'nf sN w1') + circ(250, 98, 2, 'fW') + circ(262, 106, 2, 'fW') +
          rect(226, 132, 86, 16, 'fA sA w1', 2) + path('M240,132 L240,148 M254,132 L254,148 M268,132 L268,148 M282,132 L282,148 M296,132 L296,148', 'nf sA w1') + txt(269, 160, 'Fusarium, in magazzino', 'ts tm')) +
        txt(180, 192, 'silver scurf: difetto della buccia', 'tb tm') + txt(180, 208, 'marciume secco: malattia di post-raccolta, con perdite', 'ts tm'));
      return svg(o, S.funghi_patata.etichetta);
    }
  };

  function P_albero(x, y, s) { return H.albero(x, y, s, 'frutteto'); }
  function P_frutto(x, y, r) { return H.frutto(x, y, r, 'fL3'); }
})(typeof window !== 'undefined' ? window : this);
