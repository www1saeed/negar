import { ADJECTIVES } from './adjectives';
import { canonical } from './canonical';
import type { LexLookup } from './lexicon';

export interface WordContext {
  /** A finite subjunctive complement can distinguish readiness from arrival. */
  subjunctiveComplement?: boolean;
  /** A source phrase headed by az, with no intervening object marker. */
  afterAz?: boolean;
  /** A space permits two words in the same editable span. A hyphen binds them. */
  spacedYe?: boolean;
  /** A marked direct object precedes a detached ye in the same clause. */
  objectBefore?: boolean;
  /** A following non-verb allows attached Ezafe unless the input ends in -eh. */
  ezafeNext?: boolean;
  /** A following verb rules out Ezafe, while the stem remains a candidate. */
  ezafeCandidateOnly?: boolean;
  /** The following word is an adjective (gole sorkh → گل سرخ). */
  beforeAdjective?: boolean;
  /** Key and Persian spelling of the next word (bade nahar → بعد ناهار). */
  nextKey?: string;
  nextFa?: string;
  /** Persian spelling of the word after the next word (paye man dard → درد). */
  afterNextFa?: string;
  afterNextKey?: string;
  /** A possessive ending on the word before the preceding predicate. */
  possessiveSubject?: boolean;
  /** Pinglish key of the word after afterNextFa, for compound predicates such as shekast khord. */
  thirdKey?: string;
  /** The preceding noun carries Ezafe, so this word can be attributive. */
  afterNoun?: boolean;
  /** A typed -eh indicates a final ه, as in badeh. */
  typedEh?: boolean;
  /** Distinguish a written p + ha from a literal f after canonicalization. */
  typedPluralAfterP?: boolean;
  /** Original double e before -ye can denote a final glottal stop and heh. */
  doubleEStem?: string;
  finalDoubleE?: boolean;
  /** The preceding word's learning key or Persian spelling. */
  prevWord?: string;
  beforePrev?: string;
  /** First conjunct across a standalone o or va. */
  coordinatedWith?: string;
  /**
   * Keep dare as داره before an mi- present (dare dars mikhune)
   * or after a subject with no other verb (in ketab dare aks).
   */
  keepProgressive?: boolean;
  /** Only punctuation, a line break or the end of the text follows (no word, number or literal). */
  clauseEnd?: boolean;
}

