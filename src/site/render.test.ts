import { describe, expect, it } from 'vitest';
import { version } from '../../package.json';
import { LANGS, REPO_URL } from '../ui/i18n';
import { CONTENT, SITE_LANGS, SITE_URL } from './config';
import { INFO_LANGS, INFO_PAGES } from './info/config';
import { exampleRows, inline, renderLangPage, renderLlms, renderPages, renderRobots, renderRootPage, renderSitemap } from './render';

const assets = { head: '<script type="module" src="/assets/app.js"></script>', fontPreload: '/assets/font.woff2' };

const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const all = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);
const ld = (html: string) => JSON.parse(attr(html, /<script type="application\/ld\+json">(.*?)<\/script>/s)!);

describe('Sprach-Landingpages', () => {
  for (const lang of SITE_LANGS) {
    const html = renderLangPage(lang, assets);
    const c = CONTENT[lang];
    const dir = LANGS.find((l) => l.code === lang)!.dir;

    it(`${lang}: lang, dir, Titel und Description`, () => {
      expect(html).toContain(`<html lang="${lang}" dir="${dir}" data-page="lang" data-page-lang="${lang}">`);
      const title = attr(html, /<title>(.*?)<\/title>/)!;
      expect(title.length).toBeGreaterThan(20);
      expect(title.length).toBeLessThanOrEqual(70);
      const desc = attr(html, /<meta name="description" content="(.*?)">/)!;
      expect(desc.length).toBeGreaterThanOrEqual(100);
      expect(desc.length).toBeLessThanOrEqual(175);
      expect(html).not.toMatch(/undefined|\[object Object\]/);
    });

    it(`${lang}: canonical, hreflang (alle Sprachen + x-default), robots`, () => {
      expect(attr(html, /<link rel="canonical" href="(.*?)">/)).toBe(`${SITE_URL}/${lang}/`);
      const alts = all(html, /<link rel="alternate" hreflang="(.*?)" href=/g);
      expect(alts).toEqual([...SITE_LANGS, 'x-default']);
      expect(html).toContain('<link rel="alternate" hreflang="x-default" href="https://negar.1irani.com/">');
      expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large">');
      expect(attr(html, /<meta property="og:url" content="(.*?)">/)).toBe(`${SITE_URL}/${lang}/`);
      expect(attr(html, /<meta property="og:locale" content="(.*?)">/)).toBe(c.ogLocale);
    });

    it(`${lang}: genau eine h1 und keine übersprungenen Überschriftenebenen`, () => {
      const levels = all(html, /<h([1-6])[\s>]/g).map(Number);
      expect(levels.filter((l) => l === 1)).toHaveLength(1);
      expect(levels[0]).toBe(1);
      for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    });

    it(`${lang}: strukturierte Daten passen zu sichtbaren Inhalten`, () => {
      const graph = ld(html)['@graph'] as { '@type': string; [k: string]: unknown }[];
      const types = graph.map((g) => g['@type']);
      expect(types).toEqual(['WebSite', 'Person', 'WebPage', 'WebApplication', 'FAQPage']);
      const faq = graph.find((g) => g['@type'] === 'FAQPage') as unknown as {
        mainEntity: { '@id': string; name: string }[];
      };
      const faqSection = html.slice(html.indexOf('<section id="faq"'), html.indexOf('</section>', html.indexOf('<section id="faq"')));
      const visible = all(faqSection, /<h3>(.*?)<\/h3>/g);
      expect(faq.mainEntity.map((q) => inline(q.name))).toEqual(visible);
      const anchors = all(faqSection, /class="faq__item" id="(.*?)"/g);
      expect(new Set(anchors).size).toBe(visible.length);
      expect(anchors).toEqual(c.faq.items.map(({ id }) => `faq-${id}`));
      expect(anchors).toContain('faq-zwnj');
      expect(faq.mainEntity.map((q) => q['@id'])).toEqual(anchors.map((id) => `${SITE_URL}/${lang}/#${id}`));
      const app = graph.find((g) => g['@type'] === 'WebApplication')!;
      expect(app.isAccessibleForFree).toBe(true);
      expect(app.softwareVersion).toBe(version);
      expect(app.downloadUrl).toBe(`${REPO_URL}/releases/download/v${version}/negar.html`);
      expect(html).toContain(`<a href="${app.downloadUrl}">${c.offline.download}</a>`);
      expect(JSON.stringify(graph)).not.toMatch(/aggregateRating|ratingValue|review/i);
    });

    it(`${lang}: includes only the desktop asset among GitHub links`, () => {
      const links = all(html, /href="(https:\/\/github\.com[^"]+)"/g);
      expect(links.length).toBeGreaterThan(0);
      expect(new Set(links)).toEqual(new Set([`${REPO_URL}/releases/download/v${version}/negar.html`]));
      expect(renderLangPage(lang, { ...assets, desktopDownloadAvailable: false })).not.toContain('github.com');
    });

    it(`${lang}: Werkzeug, Inhalte und interne Links vorhanden`, () => {
      expect(html).toContain('<div id="root">');
      expect(html).toContain('<noscript>');
      for (const id of ['tool', 'examples', 'features', 'offline', 'privacy', 'faq']) expect(html).toContain(`id="${id}"`);
      for (const l of SITE_LANGS) expect(html).toContain(`href="/${l}/" hreflang="${l}"`);
      expect(html).toContain('aria-current="page"');
      const brand = attr(html, /<a class="site-brand"[^>]+>(.*?)<\/a>/);
      expect(brand?.replace(/<[^>]+>/g, '')).toBe(lang === 'fa' ? 'نگار' : 'Negar');
      expect(html.match(/<a [^>]*href="#tool"/g)!.length).toBeGreaterThanOrEqual(2);
    });
  }

  it('alle Sprachen sind vollständig übersetzt (gleiche Struktur wie Englisch)', () => {
    const en = CONTENT.en;
    for (const lang of SITE_LANGS) {
      const c = CONTENT[lang];
      expect(c.lang).toBe(lang);
      expect(c.hero.benefits).toHaveLength(en.hero.benefits.length);
      expect(c.features.items).toHaveLength(en.features.items.length);
      expect(c.offline.steps).toHaveLength(en.offline.steps.length);
      expect(c.offline.platforms).toHaveLength(en.offline.platforms.length);
      expect(c.privacy.items).toHaveLength(en.privacy.items.length);
      const ids = c.faq.items.map(({ id }) => id);
      expect(ids.every(id => /^[a-z]+(?:-[a-z]+)*$/.test(id))).toBe(true);
      expect([...ids].sort()).toEqual(en.faq.items.map(({ id }) => id).sort());
    }
  });

  it('keine doppelten Titel oder Descriptions zwischen den Sprachen', () => {
    const titles = SITE_LANGS.map((l) => CONTENT[l].title);
    const descs = SITE_LANGS.map((l) => CONTENT[l].description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descs).size).toBe(descs.length);
  });

  it('persische Schriftart wird nur auf der persischen Seite vorgeladen', () => {
    expect(renderLangPage('fa', assets)).toContain('rel="preload" href="/assets/font.woff2"');
    expect(renderLangPage('en', assets)).not.toContain('rel="preload"');
  });
});

