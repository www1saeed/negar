/**
 * Virastar rules for text that is already in Persian script (e.g. speech recognition output):
 * half-spaces, punctuation and spacing. Every rule is a pure function and idempotent.
 */
import { mapPunctuation, ZWNJ } from './orthography.js';

/** Persian letters (Arabic block letters used in Persian plus پ چ ژ گ ک ی). */
const L = '[\\u0621-\\u063A\\u0641-\\u064A\\u067E\\u0686\\u0698\\u06A9\\u06AF\\u06CC]';
/** End of a word: end of text, whitespace, punctuation or a half-space before the next suffix. */
const END = '(?=$|[\\s\\u200C،؛؟.!:,;?)»\\]])';

const HA_SUFFIXES = ['هایشان', 'هایتان', 'هایمان', 'هایش', 'هایت', 'هایم', 'هایی', 'های', 'ها'];
const COMPARATIVE_SUFFIXES = ['ترین', 'تری', 'تر'];
const AFTER_HE_SUFFIXES = ['ایم', 'اید', 'اند', 'ام', 'ای', 'ی'];

/** Horizontal whitespace only: line and paragraph breaks are never turned into half-spaces. */
const GAP = '[ \\t\\u00A0]+';

const PREFIX_MI = new RegExp(`(^|[\\s(«])(ن?می)${GAP}(?=${L})`, 'gu');
// Lookbehinds instead of captured letters: a matched suffix can itself be the letter before the
// next suffix ("کتاب ها ها"), so one pass handles chains and a second pass changes nothing.
const SUFFIX_HA = new RegExp(`(?<=${L})${GAP}(${HA_SUFFIXES.join('|')})${END}`, 'gu');
const SUFFIX_TAR = new RegExp(`(?<=${L})${GAP}(${COMPARATIVE_SUFFIXES.join('|')})${END}`, 'gu');
const SUFFIX_AFTER_HE = new RegExp(`(?<=${L}ه)${GAP}(${AFTER_HE_SUFFIXES.join('|')})${END}`, 'gu');

/** «می رود» → «می‌رود», «کتاب ها» → «کتاب‌ها», «بزرگ تر» → «بزرگ‌تر», «خسته ام» → «خسته‌ام». */
export function insertHalfSpaces(text: string): string {
  return text
    .replace(PREFIX_MI, `$1$2${ZWNJ}`)
    .replace(SUFFIX_HA, `${ZWNJ}$1`)
    .replace(SUFFIX_TAR, `${ZWNJ}$1`)
    .replace(SUFFIX_AFTER_HE, `${ZWNJ}$1`);
}

const PERSIAN_CONTEXT = new RegExp(`(${L}|[۰-۹])(\\s*)([,;?%])`, 'gu');

/**
 * Latin , ; ? % → ، ؛ ؟ ٪ when they follow Persian text, so Latin snippets stay intact.
 * Then: no space before punctuation, one space after it before a Persian letter.
 */
export function fixPunctuation(text: string): string {
  return text
    .replace(
      PERSIAN_CONTEXT,
      (_m, before: string, _space: string, p: string) => before + mapPunctuation(p),
    )
    .replace(/[ \t]+([،؛؟!:.٪)»])/gu, '$1')
    .replace(new RegExp(`([،؛؟!:])(?=${L}|[۰-۹«(])`, 'gu'), '$1 ')
    .replace(new RegExp(`(${L})\\.(?=${L})`, 'gu'), '$1. ')
    .replace(/([«(])[ \t]+/gu, '$1');
}

/** Collapse runs of spaces/tabs, trim every line, at most one empty line in a row. */
export function fixSpacing(text: string): string {
  return text
    .replace(/[ \t\u00A0]+/gu, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim();
}
