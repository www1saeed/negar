/** Convert Pinglish to editable Persian segments, preserving source and learning context. */
import { canonical } from './canonical';
import { getDictionary, type Dictionary } from './dictionary';
import { DEFAULT_LEXICON, withDictionary, withStems, type LexLookup } from './lexicon';
import type { AstMode } from './morphology';
import { cleanZwnj, mapPunctuation, normalizeChars, toPersianDigits } from './orthography';
import { isKnownPair } from './pairs';
import { convertGroup, group, nextWordKey, PERSIAN_WORD, rawKey, readWordContext } from './phrases';
import { tokenize, type RawToken } from './tokenizer';
import { PRONOUNS } from './wordContext';
import { rankContext, type RankConfig } from './contextRank';
import { spellingInStyle, type LanguageStyle } from './languageStyle';

export type { LanguageStyle } from './languageStyle';

export { convertWord } from './word';
export type { WordContext } from './wordContext';

export type SegmentKind = 'word' | 'space' | 'punct' | 'number' | 'raw' | 'end';
export type SegmentSource = 'learned' | 'stem' | 'lexicon' | 'dictionary' | 'morph' | 'rule' | 'raw';

export interface Segment {
  kind: SegmentKind;
  /** Pinglish source, including grouped separators such as the space in "mi rawam". */
  src: string;
  /** Automatic output shown in the editor, including any learned correction. */
  auto: string;
  /** Computed output before learned corrections. */
  base: string;
  /** Canonical learning key, present on word segments. */
  key?: string;
  /** Learning key of the preceding word. */
  prevKey?: string;
  /** Learning key of the following word, as in bade ‹saba›. */
  nextKey?: string;
  candidates: string[];
  /** A following dependent verb was recognized during phrase analysis. */
  subjunctiveComplement?: boolean;
  source?: SegmentSource;
  /** Original Latin spelling for the option to keep a word in Latin script. */
  latin?: string;
}

export type LearnedLookup = (key: string, prevKey?: string, nextKey?: string) => string | undefined;

export interface ConvertOptions {
  lookup?: LearnedLookup;
  /** Experimental sequence reranking; false disables the new pass. */
  contextRank?: RankConfig | false;
  /** Choose written or spoken spellings for unambiguous equivalents. */
  languageStyle?: LanguageStyle;
  astMode?: AstMode;
  persianDigits?: boolean;
  lexicon?: LexLookup;
  /** Learned word stems keyed by canonical Pinglish spelling. */
  stems?: ReadonlyMap<string, string>;
  /** Defaults to the built-in dictionary. Pass null to disable dictionary lookup. */
  dictionary?: Dictionary | null;
}

const MAX_SUGGESTIONS = 9;
// Keep a bounded pool for ranking before limiting suggestions for display.
const MAX_RANK_INPUTS = 16;