describe('Startseite, 404, Sitemap, robots.txt', () => {
  it('omits the download URL when the matching release asset is unavailable', () => {
    const unavailable = { ...assets, desktopDownloadAvailable: false };
    for (const html of [renderRootPage(unavailable), renderLangPage('en', unavailable)]) {
      const app = ld(html)['@graph'].find((node: { '@type': string }) => node['@type'] === 'WebApplication');
      expect(app.softwareVersion).toBe(version);
      expect(app).not.toHaveProperty('downloadUrl');
      expect(html).not.toContain('/negar.html');
    }
  });

  it('Startseite ist x-default mit eigener Canonical und Links zu allen Sprachen', () => {
    const html = renderRootPage(assets);
    expect(attr(html, /<link rel="canonical" href="(.*?)">/)).toBe(`${SITE_URL}/`);
    expect(html).toContain('data-page="root"');
    expect(html).not.toContain('data-page-lang');
    for (const l of SITE_LANGS) expect(html).toContain(`href="/${l}/" hreflang="${l}"`);
    expect(all(html, /<h([1-6])[\s>]/g).filter((l) => l === '1')).toHaveLength(1);
  });

  it('404 ist noindex und lädt die App nicht', () => {
    const page = renderPages({ ...assets, head: assets.head + '\n<link rel="stylesheet" href="/assets/a.css">' }).find((p) => p.file === '404.html')!;
    expect(page.html).toContain('<meta name="robots" content="noindex">');
    expect(page.html).toContain('href="/assets/a.css"');
    expect(page.html).not.toContain('app.js');
  });

  it('renderPages liefert Startseite, sechs Sprachen, Infoseiten und 404', () => {
    expect(renderPages(assets).map((p) => p.file)).toEqual([
      'index.html',
      ...SITE_LANGS.map((l) => `${l}/index.html`),
      ...INFO_LANGS.flatMap((l) => INFO_PAGES.map((p) => `${l}/${p}/index.html`)),
      '404.html',
    ]);
  });

  it('Sitemap enthält alle Seiten mit hreflang-Alternativen', () => {
    const xml = renderSitemap();
    expect(all(xml, /<loc>(.*?)<\/loc>/g)).toEqual([
      `${SITE_URL}/`,
      ...SITE_LANGS.map((l) => `${SITE_URL}/${l}/`),
      ...INFO_PAGES.flatMap((p) => INFO_LANGS.map((l) => `${SITE_URL}/${l}/${p}/`)),
    ]);
    // 7 landing URLs × 7 alternates, each information URL × 4 alternates (fa, en, de, x-default).
    expect(xml.match(/<xhtml:link /g)).toHaveLength(7 * 7 + INFO_LANGS.length * INFO_PAGES.length * (INFO_LANGS.length + 1));
    expect(xml).not.toContain('<lastmod>');
  });

  it('llms.txt names Negar and links directly to the converter in each locale', () => {
    const txt = renderLlms();
    expect(txt).toMatch(/^# Negar \(نگار\)\n\n> Convert Finglish or Pinglish/);
    const converterLinks = txt.split('## Documentation')[0];
    expect(all(converterLinks, /\]\((https:\/\/[^)]+)\)/g)).toEqual(SITE_LANGS.map((lang) => `${SITE_URL}/${lang}/`));
    const pageUrls = renderPages(assets).map((page) => `${SITE_URL}/${page.file.replace(/index\.html$/, '')}`);
    for (const link of all(txt, /\]\((https:\/\/[^)]+)\)/g)) expect(pageUrls).toContain(link);
  });

  it('robots.txt erlaubt alles und nennt die Sitemap', () => {
    const txt = renderRobots();
    expect(txt).toContain('Allow: /');
    expect(txt).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
    expect(txt).not.toMatch(/Disallow: \/\s/);
  });
});

describe('Beispiele und Inline-Markup', () => {
  it('Beispiele kommen aus der echten Engine', () => {
    const rows = exampleRows();
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect(rows.find((r) => r.src === 'salam, chetori?')?.fa).toBe('سلام، چطوری؟');
    for (const r of rows) expect(r.fa).toMatch(/[؀-ۿ]/);
  });

  it('inline() escaped HTML und kennt nur `code` und **fett**', () => {
    expect(inline('a <b> & `x<y>` **z**')).toBe('a &lt;b&gt; &amp; <code dir="ltr">x&lt;y&gt;</code> <strong>z</strong>');
  });
});

it('puts one back-to-top button on every page with content', () => {
  for (const { file, html } of renderPages(assets)) {
    if (!file.endsWith('.html')) continue;
    expect(html.split('class="to-top"').length - 1, file).toBe(file === '404.html' ? 0 : 1);
  }
});
