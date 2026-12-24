/** Word parts chosen by the user: a learned spelling reused at the start, inside or at the end of longer words. */
import { canonical } from './canonical';
import { DICT_CONFIDENT, dictBest } from './dictionary';
import type { LexLookup } from './lexicon';
import { cleanZwnj, ZWNJ } from './orthography';
import { transliterate } from './translit';

export type PartJoin = 'none' | 'zwnj' | 'space';

export interface WordPart {
  fa: string;
  start?: boolean;
  middle?: boolean;
  end?: boolean;
  /** Separator before a middle or end part. By default a ZWNJ keeps connecting letters of a compound apart. */
  join?: PartJoin;
  /** Canonical keys of longer words this part must not change. */
  except?: ReadonlySet<string>;
}

/** Short parts match too many unrelated words. */
export const MIN_PART = { start: 3, middle: 4, end: 3 } as const;

const POSSESSIVES: Record<string, string> = {
  am: 'م', at: 'ت', et: 'ت', ash: 'ش', esh: 'ش',
  amun: 'مون', emun: 'مون', mun: 'مون', etun: 'تون', atun: 'تون', tun: 'تون', eshun: 'شون', ashun: 'شون', shun: 'شون',
  eman: 'مان', etan: 'تان', eshan: 'شان',
};
const ENDINGS: Record<string, string> = {
  ...POSSESSIVES,
  i: 'ی', ha: ZWNJ + 'ها', haye: ZWNJ + 'های', hai: ZWNJ + 'هایی', tar: ZWNJ + 'تر', tarin: ZWNJ + 'ترین',
};
for (const [key, fa] of Object.entries({ ...POSSESSIVES, sh: 'ش' })) ENDINGS['i' + key] = 'ی' + fa;
for (const [key, fa] of Object.entries({ m: 'م', t: 'ت', sh: 'ش', mun: 'مون', tun: 'تون', shun: 'شون' })) {
  ENDINGS['ha' + key] = ZWNJ + 'ها' + fa;
}
ENDINGS.iha = 'ی' + ZWNJ + 'ها';
ENDINGS.ihaye = 'ی' + ZWNJ + 'های';

/** Persian ending after a learned stem, or undefined if the rest is not a plain ending. */
export function partEnding(stemFa: string, rest: string): string | undefined {
  // After a vowel letter the linking glide depends on the word, so leave it to the general rules.
  if (/[اوهی]$/.test(stemFa) && !/^(?:ha|tar)/.test(rest)) return undefined;
  return Object.hasOwn(ENDINGS, rest) ? ENDINGS[rest] : undefined;
}

const INFLECTED = /^(?:i|e|ye|a|o|u|an|ane|and|im|id|in|ast|ie|iye|ian)$/;

/** Endings that follow a vowel without a linking one: rezam, sinayi. */
const AFTER_VOWEL = /^(?:m|t|sh|mun|tun|shun|yi|ei|yam|yat|yash|ro|ra)$/;

const isEnding = (stem: string, rest: string): boolean =>
  INFLECTED.test(rest) || Object.hasOwn(ENDINGS, rest) || (/[aeiou]$/.test(stem) && AFTER_VOWEL.test(rest));

/** Exceptions also cover the word with an attached Ezafe. */
const isExcepted = (part: WordPart, key: string): boolean =>
  !!part.except && (part.except.has(key) || part.except.has(key.replace(/y?e$/, '')));

const PREFIXES: Record<string, string> = {
  bi: 'بی' + ZWNJ, na: 'نا', ham: 'هم', khosh: 'خوش' + ZWNJ, kam: 'کم' + ZWNJ, por: 'پر', bad: 'بد', pish: 'پیش' + ZWNJ,
};

/** A whole word the engine already knows. Word parts must not change it. */
export function isKnownWord(key: string, lex: LexLookup): boolean {
  if (lex.get(key)) return true;
  const hit = lex.dict?.lookup(key, 1)[0];
  return hit !== undefined && hit.cost <= DICT_CONFIDENT;
}

/** The longest part marked as a word start for this longer key. */
function startPart(key: string, stems: ReadonlyMap<string, string>): string | undefined {
  let best: string | undefined;
  for (const stem of stems.keys()) {
    if (stem.length < key.length && key.startsWith(stem) && (!best || stem.length > best.length)) best = stem;
  }
  return best;
}

/**
 * May a learned word start change this longer word? Endings such as -i and -ha always
 * inflect the start. Otherwise a known word keeps its spelling (dar → دار, but darya → دریا).
 */
