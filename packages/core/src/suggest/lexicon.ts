/**
 * The word list behind the suggestions: dictionary words with frequency ranks, verb stems, known
 * word pairs, an index of words that sound the same and an index of words that sound nearly the same.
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
export function base64Bytes(data: string): Uint8Array {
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
/**
 * Everyday words the hazm list lacks, mostly loanwords: without them a recognizer's correct
 * رستوران or پارک would be taken for a misheard word. Ranked as fairly common words.
 */
const EXTRA_WORDS = [
  'کامپیوتر', 'تاکسی', 'رستوران', 'آپارتمان', 'سایت', 'فایل', 'پسورد', 'پارک', 'مرسی', 'اوکی',
  'دانلود', 'اپلیکیشن', 'کیبورد', 'ماوس', 'پیامک', 'تبلت', 'لپ‌تاپ', 'لپتاپ', 'اینستاگرام',
  'یوتیوب', 'گوگل', 'واتساپ', 'کرونا', 'ماسک', 'پاساژ',
  // Adverbs with tanwin, written without it as most people (and recognizers) do. The list has
  // none of them, and the colloquial plural rule would read معمولا as معمول‌ها.
  'فورا', 'معمولا', 'اصلا', 'کاملا', 'حتما', 'واقعا', 'تقریبا', 'قبلا', 'بعدا', 'اخیرا', 'لطفا',
  'دقیقا', 'مثلا', 'اتفاقا', 'ظاهرا', 'احتمالا', 'اولا', 'ثانیا', 'اساسا', 'عمدتا', 'شخصا',
  'نسبتا', 'کلا', 'مستقیما', 'دائما', 'مجددا', 'صرفا', 'تماما', 'شدیدا', 'نهایتا', 'فعلا',
  'اصولا', 'طبیعتا', 'عملا', 'رسما', 'جدا', 'اکیدا', 'مطمئنا', 'ضمنا', 'بعضا', 'غالبا', 'نسبتاً',
  // The copula and perfect ending a recognizer writes apart (نوشته اند); suggest() joins it back.
  // Not ایم/اید: alone they are more often a misheard آییم/آید.
  'اند',
  // Gaps found in recognizer output (www1saeed/negar#73).
  'ناکرده', 'ذی', 'المومنین', 'المؤمنین',
];
const EXTRA_RANK = 5000;
/** Verb stems the verb list lacks: هستم, نیستند. */
const EXTRA_PRESENT_STEMS = ['هست', 'نیست'];
/** Past stems the verb list lacks: واداشت (from واداشتن). */
const EXTRA_PAST_STEMS = ['واداشت'];

/** Results of similar() kept for repeated words. */
const SIMILAR_CACHE = 5000;
/** Words above this rank are left out of the one-edit index: too rare to suggest for a typo. */
const EDIT_INDEX_MAX_RANK = 20000;

