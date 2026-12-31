/* Schemi animati sulla Calabria (colture, periodi, zone): si aggiungono alle scene di app/lezioni_scene.js (stesse regole:
   viewBox 360 x 220, passi con data-p). I testi delle lezioni sono in configs/lezioni_calabria.yaml.
   Il contorno della regione è uno schema semplificato, non in scala; i numeri scritti nei disegni sono quelli dei documenti
   citati nelle lezioni (ARSAC e Disciplinare). */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  if (typeof module !== 'undefined' && module.exports) require('./lezioni_scene_pezzi.js');
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, arrow = H.arrow, svg = H.svg;
  var fogliaTop = H.fogliaTop, scala = H.scala, goccia = H.goccia, afide = H.afide, spora = H.spora;
  var N = function (v) { return Math.round(v * 10) / 10; };

  var K = {};

  // ---------------------------------------------------------------- pezzi comuni
  // titolo e sottotitolo in alto
  K.titolo = function (t, s) { return txt(180, 16, t, 'tb tm') + (s ? txt(180, 29, s, 'ts tm') : ''); };
  // righe di testo (una sotto l'altra); c = classi del testo (con «tm» sono centrate su x)
  K.righe = function (x, y, righe, c, dy) { return righe.map(function (r, i) { return txt(x, y + i * (dy || 11.5), r, c || 'ts tm'); }).join(''); };
  // scheda con bordo
  K.scheda = function (x, y, w, h, c) { return rect(x, y, w, h, (c || 'fW') + ' sN w1', 9); };

  // contorno semplificato della Calabria (schema non in scala): x verso est, y verso sud, nel riquadro 93 x 165
  var CONTORNO = 'M14.2,16.1 L13.1,25.6 L14.2,34.4 L22.7,47.6 L27.8,57.9 L29.5,74.7 L35.2,84.2 L38,90.1 L34.6,102.6 L22.7,109.9 L15.9,112.1 L18.7,119.4 L19.9,126 L17,131.1 L9.6,139.2 L5.1,141.4 L5.1,150.2 L7.4,161.2 L22.7,163.4 L28.9,163.4 L34.1,153.8 L39.7,139.9 L48.2,124.5 L56.8,107 L60.7,97.4 L71,89.4 L82.3,87.9 L88,91.6 L92.5,82.1 L89.1,69.6 L90.8,54.9 L79.5,44 L59.6,38.8 L53.9,29.3 L56.8,18.3 L60.7,3.7 L42.6,12.5 L28.4,11Z';
  // posizioni sulla mappa (stesso riquadro, ricavate da latitudine e longitudine: sono indicative)
  var Z = {
    a1: [39.7, 62.3], a2: [65.3, 40.3], a3: [39.7, 86.4], a4: [59.6, 95.2], a5: [79.5, 71.1], a6: [17, 153.8], a7: [24.4, 126.7], a8: [41.4, 134.1],
    sibari: [51.1, 31.5], cedri: [16, 26], reggio_ion: [43, 133], pollino: [34.1, 16.1], sila: [56.8, 62.3], serre: [45.4, 117.2], aspromonte: [22.7, 141.4],
    crati: [37, 47]
  };
  K.Z = Z;
  var monte = function (p) { return path('M' + N(p[0] - 5) + ',' + N(p[1] + 3.5) + ' L' + p[0] + ',' + N(p[1] - 4) + ' L' + N(p[0] + 5) + ',' + N(p[1] + 3.5) + 'Z', 'fA o6'); };
  // la regione: (x, y) è l'angolo in alto a sinistra del riquadro, s la scala
  K.regione = function (x, y, s) {
    return at(x, y, scala(s || 1, path(CONTORNO, 'fL4 sL2 w2') + monte(Z.pollino) + monte(Z.sila) + monte(Z.serre) + monte(Z.aspromonte)));
  };
  // punto sulla mappa (p in coordinate del riquadro, s la scala della regione)
  K.punto = function (x, y, p, s, cls, r) { return circ(N(x + p[0] * s), N(y + p[1] * s), r || 4, (cls || 'fK') + ' sW w1'); };
  K.numero = function (x, y, p, s, n) { var cx = N(x + p[0] * s), cy = N(y + p[1] * s); return circ(cx, cy, 6.5, 'fP sW w1') + txt(cx, cy + 3.6, String(n), 'tw tb tm'); };

  // barre orizzontali: righe = [etichetta, valore, testo, classe del colore]
  K.barre = function (x, y, righe, max, wmax, dy, cls, lw) {
    lw = lw || 62;
    var s = '';
    righe.forEach(function (r, i) {
      var yy = y + i * (dy || 15), w = Math.max(r[1] > 0 ? 2 : 0, N(r[1] / max * wmax));
      s += txt(x + lw, yy + 8, r[0], 'ts te') + (w ? rect(x + lw + 5, yy, w, 10, r[3] || cls || 'fP', 3) : '') + txt(N(x + lw + 9 + w), yy + 8.5, r[2], 'ts');
    });
    return s;
  };

  // calendario: asse dei 12 mesi e una riga per ogni avversità.
  // posizioni continue: il mese m va da m a m+1 (7.7 = fine luglio, 10 = fine settembre);
  // righe = [{n: nome, b: [[dal, al, classe, chiaro]], m: [[posizione, classe]]}]; «chiaro» = periodo indicativo, non scritto dalla fonte
  K.calendario = function (righe, o) {
    o = o || {};
    var x0 = o.x0 || 116, w = o.w || 236, y0 = o.y0 || 36, rh = o.rh || 15, cw = w / 12, s = '', i, yEnd = y0 + 14 + 6 + righe.length * rh;
    s += H.mesi(x0, y0, w, [], 14);
    for (i = 0; i <= 12; i++) s += line(N(x0 + i * cw), y0 + 14, N(x0 + i * cw), yEnd - 3, 'sN w1 o3');
    righe.forEach(function (r, k) {
      var yb = y0 + 14 + 9 + k * rh;
      s += txt(x0 - 6, yb + 7, r.n, 'ts te');
      (r.b || []).forEach(function (b) { s += rect(N(x0 + (b[0] - 1) * cw + 1), yb, N((b[1] - b[0]) * cw - 2), 9, b[2] + (b[3] ? ' o3' : ''), 4); });
      (r.m || []).forEach(function (m) { s += circ(N(x0 + (m[0] - 1) * cw), yb + 4.5, 4.8, (m[1] || 'fY') + ' sN w1'); });
    });
    return s;
  };
  // legenda del calendario: voci = [classe, testo, chiaro]
  K.legenda = function (y, voci) {
    var s = '', x = 12;
    voci.forEach(function (v) { s += rect(x, y - 7, 16, 8, v[0] + (v[2] ? ' o3' : ''), 4) + txt(x + 21, y, v[1], 'ts'); x += 38 + v[1].length * 4.9; });
    return s;
  };

  // frutto: cerchio con riflesso (r = raggio)
  K.frutto = function (x, y, r, c) { return circ(x, y, N(r), c + ' sW w1') + ell(N(x - r * 0.3), N(y - r * 0.35), N(r * 0.22), N(r * 0.14), 'fW o6', -30); };

  // ---------------------------------------------------------------- icone piccole (centrate su x, y)
  K.scudo = function (x, y, c) { return at(x, y, path('M0,-10 L9,-6.5 V1 C9,7 5,11 0,13.5 C-5,11 -9,7 -9,1 V-6.5 Z', (c || 'fCu') + ' sN w1')); };
  K.acaro = function (x, y) {
    var l = '', i;
    for (i = 0; i < 4; i++) l += line(-5, N(-5 + i * 3.4), -11, N(-8 + i * 4.4), 'sK w1') + line(5, N(-5 + i * 3.4), 11, N(-8 + i * 4.4), 'sK w1');
    return at(x, y, l + ell(0, 0, 6.5, 8, 'fK sW w1') + circ(-2.2, -2.5, 1.2, 'fW') + circ(2.2, -2.5, 1.2, 'fW'));
  };
  K.fulmine = function (x, y) { return at(x, y, path('M3,-11 L-6,2 H0 L-3,11 L7,-3 H1 Z', 'fY sN w1')); };
  K.dentro = function (x, y) {
    return at(x, y, line(0, 11, 0, -9, 'sL2 w3') + fogliaTop(1, -4, 9, 'fL3', -30) + fogliaTop(-1, 1, 9, 'fL3', 210) + arrow(-9, 9, -9, -3, 'P') + arrow(9, -9, 9, 3, 'P'));
  };
  K.gocciaFerro = function (x, y) { return goccia(x, y, 'fP'); };
  // foglia con macchie scure (n macchie)
  K.fogliaMacchie = function (x, y, n) {
    var s = fogliaTop(x - 16, y + 6, 32, 'fL3', -20), i, p = [[-4, 3], [3, -1], [8, 4], [0, -5]];
    for (i = 0; i < n; i++) s += circ(N(x + p[i][0]), N(y + p[i][1]), 2.2, 'fA');
    return s;
  };
  K.ramo = function (x, y) { return line(x - 16, y + 8, x + 16, y - 6, 'sA w3') + fogliaTop(x - 6, y + 4, 10, 'fY o8', -50) + fogliaTop(x + 4, y, 10, 'fY o8', -40) + fogliaTop(x - 12, y + 6, 9, 'fA', 40); };
  K.fruttoMarcio = function (x, y) { return circ(x, y, 12, 'fO sW w1') + ell(x, N(y + 8), 9, 5, 'fA o8') + circ(N(x - 3), N(y + 9), 1.6, 'fI'); };
  K.fruttoAcqua = function (x, y) { return circ(x, y, 12, 'fO sW w1') + ell(N(x + 2), N(y + 1), 7, 5, 'fC1 o6') + ell(N(x - 3), N(y - 6), 3, 2, 'fW o6', -30); };

  // fiore giallo; pomodoro (frutto con il picciolo); foglia con la mina scavata dalla larva
  K.fiore = function (x, y) { var s = '', i, a; for (i = 0; i < 5; i++) { a = i * 72 * Math.PI / 180; s += circ(N(x + 5 * Math.sin(a)), N(y - 5 * Math.cos(a)), 3.4, 'fY sN w1'); } return s + circ(x, y, 2.6, 'fO'); };
  K.pomodoro = function (x, y, r, c) { return K.frutto(x, y, r, c) + line(x, N(y - r), x, N(y - r - 4), 'sL2 w2') + fogliaTop(N(x - 4), N(y - r - 2), 8, 'fL3', -20); };
  K.minatrice = function (x, y) { return fogliaTop(x - 14, y + 4, 28, 'fL3', -15) + path('M' + (x - 8) + ',' + (y + 2) + ' q3,-5 6,0 t6,0 t6,0', 'sA w1 nf'); };

  // scheda con icona accanto al titolo e righe di testo sotto: (x, y, w, h, titolo, icona già disegnata, righe)
  K.famiglia = function (x, y, w, h, titolo, icona, righe) {
    return K.scheda(x, y, w, h) + icona + txt(x + 32, y + 17, titolo, 'tb') + K.righe(x + 9, y + 34, righe, 'ts', 11);
  };

  // scheda di una malattia: titolo, due righe e, in basso al centro, il disegno (iconaFn riceve il centro)
  K.malattia = function (x, y, w, h, titolo, righe, iconaFn) {
    return K.scheda(x, y, w, h) + txt(x + 9, y + 16, titolo, 'tb') + K.righe(x + 9, y + 31, righe, 'ts', 11) + iconaFn(N(x + w / 2), N(y + h - 20));
  };

  // ================================================================ la Calabria a zone
  S.cal_zone = {
    passi: 6, etichetta: 'La Calabria a zone: le otto aree dei bollettini ARSAC; gli ettari di agrumi per provincia; pomodoro da industria e drupacee; i giorni a 35 gradi o più sulla costa e all\'interno; la quota che sposta le date degli insetti; tre abitudini per ogni zona',
    svg: function () {
      var o = '';
      var AREE = ['Cosenza tirrenica', 'Cosenza ionica', 'Piana di Lamezia', 'Catanzarese', 'Crotonese', 'Ionio reggino', 'Tirreno reggino', 'Locride'];
      // 1: otto aree
      o += g('1', K.regione(10, 44, 1) + K.titolo('otto aree per i bollettini ARSAC', 'ognuna ha il suo clima e il suo calendario') +
        [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return K.numero(10, 44, Z['a' + n], 1, n); }).join('') +
        AREE.map(function (a, k) { return circ(128, 56 + k * 18, 6.5, 'fP sW w1') + txt(128, 59.6 + k * 18, String(k + 1), 'tw tb tm') + txt(140, 60 + k * 18, a, 't'); }).join('') +
        txt(240, 205, 'schema non in scala', 'ts tm'));
      // 2: agrumi per provincia
      o += g('2', K.regione(10, 44, 1) + K.titolo('agrumi: ettari per provincia', 'bilancio fitosanitario ARSAC 2024-2025') +
        K.punto(10, 44, Z.sibari, 1, 'fO', 5) + K.punto(10, 44, Z.reggio_ion, 1, 'fY', 5) + K.punto(10, 44, Z.cedri, 1, 'fL2', 5) +
        K.barre(112, 48, [['Cosenza', 13064, '13.064 ha', 'fO'], ['Reggio C.', 11053, '11.053 ha', 'fO'], ['Catanzaro', 2906, '2.906 ha', 'fO'], ['Vibo Valentia', 1669, '1.669 ha', 'fO'], ['Crotone', 1140, '1.140 ha', 'fO']], 13064, 110, 17, 'fO', 66) +
        circ(120, 156, 4, 'fO sW w1') + txt(128, 159, 'clementine: soprattutto il Cosentino (7.312 ha)', 'ts') +
        circ(120, 172, 4, 'fY sW w1') + txt(128, 175, 'bergamotto: costa ionica reggina', 'ts') +
        circ(120, 188, 4, 'fL2 sW w1') + txt(128, 191, 'cedro: Riviera dei Cedri (Tortora-Diamante)', 'ts'));
      // 3: pomodoro e drupacee
      o += g('3', K.titolo('pomodoro da industria e frutta estiva', 'dati ARSAC: ettari') +
        txt(12, 50, 'pomodoro da industria: 1.610 ha (2024: 1.290 ha)', 'tb') +
        K.barre(8, 56, [['Crotone', 1100, '1.100 ha', 'fK'], ['Catanzaro', 300, '300 ha', 'fK'], ['Cosenza', 150, '150 ha', 'fK'], ['Vibo V.', 40, '40 ha', 'fK'], ['Reggio C.', 20, '20 ha', 'fK']], 1100, 190, 13, 'fK', 52) +
        txt(12, 140, 'drupacee, soprattutto nella Piana di Sibari', 'tb') +
        K.barre(8, 146, [['pesco', 1800, '1.800 ha', 'fO'], ['nettarine', 1200, '1.200 ha', 'fO'], ['albicocco', 400, '400 ha', 'fO'], ['ciliegio', 200, '200 ha', 'fO'], ['susino', 100, '100 ha', 'fO']], 1800, 190, 13, 'fO', 52));
      // 4: costa e interno
      o += g('4', K.titolo('costa e interno: giorni a 35 °C o più', 'pomodoro da industria, stazioni meteo ARSAC') +
        H.sole(330, 30, 8) +
        txt(12, 52, '2024 (aprile-settembre)', 'tb') +
        K.barre(8, 58, [['Valle del Crati', 69, '69 giorni', 'fK'], ['costa Crotonese', 27, '27 giorni', 'fO']], 69, 170, 17, 'fK', 78) +
        txt(12, 106, '2025 (aprile-agosto)', 'tb') +
        K.barre(8, 112, [['Valle del Crati', 52, '52 giorni', 'fK'], ['costa Crotonese', 19, '19 giorni', 'fO']], 69, 170, 17, 'fK', 78) +
        K.scheda(12, 152, 336, 58) + K.righe(180, 168, ['a 40 °C o più: 14 giorni (2024) e 6 (2025) nella Valle del Crati,', 'nessuno nelle aree costiere del Crotonese e del Catanzarese ionico'], 'ts tm', 13) +
        txt(180, 199, 'nel 2025 il caldo secco ha favorito i ragnetti', 'tb tm'));
      // 5: la quota sposta le date (asse in giorni, da inizio giugno a metà luglio)
      var X = function (d) { return N(84 + (d - 1) * 6.5); };
      o += g('5', K.titolo('la quota sposta le date', 'tignoletta della vite: larve del secondo volo (Crotonese)') +
        rect(X(11), 40, N(10 * 6.5), 86, 'fY o3', 4) + txt(N((X(11) + X(21)) / 2), 52, 'seconda decade', 'ts tm') +
        txt(78, 76, 'pianura', 'ts te') + circ(X(11), 72, 6, 'fK sN w1') + txt(N(X(11) + 12), 76, 'larve dalla seconda decade', 'ts') +
        txt(78, 108, 'alta collina', 'ts te') + line(X(11), 104, X(18), 104, 'sN w1') + line(X(11), 99, X(11), 109, 'sN w1') + circ(X(18), 104, 6, 'fO sN w1') +
        txt(N((X(11) + X(18)) / 2), 96, 'circa 7 giorni', 'ts tm') + txt(N(X(18) + 12), 108, 'dopo la pianura', 'ts') +
        line(84, 130, 344, 130, 'sN w1') +
        [[1, '1 giu'], [11, '11'], [21, '21'], [31, '1 lug'], [41, '11']].map(function (t) { return line(X(t[0]), 126, X(t[0]), 134, 'sN w1') + txt(X(t[0]), 145, t[1], 'ts tm'); }).join('') +
        K.scheda(20, 156, 320, 50) + K.righe(180, 172, ['stesso insetto, zone diverse, date diverse:', 'si decide con le trappole del proprio campo'], 'ts tm', 13));
      // 6: come usare le zone
      var voce = function (y, n, t1, t2) { return K.scheda(14, y, 332, 44) + circ(34, y + 22, 9, 'fP sW w1') + txt(34, y + 25.6, String(n), 'tw tb tm') + txt(52, y + 19, t1, 'tb') + txt(52, y + 33, t2, 'ts'); };
      o += g('6', K.titolo('tre abitudini per ogni zona') +
        voce(40, 1, 'leggi il bollettino ARSAC della tua area', 'otto aree: dal Tirreno cosentino alla Locride') +
        voce(92, 2, 'guarda trappole, foglie e frutti nel tuo campo', 'il monitoraggio dice se si è sopra la soglia') +
        voce(144, 3, 'confronta con l\'anno scorso', 'pomodoro 2024 e 2025: problemi diversi') +
        txt(180, 206, 'dosi e limiti restano quelli dell\'etichetta e del Disciplinare', 'ts tm'));
      return svg(o, S.cal_zone.etichetta);
    }
  };

  // ================================================================ agrumi in Calabria
  S.cal_agrumi = {
    passi: 6, etichetta: 'Agrumi in Calabria: arance, clementine, limoni, mandarini, bergamotto e cedro; gli insetti e gli acari mese per mese; le malattie e i danni (antracnosi, mal secco, allupatura, macchia d\'acqua); le zone dove pesano di più; la lotta con monitoraggio e soglia; rame, sistemici, acaricidi e piretroide con i prodotti Gowan, Mormino e AIFAR',
    svg: function () {
      var o = '';
      // 1: gli agrumi, area dei cerchi proporzionale agli ettari
      var r = function (ha) { return Math.sqrt(ha) / 4.8; };
      o += g('1', K.titolo('gli agrumi della Calabria', 'l\'area del cerchio è proporzionale agli ettari (ARSAC 2024-2025)') +
        K.frutto(62, 84, r(11318), 'fO') + txt(62, 120, 'arance', 'tb tm') + txt(62, 133, '11.318 ha', 'ts tm') +
        K.frutto(152, 84, r(10064), 'fY') + txt(152, 120, 'clementine', 'tb tm') + txt(152, 133, '10.064 ha', 'ts tm') +
        K.frutto(224, 90, r(1467), 'fL2') + txt(224, 120, 'limoni', 'tb tm') + txt(224, 133, '1.467 ha', 'ts tm') +
        K.frutto(284, 90, r(1394), 'fO') + txt(284, 120, 'mandarini', 'tb tm') + txt(284, 133, '1.394 ha', 'ts tm') +
        K.scheda(14, 146, 332, 62) +
        K.frutto(34, 168, r(1500), 'fY') + txt(52, 165, 'bergamotto: 1.500 ha sulla costa ionica reggina', 'tb') + txt(52, 177, 'da Monasterace a Villa San Giovanni', 'ts') +
        K.frutto(34, 194, r(65), 'fL2') + txt(52, 192, 'cedro: 65 ha sulla Riviera dei Cedri', 'tb') + txt(52, 203, 'sulla costa tirrenica cosentina, fra Tortora e Diamante', 'ts'));
      // 2: gli insetti e gli acari
      o += g('2', K.titolo('insetti e acari: i mesi', 'bilanci ARSAC 2024 e 2025 (pieno) e corso dell\'app (chiaro)') +
        K.calendario([
          { n: 'ragnetto rosso 2024', b: [[6, 10, 'fK']] },
          { n: 'ragnetto rosso 2025', b: [[7.7, 10, 'fK']] },
          { n: 'ragno rosso 2024', b: [[10.7, 12, 'fK']] },
          { n: 'minatrice serpentina', m: [[6.1, 'fY']] },
          { n: 'mosca: attract and kill', m: [[8.8, 'fY']] },
          { n: 'afidi (indicativo)', b: [[3, 6, 'fO', 1]] },
          { n: 'cocciniglie giovani', b: [[6, 8, 'fO', 1]] }
        ], { y0: 34 }) +
        K.legenda(180, [['fK', 'periodo ARSAC'], ['fO', 'indicativo', 1], ['fY', 'dal giorno in poi']]) +
        txt(180, 200, 'nel 2025 caldo secco: ragnetto in agosto e settembre', 'tb tm') + txt(180, 213, 'pieno = ARSAC, chiaro = indicativo (corso dell\'app)', 'ts tm'));
      // 3: le malattie e i danni
      o += g('3', K.titolo('malattie e danni: quando e dove') +
        K.malattia(8, 36, 168, 78, 'antracnosi', ['clementine di Sibari: foglie', 'agire alla ripresa vegetativa'], function (cx, cy) { return K.fogliaMacchie(cx, cy - 4, 3); }) +
        K.malattia(184, 36, 168, 78, 'mal secco', ['grave sul limone', 'togliere i rami a luglio-agosto'], function (cx, cy) { return K.ramo(cx, cy); }) +
        K.malattia(8, 120, 168, 78, 'allupatura', ['2024 difficile da metà novembre', 'rame solo sulla chioma bassa'], function (cx, cy) { return K.fruttoMarcio(cx, cy - 2); }) +
        K.malattia(184, 120, 168, 78, 'macchia d\'acqua', ['clementine 2024: perdite 25-30%', 'dopo piogge abbondanti'], function (cx, cy) { return K.fruttoAcqua(cx, cy - 2); }) +
        txt(180, 212, 'ARSAC 2024-2025: tristeza non trovata nei monitoraggi', 'ts tm'));
      // 4: le zone
      o += g('4', K.regione(10, 44, 1) + K.titolo('dove pesa di più', 'ARSAC: Sibaritide, Reggino e comuni dell\'aleurodide') +
        K.punto(10, 44, Z.sibari, 1, 'fY', 5) + K.punto(10, 44, Z.reggio_ion, 1, 'fO', 5) + K.punto(10, 44, Z.cedri, 1, 'fL2', 5) +
        [[20, 126.3], [23.8, 127.5], [33, 144.2], [35.3, 146.7], [35, 86.7], [36, 59.8], [54.7, 40.6]].map(function (p) { return circ(N(10 + p[0]), N(44 + p[1]), 2.6, 'fK sW w1'); }).join('') +
        circ(122, 62, 5, 'fY sW w1') + txt(132, 65, 'clementine: Cosentino e Sibari', 'tb') + txt(132, 77, 'antracnosi sulle foglie a Sibari', 'ts') +
        circ(122, 98, 5, 'fO sW w1') + txt(132, 101, 'arance e bergamotto: Reggino', 'tb') + txt(132, 113, '5.451 ettari di arance in provincia', 'ts') +
        circ(122, 134, 4, 'fK sW w1') + txt(132, 137, 'aleurodide spinoso: sette comuni', 'tb') + txt(132, 149, 'decreto 10918 (25 luglio 2025)', 'ts') +
        circ(122, 170, 5, 'fL2 sW w1') + txt(132, 173, 'cedro: Riviera dei Cedri', 'tb') + txt(132, 185, 'costa tirrenica cosentina', 'ts') +
        txt(240, 206, 'i punti sono indicativi', 'ts tm'));
      // 5: la lotta
      var tappa = function (x, n, t1, t2) { return K.scheda(x, 38, 80, 66) + circ(x + 40, 54, 9, 'fP sW w1') + txt(x + 40, 57.6, String(n), 'tw tb tm') + txt(x + 40, 78, t1, 'tb tm') + txt(x + 40, 91, t2, 'ts tm'); };
      var foglia = function (x, y, n) { var s = fogliaTop(x - 14, y + 4, 28, 'fL3', -15), i, p = [[-5, 3], [2, 0], [6, 5], [-1, -3], [4, -2]]; for (i = 0; i < n; i++) s += circ(N(x + p[i][0]), N(y + p[i][1]), 1.7, 'fK'); return s; };
      o += g('5', K.titolo('prima si guarda, poi si conta', 'soglie dei bilanci ARSAC per i ragnetti') +
        tappa(10, 1, 'guarda', 'foglie e frutti') + tappa(98, 2, 'conta', 'foglie con acari') + tappa(186, 3, 'confronta', 'con la soglia') + tappa(274, 4, 'scegli', 'il mezzo giusto') +
        arrow(92, 70, 98, 70, 'N') + arrow(180, 70, 186, 70, 'N') + arrow(268, 70, 274, 70, 'N') +
        K.scheda(10, 112, 168, 92) + txt(94, 128, 'Tetranychus (ragnetto rosso)', 'tb tm') + foglia(52, 152, 4) + K.righe(130, 150, ['10% di foglie con', 'forme mobili e', '2% di frutti'], 'ts tm', 12) +
        K.scheda(182, 112, 168, 92) + txt(266, 128, 'Panonychus (ragno rosso)', 'tb tm') + foglia(224, 152, 5) + K.righe(302, 150, ['30% di foglie o', '3 acari per foglia'], 'ts tm', 12) +
        txt(94, 196, 'sotto soglia: niente trattamento', 'ts tm') + txt(266, 196, 'sotto soglia: niente trattamento', 'ts tm'));
      // 6: cosa si usa
      o += g('6', K.titolo('cosa si usa e come agisce', 'dosi, epoche e intervalli: solo etichetta e Disciplinare') +
        K.famiglia(8, 36, 168, 70, 'rame', K.scudo(24, 49), ['scudo: blocca i germi fuori', 'Gowan: Airone, Grifon, Cuproram,', 'Bussola, Iperion, Basiram', 'Mormino: Cuprizol, Cuthiol']) +
        K.famiglia(184, 36, 168, 70, 'fosfonato e metalaxil', K.dentro(202, 49), ['entrano e proteggono da dentro', 'Gowan: Cuneb (fosfonato)', 'e Kasko Met (metalaxil)']) +
        K.famiglia(8, 110, 168, 70, 'acari', K.acaro(24, 123), ['piridaben: toglie l\'energia', 'exitiazox: ferma uova e larve', 'Gowan: Sanmite, Tenor']) +
        K.famiglia(184, 110, 168, 70, 'cocciniglia rossa', K.fulmine(202, 123), ['piretroide: agisce sul nervo', 'Gowan: Forza (lambda-cialotrina)', 'api e utili: leggi l\'etichetta']) +
        K.scheda(8, 184, 344, 30) + K.righe(180, 197, ['ferro e magnesio, dopo la diagnosi: AIFAR Ferrochelato, Ferquel;', 'Mormino Ferro Magnesio, Mg Act+'], 'ts tm', 10.5));
      return svg(o, S.cal_agrumi.etichetta);
    }
  };

  // ================================================================ pomodoro da industria in Calabria
  S.cal_pomodoro = {
    passi: 6, etichetta: 'Pomodoro da industria in Calabria: le quattro zone e gli ettari; peronospora e alternaria nelle fasi della coltura nel 2024 e nel 2025; giorni con foglie bagnate e giorni caldi sulla costa e nella Valle del Crati; Helicoverpa, Tuta e ragnetti per zona; il rischio di resistenza dei fungicidi con i prodotti Gowan e Mormino; gli insetticidi revocati e quelli che restano',
    svg: function () {
      var o = '';
      // 1: dove si coltiva
      var ZP = [['Valle del Crati', Z.crati], ['Sibaritide', Z.sibari], ['Crotonese', Z.a5], ['Catanzarese ionico', Z.a4]];
      o += g('1', K.regione(10, 44, 1) + K.titolo('il pomodoro da industria', 'bilancio ARSAC: 1.290 ha nel 2024, 1.610 ha nel 2025') +
        ZP.map(function (z, k) { return K.numero(10, 44, z[1], 1, k + 1) + circ(124, 62 + k * 15, 6, 'fP sW w1') + txt(124, 65.6 + k * 15, String(k + 1), 'tw tb tm') + txt(135, 66 + k * 15, z[0], 't'); }).join('') +
        txt(116, 134, 'ettari nel 2025', 'tb') +
        K.barre(110, 138, [['Crotone', 1100, '1.100 ha', 'fK'], ['Catanzaro', 300, '300 ha', 'fK'], ['Cosenza', 150, '150 ha', 'fK'], ['Vibo V.', 40, '40 ha', 'fK'], ['Reggio C.', 20, '20 ha', 'fK']], 1100, 110, 13, 'fK', 52) +
        txt(240, 214, 'pomodoro a sviluppo determinato, in pieno campo', 'ts tm'));
      // 2: peronospora e alternaria nelle fasi della coltura
      var fase = function (cx, nome, icona) { return icona + txt(cx, 86, nome, 'ts tm'); };
      o += g('2', K.titolo('peronospora e alternaria: quando', 'bilancio ARSAC: le fasi del pomodoro') +
        fase(55, 'fiori', K.fiore(55, 62)) + fase(140, 'allegagione', K.pomodoro(140, 64, 6, 'fL2')) + fase(225, 'ingrossamento', K.pomodoro(225, 62, 11, 'fL2')) + fase(310, 'maturazione', K.pomodoro(310, 62, 13, 'fK')) +
        arrow(76, 62, 120, 62, 'N') + arrow(160, 62, 202, 62, 'N') + arrow(244, 62, 290, 62, 'N') +
        txt(10, 108, '2024', 'tb') + rect(100, 98, 84, 12, 'fK', 4) + txt(142, 124, 'fine luglio-inizio agosto', 'ts tm') +
        txt(10, 140, '2025', 'tb') + rect(188, 130, 162, 12, 'fO', 4) + txt(269, 156, 'soprattutto trapianti tardivi', 'ts tm') +
        K.scheda(10, 166, 340, 44) + K.righe(180, 183, ['2024: «chiave» nel Crotonese e a Sibari, meno nel Crati', '2025: estate asciutta, pressione più bassa'], 'ts tm', 14));
      // 3: foglie bagnate e giorni caldi
      o += g('3', K.titolo('foglie bagnate e giorni caldi', 'stazioni meteo ARSAC: costa e Valle del Crati') +
        txt(10, 49, '2024 (aprile-settembre)', 'tb') +
        K.barre(4, 54, [['bagnate: costa', 81, '81 giorni', 'fC1'], ['bagnate: Crati', 20, '20 giorni', 'fC1'], ['35 °C: costa', 27, '27 giorni', 'fK'], ['35 °C: Crati', 69, '69 giorni', 'fK']], 81, 150, 13, 'fC1', 80) +
        txt(10, 123, '2025 (aprile-agosto)', 'tb') +
        K.barre(4, 128, [['bagnate: costa', 47, '47 giorni', 'fC1'], ['bagnate: Crati', 29, '29 giorni', 'fC1'], ['35 °C: costa', 19, '19 giorni', 'fK'], ['35 °C: Crati', 52, '52 giorni', 'fK']], 81, 150, 13, 'fC1', 80) +
        txt(180, 196, 'bagnate: foglie bagnate 12 ore o più; 35 °C: giorni a 35 °C o più', 'ts tm') +
        txt(180, 209, '2024: peronospora «chiave» nel Crotonese, meno nel Crati', 'ts tm'));
      // 4: Helicoverpa, Tuta e ragnetti
      var carta = function (y, icona, titolo, r1, r2) { return K.scheda(10, y, 340, 54) + icona + txt(52, y + 17, titolo, 'tb') + txt(52, y + 31, r1, 'ts') + txt(52, y + 44, r2, 'ts'); };
      o += g('4', K.titolo('Helicoverpa, Tuta e ragnetti', 'che cosa ha segnalato l\'ARSAC nel 2024 e nel 2025') +
        carta(34, H.bruco(20, 62, 3, 'fO'), 'Helicoverpa armigera (nottua)', '2024: marcata in tutti gli areali', '2025: massiccia nella media Valle del Crati') +
        carta(92, K.minatrice(30, 118), 'Tuta absoluta', '2024: marcata nel Crotonese', '2025: meno presente di Helicoverpa') +
        carta(150, K.acaro(30, 176), 'ragnetti ed eriofidi', '2024: annata normale, senza emergenze', '2025: critici in alcuni areali, come il Crotonese') +
        txt(180, 217, 'ragnetti 2025: alte temperature e umidità dell\'aria bassa', 'ts tm'));
      // 5: contro peronospora e alternaria
      var riga = function (y, c, rischio, ap, prod, prod2) { return circ(18, y + 8, 6, c + ' sW w1') + txt(30, y + 11.5, rischio, 'ts') + txt(96, y + 11.5, ap, 'tb') + txt(166, y + 11.5, prod, 'ts') + (prod2 ? txt(166, y + 22.5, prod2, 'ts') : ''); };
      o += g('5', K.titolo('contro peronospora e alternaria', 'rischio di resistenza (tabella ARSAC) e prodotti Gowan') +
        riga(36, 'fK', 'alto', 'metalaxil', 'Kasko Met') +
        riga(58, 'fO', 'medio-alto', 'amisulbrom', 'Genkotsu') +
        riga(80, 'fY', 'basso-medio', 'zoxamide', 'Zoxium, Reboot (con cimoxanil)') +
        riga(102, 'fY', 'medio-basso', 'cimoxanil', 'Sarmox, Reboot') +
        riga(124, 'fL2', 'basso', 'rame', 'Airone, Grifon, Cuproram, Assoram,', 'Bussola, Iperion, Basiram, Hattrick') +
        riga(158, 'fL2', 'basso', 'fosfonato', 'Cuneb') +
        K.scheda(10, 184, 340, 28) + K.righe(180, 196, ['Mormino: rame Cuprin, Cuprizol, Cuthiol e zolfi;', 'si alternano famiglie diverse'], 'ts tm', 11));
      // 6: insetti e acari: cosa resta
      var tondo = function (i) { var x = N(20 + i * 15.5); return circ(x, 46, 5.8, 'fW sN w1') + H.croce(x, 46, 3.2); };
      var rr = function (y, icona, titolo, r1, r2) { return K.scheda(10, y, 340, 42) + icona + txt(52, y + 15, titolo, 'tb') + txt(52, y + 27, r1, 'ts') + txt(52, y + 38, r2, 'ts'); };
      var tondi = ''; for (var i = 0; i < 22; i++) tondi += tondo(i);
      o += g('6', K.titolo('insetti e acari: cosa resta', 'elenco ARSAC degli insetticidi revocati o non autorizzati') + tondi +
        txt(180, 66, '22 insetticidi revocati o non autorizzati in 6 anni', 'tb tm') +
        rr(74, H.bruco(18, 94, 3, 'fO'), 'nottue e Tuta', 'Bt, spinosad, emamectina, clorantraniliprolo, piretroidi', 'Gowan: Astrel WDG (Bt kurstaki), per la Tuta') +
        rr(120, K.acaro(30, 140), 'acari', 'exitiazox, fenpiroximate, milbemectina, acequinocil, altri', 'biologico: zolfo bagnabile, olio di arancio, sali potassici') +
        rr(166, H.spunta(30, 190), 'regola', 'alterna le famiglie e conta i trattamenti dell\'etichetta', 'prima il monitoraggio, poi la soglia, poi il prodotto'));
      return svg(o, S.cal_pomodoro.etichetta);
    }
  };

  // ================================================================ olivo in Calabria
  // mosca (ali chiare e corpo scuro); nuvoletta di zolfo
  K.mosca = function (x, y) { return at(x, y, ell(-5, -3, 6, 2.8, 'fW sN w1', -25) + ell(5, -3, 6, 2.8, 'fW sN w1', 25) + ell(0, 1, 3.2, 5.2, 'fA sW w1') + circ(0, -5, 2.4, 'fK sW w1')); };
  K.zolfoIcona = function (x, y) { return at(x, y, circ(-4, 2, 5, 'fY sN w1') + circ(4, 1, 5, 'fY sN w1') + circ(0, -4, 5, 'fY sN w1')); };
  S.cal_olivo = {
    passi: 6, etichetta: 'Olivo in Calabria: le aree e le varietà dei bollettini ARSAC; il calendario di fioritura, tignola, tripide, cocciniglia, mosca, oziorrinco e sputacchina; la mosca zona per zona fra caldo e fresco; occhio di pavone, lebbra e rogna con la diagnosi precoce; la Xylella di Taurianova con zona infetta e zona cuscinetto; rame, fosfonato, esche, attract and kill e zolfo con i prodotti Gowan e Mormino',
    svg: function () {
      var o = '';
      // 1: le aree e le varietà seguite dai bollettini
      var AR = [[1, Z.a1, 'Cosenza tirrenica', ['Giarraffa (da mensa)']], [4, Z.a4, 'Catanzarese', ['Carolea, la più diffusa in zona']], [5, Z.a5, 'Crotonese', ['Carolea; Pennulara a Caccuri']], [7, Z.a7, 'Tirreno reggino', ['Ottobratica, Sinopolese']], [8, Z.a8, 'Locride', ['Grossa di Gerace, Nocellara del Belice,', 'Nocellara messinese']]];
      var yy = 54, elenco = '';
      AR.forEach(function (a) {
        elenco += circ(130, yy - 3.5, 7, 'fP sW w1') + txt(130, yy + 0.2, String(a[0]), 'tw tb tm') + txt(144, yy, a[2], 'tb') + K.righe(144, yy + 11.5, a[3], 'ts', 11);
        yy += 13 + a[3].length * 11 + 7;
      });
      o += g('1', K.regione(10, 44, 1) + K.titolo('olivo: aree e varietà', 'siti seguiti dai bollettini ARSAC') + H.oliva(96, 17, 'fI', 1.2) + H.oliva(264, 17, 'fI', 1.2) +
        AR.map(function (a) { return K.numero(10, 44, a[1], 1, a[0]); }).join('') + elenco +
        txt(124, 214, 'drupe al 50-90% della misura finale', 'ts'));
      // 2: il calendario degli insetti
      o += g('2', K.titolo('insetti: i periodi dell\'anno', 'Disciplinare 2026, bollettini ARSAC e corso dell\'app') +
        K.calendario([
          { n: 'fioritura-allegagione', b: [[5, 7, 'fO', 1]] },
          { n: 'tignola carpofaga', b: [[6, 8, 'fO', 1]], m: [[9.5, 'fY']] },
          { n: 'tripide', m: [[5.8, 'fY']] },
          { n: 'cocciniglia (neanidi)', b: [[7, 9, 'fK']] },
          { n: 'mosca', b: [[7.5, 9, 'fO', 1], [9, 11, 'fK']] },
          { n: 'oziorrinco', b: [[5, 7, 'fK'], [9, 11, 'fK']] },
          { n: 'sputacchina (vettore)', b: [[3.5, 11, 'fK']] }
        ], { y0: 34 }) +
        K.legenda(177, [['fK', 'scritto da fonte'], ['fO', 'indicativo', 1], ['fY', 'momento']]) +
        txt(180, 193, 'soglie 2026: mosca 4-5% (olio); tignola carpofaga 10-15% (olio);', 'ts tm') + txt(180, 205, 'cocciniglia 5-10 neanidi vive per foglia', 'ts tm'));
      // 3: la mosca, zona per zona
      var meteo = function (x, icona, titolo, righe) { return K.scheda(x, 36, 168, 112) + icona + txt(x + 46, 58, titolo, 'tb') + K.righe(x + 9, 78, righe, 'ts', 11); };
      o += g('3', K.titolo('mosca dell\'olivo: zona per zona', 'bollettini ARSAC 2020-2021 e ottobre 2026') +
        meteo(8, H.sole(30, 54, 7), 'il caldo la frena', ['Lamezia 2020: punture fertili,', 'si aspettano 33-35 °C che', 'fanno morire le larve', 'Catanzarese 2021: il caldo di', 'agosto ha ridotto la mosca;', 'una generazione dura circa', '28 giorni']) +
        meteo(184, H.nuvola(206, 49, 0.8) + H.pioggia(204, 61, 3), 'il fresco la aiuta', ['Cosenza ionica 2021: piogge e', 'temperature nella norma:', 'occhio alle punture fertili', 'Tirreno reggino 2021:', '1 cattura per trappola per', 'ettaro, ma col fresco e le', 'prime piogge può salire']) +
        K.scheda(8, 154, 344, 58) + K.mosca(26, 168) +
        txt(42, 167, 'Cosentino: 7-8 adulti per trappola nel 2020, 5-6 nel 2021', 'ts') + txt(42, 179, 'Crotonese 2021: le piogge ostacolavano i voli', 'ts') +
        txt(42, 192, '20-27 ottobre 2026: presenza critica in diverse aree', 'tb') + txt(42, 206, 'soglia: mensa alle prime punture; olio 4-5% (uova e larve)', 'ts'));
      // 4: occhio di pavone, lebbra, rogna
      var tappa = function (x, cerchio, t1, t2, t3) { return cerchio + txt(x, 68, t1, 'tb tm') + txt(x, 79, t2, 'ts tm') + txt(x, 90, t3, 'ts tm'); };
      var num = function (x, n) { return circ(x, 46, 9, 'fO sW w1') + txt(x, 49.6, String(n), 'tw tb tm'); };
      o += g('4', K.titolo('occhio di pavone, lebbra, rogna', 'Disciplinare 2026 e bollettini ARSAC') +
        tappa(48, num(48, 1), 'prima', 'del risveglio', 'vegetativo') + tappa(136, num(136, 2), '3-4 nodi', 'fogliari', '(metà sviluppo)') +
        tappa(224, circ(224, 46, 9, 'fW sN w1') + H.lente(221, 43, 4), 'diagnosi', 'precoce, in tarda', 'primavera') + tappa(312, num(312, 3), 'settembre', 'macchie visibili:', 'terzo trattamento') +
        arrow(60, 46, 124, 46, 'N') + arrow(148, 46, 212, 46, 'N') + arrow(236, 46, 300, 46, 'N') +
        K.scheda(8, 98, 344, 50) + H.fogliaSegni(16, 130, 34, -20, []) + arrow(54, 126, 70, 126, 'N') + rect(74, 108, 30, 32, 'fC1 o6 sN w1', 5) + H.fogliaSegni(78, 134, 22, -25, [['occhio', 0.5, 0, 2.4], ['occhio', 0.25, 0.2, 2]]) +
        txt(116, 112, 'foglie in idrossido di sodio o di potassio', 'ts') + txt(116, 123, 'al 5%, a 50-60 °C, per 3-4 minuti:', 'ts') + txt(116, 134, 'le macchie nascoste compaiono', 'ts') + txt(116, 145, 'soglia 2021: 30-40% di foglie colpite', 'ts') +
        K.scheda(8, 152, 168, 60) + H.oliva(26, 166, 'fI', 1.5) + circ(28, 168, 2.2, 'fK') + txt(44, 168, 'lebbra', 'tb') + K.righe(16, 184, ['dopo un\'annata forte si tratta', 'prima della fioritura,', 'poi dopo l\'allegagione'], 'ts', 10.5).replace(/class="t ts tm"/g, 'class="t ts"') +
        K.scheda(184, 152, 168, 60) + line(194, 176, 214, 168, 'sA w3') + circ(204, 171, 3.2, 'fA') + txt(224, 168, 'rogna', 'tb') + K.righe(192, 184, ['potare con tempo asciutto,', 'niente ferite in autunno', 'chimico solo con forte inoculo'], 'ts', 10.5));
      // 5: Xylella a Taurianova
      var cx = 62, cy = 84;
      var piante = [[0, 0], [4, -3], [-4, -3], [5, 3], [-5, 3], [0, 6], [0, -6]].map(function (p) { return circ(N(cx + p[0]), N(cy + p[1]), 1.7, 'fW'); }).join('');
      o += g('5', K.titolo('Xylella a Taurianova', 'Regione Calabria e ARSAC, 2026; schema non in scala') +
        circ(cx, cy, 40, 'fO o3') + circ(cx, cy, 40, 'nf sO w2') + circ(cx, cy, 11, 'fK sW w1') + piante +
        circ(136, 52, 5, 'fK sW w1') + txt(146, 56, 'zona infetta: 80 m di raggio', 'tb') + txt(146, 68, 'decreto 15068 dell\'8 settembre 2026', 'ts') + txt(146, 79, 'prima: 50 m (decreto 14746, 1 settembre)', 'ts') +
        circ(136, 98, 5, 'fO sW w1') + txt(146, 102, 'zona cuscinetto: 2,5 km', 'tb') + txt(146, 114, 'Taurianova, Cittanova,', 'ts') + txt(146, 125, 'Terranova Sappo Minulio', 'ts') +
        txt(62, 136, '7 olivi positivi', 'tb tm') + txt(62, 148, 'agosto 2026', 'ts tm') +
        K.calendario([
          { n: 'monitoraggio vettori', b: [[3.5, 11, 'fK']] },
          { n: 'lavorazione terreno', b: [[4, 6, 'fO']] }
        ], { y0: 134 }) +
        txt(180, 197, 'trattamenti agli adulti: per decreto del Servizio fitosanitario;', 'ts tm') + txt(180, 209, 'non da novembre a marzo, salvo adulti ancora presenti', 'ts tm'));
      // 6: cosa si usa
      o += g('6', K.titolo('olivo: cosa si usa e come agisce', 'dosi, epoche e intervalli: solo etichetta e Disciplinare') +
        K.famiglia(8, 36, 168, 84, 'rame', K.scudo(24, 49), ['scudo: blocca i germi fuori', 'Gowan: Airone, Grifon,', 'Cuproram, Assoram, Bussola,', 'Iperion, Basiram, Hattrick', 'Mormino: Cuprizol, Cuthiol']) +
        K.famiglia(184, 36, 168, 84, 'mosca', K.mosca(200, 50), ['adulti: esca con spinosad', 'attract and kill: trappola', 'con feromone e piretroide', 'Gowan (etichetta): Dorotrin,', 'Glorial, Botto']) +
        K.famiglia(8, 124, 168, 54, 'fosfonato', K.dentro(24, 137), ['entra e protegge da dentro', 'Gowan: Cuneb (occhio di pavone)']) +
        K.famiglia(184, 124, 168, 54, 'zolfo', K.zolfoIcona(200, 138), ['Mormino: Liquizol M/Platinum,', 'Zolfo spruzzabile']) +
        K.scheda(8, 182, 344, 32) + K.righe(180, 194, ['cocciniglia: olio minerale e sali potassici di acidi grassi', 'tignola e margaronia: Bacillus thuringiensis'], 'ts tm', 11));
      return svg(o, S.cal_olivo.etichetta);
    }
  };

  // ================================================================ vite in Calabria
  // grappolo (acini viola), trappola gialla e foglia a strisce del mal dell'esca
  K.grappolo = function (x, y) {
    var p = [[-7, -4], [0, -5], [7, -4], [-4, 1], [4, 1], [0, 6]], i, s = line(0, -9, 0, -13, 'sA w2');
    for (i = 0; i < p.length; i++) s += circ(p[i][0], p[i][1], 4.2, 'fS sW w1');
    return at(x, y, s);
  };
  K.trappola = function (x, y) { return at(x, y, rect(-8, -12, 16, 24, 'fY sN w1', 2) + circ(-3, -4, 1.3, 'fI') + circ(3, 2, 1.3, 'fI') + circ(-1, 6, 1.3, 'fI') + line(0, -12, 0, -17, 'sA w2')); };
  K.fogliaEsca = function (x, y) {
    var s = fogliaTop(0, 0, 40, 'fL3', -20), i;
    for (i = 0; i < 3; i++) s += ell(N(10 + i * 8), N(-6 - i * 3), 2.6, 9, 'fY o8', 25) + ell(N(14 + i * 8), N(-2 - i * 3), 1.4, 6, 'fA o8', 25);
    return at(x, y, s);
  };
  S.cal_vite = {
    passi: 6, etichetta: 'Vite in Calabria: ettari e vino; l\'oidio con il germoglio a bandiera; peronospora, incubazione e muffa grigia; i voli della tignoletta e le cicaline; i danni per avversità nel 2024 e nel 2025 e il mal dell\'esca; i prodotti Gowan e Mormino in etichetta per la vite',
    svg: function () {
      var o = '';
      // 1: quanta vite e quanto vino
      o += g('1', K.regione(10, 44, 1) + K.titolo('la vite in Calabria', 'bilancio fitosanitario ARSAC 2024-2025') + K.grappolo(125, 60) +
        K.barre(140, 48, [['2024', 10800, '10.800 ha', 'fL2'], ['2025', 11000, '11.000 ha', 'fL2']], 11000, 100, 17, 'fL2', 26) +
        txt(116, 98, 'l\'1,6% della vite italiana', 'ts') + txt(116, 116, 'circa 109.000 ettolitri di vino (+10%)', 'tb') +
        rect(116, 122, 180, 12, 'fK', 4) + rect(296, 122, 45, 12, 'fY', 4) + txt(206, 145, 'rosso 80%', 'ts tm') + txt(318, 145, 'bianco 20%', 'ts tm') +
        txt(116, 164, 'Gaglioppo, Greco nero, Magliocco,', 'ts') + txt(116, 175, 'Nerello calabrese, Nero d\'Avola,', 'ts') + txt(116, 186, 'Greco bianco', 'ts') +
        txt(116, 204, 'cordone speronato, alberello, palmetta', 'ts'));
      // 2: oidio
      var polvere = function (pts) { return pts.map(function (p) { return circ(p[0], p[1], 2.1, 'fW o8'); }).join(''); };
      var bandiera = line(40, 112, 46, 54, 'sA w3') + fogliaTop(46, 56, 24, 'fL4', -35) + fogliaTop(43, 72, 22, 'fL4', 200) + fogliaTop(42, 90, 22, 'fL4', -15) +
        polvere([[58, 48], [62, 53], [52, 55], [28, 68], [34, 74], [52, 86], [59, 82], [46, 56]]);
      var grappolino = K.grappolo(106, 78) + polvere([[101, 72], [108, 76], [111, 82], [99, 80], [106, 86]]);
      o += g('2', K.titolo('oidio: il mal bianco', 'la principale malattia della vite per l\'ARSAC') + bandiera + grappolino +
        txt(58, 126, 'germoglio a bandiera', 'ts tm') + txt(106, 100, 'grappolo', 'ts tm') +
        K.righe(150, 52, ['svernamento nelle gemme:', 'i germogli escono già bianchi', 'danni: meno del 5% dei grappoli'], 'ts', 13) +
        K.calendario([{ n: 'Lametino (inizio)', m: [[6.15, 'fK']] }, { n: 'Cosentino', b: [[7, 8, 'fK']] }], { y0: 132 }) +
        txt(180, 200, '2024 e 2025: interventi in pre-fioritura,', 'ts tm') + txt(180, 212, 'alternando sistemici e di copertura', 'ts tm'));
      // 3: peronospora e muffa grigia
      var sopra = fogliaTop(14, 68, 46, 'fL3', -20) + circ(36, 58, 4, 'fY') + circ(48, 52, 3.4, 'fY') + circ(29, 66, 3, 'fY');
      var sotto = fogliaTop(14, 104, 46, 'fL4', -20) + [[36, 94], [40, 97], [46, 89], [30, 101], [44, 94]].map(function (p) { return circ(p[0], p[1], 2.4, 'fW sN w1'); }).join('');
      var fasi = function (x, w, c, nome) { return rect(x, 154, w - 3, 13, c, 4) + txt(N(x + (w - 3) / 2), 182, nome, 'ts tm'); };
      o += g('3', K.titolo('peronospora e muffa grigia', 'ARSAC e Disciplinare 2026') + sopra + sotto +
        txt(64, 60, 'sopra: macchie d\'olio', 'ts') + txt(64, 98, 'sotto: muffa bianca', 'ts') +
        txt(180, 49, 'incubazione della peronospora', 'tb') +
        K.barre(178, 56, [['14 °C', 15, '15 giorni', 'fC1'], ['26 °C', 5, '5 giorni', 'fK']], 15, 90, 17, 'fC1', 30) +
        txt(180, 101, '14 °C: poca umidità; 26 °C: molta', 'ts') +
        txt(10, 146, 'muffa grigia: quando l\'acino è attaccabile', 'tb') +
        fasi(12, 90, 'fK', 'fino ai fiori') + fasi(102, 130, 'fL3', 'allegagione: resiste') + fasi(232, 120, 'fK', 'dall\'invaiatura') +
        txt(180, 207, 'trattamenti (Disciplinare 2026): pre-chiusura e invaiatura', 'ts tm'));
      // 4: tignoletta e cicaline
      o += g('4', K.titolo('tignoletta e cicaline', 'bilancio ARSAC 2024-2025') +
        K.calendario([
          { n: 'tignoletta: voli', m: [[4.1, 'fK'], [6.55, 'fK'], [7.75, 'fK']] },
          { n: 'trappole cicaline', b: [[5.5, 11, 'fY', true]] },
          { n: 'primi danni cicaline', m: [[7.1, 'fO']] }
        ], { y0: 36 }) +
        K.scheda(8, 114, 166, 98) + txt(91, 131, 'tignoletta', 'tb tm') + K.righe(91, 146, ['1ª generazione: non si', 'tratta (Disciplinare 2026)', 'poi: 5 larve ogni', '100 grappoli (2-3', 'se compatti)'], 'ts tm', 12) +
        K.scheda(186, 114, 166, 98) + txt(228, 131, 'cicaline', 'tb') + K.trappola(334, 146) + K.righe(194, 147, ['forti nel 2025 a', 'Crotone e Catanzaro', 'trappole gialle:', '3 per ettaro'], 'ts', 12) +
        fogliaTop(194, 206, 24, 'fK', -20) + fogliaTop(228, 206, 24, 'fY', -20) + txt(266, 206, 'foglie rosse o gialle', 'ts'));
      // 5: i danni del 2024 e del 2025; il mal dell'esca
      var COL = { '0': 'fW sN w1', '1-10': 'fL3', '11-40': 'fY', '41-100': 'fK' };
      var cella = function (x, y, v) { return rect(x, y, 56, 14, COL[v], 4) + txt(x + 28, y + 10.5, v === '0' ? '0%' : v + '%', v === '41-100' ? 'ts tm tw tb' : 'ts tm'); };
      var RIGHE = [['peronospora', '1-10', '1-10'], ['oidio', '1-10', '1-10'], ['muffa grigia', '0', '0'], ['mal dell\'esca', '11-40', '11-40'], ['tignoletta', '1-10', '1-10'], ['cicaline', '11-40', '41-100']];
      o += g('5', K.titolo('quanto danno hanno fatto', 'bilancio ARSAC: danno in percentuale') + txt(146, 46, '2024', 'tb tm') + txt(208, 46, '2025', 'tb tm') +
        RIGHE.map(function (r, k) { var y = 52 + k * 18; return txt(112, y + 10.5, r[0], 'ts te') + cella(118, y, r[1]) + cella(180, y, r[2]); }).join('') +
        K.scheda(244, 52, 108, 106) + K.fogliaEsca(262, 112) + txt(298, 70, 'mal dell\'esca', 'tb tm') + K.righe(298, 134, ['foglie a', 'strisce'], 'ts tm', 11) +
        K.scheda(8, 170, 344, 44) + K.righe(180, 187, ['nessuna sostanza lo blocca: si proteggono le ferite di potatura,', 'si pota dopo il freddo e si disinfettano gli attrezzi'], 'ts tm', 13));
      // 6: cosa c'è in etichetta
      o += g('6', K.titolo('vite: cosa c\'è in etichetta', 'dosi, epoche e intervalli: solo etichetta e Disciplinare') +
        K.famiglia(8, 36, 168, 98, 'peronospora', K.scudo(24, 49), ['rame Gowan: Airone, Grifon,', 'Cuproram, Assoram, Bussola,', 'Basiram, Hattrick, Iperion', 'Cuneb, Electis R Flow, Fantic F,', 'Genkotsu, Kasko Met, Reboot,', 'Sarmox, Zoxium']) +
        K.famiglia(184, 36, 168, 98, 'oidio', K.zolfoIcona(200, 50), ['Gowan: Domark, Galileo,', 'Scudex, Ibisco, Nabucco,', 'Pronto, Viver Elite', '', 'Mormino: zolfi', 'e Liquizol (zolfo)']) +
        K.famiglia(8, 140, 168, 72, 'botrite, esca', K.dentro(24, 153), ['Gowan: Remedier (botrite,', 'mal dell\'esca), Polyversum', '(botrite)']) +
        K.famiglia(184, 140, 168, 72, 'Mormino: rame', K.scudo(200, 153, 'fCu'), ['Cuprin: rame', 'Cuprizol e Cuthiol:', 'rame e zolfo']));
      return svg(o, S.cal_vite.etichetta);
    }
  };

  // ================================================================ drupacee in Calabria
  // albero a vaso (o a ipsilon) e erogatore della confusione sessuale
  K.alberoVaso = function (x, y) { return at(x, y, line(0, 18, 0, 6, 'sA w4') + line(0, 6, -11, -8, 'sA w3') + line(0, 6, 11, -8, 'sA w3') + line(0, 6, 0, -10, 'sA w3') + circ(-12, -11, 7, 'fL3') + circ(0, -14, 7, 'fL3') + circ(12, -11, 7, 'fL3')); };
  K.alberoIpsilon = function (x, y) { return at(x, y, line(0, 18, 0, 4, 'sA w4') + line(0, 4, -13, -14, 'sA w3') + line(0, 4, 13, -14, 'sA w3') + circ(-12, -13, 6, 'fL3') + circ(-6, -5, 6, 'fL3') + circ(12, -13, 6, 'fL3') + circ(6, -5, 6, 'fL3')); };
  K.erogatore = function (x, y) { return at(x, y, line(-10, -8, 10, -8, 'sA w2') + rect(-3, -8, 6, 12, 'fO sN w1', 3) + circ(0, 8, 1.2, 'fY') + circ(5, 11, 1.2, 'fY') + circ(-5, 11, 1.2, 'fY')); };
  S.cal_drupacee = {
    passi: 6, etichetta: 'Drupacee in Calabria: gli ettari e la Piana di Sibari; le malattie del 2024 e del 2025; bolla e corineo e quando intervenire; la mosca della frutta con la cattura massale; Cydia molesta e Anarsia con la confusione sessuale; afidi, tripidi, acari e i prodotti in etichetta',
    svg: function () {
      var o = '';
      // 1: quante e dove
      o += g('1', K.regione(10, 44, 1) + K.titolo('le drupacee in Calabria', 'bilancio fitosanitario ARSAC 2024-2025') + K.punto(10, 44, Z.sibari, 1, 'fO', 6) + txt(10, 214, 'Piana di Sibari', 'ts') +
        K.barre(118, 46, [['pesco', 1800, '1.800 ha', 'fO'], ['nettarine', 1200, '1.200 ha', 'fO'], ['albicocco', 400, '400 ha', 'fY'], ['ciliegio', 200, '200 ha', 'fK'], ['susino', 100, '100 ha', 'fS']], 1800, 112, 17, 'fO', 48) +
        K.alberoVaso(170, 172) + txt(170, 205, 'vaso catalano', 'ts tm') + K.alberoIpsilon(282, 172) + txt(282, 205, 'ipsilon', 'ts tm'));
      // 2: le malattie nei due anni
      var riga = function (y, nome, a, b) { return K.scheda(10, y, 340, 34) + txt(20, y + 15, nome, 'tb') + txt(20, y + 28, a, 'ts') + txt(196, y + 28, b, 'ts'); };
      o += g('2', K.titolo('malattie: cosa è successo', 'bilancio ARSAC 2024 e 2025') + txt(20, 41, 'nel 2024', 'ts') + txt(196, 41, 'nel 2025', 'ts') +
        riga(46, 'bolla del pesco', 'poca pressione', 'qualche problema in alcune aree') + riga(84, 'monilia', 'dipende dalle piogge', 'meglio: estate più asciutta') +
        riga(122, 'corineo, cancri, oidio, batteriosi', 'nessuna preoccupazione', 'nessuna preoccupazione') +
        K.scheda(10, 162, 340, 50) + K.righe(180, 178, ['prima: poco azoto e potatura verde per arieggiare', 'togliere e bruciare rami colpiti e frutti mummificati'], 'ts tm', 16));
      // 3: bolla e corineo, quando
      var passo = function (x, t1, t2, c) { return K.scheda(x, 74, 102, 64) + circ(x + 51, 92, 9, c + ' sW w1') + K.righe(x + 51, 114, [t1, t2], 'ts tm', 11); };
      o += g('3', K.titolo('bolla e corineo: quando', 'Disciplinare 2026') +
        passo(8, 'caduta delle', 'foglie', 'fO') + arrow(112, 106, 127, 106, 'N') + passo(129, 'fine inverno,', 'prima della pioggia', 'fC1') + arrow(233, 106, 248, 106, 'N') + passo(250, 'poi secondo il', 'tempo', 'fL3') +
        fogliaTop(160, 62, 30, 'fK', -15) + txt(195, 58, 'foglie con la bolla', 'ts') +
        K.scheda(10, 150, 340, 62) + K.righe(180, 166, ['gli stessi interventi funzionano bene anche sul corineo del pesco', 'corineo dell\'albicocco: caduta foglie o scamiciatura', 'i rimedi agronomici restano: poco azoto e rami colpiti via'], 'ts tm', 15));
      // 4: la mosca della frutta
      o += g('4', K.titolo('mosca della frutta: il fitofago chiave', 'bilancio ARSAC e Disciplinare 2026') + K.mosca(46, 60) + K.trappola(92, 58) +
        txt(110, 56, 'cattura massale', 'tb') + txt(110, 70, 'almeno 80 trappole per ettaro', 't') +
        K.scheda(10, 86, 340, 84) + txt(20, 103, 'quando si tratta (Disciplinare 2026)', 'tb') + K.righe(20, 122, ['pesco e susino: alle prime punture', 'albicocco: 1% di frutti con punture fertili', 'ciliegio (mosca delle ciliegie): all\'invaiatura, se ci sono adulti'], 'ts', 16) +
        txt(180, 190, 'la trappola serve anche a ridurre i trattamenti', 'ts tm') + txt(180, 204, 'in integrato e in biologico', 'ts tm'));
      // 5: tignole
      var tig = function (x, titolo, r1, r2, r3) { return K.scheda(x, 36, 168, 112) + H.bruco(x + 24, 56, 3, 'fO') + txt(x + 54, 58, titolo, 'tb') + K.righe(x + 84, 86, [r1, r2, r3], 'ts tm', 14); };
      o += g('5', K.titolo('tignole: confusione sessuale', 'ARSAC e Disciplinare 2026') +
        tig(8, 'Cydia molesta', 'sul pesco: 30 catture', 'per trappola a settimana', '(1ª gen.), 10 le altre') +
        tig(184, 'Anarsia', 'sull\'albicocco: 7 catture', 'per trappola, o 10', 'in 2 settimane') +
        K.erogatore(40, 176) + txt(64, 170, 'confusione all\'inizio dei voli: le soglie', 'ts') + txt(64, 182, 'non sono vincolanti', 'ts') +
        txt(180, 205, 'in piccole zone a forte pressione è servito un insetticida', 'ts tm'));
      // 6: afidi, tripidi, acari; cosa c'è in etichetta
      o += g('6', K.titolo('afidi, tripidi, acari e prodotti', 'dosi, epoche e intervalli: solo etichetta e Disciplinare') +
        K.famiglia(8, 36, 168, 76, 'afide verde', afide(25, 50, 'fL2'), ['pesco: 3% di germogli prima', 'dei fiori, 10% dopo', 'nettarine: 3%']) +
        K.famiglia(184, 36, 168, 76, 'tripidi e acari', K.acaro(200, 50), ['tripidi: in primavera solo', 'in collina, con danni', 'acari: aiutano i predatori']) +
        K.famiglia(8, 118, 344, 96, 'in etichetta', K.scudo(24, 131), ['Gowan (rame): Airone, Grifon, Cuproram, Assoram, Bussola,', 'Basiram, Hattrick, Iperion', 'Gowan: Domark, Galileo, Scudex, Viver Elite, Remedier', 'Mormino: rame e zolfi', 'nelle etichette dell\'app: nessun insetticida Gowan qui']));
      return svg(o, S.cal_drupacee.etichetta);
    }
  };

  // ================================================================ la lotta: come si decide
  K.coccinella = function (x, y) { return at(x, y, ell(0, 0, 9, 7.5, 'fK sN w1') + line(0, -7.5, 0, 7.5, 'sN w1') + circ(-4, -2, 1.6, 'fI') + circ(4, -2, 1.6, 'fI') + circ(-3.5, 3, 1.4, 'fI') + circ(3.5, 3, 1.4, 'fI') + circ(0, -9, 3.2, 'fI')); };
  K.forbici = function (x, y) { return at(x, y, line(-8, -8, 7, 6, 'sN w2') + line(8, -8, -7, 6, 'sN w2') + circ(-9, 9, 3.4, 'nf sK w2') + circ(9, 9, 3.4, 'nf sK w2') + circ(0, 0, 1.4, 'fI')); };
  S.cal_lotta = {
    passi: 5, etichetta: 'La difesa integrata: prima guardare con campioni, trappole e bollettino; poi confrontare con la soglia; prima i mezzi senza insetticida a calendario; come lavorano i prodotti; alternare i meccanismi',
    svg: function () {
      var o = '';
      // 1: prima guardare
      var passo = function (x, icona, t1, t2) { return K.scheda(x, 46, 80, 112) + icona + K.righe(x + 40, 132, [t1, t2], 'ts tm', 12); };
      o += g('1', K.titolo('prima guardare', 'campioni, trappole, meteo e bollettino') +
        passo(10, fogliaTop(32, 92, 40, 'fL3', -20) + circ(62, 80, 11, 'nf sK w3') + line(70, 88, 80, 98, 'sK w3'), 'foglie e', 'frutti') +
        passo(98, K.trappola(138, 78) + txt(138, 112, 'mosche', 'ts tm'), 'trappola', 'gialla') +
        passo(186, line(226, 58, 226, 66, 'sA w2') + path('M204,96 L226,66 L248,96 Z', 'fW sN w2') + rect(216, 88, 20, 6, 'fO', 2) + txt(226, 112, 'farfalle', 'ts tm'), 'trappola a', 'feromoni') +
        passo(274, rect(298, 66, 32, 40, 'fW sN w1', 2) + line(304, 76, 324, 76, 'sA w2') + line(304, 84, 324, 84, 'sA w2') + line(304, 92, 318, 92, 'sA w2'), 'bollettino', 'e meteo') +
        K.scheda(10, 168, 340, 40) + txt(180, 192, 'ARSAC 2025: trappole elettroniche per le tignole delle drupacee', 'ts tm'));
      // 2: la soglia
      var riga = function (y, nome, t) { return K.scheda(10, y, 340, 38) + txt(20, y + 16, nome, 'tb') + txt(20, y + 31, t, 'ts'); };
      o += g('2', K.titolo('poi la soglia', 'esempi dal Disciplinare 2026') +
        riga(40, 'ragnetto rosso sugli agrumi', '10% di foglie con forme mobili e 2% di frutti') +
        riga(84, 'mosca dell\'olivo', 'olive da olio: 4-5% di infestazione attiva; da mensa: prime punture') +
        riga(128, 'Cydia molesta sul pesco', '30 catture a settimana per trappola (prima gen.), 10 dopo') +
        txt(180, 190, 'sotto soglia non si tratta: si continua a guardare', 'tb tm') + txt(180, 206, 'con la confusione sessuale le soglie delle trappole non vincolano', 'ts tm'));
      // 3: prima i mezzi senza insetticida a calendario
      var mezzo = function (x, y, icona, t1, t2) { return K.scheda(x, y, 108, 78) + icona + K.righe(x + 54, y + 54, [t1, t2], 'ts tm', 12); };
      o += g('3', K.titolo('prima i mezzi agronomici e biologici', 'poi, se serve, il prodotto') +
        mezzo(10, 38, K.forbici(64, 62), 'potatura, pulizia,', 'poco azoto') +
        mezzo(126, 38, K.erogatore(180, 60), 'confusione', 'sessuale') +
        mezzo(242, 38, K.trappola(296, 58), 'cattura massale:', '80 trappole/ha') +
        mezzo(10, 124, K.coccinella(64, 148), 'insetti utili e', 'acari predatori') +
        mezzo(126, 124, spora(176, 144) + spora(188, 152) + spora(172, 156), 'microrganismi:', 'Trichoderma') +
        mezzo(242, 124, H.bruco(284, 148, 3, 'fL'), 'Bacillus', 'thuringiensis'));
      // 4: come lavorano i prodotti
      var tipo = function (x, y, titolo, icona, t1, t2) { return K.scheda(x, y, 168, 84) + txt(x + 12, y + 17, titolo, 'tb') + icona + K.righe(x + 84, y + 64, [t1, t2], 'ts tm', 12); };
      o += g('4', K.titolo('come lavorano i prodotti', 'semplificato: il dettaglio è nelle lezioni sui principi attivi') +
        tipo(8, 40, 'di contatto', fogliaTop(60, 82, 56, 'fL3', 0) + path('M62 74 Q88 60 114 74', 'nf sP w3'), 'rame, zolfo: restano fuori,', 'prima che entri il patogeno') +
        tipo(184, 40, 'dentro la pianta', fogliaTop(236, 82, 56, 'fL3', 0) + arrow(268, 62, 268, 80, 'N'), 'sistemici e translaminari:', 'nei primi giorni') +
        tipo(8, 130, 'elicitori e vivi', circ(70, 168, 9, 'fL sN w1') + circ(88, 162, 7, 'fS sN w1') + circ(100, 174, 6, 'fL2 sN w1'), 'allenano la pianta o', 'occupano il posto') +
        tipo(184, 130, 'insetticidi', H.bruco(222, 168, 3, 'fY') + K.fulmine(276, 166), 'nervo o stomaco, spesso', 'un solo stadio'));
      // 5: non ripetere sempre lo stesso meccanismo
      var gruppo = function (x, y, lettera, c) { return circ(x, y, 22, c + ' sN w1') + txt(x, y + 6, lettera, 'tb tm'); };
      o += g('5', K.titolo('alternare i meccanismi', 'codici FRAC (funghi) e IRAC (insetti) in etichetta') +
        gruppo(110, 86, 'A', 'fY') + gruppo(180, 62, 'B', 'fC1') + gruppo(250, 86, 'C', 'fL') +
        arrow(130, 72, 158, 64, 'N') + arrow(202, 64, 230, 72, 'N') + path('M238 108 Q180 140 122 108', 'nf sN w2') + arrow(136, 115, 122, 108, 'N') +
        txt(180, 132, 'ripetendo sempre lo stesso gruppo restano i resistenti', 'ts tm') +
        K.scheda(10, 146, 340, 62) + K.righe(180, 162, ['rispetta il numero di trattamenti, le miscele e l\'intervallo', 'proteggi le api e gli insetti utili', 'dosi e colture: solo dall\'etichetta'], 'ts tm', 15));
      return svg(o, S.cal_lotta.etichetta);
    }
  };

  // ================================================================ i prodotti per le colture calabresi
  K.foglia = function (x, y) { return fogliaTop(x - 16, y + 3, 32, 'fL3', -18); };
  K.oliva = function (x, y) { return ell(x - 4, y + 2, 4.6, 6.6, 'fL2 sW w1', -20) + ell(x + 5, y + 4, 4.2, 6, 'fL sW w1', 18) + fogliaTop(x - 2, y - 6, 12, 'fL3', -30); };
  S.cal_prodotti = {
    passi: 6, etichetta: 'I prodotti per le colture calabresi: tre cataloghi; cosa c\'è in etichetta per olivo e agrumi, vite, pomodoro e drupacee; i concimi per le carenze',
    svg: function () {
      var o = '';
      // 1: tre cataloghi
      var ditta = function (x, nome, icona, r1, r2) { return K.scheda(x, 44, 108, 120) + icona + txt(x + 54, 110, nome, 'tb tm') + K.righe(x + 54, 130, [r1, r2], 'ts tm', 13); };
      o += g('1', K.titolo('tre cataloghi', 'cosa c\'è in etichetta o a catalogo') +
        ditta(8, 'Gowan', K.scudo(62, 72, 'fP'), 'difesa, con le', 'sue etichette') +
        ditta(126, 'Mormino', circ(170, 72, 9, 'fY sN w1') + circ(190, 72, 9, 'fCu sN w1'), 'rame, zolfo', 'e concimi') +
        ditta(244, 'AIFAR', K.foglia(298, 70) + goccia(298, 80, 'fC1'), 'concimi e', 'correttivi') +
        K.scheda(10, 174, 340, 36) + txt(180, 196, 'prima la diagnosi, poi la soglia, poi l\'etichetta', 'tb tm'));
      // 2: olivo e agrumi
      o += g('2', K.titolo('olivo e agrumi', 'in etichetta (dati dell\'app)') +
        K.famiglia(8, 36, 344, 82, 'olivo', K.oliva(24, 50), ['Gowan rame: Airone, Grifon, Cuproram, Assoram, Bussola, Basiram,', 'Hattrick, Iperion · occhio di pavone: Cuneb', 'mosca: Dorotrin, Glorial, Botto · cotonello: Dorotrin, Glorial', 'Mormino: Cuprizol, Cuthiol, Liquizol, zolfi']) +
        K.famiglia(8, 126, 344, 86, 'agrumi', K.frutto(24, 140, 9, 'fO'), ['Gowan rame: Airone, Grifon, Cuproram, Bussola, Basiram, Iperion', 'allupatura: Cuneb, Kasko Met · cocciniglia rossa forte: Forza', 'ragni rossi: Sanmite, Tenor', 'Mormino: Cuprizol, Cuthiol, Liquizol, zolfi']));
      // 3: vite
      o += g('3', K.titolo('vite', 'in etichetta (dati dell\'app)') +
        K.scheda(8, 36, 344, 176) + K.grappolo(26, 58) +
        K.righe(46, 54, ['peronospora: rame, Electis, Cuneb, Fantic F, Genkotsu,', 'Kasko Met, Reboot, Sarmox, Zoxium'], 'ts', 12) +
        K.righe(46, 84, ['oidio: Domark, Galileo, Scudex, Nabucco, Pronto,', 'Viver Elite, Ibisco, Ibisco Vit'], 'ts', 12) +
        K.righe(46, 114, ['botrite: Airone Più, Grifon Più, Fantic F, Zoxium,', 'Polyversum, Remedier'], 'ts', 12) +
        txt(46, 144, 'mal dell\'esca: Remedier', 'ts') +
        line(20, 156, 340, 156, 'sA w1') + txt(20, 172, 'Mormino: Cuprin, Cuprizol, Cuthiol, Liquizol, zolfi', 'ts') +
        txt(20, 196, 'nessun insetticida Gowan in etichetta per la vite (app)', 'tb'));
      // 4: pomodoro
      o += g('4', K.titolo('pomodoro', 'in etichetta (dati dell\'app)') +
        K.scheda(8, 36, 344, 176) + K.pomodoro(26, 60, 10, 'fK') +
        K.righe(46, 54, ['peronospora: rame, Cuneb, Genkotsu, Kasko Met, Reboot,', 'Sarmox, Zoxium, Polyversum'], 'ts', 12) +
        K.righe(46, 84, ['oidio: Domark, Galileo, Scudex, Nabucco, Viver Elite, Ibisco'], 'ts', 12) +
        txt(46, 102, 'ragnetto rosso: Sanmite', 'ts') + txt(46, 120, 'Tuta absoluta: Astrel (Bacillus thuringiensis)', 'ts') +
        line(20, 134, 340, 134, 'sA w1') + txt(20, 152, 'Mormino: Cuprin, Cuprizol, Cuthiol, zolfi', 'ts') +
        txt(20, 180, 'nessun prodotto Gowan contro la Helicoverpa', 'tb') + txt(20, 196, 'in etichetta su pomodoro (app)', 'tb'));
      // 5: drupacee
      o += g('5', K.titolo('drupacee', 'pesco, albicocco, ciliegio, susino') +
        K.scheda(8, 36, 344, 176) + K.frutto(24, 60, 10, 'fO') + K.frutto(40, 66, 7, 'fK') +
        K.righe(58, 54, ['Gowan rame: Airone, Grifon, Cuproram, Assoram,', 'Bussola, Basiram, Hattrick, Iperion'], 'ts', 12) +
        K.righe(58, 90, ['Domark, Galileo, Scudex, Viver Elite, Remedier'], 'ts', 12) +
        line(20, 112, 340, 112, 'sA w1') + txt(20, 130, 'Mormino: Cuprizol, Cuthiol, Liquizol, zolfi', 'ts') +
        txt(20, 166, 'nessun insetticida Gowan in etichetta', 'tb') + txt(20, 184, 'su queste colture (app)', 'tb') +
        txt(20, 204, 'contro mosca e tignole: trappole e confusione sessuale', 'ts'));
      // 6: concimi per le carenze
      var riga = function (y, col, t) { return circ(20, y - 3, 5, col + ' sN w1') + txt(32, y, t, 'ts'); };
      o += g('6', K.titolo('concimi per le carenze', 'prima la diagnosi') + K.scheda(8, 36, 344, 176) +
        riga(56, 'fA', 'ferro: Ferro Magnesio, Ferrochelato, Ferquel') +
        riga(76, 'fL2', 'magnesio: Mg Act+, Ferro Magnesio, Magnesio chelato') +
        riga(96, 'fW', 'calcio: FitoFood Ca, Calcio Azoto Plus, Magnocal') +
        riga(116, 'fC1', 'zinco e manganese: Mg Act+, Micral') +
        riga(136, 'fL', 'azoto: Ferti M N30, Nithiol') +
        riga(156, 'fS', 'potassio: Leafkal, Best 15-5-30') +
        riga(176, 'fO', 'boro: Fito Food B10') +
        txt(180, 202, 'meglio con un tecnico e l\'analisi fogliare', 'tb tm'));
      return svg(o, S.cal_prodotti.etichetta);
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = { K: K };
  else root.LezioniCalabria = K;
})(typeof window !== 'undefined' ? window : this);
