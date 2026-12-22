import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { singleFile } from './tools/single-file-plugin';
import { sitePages } from './tools/site-plugin';
import { localModelAlias } from './bench/model';
import { minimalBuild, minimalNotice } from './tools/minimal-model';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * Carry the project, data and font notices in both builds. Include them in the chunk hash
 * before the desktop plugin inlines the entry chunk.
 */
function licenseBanner(minimal: boolean): Plugin {
  const notices = ['LICENSE', 'licenses/hazm.txt', 'licenses/common-voice.txt',
    'licenses/leipzig-corpora.txt', 'licenses/colloquial.txt', 'licenses/vazirmatn.txt',
    ...(minimal ? [minimalNotice] : [])]
    .map((file) => readFileSync(root + file, 'utf8').replace(/\*\//g, '* /').trimEnd());
  const banner = `/*!\n${notices.join('\n\n')}\n*/\n`;
  return {
    name: 'negar-license-banner',
    apply: 'build',
    enforce: 'post',
    augmentChunkHash() {
      return banner;
    },
    generateBundle(_opts, bundle) {
      for (const file of Object.values(bundle)) if (file.type === 'chunk') file.code = banner + file.code;
    },
  };
}

/** Optional web page head tags supplied by deployment variables. */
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
 * The default build produces dist/index.html with inline JavaScript, CSS, and fonts
 * for file://. Web mode produces dist-web/ with localized static pages, shared
 * content-hashed assets, a service worker, and a sitemap for GitHub Pages.
 */
export default defineConfig(({ mode, command }) => {
  const web = mode === 'web';
  // The dev server renders the same routes as the web build.
  const site = web || command === 'serve';
  const model = command === 'serve' && process.env.VITEST ? undefined : minimalBuild(root);
  return {
    ...model,
    base: site ? '/' : './',
    publicDir: site ? 'public' : false,
    plugins: [
      react(),
      licenseBanner(Boolean(model)),
      ...(site ? [sitePages({ root, extraHead: web ? extraHead() : '' })] : []),
      ...(web ? [] : [singleFile(`${root}public/logo.svg`)]),
    ],
    server: { port: 5173 },
    build: web
      ? { outDir: 'dist-web', emptyOutDir: true }
      : {
          outDir: 'dist',
          emptyOutDir: true,
          assetsInlineLimit: 100_000_000, // Inline the fonts as base64.
          cssCodeSplit: false,
          // One file for file://: inline the lazily loaded word pairs as well.
          rolldownOptions: { output: { codeSplitting: false } },
        },
    test: {
      alias: process.env.VITEST ? localModelAlias(root) : [],
      include: ['src/**/*.test.ts', 'packages/*/src/**/*.test.ts', 'bench/**/*.test.ts', 'extension/**/*.test.ts'],
      environment: 'node',
      coverage: {
        include: ['src/engine/**/*.ts', 'src/storage/correctionsStore.ts'],
        exclude: ['**/*.test.ts', '**/*Data.ts'],
        reporter: ['text', 'html'],
      },
    },
  };
});
