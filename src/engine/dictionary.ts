/**
 * Large Persian dictionary with consonant-skeleton lookup.
 *
 * Every Persian word is indexed by its *skeleton*: the sequence of consonant sound classes,
 * with letters that share a sound collapsed into one class (س/ص/ث → s, ت/ط → t,
 * ز/ذ/ض/ظ → z, ه/ح → h, ق/غ → q) and letters that mostly stand for vowels or are often
 * not heard dropped (ا آ و ی ع ء ئ). A Pinglish key gets the same skeleton (vowels,
 * glides v/y and ' dropped), so `fatemeh`, `fateme` and `faateme` all find فاطمه.
 *
 * Within a skeleton bucket the candidates are ranked by an alignment cost that compares
 * the typed vowels with the written ones (long a/i/u ↔ ا/ی/و, final e ↔ ه, initial
 * a/e/o ↔ ا/ع, …) plus a small penalty for rare words.
 */
import { DICTIONARY_VERBS, DICTIONARY_WORDS } from './dictionaryData';
import { WORD_FREQUENCY, WORD_FREQUENCY_DICTIONARY } from './frequencyData';
import { parseUnits } from './translit';

const ZWNJ = '‌';

/** Persian letter → consonant class. Letters not listed are vowel carriers or silent. */
const FA_CLASS: Record<string, string> = {
  'ب': 'b', 'پ': 'p', 'ت': 't', 'ط': 't', 'ث': 's', 'س': 's', 'ص': 's', 'ج': 'j',
  'چ': 'C', 'ح': 'h', 'ه': 'h', 'خ': 'X', 'د': 'd', 'ذ': 'z', 'ز': 'z', 'ض': 'z',
  'ظ': 'z', 'ر': 'r', 'ژ': 'Z', 'ش': 'S', 'غ': 'q', 'ق': 'q', 'ف': 'f', 'ک': 'k',
  'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n',
};

/** Pinglish unit → consonant class (v, y and ' are dropped like و/ی/ع). */
const PG_CLASS: Record<string, string> = {
  b: 'b', p: 'p', t: 't', s: 's', j: 'j', ch: 'C', h: 'h', kh: 'X', d: 'd', z: 'z',
  r: 'r', zh: 'Z', sh: 'S', gh: 'q', f: 'f', k: 'k', g: 'g', l: 'l', m: 'm', n: 'n',
};

const PG_VOWELS = new Set(['a', 'aa', 'e', 'i', 'o', 'u']);
const FA_CLASS_BY_CODE = new Array<string | undefined>(0x6b0).fill(undefined);
for (const [letter, sound] of Object.entries(FA_CLASS)) FA_CLASS_BY_CODE[letter.charCodeAt(0)] = sound;

function collapse(classes: string[]): string {
  let s = '';
  for (const c of classes) if (s[s.length - 1] !== c) s += c;
  return s;
}

/** Skeleton keys of a Persian word (two keys when it ends in ه: with and without h). */
export function persianSkeletons(fa: string): string[] {
  const omitFinalH = fa.endsWith('ه');
  const skeleton = persianSkeleton(fa, omitFinalH ? fa.length - 1 : fa.length);
  if (!omitFinalH) return [skeleton];
  return [skeleton.endsWith('h') ? skeleton : skeleton + 'h', skeleton];
}

function persianSkeleton(fa: string, limit: number): string {
  let full = '';
  let last: string | undefined;
  for (let i = 0; i < limit; i++) {
    const sound = FA_CLASS_BY_CODE[fa.charCodeAt(i)];
    if (!sound || sound === last) continue;
    full += sound;
    last = sound;
  }
  return full;
}

/** Skeleton key of a canonical Pinglish key. */
export function pinglishSkeleton(c: string): string {
  return collapse(parseUnits(c).flatMap((u) => (PG_CLASS[u] ? [PG_CLASS[u]] : [])));
}