export class Lexicon {
  /** Word → frequency rank (0 = most frequent). */
  private readonly ranks = new Map<string, number>();
  private readonly ids = new Map<string, number>();
  private readonly bySound = new Map<string, string[]>();
  /** Length of the longest listed word. */
  longestWord = 0;
  private deletes?: Map<string, string[]>;
  /** Longest sound key and skeleton in the delete index: longer input cannot reach any of them. */
  private longestKey = 0;
  private longestBones = 0;
  private readonly similarCache = new Map<string, { word: string; cost: number }[]>();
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
    for (const w of EXTRA_WORDS) if (!this.ranks.has(w)) this.ranks.set(w, EXTRA_RANK);
    for (const w of this.ranks.keys()) this.longestWord = Math.max(this.longestWord, w.length);
    for (const w of new Set([...this.unique, ...COMMON_WORDS, ...EXTRA_WORDS])) {
      const key = soundKey(w);
      const bucket = this.bySound.get(key);
      if (bucket) bucket.push(w);
      else this.bySound.set(key, [w]);
    }
    for (const s of EXTRA_PRESENT_STEMS) this.presentStems.add(s);
    for (const s of EXTRA_PAST_STEMS) this.pastStems.add(s);
    for (const [past, present] of verbs) {
      if (past) this.pastStems.add(past);
      if (present) this.presentStems.add(present);
    }
  }

  has(word: string): boolean {
    return this.ranks.has(word);
  }

  /** Position in the dictionary list (the ID pair and context data use), undefined if not listed. */
  idOf(word: string): number | undefined {
    return this.ids.get(word);
  }

  /** The dictionary list in order, without repeats (the IDs of idOf). */
  get listWords(): readonly string[] {
    return this.unique;
  }

  /** Fingerprint of the dictionary list: generated data is only used if it was built for it. */
  get listFingerprint(): string {
    return (this.fingerprintCache ??= fingerprint(this.unique));
  }
  private fingerprintCache?: string;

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
    const found = this.lookup(word, false).filter((w) => w !== word && withinOneEdit(word, w));
    return found.sort((a, b) => (this.rank(a) ?? Infinity) - (this.rank(b) ?? Infinity));
  }

  /**
   * Frequent dictionary words that a recognizer could have misheard as the word, with the cost of
   * the change (see editCost): sound-alike letters and dropped vowel letters cost little, so
   * بیمرستن finds بیمارستان. Two edits are searched for words of five letters or more. Cheapest
   * first, then most frequent.
   */
  similar(word: string, maxCost = 1): { word: string; cost: number }[] {
    // Transcripts repeat words: the last results are kept (they do not depend on context).
    const key = `${maxCost} ${word}`;
    const cached = this.similarCache.get(key);
    if (cached) return cached;
    if (this.similarCache.size >= SIMILAR_CACHE) this.similarCache.clear();
    const out: { word: string; cost: number }[] = [];
    for (const w of this.lookup(word, maxCost > 1 && soundKey(word).length >= 5)) {
      if (w === word) continue;
      const cost = editCost(word, w);
      if (cost <= maxCost) out.push({ word: w, cost });
    }
    out.sort((a, b) => a.cost - b.cost || (this.rank(a.word) ?? Infinity) - (this.rank(b.word) ?? Infinity));
    this.similarCache.set(key, out);
    return out;
  }

  /**
   * Indexed words whose sound key is within reach of the word's: the key and its one-letter
   * deletions (two with `deep`) against the indexed keys and their one-letter deletions. With
   * `deep` also words with the same consonants (any long vowels dropped or added, بیمرستن →
   * بیمارستان), or one consonant fewer.
   */
  private lookup(word: string, deep: boolean): string[] {
    const index = (this.deletes ??= this.buildDeletes());
    const key = soundKey(word);
    const variants = new Set<string>();
    // Each deletion shortens a key by one letter, so a key more than the search depth longer than
    // every indexed key matches nothing: skip it before building variants (a long joined token
    // would otherwise make quadratically many).
    if (key.length <= this.longestKey + (deep ? 2 : 1)) {
      variants.add(key);
      for (const d of deletions(key)) {
        variants.add(d);
        if (deep) for (const dd of deletions(d)) variants.add(dd);
      }
    }
    if (deep) {
      const bones = skeleton(key);
      if (bones.length >= 3 && bones.length <= this.longestBones + 1) {
        for (const b of [bones, ...deletions(bones)]) variants.add(SKELETON + b);
      }
    }
    const found = new Set<string>();
    for (const v of variants) for (const w of index.get(v) ?? []) found.add(w);
    return [...found];
  }

  private buildDeletes(): Map<string, string[]> {
    const index = new Map<string, string[]>();
    const add = (key: string, w: string) => {
      const list = index.get(key);
      if (!list) index.set(key, [w]);
      else if (list[list.length - 1] !== w) list.push(w);
    };
    const frequent = [...this.unique, ...EXTRA_WORDS].filter((w) => (this.rank(w) ?? Infinity) <= EDIT_INDEX_MAX_RANK);
    // Verb stems too, so a misheard verb form finds its stem: فهمیت(م) → فهمید(م).
    for (const w of new Set([...frequent, ...this.pastStems, ...this.presentStems])) {
      if (w.length < 2) continue;
      const key = soundKey(w);
      add(key, w);
      this.longestKey = Math.max(this.longestKey, key.length);
      for (const d of new Set(deletions(key))) add(d, w);
      const bones = skeleton(key);
      if (bones.length >= 3) {
        add(SKELETON + bones, w);
        this.longestBones = Math.max(this.longestBones, bones.length);
      }
    }
    return index;
  }
}

/** Marks skeleton keys in the delete index (no sound key starts with it). */
const SKELETON = '#';

/** A sound key without its long vowels and final ه: the consonants a listener is surest of. */
const skeleton = (key: string) => key.replace(/[aوی]/g, '').replace(/h$/, '');

/** Letters a recognizer drops or adds easily: long vowels, the silent final ه and the half-space. */
const LIGHT = new Set(['ا', 'و', 'ی', 'ه', ZWNJ]);

/**
 * Letters of different sound classes that recognizers still confuse often: the velar and uvular
 * stops and fricatives (گربت for غربت, قطفار for غفار) and خ next to ه/ح (کسیخم for کسی هم).
 */
const NEAR: Record<string, string> = { 'گ': 'k', 'ک': 'k', 'غ': 'k', 'ق': 'k', 'خ': 'x', 'ه': 'x', 'ح': 'x' };

const insertCost = (ch: string) => (LIGHT.has(ch) ? 0.6 : 1);
/** A recognizer drops a long vowel more often than it adds one: restoring it costs a little less. */
const restoreCost = (ch: string) => (LIGHT.has(ch) && ch !== ZWNJ ? 0.5 : insertCost(ch));
const replaceCost = (a: string, b: string) =>
  a === b ? 0 : soundKey(a) === soundKey(b) ? 0.25 : NEAR[a] && NEAR[a] === NEAR[b] ? 0.5 : 1;

/**
 * Weighted Damerau–Levenshtein distance (adjacent swaps count once): a letter that sounds the same
 * costs 0.25, a near letter (see NEAR) 0.5, restoring a long vowel or final ه the recognizer
 * dropped 0.5, dropping one it added (or a half-space either way) 0.6, anything else 1. Not
 * symmetric: a is the word as recognized, b the candidate.
 */
export function editCost(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  let prev2: number[] = [];
  let prev: number[] = [0];
  for (let j = 1; j <= lb; j++) prev[j] = prev[j - 1] + restoreCost(b[j - 1]);
  for (let i = 1; i <= la; i++) {
    const row: number[] = [prev[0] + insertCost(a[i - 1])];
    for (let j = 1; j <= lb; j++) {
      let d = Math.min(
        prev[j] + insertCost(a[i - 1]),
        row[j - 1] + restoreCost(b[j - 1]),
        prev[j - 1] + replaceCost(a[i - 1], b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      row[j] = d;
    }
    prev2 = prev;
    prev = row;
  }
  return Math.round(prev[lb] * 100) / 100;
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
