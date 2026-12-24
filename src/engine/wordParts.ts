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
const ENDING_KEYS = Object.keys(ENDINGS).sort((a, b) => b.length - a.length);

/** Persian ending after a learned stem, or undefined if the rest is not a plain ending. */
export function partEnding(stemFa: string, rest: string): string | undefined {
  // After a vowel letter the linking glide depends on the word, so leave it to the general rules.
  if (/[اوهی]$/.test(stemFa) && !/^(?:ha|tar)/.test(rest)) return undefined;
  return Object.hasOwn(ENDINGS, rest) ? ENDINGS[rest] : undefined;
}

const INFLECTED = /^(?:i|e|ye|a|o|u|an|ane|and|im|id|in|ast|ie|iye|ian)$/;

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
  if (parts?.get(stem)?.except?.has(key)) return false;
  const rest = key.slice(stem.length);
  return INFLECTED.test(rest) || Object.hasOwn(ENDINGS, rest) ||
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

/** Apply the longest matching end or middle part to an otherwise unknown word. */
export function applyWordParts(
  key: string, lex: LexLookup, parts: ReadonlyMap<string, WordPart>, stems?: ReadonlyMap<string, string>,
): string | undefined {
  let best: { key: string; at: number; part: WordPart; tail: string } | undefined;
  for (const [partKey, part] of parts) {
    if ((!part.end && !part.middle) || partKey.length >= key.length || part.except?.has(key)) continue;
    if (best && best.key.length >= partKey.length) continue;
    if (part.end && partKey.length >= MIN_PART.end) {
      const ending = key.endsWith(partKey) ? '' : ENDING_KEYS.find((e) => key.endsWith(partKey + e));
      if (ending !== undefined) {
        const at = key.length - ending.length - partKey.length;
        const tail = ending && partEnding(part.fa, ending);
        if (at >= 2 && tail !== undefined) {
          best = { key: partKey, at, part, tail };
          continue;
        }
      }
    }
    if (part.middle && partKey.length >= MIN_PART.middle) {
      const at = key.indexOf(partKey, 1);
      const rest = at < 0 ? '' : key.slice(at + partKey.length);
      if (at >= 2 && rest) best = { key: partKey, at, part, tail: partEnding(part.fa, rest) ?? around(rest, lex, stems) };
    }
  }
  if (!best || VERBAL.has(key.slice(0, best.at)) || isKnownWord(key, lex)) return undefined;
  const { at, part, tail } = best;
  const before = key.slice(0, at);
  const prefix = Object.hasOwn(PREFIXES, before) ? PREFIXES[before] : undefined;
  const text = part.join && prefix ? prefix.replace(ZWNJ, '') : prefix ?? around(before, lex, stems);
  // Letters such as د and ر do not connect, so the parts stay legible without a ZWNJ.
  const head = text + (part.join ? SEPARATOR[part.join] : prefix || /[اآدذرزژو\u200C]$/.test(text) ? '' : ZWNJ);
  return cleanZwnj(head + part.fa + tail);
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
