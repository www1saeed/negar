import { pinglishSkeleton, rankMatches, type DictMatch } from '../src/engine/dictionary';
import type { ModelStore } from '../src/engine/ngram';

export const magic = 0x324d4c4e;
export const blockSize = 32;

// One restart record per block. Keys exceed 32 bits but fit exactly in a double.
// The low bit of each delta indicates an explicit count (otherwise one).
export class CountTable {
  private readonly keys: Float64Array;
  private readonly offsets: Uint32Array;
  private readonly stream: Uint8Array;
  // Bound memory independently of input length. Repeated beam transitions
  // reuse both hits and misses without decoding the same block again.
  private readonly recentKeys = new Float64Array(2048).fill(-1);
  private readonly recentCounts = new Uint32Array(2048);

  constructor(bytes: Uint8Array) {
    const n = new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(0, true);
    if (8 + 12 * n > bytes.length) throw Error('Invalid count table');
    this.keys = new Float64Array(bytes.buffer, bytes.byteOffset + 8, n);
    this.offsets = new Uint32Array(bytes.buffer, bytes.byteOffset + 8 + n * 8, n);
    this.stream = bytes.subarray(8 + 12 * n);
  }

  get(target: number): number {
    const slot = target & (this.recentKeys.length - 1);
    if (this.recentKeys[slot] !== target) {
      this.recentCounts[slot] = this.search(target);
      this.recentKeys[slot] = target;
    }
    return this.recentCounts[slot];
  }

  private search(target: number): number {
    let lo = 0, hi = this.keys.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.keys[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    if (!lo) return 0;
    let key = this.keys[lo - 1], at = this.offsets[lo - 1];
    const end = this.offsets[lo] ?? this.stream.length;
    const bytes = this.stream;
    if (at >= end || end > bytes.length) throw Error('Invalid count block');
    while (at < end) {
      let delta = bytes[at++], shift = 128;
      if (delta >= 128) {
        delta -= 128;
        let byte: number;
        do {
          if (at >= end || shift > Number.MAX_SAFE_INTEGER) throw Error('Invalid count block');
          byte = bytes[at++];
          delta += (byte & 127) * shift;
          shift *= 128;
        } while (byte >= 128);
      }
      key += Math.floor(delta / 2);
      if (!Number.isSafeInteger(delta) || !Number.isSafeInteger(key)) throw Error('Invalid count block');
      if (key > target) break;
      let count = 1;
      if (delta & 1) {
        count = 0;
        let byte: number, factor = 1;
        do {
          if (at >= end || factor > 0xffffffff) throw Error('Invalid count block');
          byte = bytes[at++];
          count += (byte & 127) * factor;
          factor *= 128;
        } while (byte >= 128);
        if (count > 0xffffffff) throw Error('Invalid count block');
      }
      if (key === target) return count;
    }
    return 0;
  }
}

function find(keys: string[], key: string, order?: Uint32Array): number {
  let low = 0, high = keys.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    const id = order ? order[mid] : mid;
    if (keys[id] === key) return id;
    if (keys[id] < key) low = mid + 1;
    else high = mid;
  }
  return -1;
}

export function readModel(bytes: Uint8Array): ModelStore {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const read = (at: number) => view.getUint32(at, true);
  if (read(0) !== magic || read(4) !== bytes.length) throw Error('Invalid local model');
  const section = (i: number) => {
    const start = read(16 + 8 * i), size = read(20 + 8 * i);
    if (start % 8 || start + size > bytes.length) throw Error('Invalid section bounds');
    return bytes.subarray(start, start + size);
  };
  const ints = (i: number) => {
    const part = section(i);
    return new Uint32Array(part.buffer, part.byteOffset, part.length / 4);
  };
  const words = new TextDecoder().decode(section(0)).split('\n');
  const ids = ints(5);
  const uni = ints(1), ranked = ints(2);
  const bi = new CountTable(section(3)), tri = new CountTable(section(4));
  const offsets = ints(7), postings = ints(8);
  const cache = new Map<string, DictMatch[]>();
  let skeletons: string[] | undefined, candidates: string[] | undefined;
  return {
    V: read(8), events: read(12),
    wordId: word => Math.max(0, find(words, word, ids)),
    unigram: id => uni[id] ?? 0,
    bigram: id => bi.get(id),
    trigram: id => tri.get(id),
    lookup(key) {
      const hit = cache.get(key);
      if (hit) return hit;
      skeletons ??= new TextDecoder().decode(section(6)).split('\n');
      const bucket = find(skeletons, pinglishSkeleton(key));
      candidates ??= Array.from(ranked, id => words[id]);
      const matches = bucket < 0 ? [] : rankMatches(key, true,
        postings.subarray(offsets[bucket], offsets[bucket + 1]), candidates).slice(0, 4);
      if (cache.size >= 5000) cache.clear();
      cache.set(key, matches);
      return matches;
    },
  };
}
