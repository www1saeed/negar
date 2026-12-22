# Website, SEO, PWA & offline – technical guide

The 1.3.0 PWA bundles compressed V5 Minimal with the application. For an update, wait for the offline indicator, reload offline and check `in chie dige?` against **این چیه دیگه؟**. Verify an existing correction in the same profile. Follow the [rollback instructions](../bench/release-1.3.md#rollback) to restore the complete web tree including the service worker. The desktop link depends on a matching published `negar.html` asset.

Negar is built from one code base in **two operating modes**:

| Mode | Command | Output | Runs from | Service worker |
|---|---|---|---|---|
| **Desktop file** | `npm run build:desktop` (also part of `npm run build`) | `dist/index.html` – one self-contained file (JS, CSS, fonts inlined) | double-click / `file://`, `npm run shortcut` | none |
| **Website / PWA** | `npm run build:web` (also part of `npm run build`) | `dist-web/` – static pages, hashed assets, `sw.js`, sitemap | https://negar.1irani.com (GitHub Pages) | yes |

The conversion engine (`src/engine/`) and the React app (`src/ui/`) are identical in both. The
desktop file never depends on the PWA infrastructure: it has no manifest link, registers no
service worker (the code is tree-shaken out) and loads nothing from the network.

## 1. URL and language structure

| URL | Content | `lang` / `dir` | Indexed |
|---|---|---|---|
| `/` | Language-neutral start page: full-screen app + links to all languages | `en` / `ltr` (app UI follows saved or system language) | yes, `hreflang="x-default"` |
| `/fa/` | Persian landing page + embedded converter | `fa` / `rtl` | yes |
| `/en/` `/de/` `/fr/` `/es/` `/it/` | Landing page in that language | `…` / `ltr` | yes |
| `/404.html` | Not-found page (served by GitHub Pages) | `en` | `noindex` |

- **No automatic redirect.** Every language version is reachable directly. GitHub Pages
  redirects `/de` → `/de/` (301); all internal links use the trailing slash.
- **Language switch:** on a landing page, the app's language menu navigates to the other
  language page (draft and corrections are kept – they live in `localStorage`; prefill
  parameters `#lang=…&text=…` are dropped so they cannot overwrite the edited draft). On `/` and in
  the desktop file it switches in place, as before.
- Every page links to all six language versions (header and footer) with `hreflang` and `lang`.

## 2. Static rendering (indexable without JavaScript)

`tools/site-plugin.ts` (a small Vite plugin, no extra dependency) renders the pages at build
time with `src/site/render.ts`. The text lives in `src/site/content/{fa,en,de,fr,es,it}.ts`.

Each landing page contains, as plain HTML in the response:

1. Hero: `<h1>`, name in the other script, short explanation, benefits.
2. `<div id="root">` – the React converter mounts here (loading text + `<noscript>` notice).
3. Examples table – generated **with the real engine** during the build, so examples can never
   disagree with the converter.
4. Features, offline section (steps + Windows / macOS / Android / iPhone), privacy, FAQ, footer.

Heading order is `h1 → h2 → h3 → h4` without gaps (checked by tests). On the static pages the
app does not change `document.title` or `<html lang>`; on landing pages its brand line is a
`<div>`, so the hero keeps the only `<h1>`.

The dev server (`npm run dev`) renders the same pages live: http://localhost:5173/,
`/fa/`, `/en/` …

### Editing content

Change the text in `src/site/content/<lang>.ts` (`SiteContent` in `src/site/types.ts`).
Inline markup: `` `code` `` and `**bold**`; everything else is escaped. Example sentences:
`EXAMPLES` in `src/site/config.ts`. `npm test` checks that all languages have the same
structure, titles/descriptions are unique and within length limits, and FAQ structured data
matches the visible FAQ.

## 3. Metadata

Per page (`head()` in `src/site/render.ts`):

- Language-specific `<title>` and meta description
- `<link rel="canonical">` to the page itself (absolute URL)
- `robots: index, follow, max-image-preview:large`
- `hreflang` for all six languages + `x-default` → `/`
- Open Graph (`og:title/description/url/locale/locale:alternate/image…`) and Twitter Card
  (`summary_large_image`)
- Favicons (SVG + PNG), Apple touch icon, manifest, theme colour
- JSON-LD `@graph`: `WebSite`, `Person` (author), `WebPage`, `WebApplication`
  (free, `offers.price = 0`, version from `package.json`, desktop download, screenshot, OS and feature lists,
  MIT licence, GitHub as `sameAs`) and `FAQPage` (the visible questions with links to their answers).
  Add ratings, reviews, or user counts only when they reflect real, verifiable data on the page.

`sitemap.xml` lists the seven pages with `xhtml:link` alternates and the build date as
`lastmod`. `robots.txt` allows everything and names the sitemap.

**Social preview image:** `public/og-image.png` (1200 × 630). Regenerate after design changes
with `npm run og-image` (renders `scripts/og-image.mjs` with headless Edge/Chrome).

## 4. PWA and service worker

Source: `src/pwa/sw.template.js`. The build fills in `VERSION` (SHA-256 over all pages, precached
files and the template), `PRECACHE` (complete file list) and `RUNTIME_PAGES` (the info pages) and
checks the syntax of the result.

| Request | Strategy |
|---|---|
| Install | Precache the converter pages (`/` and the six language pages), JS, CSS, WOFF2 fonts, icons, manifest atomically, bypassing the HTTP cache (`cache: 'reload'`). If one file fails, the new version is discarded and the old one stays. |
| Navigation | Network first (with navigation preload), cached copy after 3.5 s or when offline; unknown URLs fall back to `/` offline. Online responses are **not** written to the cache: cached pages always belong to the assets of the same version, so a newer page can never point to scripts missing from the cache. |
| Info pages (`/{fa,en,de}/{algorithm,extension,benchmark}/`) | Not installed (about 180 kB gzip that a converter visitor does not need). Network first like other pages; the first successful online visit stores the page, but only if every `/assets/` file it links is in this version's precache. Offline, a page never visited falls back to `/`. |
| `/assets/*` (content-hashed) | Cache first |
| Icons, manifest, other static files | Stale-while-revalidate |
| Other origins (e.g. optional analytics) | Not intercepted |

Cache lookups use `ignoreVary` – servers may send `Vary: Origin`, and module scripts send an
`Origin` header that the precache requests did not.

**Updates:** a new version installs in the background and waits. The toolbar shows
**Update** (`↻`); clicking it activates the new version and reloads. Otherwise it is used once
all Negar windows are closed. On activation, old `negar-*` caches are deleted.

**Status in the toolbar** (`src/ui/OfflineStatus.tsx`, `src/ui/pwa.ts`): *Ready offline* once
everything is cached, *Offline* without network, *Update* when a new version waits. Nothing is
shown in the desktop file or the dev server. No pop-ups.

**Manifest** (`public/manifest.webmanifest`): `id` and `scope` `/`, `start_url`
`/?source=pwa` (lets optional analytics distinguish app starts), standalone with
`minimal-ui` fallback, any + maskable icons, a wide screenshot for the richer install dialog.
In standalone mode the landing content is hidden by CSS – the installed app shows only the
converter.

**Persistent storage:** in the installed app, Negar asks for `navigator.storage.persist()`
(granted silently by Chromium/Safari) so that corrections and offline files are not evicted.

### Browser support

| Browser | Offline after first visit | Install |
|---|---|---|
| Chrome / Edge (Windows, macOS, Linux) | yes | yes – *Install app* in the toolbar or address bar |
| Chrome (Android), Samsung Internet | yes | yes – *Install app / Add to home screen* |
| Safari (iOS / iPadOS 16.4+) | yes | *Share → Add to Home Screen* (no install button – Apple offers no API for it) |
| Safari (macOS Sonoma+) | yes | *File → Add to Dock* |
| Firefox (desktop / Android) | yes | Android: *Install*; desktop: no PWA installation (use the browser tab or the desktop file) |

Known platform limits:

- Safari may delete website data (including corrections) of sites not used for 7 days.
  A home-screen app is exempt. Export corrections regularly if you use Safari tabs.
- Each browser and each installed app has its own storage. The desktop file (`file://`) has its
  own corrections too; use *Corrections → Export/Import JSON* to move them.
- The first visit must be online; offline readiness is shown as *Ready offline*.

## 5. Performance

- The six landing pages in the SEO audit are about 6.6–7.6 kB gzipped. The content is visible before JavaScript runs.
- After the [dialog updates](../DEVELOPMENT.md#public-documentation-audit-for-85), the 1.3.0 web entry is 1,267,727 bytes (488,832 gzip).
  The word pair chunk adds 209,259 bytes (132,831 gzip). The service worker
  caches versioned assets so the model works offline.
- Fonts: Vazirmatn 400/700 per Unicode subset (arabic, latin, latin-ext) – the browser only
  loads what a page uses; the Persian page preloads `arabic-400`. No remote fonts or CDNs.
- The converter area reserves its height before the app mounts → no layout shift (CLS 0 measured
  in the earlier local audit). See [network and storage](PRIVACY.md) for website analytics.
- The standalone desktop build is 1,624,805 bytes (725,924 gzip). It inlines the app and WOFF2
  fonts. The [engine performance report](PERFORMANCE.md) includes the before/after editor timings
  and the offline checks. The [SEO audit](SEO-AUDIT.md) records the earlier Lighthouse results.

## 6. Deployment (GitHub Pages)

`.github/workflows/pages.yml` runs `npm ci`, `npm test`, `npm run build` (typecheck + both
modes) and publishes **`dist-web/`**. Setup once: *Settings → Pages → Source: GitHub Actions*
and the custom domain `negar.1irani.com` with *Enforce HTTPS*. With Actions-based deployment
no `CNAME` file is needed. GitHub Pages sets `Cache-Control: max-age=600` on all files; the
service worker makes repeat visits independent of that.

Pages verifies that the published release for the version in `package.json` includes `negar.html`.
If the asset is unavailable, the website deploys with the source-code link and omits the download URL.
After publishing the matching asset, run the Pages workflow again to enable the download.

Optional repository variables (*Settings → Secrets and variables → Actions → Variables*):

| Variable | Effect |
|---|---|
| `NEGAR_GSC_VERIFICATION` | adds `<meta name="google-site-verification">` (only if you do not verify via DNS) |
| `NEGAR_ANALYTICS_SCRIPT` | adds `<script defer src="…">` of a cookieless analytics service |
| `NEGAR_ANALYTICS_DOMAIN` | `data-domain` attribute for that script (Plausible-style) |

The web build includes Google Tag Manager (`GTM-TRKPTBG2`). The variables above add
verification or an optional analytics script. The desktop file contains neither.

## 7. Search Console and measuring success

1. Add a **Domain property** `1irani.com` (DNS TXT record) – or a URL-prefix property
   `https://negar.1irani.com/` with `NEGAR_GSC_VERIFICATION`.
2. *Sitemaps* → submit `https://negar.1irani.com/sitemap.xml`; check that 7 URLs are discovered.
3. *URL inspection* → test `/fa/` and `/en/` live: rendered HTML, canonical = itself,
   no indexing issues.
4. *Performance* report: filter by page (`/fa/`, `/en/` …) and by country/query to follow
   organic queries such as „تبدیل فینگلیش به فارسی“, “finglish to persian”.
5. *Core Web Vitals* report (field data, once there is enough traffic); in the meantime
   https://pagespeed.web.dev/ for `/fa/` and `/en/`.
6. Validate structured data with https://search.google.com/test/rich-results (FAQ rich results
   are only shown by Google for a few authoritative sites; the markup is still valid).
7. Bing Webmaster Tools can import the Search Console property.

The Google Tag Manager container controls which analytics tags run and which events are sent.
Prefill links store text in the URL fragment (`#text=…`), so analytics tags should omit URL
fragments and editor contents. The service worker does not cache or proxy external analytics scripts.

## 8. Testing

Automated (`npm test`, `npm run typecheck`, `npm run build`):

- Engine, sync, storage, keyboard tests (unchanged).
- `src/site/render.test.ts`: per language `lang`/`dir`, title/description length and uniqueness,
  canonical, hreflang set incl. `x-default`, OG locale, one `<h1>` and no skipped heading levels,
  JSON-LD types and FAQ = visible FAQ, no rating data, internal links, sitemap (7 URLs × 7
  alternates), robots.txt, 404 `noindex`, examples come from the engine, HTML escaping.
- The build fails if the generated `sw.js` has a syntax error or unreplaced placeholders.

Manual – web / offline (`npm run build:web && npm run preview` → http://localhost:4173):

1. Open `/fa/` online; wait for *Ready offline* (DevTools → Application → Cache Storage:
   `negar-<version>` with all files).
2. DevTools → Network → *Offline* (or stop the preview server). Reload.
3. Open other language pages (also ones never visited) and `/` – all load.
4. Convert several Finglish texts, edit the Persian output, check that corrections are learned.
5. Copy the text.
6. Switch the language in the app menu – the page changes, text and corrections remain.
7. Close and reopen the browser, still offline – Negar opens.
8. Rebuild with a change, reload online – *Update* appears; click it – new version loads.

Manual – desktop:

1. `npm run build:desktop`, open `dist/index.html` by double-click (no server, offline).
2. Convert, correct, reload – corrections persist (own storage for `file://`).
3. `npm run shortcut` → desktop shortcut **Negar** opens the file in an Edge/Chrome app window.

Search-engine view without JavaScript: `curl -s https://negar.1irani.com/en/` shows the full
content; or DevTools → *Disable JavaScript*.
