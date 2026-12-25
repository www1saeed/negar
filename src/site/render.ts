/**
 * Static pages for the web build.
 *
 * This renderer runs during builds, development serving and tests.
 * It produces complete HTML with content, metadata, hreflang, and
 * structured data. The page remains readable and indexable without JavaScript.
 * React mounts at #root for the interactive converter.
 */
import { version } from '../../package.json';
import { pinglishToPersian } from '../engine';
import { addLeipzigPairs } from '../engine/leipzigPairsStatic';
import { APP_NAME, APP_NAME_FA, AUTHOR, LANGS, REPO_URL, type Lang } from '../ui/i18n';
import { CONTENT, EXAMPLES, langPath, OG_IMAGE, SITE_LANGS, SITE_URL } from './config';
import { INFO_LANGS, INFO_PAGES, infoLangFor, infoPath } from './info/config';
import { infoTeaser, renderInfoPage } from './info/render';
import type { BenchData } from './info/config';
import { toTop } from './to-top';
import type { SiteContent } from './types';

export interface PageAssets {
  /** Built app script and style tags, or /src/main.tsx on the dev server. */
  head: string;
  /** Optional verification or analytics tags. */
  extraHead?: string;
  /** Path to the preloaded Vazirmatn Arabic 400 WOFF2 font. */
  fontPreload?: string;
  desktopDownloadAvailable?: boolean;
  /** Benchmark results for the benchmark page (computed by the site plugin). */
  bench?: BenchData;
}

export interface Page {
  /** Output path relative to the web root, such as de/index.html. */
  file: string;
  html: string;
}

// Helpers

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Render inline code and bold text, and escape all other text. */
export function inline(s: string): string {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

/** Plain text for meta tags and JSON-LD. */
export const plain = (s: string) => s.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');

export const dirOf = (lang: Lang) => LANGS.find((l) => l.code === lang)!.dir;
const labelOf = (lang: Lang) => LANGS.find((l) => l.code === lang)!.label;
const abs = (path: string) => SITE_URL + path;
const converterSummary = 'Convert Finglish or Pinglish (Persian in Latin letters) to Persian script with Negar. Free, no account required, and works offline after the first visit.';
const desktopDownload = `${REPO_URL}/releases/download/v${version}/negar.html`;
const faqId = (id: string) => `faq-${id}`;

/** Escape less-than signs so JSON-LD cannot close the script element. */
const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** Example table populated by the conversion engine. */
export function exampleRows(): { src: string; fa: string }[] {
  // Match the app once its lazily loaded word pairs are available.
  addLeipzigPairs();
  return EXAMPLES.map((src) => ({ src, fa: pinglishToPersian(src) }));
}

// --- <head> --------------------------------------------------------------------------

export const googleTagManager = `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-TRKPTBG2"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
    </script>`;

function alternates(): string {
  return [
    ...SITE_LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${abs(langPath(l))}">`),
    `<link rel="alternate" hreflang="x-default" href="${abs('/')}">`,
  ].join('\n    ');
}

interface HeadOpts {
  title: string;
  description: string;
  canonical: string;
  ogLocale: string;
  ogLocaleAlt: string[];
  ogImageAlt: string;
  ld: unknown;
  assets: PageAssets;
  preloadFont: boolean;
}

function head(o: HeadOpts): string {
  const img = abs(OG_IMAGE.path);
  return `<meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
    <title>${esc(o.title)}</title>
    <meta name="description" content="${esc(o.description)}">
    <link rel="canonical" href="${o.canonical}">
    <meta name="robots" content="index, follow, max-image-preview:large">
    ${alternates()}
    <meta name="theme-color" content="#16856e">
    <meta name="color-scheme" content="light dark">
    <link rel="icon" href="/logo.svg" type="image/svg+xml">
    <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="apple-mobile-web-app-title" content="${APP_NAME}">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="author" content="${esc(AUTHOR.name)}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${APP_NAME} · ${APP_NAME_FA}">
    <meta property="og:title" content="${esc(o.title)}">
    <meta property="og:description" content="${esc(o.description)}">
    <meta property="og:url" content="${o.canonical}">
    <meta property="og:locale" content="${o.ogLocale}">
    ${o.ogLocaleAlt.map((l) => `<meta property="og:locale:alternate" content="${l}">`).join('\n    ')}
    <meta property="og:image" content="${img}">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="${OG_IMAGE.width}">
    <meta property="og:image:height" content="${OG_IMAGE.height}">
    <meta property="og:image:alt" content="${esc(o.ogImageAlt)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(o.title)}">
    <meta name="twitter:description" content="${esc(o.description)}">
    <meta name="twitter:image" content="${img}">
    <meta name="twitter:image:alt" content="${esc(o.ogImageAlt)}">
    ${o.preloadFont && o.assets.fontPreload ? `<link rel="preload" href="${o.assets.fontPreload}" as="font" type="font/woff2" crossorigin>` : ''}
    ${o.assets.head}
    ${googleTagManager}
    ${o.assets.extraHead ?? ''}
    ${jsonLd(o.ld)}`;
}

// Structured data

const PERSON = { '@type': 'Person', '@id': abs('/#author'), name: AUTHOR.name, url: AUTHOR.url };
const WEBSITE = {
  '@type': 'WebSite',
  '@id': abs('/#website'),
  url: abs('/'),
  name: APP_NAME,
  alternateName: APP_NAME_FA,
  inLanguage: SITE_LANGS,
  publisher: { '@id': PERSON['@id'] },
};

function appLd(url: string, c: SiteContent, downloadUrl?: string) {
  return {
    '@type': 'WebApplication',
    '@id': `${url}#app`,
    name: APP_NAME,
    alternateName: APP_NAME_FA,
    url,
    description: c.description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Windows, macOS, Linux, Android, iOS, iPadOS',
    softwareVersion: version,
    downloadUrl,
    browserRequirements: 'Requires JavaScript. Works offline after the first visit.',
    inLanguage: SITE_LANGS,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    featureList: c.features.items.map((f) => f.title),
    image: abs(OG_IMAGE.path),
    screenshot: abs('/screenshot.png'),
    license: 'https://opensource.org/licenses/MIT',
    author: { '@id': PERSON['@id'] },
  };
}

function langLd(lang: Lang, c: SiteContent, downloadUrl?: string) {
  const url = abs(langPath(lang));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      WEBSITE,
      PERSON,
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: c.title,
        description: c.description,
        inLanguage: lang,
        isPartOf: { '@id': WEBSITE['@id'] },
        about: { '@id': `${url}#app` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: abs(OG_IMAGE.path),
          width: OG_IMAGE.width,
          height: OG_IMAGE.height,
        },
      },
      appLd(url, c, downloadUrl),
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        inLanguage: lang,
        mainEntity: c.faq.items.map((f) => ({
          '@type': 'Question',
          '@id': `${url}#${faqId(f.id)}`,
          name: plain(f.q),
          acceptedAnswer: { '@type': 'Answer', text: plain(f.a) },
        })),
      },
    ],
  };
}

