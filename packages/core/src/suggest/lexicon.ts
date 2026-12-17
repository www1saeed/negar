/**
 * The word list behind the suggestions: dictionary words with frequency ranks, verb stems, known
 * word pairs, an index of words that sound the same and an index of words one edit apart.
 * Everything is built on first use, so importing the module costs nothing.
 */
import { DICTIONARY_VERBS, DICTIONARY_WORDS } from './data/dictionaryData.js';
import { WORD_FREQUENCY, WORD_FREQUENCY_DICTIONARY } from './data/frequencyData.js';
import { WORD_PAIRS, WORD_PAIRS_COUNT, WORD_PAIRS_DICTIONARY } from './data/pairData.js';

const ZWNJ = '‌';

/**
 * Letters a listener cannot tell apart, mapped to one class. Speech recognizers confuse exactly
 * these: ت/ط, س/ص/ث, ز/ذ/ض/ظ, ه/ح, ق/غ, and the glottal stop and long a (ا آ ع ء أ ئ ؤ إ).
 */
const SOUND: Record<string, string> = {
  'ت': 't', 'ط': 't',
  'س': 's', 'ص': 's', 'ث': 's',
  'ز': 'z', 'ذ': 'z', 'ض': 'z', 'ظ': 'z',
  'ه': 'h', 'ح': 'h', 'ة': 'h',
  'ق': 'q', 'غ': 'q',
  'ا': 'a', 'آ': 'a', 'ع': 'a', 'ء': 'a', 'أ': 'a', 'إ': 'a', 'ئ': 'a', 'ؤ': 'a',
};

/** Diacritics and tatweel carry no sound difference a recognizer would write. */
const SILENT = /[ً-ٰٟـ]/g;

/**
 * Key of a Persian word by sound: words with the same key sound the same (صد/سد, خواست/خاست).
 * Spaces and half-spaces are dropped, so split and joined spellings share a key too.
 */
export function soundKey(word: string): string {
  const w = word.replace(SILENT, '').replace(/[\s‌]/g, '').replace(/خوا/g, 'خا');
  let key = '';
  for (const ch of w) key += SOUND[ch] ?? ch;
  return key;
}

const parseList = (src: string) =>
  src
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

