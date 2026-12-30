// Prova nel browser della pagina del risultato (diagnosi vera, con il modello): prima l'esito e cosa fare, le azioni sotto,
// il «perché» e i dettagli tecnici ripiegati, «Prodotti e dosi» che porta al blocco di difesa, «Condividi» con il testo intero.
// Controlla la struttura, non la malattia: se il modello cambia, la prova resta valida.
// Uso: NODE_PATH=$(npm root -g) node scripts/prova_risultato.js   (serve Playwright con Chromium; esce con 1 se qualcosa non va)
const fs = require('fs'), http = require('http'), path = require('path'), { chromium } = require('playwright');
const R = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? R + '/index.html' : R + u;
  r.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); r.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
});
const ok = (c, m) => { console.log((c ? '  ok   ' : '  MALE ') + m); if (!c) process.exitCode = 1; };
// i pulsanti d'azione vanno a coppie o a tutta riga: mai uno solo a mezza larghezza con la cella accanto vuota
const senzaVuoti = p => p.$$eval('#out .azioni button', b => {
  const W = document.querySelector('#out .azioni').getBoundingClientRect().width, righe = {};
  b.forEach(x => { const r = x.getBoundingClientRect(); (righe[Math.round(r.top)] = righe[Math.round(r.top)] || []).push(r.width); });
  return Object.values(righe).every(w => w.length === 2 || w[0] >= W - 2);
});
(async () => {
  await new Promise(k => srv.listen(0, k));
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const err = []; p.on('pageerror', e => err.push(String(e)));
  // Web Share finta: il testo condiviso resta in una variabile
  await p.addInitScript(() => { navigator.share = t => { window.__condiviso = t; return Promise.resolve(); }; });
  await p.goto(base); await p.waitForSelector('#crop option:nth-child(3)', { state: 'attached' });

  // ---- schermata di partenza: un solo gesto, le scelte facoltative ripiegate
  ok(await p.$eval('#btn-cam', e => e.getBoundingClientRect().top < 420), 'Diagnosi: «Scatta una foto» si vede subito, senza scorrere');
  ok(await p.$eval('#opz', e => !e.open), 'Diagnosi: coltura e parte colpita sono in un riquadro chiuso');
  ok(/facoltativo/.test(await p.$eval('#opz-sel', e => e.textContent)), 'Diagnosi: il riquadro chiuso dice che è facoltativo');
  await p.click('#opz > summary'); await p.selectOption('#crop', { index: 2 });
  ok(!/facoltativo/.test(await p.$eval('#opz-sel', e => e.textContent)), 'Diagnosi: scelta la coltura, il riquadro chiuso la mostra');
  await p.selectOption('#crop', ''); await p.click('#opz > summary');
  ok(/facoltativo/.test(await p.$eval('#opz-sel', e => e.textContent)), 'Diagnosi: tolta la coltura, torna «facoltativo»');

  // ---- diagnosi vera
  await p.setInputFiles('#file', path.join(R, 'app', 'quiz', 'qeadae23e.webp'));
  let pronto = false;
  for (let k = 0; k < 360 && !pronto; k++) {
    const t = await p.$eval('#out', e => e.innerText).catch(() => '');
    pronto = /sul dispositivo/.test(t) && !(await p.$('#riq-stato'));
    if (!pronto) await p.waitForTimeout(500);
  }
  ok(pronto, 'diagnosi: il risultato arriva');
  if (!pronto) { await b.close(); srv.close(); return; }
  await p.waitForTimeout(600);

  // ---- l'esito e cosa fare, poi le azioni
  const ordine = await p.$$eval('#out .verdetto > *', e => e.map(x => x.className.split(' ')[0] || x.tagName.toLowerCase()));
  ok(ordine[0] === 'v-tag' && ordine[1] === 'v-cosa' && ordine[2] === 'v-fare' && ordine[3] === 'azioni', 'esito: etichetta, che cosa è, cosa fare, azioni (' + ordine.join(' > ') + ')');
  ok(/^Cosa fare/.test(await p.$eval('#out .v-fare', e => e.textContent.trim())), 'esito: «Cosa fare» sta subito sotto');
  ok(await p.$eval('#condividi', e => !!e.closest('.azioni')), 'azioni: «Condividi» c\'è');
  ok(await senzaVuoti(p), 'azioni: i pulsanti stanno a coppie o a tutta riga, senza celle vuote');
  const tono = await p.$eval('#out .verdetto', e => /malato/.test(e.className) ? 'malato' : /dubbio/.test(e.className) ? 'dubbio' : 'sano');
  if (tono === 'malato') ok(await p.$eval('#go-tank', e => !!e.closest('.azioni')), 'azioni: «Prepara la botte» c\'è per un problema riconosciuto');
  const haDif = await p.$('#dif-blocco');
  ok(!!haDif === !!(await p.$('#go-dif')), 'azioni: «Prodotti e dosi» c\'è se e solo se c\'è il blocco di difesa');
  ok(await p.$eval('#out .verdetto', e => { const r = e.getBoundingClientRect(); return r.bottom < innerHeight * 2; }), 'esito: azioni e «Cosa fare» entro due schermate dall\'inizio');

  // ---- il resto è ripiegato
  ok(await p.$eval('#out .v-perche', e => !e.open) || tono === 'dubbio', 'il «perché» è chiuso (si apre a richiesta)');
  ok(await p.$eval('#out details.tecnici', e => !e.open || /class="warn/.test(e.innerHTML)), 'i dettagli tecnici dei lettori sono chiusi, salvo avvisi');
  ok(await p.$eval('#out details.tecnici', e => /Lettore della coltura|Coltura/.test(e.textContent)), 'i dettagli tecnici contengono i lettori');
  ok(await p.$eval('#out details.scheda', e => !e.open), 'il referto è chiuso');
  const alt = await p.evaluate(() => document.documentElement.scrollHeight);
  ok(alt < 7000, 'la pagina del risultato è corta: ' + alt + ' px (prima della riorganizzazione quasi 9.500)');
  if (haDif) {
    ok(await p.$eval('#dif-blocco details.norme', e => !e.open) || await p.$eval('#dif-blocco', e => !e.querySelector('.prod')), 'difesa: le norme del Disciplinare sono ripiegate quando ci sono i prodotti');
    await p.click('#go-dif'); await p.waitForTimeout(1200);
    ok(await p.$eval('#dif-blocco', e => { const r = e.getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight * 0.5; }), '«Prodotti e dosi» porta al blocco di difesa');
  }

  // ---- «indicala nel menu Coltura»: apre le opzioni in cima
  const link = await p.$('#out .v-perche a.apri-opz');
  if (link) {
    const chiuso = await p.$eval('#out .v-perche', e => !e.open);
    if (chiuso) await p.click('#out .v-perche > summary');  // il collegamento sta nel «perché»
    await link.scrollIntoViewIfNeeded(); await link.click(); await p.waitForTimeout(900);
    ok(await p.$eval('#opz', e => e.open), 'il collegamento «menu Coltura» apre le opzioni');
    ok(await p.$eval('#opz', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), '  e le porta in vista');
    await p.click('#opz > summary');
    if (chiuso) { await p.click('#out .v-perche > summary'); }
  }

  // ---- condividi: testo intero, anche il «perché» chiuso, senza i pulsanti
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.click('#condividi'); await p.waitForTimeout(300);
  const tx = await p.evaluate(() => (window.__condiviso || {}).text || '');
  ok(/^Diagnosi PlantCare/.test(tx) && /Cosa fare/.test(tx) && /Come ci arriva/.test(tx), 'condividi: il testo ha l\'esito, cosa fare e il ragionamento');
  ok(/Perché lo dico|Dalla foto/.test(tx), 'condividi: ci sono anche le ragioni, benché ripiegate');
  ok(!/Prodotti e dosi|Prepara la botte|Condividi/.test(tx), 'condividi: i pulsanti non finiscono nel testo');
  ok(await p.$eval('#out .v-perche', e => e.open) === false, 'condividi: il «perché» torna chiuso dopo la copia');

  // ---- «Prepara la botte» porta alla scheda Botte, con Difesa accesa in basso
  if (tono === 'malato') {
    await p.click('#go-tank'); await p.waitForTimeout(400);
    ok(await p.$eval('#tab-tank', e => !e.hidden) && await p.$eval('#g-difesa', e => e.getAttribute('aria-selected')) === 'true', '«Prepara la botte» apre Botte, sotto Difesa');
  }
  // ---- danno da insetti senza coltura indicata: la difesa elenca molte colture, che si ripiegano una per una
  await p.click('#t-reader'); await p.evaluate(() => window.scrollTo(0, 0));  // dopo «Prepara la botte» si era in un'altra scheda
  const prima = await p.$eval('#out', e => e.innerText);
  await p.setInputFiles('#file', path.join(R, 'app', 'quiz', 'qed5f55f1.webp'));
  let pronto2 = false;
  for (let k = 0; k < 360 && !pronto2; k++) {
    const t = await p.$eval('#out', e => e.innerText).catch(() => '');
    pronto2 = t !== prima && /sul dispositivo/.test(t) && !(await p.$('#riq-stato'));
    if (!pronto2) await p.waitForTimeout(500);
  }
  ok(pronto2, 'danno da insetti: il risultato arriva');
  if (pronto2) {
    await p.waitForTimeout(600);
    const alt2 = await p.evaluate(() => document.documentElement.scrollHeight);
    ok(alt2 < 9000, 'danno da insetti: la pagina è corta anche con la difesa di molte colture: ' + alt2 + ' px (prima oltre 24.000)');
    ok(await senzaVuoti(p), 'danno da insetti: i pulsanti stanno a coppie o a tutta riga');
    ok(await p.$eval('#go-dif', e => !!e.closest('.azioni')), 'danno da insetti: «Prodotti e dosi» c\'è');
    ok(await p.$eval('#dif-blocco', e => /Difesa/.test(e.textContent)), 'danno da insetti: «Prodotti e dosi» porta a una difesa vera, non a un collegamento qualunque');
    ok(await p.$$eval('#dif-blocco details.per-coltura, #dif-blocco details.dif', d => d.length === 0 || d.every(x => !x.open)), 'danno da insetti: le colture e le righe del Disciplinare sono ripiegate');
    ok(await p.$eval('#out details.tecnici', e => !e.open), 'danno da insetti: i dettagli tecnici restano chiusi');
  }
  ok(err.length === 0, 'nessun errore nella pagina' + (err.length ? ': ' + err.join(' | ') : ''));
  await b.close(); srv.close();
})();
