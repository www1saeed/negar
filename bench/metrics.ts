/**
 * Text metrics for the Negar quality benchmark.
 *
 * Pure functions with no dependency on the engine, so the benchmark never measures the engine
 * with its own helpers. All texts are compared after `normalizeForCompare`, which only removes
 * differences that do not change how the text is rendered (see there).
 */

export const ZWNJ = '‌';

/** Letters that never join the following letter: a ZWNJ after them changes nothing visually. */
const NON_JOINING = new Set(['ا', 'آ', 'أ', 'إ', 'د', 'ذ', 'ر', 'ز', 'ژ', 'و', 'ؤ', 'ة']);

/**
 * Rendering-neutral normalization applied to output and reference before every comparison:
 * Unicode NFC, trimmed, runs of whitespace collapsed to one space, and redundant ZWNJs removed
 * (doubled, next to a space or the text edge, or after a non-joining letter).
 * Letter variants (ي/ی, ك/ک), digits and punctuation are NOT normalized: they are scored.
 */
export function normalizeForCompare(text: string): string {
  const s = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === ZWNJ) {
      const prev = out[out.length - 1];
      const next = s[i + 1];
      if (prev === undefined || prev === ' ' || prev === ZWNJ || NON_JOINING.has(prev)) continue;
      if (next === undefined || next === ' ' || next === ZWNJ) continue;
    }
    out += c;
  }
  return out;
}

/** Splits into Unicode code points (Persian is in the BMP, but stay correct for any input). */
export const chars = (s: string): string[] => Array.from(s);

/** Words split on spaces only; a ZWNJ keeps its parts in one word (می‌روم is one word). */
export const words = (s: string): string[] => (s ? s.split(' ') : []);

/** Levenshtein distance between two sequences (insert, delete, substitute: cost 1 each). */
export function editDistance<T>(a: readonly T[], b: readonly T[]): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let cur = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const sub = prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      cur[j] = Math.min(sub, prev[j] + 1, cur[j - 1] + 1);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

/**
 * Pairs of indices (i in a, j in b) of equal elements on one optimal Levenshtein alignment.
 * Used to compare what sits between letters that both texts agree on.
 */
export function alignMatches<T>(a: readonly T[], b: readonly T[]): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => {
    const row = new Array<number>(m + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = Math.min(d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), d[i - 1][j] + 1, d[i][j - 1] + 1);
  const pairs: Array<[number, number]> = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) {
      pairs.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j - 1] + 1) {
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j] + 1) i--;
    else j--;
  }
  return pairs.reverse();
}

export interface PairScore {
  /** Edit operations needed to turn the output into the reference. */
  edits: number;
  /** Length of the reference (the denominator of the error rate). */
  length: number;
}

/** Character edits against the reference (CER numerator / denominator). */
export function charScore(output: string, reference: string): PairScore {
  const r = chars(reference);
  return { edits: editDistance(chars(output), r), length: r.length };
}

/** Word edits against the reference (WER numerator / denominator). */
export function wordScore(output: string, reference: string): PairScore {
  const r = words(reference);
  return { edits: editDistance(words(output), r), length: r.length };
}

/** Error rate of a sum of scores (micro average); 0 for an empty reference set. */
export function rate(scores: readonly PairScore[]): number {
  let e = 0;
  let l = 0;
  for (const s of scores) {
    e += s.edits;
    l += s.length;
  }
  return l === 0 ? 0 : e / l;
}

// ---------------------------------------------------------------------------------------------
// ZWNJ

export type Joint = 'none' | 'space' | 'zwnj';

/** What separates each letter from the one before it: nothing, a space or a ZWNJ. */
export function joints(text: string): { letters: string[]; joints: Joint[] } {
  const letters: string[] = [];
  const js: Joint[] = [];
  let pending: Joint = 'none';
  for (const c of chars(text)) {
    if (c === ' ') pending = 'space';
    else if (c === ZWNJ) {
      if (pending !== 'space') pending = 'zwnj';
    } else {
      letters.push(c);
      js.push(letters.length === 1 ? 'none' : pending);
      pending = 'none';
    }
  }
  return { letters, joints: js };
}

export interface ZwnjCounts {
  /** ZWNJ in both texts at the same place. */
  tp: number;
  /** ZWNJ in the output only. */
  fp: number;
  /** ZWNJ in the reference only. */
  fn: number;
  /** Reference ZWNJ written as a space in the output (e.g. می روم). */
  zwnjAsSpace: number;
  /** Reference ZWNJ glued in the output (e.g. میروم). */
  zwnjAsJoined: number;
  /** Output ZWNJ where the reference has a space. */
  spaceAsZwnj: number;
  /** Output ZWNJ where the reference joins the letters. */
  joinedAsZwnj: number;
}

export const emptyZwnj = (): ZwnjCounts => ({
  tp: 0,
  fp: 0,
  fn: 0,
  zwnjAsSpace: 0,
  zwnjAsJoined: 0,
  spaceAsZwnj: 0,
  joinedAsZwnj: 0,
});

/**
 * Compares the joints of both texts at every pair of letters that both texts share
 * (consecutive letters on one optimal alignment). Letter errors elsewhere do not hide
 * the ZWNJ decisions that can still be compared.
 */
