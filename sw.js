// Fit Check offline shell. Big model files are cached by the browser the first time they're used.
const V = 'fitcheck-v6';
const SHELL = ['./', 'index.html', 'css/app.css?v=3', 'kit/hideaway.css', 'js/app.js?v=3', 'js/ui.js', 'js/data.js', 'js/engine.js', 'js/context.js', 'js/colors.js', 'js/taxonomy.js',
  'js/closet-ui.js', 'js/add-ui.js', 'js/laundry-ui.js', 'js/style-ui.js', 'js/vision.js', 'kit/hideaway.js', 'kit/store.js', 'kit/google.js', 'kit/lock.js', 'kit/time.js', 'kit/config.js', 'kit/closet-actions.js', 'kit/docket-actions.js', 'kit/inbox.js',
  'icons/icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fitcheck-v') && k !== V).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/vendor/')) { // models + wasm: cache after first use
    e.respondWith(caches.open('fitcheck-models').then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  // network first, cache fallback (so updates show up right away)
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) caches.open(V).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