export function startApplies(
  key: string, lex: LexLookup, stems: ReadonlyMap<string, string>, parts: ReadonlyMap<string, WordPart> | undefined, plain: string,
): boolean {
  if (stems.has(key)) return true;
  const stem = startPart(key, stems);
  if (!stem) return true;
  const part = parts?.get(stem);
  if (part && isExcepted(part, key)) return false;
  return isEnding(stem, key.slice(stem.length)) ||
    // The general rules may already use the learned spelling (حاتمی‌زاده).
    (!isKnownWord(key, lex) && !plain.startsWith(stems.get(stem)!));
}

const SEPARATOR: Record<PartJoin, string> = { none: '', zwnj: ZWNJ, space: ' ' };
/** Verb prefixes before a word belong to verb morphology. */
const VERBAL = new Set(['mi', 'nemi']);

/** Spell the text around a part: a prefix, another learned start, a known word or the letter rules. */
function around(key: string, lex: LexLookup, stems: ReadonlyMap<string, string> | undefined): string {
  return stems?.get(key) ?? lex.get(key)?.fa ?? dictBest(lex.dict, key) ?? transliterate(key).text;
}

/** The spelling of a word up to and including a learned end or middle part. */
export interface PartStem {
  key: string;
  fa: string;
  /** The join was chosen explicitly, so it may respace a word the engine already knows. */
  joined: boolean;
  /** Only an inflectional ending follows the part, so knowing the stem means knowing the word. */
  inflected: boolean;
}

/**
 * Resolve the longest end or middle part of a word to a derived stem. The general rules then
 * treat it like a learned stem and add Ezafe, plural and other endings.
 */
export function partStem(
  key: string, lex: LexLookup, parts: ReadonlyMap<string, WordPart>, stems: ReadonlyMap<string, string> | undefined,
  byRule: (key: string) => boolean,
): PartStem | undefined {
  let best: { size: number; at: number; part: WordPart; atEnd: boolean } | undefined;
  for (const [partKey, part] of parts) {
    if ((!part.end && !part.middle) || partKey.length >= key.length || (best && best.size >= partKey.length)) continue;
    // Search from the end, where an end part sits.
    const at = key.lastIndexOf(partKey);
    if (at < 2) continue;
    const rest = key.slice(at + partKey.length);
    const atEnd = !rest || isEnding(partKey, rest);
    if (!(atEnd && part.end && partKey.length >= MIN_PART.end) && !(rest && part.middle && partKey.length >= MIN_PART.middle)) continue;
    const stemKey = key.slice(0, at + partKey.length);
    if (isExcepted(part, key) || part.except?.has(stemKey)) continue;
    // Words known to the dictionary or to morphology keep their spelling (dar: madar, saz: besazam).
    if (!part.join && (isKnownWord(key, lex) || isKnownWord(stemKey, lex) ||
      (!byRule(key) && (!atEnd || !byRule(stemKey))))) continue;
    best = { size: partKey.length, at, part, atEnd };
  }
  if (!best) return undefined;
  const { at, part, size, atEnd } = best;
  // A longer learned start already covers this part.
  const start = stems && startPart(key, stems);
  const before = key.slice(0, at);
  if ((start && start.length >= at + size) || VERBAL.has(before)) return undefined;
  const prefix = Object.hasOwn(PREFIXES, before) ? PREFIXES[before] : undefined;
  const text = part.join && prefix ? prefix.replace(ZWNJ, '') : prefix ?? around(before, lex, stems);
  // Letters such as د and ر do not connect, so the parts stay legible without a ZWNJ.
  const head = text + (part.join ? SEPARATOR[part.join] : prefix || /[اآدذرزژو\u200C]$/.test(text) ? '' : ZWNJ);
  return { key: key.slice(0, at + size), fa: cleanZwnj(head + part.fa), joined: part.join !== undefined, inflected: atEnd };
}

/** Example spellings that show where a part applies, for a preview before saving. */
export function partExamples(key: string, part: Pick<WordPart, 'start' | 'middle' | 'end'>): string[] {
  const k = canonical(key);
  return [
    ...(part.start ? [k + 'i', k + 'ha', k + 'am'] : []),
    ...(part.end ? ['bi' + k, 'ham' + k, 'ham' + k + 'i'] : []),
    ...(part.middle ? ['ham' + k + 'gar', 'bi' + k + 'i'] : []),
  ].filter((v, i, all) => all.indexOf(v) === i);
}
