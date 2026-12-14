/**
 * Build-time calculations for the algorithm page. Everything shown there as a number or an
 * example output comes from the real engine, so the page cannot disagree with the converter.
 */
import { canonical } from '../../engine/canonical';
import {
  alignmentTrace,
  bestReading,
  costTables,
  DICT_CONFIDENT,
  DICT_FALLBACK,
  FINAL_AI_COST,
  FINAL_A_YEH_COST,
  getDictionary,
  getDictionaryWords,
  getVerbStems,
  lookupReadings,
  MAX_COST,
  pinglishSkeleton,
  RARITY_WEIGHT,
  type AlignStep,
  type CostTables,
} from '../../engine/dictionary';
import { convertText, type SegmentSource } from '../../engine/engine';
import { EZAFE_PENALTY, EZAFE_PENALTY_BEFORE_ADJECTIVE } from '../../engine/ezafe';
import { addLeipzigPairs } from '../../engine/leipzigPairsStatic';
import { DEFAULT_LEXICON } from '../../engine/lexicon';
import { knownPairCount } from '../../engine/pairs';
import { parseUnits } from '../../engine/translit';
import { COLLOQUIAL_UN_PENALTY, PAIR_MARGIN } from '../../engine/word';

export interface TraceHit {
  fa: string;
  cost: number;
  rarity: number;
  score: number;
  /** Effective frequency rank derived from the rarity penalty (0 = most frequent). */
  rank: number;
  /**
   * Alignment of the reading that won the lookup: its units (the typed ones, or the -āyi / final ی
   * rewrite) and the surcharge that reading adds on top of the table's total.
   */
  matrix: {
    units: string[];
    surcharge: number;
    cost: number[][];
    path: { i: number; j: number; step: AlignStep; cost: number }[];
    letters: string[];
  };
}

export interface WordTrace {
  input: string;
  key: string;
  /** Canonicalisation steps that changed the key, as [rule, result]. */
  steps: [string, string][];
  units: string[];
  skeleton: string;
  hits: TraceHit[];
  output: string;
  source: SegmentSource | undefined;
  candidates: string[];
}

export interface PhraseTrace {
  input: string;
  output: string;
  words: { src: string; out: string; source: SegmentSource | undefined; candidates: string[] }[];
}

export interface EngineFacts {
  dictionaryWords: number;
  lexiconKeys: number;
  verbStems: number;
  wordPairs: number;
  constants: {
    DICT_CONFIDENT: number;
    DICT_FALLBACK: number;
    MAX_COST: number;
    RARITY_WEIGHT: number;
    FINAL_AI_COST: number;
    FINAL_A_YEH_COST: number;
    EZAFE_PENALTY: number;
    EZAFE_PENALTY_BEFORE_ADJECTIVE: number;
    PAIR_MARGIN: number;
    COLLOQUIAL_UN_PENALTY: number;
  };
  costs: CostTables;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** The canonicalisation rules in the order canonical() applies them, for display. */
function canonicalSteps(raw: string): [string, string][] {
  const rules: [string, (s: string) => string][] = [
    ['lowercase', (s) => s.toLowerCase()],
    ['ph→f · ck→k · x→kh · q→gh · w→v · c→k', (s) => s.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/x/g, 'kh').replace(/q/g, 'gh').replace(/w/g, 'v').replace(/c(?!h)/g, 'k')],
    ['oo/ou→u · ee→i', (s) => s.replace(/oo|ou/g, 'u').replace(/ee/g, 'i')],
    ['ViV→VyV', (s) => s.replace(/([aeiou])i(?=[aeiou])/g, '$1y')],
    ['-eh→-e', (s) => s.replace(/eh$/, 'e')],
  ];
  const out: [string, string][] = [];
  let s = raw;
  for (const [name, f] of rules) {
    const next = f(s);
    if (next !== s) out.push([name, next]);
    s = next;
  }
  // Keep the display honest: the steps must end where canonical() ends.
  if (s !== canonical(raw)) out.push(['…', canonical(raw)]);
  return out;
}

export function traceWord(input: string): WordTrace {
  addLeipzigPairs();
  const key = canonical(input);
  const units = parseUnits(key);
  const dict = getDictionary();
  const readings = lookupReadings(units, true);
  const hits = dict.lookup(key, 5, true).map((h): TraceHit => {
    const { reading } = bestReading(readings, h.fa);
    const t = alignmentTrace(reading.units, h.fa);
    const rarity = h.score - h.cost;
    return {
      fa: h.fa,
      cost: round(h.cost),
      rarity: round(rarity),
      score: round(h.score),
      rank: Math.max(0, Math.round(10 ** (rarity / RARITY_WEIGHT) - 1)),
      matrix: {
        units: reading.units,
        surcharge: reading.surcharge,
        cost: t.cost.map((r) => r.map((c) => (c >= 1e8 ? -1 : round(c)))),
        path: t.path,
        letters: t.letters,
      },
    };
  });
  const seg = convertText(input).find((s) => s.kind === 'word');
  return {
    input,
    key,
    steps: canonicalSteps(input),
    units,
    skeleton: pinglishSkeleton(key),
    hits,
    output: seg?.auto ?? '',
    source: seg?.source,
    candidates: seg?.candidates.slice(1, 6) ?? [],
  };
}

export function tracePhrase(input: string): PhraseTrace {
  addLeipzigPairs();
  const segs = convertText(input);
  return {
    input,
    output: segs.map((s) => s.auto).join(''),
    words: segs
      .filter((s) => s.kind === 'word')
      .map((s) => ({ src: s.src, out: s.auto, source: s.source, candidates: s.candidates.slice(1, 5) })),
  };
}

export interface EzafeCompare {
  input: string;
  whole?: { fa: string; score: number };
  stem?: { fa: string; score: number };
  penalty: number;
}

/**
 * The basic Ezafe comparison: the best whole-word reading against the stem plus EZAFE_PENALTY.
 * The engine adds context (adjectives, lexicon, time words, word pairs) on top of it.
 */
export function ezafeCompare(input: string): EzafeCompare {
  const c = canonical(input);
  const dict = getDictionary();
  const whole = dict.lookup(c, 1, true)[0];
  const stem = dict.lookup(c.slice(0, -1), 1)[0];
  return {
    input,
    whole: whole && { fa: whole.fa, score: round(whole.score) },
    stem: stem && { fa: stem.fa, score: round(stem.score) },
    penalty: EZAFE_PENALTY,
  };
}

/** Convert one input with the full engine (Leipzig pairs included, as in the app). */
export function convert(input: string): string {
  addLeipzigPairs();
  return convertText(input).map((s) => s.auto).join('');
}

let facts: EngineFacts | undefined;

export function engineFacts(): EngineFacts {
  if (facts) return facts;
  addLeipzigPairs();
  const stems = getVerbStems();
  facts = {
    dictionaryWords: new Set(getDictionaryWords()).size,
    lexiconKeys: DEFAULT_LEXICON.size,
    verbStems: stems.past.words.length,
    wordPairs: knownPairCount(),
    constants: {
      DICT_CONFIDENT,
      DICT_FALLBACK,
      MAX_COST,
      RARITY_WEIGHT,
      FINAL_AI_COST,
      FINAL_A_YEH_COST,
      EZAFE_PENALTY,
      EZAFE_PENALTY_BEFORE_ADJECTIVE,
      PAIR_MARGIN,
      COLLOQUIAL_UN_PENALTY,
    },
    costs: costTables(),
  };
  return facts;
}
