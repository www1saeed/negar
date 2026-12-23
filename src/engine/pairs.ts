import { getDictionaryFingerprint, getUniqueDictionaryWords } from './dictionary';
import { WORD_PAIRS, WORD_PAIRS_COUNT, WORD_PAIRS_DICTIONARY } from './pairData';

/** Packed word pairs: delta-encoded IDs derived from the dictionary word list. */
export interface WordPairData {
  /** Fingerprint of the word list the IDs were built from. */
  dictionary: string;
  count: number;
  /** Base64 of unsigned, variable-length deltas of sorted pair IDs. */
  pairs: string;
}

const extra: WordPairData[] = [];
let index: { words: Map<string, number>; ids: Uint32Array; outgoing: Uint32Array; incoming: Uint32Array } | undefined;

/** Whether the generated pair IDs still point to the correct dictionary words. */
export function pairsMatchDictionary(data: Pick<WordPairData, 'dictionary'> = { dictionary: WORD_PAIRS_DICTIONARY }): boolean {
  return getDictionaryFingerprint() === data.dictionary;
}

function decode(data: WordPairData, into: Uint32Array, offset: number): number {
  const bytes = atob(data.pairs);
  let id = 0;
  let delta = 0;
  let shift = 0;
  let pos = offset;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes.charCodeAt(i);
    delta += (byte & 127) * 2 ** shift;
    if (byte & 128) {
      shift += 7;
    } else {
      id += delta;
      into[pos++] = id;
      delta = shift = 0;
    }
  }
  return pos;
}

function buildIndex() {
  const words = getUniqueDictionaryWords();
  const fingerprint = getDictionaryFingerprint();
  const sources = [{ dictionary: WORD_PAIRS_DICTIONARY, count: WORD_PAIRS_COUNT, pairs: WORD_PAIRS }, ...extra]
    .filter((data) => data.dictionary === fingerprint);
  let ids: Uint32Array = new Uint32Array();
  for (const data of sources) {
    const next = new Uint32Array(data.count);
    ids = ids.length ? merge(ids, next.subarray(0, decode(data, next, 0))) : next.subarray(0, decode(data, next, 0));
  }
  const outgoing = new Uint32Array(words.length), incoming = new Uint32Array(words.length);
  for (const id of ids) { outgoing[Math.floor(id / words.length)]++; incoming[id % words.length]++; }
  const wordIds = new Map<string, number>();
  for (let i = 0; i < words.length; i++) wordIds.set(words[i], i);
  return { words: wordIds, ids, outgoing, incoming };
}

/** Merge two sorted ID lists, keeping pairs listed by both sources once. */
function merge(a: Uint32Array, b: Uint32Array): Uint32Array {
  const out = new Uint32Array(a.length + b.length);
  let i = 0;
  let j = 0;
  let n = 0;
  while (i < a.length || j < b.length) {
    const next = j >= b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++];
    if (n === 0 || out[n - 1] !== next) out[n++] = next;
  }
  return out.slice(0, n);
}

/**
 * Add another pair list, such as the lazily loaded Leipzig pairs (#37). The lookup index is rebuilt
 * on the next use. Returns false, and ignores the list, if it was built from another word list.
 */
export function addWordPairs(data: WordPairData): boolean {
  if (!pairsMatchDictionary(data)) return false;
  if (!extra.some((d) => d.pairs === data.pairs)) {
    extra.push(data);
    index = undefined;
  }
  return true;
}

/** Number of distinct pairs available for lookups. */
export function knownPairCount(): number {
  return (index ??= buildIndex()).ids.length;
}

/** Look up a directional word pair without allocating a joined string. */
export function isKnownPair(a: string | undefined, b: string | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  const { words, ids } = index ??= buildIndex();
  const left = words.get(a);
  const right = words.get(b);
  if (left === undefined || right === undefined) return false;
  const target = left * words.size + right;
  let lo = 0;
  let hi = ids.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ids[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return ids[lo] === target;
}

/** Type-specificity of an attested directional pair, not a corpus-frequency estimate. */
export function pairStrength(a: string, b: string): number {
  if (!isKnownPair(a,b)) return 0;
  const {words,outgoing,incoming}=index!;
  const l=words.get(a)!,r=words.get(b)!;
  return 1.4/(1+.10*Math.log1p(outgoing[l]*incoming[r]));
}
