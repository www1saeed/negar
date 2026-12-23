import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, vi } from 'vitest';
import { sitePages, siteRenderer } from '../tools/site-plugin';

it('refreshes an edited information page without restarting the dev server', async () => {
  const root = mkdtempSync(join(tmpdir(), 'negar-site-'));
  vi.stubEnv('NEGAR_MINIMAL_MODEL', '0');
  try {
    mkdirSync(join(root, 'tools'));
    mkdirSync(join(root, 'src'));
    const content = join(root, 'src/content.ts');
    writeFileSync(content, "export default 'before edit'");
    writeFileSync(join(root, 'tools/site-runtime.ts'), `
      import title from '../src/content';
      export const hasOfflineLM = false;
      export const loadBenchData = () => ({});
      export const renderInfoPage = () => '<p>' + title + '</p>';
    `);
    const server = await createServer({
      root, configFile: false, plugins: [sitePages({ root })],
      server: { host: '127.0.0.1', port: 0, watch: null },
    });
    try {
      await server.listen();
      const page = async () => (await fetch(new URL('/en/algorithm/', server.resolvedUrls!.local[0]))).text();
      expect(await page()).toContain('before edit');
      writeFileSync(content, "export default 'after edit'");
      server.watcher.emit('change', content);
      expect(await page()).toContain('after edit');
    } finally {
      await server.close();
    }
  } finally {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);

it.each(['1', '0'])('renders the website with the selected application model (%s)', async (mode) => {
  vi.stubEnv('NEGAR_MINIMAL_MODEL', mode);
  // A local research setting must never select the public renderer.
  vi.stubEnv('NEGAR_LOCAL_MODEL', 'invalid');
  try {
    const runtime = await siteRenderer(process.cwd());
    expect(runtime.hasOfflineLM).toBe(mode === '1');
    const data = runtime.loadBenchData(process.cwd());
    const html = runtime.renderInfoPage('en', 'benchmark', { head: '', bench: data });
    expect(html).toContain('Release 1.2.1');
    expect(html).not.toContain('Release 1.2.0');
    expect(html).toContain('672 test items');
    expect(html).toContain('580 original items');
    expect(html).not.toContain('github.com');
    // Check the selected build's row independently of archived releases.
    const current = html.match(/<th scope="row">Negar [^<]+<\/th><td class="num">([^<]+)<\/td>/);
    const correct = mode === '1' ? 650 : 644;
    expect(current?.[1]).toBe((100 * correct / 672).toFixed(2) + '%');
  } finally {
    vi.unstubAllEnvs();
  }
}, 30000);
