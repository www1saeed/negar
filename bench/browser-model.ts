import { readModel } from './packed';

// Only used inside the isolated, temporary Chrome profile. The benchmark
// supplies a content-addressed URL served exclusively from loopback.
declare const MODEL_URL: string;
declare const CACHE_MODEL: boolean;
declare const MINIMAL: boolean;

async function preload() {
  const cache = CACHE_MODEL ? await caches.open('negar-profile') : undefined;
  const cached = await cache?.match(MODEL_URL);
  const response = cached ?? await fetch(MODEL_URL, { mode: 'same-origin' });
  if (!response.ok) throw Error('Local model unavailable');
  const buffer = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  if (MODEL_URL !== '/' + hash + '.bin') {
    if (cached) await cache?.delete(MODEL_URL);
    throw Error('Model checksum mismatch');
  }
  if (cache && !cached) await cache.put(MODEL_URL, new Response(buffer));
  return new Uint8Array(buffer);
}

const bytes = await preload();
export const hasOfflineLM = true;
export const openStore = () => ({ ...readModel(bytes), preferDialogue: MINIMAL });
