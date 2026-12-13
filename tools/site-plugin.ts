import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { SITE_LANGS } from '../src/site/config';
import { renderLangPage, renderPages, renderRootPage, renderRobots, renderSitemap, type PageAssets } from '../src/site/render';
import type { Lang } from '../src/ui/i18n';

interface Options {
  root: string;
  /** Optionale <head>-Ergänzungen aus Umgebungsvariablen (Search Console, Analytics). */
  extraHead?: string;
}

/** Dateien aus public/, die offline gebraucht werden (Bilder für Social Media nicht). */
const PUBLIC_PRECACHE = ['manifest.webmanifest', 'logo.svg', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'];

/** Script-, Modulepreload- und Stylesheet-Tags aus dem von Vite erzeugten index.html. */
function assetTags(html: string): string {
  const tags = html.match(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>|<link rel="(?:modulepreload|stylesheet)"[^>]*>/g);
  if (!tags?.length) throw new Error('site-plugin: keine Asset-Tags im gebauten index.html gefunden');
  return tags.join('\n    ');
}

/**
 * Web-Build (vite build --mode web): erzeugt aus derselben App
 *   /index.html             sprachneutrale Startseite (x-default) mit App im Vollbild
 *   /{fa,en,de,fr,es,it}/   statische Landingpages mit eingebettetem Konverter
 *   /404.html, /sitemap.xml, /robots.txt
 *   /sw.js                  Service Worker mit vollständiger, versionierter Precache-Liste
 * Im Dev-Server werden dieselben Seiten live gerendert (/, /fa/, /en/ …).
 */
export function sitePages(opts: Options): Plugin {
  const publicDir = resolve(opts.root, 'public');
  return {
    name: 'negar-site-pages',
    enforce: 'post',

    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '/').split(/[?#]/)[0];
        const lang = /^\/([a-z]{2})\/?$/.exec(path)?.[1] as Lang | undefined;
        if (path !== '/' && path !== '/index.html' && !(lang && SITE_LANGS.includes(lang))) return next();
        if (lang && !path.endsWith('/')) {
          res.statusCode = 301;
          res.setHeader('Location', `${path}/`);
          return res.end();
        }
        const assets: PageAssets = { head: '<script type="module" src="/src/main.tsx"></script>' };
        const raw = lang ? renderLangPage(lang, assets) : renderRootPage(assets);
        const html = await server.transformIndexHtml(path, raw);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(html);
      });
    },

    generateBundle(_o, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') throw new Error('site-plugin: index.html fehlt im Bundle');
      const font = Object.keys(bundle).find((f) => /vazirmatn-arabic-400-normal[^/]*\.woff2$/.test(f));
      const assets: PageAssets = {
        head: assetTags(String(index.source)),
        extraHead: opts.extraHead,
        fontPreload: font ? `/${font}` : undefined,
        desktopDownloadAvailable: process.env.NEGAR_DESKTOP_RELEASE_AVAILABLE !== 'false',
      };

      const pages = renderPages(assets);
      for (const p of pages) {
        if (p.file === 'index.html') index.source = p.html;
        else this.emitFile({ type: 'asset', fileName: p.file, source: p.html });
      }
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(today) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: renderRobots() });

      // --- Service Worker: Precache-Liste + Version aus dem Inhalt --------------------------
      const hash = createHash('sha256');
      const precache: string[] = [];
      const add = (url: string, content: string | Uint8Array) => {
        precache.push(url);
        hash.update(url).update(content);
      };
      for (const p of pages) {
        if (p.file.endsWith('index.html')) add(`/${p.file.replace(/index\.html$/, '')}`, p.html);
      }
      for (const f of Object.values(bundle)) {
        if (!f.fileName.startsWith('assets/')) continue;
        if (f.type === 'asset' && f.fileName.endsWith('.woff')) continue; // WOFF2 genügt
        add(`/${f.fileName}`, f.type === 'chunk' ? f.code : f.source);
      }
      for (const f of PUBLIC_PRECACHE) {
        const file = resolve(publicDir, f);
        if (!existsSync(file)) throw new Error(`site-plugin: public/${f} fehlt`);
        add(`/${f}`, readFileSync(file));
      }
      const template = readFileSync(resolve(opts.root, 'src/pwa/sw.template.js'), 'utf8');
      hash.update(template); // auch Änderungen am Service Worker selbst ergeben eine neue Version
      const version = hash.digest('hex').slice(0, 12);
      const sw = template
        .replace("const VERSION = '__VERSION__';", () => `const VERSION = ${JSON.stringify(version)};`)
        .replace('const PRECACHE = __PRECACHE__;', () => `const PRECACHE = ${JSON.stringify(precache, null, 2)};`);
      if (sw.includes('= __PRECACHE__') || sw.includes("= '__VERSION__'")) throw new Error('site-plugin: Platzhalter in sw.template.js nicht ersetzt');
      new Function(sw); // Syntaxprüfung: ein defekter Service Worker würde Offline-Nutzung still verhindern
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
  };
}
