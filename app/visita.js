/* «Prima della visita» e «Continua da dove eri» (scheda Impara): per la coltura scelta, cosa controllare questo mese
   secondo il calendario, i prodotti registrati contro ogni avversità, le video-lezioni e 5 domande del quiz.
   Funzioni pure: i dati arrivano da app.js (provate con node, tests/test_visita.py). */
(function (root) {
  'use strict';
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var GRUPPI = [['olivo', 'Olivo', 'sull\'olivo'], ['agrumi', 'Agrumi', 'sugli agrumi'], ['vite', 'Vite', 'sulla vite'],
    ['frutta', 'Frutta', 'sulla frutta'], ['orto', 'Orto', 'sulle orticole'], ['campo', 'Campo e foraggi', 'su campo e foraggi']];
  // le colture delle foto del quiz, gruppo per gruppo
  var PIANTE = {
    olivo: ['olivo', 'olea_europaea'],
    agrumi: ['agrumi', 'citrus_limon', 'citrus_sinensis', 'citrus_reticulata', 'inat:citrus_medica'],
    vite: ['vite', 'vitis_vinifera'],
    frutta: ['melo', 'malus_domestica', 'pesco', 'prunus_persica', 'prunus_avium', 'prunus_domestica', 'pyrus_communis', 'fico', 'ficus_carica', 'inat:ficus_carica',
      'actinidia', 'actinidia_chinensis', 'fragaria_ananassa', 'fragola', 'corylus_avellana', 'nocciolo', 'castagno', 'inat:castanea_sativa', 'inat:juglans_regia',
      'inat:prunus_armeniaca', 'inat:prunus_domestica', 'inat:prunus_dulcis', 'punica_granatum', 'inat:punica_granatum', 'mango', 'musa_spp', 'palme',
      'opuntia_ficus_indica', 'altro:lampone', 'altro:mirtillo'],
    orto: ['pomodoro', 'solanum_lycopersicum', 'solanum_melongena', 'solanum_tuberosum', 'capsicum_annuum', 'cipolla', 'allium_cepa_tropea', 'cavolo',
      'brassica_oleracea_italica', 'cucurbita_pepo', 'cynara_cardunculus', 'inat:citrullus_lanatus', 'inat:foeniculum_vulgare', 'fava', 'inat:vicia_faba', 'barbabietola'],
    campo: ['frumento', 'mais', 'zea_mays', 'riso', 'erba medica', 'altro:soia']
  };
  // le video-lezioni sulla coltura (dopo quelle delle avversità del mese)
  var LEZIONI = {
    olivo: ['cal_olivo', 'anno_olivo'], agrumi: ['cal_agrumi', 'anno_agrumi', 'riconoscere_agrumi'], vite: ['cal_vite', 'anno_vite'],
    frutta: ['cal_drupacee', 'anno_frutteto', 'riconoscere_fruttiferi'], orto: ['cal_pomodoro', 'anno_orticole', 'riconoscere_orticole'],
    campo: ['for_prati', 'leg_azoto', 'leg_nemici']
  };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function gruppoDi(g) { return GRUPPI.filter(function (x) { return x[0] === g; })[0] || null; }
  function nelGruppo(q, g) { return q.head !== 'plant' && (PIANTE[g] || []).indexOf(q.plant) >= 0; }
  function voci(cal, sezione, m, g) { return (cal[sezione] || []).filter(function (v) { return v.gruppo === g && v.mesi.indexOf(m) >= 0; }); }
  function nomeBreve(s) { return String(s).replace(/\s*\(.*$/, '').trim(); }
  function coltura(s) { return String(s).replace('-nettarine-percoche', ''); }
  function titolo(l) { return l.titolo.split(':')[0]; }
  function lezione(dati, id) { return dati ? dati.lezioni.filter(function (l) { return l.id === id; })[0] || null : null; }
  function unici(l) { return l.filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }

  // le lezioni da proporre: quelle delle avversità e dei lavori del mese, poi quelle della coltura (al massimo 6)
  function lezioniPer(dati, voce, g) {
    var ids = unici(voce.map(function (v) { return v.lezione; }).concat(LEZIONI[g] || []));
    return ids.map(function (id) { return lezione(dati, id); }).filter(Boolean).slice(0, 6);
  }
  function link(p) { return '<a href="' + esc(p.pagina) + '" target="_blank" rel="noopener">' + esc(p.nome) + '</a>'; }
  function prodottiHtml(p) {
    if (!p) return '';
    var righe = [];
    if (p.gowan.length) righe.push('Gowan: ' + p.gowan.map(link).join(', '));
    var per = {};
    p.altri.forEach(function (a) { (per[a.fornitore] = per[a.fornitore] || []).push(a); });
    Object.keys(per).forEach(function (f) { righe.push(esc(f) + ': ' + per[f].map(link).join(', ')); });
    return righe.length ? '<div class="small">' + righe.join('<br>') + '</div>' : '';
  }

  // o: {cal, m (1-12), g, lezioni (app/data/lezioni.json o null), prodotti(voce) -> {gowan, altri} o null}
  function html(o) {
    var gr = gruppoDi(o.g); if (!gr) return '';
    var m = o.m, m2 = m % 12 + 1, nome = MESI[m - 1], prossimo = MESI[m2 - 1];
    var oggi = voci(o.cal, 'difesa', m, o.g);
    var dopo = voci(o.cal, 'difesa', m2, o.g).filter(function (v) { return oggi.indexOf(v) < 0; });
    var principali = oggi.length ? oggi : dopo, gia = {};  // gia: le lezioni già proposte accanto a un'avversità
    var h = '<div class="vis">';
    if (oggi.length) h += '<h3>Da controllare a ' + nome + '</h3>';
    else h += '<p class="muted">A ' + nome + ' le fonti non indicano trattamenti ' + esc(gr[2]) + '.</p>' + (dopo.length ? '<h3>In arrivo a ' + prossimo + '</h3>' : '');
    if (principali.length) h += '<ul class="vis-lista">' + principali.map(function (v) {
      var l = lezione(o.lezioni, v.lezione);
      if (l && gia[l.id]) l = null; else if (l) gia[l.id] = 1;
      return '<li><strong>' + esc(nomeBreve(v.avversita)) + '</strong> <span class="muted">· ' + esc(coltura(v.coltura)) + '</span>' +
        prodottiHtml(o.prodotti ? o.prodotti(v) : null) +
        (l ? '<button type="button" class="lz-chip" data-lz="' + esc(l.id) + '">&#9654; ' + esc(titolo(l)) + '</button>' : '') + '</li>';
    }).join('') + '</ul>';
    var riga = function (etichetta, l) { return l.length ? '<p class="small"><strong>' + etichetta + ':</strong> ' + l.join(' · ') + '</p>' : ''; };
    if (oggi.length) h += riga('In arrivo a ' + prossimo, dopo.map(function (v) { return esc(nomeBreve(v.avversita) + ' (' + coltura(v.coltura) + ')'); }));
    var lavori = voci(o.cal, 'lavori', m, o.g);
    h += riga('Lavori', lavori.map(function (v) { return esc(v.coltura + ': ' + v.testo); }));
    h += riga('In raccolta', unici(voci(o.cal, 'raccolte', m, o.g).map(function (v) { return esc(v.coltura); })));
    h += riga('In semina o trapianto', unici(voci(o.cal, 'semine', m, o.g).map(function (v) { return esc(v.coltura); })));
    var lz = lezioniPer(o.lezioni, principali.concat(lavori), o.g).filter(function (l) { return !gia[l.id]; });
    if (lz.length) h += '<h3>Video-lezioni</h3><div class="vis-lez">' + lz.map(function (l) {
      return '<button type="button" class="lz-chip" data-lz="' + esc(l.id) + '">&#9654; ' + esc(titolo(l)) + '</button>';
    }).join('') + '</div>';
    h += '<div class="row"><button type="button" data-q>5 domande ' + esc(gr[2]) + '</button><button type="button" class="secondary" data-cal>Calendario del mese</button></div>';
    if (principali.length && o.prodotti) h += '<p class="muted small">Prodotti: usi registrati contro l\'avversità e ammessi dal Disciplinare Calabria. Vale sempre l\'etichetta.</p>';
    return h + '</div>';
  }

  // da dove riprendere: la lezione aperta per ultima (se finita, la prossima non vista dello stesso gruppo) o il corso
  // u: {t:'lezione'|'corso', id, lez}
  function continua(u, dati, viste, corsi) {
    if (!u) return null;
    if (u.t === 'corso') {
      var c = (corsi || []).filter(function (x) { return x.id === u.id; })[0];
      return c ? { testo: 'Continua da dove eri', titolo: 'Corso «' + c.titolo + '»', corso: c.id, lez: u.lez == null ? null : u.lez } : null;
    }
    var l = lezione(dati, u.id); if (!l) return null;
    if (!viste || !viste[l.id]) return { testo: 'Continua da dove eri', titolo: l.titolo, lz: l.id };
    var gruppo = dati.lezioni.filter(function (x) { return x.gruppo === l.gruppo; }), i = gruppo.indexOf(l);
    var prossima = gruppo.slice(i + 1).concat(gruppo.slice(0, i)).filter(function (x) { return !viste[x.id]; })[0];
    return prossima ? { testo: 'Prossima video-lezione', titolo: prossima.titolo, lz: prossima.id } : null;
  }

  var api = { GRUPPI: GRUPPI, PIANTE: PIANTE, LEZIONI: LEZIONI, nelGruppo: nelGruppo, voci: voci, lezioniPer: lezioniPer, html: html, continua: continua };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Visita = api;
})(typeof window !== 'undefined' ? window : this);
