import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';

const valid = 'synthetic local asset';
const url = '/' + createHash('sha256').update(valid).digest('hex') + '.bin';

function setup(cached: string | undefined, downloaded: string) {
  const cache = {
    match: vi.fn(async () => cached === undefined ? undefined : new Response(cached)),
    put: vi.fn(),
    delete: vi.fn(),
  };
  vi.stubGlobal('MODEL_URL', url);
  vi.stubGlobal('CACHE_MODEL', true);
  vi.stubGlobal('caches', { open: async () => cache });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(downloaded)));
  return cache;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('rejects a corrupt cache hit even if the URL matches the expected checksum', async () => {
  const cache = setup('stale bytes', valid);
  await expect(import('./browser-model')).rejects.toThrow('Model checksum mismatch');
  expect(cache.delete).toHaveBeenCalledWith(url);
  expect(fetch).not.toHaveBeenCalled();
});

it('only stores verified downloads', async () => {
  const cache = setup(undefined, 'truncated');
  await expect(import('./browser-model')).rejects.toThrow('Model checksum mismatch');
  expect(cache.put).not.toHaveBeenCalled();
});

it('reuses verified bytes without a request', async () => {
  setup(valid, 'unused');
  await import('./browser-model');
  expect(fetch).not.toHaveBeenCalled();
});
