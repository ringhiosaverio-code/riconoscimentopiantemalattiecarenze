/* Domande da agronomo per i casi incerti (configs/chiave_sintomi.yaml, verificate da tests/test_domande.py).
   1. Domanda decisiva: tra i segni della chiave, quello che separa meglio le cause più probabili per il modello
      (es. fumaggine o melanosi: "la patina nera si toglie strofinando?"). Si mostra in alto, con un tocco.
      Si chiede quando il modello è incerto o la seconda causa arriva almeno al 10% (oidio o peronospora della vite).
   2. Domande sulla coltura: caratteri che si vedono sulla pianta (germogli rossastri nel limone, foglie piccole
      nel mandarino) quando il lettore della coltura è incerto tra due agrumi.
   3. Melata: cocciniglie molli, cotonello, aleurodidi, afidi e psille producono melata, su cui cresce la fumaggine;
      se il lettore degli insetti li vede, la fumaggine diventa più probabile (le cocciniglie a scudetto non fanno
      melata e non contano). Non si applica se la prima risposta è già la colonia dell'insetto (la causa da curare).
   4. Danno attribuito all'insetto giusto: una classe generica passa a quella della coltura se la coltura è nota o
      il lettore degli insetti vede l'insetto (mine serpentine sugli agrumi: minatrice degli agrumi, non mosche
      minatrici, che sugli agrumi non ci sono).
   5. Lettura a riquadri: se il modello è incerto, la foto si guarda anche a pezzi (9 riquadri, metà del lato corto);
      se un riquadro vede come prima risposta una causa che ha un segno nella chiave e che non è la prima della foto
      intera (es. fumaggine su poche foglie), l'app chiede quel segno. Il riquadro non decide: decide la risposta.
   6. Coltura e malattia che si contraddicono: se la malattia è riconosciuta bene (almeno il 50%) ma non colpisce la
      coltura vista dal lettore, ha ragione la malattia (docs/miglioramento.md §66: giusta nel 94% dei casi, la
      coltura nel 3%). Prima l'app faceva il contrario e scartava la malattia (es. la ruggine del frumento, con le
      foglie prese per aglio).
   Funzioni pure su vettori di probabilità: le usa app.js e le provano i test con node. */