export function zwnjCounts(output: string, reference: string): ZwnjCounts {
  const o = joints(output);
  const r = joints(reference);
  const c = emptyZwnj();
  const pairs = alignMatches(o.letters, r.letters);
  for (let k = 1; k < pairs.length; k++) {
    const [oi, ri] = pairs[k];
    const [poi, pri] = pairs[k - 1];
    if (oi !== poi + 1 || ri !== pri + 1) continue;
    const oj = o.joints[oi];
    const rj = r.joints[ri];
    if (oj === 'zwnj' && rj === 'zwnj') c.tp++;
    else if (rj === 'zwnj') {
      c.fn++;
      if (oj === 'space') c.zwnjAsSpace++;
      else c.zwnjAsJoined++;
    } else if (oj === 'zwnj') {
      c.fp++;
      if (rj === 'space') c.spaceAsZwnj++;
      else c.joinedAsZwnj++;
    }
  }
  return c;
}

export function addZwnj(a: ZwnjCounts, b: ZwnjCounts): ZwnjCounts {
  const out = emptyZwnj();
  for (const k of Object.keys(out) as Array<keyof ZwnjCounts>) out[k] = a[k] + b[k];
  return out;
}

export function prf(c: Pick<ZwnjCounts, 'tp' | 'fp' | 'fn'>): { precision: number; recall: number; f1: number } {
  const precision = c.tp + c.fp === 0 ? 1 : c.tp / (c.tp + c.fp);
  const recall = c.tp + c.fn === 0 ? 1 : c.tp / (c.tp + c.fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

// ---------------------------------------------------------------------------------------------
// Persian orthography

export type OrthographyIssue =
  | 'arabicLetters'
  | 'arabicDigits'
  | 'digitScript'
  | 'latinLeft'
  | 'asciiPunctuation'
  | 'diacritics'
  | 'badZwnj'
  | 'extraSpace';

export const ORTHOGRAPHY_ISSUES: readonly OrthographyIssue[] = [
  'arabicLetters',
  'arabicDigits',
  'digitScript',
  'latinLeft',
  'asciiPunctuation',
  'diacritics',
  'badZwnj',
  'extraSpace',
];

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

/**
 * Orthography problems in the raw output that the reference does not share.
 * `raw` is the output before normalization, so stray ZWNJs and double spaces are visible.
 */
export function orthographyIssues(raw: string, reference: string): Partial<Record<OrthographyIssue, number>> {
  const out = normalizeForCompare(raw);
  const issues: Partial<Record<OrthographyIssue, number>> = {};
  const add = (k: OrthographyIssue, n: number) => {
    if (n > 0) issues[k] = n;
  };
  // Arabic Yeh / Alef Maksura / Kaf instead of Persian ی / ک.
  add('arabicLetters', count(out, /[يىك]/g) - count(reference, /[يىك]/g));
  add('arabicDigits', count(out, /[٠-٩]/g) - count(reference, /[٠-٩]/g));
  // Latin digits where the reference uses Persian ones, or the other way round.
  const refPersian = /[۰-۹]/.test(reference);
  const refLatin = /[0-9]/.test(reference);
  add('digitScript', (refPersian && !refLatin ? count(out, /[0-9]/g) : 0) + (refLatin && !refPersian ? count(out, /[۰-۹]/g) : 0));
  // Latin letters in spans the reference does not have (expected Latin text, e.g. a brand
  // name, is matched span by span, so it cannot hide another unconverted word).
  const expected = new Map<string, number>();
  for (const span of reference.match(/[A-Za-z]+/g) ?? []) expected.set(span, (expected.get(span) ?? 0) + 1);
  let latin = 0;
  for (const span of out.match(/[A-Za-z]+/g) ?? []) {
    const n = expected.get(span) ?? 0;
    if (n > 0) expected.set(span, n - 1);
    else latin += span.length;
  }
  add('latinLeft', latin);
  add('asciiPunctuation', Math.max(0, count(out, /[,;?]/g) - count(reference, /[,;?]/g)));
  add('diacritics', Math.max(0, count(out, /[ً-ْـ]/g) - count(reference, /[ً-ْـ]/g)));
  // ZWNJ that is doubled, at a word edge or after a non-joining letter.
  const s = raw.normalize('NFC');
  let bad = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== ZWNJ) continue;
    const prev = s[i - 1];
    const next = s[i + 1];
    if (prev === undefined || next === undefined || /\s/.test(prev) || /\s/.test(next) || prev === ZWNJ || NON_JOINING.has(prev)) bad++;
  }
  add('badZwnj', bad);
  add('extraSpace', count(s, / {2,}/g) + (s !== s.trim() ? 1 : 0));
  for (const k of Object.keys(issues) as OrthographyIssue[]) if ((issues[k] ?? 0) <= 0) delete issues[k];
  return issues;
}

// ---------------------------------------------------------------------------------------------
// Punctuation

/** Punctuation marks in reading order (Unicode category P plus ٪). */
export function punctuation(text: string): string[] {
  return text.match(/[\p{P}٪]/gu) ?? [];
}

/** Edits between the punctuation sequences of output and reference. */
export function punctuationScore(output: string, reference: string): PairScore {
  const r = punctuation(reference);
  return { edits: editDistance(punctuation(output), r), length: r.length };
}
