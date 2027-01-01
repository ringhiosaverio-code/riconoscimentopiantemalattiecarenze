// Prova nel browser di «Invia al cliente» (app/condividi.js): crea immagini, PDF e video di una o più lezioni e li scrive su disco.
// Uso: NODE_PATH=$(npm root -g) node scripts/prova_condividi.js scudo,rame_airone immagini,pdf,video [cartella] [senza]
// (serve Playwright con Chromium; «senza» = senza nome dell'agente sulle schede). Poi: pdfinfo, ffprobe e guardare le schede.
const fs = require('fs'), http = require('http'), path = require('path'), { chromium } = require('playwright');
const R = path.resolve(__dirname, '..');
const lez = (process.argv[2] || 'scudo').split(','), cosa = (process.argv[3] || 'immagini,pdf,video').split(',');
const OUT = (process.argv[4] || '/tmp/condividi') + '/', senza = process.argv[5] === 'senza';
fs.mkdirSync(OUT, { recursive: true });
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
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' }), p = await c.newPage();
  const err = []; p.on('pageerror', e => err.push(String(e))); p.on('console', m => { if (m.type() === 'error') err.push(m.text().slice(0, 200)); });
  await p.goto('http://localhost:' + srv.address().port + '/');
  for (const id of lez) {
    console.log('== lezione ' + id);
    await p.click('#g-impara'); await p.click('#t-corsi'); await p.waitForSelector('#co-schemi .lz-item', { state: 'attached' });
    await p.evaluate(() => document.querySelectorAll('#lz-gruppi details').forEach(d => { d.open = true; }));
    await p.click('#co-schemi .lz-item[data-lz="' + id + '"]'); await p.waitForSelector('#lz-anim .lz');
    ok(await p.$('#lz-invia .lz-invia') !== null, 'riquadro «Invia al cliente» presente');
    if (!senza) {
      await p.evaluate(() => { document.querySelector('#lz-invia details.more').open = true; });
      await p.fill('[data-cd-campo="nome"]', 'Nome Cognome'); await p.fill('[data-cd-campo="ruolo"]', 'Ruolo'); await p.fill('[data-cd-campo="contatto"]', '333 0000000');
    }
    for (const k of cosa) {
      const t0 = Date.now(); await p.click('[data-cd="' + k + '"]');
      await Promise.race([p.waitForSelector('.cd-fin', { timeout: 240000 }), p.waitForFunction(() => /^(Questo|Non )/.test(document.querySelector('.cd-stato').textContent), null, { timeout: 240000 })]);
      if (!(await p.$('.cd-fin'))) { console.log('   ' + k + ': ' + await p.$eval('.cd-stato', e => e.textContent)); continue; }
      console.log('   ' + k + ': ' + await p.$eval('.cd-barra h2', e => e.textContent) + ' in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
      for (const [n, u] of await p.$$eval('.cd-voce a', as => as.map(a => [a.download, a.href]))) {
        const b64 = await p.evaluate(async u => { const r = await fetch(u), x = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < x.length; i += 32768) s += String.fromCharCode.apply(null, x.subarray(i, i + 32768)); return btoa(s); }, u);
        fs.writeFileSync(OUT + n, Buffer.from(b64, 'base64'));
      }
      await p.click('.cd-barra button:nth-of-type(3)'); await p.waitForSelector('.cd-fin', { state: 'detached' });
    }
  }
  ok(err.length === 0, 'errori pagina: ' + (err.length ? err.join(' | ') : 'nessuno'));
  await b.close(); srv.close();
})();
