// Simula sulle foto di prova le regole di app/domande.js con le probabilità complete del modello
// (scripts/giri/simula_domande.py prepara il file). Utente "sincero": risponde secondo l'etichetta vera.
// Misura: regola della melata (griglia di soglia e fattore), domanda decisiva (contro una domanda a caso tra
// quelle della chiave) e domanda sulla coltura.
// uso: node scripts/giri/simula_domande.js DATI.json
const fs = require('fs'), path = require('path');
const Q = require(path.join(__dirname, '../../app/domande.js'));
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const R = JSON.parse(fs.readFileSync(path.join(__dirname, '../../app/data/readers.json'), 'utf8'));
const K = JSON.parse(fs.readFileSync(path.join(__dirname, '../../app/data/chiave_sintomi.json'), 'utf8'));
const lab = c => c.label, PL = R.plant.classes.map(lab), DL = R.disease.classes.map(lab), XL = R.pest.classes.map(lab);
const DC = R.disease.classes.map(c => c.crops || []);
const argmax = p => p.reduce((b, x, i) => (x > p[b] ? i : b), 0);
const norm = p => { const s = p.reduce((a, b) => a + b, 0); return s > 0 ? p.map(x => x / s) : p; };
const mask = (p, crop) => { const o = p.map((x, i) => (!DC[i].length || DC[i].indexOf(crop) >= 0 ? x : 0)); return o.some(x => x > 0) ? norm(o) : p; };
const alza = (p, k, min) => { const t = Math.max(p[k], min), r = 1 - p[k], f = r > 1e-9 ? (1 - t) / r : 0; return p.map((x, i) => (i === k ? t : x * f)); };
const abbassa = (p, ks, f) => norm(p.map((x, i) => (ks.indexOf(i) >= 0 ? x * f : x)));
const idx = ls => (ls || []).map(l => DL.indexOf(l)).filter(i => i >= 0);
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function prepara(r) {  // come l'app: coltura sicura dalla foto (>= 0.9) filtra le malattie
  const tp = argmax(r.plant), cropFoto = r.plant[tp] >= 0.9 ? PL[tp] : null;
  const disease = cropFoto ? mask(r.disease, cropFoto) : r.disease.slice();
  const crop = cropFoto || (r.plant[tp] >= 0.5 ? PL[tp] : null);
  return { disease, crop, cropFoto };
}
function segniPer(crop) { return K.segni.filter(s => !crop || !s.colture || !s.colture.length || s.colture.indexOf(crop) >= 0); }
function rispondi(s, vera, disease, crop) {  // come applicaChiave dell'app
  const ks = idx(s.classi), si = s.classi.indexOf(vera) >= 0;
  if (si) {
    const comp = ks.filter(i => !crop || !DC[i].length || DC[i].indexOf(crop) >= 0);
    const pool = (comp.length ? comp : ks).slice().sort((a, b) => disease[b] - disease[a]);
    return pool.length ? alza(disease, pool[0], 0.85) : disease;
  }
  return ks.length ? abbassa(disease, ks, 0.2) : disease;
}

const righe = D.righe.filter(r => r.disease_vera && DL.indexOf(r.disease_vera) >= 0);
console.log('foto con malattia vera nel modello:', righe.length);
// 1. melata: griglia
const fum = idx(K.melata.classi)[0];
console.log('\n1. regola della melata (giuste / fumaggine giuste su ' + righe.filter(r => r.disease_vera === DL[fum]).length + ' / fumaggine data per sbaglio)');
for (const soglia of [1.01, 0.2, 0.3, 0.4, 0.5]) for (const fattore of (soglia > 1 ? [0] : [1, 2, 3, 5])) {
  const cfg = Object.assign({}, K.melata, { soglia, fattore });
  let ok = 0, okF = 0, falsi = 0;
  for (const r of righe) {
    const b = prepara(r), am = Q.applicaMelata(cfg, b.disease, DL, DC, r.pest, XL, b.crop), t = argmax(am.disease);
    ok += DL[t] === r.disease_vera; okF += t === fum && r.disease_vera === DL[fum]; falsi += t === fum && r.disease_vera !== DL[fum];
  }
  console.log(`  soglia ${soglia > 1 ? 'nessuna regola' : soglia} fattore ${fattore}: ${ok}/${righe.length} giuste, fumaggine ${okF}, falsi ${falsi}`);
}
// 2. domanda decisiva (dopo la melata con i valori della chiave)
console.log('\n2. una domanda (utente sincero), sulle foto incerte');
const gruppi = {};
for (const r of righe) {
  const b = prepara(r), am = Q.applicaMelata(K.melata, b.disease, DL, DC, r.pest, XL, b.crop), p = am.disease;
  const g = r.gruppo || 'tutte'; gruppi[g] = gruppi[g] || { n: 0, inc: 0, base: 0, dec: 0, caso: 0, chiesta: 0 };
  const G = gruppi[g]; G.n++;
  const giusta = q => DL[argmax(q)] === r.disease_vera;
  if (!Q.incerto(p)) { const v = giusta(p) ? 1 : 0; G.base += v; G.dec += v; G.caso += v; continue; }
  G.inc++; G.base += giusta(p);
  const segni = segniPer(b.crop), dd = Q.domandaDecisiva(segni, p, DL, {});
  if (dd) { G.chiesta++; G.dec += giusta(rispondi(dd.segno, r.disease_vera, p, b.crop)); } else G.dec += giusta(p);
  const conClasse = segni.filter(s => idx(s.classi).length);
  const sc = conClasse[Math.floor(rnd() * conClasse.length)];
  G.caso += sc ? giusta(rispondi(sc, r.disease_vera, p, b.crop)) : giusta(p);
}
for (const [g, G] of Object.entries(gruppi))
  console.log(`  ${g}: ${G.n} foto, incerte ${G.inc}, domanda trovata ${G.chiesta}; giuste senza domanda ${G.base}, con la domanda decisiva ${G.dec}, con una domanda a caso ${G.caso}`);
// 3. coltura
console.log('\n3. domanda sulla coltura (foto con coltura vera tra gli agrumi)');
let n = 0, prima = 0, dopo = 0, chieste = 0;
for (const r of D.righe) {
  if (!r.plant_vera || !/^citrus_/.test(r.plant_vera)) continue;
  n++; prima += PL[argmax(r.plant)] === r.plant_vera;
  const dc = Q.domandaColtura(K.coltura, r.plant, PL, {}, 0.9);
  if (!dc) { dopo += PL[argmax(r.plant)] === r.plant_vera; continue; }
  chieste++;
  const risp = {}; risp['c_' + dc.domanda.id] = dc.domanda.si.indexOf(r.plant_vera) >= 0 ? 'si' : 'no';
  dopo += PL[argmax(Q.applicaColtura(K.coltura, r.plant, PL, risp).plant)] === r.plant_vera;
}
console.log(`  ${n} foto di agrumi, domanda fatta ${chieste}: coltura giusta ${prima} -> ${dopo}`);
