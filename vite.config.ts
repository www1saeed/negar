import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { singleFile } from './tools/single-file-plugin';
import { sitePages } from './tools/site-plugin';

const root = fileURLToPath(new URL('.', import.meta.url));

/** Optionale <head>-Ergänzungen der Web-Version – nur gesetzt, wenn die Variablen existieren. */
function extraHead(): string {
  const e = process.env;
  const tags: string[] = [];
  if (e.NEGAR_GSC_VERIFICATION)
    tags.push(`<meta name="google-site-verification" content="${e.NEGAR_GSC_VERIFICATION.replace(/"/g, '')}">`);
  if (e.NEGAR_ANALYTICS_SCRIPT) {
    const domain = e.NEGAR_ANALYTICS_DOMAIN ? ` data-domain="${e.NEGAR_ANALYTICS_DOMAIN.replace(/"/g, '')}"` : '';
    tags.push(`<script defer${domain} src="${e.NEGAR_ANALYTICS_SCRIPT.replace(/"/g, '')}"></script>`);
  }
  return tags.join('\n    ');
}

/**
 * Zwei Betriebsarten aus demselben Quellcode:
 *
 * - Desktop (`vite build`, Standard): dist/index.html – EINE Datei mit eingebettetem JS, CSS
 *   und Schriften. Läuft per Doppelklick (file://), ohne Server, ohne Service Worker.
 * - Web (`vite build --mode web`): dist-web/ – statische, mehrsprachige Landingpages,
 *   gemeinsame gehashte Assets, Service Worker, Sitemap. Wird auf GitHub Pages veröffentlicht.
 */
export default defineConfig(({ mode, command }) => {
  const web = mode === 'web';
  /** Dev-Server: rendert dieselben Seiten wie der Web-Build (/, /fa/, /en/ …). */
  const site = web || command === 'serve';
  return {
    base: site ? '/' : './',
    publicDir: site ? 'public' : false,
    plugins: [
      react(),
      ...(site ? [sitePages({ root, extraHead: web ? extraHead() : '' })] : []),
      ...(web ? [] : [singleFile(`${root}public/logo.svg`)]),
    ],
    server: { port: 5173 },
    build: web
      ? { outDir: 'dist-web', emptyOutDir: true }
      : {
          outDir: 'dist',
          emptyOutDir: true,
          assetsInlineLimit: 100_000_000, // Schriften als Base64 einbetten
          cssCodeSplit: false,
        },
    test: {
      include: ['src/**/*.test.ts'],
      environment: 'node',
    },
  };
});
