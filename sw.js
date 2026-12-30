// PlantCare offline: l'app (pagina, script, dati) resta nel telefono e funziona anche senza rete nei campi.
// Rete prima: con la rete si prende sempre la versione nuova (e si aggiorna la copia); senza rete si usa la copia.
// I modelli (app/model, app/secondo) li gestisce l'app nelle sue cache e non passano di qui. Le foto del quiz si salvano
// man mano che si vedono.
const CACHE = 'plantcare-app-v76';
const BASE = [
  './', './index.html', './manifest.webmanifest', './app/icona-192.png', './app/icona-512.png',
  './app/app.js', './app/consigli.js', './app/calendario.js', './app/sprayer.js', './app/domande.js', './app/secondo.js', './app/corsi.js', './app/lezioni.js', './app/lezioni_scene.js', './app/lezioni_scene_pezzi.js', './app/lezioni_scene_piante.js', './app/lezioni_scene_malattie.js', './app/lezioni_scene_insetti.js', './app/lezioni_scene_rame.js', './app/lezioni_scene_principi.js', './app/condividi.js', './app/lib/mp4-muxer.js', './app/lezioni.css', './app/aspetto.css',
  './app/ort/ort.wasm.min.js', './app/ort/ort-wasm-simd-threaded.mjs', './app/ort/ort-wasm-simd-threaded.wasm',
  './app/data/readers.json', './app/data/organs.json', './app/data/mixing_rules.json', './app/data/sources.json',
  './app/data/quiz.json', './app/data/causes.json', './app/data/quiz_tips.json', './app/data/difesa.json',
  './app/data/catalogo.json', './app/data/carenze.json', './app/data/danni_insetti.json', './app/data/hypotheses.json',
  './app/data/lab.json', './app/data/note_legno.json', './app/data/valutazione.json', './app/data/chiave_sintomi.json', './app/data/stagioni.json', './app/data/dal_nome.json', './app/data/secondo.json', './app/data/corsi.json', './app/data/lezioni.json'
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
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || /\/app\/(model|secondo)\//.test(url.pathname)) return;
  const quiz = url.pathname.includes('/app/quiz/');
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (quiz) {  // foto del quiz: dalla copia se c'è, altrimenti dalla rete (e si salva)
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return isola(hit);
    }
    try {
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone()).catch(() => {});
      return isola(r);
    } catch (err) {
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
      if (hit) return isola(hit);
      throw err;
    }
  })());
});