// ---------------------------------------------------------------------------
// Alignment cost: how well the written vowels match the typed ones
// ---------------------------------------------------------------------------

const INF = 1e9;
const isFaConsonant = (f: string) => FA_CLASS[f] !== undefined;

/** Cost of matching Pinglish unit p (at index i of n) with Persian letter f (at index j of m). */
function matchCost(p: string, f: string, i: number, n: number, j: number, m: number): number {
  const pc = PG_CLASS[p];
  if (pc) return FA_CLASS[f] === pc ? 0 : INF;
  const first = j === 0;
  const last = j === m - 1 && i === n - 1;
  switch (p) {
    case 'v': return f === 'و' ? 0 : INF;
    case 'y': return f === 'ی' ? 0 : f === 'ئ' ? 0.3 : INF;
    case "'": return f === 'ع' ? 0 : f === 'ء' || f === 'ئ' || f === 'أ' || f === 'ؤ' ? 0.1 : INF;
    case 'a':
      if (f === 'ا') return first ? 0 : 0.3;
      if (f === 'آ') return first ? 0 : 0.3;
      if (f === 'ع') return first ? 0.1 : 0.3;
      if (f === 'ه' && last) return 0.8;
      return INF;
    case 'aa':
      return f === 'ا' || f === 'آ' ? 0 : f === 'ع' ? 0.5 : INF;
    case 'e':
      if (f === 'ه' && j === m - 1) return 0;
      if (f === 'ا' && first) return 0;
      if (f === 'آ' && first) return 1.0; // enghadr → آن‌قدر, enja → اینجا
      if (f === 'ع') return first ? 0.1 : 0.3;
      if (f === 'ئ' || f === 'ء') return 0.3;
      if (f === 'ی') return 0.9;
      return INF;
    case 'i':
      return f === 'ی' ? 0 : f === 'ئ' ? 0.4 : f === 'ع' ? 0.6 : INF;
    case 'o':
      if (f === 'و') return 0.3;
      if (f === 'ا' && first) return 0;
      if (f === 'آ' && first) return 0.5; // onlain → آنلاین, ozr → عذر
      if (f === 'ع') return first ? 0.1 : 0.3;
      if (f === 'ؤ') return 0.3;
      return INF;
    case 'u':
      return f === 'و' ? 0 : f === 'ع' ? 0.8 : INF;
    default:
      return INF;
  }
}

/** Cost of a Pinglish unit that has no written letter (short vowel, tashdid, …). */
function skipPinglishCost(p: string, i: number, units: string[]): number {
  const last = i === units.length - 1;
  // A word-initial vowel needs a letter (ا آ ع): abru → ابرو.
  if (i === 0 && PG_VOWELS.has(p)) return 2.0;
  // a short vowel directly before another vowel (hiatus) is usually written: soal → سؤال
  const hiatus = PG_VOWELS.has(units[i + 1]);
  switch (p) {
    case 'a': return last ? 1.5 : hiatus ? 1.0 : 0.3;
    case 'e': return last ? 1.0 : hiatus ? 1.0 : 0.3;
    case 'o': return last ? 1.0 : hiatus ? 1.0 : 0.3;
    case 'aa': case 'i': case 'u': return 2.0;
    case "'": return 0.2;
    case 'y': return PG_VOWELS.has(units[i - 1]) || PG_VOWELS.has(units[i + 1]) ? 0.3 : 1.5;
    case 'v': return 1.5;
    default:
      // doubled consonant (tashdid) is written once
      return i > 0 && units[i - 1] === p ? 0 : 4;
  }
}

