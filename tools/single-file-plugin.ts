import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Desktop-Build: bündelt JS und CSS (inkl. Schriften als Base64) direkt in index.html.
 * Ergebnis: dist/index.html läuft per Doppelklick bzw. file:// – ohne Server, ohne Internet,
 * ohne Service Worker.
 *
 * - Favicon wird als data:-URI eingebettet (keine Verweise auf fehlende Dateien).
 * - WOFF-Fallbacks der Schriften werden entfernt: alle Browser mit ES-Modulen können WOFF2,
 *   die Datei wird dadurch deutlich kleiner.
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
          const code = file.code.replace(/<\/script/gi, '<\\/script');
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
