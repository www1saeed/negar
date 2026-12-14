// Negar service worker for https://negar.1irani.com.
//
// The web build substitutes a content hash, the complete precache list and the
// info pages cached on first visit for __VERSION__, __PRECACHE__ and
// __RUNTIME_PAGES__ (see tools/site-plugin.ts).
// The standalone dist/index.html opens via file:// without a service worker.
//
// Cache strategies
// - Installation: precache pages, scripts, styles, fonts and icons atomically.
//   The reload cache mode bypasses the HTTP cache to keep the versions aligned.
//   If an asset fails, the previous version remains active.
// - Navigation: use the network first, with a cached fallback after 3.5 s or offline.
//   Keep only precached pages so their asset versions match.
// - Info pages (algorithm, extension, benchmark): not part of the install, so
//   visitors who only use the converter do not download them. A page is cached
//   when it is first opened online, and only if every asset it links is in this
//   version's precache. A new version starts with an empty cache again.
// - Content-hashed assets: read from the cache first.
// - Icons and the manifest: serve from cache and refresh in the background.
// - Updates: wait for a SKIP_WAITING request or for all Negar windows to close.
//   Delete outdated caches when the new worker activates.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const PREFIX = 'negar-';
const CACHE = PREFIX + VERSION;
const NAV_TIMEOUT_MS = 3500;
const PAGES = new Set(PRECACHE.filter((u) => u.endsWith('/')));
const RUNTIME_PAGES = new Set(__RUNTIME_PAGES__);
const PRECACHED = new Set(PRECACHE);
// Some hosts vary responses by Origin or Accept-Encoding. Module requests can
// send Origin while precache requests omit it. Ignore Vary for the offline cache.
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
      // Negar caches from before content-hash versioning.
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

function routeOf(url) {
  let path = url.pathname.replace(/index\.html$/, '');
  if (!path.endsWith('/')) path += '/';
  return path;
}

/** Normalize known locale routes to their cache keys and use / for other paths. */
function pageKey(url) {
  const path = routeOf(url);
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
  // Keep the precached page paired with its own scripts and styles.
  // An online response may reference assets from a newer release that are
  // unavailable in this worker's cache. The newer pages are ready offline
  // once the newer worker precaches its own assets and activates.
  // Serve the online response without storing it in this cache.
  const network = (async () => (await event.preloadResponse) || (await fetch(event.request)))();
  network.catch(() => {}); // The fallback handles errors below.

  const cached = await (key ? fromCache(key) : null);
  if (!cached) {
    try {
      return await network;
    } catch {
      return (await fromCache('/')) || offlineFallback();
    }
  }
  // Prefer the network when a cached copy exists, up to NAV_TIMEOUT_MS.
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NAV_TIMEOUT_MS));
  return Promise.race([network.catch(() => cached), timeout]);
}

/** True when every asset the page links belongs to this version's precache. */
async function linksOwnAssets(res) {
  const html = await res.text();
  return [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)].every((m) => PRECACHED.has(m[1]));
}

/** Info pages: network first, cached on the first successful online visit. */
async function handleRuntimePage(event, key) {
  const cache = await caches.open(CACHE);
  const network = (async () => {
    const res = (await event.preloadResponse) || (await fetch(event.request));
    if (res.ok && res.type === 'basic' && !res.redirected) {
      const copy = res.clone();
      event.waitUntil(linksOwnAssets(copy.clone()).then((ok) => (ok ? cache.put(key, copy) : undefined)).catch(() => {}));
    }
    return res;
  })();
  network.catch(() => {}); // The fallback handles errors below.

  const cached = await cache.match(key, MATCH);
  if (!cached) {
    try {
      return await network;
    } catch {
      return (await fromCache('/')) || offlineFallback();
    }
  }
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
  if (url.origin !== self.location.origin) return; // Leave cross-origin resources to the browser.

  if (req.mode === 'navigate') {
    const route = routeOf(url);
    event.respondWith(RUNTIME_PAGES.has(route) ? handleRuntimePage(event, route) : handleNavigation(event));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event));
  } else if (/\.(?:png|svg|ico|webmanifest|json|xml|txt)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