/** Cost of a Persian letter that has no typed counterpart. */
function skipPersianCost(f: string, j: number, letters: string[], typedStartsWithVowel: boolean): number {
  if (j === 0 && (f === 'ا' || f === 'آ') && typedStartsWithVowel) return 0; // carrier: ای / او
  if (f === 'ع') return 0.5;
  if (f === 'ء' || f === 'ئ' || f === 'أ' || f === 'ؤ') return 0.5;
  if (f === 'و' && letters[j - 1] === 'خ' && letters[j + 1] === 'ا') return 0.1; // خوا (khahar → خواهر)
  if (f === 'ا' || f === 'آ' || f === 'و' || f === 'ی') return 2.0;
  if (f === 'ه') return 1.5;
  if (isFaConsonant(f) && j > 0 && FA_CLASS[letters[j - 1]] === FA_CLASS[f]) return 0.3;
  return 4;
}

/** Minimum alignment cost between Pinglish units and a Persian word (lower = better match). */
export function alignmentCost(units: string[], fa: string): number {
  const letters = [...fa].filter((ch) => ch !== ZWNJ);
  const n = units.length;
  const m = letters.length;
  const startsWithVowel = PG_VOWELS.has(units[0]);
  const skipPersian = letters.map((ch, j) => skipPersianCost(ch, j, letters, startsWithVowel));
  let prev = new Array<number>(m + 1);
  let cur = new Array<number>(m + 1);
  prev[0] = 0;
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + skipPersian[j - 1];
  for (let i = 1; i <= n; i++) {
    const skipPinglish = skipPinglishCost(units[i - 1], i - 1, units);
    cur[0] = prev[0] + skipPinglish;
    for (let j = 1; j <= m; j++) {
      cur[j] = Math.min(
        prev[j - 1] + matchCost(units[i - 1], letters[j - 1], i - 1, n, j - 1, m),
        prev[j] + skipPinglish,
        cur[j - 1] + skipPersian[j - 1],
      );
    }
    const completed = cur;
    cur = prev;
    prev = completed;
  }
  return prev[m];
}

/** Typed units and Persian letters shown in the cost tables of the website's algorithm page. */
const DOC_UNITS = ['a', 'aa', 'e', 'i', 'o', 'u', 'v', 'y', "'"];
const DOC_LETTERS = ['ا', 'آ', 'ع', 'ه', 'ی', 'و', 'ئ', 'ء', 'ؤ'];

export interface CostTables {
  units: string[];
  letters: string[];
  /** match[position][unit][letter]; null where the pair cannot match. */
  match: Record<'initial' | 'medial' | 'final', (number | null)[][]>;
  /** Cost of a typed unit without a written letter: medial, before another vowel, final. */
  skipPinglish: { unit: string; medial: number; hiatus: number; final: number }[];
  /** Cost of a written letter without a typed counterpart (medial position). */
  skipPersian: { letter: string; cost: number }[];
}

/** The alignment cost tables, computed from the same functions the dictionary lookup uses. */
export function costTables(): CostTables {
  const at = (i: number, n: number, j: number, m: number) =>
    DOC_UNITS.map((u) => DOC_LETTERS.map((f) => {
      const c = matchCost(u, f, i, n, j, m);
      return c >= INF ? null : c;
    }));
  return {
    units: DOC_UNITS,
    letters: DOC_LETTERS,
    match: { initial: at(0, 3, 0, 3), medial: at(1, 3, 1, 3), final: at(2, 3, 2, 3) },
    skipPinglish: DOC_UNITS.map((u) => ({
      unit: u,
      medial: skipPinglishCost(u, 1, ['b', u, 'd', 'r']),
      hiatus: skipPinglishCost(u, 1, ['b', u, 'a', 'r']),
      final: skipPinglishCost(u, 2, ['b', 'r', u]),
    })),
    skipPersian: [...DOC_LETTERS, 'ب'].map((f) => ({ letter: f, cost: skipPersianCost(f, 1, ['د', f, 'ر'], false) })),
  };
}

export type AlignStep = 'match' | 'skipPinglish' | 'skipPersian';

export interface AlignmentTrace {
  units: string[];
  letters: string[];
  /** cost[i][j]: best cost of aligning the first i units with the first j letters. */
  cost: number[][];
  /** One optimal path from (0, 0) to (n, m). */
  path: { i: number; j: number; step: AlignStep; cost: number }[];
  total: number;
}