// Page components

function langNav(current: Lang | null, label: string, cls: string): string {
  const links = SITE_LANGS.map((l) => {
    const cur = l === current ? ' aria-current="page"' : '';
    return `<li><a href="${langPath(l)}" hreflang="${l}" lang="${l}"${cur}>${esc(labelOf(l))}</a></li>`;
  }).join('');
  return `<nav class="${cls}" aria-label="${esc(label)}"><ul>${links}</ul></nav>`;
}

/**
 * Language links in a page header. Phones show the current language as a button that opens the
 * list as a native popover, so it needs no script. Wider screens show the links in a row.
 */
export function langMenu(label: string, current: Lang, langs: { code: Lang; label: string; href: string }[]): string {
  const links = langs.map((l) =>
    `<li><a href="${l.href}" hreflang="${l.code}" lang="${l.code}"${l.code === current ? ' aria-current="page"' : ''}>${esc(l.label)}</a></li>`).join('');
  const currentLabel = esc(labelOf(current));
  return `<button type="button" class="langmenu-btn" popovertarget="lang-menu" aria-label="${esc(label)}: ${currentLabel}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/></svg>
          <span>${currentLabel}</span>
        </button>
        <nav class="langmenu" id="lang-menu" popover aria-label="${esc(label)}"><ul>${links}</ul></nav>`;
}

export function brand(href: string, lang: Lang): string {
  const label = lang === 'fa' ? `<span class="fa">${APP_NAME_FA}</span>` : `<span>${APP_NAME}</span>`;
  return `<a class="site-brand" href="${href}"><img src="/logo.svg" width="28" height="28" alt="">${label}</a>`;
}

