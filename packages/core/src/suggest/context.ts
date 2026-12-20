/**
 * A word bigram model for the context of a word (www1saeed/negar#73): how much likelier a word is
 * next to its neighbours than on its own. Loaded on request (see loadContextModel), because the
 * data is about 2.3 MB; without it the suggestions use the small list of frequent pairs.
 */
import { base64Bytes, type Lexicon } from './lexicon.js';

export interface ContextData {
  CONTEXT_DICTIONARY: string;
  CONTEXT_TOTAL: number;
  CONTEXT_EXTRA_WORDS: string;
  CONTEXT_PAIR_COUNT: number;
  CONTEXT_WORDS: string;
  CONTEXT_PAIRS: string;
}

/** Weight of the unigram estimate when a pair was not seen (stupid backoff). */
const BACKOFF = 0.4;
/** Lifts are kept within these bounds: one pair of words says only so much. */
const MIN_LIFT = 1 / 16;
const MAX_LIFT = 64;

const count = (bucket: number) => 2 ** (bucket / 4) - 1;

/** As the build script counts: Arabic letter forms, diacritics and tatweel inside a word do not count. */
const normalize = (w: string) =>
  w
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/(?<=\p{L})\u0640+(?=\p{L})/gu, '')
    .replace(/^\u200c+|\u200c+$/g, '');

export class ContextModel {
  private readonly words: Uint8Array;
  private readonly ids: Uint32Array;
  private readonly buckets: Uint8Array;
  private readonly total: number;
  private readonly extra = new Map<string, number>();
  private readonly vocabulary: number;
  /** Dictionary words written without their ZWNJ (میشود), when unambiguous, as the build counts them. */
  private readonly joined = new Map<string, number>();

  constructor(
    data: ContextData,
    private readonly lex: Lexicon,
  ) {
    if (data.CONTEXT_DICTIONARY !== lex.listFingerprint) throw new Error('Context data was built for another word list');
    this.words = base64Bytes(data.CONTEXT_WORDS);
    const dictionarySize = Number(data.CONTEXT_DICTIONARY.split(':')[0]);
    data.CONTEXT_EXTRA_WORDS.split('\n')
      .map((w) => w.trim())
      .filter(Boolean)
      .forEach((w, i) => this.extra.set(w, dictionarySize + i));
    this.vocabulary = this.words.length;
    const ambiguous = new Set<string>();
    for (const w of lex.listWords) {
      if (!w.includes('\u200c')) continue;
      const plain = w.replace(/\u200c/g, '');
      if (lex.idOf(plain) !== undefined) continue;
      if (this.joined.has(plain)) ambiguous.add(plain);
      else this.joined.set(plain, lex.idOf(w)!);
    }
    for (const w of ambiguous) this.joined.delete(w);
    this.total = data.CONTEXT_TOTAL;
    const bytes = base64Bytes(data.CONTEXT_PAIRS);
    this.ids = new Uint32Array(data.CONTEXT_PAIR_COUNT);
    this.buckets = new Uint8Array(data.CONTEXT_PAIR_COUNT);
    let id = 0;
    let n = 0;
    for (let i = 0; i < bytes.length && n < this.ids.length; ) {
      let delta = 0;
      let scale = 1;
      while (bytes[i] & 128) {
        delta += (bytes[i++] & 127) * scale;
        scale *= 128;
      }
      delta += bytes[i++] * scale;
      id += delta;
      this.ids[n] = id;
      this.buckets[n++] = bytes[i++];
    }
  }

  private wordCount(id: number): number {
    return count(this.words[id] ?? 0);
  }

  private idOf(word: string): number | undefined {
    const w = normalize(word);
    const id = this.lex.idOf(w) ?? this.joined.get(w) ?? this.extra.get(w);
    return id !== undefined && this.wordCount(id) ? id : undefined;
  }

  /** How many of the neighbours the model knows (0–2): the lift rests on these alone. */
  neighboursKnown(prev?: string, next?: string): number {
    return (prev !== undefined && this.idOf(prev) !== undefined ? 1 : 0) + (next !== undefined && this.idOf(next) !== undefined ? 1 : 0);
  }

  /** How often the word occurs in the corpus, 0 if the model does not know it. */
  countOf(word: string): number {
    const id = this.idOf(word);
    return id === undefined ? 0 : this.wordCount(id);
  }

  private pairCount(a: number, b: number): number {
    const target = a * this.vocabulary + b;
    let lo = 0;
    let hi = this.ids.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.ids[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return this.ids[lo] === target ? count(this.buckets[lo]) : 0;
  }

  /** P(b | a) by stupid backoff, divided by P(b): above 1 when a makes b likelier. */
  private pairLift(a: number, b: number): number {
    const ca = this.wordCount(a);
    const cb = this.wordCount(b);
    if (!ca || !cb) return 1;
    const pb = cb / this.total;
    const ab = this.pairCount(a, b);
    return ab ? ab / ca / pb : BACKOFF;
  }

  /**
   * How much likelier the word is between these neighbours than on its own, within bounds.
   * Undefined when the model knows no neighbour: nothing to say. A word the model does not know
   * counts as never seen next to them (the backoff), on the same scale as the words it knows.
   */
  lift(word: string, prev?: string, next?: string): number | undefined {
    const p = prev === undefined ? undefined : this.idOf(prev);
    const n = next === undefined ? undefined : this.idOf(next);
    if (p === undefined && n === undefined) return undefined;
    const id = this.idOf(word);
    let lift = 1;
    if (p !== undefined) lift *= id === undefined ? BACKOFF : this.pairLift(p, id);
    if (n !== undefined) lift *= id === undefined ? BACKOFF : this.pairLift(id, n);
    return Math.min(MAX_LIFT, Math.max(MIN_LIFT, lift));
  }
}
