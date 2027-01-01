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
// cinque voci in basso (Diagnosi, Calendario, Difesa, Impara, Info); Mese e Piano stanno sotto Calendario, Consigli e Botte sotto Difesa, Corsi e Quiz sotto Impara
const GRUPPO = { consigli: 'difesa', mese: 'calendario', calendario: 'calendario', tank: 'difesa', corsi: 'impara', quiz: 'impara' };
const vai = async (p, t) => { const g = GRUPPO[t]; if (g && await p.$eval('#sub-' + g, e => e.hidden)) await p.click('#g-' + g); await p.click('#t-' + t); };
(async () => {
  await new Promise(k => srv.listen(0, k));
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch();
  const nuova = async (opz) => { const c = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, opz || {})), p = await c.newPage(); p.err = []; p.on('pageerror', e => p.err.push(String(e))); await p.goto(base); await p.waitForTimeout(600); return p; };

  // ---- schede, barra in basso e menu in attesa
  let p = await nuova();
  const TABS = ['reader', 'consigli', 'mese', 'calendario', 'tank', 'quiz', 'corsi', 'info'];
  ok(await p.$$eval('.tabs button', b => b.length === 5), 'barra in basso: cinque voci, non otto');
  ok(await p.$$eval('.tabs button span', s => s.every(x => parseFloat(getComputedStyle(x).fontSize) >= 12)), 'barra in basso: etichette di almeno 12 px');
  for (const t of TABS) {
    await vai(p, t);
    const g = GRUPPO[t];
    ok(await p.$eval('#t-' + t, e => e.getAttribute('aria-selected')) === 'true' && await p.$eval('#tab-' + t, e => !e.hidden), 'scheda ' + t + ' si apre');
    // in basso è accesa la voce giusta (la scheda stessa, o il suo gruppo) e si vede il selettore a segmenti solo dentro un gruppo
    ok(await p.$eval(g ? '#g-' + g : '#t-' + t, e => e.getAttribute('aria-selected')) === 'true', '  e in basso è accesa la voce ' + (g ? 'del gruppo ' + g : t));
    ok(await p.$$eval('.tabs button[aria-selected="true"]', b => b.length === 1), '  una sola voce accesa in basso');
    for (const s of ['calendario', 'difesa', 'impara']) ok(await p.$eval('#sub-' + s, e => !e.hidden) === (g === s), '  selettore «' + s + '» solo nel suo gruppo');
  }
  // la voce del gruppo riporta all'ultima scheda aperta del gruppo
  await vai(p, 'tank'); await p.click('#t-reader'); await p.click('#g-difesa');
  ok(await p.$eval('#tab-tank', e => !e.hidden), 'Difesa: dalla barra si torna all\'ultima scheda aperta del gruppo (Botte)');
  await vai(p, 'consigli');
  await vai(p, 'quiz'); await p.click('#t-info'); await p.click('#g-impara');
  ok(await p.$eval('#tab-quiz', e => !e.hidden), 'Impara: dalla barra si torna all\'ultima scheda aperta del gruppo (Quiz)');
  await p.click('#t-reader'); await p.waitForTimeout(500);  // il tempo dell'animazione
  const pastiglia = await p.$eval('#t-reader', e => parseFloat(getComputedStyle(e, '::after').opacity));
  ok(pastiglia > 0.1, 'la scheda attiva ha la pastiglia verde dietro l\'icona (' + pastiglia.toFixed(2) + ')');
  ok(await p.$eval('#g-difesa', e => parseFloat(getComputedStyle(e, '::after').opacity)) === 0, 'le altre voci non ce l\'hanno');
  // selettore a segmenti: il segmento acceso si distingue e il selettore resta in cima mentre si scorre
  await vai(p, 'consigli'); await p.waitForTimeout(450);  // il tempo della transizione del colore
  const seg = await p.$$eval('#sub-difesa button', b => b.map(x => getComputedStyle(x).backgroundColor));
  ok(seg[0] !== seg[1] && seg.length === 2, 'selettore a segmenti: solo la scheda aperta ha lo sfondo pieno (' + seg.join(' | ') + ')');
  ok(await p.$eval('#sub-difesa', e => getComputedStyle(e).position) === 'sticky', 'selettore a segmenti: resta in cima mentre si scorre');
  ok(/gradient/.test(await p.$eval('.topbar', e => getComputedStyle(e).backgroundImage)), 'testata con sfumatura');
  ok(await p.$eval('.tabs', e => /blur/.test(getComputedStyle(e).backdropFilter || getComputedStyle(e).webkitBackdropFilter || '')), 'barra in basso con vetro sfocato');

  await vai(p, 'consigli'); await p.waitForFunction(() => !document.getElementById('cs-crop').disabled);
  const attesa = id => p.$eval('#' + id, e => ({ dis: e.disabled, testo: e.options.length ? e.options[0].textContent : '' }));
  for (const id of ['cs-adv', 'cs-phase', 'cs-sit']) { const a = await attesa(id); ok(a.dis && /^Prima/.test(a.testo), 'Consigli: «' + id + '» aspetta e lo dice (' + a.testo + ')'); }
  await p.selectOption('#cs-crop', { index: 1 });
  ok(await p.$eval('#cs-adv', e => !e.disabled && e.options.length > 3), 'Consigli: scelta la coltura, le malattie si possono scegliere');
  await p.selectOption('#cs-crop', '');
  for (const id of ['cs-adv', 'cs-phase', 'cs-sit']) { const a = await attesa(id); ok(a.dis && /^Prima/.test(a.testo), 'Consigli: tolta la coltura, «' + id + '» torna in attesa'); }
  ok(await p.$eval('#cs-go', e => e.disabled), 'Consigli: «Prepara la ricetta» spento finché manca una scelta');

  await vai(p, 'calendario'); await p.waitForFunction(() => !document.getElementById('kl-crop').disabled);
  for (const id of ['kl-adv', 'kl-phase', 'kl-sit']) { const a = await attesa(id); ok(a.dis && /^Prima/.test(a.testo), 'Calendario: «' + id + '» aspetta e lo dice (' + a.testo + ')'); }
  await p.selectOption('#kl-crop', { index: 1 });
  ok(await p.$eval('#kl-phase', e => !e.disabled && e.options.length >= 1 && !/^Prima/.test(e.options[0].textContent)), 'Calendario: scelta la coltura, le fasi si possono scegliere');

  const lar = await p.$$eval('#kl-kind, #kl-crop, #kl-phase, #kl-sit', e => e.map(x => Math.round(x.getBoundingClientRect().width)));
  ok(lar.every(w => w > 300), 'Calendario: sul telefono i menu di scelta stanno a tutta larghezza (' + lar.join(', ') + ' px)');
  await vai(p, 'tank');
  const alt = await p.$$eval('#tk-vol, #tk-wha', e => e.map(x => Math.round(x.getBoundingClientRect().top)));
  ok(alt[0] === alt[1], 'Botte: le due caselle affiancate stanno sulla stessa linea (' + alt.join(' e ') + ')');

  // ---- scheda Corsi: salti rapidi, riquadri dei gruppi, posizione ricordata
  await vai(p, 'corsi'); await p.waitForSelector('#lz-gruppi .lz-gruppo');
  ok(await p.$eval('#co-salta', e => !e.hidden && e.querySelectorAll('button').length === 3), 'Corsi: tre salti rapidi nell\'elenco');
  ok(await p.$$eval('#lz-gruppi .lz-gruppo', g => g.length === 10 && g.every(x => x.querySelector('summary .lz-ico svg'))), 'Corsi: dieci gruppi, ognuno con la sua icona');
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
  await p.evaluate(y => window.scrollTo(0, y), yCorsi); await p.waitForTimeout(150);
  const subTop = await p.$eval('#sub-impara', e => Math.round(e.getBoundingClientRect().top));
  ok(subTop >= 0 && subTop <= 16, 'Impara: scorrendo la scheda il selettore a segmenti resta in cima (' + subTop + ' px)');
  await p.click('#t-quiz'); ok(await p.evaluate(() => window.pageYOffset) === 0, 'cambiando scheda dal selettore si parte dall\'alto della nuova scheda');
  await p.click('#t-corsi'); await p.waitForTimeout(300);
  ok(Math.abs(await p.evaluate(() => window.pageYOffset) - yCorsi) < 8, 'tornando in Corsi dal selettore si riparte da dove eri (' + yCorsi + ')');
  await p.click('#g-impara'); await p.waitForTimeout(300);
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(150);
  await p.click('#g-impara'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.pageYOffset) < 5, 'toccando di nuovo la voce del gruppo in cui sei, torni in cima');
  await p.click('#co-vai'); await p.waitForTimeout(1200);
  ok(await p.$eval('#tab-quiz', e => !e.hidden) && await p.$eval('#q-text', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'da un pulsante dell\'app («Vai al quiz») si arriva alla domanda, non dove eri rimasto');
  await vai(p, 'corsi'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('#lz-gruppi details').forEach(d => { d.open = true; }));
  await p.click('#co-schemi .lz-item >> nth=0'); await p.waitForSelector('#lz-anim .lz-carta');
  ok(await p.$eval('#lz-anim .lz-scena > svg', e => getComputedStyle(e).display === 'none'), 'la lezione si apre con la scheda introduttiva');
  await p.click('#lz-anim .lz-succ'); await p.waitForSelector('#lz-anim .lz-scena > svg');
  ok(await p.$eval('#lz-anim .lz-strato', e => e.hidden), 'al primo passo compare il disegno animato');
  ok(await p.$eval('#co-salta', e => e.hidden), 'dentro una lezione i salti rapidi non ci sono');
  await p.click('#lz-back'); await p.waitForTimeout(200);
  ok(await p.$eval('#co-salta', e => !e.hidden), 'tornando all\'elenco i salti rapidi ricompaiono');
  // foto reali di campo: in una lezione con le foto (l'olivo in Calabria) ognuna ha il credito, si carica e si apre grande
  await p.evaluate(() => document.querySelectorAll('#lz-gruppi details').forEach(d => { d.open = true; }));
  await p.click('#co-schemi .lz-item[data-lz="cal_olivo"]'); await p.waitForSelector('#lz-anim .lz');
  await p.evaluate(() => { document.querySelectorAll('details.lz-foto').forEach(d => { d.open = true; }); document.querySelectorAll('.lz-fig img').forEach(i => { i.loading = 'eager'; }); });
  await p.waitForTimeout(1200);
  ok(await p.$$eval('.lz-fig', f => f.length >= 20 && f.every(x => { const c = x.querySelector('figcaption .cr'); return c && c.textContent.trim().length > 5; })), 'lezione con foto di campo: ogni foto ha il credito');
  ok(await p.$$eval('.lz-fig img', ims => ims.every(i => i.complete && i.naturalWidth > 0)), 'le foto di campo si caricano tutte');
  await p.click('.lz-fig img >> nth=0'); await p.waitForSelector('.lz-zoom');
  ok(await p.$eval('.lz-zoom img', i => i.naturalWidth > 0), 'toccando una foto si apre grande');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok(!(await p.$('.lz-zoom')), 'Esc chiude la foto ingrandita');
  await p.click('#lz-back'); await p.waitForTimeout(200);
  ok(p.err.length === 0, 'nessun errore nella pagina' + (p.err.length ? ': ' + p.err.join(' | ') : ''));
  await p.context().close();

  // ---- movimento ridotto: niente entrata né scorrimento morbido
  p = await nuova({ reducedMotion: 'reduce' });
  await vai(p, 'quiz');
  const dur = await p.$eval('#tab-quiz', e => parseFloat(getComputedStyle(e).animationDuration));
  ok(dur <= 0.001, 'con «riduci movimento» l\'entrata della scheda non dura (' + dur + ' s)');
  await p.context().close();
  p = await nuova();
  await vai(p, 'quiz');
  const dur2 = await p.$eval('#tab-quiz', e => parseFloat(getComputedStyle(e).animationDuration));
  ok(dur2 > 0.1 && dur2 < 0.5, 'senza «riduci movimento» l\'entrata dura una frazione di secondo (' + dur2 + ' s)');
  await p.context().close();

  // ---- tema scuro
  p = await nuova({ colorScheme: 'dark' });
  ok(/dark/.test(await p.$eval('html', e => getComputedStyle(e).colorScheme)), 'tema scuro: i controlli del telefono si adattano (color-scheme)');
  const fondo = await p.$eval('body', e => getComputedStyle(e).backgroundColor), card = await p.$eval('.card', e => getComputedStyle(e).backgroundColor);
  ok(fondo !== card, 'tema scuro: scheda e fondo si distinguono (' + card + ' su ' + fondo + ')');
  await vai(p, 'corsi'); await p.waitForSelector('#lz-gruppi .lz-ico');
  const c1 = await p.$eval('#lz-gruppi .lz-gruppo[data-g="piante"] .lz-ico', e => getComputedStyle(e).color);
  ok(c1 !== 'rgb(63, 122, 31)', 'tema scuro: le icone dei gruppi si schiariscono (' + c1 + ')');
  ok(p.err.length === 0, 'tema scuro: nessun errore nella pagina');
  await p.context().close();

  // ---- schermo largo: tre riquadri per riga e barra centrata
  p = await nuova({ viewport: { width: 1100, height: 800 } });
  await vai(p, 'corsi'); await p.waitForSelector('#lz-gruppi .lz-gruppo');
  const col = await p.$eval('#lz-gruppi', e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  ok(col === 3, 'schermo largo: tre riquadri per riga (' + col + ')');
  const tb = await p.$eval('.tabs', e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.left + r.width / 2)]; });
  ok(tb[0] === 760 && Math.abs(tb[1] - 550) <= 1, 'schermo largo: la barra in basso è larga 760 px e centrata (' + tb.join(', ') + ')');
  await p.context().close();

  await b.close(); srv.close();
})();
