/**
 * A light analysis of Persian word forms: is a word a dictionary word, or a dictionary word with
 * prefixes and endings (کتاب‌هایمان, می‌روم, نرفته‌اند, بزرگ‌ترین)? Used to tell words the recognizer
 * got wrong from inflected forms the word list does not hold.
 */
import { ZWNJ, type Lexicon } from './lexicon.js';

export interface Analysis {
  prefix: string;
  stem: string;
  /** Endings as written, half-spaces included (‌هایمان). */
  suffix: string;
  /** The stem is a verb stem, not a dictionary word. */
  verb: boolean;
}

/** Verb prefixes, with and without half-space; ب/ن only before a verb stem. */
const VERB_PREFIXES = ['نمی' + ZWNJ, 'می' + ZWNJ, 'نمی', 'می', 'ب', 'ن'];

/**
 * Noun and adjective endings with their slot: endings follow each other in slot order
 * (plural 1, comparative 2, ی 3, possessive 4, copula 5), so کتاب‌هایمان and بزرگ‌تری are words
 * and قلبشی is not. Longest first, so هایمان wins over ها.
 */
const NOUN_SLOTS: Record<string, number> = {
  'هایمان': 4, 'هایتان': 4, 'هایشان': 4, 'هایم': 4, 'هایت': 4, 'هایش': 4, 'هایی': 3, 'های': 1, 'ها': 1,
  'ترین': 2, 'تر': 2, 'یمان': 4, 'یتان': 4, 'یشان': 4, 'مان': 4, 'تان': 4, 'شان': 4,
  'ایم': 5, 'اید': 5, 'اند': 5, 'ام': 5, 'ات': 4, 'اش': 4, 'یی': 3, 'ای': 5, 'گان': 1, 'یان': 1, 'ان': 1,
  'ی': 3, 'م': 4, 'ت': 4, 'ش': 4, 'است': 5, 'ست': 5,
};
/** Words after which the copula is written ست: کجاست, اوست, خداست. */
const SHORT_COPULA_HOSTS = new Set(['کجا', 'او', 'اینجا', 'آنجا', 'همین‌جا', 'خدا', 'شما', 'آن‌ها', 'این‌ها', 'آنها', 'اینها', 'چرا']);
const NOUN_ENDINGS = Object.keys(NOUN_SLOTS).sort((a, b) => b.length - a.length);
const slotOf = (ending: string) => NOUN_SLOTS[ending.replace(ZWNJ, '')] ?? 0;

/** Personal endings after a verb stem; ه makes the past participle (رفته). */
const VERB_ENDINGS = ['ایم', 'اید', 'اند', 'ام', 'ای', 'است', 'یم', 'ید', 'ند', 'ی', 'م', 'د', 'ه', 'ن', 'ین'];

/**
 * Endings in a row on a noun. Two cover most real forms (دوستانمان, بزرگ‌ترینش); a third mostly
 * explains away letter sequences that are no words (کش + تر + ی + م). Only a copula may come
 * third: همکار + ان + مان + اند, نزدیک + ترین + مان + اند.
 */
const MAX_ENDINGS = 2;
const COPULA_SLOT = 5;

/** Diacritics and tatweel: حتماً is حتما. */
const MARKS = /[\u064b-\u0670\u0640]/g;

function splitEnding(word: string, endings: readonly string[]): [string, string][] {
  const out: [string, string][] = [];
  for (const e of endings) {
    if (!word.endsWith(e) || word.length - e.length < 2) continue;
    let rest = word.slice(0, -e.length);
    let ending = e;
    if (rest.endsWith(ZWNJ)) {
      rest = rest.slice(0, -1);
      ending = ZWNJ + e;
    }
    out.push([rest, ending]);
  }
  return out;
}

function nounStem(
  lex: Lexicon,
  word: string,
  depth: number,
  maxSlot = 6,
  limit = MAX_ENDINGS,
): { stem: string; suffix: string } | null {
  if (lex.has(word)) return { stem: word, suffix: '' };
  if (depth >= limit) return null;
  for (const [rest, ending] of splitEnding(word, NOUN_ENDINGS)) {
    const slot = slotOf(ending);
    if (slot >= maxSlot) continue;
    // خانه‌ام: the ه of the stem stays. Plural -یان after a vowel (دانشجویان, آقایان) and
    // -گان for a final ه (پرندگان ← پرنده) change the stem's spelling.
    const bare = ending.replace(ZWNJ, '');
    if (bare === 'یان' && !/[اوی]$/.test(rest)) continue;
    // The copula loses its ا after a vowel letter: این‌هاست, کجاست, اوست. Only after a plural or
    // a few common words, or any word ending in ا/و would pass (باست, توست).
    if (bare === 'ست' && (ending.startsWith(ZWNJ) || !(rest.endsWith('ها') || SHORT_COPULA_HOSTS.has(rest)))) continue;
    const stems = bare === 'گان' ? [rest + 'ه', rest] : [rest];
    for (const s of stems) {
      // The last ending a copula: one more ending fits before it.
      const inner = nounStem(lex, s, depth + 1, slot, depth === 0 && slot === COPULA_SLOT ? MAX_ENDINGS + 1 : limit);
      if (inner) return { stem: inner.stem, suffix: inner.suffix + rest.slice(s.length) + ending };
    }
  }
  return null;
}

