import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Inline JavaScript, CSS and base64 fonts in the standalone HTML.
 * The result opens via file:// without a server or a service worker.
 * All assets needed by the app are embedded.
 *
 * Embed the favicon as a data URI.
 * Keep WOFF2 and omit larger WOFF fallbacks because module-capable browsers
 * already support WOFF2.
 *
 * Dynamic imports are inlined, so no chunk is left to preload. Vite resolves its preload markers
 * only next to a remaining import(); replace the leftovers with "no dependencies".
 */
export function singleFile(faviconPath: string): Plugin {
  return {
    name: 'negar-single-file',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      const svg = readFileSync(faviconPath, 'utf8');
      const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      return html.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="${uri}" />`);
    },
    generateBundle(_opts, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName === 'index.html');
      if (!html || html.type !== 'asset') return;
      let source = String(html.source);
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === 'chunk' && file.isEntry) {
          const re = new RegExp(`<script[^>]*src="[^"]*${file.fileName}"[^>]*></script>`);
          const code = file.code.replace(/__VITE_PRELOAD__[\da-f]{32}/g, 'void 0').replace(/<\/script/gi, '<\\/script');
          source = source.replace(re, () => `<script type="module">${code}</script>`);
          delete bundle[name];
        } else if (file.type === 'asset' && file.fileName.endsWith('.css')) {
          const re = new RegExp(`<link[^>]*href="[^"]*${file.fileName}"[^>]*>`);
          const css = String(file.source).replace(/,\s*url\(["']?data:font\/woff;base64,[^)]+\)\s*format\(["']woff["']\)/g, '');
          source = source.replace(re, () => `<style>${css}</style>`);
          delete bundle[name];
        }
      }
      html.source = source;
    },
  };
}
