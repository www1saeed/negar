import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Bündelt JS und CSS (inkl. Schriften als Base64) direkt in index.html.
 * Ergebnis: dist/index.html läuft per Doppelklick bzw. file:// – ohne Server.
 */
function singleFile(): Plugin {
  return {
    name: 'single-file',
    apply: 'build',
    enforce: 'post',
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
          source = source.replace(re, () => `<style>${String(file.source)}</style>`);
          delete bundle[name];
        }
      }
      html.source = source;
    },
  };
}

// base './' → der Build läuft aus jedem Ordner, auch ohne Server.
export default defineConfig({
  base: './',
  plugins: [react(), singleFile()],
  server: { port: 5173 },
  build: {
    assetsInlineLimit: 100_000_000, // Schriften als Base64 einbetten
    cssCodeSplit: false,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
