// Negar – Service Worker der Web-Version (https://negar.1irani.com).
//
// Wird beim Web-Build aus dieser Vorlage erzeugt (tools/site-plugin.ts): __VERSION__ und
// __PRECACHE__ werden durch den Inhalts-Hash und die vollständige Dateiliste ersetzt.
// Die eigenständige Desktop-Datei (dist/index.html, file://) nutzt keinen Service Worker.
//
// Strategien
// - Installation: alle Seiten, Skripte, Styles, Schriften und Icons atomar vorab laden
//   (cache: 'reload' umgeht den HTTP-Cache → keine Mischung alter und neuer Dateien).
//   Schlägt eine Datei fehl, wird die neue Version verworfen und die alte bleibt aktiv.
// - Seiten (Navigation): Netzwerk zuerst (immer aktuell), nach 3,5 s oder offline aus dem Cache.
//   Online geladene Seiten werden nicht gecacht – der Cache bleibt in sich stimmig (Seiten + Assets einer Version).
// - /assets/* (Dateinamen mit Inhalts-Hash, unveränderlich): Cache zuerst.
// - Übrige Dateien (Icons, Manifest): aus dem Cache, im Hintergrund aktualisiert.
// - Updates: die neue Version wartet, bis die Seite „Aktualisieren“ anfordert (SKIP_WAITING)
//   oder alle Negar-Fenster geschlossen wurden. Danach werden alte Caches gelöscht.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const PREFIX = 'negar-';
const CACHE = PREFIX + VERSION;
const NAV_TIMEOUT_MS = 3500;
const PAGES = new Set(PRECACHE.filter((u) => u.endsWith('/')));
// Server senden teils „Vary: Origin/Accept-Encoding“; Modul-Skripte (crossorigin) schicken einen
// Origin-Header, die Vorab-Anfragen nicht → ohne ignoreVary fände der Cache sie offline nicht.
const MATCH = { ignoreSearch: true, ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)));
      // ältere Negar-Caches (vor der Versionierung per Inhalts-Hash)
      await caches.delete('negar-v1');
      await caches.delete('negar-v2');
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/** Seiten-Schlüssel: /de, /de/index.html, /de/?x → /de/ (nur bekannte Seiten, sonst /). */
function pageKey(url) {
  let path = url.pathname.replace(/index\.html$/, '');
  if (!path.endsWith('/')) path += '/';
  return PAGES.has(path) ? path : null;
}

function offlineFallback() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Negar – offline</title><p style="font:16px system-ui;padding:2em">' +
      'Negar is offline and this page is not available yet. <a href="/">Open Negar</a></p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

async function fromCache(key) {
  const cache = await caches.open(CACHE);
  return (await cache.match(key, MATCH)) || (await cache.match('/', MATCH));
}

async function handleNavigation(event) {
  const url = new URL(event.request.url);
  const key = pageKey(url);
  // Die Antwort wird bewusst NICHT in den Cache geschrieben: Die vorab gespeicherten Seiten
  // gehören zu den Assets DIESER Version. Eine online geladene Seite einer neueren Version
  // verweist auf JS/CSS mit anderen Hash-Namen; im Cache abgelegt, würde sie offline einen
  // Konverter ohne passende Skripte liefern. Neue Seiten kommen mit dem Precache der neuen
  // Version und werden erst mit deren Aktivierung genutzt.
  const network = (async () => (await event.preloadResponse) || (await fetch(event.request)))();
  network.catch(() => {}); // Fehler wird unten behandelt

  const cached = await (key ? fromCache(key) : null);
  if (!cached) {
    try {
      return await network;
    } catch {
      return (await fromCache('/')) || offlineFallback();
    }
  }
  // Mit Cache-Kopie: Netzwerk bevorzugen, aber nicht länger als NAV_TIMEOUT_MS warten.
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NAV_TIMEOUT_MS));
  return Promise.race([network.catch(() => cached), timeout]);
}

async function cacheFirst(event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(event.request, MATCH);
  if (hit) return hit;
  const res = await fetch(event.request);
  if (res.ok && res.type === 'basic') event.waitUntil(cache.put(event.request, res.clone()));
  return res;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(event.request, MATCH);
  const network = fetch(event.request).then((res) => {
    if (res.ok && res.type === 'basic') return cache.put(event.request, res.clone()).then(() => res);
    return res;
  });
  if (hit) {
    event.waitUntil(network.catch(() => {}));
    return hit;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // keine Fremd-Ressourcen (z. B. optionales Analytics)

  if (req.mode === 'navigate') {
    event.respondWith(handleNavigation(event));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event));
  } else if (/\.(?:png|svg|ico|webmanifest|json|xml|txt)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
