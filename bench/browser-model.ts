import { readModel } from './packed';

// Only used inside the isolated, temporary Chrome profile. The benchmark
// supplies a content-addressed URL served exclusively from loopback.
declare const MODEL_URL: string;
declare const CACHE_MODEL: boolean;

async function preload() {
  const cache = CACHE_MODEL ? await caches.open('negar-profile') : undefined;
  const cached = await cache?.match(MODEL_URL);
  const response = cached ?? await fetch(MODEL_URL, { mode: 'same-origin' });
  if (!response.ok) throw Error('Local model unavailable');
  if (cache && !cached) await cache.put(MODEL_URL, response.clone());
  return new Uint8Array(await response.arrayBuffer());
}

const bytes = await preload();
export const hasOfflineLM = true;
export const openStore = () => readModel(bytes);