/** FNV-1a fingerprint of the ordered, unique word list (the same as the app engine's). */
export function fingerprint(words: readonly string[]): string {
  const text = words.join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${words.length}:${hash.toString(36)}`;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 to bytes; atob is not part of the ES library the package targets. */
function base64Bytes(data: string): Uint8Array {
  const clean = data.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let n = 0;
  for (const ch of clean) {
    value = (value << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[n++] = (value >> bits) & 255;
    }
  }
  return out.subarray(0, n);
}

function decodePairs(data: string, count: number): Uint32Array {
  const bytes = base64Bytes(data);
  const out = new Uint32Array(count);
  let id = 0;
  let delta = 0;
  let shift = 0;
  let n = 0;
  for (let i = 0; i < bytes.length && n < count; i++) {
    const byte = bytes[i];
    delta += (byte & 127) * 2 ** shift;
    if (byte & 128) {
      shift += 7;
    } else {
      id += delta;
      out[n++] = id;
      delta = shift = 0;
    }
  }
  return out.subarray(0, n);
}

/**
 * Frequent words the hazm list leaves out (it holds content words): they rank first, so a function
 * word is never taken for a recognizer error (و, است, بود via the verb stems).
 */
const COMMON_WORDS = ['و', 'است', 'هست', 'نیست', 'آن‌ها', 'این‌ها', 'آنها', 'اینها', 'خیلی', 'توی', 'وقتی', 'الان'];
/** Verb stems the verb list lacks: هستم, نیستند. */
const EXTRA_PRESENT_STEMS = ['هست', 'نیست'];

/** Words above this rank are left out of the one-edit index: too rare to suggest for a typo. */
const EDIT_INDEX_MAX_RANK = 20000;

export class Lexicon {
  /** Word → frequency rank (0 = most frequent). */
  private readonly ranks = new Map<string, number>();
  private readonly ids = new Map<string, number>();
  private readonly bySound = new Map<string, string[]>();
  private deletes?: Map<string, string[]>;
  private pairIds?: Uint32Array;
  private readonly unique: string[];
  readonly presentStems = new Set<string>();
  readonly pastStems = new Set<string>();

  constructor(
    words: readonly string[],
    verbs: readonly (readonly [string, string])[] = [],
    frequency?: { dictionary: string; ranks: string },
    private readonly pairs?: { dictionary: string; count: number; data: string },
  ) {
    this.unique = [...new Set(words)];
    this.unique.forEach((w, i) => {
      this.ids.set(w, i);
      this.ranks.set(w, i);
    });
    // Common Voice ranks are more reliable for common words: a word keeps the better rank.
    if (frequency && fingerprint(this.unique) === frequency.dictionary) {
      frequency.ranks.split(' ').forEach((code, rank) => {
        const w = this.unique[parseInt(code, 36)];
        if (w !== undefined && rank < (this.ranks.get(w) ?? Infinity)) this.ranks.set(w, rank);
      });
    }
    COMMON_WORDS.forEach((w, i) => this.ranks.set(w, Math.min(i, this.ranks.get(w) ?? Infinity)));
    for (const w of new Set([...this.unique, ...COMMON_WORDS])) {
      const key = soundKey(w);
      const bucket = this.bySound.get(key);
      if (bucket) bucket.push(w);
      else this.bySound.set(key, [w]);
    }
    for (const s of EXTRA_PRESENT_STEMS) this.presentStems.add(s);
    for (const [past, present] of verbs) {
      if (past) this.pastStems.add(past);
      if (present) this.presentStems.add(present);
    }
  }

  has(word: string): boolean {
    return this.ranks.has(word);
  }

  /** Frequency rank, undefined for words not in the list. */
  rank(word: string): number | undefined {
    return this.ranks.get(word);
  }

  /** Dictionary words that sound like the word (the word itself included if it is one). */
  soundAlikes(word: string): readonly string[] {
    return this.bySound.get(soundKey(word)) ?? [];
  }

  /** Whether the two words are a frequent pair in this order. */
  isPair(a: string | undefined, b: string | undefined): boolean {
    if (!a || !b || !this.pairs) return false;
    if (!this.pairIds) {
      this.pairIds =
        fingerprint(this.unique) === this.pairs.dictionary
          ? decodePairs(this.pairs.data, this.pairs.count)
          : new Uint32Array();
    }
    const left = this.ids.get(a);
    const right = this.ids.get(b);
    if (left === undefined || right === undefined) return false;
    const target = left * this.unique.length + right;
    const ids = this.pairIds;
    let lo = 0;
    let hi = ids.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ids[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return ids[lo] === target;
  }

  /** Frequent dictionary words one edit (insert, delete, replace, swap) away, most frequent first. */
  oneEditAway(word: string): string[] {
    const index = (this.deletes ??= this.buildDeletes());
    const found = new Set<string>();
    for (const variant of [word, ...deletions(word)]) {
      for (const w of index.get(variant) ?? []) {
        if (w !== word && withinOneEdit(word, w)) found.add(w);
      }
    }
    return [...found].sort((a, b) => (this.rank(a) ?? Infinity) - (this.rank(b) ?? Infinity));
  }

  private buildDeletes(): Map<string, string[]> {
    const index = new Map<string, string[]>();
    const add = (key: string, w: string) => {
      const list = index.get(key);
      if (!list) index.set(key, [w]);
      else if (list[list.length - 1] !== w) list.push(w);
    };
    for (const w of this.unique) {
      if ((this.rank(w) ?? Infinity) > EDIT_INDEX_MAX_RANK || w.length < 2) continue;
      add(w, w);
      for (const d of deletions(w)) add(d, w);
    }
    return index;
  }
}

/** The word with one character left out, at every position. */
function deletions(word: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < word.length; i++) out.push(word.slice(0, i) + word.slice(i + 1));
  return out;
}

/** Damerau–Levenshtein distance ≤ 1 (adjacent swap counts as one edit). */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

let defaultLexicon: Lexicon | undefined;

/** The built-in lexicon: the hazm word list ranked by hazm and Common Voice frequencies. */
export function getLexicon(): Lexicon {
  if (!defaultLexicon) {
    const verbs = parseList(DICTIONARY_VERBS).map((l) => l.split('#') as [string, string]);
    defaultLexicon = new Lexicon(
      parseList(DICTIONARY_WORDS),
      verbs,
      { dictionary: WORD_FREQUENCY_DICTIONARY, ranks: WORD_FREQUENCY },
      { dictionary: WORD_PAIRS_DICTIONARY, count: WORD_PAIRS_COUNT, data: WORD_PAIRS },
    );
  }
  return defaultLexicon;
}

export { ZWNJ };