/**
 * The full alignment table behind alignmentCost, with one optimal path. Used by the website's
 * algorithm page to show the calculation; the engine itself only needs alignmentCost.
 */
export function alignmentTrace(units: string[], fa: string): AlignmentTrace {
  const letters = [...fa].filter((ch) => ch !== ZWNJ);
  const n = units.length;
  const m = letters.length;
  const startsWithVowel = PG_VOWELS.has(units[0]);
  const skipPersian = letters.map((ch, j) => skipPersianCost(ch, j, letters, startsWithVowel));
  const cost: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(INF));
  cost[0][0] = 0;
  for (let j = 1; j <= m; j++) cost[0][j] = cost[0][j - 1] + skipPersian[j - 1];
  for (let i = 1; i <= n; i++) {
    const skipPinglish = skipPinglishCost(units[i - 1], i - 1, units);
    cost[i][0] = cost[i - 1][0] + skipPinglish;
    for (let j = 1; j <= m; j++) {
      cost[i][j] = Math.min(
        cost[i - 1][j - 1] + matchCost(units[i - 1], letters[j - 1], i - 1, n, j - 1, m),
        cost[i - 1][j] + skipPinglish,
        cost[i][j - 1] + skipPersian[j - 1],
      );
    }
  }
  const path: AlignmentTrace['path'] = [];
  let i = n;
  let j = m;
  const eq = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  while (i > 0 || j > 0) {
    const here = cost[i][j];
    if (i > 0 && j > 0) {
      const c = matchCost(units[i - 1], letters[j - 1], i - 1, n, j - 1, m);
      if (c < INF && eq(cost[i - 1][j - 1] + c, here)) {
        path.unshift({ i, j, step: 'match', cost: c });
        i--;
        j--;
        continue;
      }
    }
    if (i > 0) {
      const c = skipPinglishCost(units[i - 1], i - 1, units);
      if (eq(cost[i - 1][j] + c, here)) {
        path.unshift({ i, j, step: 'skipPinglish', cost: c });
        i--;
        continue;
      }
    }
    path.unshift({ i, j, step: 'skipPersian', cost: skipPersian[j - 1] });
    j--;
  }
  return { units, letters, cost, path, total: cost[n][m] };
}

// ---------------------------------------------------------------------------
// Dictionary
// ---------------------------------------------------------------------------

export interface DictMatch {
  fa: string;
  /** Alignment cost alone (how well the spelling fits what was typed). */
  cost: number;
  /** Ranking score: alignment cost plus a penalty for rare words. */
  score: number;
}

/** Ranking penalty per frequency rank: log10(rank + 1) × this factor. */
export const RARITY_WEIGHT = 0.3;
/** Above this alignment cost a dictionary word is not offered at all. */
export const MAX_COST = 3;
/** Matches kept per lookup. */
const MAX_RESULTS = 8;
const CACHE_SIZE = 5000;
/**
 * Extra cost when a final consonant + ai is read as -āyi: nahai → نهایی, ebtedai → ابتدایی.
 * Without it, -ai only fits ی (نهی) cheaply, and the -āyi word fell outside the pair margin (#37).
 */
export const FINAL_AI_COST = 0.4;
/**
 * Extra cost when a final a (or aa) is read as ی after a consonant (alef maqsura): mostafa →
 * مصطفی, morteza → مرتضی (#50). Only whole-word lookups ask for this reading, so it never serves
 * as a noun or Ezafe stem (milaha stays میله‌ها, not میلی‌ها).
 */
export const FINAL_A_YEH_COST = 0.6;

/** One way to read the typed units against a dictionary word, with its extra cost. */
export interface Reading {
  units: string[];
  surcharge: number;
  /** Words this reading applies to; the plain reading applies to all. */
  fits?: RegExp;
}

