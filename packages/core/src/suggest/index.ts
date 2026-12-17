/**
 * @1irani/negar/suggest – word suggestions for Persian text, for example speech recognizer output.
 *
 * For every Persian word: the most likely spelling, alternatives, how sure the choice is and why.
 * Words that sound alike (صد/سد), words outside the dictionary, words run together or split apart
 * and colloquial forms are covered. Offline, no dependencies; the word list loads on first use.
 */
import { writtenForm } from './colloquial.js';
import { getLexicon, ZWNJ, type Lexicon } from './lexicon.js';
import { analyze, endingSplits, isKnown } from './morph.js';

export { soundKey } from './lexicon.js';

export type SuggestionReason =
  /** Not a dictionary word or a known inflection of one. */
  | 'unknown'
  /** Other dictionary words sound the same. */
  | 'homophone'
  /** Probably two words written together. */
  | 'split'
  /** Probably one word written apart (spans two words). */
  | 'merge'
  /** Spoken form; candidates hold the written form. */
  | 'colloquial'
  /** From a correction the user made before. */
  | 'learned';

export interface WordSuggestion {
  /** Offsets into the text (end exclusive); a merge suggestion spans two words. */
  start: number;
  end: number;
  /** The word as written in the text. */
  text: string;
  /** The most likely spelling; may differ from text. */
  best: string;
  /** Other spellings, most likely first; text is among them when best differs. */
  candidates: string[];
  /** How sure best is, 0–1. */
  confidence: number;
  reasons: SuggestionReason[];
  /** Worth a second look: confidence below 0.75 and something to choose from. */
  uncertain: boolean;
}

/** A learned correction for a word, with the neighbouring words as context (as in Negar). */
export type LearnedLookup = (word: string, prev?: string, next?: string) => string | undefined;

export interface SuggestOptions {
  learned?: LearnedLookup;
  /** Colloquial words: leave them, offer the written form (default) or use it as best. */
  colloquial?: 'off' | 'offer' | 'replace';
  /** Candidates per word, default 6. */
  maxCandidates?: number;
}

export const UNCERTAIN_BELOW = 0.75;

/** Persian letters, diacritics, tatweel and half-space: what a word is made of. */
const WORD = /[ء-غف-يً-ٰٟٱ-ۓـ‌]+/g;

interface Token {
  start: number;
  end: number;
  text: string;
}

function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(WORD)) {
    let start = m.index;
    let word = m[0];
    while (word.startsWith(ZWNJ)) {
      word = word.slice(1);
      start++;
    }
    word = word.replace(/‌+$/, '');
    if (word) out.push({ start, end: start + word.length, text: word });
  }
  return out;
}

interface Option {
  value: string;
  weight: number;
  reason?: SuggestionReason;
}

/** Weight of a dictionary word by frequency: common words are more likely. */
const freq = (lex: Lexicon, word: string) => 1 / ((lex.rank(word) ?? 30000) + 50);

/** A word not in the dictionary still might be right (a name, a rare form). */
const UNKNOWN_WEIGHT = 1 / 30050;
/** Context: the word forms a frequent pair with a neighbour. */
const PAIR_BONUS = 4;
/** A known word gives way to a sound-alike only if that is this many times more likely. */
const SWITCH_FACTOR = 8;
/** The same, when only the sound-alike forms a frequent pair with a neighbour. */
const CONTEXT_SWITCH_FACTOR = 2;
/** Split halves above this rank are not offered. */
const SPLIT_MAX_RANK = 10000;
/** Weight factor of a weak split; any weight below the limit marks a weak one. */
const WEAK_SPLIT = 1e-3;
const WEAK_SPLIT_LIMIT = 1 / (SPLIT_MAX_RANK + 50);

/** Attach an ending to a stem, with a half-space after a final ه (خانه‌ها). */
function attach(stem: string, ending: string): string {
  if (!ending || ending.startsWith(ZWNJ)) return stem + ending;
  return stem.endsWith('ه') ? stem + ZWNJ + ending : stem + ending;
}

function contextBonus(lex: Lexicon, word: string, prev?: string, next?: string): number {
  return lex.isPair(prev, word) || lex.isPair(word, next) ? PAIR_BONUS : 1;
}

