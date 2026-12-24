import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { normalizePath, runnerImport, type Plugin } from 'vite';
import { SITE_LANGS } from '../src/site/config';
import { INFO_LANGS, INFO_PAGES, isInfoLang, isInfoPage } from '../src/site/info/config';
import type { PageAssets } from '../src/site/render';
import { minimalBuild } from './minimal-model';
import type { Lang } from '../src/ui/i18n';

interface Options {
  root: string;
  /** Optional deployment head tags, such as verification and analytics. */
  extraHead?: string;
}

/** Local public assets required offline. */
const PUBLIC_PRECACHE = ['manifest.webmanifest', 'logo.svg', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'];

/** Extract script, module preload and stylesheet tags from Vite's output. */
function assetTags(html: string): string {
  const tags = html.match(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>|<link rel="(?:modulepreload|stylesheet)"[^>]*>/g);
  if (!tags?.length) throw new Error('site-plugin: keine Asset-Tags im gebauten index.html gefunden');
  return tags.join('\n    ');
}

export async function siteRenderer(root: string) {
  const model = minimalBuild(root);
  const { module } = await runnerImport<typeof import('./site-runtime')>(resolve(root, 'tools/site-runtime.ts'), {
    root, configFile: false, ...model,
  });
  if (module.hasOfflineLM !== Boolean(model)) throw new Error('Site renderer model mismatch');
  return module;
}

/**
 * Web mode emits the following from the shared app source:
 *   /index.html             language-neutral home page with the full app
 *   /{fa,en,de,fr,es,it}/   localized static pages with the embedded converter
 *   /{fa,en,de}/{algorithm,extension,benchmark}/  information pages
 *   /404.html, /sitemap.xml, /robots.txt, /llms.txt
 *   /sw.js                  service worker with a versioned precache list
 * The dev server renders the same routes on request.
 */
export function sitePages(opts: Options): Plugin {
  const publicDir = resolve(opts.root, 'public');
  return {
    name: 'negar-site-pages',
    enforce: 'post',

    configureServer(server) {
      let runtime: ReturnType<typeof siteRenderer> | undefined;
      // runnerImport has its own module graph outside the dev server's HMR cache.
      const invalidate = (file: string) => {
        const path = normalizePath(relative(opts.root, file));
        if (path === 'package.json' || /^(src|tools|bench\/data|bench\/results)\//.test(path) || /^bench\/[^/]+\.ts$/.test(path)) {
          runtime = undefined;
        }
      };
      server.watcher.on('change', invalidate).on('add', invalidate).on('unlink', invalidate);
      const load = () => runtime ??= siteRenderer(opts.root);
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '/').split(/[?#]/)[0];
        if (path === '/llms.txt') {
          const { renderLlms } = await load();
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          return res.end(renderLlms());
        }
        const info = /^\/([a-z]{2})\/([a-z]+)\/?$/.exec(path);
        if (info && isInfoLang(info[1]) && isInfoPage(info[2])) {
          if (!path.endsWith('/')) {
            res.statusCode = 301;
            res.setHeader('Location', `${path}/`);
            return res.end();
          }
          const { renderInfoPage, loadBenchData } = await load();
          const raw = renderInfoPage(info[1], info[2], { head: '', bench: loadBenchData(opts.root) });
          const html = await server.transformIndexHtml(path, raw);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          return res.end(html);
        }
        const lang = /^\/([a-z]{2})\/?$/.exec(path)?.[1] as Lang | undefined;
        if (path !== '/' && path !== '/index.html' && !(lang && SITE_LANGS.includes(lang))) return next();
        if (lang && !path.endsWith('/')) {
          res.statusCode = 301;
          res.setHeader('Location', `${path}/`);
          return res.end();
        }
        const assets: PageAssets = { head: '<script type="module" src="/src/main.tsx"></script>' };
        const { renderLangPage, renderRootPage } = await load();
        const raw = lang ? renderLangPage(lang, assets) : renderRootPage(assets);
        const html = await server.transformIndexHtml(path, raw);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(html);
      });
    },

    async generateBundle(_o, bundle) {
      const { renderPages, renderSitemap, renderRobots, renderLlms, loadBenchData } = await siteRenderer(opts.root);
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') throw new Error('site-plugin: index.html fehlt im Bundle');
      const font = Object.keys(bundle).find((f) => /vazirmatn-arabic-400-normal[^/]*\.woff2$/.test(f));
      const assets: PageAssets = {
        head: assetTags(String(index.source)),
        extraHead: opts.extraHead,
        fontPreload: font ? `/${font}` : undefined,
        desktopDownloadAvailable: process.env.NEGAR_DESKTOP_RELEASE_AVAILABLE !== 'false',
        bench: loadBenchData(opts.root),
      };

      const pages = renderPages(assets);
      for (const p of pages) {
        if (p.file === 'index.html') index.source = p.html;
        else this.emitFile({ type: 'asset', fileName: p.file, source: p.html });
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap() });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: renderRobots() });
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: renderLlms() });

      // Version the service worker and its precache by content.
      const hash = createHash('sha256');
      const precache: string[] = [];
      const add = (url: string, content: string | Uint8Array) => {
        precache.push(url);
        hash.update(url).update(content);
      };
      // Info pages are cached on first visit, not installed: the converter does not need them
      // offline, and they would add about 185 kB gzip to every first visit. They still count
      // towards the version, so a changed page gets a fresh cache.
      const infoRoutes = new Set(INFO_LANGS.flatMap((l) => INFO_PAGES.map((p) => `/${l}/${p}/`)));
      const runtimePages: string[] = [];
      for (const p of pages) {
        if (!p.file.endsWith('index.html')) continue;
        const route = `/${p.file.replace(/index\.html$/, '')}`;
        if (infoRoutes.has(route)) {
          runtimePages.push(route);
          hash.update(route).update(p.html);
        } else add(route, p.html);
      }
      if (runtimePages.length !== infoRoutes.size) throw new Error('site-plugin: Infoseiten fehlen in der Ausgabe');
      for (const f of Object.values(bundle)) {
        if (!f.fileName.startsWith('assets/')) continue;
        if (f.type === 'asset' && f.fileName.endsWith('.woff')) continue; // WOFF2 is sufficient for offline use.
        add(`/${f.fileName}`, f.type === 'chunk' ? f.code : f.source);
      }
      for (const f of PUBLIC_PRECACHE) {
        const file = resolve(publicDir, f);
        if (!existsSync(file)) throw new Error(`site-plugin: public/${f} fehlt`);
        add(`/${f}`, readFileSync(file));
      }
      const template = readFileSync(resolve(opts.root, 'src/pwa/sw.template.js'), 'utf8');
      hash.update(template); // Worker changes also get a new cache version.
      const version = hash.digest('hex').slice(0, 12);
      const sw = template
        .replace("const VERSION = '__VERSION__';", () => `const VERSION = ${JSON.stringify(version)};`)
        .replace('const PRECACHE = __PRECACHE__;', () => `const PRECACHE = ${JSON.stringify(precache, null, 2)};`)
        .replace('new Set(__RUNTIME_PAGES__)', () => `new Set(${JSON.stringify(runtimePages)})`);
      if (sw.includes('= __PRECACHE__') || sw.includes('Set(__RUNTIME_PAGES__)') || sw.includes("= '__VERSION__'")) throw new Error('site-plugin: Platzhalter in sw.template.js nicht ersetzt');
      new Function(sw); // Fail the build on invalid worker syntax.
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
  };
}