/**
 * The readings a lookup tries: the units as typed, a final consonant + ai as -āyi, and for whole
 * words a final a/aa as ی. Exported so the algorithm page traces the reading that won.
 */
export function lookupReadings(units: string[], wholeWord: boolean): Reading[] {
  const n = units.length;
  const out: Reading[] = [{ units, surcharge: 0 }];
  if (n >= 3 && units[n - 2] === 'a' && units[n - 1] === 'i' && !PG_VOWELS.has(units[n - 3])) {
    out.push({ units: [...units.slice(0, -1), 'y', 'i'], surcharge: FINAL_AI_COST, fits: /ا[یئ]ی$/ });
  }
  if (wholeWord && n >= 2 && (units[n - 1] === 'a' || units[n - 1] === 'aa') && !PG_VOWELS.has(units[n - 2])) {
    out.push({ units: [...units.slice(0, -1), 'i'], surcharge: FINAL_A_YEH_COST, fits: /[^اوی]ی$/ });
  }
  return out;
}

/** The cheapest reading of a word and its cost including the surcharge; ties keep the earlier reading. */
export function bestReading(readings: Reading[], fa: string): { reading: Reading; cost: number } {
  let best = { reading: readings[0], cost: alignmentCost(readings[0].units, fa) };
  for (let i = 1; i < readings.length; i++) {
    const r = readings[i];
    if (!r.fits?.test(fa)) continue;
    const cost = alignmentCost(r.units, fa) + r.surcharge;
    if (cost < best.cost) best = { reading: r, cost };
  }
  return best;
}

export class Dictionary {
  private readonly index = new Map<string, number[]>();
  private readonly rank = new Map<string, number>();
  /** Cache ranked lookup results across conversions. */
  private readonly cache = new Map<string, DictMatch[]>();

  /**
   * @param words   words, most frequent first (the index is the frequency rank)
   * @param ranks   optional better ranks from another frequency source; a word is ranked by the
   *                lower (more frequent) of both (#36)
   */
  constructor(
    readonly words: readonly string[],
    private readonly ranks?: ReadonlyMap<string, number>,
  ) {
    const add = (key: string, rank: number) => {
      if (!key) return;
      const bucket = this.index.get(key);
      if (bucket) bucket.push(rank);
      else this.index.set(key, [rank]);
    };
    for (let r = 0; r < words.length; r++) {
      const w = words[r];
      if (this.rank.has(w)) continue;
      this.rank.set(w, r);
      const finalHeh = w.endsWith('ه');
      const skeleton = persianSkeleton(w, finalHeh ? w.length - 1 : w.length);
      if (finalHeh && !skeleton.endsWith('h')) add(skeleton + 'h', r);
      add(skeleton, r);
    }
  }

  has(fa: string): boolean {
    return this.rank.has(fa);
  }

  /** Frequency rank (0 = most frequent), undefined for unknown words. */
  rankOf(fa: string): number | undefined {
    return this.rank.get(fa);
  }

  /**
   * Words that share the skeleton of the canonical Pinglish key, best first.
   * @param wholeWord also read a final a as ی (mostafa → مصطفی); not for stems
   */
  lookup(c: string, limit = 6, wholeWord = false): DictMatch[] {
    const key = wholeWord ? c + '\u0001' : c;
    let all = this.cache.get(key);
    if (!all) {
      if (this.cache.size >= CACHE_SIZE) this.cache.clear();
      this.cache.set(key, (all = this.search(c, wholeWord)));
    }
    return all.slice(0, limit);
  }

  private search(c: string, wholeWord: boolean): DictMatch[] {
    const skeleton = pinglishSkeleton(c);
    if (!skeleton) return [];
    const bucket = this.index.get(skeleton);
    if (!bucket) return [];
    return rankMatches(c, wholeWord, bucket, this.words, this.ranks);
  }
}