function examplesTable(c: SiteContent): string {
  const rows = exampleRows()
    .map((r) => `<tr><td dir="ltr" lang="fa-Latn"><code>${esc(r.src)}</code></td><td dir="rtl" lang="fa" class="fa">${esc(r.fa)}</td></tr>`)
    .join('');
  return `<table class="examples"><thead><tr><th scope="col">${esc(c.examples.colIn)}</th><th scope="col">${esc(c.examples.colOut)}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const AVA_NEGAR_URL = 'https://ava.1irani.com';

function avaNegarLink(lang: Lang): string {
  const path = lang === 'fa' ? '/' : lang === 'de' ? '/de/' : '/en/';
  return '<a href="' + AVA_NEGAR_URL + path + '">' + esc(CONTENT[lang].footer.avaNegar) + '</a>';
}

function footer(c: SiteContent, lang: Lang): string {
  return `<footer class="site-foot">
      <div class="wrap">
        ${langNav(lang, c.languages, 'langs langs--foot')}
        <p>
          ${esc(c.footer.madeBy)} <a href="${AUTHOR.url}" rel="author">${esc(AUTHOR.name)}</a> ·
          ${esc(c.footer.license)} ·
          <a href="#tool">${esc(c.footer.top)}</a> · ${avaNegarLink(lang)}
        </p>
      </div>
    </footer>`;
}

// Page rendering

/** Render a localized landing page, such as /fa/ or /en/. */
export function renderLangPage(lang: Lang, assets: PageAssets): string {
  const c = CONTENT[lang];
  const dir = dirOf(lang);
  const canonical = abs(langPath(lang));
  const otherScript = dir === 'rtl' ? 'en' : 'fa';
  const otherDir = dir === 'rtl' ? 'ltr' : 'rtl';
  const downloadUrl = assets.desktopDownloadAvailable === false ? undefined : desktopDownload;
  const h = head({
    title: c.title,
    description: c.description,
    canonical,
    ogLocale: c.ogLocale,
    ogLocaleAlt: SITE_LANGS.filter((l) => l !== lang).map((l) => CONTENT[l].ogLocale),
    ogImageAlt: plain(c.hero.h1),
    ld: langLd(lang, c, downloadUrl),
    assets,
    preloadFont: lang === 'fa',
  });

  return `<!doctype html>
<html lang="${lang}" dir="${dir}" data-page="lang" data-page-lang="${lang}">
  <head>
    ${h}
  </head>
  <body class="site">
    <a class="skip" href="#tool">${esc(c.skipToTool)}</a>
    <header class="site-head">
      <div class="wrap site-head__bar">
        ${brand(langPath(lang), lang)}
        ${langMenu(c.languages, lang, SITE_LANGS.map((l) => ({ code: l, label: labelOf(l), href: langPath(l) })))}
      </div>
    </header>
    <main class="lang-main">
      <div class="wrap hero">
        <h1>${inline(c.hero.h1)}</h1>
        <p class="hero__alt" lang="${otherScript}" dir="${otherDir}">${inline(c.hero.alt)}</p>
        <p class="hero__lead">${inline(c.hero.lead)}</p>
        <ul class="benefits">${c.hero.benefits.map((b) => `<li>${inline(b)}</li>`).join('')}</ul>
        <p class="hero__cta"><a class="cta cta--primary" href="#tool">${esc(c.hero.cta)}</a><a class="cta" href="#offline">${esc(c.hero.ctaOffline)}</a></p>
      </div>
      <section id="tool" class="tool" aria-labelledby="tool-h">
        <h2 id="tool-h" class="sr-only">${esc(c.tool.heading)}</h2>
        <div id="root"><p class="boot">${esc(c.tool.loading)}</p><noscript><p class="boot boot--noscript">${esc(c.tool.noscript)}</p></noscript></div>
      </section>
      <nav class="wrap toc" aria-label="${esc(c.nav.label)}">
        <ul>
          <li><a href="#tool">${esc(c.nav.tool)}</a></li>
          <li><a href="#features">${esc(c.nav.features)}</a></li>
          <li><a href="#offline">${esc(c.nav.offline)}</a></li>
          <li><a href="#privacy">${esc(c.nav.privacy)}</a></li>
          <li><a href="#more">${esc(c.nav.more)}</a></li>
          <li><a href="#faq">${esc(c.nav.faq)}</a></li>
        </ul>
      </nav>
      <section id="examples" class="wrap block" aria-labelledby="examples-h">
        <h2 id="examples-h">${inline(c.examples.h2)}</h2>
        <p>${inline(c.examples.intro)}</p>
        ${examplesTable(c)}
      </section>
      <section id="features" class="wrap block" aria-labelledby="features-h">
        <h2 id="features-h">${inline(c.features.h2)}</h2>
        <p>${inline(c.features.intro)}</p>
        <ul class="cards">
          ${c.features.items.map((f) => `<li><h3>${inline(f.title)}</h3><p>${inline(f.text)}</p></li>`).join('\n          ')}
        </ul>
      </section>
      <section id="offline" class="wrap block block--accent" aria-labelledby="offline-h">
        <h2 id="offline-h">${inline(c.offline.h2)}</h2>
        <p>${inline(c.offline.intro)}</p>
        <h3>${inline(c.offline.stepsHeading)}</h3>
        <ol class="steps">${c.offline.steps.map((s) => `<li>${inline(s)}</li>`).join('')}</ol>
        <h3>${inline(c.offline.platformsHeading)}</h3>
        <ul class="cards cards--platforms">
          ${c.offline.platforms.map((p) => `<li><h4>${inline(p.name)}</h4><p>${inline(p.text)}</p></li>`).join('\n          ')}
        </ul>
        <p class="note">${inline(c.offline.note)} ${downloadUrl ? `<a href="${downloadUrl}">${esc(c.offline.download)}</a>` : ''}</p>
      </section>
      <section id="privacy" class="wrap block" aria-labelledby="privacy-h">
        <h2 id="privacy-h">${inline(c.privacy.h2)}</h2>
        <p>${inline(c.privacy.intro)}</p>
        <ul class="checks">${c.privacy.items.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>
      </section>
      <section id="more" class="wrap block" aria-labelledby="more-h">
        <h2 id="more-h">${inline(c.more.h2)}</h2>
        <p>${inline(c.more.intro)}</p>
        ${infoTeaser(infoLangFor(lang))}
      </section>
      <section id="faq" class="wrap block" aria-labelledby="faq-h">
        <h2 id="faq-h">${inline(c.faq.h2)}</h2>
        <div class="faq">
          ${c.faq.items.map((f) => `<div class="faq__item" id="${esc(faqId(f.id))}"><h3>${inline(f.q)}</h3><p>${inline(f.a)}</p></div>`).join('\n          ')}
        </div>
      </section>
    </main>
    ${footer(c, lang)}
    ${toTop(lang)}
  </body>
</html>
`;
}

/** Render the language-neutral home page and its locale links (x-default). */
export function renderRootPage(assets: PageAssets): string {
  const en = CONTENT.en;
  const fa = CONTENT.fa;
  const title = `${APP_NAME} · ${APP_NAME_FA} – Finglish to Persian Converter (Offline)`;
  const description = converterSummary;
  const url = abs('/');
  const downloadUrl = assets.desktopDownloadAvailable === false ? undefined : desktopDownload;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [WEBSITE, PERSON, appLd(url, { ...en, description }, downloadUrl)],
  };
  const h = head({
    title,
    description,
    canonical: url,
    ogLocale: en.ogLocale,
    ogLocaleAlt: SITE_LANGS.filter((l) => l !== 'en').map((l) => CONTENT[l].ogLocale),
    ogImageAlt: plain(en.hero.h1),
    ld,
    assets,
    preloadFont: true,
  });
  const cards = SITE_LANGS.map((l) => {
    const c = CONTENT[l];
    return `<li lang="${l}" dir="${dirOf(l)}"><h3><a href="${langPath(l)}" hreflang="${l}">${esc(c.hub.name)}</a></h3><p>${inline(c.hub.text)}</p></li>`;
  }).join('\n          ');

  return `<!doctype html>
<html lang="en" dir="ltr" data-page="root">
  <head>
    ${h}
  </head>
  <body class="root">
    <div id="root">
      <div class="boot boot--root">
        <h1>${APP_NAME} · <span lang="fa">${APP_NAME_FA}</span> – Finglish → Persian</h1>
        <p>${inline(en.hero.lead)}</p>
        <p lang="fa" dir="rtl">${inline(fa.hero.lead)}</p>
        <p>${esc(en.tool.loading)}</p>
        <noscript><p>${esc(en.tool.noscript)}</p></noscript>
      </div>
    </div>
    <section class="hub" aria-labelledby="hub-h">
      <div class="wrap">
        <h2 id="hub-h">Negar in your language · <span lang="fa" dir="rtl">نگار به زبان شما</span></h2>
        <ul class="cards cards--hub">
          ${cards}
        </ul>
        <p class="hub__foot">
          Developed by <a href="${AUTHOR.url}" rel="author">${esc(AUTHOR.name)}</a> ·
          Open source (MIT) · ${avaNegarLink('en')} · <span lang="fa" dir="rtl">${avaNegarLink('fa')}</span>
        </p>
      </div>
    </section>
    ${toTop('en')}
  </body>
</html>
`;
}

/** Render the GitHub Pages fallback for unknown routes with noindex. */
export function render404(assets: Pick<PageAssets, 'head'>): string {
  const links = SITE_LANGS.map((l) => `<li><a href="${langPath(l)}" hreflang="${l}" lang="${l}">${esc(CONTENT[l].hub.cta)}</a></li>`).join('');
  return `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
    <title>Page not found · ${APP_NAME}</title>
    <meta name="robots" content="noindex">
    <link rel="icon" href="/logo.svg" type="image/svg+xml">
    ${googleTagManager}
    ${assets.head}
  </head>
  <body class="site">
    <main class="wrap block notfound">
      ${brand('/', 'en')}
      <h1>Page not found · <span lang="fa" dir="rtl">صفحه پیدا نشد</span></h1>
      <p><a class="cta cta--primary" href="/">${APP_NAME} · ${APP_NAME_FA}</a></p>
      <ul class="notfound__langs">${links}</ul>
    </main>
  </body>
</html>
`;
}

export const stylesheetsOnly = (head: string) =>
  (head.match(/<link rel="stylesheet"[^>]*>/g) ?? []).join('\n    ');

export function renderPages(assets: PageAssets): Page[] {
  return [
    { file: 'index.html', html: renderRootPage(assets) },
    ...SITE_LANGS.map((l) => ({ file: `${l}/index.html`, html: renderLangPage(l, assets) })),
    ...INFO_LANGS.flatMap((l) => INFO_PAGES.map((p) => ({ file: `${l}/${p}/index.html`, html: renderInfoPage(l, p, assets) }))),
    // The 404 page loads styles and has no app root.
    { file: '404.html', html: render404({ head: stylesheetsOnly(assets.head) }) },
  ];
}

// --- Crawler and discovery files ---------------------------------------------------------

/** Omit lastmod because build dates do not track significant edits to individual pages. */
export function renderSitemap(): string {
  const alt = [
    ...SITE_LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(langPath(l))}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${abs('/')}"/>`,
  ].join('\n');
  const url = (path: string, priority: string) =>
    `  <url>\n    <loc>${abs(path)}</loc>\n    <priority>${priority}</priority>\n${alt}\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[url('/', '1.0'), ...SITE_LANGS.map((l) => url(langPath(l), l === 'fa' || l === 'en' ? '0.9' : '0.8')), ...infoUrls()].join('\n')}
</urlset>
`;
}

