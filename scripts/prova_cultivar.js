// Prova nel browser della sezione Impara › Cultivar (app/cultivar.js, app/cultivar.css): scelta della coltura, pagina della coltura,
// provenienza e zona, problema con elenco a gruppi dal più al meno sensibile, ricerca fra le colture, ogni coltura e ogni problema.
// Uso: NODE_PATH=$(npm root -g) node scripts/prova_cultivar.js   (serve Playwright con Chromium; esce con 1 se qualcosa non va)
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
  await p.click('#g-impara'); await p.click('#t-cultivar');
  await p.waitForSelector('#cv-home .cv-t', { timeout: 15000 });
  const largo = async () => (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390;

  // ---- prima scelta: colture e problemi
  ok(await p.$$eval('.cv-t', e => e.length) === 31, 'scelta: 31 colture come tessere');
  ok(await p.$$eval('#cv-lista .cv-item', e => e.length) === 0 && await p.$eval('#cv-col', e => e.hidden), 'scelta: nessun elenco e nessuna pagina di coltura');
  const sc = await p.$$eval('.cv-pc[aria-label="Problemi più studiati"] button', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(sc.length === 8 && sc[0].startsWith('Occhio di pavone · Olivo') && sc.every(x => /\d+$/.test(x)), 'scelta: otto scorciatoie «problema · coltura numero» (' + sc[0] + ')');
  ok(await p.$eval('.cv-t[data-col="olivo"]', e => e.getBoundingClientRect().height >= 48), 'scelta: le tessere si toccano bene (almeno 48 px)');
  ok(await largo(), 'scelta: nessuno scorrimento in orizzontale a 390 px');

  // ---- pagina della coltura
  await p.click('.cv-t[data-col="olivo"]');
  ok(!(await p.$eval('#cv-col', e => e.hidden)) && await p.$eval('#cv-home', e => e.hidden), 'Olivo: si apre la pagina della coltura e si chiude la scelta');
  ok((await testo(p, '#cv-ctit')).startsWith('Olivo 80 cultivar'), 'Olivo: titolo con il numero di cultivar');
  const seg = await p.$$eval('#cv-ambito button', e => e.map(x => x.innerText.replace(/\s+/g, ' ') + ':' + x.getAttribute('aria-pressed')));
  ok(seg.join('|') === 'Tutte 80:true|Della Calabria 26:false|Di riferimento 54:false', 'Olivo: provenienza con i numeri (' + seg.join(', ') + ')');
  ok(await p.$$eval('#cv-lista .cv-item', e => e.length) === 30 && (await testo(p, '#cv-conta')) === 'Mostro 30 di 80 cultivar.', 'Olivo: 30 cultivar alla volta e «Mostra altre»');
  await p.click('#cv-altre');
  ok(await p.$$eval('#cv-lista .cv-item', e => e.length) === 60, 'Olivo: «Mostra altre» ne aggiunge 30');
  ok((await testo(p, '#cv-nota-rif')).includes('non è una classifica ufficiale'), 'Olivo: si dice che le cultivar di riferimento sono una scelta e non una classifica');
  ok(await largo(), 'Olivo: nessuno scorrimento in orizzontale');

  // ---- un problema: elenco a gruppi dal più al meno sensibile
  const opz = await p.$$eval('#cv-problema option', o => o.map(x => x.textContent));
  ok(opz[1] === 'Occhio di pavone (cicloconio) (70)' && opz.length > 20, 'Olivo: il menu dei problemi parte da quelli con più cultivar (' + opz[1] + ')');
  await p.selectOption('#cv-problema', 'occhio di pavone');
  ok(!(await p.$eval('#cv-rank', e => e.hidden)), 'Problema: compare la scelta dell\'ordine');
  const alto = await p.$$eval('#cv-lista .cv-gt', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(alto[0].startsWith('Molto sensibile') && alto[1].startsWith('Sensibile'), 'Problema: prima i più sensibili (' + alto.slice(0, 2).join(' / ') + ')');
  ok((await testo(p, '#cv-conta')).startsWith('70 cultivar hanno un dato su questo problema; altre 10 non ne hanno'), 'Problema: dice quante cultivar non hanno dati');
  ok(await p.$$eval('#cv-lista .cv-item .cv-qui', e => e.length) >= 30, 'Problema: in ogni riga il problema scelto è in evidenza');
  ok((await testo(p, '#cv-nota-rank')).includes('fonti diverse') && (await testo(p, '#cv-nota-rank')).includes('conta il livello più alto'), 'Problema: la nota dice che le fonti sono diverse e come si trattano i dati discordanti');
  await p.click('#cv-rank-v [data-v="basso"]');
  const basso = await p.$$eval('#cv-lista .cv-gt', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(basso[0].startsWith('Resistente'), 'Problema: «Meno sensibili prima» parte dai resistenti (' + basso[0] + ')');
  await p.click('#cv-lista .cv-item summary');
  ok((await testo(p, '#cv-lista .cv-item[open] .cv-corpo')).includes('A cosa è sensibile'), 'Problema: la scheda si apre');
  ok(await largo(), 'Problema: nessuno scorrimento in orizzontale');

  // ---- provenienza e zona
  await p.click('#cv-ambito [data-v="calabria"]');
  const zone = await p.$$eval('#cv-zona option', o => o.map(x => x.textContent));
  ok(zone.length === 4 && zone[0] === 'Tutta la Calabria' && zone.some(z => z.startsWith('Reggino')), 'Calabria: menu delle zone (' + zone.join(' | ') + ')');
  await p.selectOption('#cv-zona', 'reggio');
  ok(/^\d+ cultivar hanno un dato/.test(await testo(p, '#cv-conta')) && await p.$$eval('#cv-lista .cv-item', e => e.length) <= 3, 'Calabria + Reggino + problema: poche cultivar');
  await p.click('#cv-ambito [data-v="riferimento"]');
  ok(await p.$eval('#cv-zona-l', e => e.hidden) && await p.$eval('#cv-zona', e => e.value) === '', 'Di riferimento: la zona si toglie (non hanno una zona)');
  await p.selectOption('#cv-problema', '');
  await p.click('#cv-ambito [data-v=""]');
  ok(await p.$eval('#cv-rank', e => e.hidden) && await p.$$eval('#cv-lista .cv-gt', e => e.length) === 0, 'Senza problema: elenco normale, senza gruppi');
  await p.click('.cv-altri summary'); await p.check('#cv-foto');
  ok((await testo(p, '#cv-altri-t')) === 'Altri filtri (1 attivo)', 'Altri filtri: dice quanti sono attivi');
  await p.uncheck('#cv-foto');

  // ---- indietro, scorciatoia, ricerca
  await p.click('#cv-indietro');
  ok(!(await p.$eval('#cv-home', e => e.hidden)) && await p.$eval('#cv-col', e => e.hidden) && (await p.$eval('#cv-lista', e => e.innerHTML)) === '', 'Indietro: torna la scelta delle colture');
  await p.click('.cv-pc[aria-label="Problemi più studiati"] button:first-child');
  ok((await testo(p, '#cv-ctit')).startsWith('Olivo') && await p.$eval('#cv-problema', e => e.value) === 'occhio di pavone' && !(await p.$eval('#cv-rank', e => e.hidden)), 'Scorciatoia: apre Olivo già ordinato per l\'occhio di pavone');
  await p.click('#cv-indietro');
  await p.fill('#cv-cerca', 'peronospora'); await p.waitForTimeout(400);
  const gr = await p.$$eval('#cv-lista .cv-gt', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(gr.length >= 1 && gr[0].startsWith('Vite') && await p.$eval('#cv-home', e => e.hidden), 'Ricerca fra le colture: risultati raggruppati per coltura (' + gr[0] + ')');
  await p.click('#cv-lista .cv-gt button');
  ok((await testo(p, '#cv-ctit')).startsWith('Vite') && await p.$eval('#cv-cerca', e => e.value) === 'peronospora', '«Vedi solo questa coltura»: apre la coltura e tiene la ricerca');
  await p.fill('#cv-cerca', 'zzzzqq'); await p.waitForTimeout(400);
  ok((await testo(p, '#cv-lista')).includes('nelle fonti aperte che ho letto non ho trovato nulla su di lei'), 'Ricerca senza risultati: lo dice, senza inventare');
  await p.click('#cv-indietro');

  // ---- una zona dalla pagina iniziale
  const zb = await p.$$eval('.cv-pc[aria-label="Zone"] button', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(zb.length === 3 && zb.some(x => x.startsWith('Reggino')) && zb.every(x => /\d+$/.test(x)), 'Zone: tre scorciatoie con il numero di cultivar (' + zb.join(' | ') + ')');
  await p.click('.cv-pc[aria-label="Zone"] button[data-zona="reggio"]');
  const zg = await p.$$eval('#cv-lista .cv-gt', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok((await testo(p, '#cv-ctit')).startsWith('Reggino') && zg.length >= 3 && await p.$eval('#cv-home', e => e.hidden), 'Zona Reggino: elenco raggruppato per coltura (' + zg.length + ' colture)');
  ok((await testo(p, '#cv-conta')).includes('non hanno la zona scritta nelle fonti'), 'Zona Reggino: dice quante cultivar non hanno la zona scritta');
  await p.click('#cv-lista .cv-gt button');
  ok(await p.$eval('#cv-zona', e => e.value) === 'reggio' && !(await p.$eval('#cv-col', e => e.hidden)), '«Vedi solo questa coltura» dalla zona: apre la coltura con la zona già scelta');
  await p.click('#cv-indietro');
  ok(!(await p.$eval('#cv-home', e => e.hidden)) && await p.$eval('#cv-cerca', e => e.value) === '', 'Indietro: torna la pagina iniziale senza filtri');

  // ---- ogni coltura e ogni suo problema
  const cols = await p.$$eval('.cv-t', e => e.map(x => x.getAttribute('data-col')));
  const male = [];
  let prove = 0;
  for (const k of cols) {
    await p.click(`.cv-t[data-col="${k}"]`);
    if (!(await p.$$eval('#cv-lista .cv-item', e => e.length))) male.push(k);
    const valori = await p.$$eval('#cv-problema option', o => o.map(x => x.value).filter(Boolean));
    for (const v of valori) {
      await p.selectOption('#cv-problema', v); prove++;
      if (!(await p.$$eval('#cv-lista .cv-item', e => e.length)) || !(await p.$$eval('#cv-lista .cv-gt', e => e.length))) male.push(k + '/' + v);
    }
    await p.click('#cv-indietro');
  }
  ok(male.length === 0, 'Tutte le colture (' + cols.length + ') e tutti i loro problemi (' + prove + ') si aprono con un elenco ' + male.slice(0, 3).join(', '));
  ok(err.length === 0, 'nessun errore nella console ' + err.slice(0, 2).join(' | '));
  await b.close(); srv.close();
})().catch(e => { console.log('  MALE ' + e.message); process.exit(1); });
