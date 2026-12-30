// Prova nel browser del motore del modello (app/motore*.js) con il modello vero: gira in un worker e la pagina non si blocca;
// stesso risultato se il worker non parte (si apre nella pagina); dopo una chiusura improvvisa il modello non parte da solo;
// la memoria del browser resta bassa (prima il modello da solo faceva salire il browser sopra i 2 GB).
// Uso: NODE_PATH=$(npm root -g) node scripts/prova_motore.js   (serve Playwright con Chromium)
const fs = require('fs'), http = require('http'), path = require('path'), { execSync } = require('child_process'), { chromium } = require('playwright');
const R = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? R + '/index.html' : R + u;
  r.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); r.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); r.setHeader('Content-Length', fs.statSync(f).size); fs.createReadStream(f).pipe(r);
});
const ok = (c, m) => { console.log((c ? '  ok   ' : '  MALE ') + m); if (!c) process.exitCode = 1; };
const FOTO = R + '/app/quiz/qeadae23e.webp';
function rendererMB() {
  if (process.platform !== 'linux') return 0;
  try { return Math.round(Number(execSync("ps -eo rss=,args= | grep -- '--type=renderer' | grep -v grep | awk '{s+=$1} END {print s}'").toString().trim() || 0) / 1024); } catch (e) { return 0; }
}
(async () => {
  await new Promise(k => srv.listen(0, k));
  const base = 'http://localhost:' + srv.address().port + '/', b = await chromium.launch(), err = [];
  const nuova = async (init, blocca) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage();
    p.on('pageerror', e => err.push(String(e)));
    if (init) await p.addInitScript(init);
    if (blocca) await p.route(blocca, r => r.abort());
    return p;
  };
  const pronto = p => p.waitForFunction(() => /Modello pronto/.test(document.getElementById('model-status').textContent), null, { timeout: 240000 });
  const diagnosi = async p => {
    await p.setInputFiles('#file', FOTO);
    for (let k = 0; k < 300; k++) { const x = await p.$eval('#out', e => e.innerText).catch(() => ''); if (/sul dispositivo/.test(x)) return x.replace(/\s+/g, ' '); await p.waitForTimeout(300); }
    return '';
  };

  console.log('== modello in un worker');
  let p = await nuova(() => {
    window.__gap = { max: 0 }; let ult = performance.now();
    const f = t => { if (t - ult > window.__gap.max) window.__gap.max = t - ult; ult = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  let picco = 0; const campione = setInterval(() => { picco = Math.max(picco, rendererMB()); }, 120);
  await p.goto(base); await pronto(p);
  const info = await p.evaluate(() => Motore.ultima);
  ok(info && info.modo === 'worker', 'il modello gira in un worker (modo: ' + (info && info.modo) + ')');
  ok(info && info.info.stat && info.info.stat.grandi > 800 && info.info.stat.aCavallo < 40, 'letto a pezzi: ' + (info && JSON.stringify(info.info.stat)));
  await p.waitForTimeout(500); await p.evaluate(() => { window.__gap.max = 0; });
  const testo = await diagnosi(p);
  ok(/Alternaria/.test(testo), 'diagnosi giusta: ' + testo.slice(0, 80));
  const gap = await p.evaluate(() => window.__gap.max);
  ok(gap < 1000, 'la pagina non si blocca durante l\'analisi (fotogramma più lungo ' + Math.round(gap) + ' ms)');
  clearInterval(campione);
  if (picco) ok(picco < 1900, 'memoria del browser al massimo ' + picco + ' MB (prima oltre 2.200 MB)');
  await p.context().close();

  console.log('== il worker non parte: il modello si apre nella pagina');
  p = await nuova(null, '**/motore-lavoro.js*'); await p.goto(base); await pronto(p);
  ok(await p.evaluate(() => Motore.ultima.modo) === 'pagina', 'modo: pagina');
  ok(/Alternaria/.test(await diagnosi(p)), 'stessa diagnosi nella pagina');
  await p.context().close();

  console.log('== chiusura improvvisa nella volta prima');
  p = await nuova("localStorage.setItem('plantcare-avvio', String(Date.now()))"); await p.goto(base); await p.waitForTimeout(6000);
  ok(!/Modello pronto/.test(await p.$eval('#model-status', e => e.textContent)), 'il modello non parte da solo');
  ok(await p.$eval('#modello-riprova', e => !e.hidden && /Prepara/.test(e.textContent)), 'c\'è il pulsante «Prepara il modello»');
  await p.click('#modello-riprova'); await pronto(p);
  ok(await p.evaluate(() => localStorage.getItem('plantcare-avvio')) === null, 'a modello pronto il segno di avvio si toglie');
  await p.context().close();

  console.log('== registro errori e rimedio');
  p = await nuova(); await p.goto(base); await p.waitForTimeout(500);
  await p.evaluate(() => { Guardia.registra('prova', 'errore di prova'); });
  ok(await p.evaluate(() => Guardia.elenco().some(r => r.tipo === 'prova')), 'Guardia registra gli errori');
  await p.click('#t-info'); await p.click('#info-aiuto summary');
  ok(await p.$eval('#ai-registro', e => /errore di prova/.test(e.textContent)), 'il registro si vede in Info → «Se l\'app si blocca»');
  await p.context().close();

  ok(err.length === 0, 'nessun errore nella pagina' + (err.length ? ': ' + err.join(' | ').slice(0, 200) : ''));
  await b.close(); srv.close();
})().catch(e => { console.log('ERRORE', String(e).slice(0, 500)); process.exit(1); });
