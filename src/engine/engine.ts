/** Convert Pinglish to editable Persian segments, preserving source and learning context. */
import { canonical } from './canonical';
import { getDictionary, type Dictionary } from './dictionary';
import { DEFAULT_LEXICON, withDictionary, withStems, type LexLookup } from './lexicon';
import type { AstMode } from './morphology';
import { cleanZwnj, mapPunctuation, normalizeChars, toPersianDigits } from './orthography';
import { isKnownPair } from './pairs';
import { convertGroup, group, type Group, nextWordKey, PERSIAN_WORD, rawKey, readWordContext } from './phrases';
import { tokenize, type RawToken } from './tokenizer';
import { sameLetters } from './spacing';
import { convertWord, type WordResult } from './word';
import { PRONOUNS, type WordContext } from './wordContext';
import { isKnownWord, partStem, startApplies, type WordPart } from './wordParts';
import { rankContext, type RankConfig } from './contextRank';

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

/** attached is true if the source is a single word, which rules out a learned article reading. */
export type LearnedLookup = (key: string, prevKey?: string, nextKey?: string, attached?: boolean) => string | undefined;

export interface ConvertOptions {
  lookup?: LearnedLookup;
  /** Experimental sequence reranking; false disables the new pass. */
  contextRank?: RankConfig | false;
  astMode?: AstMode;
  persianDigits?: boolean;
  lexicon?: LexLookup;
  /** Learned word stems keyed by canonical Pinglish spelling. */
  stems?: ReadonlyMap<string, string>;
  /** Learned parts reused inside or at the end of longer words, and exceptions to learned stems. */
  parts?: ReadonlyMap<string, WordPart>;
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

/** A word corrected in "khane man" may carry its Ezafe (خانه‌ی), which no plural or other ending follows. */
function withoutEzafe(key: string, fa: string): string {
  const bare = fa.replace(/\u0650$/, '').replace(/(?:ه(?:\u200Cی|\u0654)|ۀ)$/, 'ه');
  // After ا and و, a final ی belongs to the word only if it was typed (pa → پای, but chay → چای).
  return /[iey]$/.test(key) ? bare : bare.replace(/([او])ی$/, '$1');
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

  /**
   * Stems for a group whose first word was typed on its own. A correction of that word also
   * applies before a separate ending (logo → لوگو, so logo hay → لوگوهای).
   */
  const withLearnedHead = (item: Group): ReadonlyMap<string, string> | undefined => {
    const head = canonical(item.words[0]);
    if (head === 'mi' || head === 'nemi') return undefined;
    const fa = opts.lookup?.(head, prevKey, undefined, true);
    if (fa === undefined) return undefined;
    const link = /^y?e$/.test(canonical(item.words[1]));
    return new Map([...(opts.stems ?? []), [head, link ? fa : withoutEzafe(head, fa)]]);
  };

  /**
   * Stems for an unknown word that is a corrected one with its attached Ezafe (logo → لوگو, so
   * logoye → لوگوی). Known words such as paye (پایه) keep their spelling.
   */
  const withLearnedEzafe = (key: string, plain: WordResult): ReadonlyMap<string, string> | undefined => {
    if (plain.source !== 'rule' || !/.[aou]ye$/.test(key)) return undefined;
    const head = key.slice(0, -2);
    // A correction that also applies as a word start, and its exceptions, are handled as a stem.
    if (opts.stems?.has(head) || opts.parts?.get(head)?.except?.has(key)) return undefined;
    const fa = opts.lookup?.(head, prevKey, undefined, true);
    const bare = fa && withoutEzafe(head, fa);
    return bare && /[او]$/.test(bare) ? new Map([...(opts.stems ?? []), [head, bare]]) : undefined;
  };

  /** Convert a word that contains a learned end or middle part, unless the engine already knows it. */
  const convertWithPart = (item: Group, ctx: WordContext, plain: WordResult): WordResult | undefined => {
    const word = canonical(item.words[0]);
    if (opts.stems?.has(word) || opts.stems?.has(item.words.map(canonical).join(''))) return undefined;
    const found = partStem(word, lex, opts.parts!, opts.stems, (k) => convertWord(k, lex, astMode).source === 'rule');
    if (!found) return undefined;
    const partLex = withStems(lex, new Map([...(opts.stems ?? []), [found.key, found.fa]]));
    const result = convertGroup(item.words, partLex, astMode, ctx);
    // An explicit join may respace a known word, but not change its letters.
    if (found.joined && !sameLetters(result.fa, plain.fa)) {
      const known = convertWord(found.key, lex, astMode);
      // Morphology also inflects guessed names (sinapurha). Only their stems may change.
      const guessed = plain.source === 'rule' || (found.inflected && known.source === 'rule');
      if (!guessed || isKnownWord(word, lex)) return undefined;
      if (known.source !== 'rule' && !sameLetters(found.fa, known.fa)) return undefined;
    }
    return result;
  };

  items.forEach((item, idx) => {
    if ('words' in item) {
      const key = item.words.map(canonical).join('');
      const ctx = readWordContext(items, idx, item, key, lex, astMode);
      const plain = convertGroup(item.words, lex, astMode, ctx);
      // Protect an exact learned reading even when it agrees with the
      // initial conversion. The pair and context passes can still change it.
      // Derived words only inherit the lock when the stem changes them.
      const headStems = item.words.length > 1 ? withLearnedHead(item) : withLearnedEzafe(key, plain);
      const wordLex = headStems ? withStems(lex, headStems) : stemLex;
      const viaStem = wordLex ? convertGroup(item.words, wordLex, astMode, ctx) : null;
      const stemAllowed = viaStem !== null && (headStems !== undefined || startApplies(item.words.length > 1 ? canonical(item.words[0]) : key, lex, opts.stems!, opts.parts, plain.fa));
      const viaPart = opts.parts?.size && !headStems ? convertWithPart(item, ctx, plain) : undefined;
      const stemUsed = stemAllowed && (opts.stems?.get(key) === viaStem.fa ||
        cleanZwnj(viaStem.fa) !== cleanZwnj(plain.fa));
      const r: WordResult = viaPart !== undefined ? { ...viaPart, alts: [plain.fa, ...plain.alts] }
        : stemUsed ? { ...viaStem, alts: [plain.fa, ...viaStem.alts] }
        : viaStem && !stemAllowed ? { ...plain, alts: [...plain.alts.slice(0, 3), viaStem.fa, ...plain.alts.slice(3)] } : plain;
      const base = cleanZwnj(r.fa);
      const nextKey = nextWordKey(items, idx);
      // dafe ye and dafeye share a key. A learned article (دفعه یه) needs a separately typed ye.
      const learned = opts.lookup?.(key, prevKey, nextKey, !ctx.spacedYe);
      const auto = learned ?? base;
      if (r.pairAlts?.length && !stemUsed && viaPart === undefined) pairAlts.set(segments.length, r.pairAlts.map(cleanZwnj));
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
        source: learned !== undefined ? 'learned' : stemUsed || viaPart !== undefined ? 'stem' : r.source,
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
    if (opts.contextRank !== false) rankContext(segments, lex, astMode, opts.contextRank);
  }
  for (const s of segments) {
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
