// PlantCare offline: l'app (pagina, script, dati) resta nel telefono e funziona anche senza rete nei campi.
// File con la versione nell'indirizzo (?v=): si usano subito dalla copia e si aggiornano in silenzio. Il resto (pagina, dati):
// rete prima, così si ha la versione nuova; se la rete è lenta (più di 4 secondi) o manca si usa la copia nel telefono.
// I modelli (app/model, app/secondo) li gestisce l'app nelle sue cache e non passano di qui. Le foto del quiz e delle lezioni si
// salvano man mano che si vedono.
const CACHE = 'plantcare-app-v96';
const BASE = [
  './', './index.html', './manifest.webmanifest', './app/icona-192.png', './app/icona-512.png',
  './app/guardia.js', './app/motore-comune.js', './app/motore.js', './app/motore-lavoro.js', './app/app.js', './app/consigli.js', './app/calendario.js', './app/calendario_mese.js', './app/cultivar.js', './app/cultivar.css', './app/quiz_giri.js', './app/visita.js', './app/sprayer.js', './app/domande.js', './app/colture_nuove.js', './app/secondo.js', './app/corsi.js', './app/lezioni.js', './app/lezioni_rete.js', './app/lezioni_scene.js', './app/lezioni_scene_pezzi.js', './app/lezioni_scene_piante.js', './app/lezioni_scene_malattie.js', './app/lezioni_scene_insetti.js', './app/lezioni_scene_rame.js', './app/lezioni_scene_principi.js', './app/lezioni_scene_calabria.js', './app/lezioni_disegni_foraggi.js', './app/lezioni_scene_foraggi.js', './app/condividi.js', './app/lib/mp4-muxer.js', './app/lezioni.css', './app/aspetto.css',
  './app/ort/ort.wasm.min.js', './app/ort/ort-wasm-simd-threaded.mjs', './app/ort/ort-wasm-simd-threaded.wasm',
  './app/data/readers.json', './app/data/organs.json', './app/data/mixing_rules.json', './app/data/sources.json',
  './app/data/quiz.json', './app/data/causes.json', './app/data/quiz_tips.json', './app/data/difesa.json',
  './app/data/catalogo.json', './app/data/carenze.json', './app/data/danni_insetti.json', './app/data/hypotheses.json',
  './app/data/lab.json', './app/data/note_legno.json', './app/data/valutazione.json', './app/data/chiave_sintomi.json', './app/data/stagioni.json', './app/data/dal_nome.json', './app/data/colture_nuove.json', './app/data/secondo.json', './app/data/corsi.json', './app/data/lezioni.json', './app/data/calendario.json', './app/data/calendario_zone.json', './app/data/cultivar.json'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('plantcare-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Isolamento cross-origin (COOP/COEP) su tutto quello che passa di qui: GitHub Pages non permette di mettere
// queste intestazioni, il service worker sì. Con la pagina isolata il modello può usare più processori del
// telefono (thread di WebAssembly) invece di uno solo. Tutto ciò che l'app carica è dello stesso sito.
const isola = r => {
  if (!r || r.type === 'opaque' || r.status === 0) return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
};
// Con poco segnale (nei campi) la rete può restare appesa: se la copia nel telefono c'è, dopo ATTESA_RETE ms si usa quella
// e intanto la rete continua e aggiorna la copia per la volta dopo.
const ATTESA_RETE = 4000;
// Tiene una sola versione per file (?v=…): la pagina e i suoi script restano sempre della stessa versione.
async function salva(c, req, r) {
  await c.put(req, r);
  const u = new URL(req.url);
  if (!u.search) return;
  for (const k of await c.keys()) {
    const ku = new URL(k.url);
    if (ku.pathname === u.pathname && ku.search !== u.search) await c.delete(k);
  }
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || /\/app\/(model|secondo)\//.test(url.pathname)) return;
  const quiz = /\/app\/(quiz|foto_lezioni|foto_cultivar)\//.test(url.pathname);
  const versionato = /[?&]v=/.test(url.search);
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (quiz) {  // foto del quiz e delle lezioni: dalla copia se c'è, altrimenti dalla rete (e si salva)
      // anche dalla copia «Salva per la campagna» (plantcare-campagna), che resta quando l'app si aggiorna
      const hit = await c.match(req, { ignoreSearch: true }) || await caches.match(req, { ignoreSearch: true });
      if (hit) return isola(hit);
    }
    if (versionato) {  // file con la versione nell'indirizzo: la copia è quella giusta, si usa subito e si aggiorna in silenzio
      const hit = await c.match(req);
      if (hit) {
        e.waitUntil(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) return salva(c, req, r); }).catch(() => {}));
        return isola(hit);
      }
    }
    const rete = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) salva(c, req, r.clone()).catch(() => {}); return r; });
    const copia = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
    if (!copia) return isola(await rete);
    e.waitUntil(rete.catch(() => {}));
    const r = await Promise.race([rete.then(x => (x.ok ? x : copia), () => copia), new Promise(ok => setTimeout(() => ok(copia), ATTESA_RETE))]);
    return isola(r);
  })());
});
