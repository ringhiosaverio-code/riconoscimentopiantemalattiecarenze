// Prova nel browser del rinnovo grafico (app/aspetto.css, app/lezioni.css e le modifiche di app/app.js):
// schede, menu in attesa, scheda Corsi (salti rapidi, riquadri dei gruppi), posizione ricordata, movimento ridotto, tema scuro, schermo largo.
// Uso: NODE_PATH=$(npm root -g) node scripts/prova_aspetto.js   (serve Playwright con Chromium; esce con 1 se qualcosa non va)
const fs = require('fs'), http = require('http'), path = require('path'), { chromium } = require('playwright');
const R = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? R + '/index.html' : R + u;
  r.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); r.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
});
const ok = (c, m) => { console.log((c ? '  ok   ' : '  MALE ') + m); if (!c) process.exitCode = 1; };
(async () => {
  await new Promise(k => srv.listen(0, k));
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch();
  const nuova = async (opz) => { const c = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, opz || {})), p = await c.newPage(); p.err = []; p.on('pageerror', e => p.err.push(String(e))); await p.goto(base); await p.waitForTimeout(600); return p; };

  // ---- schede, barra in basso e menu in attesa
  let p = await nuova();
  const TABS = ['reader', 'consigli', 'calendario', 'tank', 'quiz', 'corsi', 'info'];
  for (const t of TABS) {
    await p.click('#t-' + t);
    ok(await p.$eval('#t-' + t, e => e.getAttribute('aria-selected')) === 'true' && await p.$eval('#tab-' + t, e => !e.hidden), 'scheda ' + t + ' si apre');
  }
  await p.click('#t-reader'); await p.waitForTimeout(500);  // il tempo dell'animazione
  const pastiglia = await p.$eval('#t-reader', e => parseFloat(getComputedStyle(e, '::after').opacity));
  ok(pastiglia > 0.1, 'la scheda attiva ha la pastiglia verde dietro l\'icona (' + pastiglia.toFixed(2) + ')');
  ok(await p.$eval('#t-consigli', e => parseFloat(getComputedStyle(e, '::after').opacity)) === 0, 'le altre schede non ce l\'hanno');
  ok(/gradient/.test(await p.$eval('.topbar', e => getComputedStyle(e).backgroundImage)), 'testata con sfumatura');
  ok(await p.$eval('.tabs', e => /blur/.test(getComputedStyle(e).backdropFilter || getComputedStyle(e).webkitBackdropFilter || '')), 'barra in basso con vetro sfocato');

  await p.click('#t-consigli'); await p.waitForFunction(() => !document.getElementById('cs-crop').disabled);
  const attesa = id => p.$eval('#' + id, e => ({ dis: e.disabled, testo: e.options.length ? e.options[0].textContent : '' }));
  for (const id of ['cs-adv', 'cs-phase', 'cs-sit']) { const a = await attesa(id); ok(a.dis && /^Prima/.test(a.testo), 'Consigli: «' + id + '» aspetta e lo dice (' + a.testo + ')'); }
  await p.selectOption('#cs-crop', { index: 1 });
  ok(await p.$eval('#cs-adv', e => !e.disabled && e.options.length > 3), 'Consigli: scelta la coltura, le malattie si possono scegliere');
  await p.selectOption('#cs-crop', '');
  for (const id of ['cs-adv', 'cs-phase', 'cs-sit']) { const a = await attesa(id); ok(a.dis && /^Prima/.test(a.testo), 'Consigli: tolta la coltura, «' + id + '» torna in attesa'); }
  ok(await p.$eval('#cs-go', e => e.disabled), 'Consigli: «Prepara la ricetta» spento finché manca una scelta');

  await p.click('#t-calendario'); await p.waitForFunction(() => !document.getElementById('kl-crop').disabled);
  for (const id of ['kl-adv', 'kl-phase', 'kl-sit']) { const a = await attesa(id); ok(a.dis && /^Prima/.test(a.testo), 'Calendario: «' + id + '» aspetta e lo dice (' + a.testo + ')'); }
  await p.selectOption('#kl-crop', { index: 1 });
  ok(await p.$eval('#kl-phase', e => !e.disabled && e.options.length >= 1 && !/^Prima/.test(e.options[0].textContent)), 'Calendario: scelta la coltura, le fasi si possono scegliere');

  const lar = await p.$$eval('#kl-kind, #kl-crop, #kl-phase, #kl-sit', e => e.map(x => Math.round(x.getBoundingClientRect().width)));
  ok(lar.every(w => w > 300), 'Calendario: sul telefono i menu di scelta stanno a tutta larghezza (' + lar.join(', ') + ' px)');
  await p.click('#t-tank');
  const alt = await p.$$eval('#tk-vol, #tk-wha', e => e.map(x => Math.round(x.getBoundingClientRect().top)));
  ok(alt[0] === alt[1], 'Botte: le due caselle affiancate stanno sulla stessa linea (' + alt.join(' e ') + ')');

  // ---- scheda Corsi: salti rapidi, riquadri dei gruppi, posizione ricordata
  await p.click('#t-corsi'); await p.waitForSelector('#lz-gruppi .lz-gruppo');
  ok(await p.$eval('#co-salta', e => !e.hidden && e.querySelectorAll('button').length === 3), 'Corsi: tre salti rapidi nell\'elenco');
  ok(await p.$$eval('#lz-gruppi .lz-gruppo', g => g.length === 7 && g.every(x => x.querySelector('summary .lz-ico svg'))), 'Corsi: sette gruppi, ognuno con la sua icona');
  const larg = await p.$$eval('#lz-gruppi .lz-gruppo', g => g.map(x => Math.round(x.getBoundingClientRect().width)));
  ok(larg.every(w => w === larg[0]) && larg[0] < 200, 'Corsi: i gruppi chiusi sono riquadri affiancati (' + larg[0] + ' px)');
  await p.click('#lz-gruppi .lz-gruppo[data-g="principi"] > summary');
  const lAperto = await p.$eval('#lz-gruppi .lz-gruppo[data-g="principi"]', e => Math.round(e.getBoundingClientRect().width));
  ok(lAperto > larg[0] * 1.8, 'Corsi: il gruppo aperto occupa tutta la larghezza (' + lAperto + ' px)');
  await p.click('#lz-gruppi .lz-gruppo[data-g="principi"] > summary');
  const y0 = await p.evaluate(() => window.pageYOffset);
  await p.click('#co-salta [data-vai="co-lista"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => window.pageYOffset) > y0 + 200, 'Corsi: «Tutti i corsi» porta all\'elenco dei corsi');
  const yCorsi = await p.evaluate(() => window.pageYOffset);
  await p.click('#t-quiz'); ok(await p.evaluate(() => window.pageYOffset) === 0, 'cambiando scheda dalla barra si parte dall\'alto della nuova scheda');
  await p.click('#t-corsi'); await p.waitForTimeout(300);
  ok(Math.abs(await p.evaluate(() => window.pageYOffset) - yCorsi) < 8, 'tornando in Corsi dalla barra si riparte da dove eri (' + yCorsi + ')');
  await p.click('#t-corsi'); await p.waitForTimeout(300);
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(150);
  await p.click('#t-corsi'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.pageYOffset) < 5, 'toccando di nuovo la scheda in cui sei, torni in cima');
  await p.click('#co-vai'); await p.waitForTimeout(1200);
  ok(await p.$eval('#tab-quiz', e => !e.hidden) && await p.$eval('#q-text', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'da un pulsante dell\'app («Vai al quiz») si arriva alla domanda, non dove eri rimasto');
  await p.click('#t-corsi'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('#lz-gruppi details').forEach(d => { d.open = true; }));
  await p.click('#co-schemi .lz-item >> nth=0'); await p.waitForSelector('#lz-anim svg');
  ok(await p.$eval('#co-salta', e => e.hidden), 'dentro una lezione i salti rapidi non ci sono');
  await p.click('#lz-back'); await p.waitForTimeout(200);
  ok(await p.$eval('#co-salta', e => !e.hidden), 'tornando all\'elenco i salti rapidi ricompaiono');
  ok(p.err.length === 0, 'nessun errore nella pagina' + (p.err.length ? ': ' + p.err.join(' | ') : ''));
  await p.context().close();

  // ---- movimento ridotto: niente entrata né scorrimento morbido
  p = await nuova({ reducedMotion: 'reduce' });
  await p.click('#t-quiz');
  const dur = await p.$eval('#tab-quiz', e => parseFloat(getComputedStyle(e).animationDuration));
  ok(dur <= 0.001, 'con «riduci movimento» l\'entrata della scheda non dura (' + dur + ' s)');
  await p.context().close();
  p = await nuova();
  await p.click('#t-quiz');
  const dur2 = await p.$eval('#tab-quiz', e => parseFloat(getComputedStyle(e).animationDuration));
  ok(dur2 > 0.1 && dur2 < 0.5, 'senza «riduci movimento» l\'entrata dura una frazione di secondo (' + dur2 + ' s)');
  await p.context().close();

  // ---- tema scuro
  p = await nuova({ colorScheme: 'dark' });
  ok(/dark/.test(await p.$eval('html', e => getComputedStyle(e).colorScheme)), 'tema scuro: i controlli del telefono si adattano (color-scheme)');
  const fondo = await p.$eval('body', e => getComputedStyle(e).backgroundColor), card = await p.$eval('.card', e => getComputedStyle(e).backgroundColor);
  ok(fondo !== card, 'tema scuro: scheda e fondo si distinguono (' + card + ' su ' + fondo + ')');
  await p.click('#t-corsi'); await p.waitForSelector('#lz-gruppi .lz-ico');
  const c1 = await p.$eval('#lz-gruppi .lz-gruppo[data-g="piante"] .lz-ico', e => getComputedStyle(e).color);
  ok(c1 !== 'rgb(63, 122, 31)', 'tema scuro: le icone dei gruppi si schiariscono (' + c1 + ')');
  ok(p.err.length === 0, 'tema scuro: nessun errore nella pagina');
  await p.context().close();

  // ---- schermo largo: tre riquadri per riga e barra centrata
  p = await nuova({ viewport: { width: 1100, height: 800 } });
  await p.click('#t-corsi'); await p.waitForSelector('#lz-gruppi .lz-gruppo');
  const col = await p.$eval('#lz-gruppi', e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  ok(col === 3, 'schermo largo: tre riquadri per riga (' + col + ')');
  const tb = await p.$eval('.tabs', e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.left + r.width / 2)]; });
  ok(tb[0] === 760 && Math.abs(tb[1] - 550) <= 1, 'schermo largo: la barra in basso è larga 760 px e centrata (' + tb.join(', ') + ')');
  await p.context().close();

  await b.close(); srv.close();
})();