/** Score a pre-indexed bucket in the same frequency order as the live dictionary. */
export function rankMatches(
  c: string, wholeWord: boolean, bucket: readonly number[] | Uint32Array,
  words: readonly string[], ranks?: ReadonlyMap<string, number>,
): DictMatch[] {
  const readings = lookupReadings(parseUnits(c), wholeWord);
  const out: DictMatch[] = [];
  for (const r of bucket) {
    const fa = words[r];
    const { cost } = bestReading(readings, fa);
    if (cost > MAX_COST) continue;
    const rank = Math.min(r, ranks?.get(fa) ?? Infinity);
    out.push({ fa, cost, score: cost + RARITY_WEIGHT * Math.log10(rank + 1) });
  }
  out.sort((a, b) => a.score - b.score);
  return out.slice(0, MAX_RESULTS);
}

const parseList = (src: string) => src.split('\n').map((s) => s.trim()).filter(Boolean);

let dictionaryWords: readonly string[] | undefined;
let uniqueDictionaryWords: readonly string[] | undefined;
let builtInFingerprint: string | undefined;

export function getDictionaryWords(): readonly string[] {
  return dictionaryWords ??= parseList(DICTIONARY_WORDS);
}

export function getUniqueDictionaryWords(): readonly string[] {
  return uniqueDictionaryWords ??= [...new Set(getDictionaryWords())];
}

export function getDictionaryFingerprint(): string {
  return builtInFingerprint ??= dictionaryFingerprint(getUniqueDictionaryWords());
}

/** FNV-1a fingerprint of the ordered, unique dictionary words. */
export function dictionaryFingerprint(words: readonly string[]): string {
  const text = words.join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${words.length}:${hash.toString(36)}`;
}

let defaultDictionary: Dictionary | null = null;

/**
 * Ranks from the Common Voice frequency list (frequencyData.ts), keyed by word. Empty if the list
 * was built for another version of the word list: then its indices would point to wrong words.
 */
export function commonVoiceRanks(words: readonly string[]): Map<string, number> {
  const builtIn = words === dictionaryWords;
  const unique = builtIn ? getUniqueDictionaryWords() : [...new Set(words)];
  const ranks = new Map<string, number>();
  const fingerprint = builtIn ? getDictionaryFingerprint() : dictionaryFingerprint(unique);
  if (fingerprint !== WORD_FREQUENCY_DICTIONARY) return ranks;
  WORD_FREQUENCY.split(' ').forEach((code, rank) => {
    const w = unique[parseInt(code, 36)];
    if (w !== undefined && !ranks.has(w)) ranks.set(w, rank);
  });
  return ranks;
}

/** The built-in dictionary (built on first use), ranked by hazm and Common Voice frequencies. */
export function getDictionary(): Dictionary {
  if (!defaultDictionary) {
    const words = getDictionaryWords();
    defaultDictionary = new Dictionary(words, commonVoiceRanks(words));
  }
  return defaultDictionary;
}

export interface VerbStems {
  present: Dictionary;
  past: Dictionary;
}

let verbStems: VerbStems | null = null;

/** Present and past verb stems from the built-in verb list. */
export function getVerbStems(): VerbStems {
  if (!verbStems) {
    const pairs = parseList(DICTIONARY_VERBS).map((l) => l.split('#'));
    verbStems = {
      past: new Dictionary(pairs.map(([past]) => past)),
      present: new Dictionary(pairs.map(([, present]) => present)),
    };
  }
  return verbStems;
}

/**
 * The highest alignment cost for a confident match that can be used automatically.
 */
export const DICT_CONFIDENT = 0.8;
/** Allow a slightly weaker match as a fallback before rule-based spelling. */
export const DICT_FALLBACK = 1.6;

/** Best confident dictionary match for a Pinglish key. */
export function dictBest(dict: Dictionary | null | undefined, c: string): string | undefined {
  const best = dict?.lookup(c, 1)[0];
  return best && best.cost <= DICT_CONFIDENT ? best.fa : undefined;
}
