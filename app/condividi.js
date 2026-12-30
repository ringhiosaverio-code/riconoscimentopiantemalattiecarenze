/* Invia al cliente: dalla lezione si ricavano immagini (PNG), un PDF e un video (MP4) da mandare con WhatsApp, e-mail o altre app.
   Tutto si crea sul telefono, senza inviare niente a servizi esterni; nome e recapito dell'agente restano nel telefono (localStorage).
   Ogni immagine, ogni pagina del PDF e ogni fotogramma del video riporta la frase che l'articolo 66 del regolamento (CE) 1107/2009
   impone alla pubblicità dei prodotti fitosanitari: tests/test_condividi.py controlla che sia su tutte le schede.
   Le funzioni di testo (frasi, a capo, impaginazione) e il PDF sono pure e si provano con node. Il video usa WebCodecs e
   app/lib/mp4-muxer.js (Vanilagy, licenza MIT), che si carica solo quando serve. */
(function (root) {
  'use strict';

  // art. 66 del regolamento (CE) n. 1107/2009: «Usare i prodotti fitosanitari con precauzione. Prima dell’uso leggere sempre
  // l’etichetta e le informazioni sul prodotto». Va su ogni scheda; si può sostituire «prodotti fitosanitari» con «fungicidi» ecc.
  var FRASE_LEGGE = 'Usare i prodotti fitosanitari con precauzione. Prima dell\u2019uso leggere sempre l\u2019etichetta e le informazioni sul prodotto.';
  var W = 1080, H = 1350;            // schede e PDF: 4:5
  var VW = 720, VH = 900, FPS = 15;  // video: stesso formato, più piccolo
  var VERSIONE = '20261230a';
  var CHIAVE = 'plantcare.agente';
  var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  var COL = { navy: '#003468', blu: '#0b5aa8', verde: '#6eb43f', verdeScuro: '#3f7a1f', arancio: '#f28c1b', testo: '#14233a', tenue: '#56657a', tinta: '#eef6e7', linea: '#dce3ec', piede: '#0a2442', carta: '#f5f8fb' };
  var FORN = { gowan: 'Gowan', mormino: 'Mormino', aifar: 'AIFAR' };
  // posizioni sulla scheda da 1080 x 1350 (il video disegna le stesse schede, ridotte)
  var G = {
    testata: 152, scena: { x: 40, y: 170, w: 1000, h: 611 },
    pa: { x: 56, y: 880, larg: 968, alt: 316 },
    el: { x: 56, y: 186, larg: 968, alt: 1010 },
    cop: { testata: 296, scena: { x: 98, y: 312, w: 884, h: 540 }, x: 56, y: 880, larg: 968, alt: 316 },
    piede: 1212
  };

  // ---------------------------------------------------------------- testo (funzioni pure)
  // le frasi di un testo: si divide dopo . ! ? seguiti da una maiuscola (non dopo «n. 18109» o «0,5 L/ha.» seguito da minuscola)
  function frasi(testo) {
    return String(testo == null ? '' : testo).trim().replace(/([.!?])(\s+)(?=[A-Z\u00c0-\u00d6\u00d8-\u00de\u00ab\u201c"(])/g, '$1\u0001').split('\u0001');
  }
  // le prime frasi che stanno in `max` caratteri (almeno la prima, intera)
  function testoBreve(testo, max) {
    var f = frasi(testo), out = f[0] || '';
    for (var i = 1; i < f.length; i++) { if ((out + ' ' + f[i]).length > max) break; out += ' ' + f[i]; }
    return out;
  }
  // righe che stanno in `larg` pixel; `mis(stringa)` dà la larghezza
  function avvolgi(mis, testo, larg) {
    var parole = String(testo == null ? '' : testo).split(/\s+/).filter(Boolean), righe = [], riga = '';
    parole.forEach(function (w) {
      var prova = riga ? riga + ' ' + w : w;
      if (!riga || mis(prova) <= larg) riga = prova; else { righe.push(riga); riga = w; }
    });
    if (riga) righe.push(riga);
    return righe;
  }
  // paragrafi [{t, punto}] disposti con il carattere `font`: ogni paragrafo ha le sue righe, la sua posizione y e la sua altezza
  function compone(misura, paras, larg, font, opz) {
    opz = opz || {};
    var mis = misura(font), rapporto = opz.rapporto || 1.36, spazio = opz.spazio == null ? 16 : opz.spazio, pad = opz.pad || 0;
    var rig = Math.round(font * rapporto), rientro = opz.rientro || 0, y = 0, out = [];
    paras.forEach(function (p) {
      var rient = p.punto ? Math.max(rientro, 0) : 0, ls = avvolgi(mis, p.t, larg - 2 * pad - rient), h = ls.length * rig + 2 * pad;
      out.push({ ls: ls, y: y, h: h, punto: !!p.punto });
      y += h + spazio;
    });
    return { paras: out, font: font, rig: rig, pad: pad, rientro: rientro, alt: out.length ? y - spazio : 0 };
  }
  // il carattere più grande (da fMax a fMin) con cui i paragrafi stanno nell'altezza `alt`; null se nemmeno a fMin
  function migliore(misura, paras, larg, alt, fMax, fMin, opz) {
    for (var f = fMax; f >= fMin; f -= 2) { var c = compone(misura, paras, larg, f, opz); if (c.alt <= alt) return c; }
    return null;
  }
  // una sola scheda se ci sta; altrimenti più schede, frase dopo frase (mai testo tagliato).
  // Prima si conta quante schede servono (riempiendole una dopo l'altra); poi lo stesso numero di schede
  // si riempie in modo uniforme: niente scheda finale con una frase sola.
  function impagina(misura, paras, larg, alt, fMax, fMin, opz) {
    var uno = migliore(misura, paras, larg, alt, fMax, fMin, opz);
    if (uno) return [uno];
    var fSplit = Math.max(fMin, Math.min(fMax, 34)), unita = [], pagine = [], cur = [];
    paras.forEach(function (p) { frasi(p.t).forEach(function (s, j) { unita.push({ t: s, punto: !!p.punto && j === 0, cont: j > 0 }); }); });
    function entra(lista, u) {
      if (u.cont && lista.length) lista[lista.length - 1] = { t: lista[lista.length - 1].t + ' ' + u.t, punto: lista[lista.length - 1].punto };
      else lista.push({ t: u.t, punto: u.punto });
    }
    unita.forEach(function (u) {
      var prova = cur.slice(); entra(prova, u);
      if (cur.length && compone(misura, prova, larg, fSplit, opz).alt > alt) { pagine.push(cur); cur = []; entra(cur, { t: u.t, punto: u.punto && !u.cont, cont: false }); }
      else cur = prova;
    });
    if (cur.length) pagine.push(cur);
    var n = pagine.length, m = unita.length;
    if (n > 1) { // le stesse n schede, con le frasi distribuite in modo uniforme (somma dei quadrati degli spazi vuoti minima)
      var memo = {};
      var pezzo = function (j, i) { // le frasi j..i-1 in una scheda: i paragrafi e la loro altezza
        var k = j + ',' + i, lista, t;
        if (!memo[k]) {
          lista = [];
          for (t = j; t < i; t++) entra(lista, t === j ? { t: unita[t].t, punto: unita[t].punto && !unita[t].cont, cont: false } : unita[t]);
          memo[k] = { lista: lista, alt: compone(misura, lista, larg, fSplit, opz).alt };
        }
        return memo[k];
      };
      var INF = 1e18, costo = [], da = [], k, i, j, c, a;
      for (k = 0; k <= n; k++) { costo.push([]); da.push([]); for (i = 0; i <= m; i++) { costo[k].push(INF); da[k].push(-1); } }
      costo[0][0] = 0;
      for (k = 0; k < n; k++) {
        for (j = k; j < m; j++) {
          if (costo[k][j] >= INF) continue;
          for (i = j + 1; i <= m; i++) {
            a = pezzo(j, i).alt;
            if (a > alt && i > j + 1) break; // più lunga non può che crescere
            c = costo[k][j] + Math.pow(Math.max(0, alt - a), 2);
            if (c < costo[k + 1][i]) { costo[k + 1][i] = c; da[k + 1][i] = j; }
          }
        }
      }
      if (costo[n][m] < INF) {
        var nuove = [];
        for (k = n, i = m; k > 0; k--) { j = da[k][i]; nuove.unshift(pezzo(j, i).lista); i = j; }
        pagine = nuove;
      }
    }
    return pagine.map(function (pg) { return migliore(misura, pg, larg, alt, fMax, 24, opz) || compone(misura, pg, larg, 24, opz); });
  }
  function nomiProdotti(l, dati) {
    var Lz = root.Lezioni, ff = (Lz && Lz.FORN) || FORN;
    return (l.prodotti || []).map(function (id) {
      var p = Lz && Lz.prodottoDa ? Lz.prodottoDa(dati, id) : ((dati && dati.prodotti) || []).filter(function (x) { return x.id === id; })[0];
      return p ? { nome: p.nome, forn: ff[p.fornitore] || p.fornitore || '' } : null;
    }).filter(Boolean);
  }
  // le schede della lezione (copertina, parole semplici, un passo per scheda, da ricordare, attenzione, chiusura).
  // `video`: nei passi solo le prime frasi, e niente «da ricordare», così il video resta sotto i due minuti
  function schede(l, dati, misura, opz) {
    opz = opz || {};
    var video = !!opz.video, n = l.passi.length, carte = [];
    var gruppo = ((dati && dati.gruppi) || []).filter(function (g) { return g.id === l.gruppo; })[0];
    var kicker = gruppo ? gruppo.titolo : 'Video-lezione';
    var parti = String(l.titolo).split(':'), corto = parti[0].trim(), sotto = parti.slice(1).join(':').trim();
    if (sotto) sotto = sotto.charAt(0).toUpperCase() + sotto.slice(1);
    carte.push({ tipo: 'copertina', kicker: kicker, titolo: corto, sotto: sotto, passo: opz.passoCopertina || n,
      corpo: migliore(misura, [{ t: l.breve }], G.cop.larg, G.cop.alt, video ? 46 : 44, 24, {}) || compone(misura, [{ t: l.breve }], G.cop.larg, 24, {}) });
    function elenco(titolo, voci, colore) {
      var paras = voci.map(function (v) { return { t: v, punto: true }; });
      impagina(misura, paras, G.el.larg, G.el.alt, video ? 46 : 44, video ? 34 : 30, { pad: 26, rientro: 0, spazio: 22 }).forEach(function (corpo, j, tutte) {
        carte.push({ tipo: 'elenco', kicker: corto, titolo: titolo + (tutte.length > 1 ? ' (' + (j + 1) + '/' + tutte.length + ')' : ''), colore: colore, corpo: corpo });
      });
    }
    if (l.semplice && l.semplice.length) elenco('In parole semplici', l.semplice, 'verde');
    l.passi.forEach(function (p, i) {
      var testo = video ? testoBreve(p.testo, 200) : p.testo;
      impagina(misura, [{ t: testo }], G.pa.larg, G.pa.alt, video ? 46 : 42, video ? 34 : 30, {}).forEach(function (corpo, j, tutte) {
        carte.push({ tipo: 'passo', kicker: kicker, titoloLezione: corto, num: i + 1, n: n, titolo: p.titolo, passo: i + 1, parte: j + 1, parti: tutte.length, corpo: corpo });
      });
    });
    if (!video && l.ricorda && l.ricorda.length) elenco('Da ricordare', l.ricorda, 'verde');
    if (l.attenzione && l.attenzione.length) elenco('Attenzione', l.attenzione, 'arancio');
    carte.push({ tipo: 'chiusura', kicker: corto, titolo: 'Dosi e usi: conta l\u2019etichetta', testo: (dati && dati.avvertenza) || '', prodotti: nomiProdotti(l, dati) });
    carte.forEach(function (c, i) { c.indice = i + 1; c.totale = carte.length; if (!c.kicker) c.kicker = kicker; });
    return carte;
  }
  // quanto resta a video una scheda (secondi): il tempo di leggerla senza fretta
  function durata(c) {
    if (c.tipo === 'copertina') return 3.5;
    if (c.tipo === 'chiusura') return 5;
    var ch = 0;
    c.corpo.paras.forEach(function (p) { p.ls.forEach(function (s) { ch += s.length; }); });
    return Math.max(5, Math.min(c.tipo === 'elenco' ? 16 : 14, 2.5 + ch / 15));
  }
  function nomeFile(l, ext, k) { return String(l.id).replace(/[^a-z0-9_-]+/gi, '-') + (k ? '-' + (k < 10 ? '0' : '') + k : '') + '.' + ext; }

  // ---------------------------------------------------------------- disegno della scheda (contesto 2D di una tela, coordinate 1080 x 1350)
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function scrivi(ctx, s, x, y, font, colore, allinea, maxW) {
    ctx.font = font; ctx.fillStyle = colore; ctx.textAlign = allinea || 'left'; ctx.textBaseline = 'alphabetic';
    if (maxW) ctx.fillText(s, x, y, maxW); else ctx.fillText(s, x, y);
  }
  function misuraCtx(ctx) { return function (s) { return ctx.measureText(s).width; }; }
  // il carattere più grande (da fMax a fMin) con cui `s` sta in `maxRighe` righe; se non basta, taglia con «…»
  function adatta(ctx, s, larg, fMax, fMin, peso, maxRighe) {
    var f, ls;
    for (f = fMax; f >= fMin; f -= 2) {
      ctx.font = peso + ' ' + f + 'px ' + FONT; ls = avvolgi(misuraCtx(ctx), s, larg);
      if (ls.length <= maxRighe) return { font: f, ls: ls };
    }
    ctx.font = peso + ' ' + fMin + 'px ' + FONT; ls = avvolgi(misuraCtx(ctx), s, larg);
    if (ls.length > maxRighe) { ls = ls.slice(0, maxRighe); ls[maxRighe - 1] = ls[maxRighe - 1].replace(/[\s.,;:]*\S*$/, '') + '\u2026'; }
    return { font: fMin, ls: ls };
  }
  function testata(ctx, c, altezza, titolo, sotto) {
    var g = ctx.createLinearGradient(0, 0, W, altezza); g.addColorStop(0, COL.navy); g.addColorStop(1, COL.blu);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, altezza);
    ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W - 30, 10, 190, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 260, altezza + 40, 110, 0, 6.2832); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(0, altezza - 8, W, 8);
    ctx.fillStyle = COL.verde; ctx.fillRect(0, altezza - 8, Math.max(40, Math.round(W * c.indice / c.totale)), 8);
    scrivi(ctx, String(c.kicker || '').toUpperCase(), 56, 48, '700 24px ' + FONT, '#b9d6f4', 'left', 840);
    scrivi(ctx, c.indice + '/' + c.totale, W - 56, 48, '700 24px ' + FONT, '#b9d6f4', 'right');
    if (altezza <= 160) {
      var t = adatta(ctx, titolo, 968, 42, 30, 800, 2), lh = Math.round(t.font * 1.16), y0 = Math.round(86 + t.font * 0.35);
      t.ls.forEach(function (s, i) { scrivi(ctx, s, 56, y0 + i * lh, '800 ' + t.font + 'px ' + FONT, '#ffffff'); });
    } else {
      var ct = adatta(ctx, titolo, 968, 64, 40, 800, 2), lc = Math.round(ct.font * 1.12), yy = 100 + ct.font * 0.8;
      ct.ls.forEach(function (s, i) { scrivi(ctx, s, 56, Math.round(yy + i * lc), '800 ' + ct.font + 'px ' + FONT, '#ffffff'); });
      if (sotto) {
        var st = adatta(ctx, sotto, 968, 36, 28, 600, 2), y1 = Math.round(yy + (ct.ls.length - 1) * lc + 22 + st.font);
        st.ls.forEach(function (s, i) { scrivi(ctx, s, 56, y1 + i * Math.round(st.font * 1.2), '600 ' + st.font + 'px ' + FONT, '#cfe0f7'); });
      }
    }
  }
  function pannelloScena(ctx, im, x, y, w, h) {
    ctx.save(); ctx.shadowColor = 'rgba(0,30,60,0.18)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
    rr(ctx, x, y, w, h, 28); ctx.fillStyle = COL.tinta; ctx.fill(); ctx.restore();
    if (im) { ctx.save(); rr(ctx, x, y, w, h, 28); ctx.clip(); ctx.drawImage(im, x, y, w, h); ctx.restore(); }
  }
  // paragrafi già disposti (compone): a destra del segno e, se chiesto, dentro un riquadro
  function disegnaCorpo(ctx, corpo, x, y, larg, stile) {
    stile = stile || {};
    corpo.paras.forEach(function (p) {
      var yy = y + p.y;
      if (stile.riquadro) {
        rr(ctx, x, yy, larg, p.h, 22); ctx.fillStyle = COL.carta; ctx.fill();
        ctx.strokeStyle = COL.linea; ctx.lineWidth = 2; ctx.stroke();
        rr(ctx, x, yy + 14, 10, p.h - 28, 5); ctx.fillStyle = stile.colore; ctx.fill();
      }
      p.ls.forEach(function (riga, i) {
        scrivi(ctx, riga, x + corpo.pad + 14 * (stile.riquadro ? 1 : 0), yy + corpo.pad + i * corpo.rig + corpo.font, '500 ' + corpo.font + 'px ' + FONT, COL.testo);
      });
    });
  }
  function piede(ctx, ag) {
    var y = G.piede, riga = [ag && ag.nome, ag && ag.ruolo, ag && ag.contatto].filter(Boolean).join('  \u00b7  ');
    ctx.fillStyle = COL.piede; ctx.fillRect(0, y, W, H - y);
    ctx.fillStyle = COL.verde; ctx.fillRect(0, y, W, 6);
    ctx.font = '600 27px ' + FONT;
    var ls = avvolgi(misuraCtx(ctx), FRASE_LEGGE, 968), y0 = y + (riga ? 84 : 62);
    if (riga) scrivi(ctx, riga, 56, y + 46, '700 30px ' + FONT, '#d8ecc4', 'left', 968);
    ls.forEach(function (s, i) { scrivi(ctx, s, 56, y0 + i * 36, '600 27px ' + FONT, '#ffffff'); });
  }
  function cartaCopertina(ctx, c, im) {
    testata(ctx, c, G.cop.testata, c.titolo, c.sotto);
    var s = G.cop.scena; pannelloScena(ctx, im, s.x, s.y, s.w, s.h);
    disegnaCorpo(ctx, c.corpo, G.cop.x, G.cop.y, G.cop.larg, {});
  }
  function cartaPasso(ctx, c, im) {
    testata(ctx, c, G.testata, c.titoloLezione);
    var s = G.scena; pannelloScena(ctx, im, s.x, s.y, s.w, s.h);
    ctx.fillStyle = COL.verde; ctx.beginPath(); ctx.arc(88, 834, 34, 0, 6.2832); ctx.fill();
    scrivi(ctx, String(c.num), 88, 847, '800 36px ' + FONT, '#ffffff', 'center');
    var tit = c.titolo + (c.parti > 1 ? ' (' + c.parte + '/' + c.parti + ')' : ''), t = adatta(ctx, tit, 880, 44, 30, 800, 1);
    scrivi(ctx, t.ls[0], 140, 846, '800 ' + t.font + 'px ' + FONT, COL.navy);
    disegnaCorpo(ctx, c.corpo, G.pa.x, G.pa.y, G.pa.larg, {});
  }
  function cartaElenco(ctx, c) {
    testata(ctx, c, G.testata, c.titolo);
    disegnaCorpo(ctx, c.corpo, G.el.x, G.el.y, G.el.larg, { riquadro: true, colore: c.colore === 'arancio' ? COL.arancio : COL.verde });
  }
  function cartaChiusura(ctx, c, ag) {
    testata(ctx, c, G.testata, c.titolo);
    var y = 210, mis;
    ctx.font = '500 38px ' + FONT; mis = misuraCtx(ctx);
    avvolgi(mis, c.testo, 968).forEach(function (s, i) { scrivi(ctx, s, 56, y + i * 54, '500 38px ' + FONT, COL.testo); });
    y += avvolgi(mis, c.testo, 968).length * 54 + 30;
    if (c.prodotti.length) {
      scrivi(ctx, 'Prodotti di questa lezione', 56, y + 26, '700 30px ' + FONT, COL.tenue);
      var x = 56, yy = y + 52, voci = c.prodotti.slice(0, 8);
      voci.forEach(function (p) {
        var s = p.nome + (p.forn ? '  \u00b7  ' + p.forn : '');
        ctx.font = '700 28px ' + FONT; var w = Math.min(968, Math.ceil(ctx.measureText(s).width) + 40);
        if (x + w > 1024) { x = 56; yy += 66; }
        rr(ctx, x, yy, w, 52, 26); ctx.fillStyle = COL.tinta; ctx.fill(); ctx.strokeStyle = COL.verde; ctx.lineWidth = 2; ctx.stroke();
        scrivi(ctx, s, x + 20, yy + 35, '700 28px ' + FONT, COL.navy, 'left', w - 30);
        x += w + 14;
      });
      if (c.prodotti.length > voci.length) scrivi(ctx, '+ altri ' + (c.prodotti.length - voci.length), x, yy + 35, '700 28px ' + FONT, COL.tenue);
    }
    var righe = [ag && ag.nome, ag && ag.ruolo, ag && ag.contatto].filter(Boolean);
    if (righe.length) {
      var by = 996;
      rr(ctx, 56, by, 968, 192, 26); ctx.fillStyle = COL.navy; ctx.fill();
      scrivi(ctx, 'PER INFORMAZIONI', 92, by + 46, '700 24px ' + FONT, '#b9d6f4');
      righe.slice(0, 3).forEach(function (s, i) { scrivi(ctx, s, 92, by + 96 + i * 40, (i === 0 ? '800 38px ' : '600 30px ') + FONT, '#ffffff', 'left', 890); });
    }
  }
  // disegna la scheda `c`; `im` è lo schema (immagine o tela) dei passi e della copertina, `ag` i dati dell'agente
  function disegna(ctx, c, im, ag) {
    ctx.save();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    if (c.tipo === 'copertina') cartaCopertina(ctx, c, im);
    else if (c.tipo === 'passo') cartaPasso(ctx, c, im);
    else if (c.tipo === 'elenco') cartaElenco(ctx, c);
    else cartaChiusura(ctx, c, ag);
    piede(ctx, ag);
    ctx.restore();
  }

  // ---------------------------------------------------------------- PDF (una scheda per pagina, JPEG dentro)
  function esadecimale16(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) { var h = s.charCodeAt(i).toString(16); o += '0000'.slice(h.length) + h; }
    return o.toUpperCase();
  }
  // pagine: [{dati: Uint8Array JPEG, w, h}]; pw x ph: dimensione della pagina in punti
  function pdfDaJpeg(pagine, pw, ph, titolo) {
    var enc = new TextEncoder(), parti = [], pos = 0, offs = [], N = pagine.length, kids = [], k;
    function metti(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parti.push(b); pos += b.length; }
    function obj(n, corpo) { offs[n] = pos; metti(n + ' 0 obj\n' + corpo + '\nendobj\n'); }
    metti('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    for (k = 0; k < N; k++) kids.push((3 + k * 3) + ' 0 R');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + N + ' >>');
    pagine.forEach(function (jp, i) {
      var pg = 3 + i * 3, ct = pg + 1, im = pg + 2, cont = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>');
      obj(ct, '<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream');
      offs[im] = pos;
      metti(im + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + jp.w + ' /Height ' + jp.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jp.dati.length + ' >>\nstream\n');
      metti(jp.dati); metti('\nendstream\nendobj\n');
    });
    var info = 3 + N * 3;
    obj(info, '<< /Title <FEFF' + esadecimale16(String(titolo || '')) + '> /Creator (PlantCare) >>');
    var xref = pos, righe = ['xref\n0 ' + (info + 1) + '\n0000000000 65535 f \n'];
    for (k = 1; k <= info; k++) righe.push(('0000000000' + offs[k]).slice(-10) + ' 00000 n \n');
    metti(righe.join('') + 'trailer\n<< /Size ' + (info + 1) + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var tot = new Uint8Array(pos), o = 0;
    parti.forEach(function (b) { tot.set(b, o); o += b.length; });
    return tot;
  }

  // ---------------------------------------------------------------- lo schema della lezione come immagine (solo nel browser)
  var cssCache = null;
  // le regole di app/lezioni.css che riguardano gli schemi, riscritte per un SVG da solo (sempre colori del tema chiaro)
  function cssScena() {
    if (cssCache) return cssCache;
    var base = [], anim = [], fogli = (root.document && root.document.styleSheets) || [], i, k;
    for (i = 0; i < fogli.length; i++) {
      var regole; try { regole = fogli[i].cssRules; } catch (e) { continue; }
      if (!regole) continue;
      for (k = 0; k < regole.length; k++) {
        var r = regole[k];
        if (r.type === 7) { base.push(r.cssText); continue; }   // @keyframes
        if (r.type !== 1 || !/^\.lz-svg(\s|,|$)/.test(r.selectorText)) continue;
        var sel = r.selectorText.replace(/\.lz-svg\s+/g, '').replace(/^\.lz-svg$/, 'svg');
        base.push(sel + '{' + r.style.cssText + '}');
        if (r.style.animationDelay) anim.push({ sel: sel, rit: r.style.animationDelay.split(',') });
      }
    }
    cssCache = { base: base.join('') + 'svg{--fg:' + COL.testo + ';--head:' + COL.navy + ';--muted:' + COL.tenue + '}', anim: anim };
    return cssCache;
  }
  // t = null: schema fermo nella posizione finale; t = secondi dall'inizio del passo: ogni animazione bloccata a quell'istante
  function cssFinale(t) {
    var c = cssScena();
    if (t == null) return c.base + '*{animation:none!important}.mv.on{transform:translate(var(--dx,0),var(--dy,0))}.glow{opacity:.5}';
    return c.base + c.anim.map(function (a) {
      return a.sel + '{animation-play-state:paused!important;animation-delay:' + a.rit.map(function (d) { return 'calc(' + d.trim() + ' - ' + t.toFixed(3) + 's)'; }).join(',') + '!important}';
    }).join('');
  }
  var ANIMATE = /class="[^"]*\b(cade|deriva|pulso|gira|fluisce|zzz|glow)\b/;
  // lo SVG del passo, con un segnaposto per le regole; `animata`: ci sono movimenti che non finiscono mai
  function scenaBase(l, passo, w, h) {
    var Lz = root.Lezioni, sc = Lz && Lz.Scene.scene[l.scena];
    if (!sc) return null;
    var host = root.document.createElement('div'), animata = false, i;
    host.innerHTML = sc.svg();
    var s = host.querySelector('svg'); if (!s) return null;
    var els = s.querySelectorAll('.e');
    for (i = 0; i < els.length; i++) {
      if (Lz.visibile(els[i].getAttribute('data-p'), passo)) { els[i].classList.add('on'); if (ANIMATE.test(els[i].outerHTML)) animata = true; }
    }
    s.setAttribute('width', w); s.setAttribute('height', h); s.removeAttribute('role');
    var st = root.document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = '@@CSS@@';
    s.insertBefore(st, s.firstChild);
    return { testo: new root.XMLSerializer().serializeToString(s), animata: animata };
  }
  function caricaImmagine(base, t) {
    var svg = base.testo.replace('@@CSS@@', '<![CDATA[' + cssFinale(t) + ']]>');
    return new Promise(function (ok, ko) {
      var url = root.URL.createObjectURL(new root.Blob([svg], { type: 'image/svg+xml;charset=utf-8' })), im = new root.Image();
      im.onload = function () { ok({ im: im, url: url }); };
      im.onerror = function () { root.URL.revokeObjectURL(url); ko(new Error('Non riesco a disegnare lo schema.')); };
      im.src = url;
    });
  }
  function passoCopertina(l) {
    var Lz = root.Lezioni, sc = Lz && Lz.Scene.scene[l.scena], n = l.passi.length;
    if (!sc) return n;
    var conta = Lz.elementiPerPasso(sc.svg(), n), best = 1;
    for (var i = 0; i < conta.length; i++) if (conta[i] >= conta[best - 1]) best = i + 1;   // a pari merito, l'ultimo
    return best;
  }

  // ---------------------------------------------------------------- l'agente (restano solo nel telefono)
  function tagli(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 60); }
  function leggiAgente() {
    try { var o = JSON.parse(root.localStorage.getItem(CHIAVE) || '{}') || {}; return { nome: tagli(o.nome), ruolo: tagli(o.ruolo), contatto: tagli(o.contatto) }; }
    catch (e) { return { nome: '', ruolo: '', contatto: '' }; }
  }
  function salvaAgente(campo, valore) {
    var a = leggiAgente(); a[campo] = tagli(valore);
    try { root.localStorage.setItem(CHIAVE, JSON.stringify(a)); } catch (e) { /* senza memoria resta valido per questa volta */ }
    return a;
  }

  // ---------------------------------------------------------------- creare i file (solo nel browser)
  function tela(w, h) { var c = root.document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function misuratore(ctx) {
    return function (font) { ctx.font = '500 ' + font + 'px ' + FONT; return function (s) { return ctx.measureText(s).width; }; };
  }
  function daTela(cv, tipo, qualita) {
    return new Promise(function (ok, ko) { cv.toBlob(function (b) { if (b) ok(b); else ko(new Error('Non riesco a salvare la scheda.')); }, tipo, qualita); });
  }
  function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function controlla(opz) { if (opz && opz.fermo && opz.fermo()) throw new Error('annullato'); }
  function dimScena(c) { var s = c.tipo === 'copertina' ? G.cop.scena : G.scena; return s; }

  // le schede come immagini (tipo 'image/png' o 'image/jpeg'); `fine(blob, i, carte)` riceve ognuna
  async function creaSchede(l, dati, opz, tipo, qualita, fine) {
    var cv = tela(W, H), ctx = cv.getContext('2d'), ag = leggiAgente();
    var carte = schede(l, dati, misuratore(ctx), { passoCopertina: passoCopertina(l) });
    for (var i = 0; i < carte.length; i++) {
      controlla(opz);
      var c = carte[i], r = null;
      if (c.passo) {
        var d = dimScena(c), base = scenaBase(l, c.passo, d.w, d.h);
        if (base) r = await caricaImmagine(base, null);
      }
      disegna(ctx, c, r && r.im, ag);
      if (r) root.URL.revokeObjectURL(r.url);
      await fine(await daTela(cv, tipo, qualita), i, carte);
      if (opz && opz.prog) opz.prog(i + 1, carte.length, 'Scheda');
      await pausa(0);
    }
  }
  async function creaImmagini(l, dati, opz) {
    var files = [];
    await creaSchede(l, dati, opz, 'image/png', undefined, function (b, i) { files.push(new root.File([b], nomeFile(l, 'png', i + 1), { type: 'image/png' })); });
    return files;
  }
  async function creaPdf(l, dati, opz) {
    var pagine = [];
    await creaSchede(l, dati, opz, 'image/jpeg', 0.9, async function (b) { pagine.push({ dati: new Uint8Array(await b.arrayBuffer()), w: W, h: H }); });
    return [new root.File([pdfDaJpeg(pagine, 540, 675, l.titolo)], nomeFile(l, 'pdf'), { type: 'application/pdf' })];
  }

  var CODEC = ['avc1.4d001f', 'avc1.640028', 'avc1.42001f'];   // H.264 (Main, High, Baseline): lo leggono WhatsApp, iPhone e Android
  function caricaMuxer() {
    if (root.Mp4Muxer) return Promise.resolve();
    return new Promise(function (ok, ko) {
      var s = root.document.createElement('script');
      s.src = 'app/lib/mp4-muxer.js?v=' + VERSIONE; s.onload = ok; s.onerror = function () { ko(new Error('Non riesco a caricare il programma dei video: serve la rete la prima volta.')); };
      root.document.head.appendChild(s);
    });
  }
  async function sceltaCodec() {
    for (var i = 0; i < CODEC.length; i++) {
      try { var s = await root.VideoEncoder.isConfigSupported({ codec: CODEC[i], width: VW, height: VH, bitrate: 1000000, framerate: FPS }); if (s && s.supported) return CODEC[i]; } catch (e) { /* si prova il successivo */ }
    }
    return null;
  }
  // il video: ogni scheda resta il tempo di leggerla; gli schemi si muovono come nella lezione. Senza voce: i testi sono sullo schermo.
  async function creaVideo(l, dati, opz) {
    if (typeof root.VideoEncoder !== 'function' || typeof root.VideoFrame !== 'function') throw new Error('Questo telefono non sa creare video: usa le immagini o il PDF.');
    var codec = await sceltaCodec();
    if (!codec) throw new Error('Questo telefono non sa creare video H.264: usa le immagini o il PDF.');
    await caricaMuxer();
    var M = root.Mp4Muxer, cv = tela(VW, VH), ctx = cv.getContext('2d'), prec = tela(VW, VH), pctx = prec.getContext('2d'), ag = leggiAgente();
    var carte = schede(l, dati, misuratore(ctx), { video: true, passoCopertina: passoCopertina(l) });
    var muxer = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: 'avc', width: VW, height: VH, frameRate: FPS }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
    var errore = null, chunk = 0;
    var enc = new root.VideoEncoder({ output: function (c, meta) { chunk++; muxer.addVideoChunk(c, meta); }, error: function (e) { errore = e; } });
    enc.configure({ codec: codec, width: VW, height: VH, bitrate: 1000000, framerate: FPS, latencyMode: 'quality' });
    var k = VW / W, idx = 0, totale = 0, fatti = 0;
    carte.forEach(function (c) { totale += Math.round(durata(c) * FPS); });
    try {
      for (var i = 0; i < carte.length; i++) {
        var c = carte[i], nF = Math.round(durata(c) * FPS), base = null, ultima = null, fermo = false;
        if (c.passo) { var d = dimScena(c); base = scenaBase(l, c.passo, Math.round(d.w * k), Math.round(d.h * k)); }
        for (var f = 0; f < nF; f++) {
          controlla(opz);
          if (errore) throw errore;
          var t = f / FPS, ridisegna = true;
          if (base && (base.animata || t < 3.4 || !ultima)) {
            if (ultima) root.URL.revokeObjectURL(ultima.url);
            ultima = await caricaImmagine(base, t);
          } else if (f > 0 && !(c.tipo === 'copertina' && f < 1)) ridisegna = f < 8;   // schermo fermo: la tela resta quella di prima
          if (ridisegna) {
            ctx.setTransform(k, 0, 0, k, 0, 0);
            disegna(ctx, c, ultima && ultima.im, ag);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            if (i > 0 && f < FPS * 0.4) { ctx.globalAlpha = 1 - f / (FPS * 0.4); ctx.drawImage(prec, 0, 0); ctx.globalAlpha = 1; }
          }
          var fr = new root.VideoFrame(cv, { timestamp: Math.round(idx * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
          enc.encode(fr, { keyFrame: idx % (FPS * 2) === 0 });
          fr.close(); idx++; fatti++;
          while (enc.encodeQueueSize > 6) await pausa(4);
          if (fatti % 8 === 0) { if (opz && opz.prog) opz.prog(fatti, totale, 'Video'); await pausa(0); }
        }
        if (ultima) root.URL.revokeObjectURL(ultima.url);
        pctx.clearRect(0, 0, VW, VH); pctx.drawImage(cv, 0, 0);
      }
      await enc.flush();
    } finally { try { enc.close(); } catch (e) { /* già chiuso */ } }
    if (errore) throw errore;
    if (!chunk) throw new Error('Il video è venuto vuoto: usa le immagini o il PDF.');
    muxer.finalize();
    return [new root.File([muxer.target.buffer], nomeFile(l, 'mp4'), { type: 'video/mp4' })];
  }

  // ---------------------------------------------------------------- i comandi nella lezione
  function el(tag, cls, html) { var e = root.document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function mb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  var aperta = null;
  function chiudiFinestra() {
    if (!aperta) return;
    aperta.urls.forEach(function (u) { root.URL.revokeObjectURL(u); });
    if (aperta.div.parentNode) aperta.div.parentNode.removeChild(aperta.div);
    root.document.body.classList.remove('cd-blocca'); root.document.removeEventListener('keydown', aperta.tasto);
    if (aperta.torna && aperta.torna.focus) aperta.torna.focus();
    aperta = null;
  }
  function condivisibile(files) { return !!(root.navigator && root.navigator.canShare && root.navigator.share && root.navigator.canShare({ files: files })); }
  // la finestra con i file pronti: Invia (WhatsApp, e-mail...) se il telefono lo permette, Salva sempre
  function apriFinestra(files, l, torna) {
    chiudiFinestra();
    var div = el('div', 'cd-fin'), urls = [], tipo = files[0].type, tutti = files.length;
    div.setAttribute('role', 'dialog'); div.setAttribute('aria-modal', 'true'); div.setAttribute('aria-label', 'Materiale per il cliente');
    var barra = el('div', 'cd-barra', '<h2>' + esc(tipo.indexOf('image') === 0 ? tutti + ' immagini pronte' : tipo === 'video/mp4' ? 'Video pronto' : 'PDF pronto') + '</h2>');
    var bInvia = el('button', '', 'Invia'), bSalva = el('button', 'secondary', tutti > 1 ? 'Salva tutte' : 'Salva'), bChiudi = el('button', 'secondary', 'Chiudi');
    bInvia.type = bSalva.type = bChiudi.type = 'button';
    if (!condivisibile(files)) bInvia.hidden = true;
    barra.appendChild(bInvia); barra.appendChild(bSalva); barra.appendChild(bChiudi);
    var nota = el('p', 'cd-nota', 'Prima di inviare controlla che il prodotto sia ancora autorizzato e che le indicazioni coincidano con l\u2019etichetta in vigore.');
    var griglia = el('div', 'cd-griglia');
    files.forEach(function (f, i) {
      var url = root.URL.createObjectURL(f), v = el('div', 'cd-voce'), a = el('a', '', 'Salva ' + esc(f.name) + ' (' + mb(f.size) + ')');
      urls.push(url); a.href = url; a.download = f.name;
      if (f.type.indexOf('image') === 0) { var im = el('img'); im.src = url; im.alt = 'Scheda ' + (i + 1) + ' di ' + tutti; v.appendChild(im); }
      else if (f.type === 'video/mp4') { var vd = el('video'); vd.src = url; vd.controls = true; vd.setAttribute('playsinline', ''); vd.preload = 'metadata'; v.appendChild(vd); }
      else v.appendChild(el('div', 'cd-doc', 'PDF<br><small>' + esc(f.name) + '</small>'));
      v.appendChild(a); griglia.appendChild(v);
    });
    div.appendChild(barra); div.appendChild(nota); div.appendChild(griglia);
    var tasto = function (e) { if (e.key === 'Escape') chiudiFinestra(); };
    root.document.addEventListener('keydown', tasto); root.document.body.classList.add('cd-blocca'); root.document.body.appendChild(div);
    aperta = { div: div, urls: urls, tasto: tasto, torna: torna };
    bChiudi.addEventListener('click', chiudiFinestra);
    bSalva.addEventListener('click', function () {
      Array.prototype.forEach.call(griglia.querySelectorAll('a'), function (a, i) { setTimeout(function () { a.click(); }, i * 400); });
    });
    bInvia.addEventListener('click', function () {
      root.navigator.share({ files: files, title: l.titolo }).catch(function (e) {
        if (e && e.name === 'AbortError') return;
        nota.textContent = 'Non riesco ad aprire l\u2019invio da qui: usa Salva e manda il file dall\u2019app che preferisci.';
      });
    });
    bChiudi.focus();
  }
  function messaggio(e) {
    var m = e && e.message ? String(e.message) : '';
    if (m === 'annullato') return '';
    return /^(Questo|Non riesco|Il video)/.test(m) ? m : 'Non sono riuscito a creare il file. Riprova, oppure usa le immagini.';
  }
  // il pannello «Invia al cliente» dentro la pagina della lezione
  function pannello(box, l, dati) {
    if (!box || !root.document) return;
    var ag = leggiAgente();
    box.innerHTML = '<div class="lz-invia"><h3>Invia al cliente</h3>' +
      '<p class="muted small">Dalla lezione si ricavano schede da mandare con WhatsApp, e-mail o altre app: immagini, un PDF oppure un video. Ogni scheda riporta la frase di legge sulla pubblicit\u00e0 dei prodotti fitosanitari. I file si creano su questo telefono: non viene inviato nulla a nessuno.</p>' +
      '<div class="lz-invia-b"><button type="button" data-cd="immagini">Immagini</button><button type="button" class="secondary" data-cd="pdf">PDF</button><button type="button" class="secondary" data-cd="video">Video</button></div>' +
      '<p class="cd-stato muted small" role="status" aria-live="polite"></p>' +
      '<details class="more"><summary>Il tuo nome sulle schede</summary>' +
      '<label class="cd-campo">Nome e cognome<input type="text" maxlength="60" autocomplete="off" data-cd-campo="nome"></label>' +
      '<label class="cd-campo">Ruolo o azienda<input type="text" maxlength="60" autocomplete="off" data-cd-campo="ruolo"></label>' +
      '<label class="cd-campo">Telefono o e-mail<input type="text" maxlength="60" autocomplete="off" data-cd-campo="contatto"></label>' +
      '<p class="muted small">Restano solo su questo telefono e compaiono in fondo alle schede.</p></details></div>';
    var q = function (s) { return box.querySelector(s); }, stato = q('.cd-stato'), bottoni = Array.prototype.slice.call(box.querySelectorAll('[data-cd]')), occupato = false;
    ['nome', 'ruolo', 'contatto'].forEach(function (k) {
      var i = q('[data-cd-campo="' + k + '"]'); i.value = ag[k];
      i.addEventListener('input', function () { salvaAgente(k, i.value); });
    });
    function genera(tipo, bottone) {
      if (occupato) return;
      occupato = true; bottoni.forEach(function (b) { b.disabled = true; }); stato.textContent = 'Preparo\u2026';
      var opz = { prog: function (a, n, t) { stato.textContent = t + ' ' + a + ' di ' + n + '\u2026'; } };
      var p = tipo === 'immagini' ? creaImmagini(l, dati, opz) : tipo === 'pdf' ? creaPdf(l, dati, opz) : creaVideo(l, dati, opz);
      p.then(function (files) { stato.textContent = ''; apriFinestra(files, l, bottone); })
        .catch(function (e) { stato.textContent = messaggio(e); })
        .then(function () { occupato = false; bottoni.forEach(function (b) { b.disabled = false; }); });
    }
    bottoni.forEach(function (b) { b.addEventListener('click', function () { genera(b.getAttribute('data-cd'), b); }); });
  }

  var API = {
    FRASE_LEGGE: FRASE_LEGGE, W: W, H: H, VW: VW, VH: VH, FPS: FPS, G: G, frasi: frasi, testoBreve: testoBreve, avvolgi: avvolgi, compone: compone,
    migliore: migliore, impagina: impagina, schede: schede, durata: durata, nomeFile: nomeFile, disegna: disegna, pdfDaJpeg: pdfDaJpeg,
    cssFinale: cssFinale, leggiAgente: leggiAgente, salvaAgente: salvaAgente, creaImmagini: creaImmagini, creaPdf: creaPdf, creaVideo: creaVideo,
    pannello: pannello, chiudiFinestra: chiudiFinestra, misuratore: misuratore, passoCopertina: passoCopertina
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Condividi = API;
})(typeof window !== 'undefined' ? window : this);
