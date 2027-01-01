// Prova nel browser del Calendario per zona (app/calendario_mese.js, il Piano trattamenti in app/app.js, app/data/calendario_zone.json):
// menu delle zone, scheda della zona per mese e coltura, voci legate a una zona, zona ricordata e condivisa fra «Mese per mese» e «Piano trattamenti».
// Uso: NODE_PATH=$(npm root -g) node scripts/prova_calendario_zone.js   (serve Playwright con Chromium; esce con 1 se qualcosa non va)
const fs = require('fs'), http = require('http'), path = require('path'), { chromium } = require('playwright');
const R = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? R + '/index.html' : R + u;
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
});
const ok = (c, m) => { console.log((c ? '  ok   ' : '  MALE ') + m); if (!c) process.exitCode = 1; };
const testo = (p, sel) => p.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());
(async () => {
  await new Promise(k => srv.listen(0, k));
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const err = [];
  p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  await p.goto('http://localhost:' + srv.address().port + '/', { waitUntil: 'load' });
  await p.click('#g-calendario');
  await p.waitForSelector('#cm-box .cal-testa');
  const largo = async () => (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390;

  const zone = await p.$$eval('#cm-zona option', o => o.map(x => x.value));
  ok(zone.length === 10 && zone[0] === '' && zone.includes('gioia_tauro') && zone.includes('sila'), 'menu «Zona»: Tutta la Calabria e 9 zone (' + zone.length + ' voci)');
  ok(await largo(), 'Mese per mese: nessuno scorrimento in orizzontale a 390 px');

  // ogni zona, in alcuni mesi e gruppi, mostra la sua scheda (il controllo completo è nei test in Python: 648 viste)
  const male = [];
  for (const id of zone.slice(1)) {
    await p.selectOption('#cm-zona', id);
    await p.waitForSelector('.cal-zonabox h2', { timeout: 8000 });
    for (let m = 0; m < 12; m++) {
      if ([0, 2, 5, 9].includes(m)) for (const g of ['tutto', 'olivo', 'agrumi', 'vite']) {
        await p.click(`[data-g="${g}"]`);
        if (!/Cosa scrive l'ARSAC/.test(await testo(p, '.cal-zonabox'))) male.push(id + '/' + m + '/' + g);
      }
      await p.click('[data-g="tutto"]');
      await p.click('[data-passo="1"]');
    }
  }
  ok(male.length === 0, 'ogni zona: la scheda «Cosa scrive l\'ARSAC» compare in 4 mesi e 4 gruppi ' + male.slice(0, 3).join(', '));

  // Locride a giugno: tre bollettini veri con il collegamento al PDF
  await p.selectOption('#cm-zona', 'locride');
  const mese = await testo(p, '.cal-mese h2');
  for (let i = 0; i < 12 && !/Giugno/i.test(await testo(p, '.cal-mese h2')); i++) await p.click('[data-passo="1"]');
  const t = await testo(p, '.cal-zonabox');
  ok(/Giugno/i.test(await testo(p, '.cal-mese h2')) && t.includes('Olivo ·') && t.includes('Agrumi ·') && t.includes('Vite ·') && t.includes('giugno 2021'), 'Locride a giugno: olivo, agrumi e vite del bollettino di giugno 2021 (' + mese + ' → giugno)');
  ok(await p.$$eval('.cal-zonabox a', a => a.filter(x => x.innerText === 'Bollettino ARSAC (PDF)' && x.href.startsWith('https://www.arsacweb.it/wp-content/uploads/2021/06/')).length) === 3, 'Locride a giugno: tre collegamenti ai PDF dell\'ARSAC');
  ok(t.includes('Situazione:') && t.includes('Testi dei bollettini di area, copiati così come sono'), 'Locride: si dice che i testi sono copiati dai bollettini');
  ok(await largo(), 'Locride: nessuno scorrimento in orizzontale');

  // una voce legata a una zona (Cipolla rossa di Tropea) si vede solo nella sua zona
  await p.selectOption('#cm-zona', '');
  let trovate = { tutta: 0, lametino: 0, crotonese: 0 };
  for (let i = 0; i < 12; i++) {
    for (const [k, v] of [['tutta', ''], ['lametino', 'lametino'], ['crotonese', 'crotonese']]) {
      await p.selectOption('#cm-zona', v);
      trovate[k] += await p.$$eval('#cm-box li', li => li.filter(x => x.innerText.includes('Cipolla rossa di Tropea')).length);
    }
    await p.click('[data-passo="1"]');
  }
  ok(trovate.tutta > 0 && trovate.lametino === trovate.tutta && trovate.crotonese === 0, 'Cipolla rossa di Tropea: in tutta la Calabria e nel Lametino, non nel Crotonese (' + JSON.stringify(trovate) + ')');

  // la zona si ricorda e vale anche nel Piano trattamenti
  await p.selectOption('#cm-zona', 'gioia_tauro');
  ok(await p.evaluate(() => localStorage.getItem('plantcare-cal-zona')) === 'gioia_tauro', 'la zona scelta si ricorda sul telefono');
  await p.click('#t-calendario');
  await p.waitForSelector('#kl-zona');
  ok(await p.$eval('#kl-zona', e => e.value) === 'gioia_tauro', 'Piano trattamenti: parte dalla zona già scelta');
  const olivo = await p.$$eval('#kl-crop option', o => o.map(x => [x.value, x.textContent]).find(x => /^Olivo\b/.test(x[1])));
  if (olivo) await p.selectOption('#kl-crop', olivo[0]);
  await p.waitForSelector('#kl-zbox .cal-zonabox', { timeout: 8000 });
  const z = await testo(p, '#kl-zbox');
  ok(z.includes('Piana di Gioia Tauro') && z.includes('Cosa scrive l\'ARSAC') && z.includes('Da sapere a'), 'Piano trattamenti: con l\'olivo compare la scheda della Piana di Gioia Tauro');
  ok(await largo(), 'Piano trattamenti: nessuno scorrimento in orizzontale');
  await p.selectOption('#kl-zona', '');
  ok((await testo(p, '#kl-zbox')) === '' && await p.evaluate(() => localStorage.getItem('plantcare-cal-zona')) === null, 'Piano trattamenti: «Tutta la Calabria» toglie la scheda e la zona ricordata');
  ok(err.length === 0, 'nessun errore nella console ' + err.slice(0, 2).join(' | '));
  await b.close(); srv.close();
})().catch(e => { console.log('  MALE ' + e.message); process.exit(1); });