// Predicate nouns and modal adjectives take a clausal complement. With a
// nominal complement the same stems can take Ezafe instead.
const PREDICATES = new Set(['قرار', 'وقت', 'زمان', 'نوبت', 'لازم', 'بهتر', 'ممکن', 'مهم', 'معلوم', 'مشخص', 'درست', 'خوب', 'بد']);
const SUBJUNCTIVE = /^b(?:e|i|a|o)[a-z']+(?:am|im|id|in|an|and|ad|i|e)$/;
export const possessiveEnding = (key?: string) => !!key && /^.{3,}(?:m|t|sh|mun|tun|shun)$/.test(key);

export function predicateBoundary(stem: string, ctx: WordContext): boolean {
  if (ctx.typedEh || copulaNext(ctx)) return false;
  if (ctx.nextKey === 'ke' || ctx.nextFa === 'که') {
    return PREDICATES.has(stem) || ADJECTIVES.has(stem);
  }
  if (ctx.nextKey && SUBJUNCTIVE.test(ctx.nextKey) && ctx.ezafeCandidateOnly) return PREDICATES.has(stem);
  // An adverb between clauses can precede a compound verb.
  return possessiveEnding(ctx.prevWord) && /^(?:baadan|badan|alan|emruz|farda|hala)$/.test(ctx.nextKey ?? '') &&
    /^(?:ne)?mi.{3,}$/.test(ctx.thirdKey ?? '') && !ctx.afterNoun;
}

/** Nouns after which felan is the determiner فلان (felan shakhs → فلان شخص). */
const FELAN_NOUNS = [
  'shakhs', 'kas', 'kasi', 'adam', 'agha', 'aghaye', 'khanum', 'ja', 'jaye', 'chiz', 'chizi',
  'ruz', 'saat', 'tarikh', 'shahr', 'khiaban', 'mahale', 'sherkat', 'felan',
];

export const LEXICON_PAIRS: ReadonlyMap<string, string> = new Map([
  ['hat trik', 'هت'],
  ...['aval', 'dovom', 'sevom', 'chaharom', 'panjom', 'akhar', 'bala', 'payin', 'hamkaf'].map((floor): [string, string] => ['tebghe ' + floor, 'طبقه']),
  ['azaye omumi', 'عزای'],
  ['doste gol', 'دسته'],
  // barash khord → برش خورد (was cut), while barash on its own is colloquial براش (#50).
  ['barash khord', 'برش'],
  ['barash khorde', 'برش'],
  ['barash khordeh', 'برش'],
  // nane barbari → نان بربری, while nane on its own remains ننه.
  ['nane barbari', 'نان'],
  ['nane sangak', 'نان'],
  ['nane lavash', 'نان'],
  ['nane taftun', 'نان'],
  ['nane بربری', 'نان'],
  ['nane سنگک', 'نان'],
  ['nane لواش', 'نان'],
  ['nane تافتون', 'نان'],
  // felan before a noun is the determiner فلان ("so-and-so"), otherwise the adverb فعلاً (#36)
  ...FELAN_NOUNS.map((n): [string, string] => [`felan ${canonical(n)}`, 'فلان']),
]);

/** Reading selected by a specific preceding word (dar asal → در اصل). */
export const LEXICON_AFTER: ReadonlyMap<string, string> = new Map([
  ...['raise', 'rayise', 'modire', 'sazmane', 'mamure', 'agense'].map((head): [string, string] => [head + ' isi', 'آی‌اس‌آی']),
  ...['dar', 'az', 'ta', 'manande', 'mesle', 'chon'].map((w): [string, string] => [w + ' gozashte', 'گذشته']),
  // after a preposition or "and", felan is the determiner: be felan, felan va felan (#36)
  ...['be', 'az', 'ba', 'va', 'o', 'felan'].map((w): [string, string] => [`${w} felan`, 'فلان']),
  ['dar asal', 'اصل'],
  ['در asal', 'اصل'],
  ['nane barbari', 'بربری'],
  ['نان barbari', 'بربری'],
]);

/** Attributive reading after an Ezafe noun (hafteye gozashte → گذشته). */
const LEXICON_AFTER_NOUN: ReadonlyMap<string, string> = new Map([['gozashte', 'گذشته']]);

/** Nouns after which bad is بعد ("next"): hafteye bad → هفته‌ی بعد; ruze bad stays روز بد (#50). */
const NEXT_NOUNS = new Set(['hafteye', 'mahe', 'sale', 'dafeye', 'nobate', 'jalaseye', 'marhaleye', 'safheye', 'baziye', 'mosabegheye', 'doreye']);
const AFTER_NEXT_NOUN: ReadonlyMap<string, string> = new Map([['bad', 'بعد'], ['baad', 'بعد']]);

/** A following داشتن or بودن describes the noun: hafteye bad dashtam → هفته‌ی بد داشتم. */
const DESCRIBING_VERB = /^(?:na)?(?:dasht|bud)/;

/**
 * The attributive reading of a word after an Ezafe noun, if that noun selects one. Apostrophes in
 * the noun are ignored (daf'eye = dafeye).
 */
export function afterNounReading(word: string, noun: string, nextKey?: string): string | undefined {
  const n = noun.replace(/'/g, '');
  if (TIME_NOUNS_EZAFE.has(n) && LEXICON_AFTER_NOUN.has(word)) return LEXICON_AFTER_NOUN.get(word);
  if (NEXT_NOUNS.has(n) && !(nextKey !== undefined && DESCRIBING_VERB.test(nextKey))) return AFTER_NEXT_NOUN.get(word);
  return undefined;
}

/**
  * Time nouns with Ezafe make gozashte attributive (sale gozashte → سال گذشته).
  * After other nouns, it can remain the predicate (ruye miz ye name gozashte → نامه گذاشته).
 */
export const TIME_NOUNS_EZAFE = new Set([
  'fasle', 'faslhaye',
  'sale', 'mahe', 'hafteye', 'ruze', 'shabe', 'sobhe', 'asre', 'bare', 'dafeye', 'nobate',
  'gharne', 'daheye', 'doreye', 'zamane', 'jalaseye', 'zemestane', 'tabestane', 'bahare', 'paeize', 'paize',
  'salhaye', 'mahhaye', 'haftehaye', 'ruzhaye', 'shabhaye', 'saate', 'dighe', 'daghigheye',
]);

/** The following word already supplies the copula (abie ast → آبی است). */
const COPULA_KEYS = new Set(['ast', 'hast', 'nist', 'bud', 'nabud']);
const COPULA_FA = new Set(['است', 'هست', 'نیست', 'بود', 'نبود']);
export const copulaNext = (ctx: WordContext) =>
  (ctx.nextKey !== undefined && COPULA_KEYS.has(ctx.nextKey)) || (ctx.nextFa !== undefined && COPULA_FA.has(ctx.nextFa));

/** Without a following word or auxiliary, -e/-ie can mean "is" (u doste → دوسته). */
export function endOfClause(ctx: WordContext, preferVerb: boolean): boolean {
  return !preferVerb && ctx.nextKey === undefined && ctx.nextFa === undefined && !ctx.ezafeNext;
}

/** Lexical entries that act as colloquial progressive auxiliaries (dare → داره). */
export const PROGRESSIVE_AUX: ReadonlySet<string> = new Set(['dare']);

/** Readings such as بعد/قبل used with time expressions or از. */
export const TEMPORAL_READINGS = ['بعد', 'قبل'];

/** Time expressions that license Ezafe after بعد/قبل (bade nahar → بعد ناهار). */
const TIME_WORDS: ReadonlySet<string> = new Set(
  `ناهار شام صبحانه صبح ظهر عصر شب روز امروز دیروز فردا جنگ مدرسه کار درس کلاس امتحان دانشگاه
   مهمانی مهمونی تعطیلات تعطیلی عید سال ماه هفته ساعت دقیقه غذا ازدواج انقلاب مرگ فوت تولد سفر
   جلسه نماز بازی فیلم کنسرت عمل ظهور اینکه آن این بهار تابستان پاییز زمستان`.split(/\s+/).filter(Boolean),
);


/** Pronouns that affect the reading of bade (bade man → بعد من, kare bade man → کار بد من). */
export const PRONOUNS: ReadonlySet<string> = new Set(['من', 'تو', 'او', 'اون', 'ما', 'شما', 'ایشان', 'اونا']);

/**
  * بعد/قبل fit before time expressions. Before pronouns and از, they fit when
  * they do not follow a noun with Ezafe (in kare bad az nazare man → بد).
 */
export function temporalContext(ctx: WordContext): boolean {
  if (ctx.nextFa && TIME_WORDS.has(ctx.nextFa)) return true;
  if (ctx.afterNoun) return false;
  return ctx.nextKey === 'az' || (ctx.nextFa !== undefined && PRONOUNS.has(ctx.nextFa));
}

/** Prefer a temporal reading in temporal context and a noun outside an Ezafe phrase. */
export function chooseReading(readings: string[], ctx: WordContext): string {
  if (temporalContext(ctx)) {
    const temporal = readings.find((r) => TEMPORAL_READINGS.includes(r));
    if (temporal) return temporal;
  }
  const pool = readings.filter((r) => !TEMPORAL_READINGS.includes(r));
  const list = pool.length ? pool : readings;
  if (!ctx.afterNoun) return list.find((r) => !ADJECTIVES.has(r)) ?? list[0];
  return list[0];
}

/** Read the colloquial bade az, bad az and baad az as بعد از. */
export function temporalBeforeAz(c: string, lex: LexLookup, typedEh = false): string | null {
  // A typed -eh signals a final ه (badeh az angur → باده).
  const keys = [c, ...(!typedEh && /[^aeiou']e$/.test(c) ? [c.slice(0, -1)] : [])];
  for (const key of keys) {
    const entry = lex.get(key);
    const r = entry && [entry.fa, ...entry.alts].find((x) => TEMPORAL_READINGS.includes(x));
    if (r) return r;
  }
  return null;
}