function uniq(values: string[], exclude?: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (!v || v === exclude || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

const toKind = (t: RawToken['type']): SegmentKind =>
  t === 'space' || t === 'newline' ? 'space' : t === 'number' ? 'number' : t === 'raw' || t === 'literal' ? 'raw' : 'punct';

export function convertText(input: string, opts: ConvertOptions = {}): Segment[] {
  const items = group(tokenize(input));
  const dictionary = opts.dictionary === undefined && items.some((item) => 'words' in item)
    ? getDictionary()
    : opts.dictionary ?? null;
  const lex = withDictionary(opts.lexicon ?? DEFAULT_LEXICON, dictionary);
  const stemLex = opts.stems?.size ? withStems(lex, opts.stems) : null;
  const astMode = opts.astMode ?? 'zwnj';
  const digits = opts.persianDigits ?? true;
  const segments: Segment[] = [];
  const pairAlts = new Map<number, string[]>();
  let prevKey: string | undefined;

  items.forEach((item, idx) => {
    if ('words' in item) {
      const key = item.words.map(canonical).join('');
      const ctx = readWordContext(items, idx, item, key, lex, astMode);
      const plain = convertGroup(item.words, lex, astMode, ctx);
      // Protect an exact learned reading even when it agrees with the
      // initial conversion. The pair and context passes can still change it.
      // Derived words only inherit the lock when the stem changes them.
      const viaStem = stemLex ? convertGroup(item.words, stemLex, astMode, ctx) : null;
      const stemUsed = viaStem !== null && (opts.stems?.get(key) === viaStem.fa ||
        cleanZwnj(viaStem.fa) !== cleanZwnj(plain.fa));
      const r = stemUsed ? { ...viaStem, alts: [plain.fa, ...viaStem.alts] } : plain;
      const base = cleanZwnj(r.fa);
      const nextKey = nextWordKey(items, idx);
      const learned = opts.lookup?.(key, prevKey, nextKey);
      const auto = learned ?? base;
      if (r.pairAlts?.length && !stemUsed) pairAlts.set(segments.length, r.pairAlts.map(cleanZwnj));
      segments.push({
        kind: 'word',
        ...(ctx.subjunctiveComplement && /^nago?zasht/.test(key) ? { subjunctiveComplement: true } : {}),
        src: item.src,
        auto,
        base,
        key,
        prevKey,
        nextKey,
        candidates: uniq([base, ...r.alts.map(cleanZwnj)], undefined).slice(0, MAX_RANK_INPUTS),
        source: learned !== undefined ? 'learned' : stemUsed ? 'stem' : r.source,
        latin: item.src,
      });
      prevKey = key;
      return;
    }
    let out: string;
    switch (item.type) {
      case 'number':
        out = digits ? toPersianDigits(item.text) : item.text;
        break;
      case 'raw':
        out = normalizeChars(item.text);
        break;
      case 'literal':
        out = item.text.replace(/`/g, '');
        break;
      case 'punct':
        out = mapPunctuation(item.text);
        break;
      default:
        out = item.text;
    }
    if (item.type === 'newline') prevKey = undefined;
    else if (item.type === 'raw' && PERSIAN_WORD.test(item.text)) prevKey = rawKey(item.text);
    segments.push({ kind: toKind(item.type), src: item.text, auto: out, base: out, candidates: [] });
  });

  if (lex.dict) {
    applyPairs(segments, pairAlts);
    if (opts.contextRank !== false) rankContext(segments, lex, astMode, opts.contextRank, opts.languageStyle);
  }
  for (const s of segments) {
    if ((opts.languageStyle === 'written' || opts.languageStyle === 'colloquial') &&
        s.kind === 'word' && s.source !== 'learned' && s.source !== 'stem') {
      const styled = spellingInStyle(s.auto, opts.languageStyle);
      if (styled && !hasLearnedPrefix(s.key, opts.stems)) {
        s.candidates = [styled, s.auto, ...s.candidates.filter(c => c !== styled && c !== s.auto)];
        s.base = s.auto = styled;
      }
    }
    // Offer informal spellings after decoding so they cannot compete
    // with the standard form or alter the context of adjacent words.
    if (s.kind === 'word' && (s.base.includes('أ') || s.base.includes('ه‌مند'))) {
      const variant = s.base.replaceAll('أ', 'ا').replace('ه‌مند', 'مند');
      if (!s.candidates.includes(variant)) s.candidates.splice(1, 0, variant);
    }
    if (s.candidates.length > MAX_SUGGESTIONS) s.candidates.length = MAX_SUGGESTIONS;
  }
  // The sentinel receives manual text inserted after the last segment.
  segments.push({ kind: 'end', src: '', auto: '', base: '', candidates: [] });
  return segments;
}

function hasLearnedPrefix(key: string | undefined, stems: ConvertOptions['stems']): boolean {
  if (!key || !stems?.size) return false;
  for (let length = key.length; length >= 3; length--) {
    if (stems.has(key.slice(0, length))) return true;
  }
  return false;
}

/**
  * A candidate can win when it forms a known pair with a neighbor and the first
  * reading does not. This applies to close dictionary or rule-based candidates.
  * The lexical, morphological, contextual and learned decisions take precedence.
  *
  * The pair pass runs after all segments have an initial reading.
 */
function applyPairs(segments: Segment[], pairAlts: Map<number, string[]>): void {
  // Look at the actual adjacent word. Punctuation can mark a boundary.
  const neighbour = (i: number, dir: 1 | -1): string | undefined => {
    for (let j = i + dir; j >= 0 && j < segments.length; j += dir) {
      const s = segments[j];
      if (s.kind === 'space' && !s.src.includes('\n')) continue;
      if (s.kind === 'word') return s.auto;
      if (s.kind !== 'raw') return undefined;
      const m = s.auto.match(dir === 1 ? /^[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u200C]+/ : /[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u200C]+$/);
      return m ? m[0].replace(/^\u200C+|\u200C+$/g, '') : undefined;
    }
    return undefined;
  };
  // Skip pronouns as evidence because they can follow almost any noun.
  const evidence = (w: string | undefined) => (w !== undefined && !PRONOUNS.has(w) ? w : undefined);
  segments.forEach((s, i) => {
    const alts = pairAlts.get(i);
    if (!alts?.length) return;
    const left = evidence(neighbour(i, -1));
    const right = evidence(neighbour(i, 1));
    if (left === undefined && right === undefined) return;
    const fits = (c: string) => isKnownPair(left, c) || isKnownPair(c, right);
    if (fits(s.base)) return;
    // A collocation cannot drop a typed initial consonantal y.
    const preserveY = s.key?.startsWith('y') && s.base.startsWith('ی');
    const better = alts.find(candidate => (!preserveY || candidate.startsWith('ی')) && fits(candidate));
    if (better === undefined) return;
    // Update the computed base while retaining any learned output in auto.
    if (s.source !== 'learned') s.auto = better;
    s.base = better;
    s.candidates = [better, ...s.candidates.filter((c) => c !== better)];
  });
}

export function segmentsToText(segments: Segment[], overrides: (string | undefined)[] = []): string {
  let s = '';
  for (let i = 0; i < segments.length; i++) s += overrides[i] ?? segments[i].auto;
  return s;
}

/** Convert Pinglish to a Persian string in one call. */
export function pinglishToPersian(input: string, opts: ConvertOptions = {}): string {
  return segmentsToText(convertText(input, opts));
}
