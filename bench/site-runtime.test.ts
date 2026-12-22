import { expect, it, vi } from 'vitest';
import { siteRenderer } from '../tools/site-plugin';

it.each(['1', '0'])('renders the website with the selected application model (%s)', async (mode) => {
  vi.stubEnv('NEGAR_MINIMAL_MODEL', mode);
  // A local research setting must never select the public renderer.
  vi.stubEnv('NEGAR_LOCAL_MODEL', 'invalid');
  try {
    const runtime = await siteRenderer(process.cwd());
    expect(runtime.hasOfflineLM).toBe(mode === '1');
    const data = runtime.loadBenchData(process.cwd());
    const html = runtime.renderInfoPage('en', 'benchmark', { head: '', bench: data });
    expect(html).toContain(mode === '1' ? '95.2%' : '95.1%');
  } finally {
    vi.unstubAllEnvs();
  }
}, 30000);