function verbStem(lex: Lexicon, word: string): { stem: string; suffix: string } | null {
  if (lex.presentStems.has(word) || lex.pastStems.has(word)) return { stem: word, suffix: '' };
  for (const [rest, ending] of splitEnding(word, VERB_ENDINGS)) {
    // Glide: گوید ← گو + ی + د, آید ← آ + ی + د.
    const stems = rest.endsWith('ی') ? [rest, rest.slice(0, -1)] : [rest];
    for (const s of stems) {
      const past = lex.pastStems.has(s);
      if (!past && !lex.presentStems.has(s)) continue;
      if (ending.endsWith('ه') && !past) continue;
      return { stem: s, suffix: rest.slice(s.length) + ending };
    }
    // Perfect: رفته‌ام, رفته‌اند.
    if (rest.endsWith('ه') && lex.pastStems.has(rest.slice(0, -1))) {
      return { stem: rest.slice(0, -1), suffix: 'ه' + ending };
    }
  }
  return null;
}

/** How a word is built, or null if it is neither a dictionary word nor a known inflection. */
export function analyze(lex: Lexicon, written: string): Analysis | null {
  if (lex.has(written)) return { prefix: '', stem: written, suffix: '', verb: false };
  // An adverb with tanwin from an Arabic noun: حتماً, لطفاً, قبلاً, تقریباً.
  if (written.endsWith('اً') && written.length >= 4 && lex.has(written.slice(0, -2))) {
    return { prefix: '', stem: written.slice(0, -2), suffix: 'اً', verb: false };
  }
  const word = written.replace(MARKS, '');
  if (!word) return null;
  if (word !== written && lex.has(word)) return { prefix: '', stem: word, suffix: '', verb: false };
  for (const p of VERB_PREFIXES) {
    if (!word.startsWith(p) || word.length - p.length < 1) continue;
    const rest = word.slice(p.length);
    // آ after ب or ن is written یا: بیا, نیامد, بیاورید.
    const glide = (p === 'ب' || p === 'ن') && rest.startsWith('یا') ? 'آ' + rest.slice(2) : undefined;
    const v = verbStem(lex, rest) ?? (glide ? verbStem(lex, glide) : null);
    if (v) return { prefix: p, stem: v.stem, suffix: v.suffix, verb: true };
  }
  // A bare past stem is the 3rd person past: بود, رفت, شد.
  if (lex.pastStems.has(word)) return { prefix: '', stem: word, suffix: '', verb: true };
  const v = verbStem(lex, word);
  if (v && v.suffix) return { prefix: '', stem: v.stem, suffix: v.suffix, verb: true };
  const n = nounStem(lex, word, 0);
  if (n) return { prefix: '', stem: n.stem, suffix: n.suffix, verb: false };
  // بی‌ + noun: بی‌کار, بی‌پولی.
  if (word.startsWith('بی' + ZWNJ)) {
    const inner = nounStem(lex, word.slice(3), 0);
    if (inner) return { prefix: 'بی' + ZWNJ, stem: inner.stem, suffix: inner.suffix, verb: false };
  }
  // A compound written with a half-space whose parts are words: هیچ‌وقت, کتاب‌خوان.
  const parts = word.split(ZWNJ);
  if (parts.length === 2 && parts.every((part) => part.length >= 2 && lex.has(part))) {
    return { prefix: '', stem: word, suffix: '', verb: false };
  }
  return null;
}

export const isKnown = (lex: Lexicon, word: string) => analyze(lex, word) !== null;

/** Possible personal endings of a verb form, as [rest, ending]: فهمیدم → [فهمید, م]. */
export function verbEndingSplits(word: string): [string, string][] {
  return splitEnding(word, VERB_ENDINGS).filter(([, ending]) => !ending.startsWith(ZWNJ));
}

/** Possible noun endings of a word, as [rest, ending] (ending as written), the word itself first. */
export function endingSplits(word: string): [string, string][] {
  const out: [string, string][] = [[word, '']];
  for (const [rest, ending] of splitEnding(word, NOUN_ENDINGS)) {
    out.push([rest, ending]);
    for (const [inner, e2] of splitEnding(rest, NOUN_ENDINGS)) {
      if (slotOf(e2) < slotOf(ending)) out.push([inner, e2 + ending]);
    }
  }
  return out;
}