/** Dictionary words that sound like the word, carried over to its inflection. */
function soundAlikeOptions(lex: Lexicon, word: string, prev?: string, next?: string): Option[] {
  const out: Option[] = [];
  const seen = new Set<string>([word]);
  const bare = (w: string) => w.replace(/\u200c/g, '');
  const add = (stem: string, value: string, factor = 1) => {
    // آنها/آن‌ها differ only in the half-space: a spelling variant, not another word.
    if (seen.has(value) || bare(value) === bare(word)) return;
    seen.add(value);
    const weight = freq(lex, stem) * factor * contextBonus(lex, value, prev, next);
    out.push({ value, weight, reason: 'homophone' });
  };
  // The whole word first (خاست → خواست), then the same stem with the word's endings.
  for (const alt of lex.soundAlikes(word)) add(alt, alt);
  const a = analyze(lex, word);
  if (a && !a.verb) {
    for (const alt of lex.soundAlikes(a.stem)) if (alt !== a.stem) add(alt, a.prefix + attach(alt, a.suffix));
  } else if (!a) {
    // Reading an ending into an unknown word is a guess: such candidates count half.
    for (const [rest, ending] of endingSplits(word).slice(1)) {
      for (const alt of lex.soundAlikes(rest)) if (alt !== rest) add(alt, attach(alt, ending), 0.5);
    }
  }
  return out;
}

/** Two known words run together: بابابزرگ → بابا بزرگ (or with a half-space if listed so). */
function splitOptions(lex: Lexicon, word: string): Option[] {
  if (word.length < 4 || word.includes(ZWNJ)) return [];
  const out: Option[] = [];
  for (let i = 2; i <= word.length - 2; i++) {
    const left = word.slice(0, i);
    const right = word.slice(i);
    const la = analyze(lex, left);
    const ra = analyze(lex, right);
    // Rare halves split almost any word (پارک → پا رک): only fairly common ones count.
    if (!la || !ra || (lex.rank(la.stem) ?? 0) > SPLIT_MAX_RANK || (lex.rank(ra.stem) ?? 0) > SPLIT_MAX_RANK) continue;
    const half = left + ZWNJ + right;
    const spaced = `${left} ${right}`;
    const paired = lex.isPair(left, right);
    const strong = paired || (left.length >= 3 && right.length >= 3 && Math.max(lex.rank(la.stem) ?? 0, lex.rank(ra.stem) ?? 0) < 3000);
    const weight = Math.sqrt(freq(lex, la.stem) * freq(lex, ra.stem)) * (paired ? PAIR_BONUS : 1) * (strong ? 1 : WEAK_SPLIT);
    // Both spellings: هیچ وقت and هیچ‌وقت; the listed one first.
    const forms = lex.has(half) ? [half, spaced] : [spaced, half];
    out.push({ value: forms[0], weight, reason: 'split' }, { value: forms[1], weight: weight * 0.99, reason: 'split' });
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, 4);
}

/** Similar frequent words, one letter off: the recognizer misheard a sound. */
function editOptions(lex: Lexicon, word: string): Option[] {
  return lex
    .oneEditAway(word)
    .slice(0, 5)
    .map((value) => ({ value, weight: freq(lex, value) * 0.3, reason: 'unknown' as const }));
}

function uniqueValues(options: Option[], exclude: string): string[] {
  const seen = new Set<string>([exclude]);
  const out: string[] = [];
  for (const o of options) {
    if (seen.has(o.value)) continue;
    seen.add(o.value);
    out.push(o.value);
  }
  return out;
}