(function (root) {
  'use strict';

  function somma(p) { return p.reduce(function (a, b) { return a + b; }, 0); }
  function norm(p) { var s = somma(p); return s > 0 ? p.map(function (x) { return x / s; }) : p; }
  function ordine(p, k) {
    return p.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, k);
  }
  function indici(labels, scelte) {
    return (scelte || []).map(function (l) { return labels.indexOf(l); }).filter(function (i) { return i >= 0; });
  }

  // il modello è incerto: prima risposta sotto il 60% o seconda almeno al 25% (come «Risposta incerta» nell'app)
  function incerto(p) {
    var t = ordine(p, 2);
    return t[0][0] < 0.6 || (t.length > 1 && t[1][0] >= 0.25);
  }

  // c'è una seconda causa da escludere: modello incerto, oppure seconda causa almeno al 10% anche con la prima
  // sopra il 60% (docs/miglioramento.md §38: test Z +25 risposte giuste su 4348, nessuna persa; banchi di vite e
  // pomodoro +3 e +2; domande dal 7% all'11% delle foto)
  function secondaCausa(p) {
    var t = ordine(p, 2);
    return incerto(p) || (t.length > 1 && t[1][0] >= 0.10);
  }

  // segno che separa meglio le prime cause: la sua massa tra le prime 3 (con almeno il 5%) e la massa delle altre
  // devono essere entrambe grandi; punteggio = la minore delle due. Segni già risposti esclusi.
  function domandaDecisiva(segni, pDisease, labels, risposte, minimo) {
    risposte = risposte || {};
    var prime = ordine(pDisease, 3).filter(function (x) { return x[0] >= 0.05; }), best = null;
    if (prime.length < 2 && !(prime.length === 1 && prime[0][0] < 0.6)) return null;
    (segni || []).forEach(function (s) {
      if (risposte['k_' + s.id]) return;
      var ks = indici(labels, s.classi);
      if (!ks.length) return;
      var dentro = 0, fuori = 0;
      prime.forEach(function (x) { if (ks.indexOf(x[1]) >= 0) dentro += x[0]; else fuori += x[0]; });
      if (prime.length === 1) fuori = 1 - prime[0][0];  // una sola causa, incerta: il segno la conferma o no
      var punti = Math.min(dentro, fuori);
      if (dentro > 0 && (!best || punti > best.punti)) best = { segno: s, punti: punti, dentro: dentro, fuori: fuori };
    });
    return best && best.punti >= (minimo || 0.08) ? best : null;
  }

  // domanda sulla coltura quando le prime due colture sono tra quelle della domanda e il segno ne indica una sola
  function domandaColtura(domande, pPlant, labels, risposte, soglia) {
    risposte = risposte || {};
    var t = ordine(pPlant, 2);
    if (t.length < 2 || t[0][0] >= (soglia || 0.9) || t[1][0] < 0.05) return null;
    var a = labels[t[0][1]], b = labels[t[1][1]], best = null;
    (domande || []).forEach(function (q) {
      if (risposte['c_' + q.id] || best) return;
      var fra = q.fra || [];
      if (fra.indexOf(a) < 0 || fra.indexOf(b) < 0) return;
      if ((q.si.indexOf(a) >= 0) !== (q.si.indexOf(b) >= 0)) best = { domanda: q, tra: [a, b] };
    });
    return best;
  }

  // risposte alle domande sulla coltura: «Sì» moltiplica per 4 le colture con il segno e divide per 4 le altre
  // tra cui la domanda distingue; «No» il contrario
  function applicaColtura(domande, pPlant, labels, risposte) {
    var p = pPlant.slice(), note = [];
    (domande || []).forEach(function (q) {
      var r = (risposte || {})['c_' + q.id];
      if (r !== 'si' && r !== 'no') return;
      var f = r === 'si' ? 4 : 0.25;
      p = norm(p.map(function (x, i) {
        var l = labels[i];
        if (q.si.indexOf(l) >= 0) return x * f;
        if ((q.fra || []).indexOf(l) >= 0) return x / f;
        return x;
      }));
      note.push((r === 'si' ? 'hai visto ' : 'non ci sono ') + q.breve + ': ' + q.nota);
    });
    return { plant: p, note: note };
  }

  // coltura e malattia insieme. ospiti = colture di ogni malattia (vuoto: tutte); assenti = malattie da quarantena che in
  // Europa non ci sono (non bastano a smentire la coltura). Tipi: "foto" (coltura sicura: restano le malattie che la
  // colpiscono), "malattia" (la malattia vista colpisce poche colture: la coltura è la più probabile tra quelle),
  // "dubbia" (la malattia non colpisce la coltura vista, ma ne colpisce molte altre: va indicata), "incerta".
  function colturaEMalattia(pPlant, pDisease, pLabels, ospiti, soglie, assenti) {
    var S = soglie || {}, c = ordine(pPlant, 1)[0], d = ordine(pDisease, 1)[0], osp = ospiti[d[1]] || [];
    var r = { tipo: c[0] >= (S.coltura || 0.9) ? 'foto' : 'incerta', vista: c[1], pVista: c[0], malattia: d[1], pMalattia: d[0] };
    if (!osp.length || osp.indexOf(pLabels[c[1]]) >= 0 || d[0] < (S.malattia || 0.5) || (assenti && assenti[d[1]])) return r;
    var note = indici(pLabels, osp).sort(function (a, b) { return pPlant[b] - pPlant[a]; });
    if (note.length && osp.length <= (S.ospiti || 3)) { r.tipo = 'malattia'; r.coltura = note[0]; r.pColtura = pPlant[note[0]]; }
    else r.tipo = 'dubbia';
    return r;
  }

  // forza dell'indizio melata (0-1): la più alta tra la somma degli insetti che fanno melata nel lettore degli
  // insetti e i danni da insetti con melata nel lettore delle malattie (pesati: le cocciniglie solo in parte)
  function indizioMelata(cfg, pDisease, dLabels, pPest, pLabels) {
    if (!cfg) return 0;
    var ins = pPest ? somma(indici(pLabels, cfg.insetti).map(function (i) { return pPest[i]; })) : 0;
    var dan = 0;
    Object.keys(cfg.danni || {}).forEach(function (l) { var i = dLabels.indexOf(l); if (i >= 0) dan += cfg.danni[l] * pDisease[i]; });
    return Math.min(1, Math.max(ins, dan));
  }

  // la fumaggine (classi di cfg.classi) moltiplicata per 1 + fattore × indizio, se l'indizio supera la soglia e la
  // coltura è compatibile con la fumaggine (crops della classe) o non nota
  function applicaMelata(cfg, pDisease, dLabels, dCrops, pPest, pLabels, crop) {
    var e = indizioMelata(cfg, pDisease, dLabels, pPest, pLabels);
    if (!cfg || e < (cfg.soglia || 0.3)) return { disease: pDisease, indizio: e, applicata: false };
    // la prima risposta è già la colonia di un insetto con melata: la causa da curare è l'insetto, non si cambia
    var prima = dLabels[ordine(pDisease, 1)[0][1]];
    if (Object.prototype.hasOwnProperty.call(cfg.danni || {}, prima)) return { disease: pDisease, indizio: e, applicata: false };
    var ks = indici(dLabels, cfg.classi).filter(function (i) { var c = dCrops[i]; return !crop || !c || !c.length || c.indexOf(crop) >= 0; });
    if (!ks.length) return { disease: pDisease, indizio: e, applicata: false };
    var f = 1 + (cfg.fattore || 2) * e;
    return { disease: norm(pDisease.map(function (x, i) { return ks.indexOf(i) >= 0 ? x * f : x; })), indizio: e, applicata: true };
  }

  // trasferimenti (cfg = lista): la probabilità della classe "da" passa tutta alla classe "a" se la coltura è tra
  // quelle indicate o se gli insetti indicati superano la soglia nel lettore degli insetti
  function applicaTrasferimenti(cfg, pDisease, dLabels, pPest, pLabels, crop) {
    var p = pDisease.slice(), fatti = [];
    (cfg || []).forEach(function (t) {
      var da = dLabels.indexOf(t.da), a = dLabels.indexOf(t.a);
      if (da < 0 || a < 0 || p[da] <= 0) return;
      var ins = pPest ? somma(indici(pLabels, t.insetti).map(function (i) { return pPest[i]; })) : 0;
      var perColtura = !!crop && (t.colture || []).indexOf(crop) >= 0;
      if (!perColtura && ins < (t.soglia || 0.5)) return;
      fatti.push({ da: t.da, a: t.a, quota: p[da], insetto: ins, coltura: perColtura, nota: t.nota || '' });
      p[a] += p[da]; p[da] = 0;
    });
    return { disease: p, fatti: fatti };
  }

  // domanda dai riquadri (riquadri = [{nome, disease}], già filtrati per la coltura): solo se la foto intera è
  // incerta; la causa vista da un riquadro (prima risposta, almeno "soglia") non deve essere la prima della foto
  // intera e deve avere un segno non ancora risposto, che si veda anche su un pezzo di foglia (non i segni con
  // riquadri: false, come il disegno sui due lati della foglia del greening). Si sceglie il riquadro più sicuro.
  function domandaRiquadri(segni, pDisease, riquadri, labels, risposte, soglia) {
    risposte = risposte || {};
    if (!riquadri || !riquadri.length || !incerto(pDisease)) return null;
    var primo = ordine(pDisease, 1)[0][1], best = null;
    riquadri.forEach(function (r) {
      var t = ordine(r.disease, 1)[0];
      if (!t || t[0] < (soglia || 0.5) || t[1] === primo) return;
      (segni || []).forEach(function (s) {
        if (s.riquadri === false || risposte['k_' + s.id] || (s.classi || []).indexOf(labels[t[1]]) < 0) return;
        if (!best || t[0] > best.p) best = { segno: s, classe: labels[t[1]], p: t[0], riquadro: r.nome };
      });
    });
    return best;
  }

  // 5b. Insetti in una parte della foto: i riquadri passano anche dal lettore degli insetti. Se in un riquadro un
  // gruppo (cocciniglie, cotonello, afidi, aleurodidi: somma delle specie) arriva alla soglia e la foto intera non
  // dà già quel danno come prima causa, si chiede il segno del gruppo (configs/chiave_sintomi.yaml, insetti_riquadri).
  // La coltura deve essere tra quelle indicate (chi chiama la controlla). Su 224 foto incerte di agrumi e altre
  // colture: 2 cocciniglie in più riconosciute con 11 domande, nessuna diagnosi persa (miglioramento.md, sezione 46).
  function domandaInsettiRiquadri(segni, pDisease, riquadri, labels, pestLabels, cfg, risposte) {
    risposte = risposte || {};
    if (!cfg || !cfg.gruppi || !riquadri || !riquadri.length || !incerto(pDisease)) return null;
    var primo = labels[ordine(pDisease, 1)[0][1]], best = null;
    var perId = {};
    (segni || []).forEach(function (s) { perId[s.id] = s; });
    cfg.gruppi.forEach(function (g) {
      var s = perId[g.segno];
      if (!s || risposte['k_' + s.id] || (g.danni || []).indexOf(primo) >= 0) return;
      if (!(g.danni || []).some(function (d) { return labels.indexOf(d) >= 0; })) return;
      var ix = (g.insetti || []).map(function (l) { return pestLabels.indexOf(l); }).filter(function (i) { return i >= 0; });
      riquadri.forEach(function (r) {
        if (!r.pest) return;
        var p = ix.reduce(function (a, i) { return a + (r.pest[i] || 0); }, 0);
        if (p >= (cfg.soglia || 0.4) && (!best || p > best.p)) best = { segno: s, gruppo: g.nome, p: p, riquadro: r.nome };
      });
    });
    return best;
  }

  // spinte a priori su singole classi (readers.json: <lettore>.spinte = {etichetta: spinta}): la probabilità della classe si
  // moltiplica per exp(spinta) e si rinormalizza, come aggiungere la spinta al suo logit. Serve per le classi che il lettore
  // sottostima (la fumaggine): la spinta si sceglie sulla validazione e si controlla sulle prove (docs/miglioramento.md §71).
  function spingi(spinte, etichette, p) {
    if (!spinte) return p;
    var q = Array.prototype.slice.call(p), tot = 0, cambiata = false, i;
    for (i = 0; i < q.length; i++) {
      var s = spinte[etichette[i]];
      if (s) { q[i] *= Math.exp(s); cambiata = true; }
      tot += q[i];
    }
    if (!cambiata || !(tot > 0)) return p;
    for (i = 0; i < q.length; i++) q[i] /= tot;
    return q;
  }

  // calibrazione (readers.json: <lettore>.temperatura): p elevata a 1/T e rinormalizzata; T sotto 1 rende le risposte un po'
  // più decise. Si sceglie sulla validazione (configs/spinte_classi.yaml).
  function tempera(p, T) {
    if (!T || T === 1) return p;
    var q = Array.prototype.map.call(p, function (v) { return Math.pow(v, 1 / T); });
    var tot = q.reduce(function (a, b) { return a + b; }, 0);
    return tot > 0 ? q.map(function (v) { return v / tot; }) : p;
  }

  var api = { spingi: spingi, tempera: tempera, incerto: incerto, secondaCausa: secondaCausa, domandaRiquadri: domandaRiquadri,
              domandaInsettiRiquadri: domandaInsettiRiquadri, domandaDecisiva: domandaDecisiva, domandaColtura: domandaColtura,
              applicaColtura: applicaColtura, indizioMelata: indizioMelata, applicaMelata: applicaMelata,
              applicaTrasferimenti: applicaTrasferimenti, colturaEMalattia: colturaEMalattia };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Domande = api;
})(this);