/** Sitemap entries of the information pages, with their fa / en / de alternates. */
function infoUrls(): string[] {
  return INFO_PAGES.flatMap((p) => {
    const alt = [
      ...INFO_LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(infoPath(l, p))}"/>`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(infoPath('en', p))}"/>`,
    ].join('\n');
    return INFO_LANGS.map((l) => `  <url>\n    <loc>${abs(infoPath(l, p))}</loc>\n    <priority>0.7</priority>\n${alt}\n  </url>`);
  });
}

export function renderRobots(): string {
  return `# Negar – ${SITE_URL}
User-agent: *
Allow: /

Sitemap: ${abs('/sitemap.xml')}
`;
}

export function renderLlms(): string {
  const converters = SITE_LANGS.map((lang) => {
    const { name, text } = CONTENT[lang].hub;
    return `- [${name} (\`${lang}\`)](${abs(langPath(lang))}): ${plain(text)}`;
  });
  const docs = INFO_LANGS.flatMap((lang) => [
    `- [Conversion algorithm (${lang})](${abs(infoPath(lang, 'algorithm'))})`,
    `- [Browser extension (${lang})](${abs(infoPath(lang, 'extension'))})`,
    `- [Benchmarks (${lang})](${abs(infoPath(lang, 'benchmark'))})`,
  ]);
  return `# ${APP_NAME} (${APP_NAME_FA})

> ${converterSummary}

Negar transliterates Latin-script Persian into Persian script. The conversion and learned corrections stay in the browser.

## Web converter by interface language

${converters.join('\n')}

## Documentation

${docs.join('\n')}
`;
}