function suggestWord(
  lex: Lexicon,
  token: Token,
  prev: string | undefined,
  next: string | undefined,
  opts: Required<Pick<SuggestOptions, 'colloquial' | 'maxCandidates'>> & SuggestOptions,
): WordSuggestion {
  const { text } = token;
  const result = (best: string, options: Option[], confidence: number, reasons: SuggestionReason[]) => {
    const all = best === text ? options : [{ value: text, weight: 0 }, ...options];
    const candidates = uniqueValues(all, best).slice(0, opts.maxCandidates);
    return {
      start: token.start,
      end: token.end,
      text,
      best,
      candidates,
      confidence: Math.round(confidence * 100) / 100,
      reasons,
      uncertain: confidence < UNCERTAIN_BELOW && candidates.length > 0,
    };
  };

  const learned = opts.learned?.(text, prev, next);
  if (learned && learned !== text) return result(learned, [], 1, ['learned']);

  const homophones = soundAlikeOptions(lex, text, prev, next);
  const written = opts.colloquial === 'off' ? undefined : writtenForm(lex, text);
  if (written) {
    const spoken = { value: text, weight: 1 };
    const form = { value: written, weight: 1, reason: 'colloquial' as const };
    return opts.colloquial === 'replace'
      ? result(written, [spoken, ...homophones], 0.9, ['colloquial'])
      : result(text, [form, ...homophones], 0.9, ['colloquial']);
  }

  const known = isKnown(lex, text);
  if (known) {
    const a = analyze(lex, text)!;
    const own = (a.verb ? 1 / 1000 : freq(lex, a.stem)) * contextBonus(lex, text, prev, next);
    if (!homophones.length) return result(text, [], 1, []);
    homophones.sort((x, y) => y.weight - x.weight);
    const total = own + homophones.reduce((s, o) => s + o.weight, 0);
    const top = homophones[0];
    // A neighbour that pairs with the sound-alike but not with the word lowers the bar: سد تومان → صد.
    const context = contextBonus(lex, top.value, prev, next) > contextBonus(lex, text, prev, next);
    if (top.weight > own * (context ? CONTEXT_SWITCH_FACTOR : SWITCH_FACTOR)) {
      return result(top.value, homophones, top.weight / total, ['homophone']);
    }
    return result(text, homophones, own / total, ['homophone']);
  }

  // Not a known word: a sound-alike is the best guess, then a split, else keep it and offer edits.
  const splits = splitOptions(lex, text);
  if (homophones.length) {
    homophones.sort((x, y) => y.weight - x.weight);
    const options = [...homophones, ...splits];
    const total = UNKNOWN_WEIGHT + options.reduce((s, o) => s + o.weight, 0);
    const top = homophones[0];
    return result(top.value, options, Math.min(0.95, top.weight / total), ['unknown', 'homophone']);
  }
  const edits = editOptions(lex, text);
  if (splits.length) {
    const top = splits[0];
    const options = [...splits, ...edits];
    // A strong split (a known pair, or two common words of three letters or more) is the best
    // guess. A weak one is only offered: the word is more likely one the dictionary lacks.
    return top.weight >= WEAK_SPLIT_LIMIT
      ? result(top.value, options, 0.6, ['unknown', 'split'])
      : result(text, options, 0.8, ['unknown', 'split']);
  }
  if (edits.length) return result(text, edits, 0.3, ['unknown']);
  // Nothing close: most likely a name or a foreign word, so leave it.
  return result(text, [], 0.8, ['unknown']);
}

/** One word written apart: هیچ وقت → هیچ‌وقت, بی کار → بی‌کار, when a part is not a word alone. */
function mergedForm(lex: Lexicon, a: string, b: string): string | undefined {
  if (isKnown(lex, a) && isKnown(lex, b)) return undefined;
  const half = a + ZWNJ + b;
  if (lex.has(half)) return half;
  if (lex.has(a + b)) return a + b;
  if (isKnown(lex, half)) return half;
  if (isKnown(lex, a + b)) return a + b;
  return undefined;
}

/**
 * Suggestions for every Persian word of the text, in order. Words the analysis is sure about come
 * back with best === text, confidence 1 and no candidates.
 */
/** Words count as neighbours only with nothing but spaces between them: no sentence end, number or Latin word. */
const NEIGHBOURS = /^[ \t\u200c]+$/;

export function suggest(text: string, options: SuggestOptions = {}): WordSuggestion[] {
  const lex = getLexicon();
  const opts = { colloquial: 'offer' as const, maxCandidates: 6, ...options };
  const tokens = tokenize(text);
  const near = (a: Token | undefined, b: Token | undefined) => !!a && !!b && NEIGHBOURS.test(text.slice(a.end, b.start));
  const prevOf = (i: number) => (near(tokens[i - 1], tokens[i]) ? tokens[i - 1].text : undefined);
  const nextOf = (i: number) => (near(tokens[i], tokens[i + 1]) ? tokens[i + 1].text : undefined);
  const out: WordSuggestion[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const n = tokens[i + 1];
    // A learned correction for either word wins over joining them.
    const learnedHere = (j: number) => opts.learned?.(tokens[j].text, prevOf(j), nextOf(j)) !== undefined;
    if (n && text.slice(t.end, n.start) === ' ' && !learnedHere(i) && !learnedHere(i + 1)) {
      const merged = mergedForm(lex, t.text, n.text);
      if (merged) {
        const written = text.slice(t.start, n.end);
        out.push({
          start: t.start,
          end: n.end,
          text: written,
          best: merged,
          candidates: [written].slice(0, opts.maxCandidates),
          confidence: 0.8,
          reasons: ['merge'],
          uncertain: false,
        });
        i++;
        continue;
      }
    }
    out.push(suggestWord(lex, t, prevOf(i), nextOf(i), opts));
  }
  return out;
}

/** The text with every suggestion's best spelling applied (or only those the filter keeps). */
export function applySuggestions(
  text: string,
  words: readonly WordSuggestion[],
  keep: (w: WordSuggestion) => boolean = () => true,
): string {
  let out = text;
  for (const w of [...words].sort((a, b) => b.start - a.start)) {
    if (w.best !== w.text && keep(w)) out = out.slice(0, w.start) + w.best + out.slice(w.end);
  }
  return out;
}

/** Whether the word is a dictionary word or a known inflection of one. */
export function isKnownWord(word: string): boolean {
  return isKnown(getLexicon(), word);
}
