/**
 * @1irani/negar/suggest – word suggestions for Persian text, for example speech recognizer output.
 *
 * For every Persian word: the most likely spelling, alternatives, how sure the choice is and why.
 * Words that sound alike (صد/سد), words outside the dictionary, words run together or split apart
 * and colloquial forms are covered. Offline, no dependencies; the word list loads on first use.
 */
import { writtenForm } from './colloquial.js';
import { ContextModel } from './context.js';
import { getLexicon, soundKey, ZWNJ, type Lexicon } from './lexicon.js';
import { analyze, endingSplits, isKnown, verbEndingSplits, type Analysis } from './morph.js';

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
  | 'learned'
  /** A known word, but its neighbours make a similar word much likelier (needs the context model). */
  | 'context';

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
  /**
   * The word as written is a dictionary word, a known inflection of one or a known colloquial
   * form. A merge suggestion (two words written apart) is not known.
   */
  known: boolean;
  /**
   * Worth a second look: confidence below 0.75 and something to choose from. With
   * `mark: 'unknown'` also every word kept as written that is not known, even with nothing to offer.
   */
  uncertain: boolean;
}

/** A learned correction for a word, with the neighbouring words as context (as in Negar). */
export type LearnedLookup = (word: string, prev?: string, next?: string) => string | undefined;

/**
 * Which words are uncertain: only those in real doubt with something to choose from (default), or
 * additionally every word the dictionary does not know (for speech recognizer output, where an
 * unknown word is more often misheard than a name).
 */
export type MarkMode = 'doubtful' | 'unknown';

export interface SuggestOptions {
  learned?: LearnedLookup;
  /** Colloquial words: leave them, offer the written form (default) or use it as best. */
  colloquial?: 'off' | 'offer' | 'replace';
  /** Candidates per word, default 6. */
  maxCandidates?: number;
  /** Default "doubtful". */
  mark?: MarkMode;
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
  /** For an edit: how far it is from the word (see editCost). */
  cost?: number;
  /** For a split: both halves are words as they stand, or the pair is a known one. */
  whole?: boolean;
  /**
   * A weaker reading, offered but never best by itself and no rival of a sound-alike: a sound-alike
   * that rests on an ending read into an unknown word (مسلت as مثل + ت), a split with an edit in one
   * half, or a word found by collapsing a doubled letter.
   */
  guess?: boolean;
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

let contextModel: ContextModel | undefined;
let contextLoading: Promise<void> | undefined;

/**
 * Loads the context model (about 2.3 MB, a separate chunk for bundlers): suggest() then weighs words
 * by their neighbours, flags known words that hardly fit their context and marks a sound-alike only
 * when the context prefers it. Call it once, early; suggest() works without it.
 * Data built for another word list is skipped (contextModelLoaded() stays false, as with the pair
 * data); if the chunk cannot be loaded the promise rejects and a later call tries again.
 */
export function loadContextModel(): Promise<void> {
  return (contextLoading ??= import('./data/contextData.js').then(
    (data) => {
      const lex = getLexicon();
      if (data.CONTEXT_DICTIONARY === lex.listFingerprint) contextModel = new ContextModel(data, lex);
    },
    (error: unknown) => {
      contextLoading = undefined;
      throw error;
    },
  ));
}

/** Whether loadContextModel() has finished. */
export function contextModelLoaded(): boolean {
  return contextModel !== undefined;
}

/** Lift of a word by its neighbours: below 1 hardly fits, above 1 fits well; undefined without the model. */
const liftOf = (word: string, prev?: string, next?: string) => contextModel?.lift(word, prev, next);

/** How strongly the lift of the context model changes a weight (its square root). */
const LIFT_POWER = 0.5;

function contextBonus(lex: Lexicon, word: string, prev?: string, next?: string): number {
  const lift = liftOf(word, prev, next);
  if (lift !== undefined) return lift ** LIFT_POWER;
  return lex.isPair(prev, word) || lex.isPair(word, next) ? PAIR_BONUS : 1;
}

/** The context prefers another word only if its lift is this many times the word's. */
const PREFERS = 4;
/** A known word is open to doubt only if its context does not support it (lift at most this). */
const POOR_FIT = 1;
/** A similar word flags a known word if it is this many times likelier in context. */
const REAL_WORD_FACTOR = 8;
/** Edit cost searched for a better-fitting word: one plain edit plus a sound-alike letter (سرای → صدای). */
const CONTEXT_EDIT_COST = 1.25;

/**
 * A known word that hardly fits its neighbours, where a similar word fits much better: اشکال in
 * اشکال لانه جاسوسی, where اشغال is meant. Only with the context model; the word is kept and marked.
 */
function contextOptions(lex: Lexicon, word: string, prev?: string, next?: string): Option[] {
  const model = contextModel;
  // Two-letter words (او/از) are too short, and one neighbour says less than two.
  if (!model || letters(word) < 3 || !model.countOf(word)) return [];
  const own = liftOf(word, prev, next);
  if (own === undefined || own > POOR_FIT) return [];
  // The bar follows the neighbours the model knows, not those in the text.
  const needed = model.neighboursKnown(prev, next) === 2 ? PREFERS : PREFERS * 4;
  // A bigram cannot judge person and number: دیدم/دیده, کردم/کرد stay (the news corpus prefers the third person).
  const ownAnalysis = analyze(lex, word);
  const bare = (w: string) => w.replace(/^(نمی|می|ن|ب)\u200c?/, '');
  /** Another inflection of the same word: same stem, or (for a verb) only the ending or a prefix differs. */
  const inflection = (value: string) => {
    const a = analyze(lex, value);
    if (a && ownAnalysis && a.stem === ownAnalysis.stem) return true;
    if (!ownAnalysis?.verb && !a?.verb) return false;
    const [x, y] = [bare(word), bare(value)].sort((p, q) => p.length - q.length);
    return y.startsWith(x.slice(0, -1)) && y.length - x.length <= 2;
  };
  // Corpus counts, not dictionary ranks: verb forms (شد, یافت) have no rank.
  const ownWeight = model.countOf(word) * own;
  const out: Option[] = [];
  const seen = new Set<string>([word]);
  const consider = (value: string, cost: number) => {
    if (seen.has(value)) return;
    seen.add(value);
    if (inflection(value)) return;
    const lift = liftOf(value, prev, next);
    if (lift === undefined || lift < own * needed) return;
    const weight = model.countOf(value) * EDIT_FACTOR ** cost * lift;
    if (weight >= ownWeight * REAL_WORD_FACTOR) out.push({ value, weight, cost, reason: 'context' });
  };
  for (const alt of lex.soundAlikes(word)) consider(alt, 0);
  for (const s of lex.similar(word, CONTEXT_EDIT_COST)) if (isKnown(lex, s.word)) consider(s.word, s.cost);
  return out.sort((a, b) => b.weight - a.weight).slice(0, EDITS);
}

/** Dictionary words that sound like the word, carried over to its inflection. */
function soundAlikeOptions(lex: Lexicon, word: string, prev?: string, next?: string): Option[] {
  const out: Option[] = [];
  const seen = new Set<string>([word]);
  // Half-spaces and diacritics only change the spelling: آنها/آن‌ها, حتماً/حتما.
  const bare = (w: string) => w.replace(/[\u200c\u064b-\u0670\u0640]/g, '');
  const add = (stem: string, value: string, factor = 1, guess = false) => {
    if (seen.has(value) || bare(value) === bare(word)) return;
    seen.add(value);
    const weight = freq(lex, stem) * factor * contextBonus(lex, value, prev, next);
    out.push({ value, weight, reason: 'homophone', guess });
  };
  // The whole word first (خاست → خواست), then the same stem with the word's endings.
  for (const alt of lex.soundAlikes(word)) add(alt, alt);
  const a = analyze(lex, word);
  if (a && !a.verb) {
    for (const alt of lex.soundAlikes(a.stem)) if (alt !== a.stem) add(alt, a.prefix + attach(alt, a.suffix));
  } else if (!a) {
    // Reading an ending into an unknown word is a guess: such candidates count half.
    for (const [rest, ending] of endingSplits(word).slice(1)) {
      for (const alt of lex.soundAlikes(rest)) if (alt !== rest) add(alt, attach(alt, ending), 0.5, true);
    }
  }
  return out;
}

/** Letters endings can add to a word: ‌هایمان‌اند. */
const MAX_ENDING_LETTERS = 12;

/** A half of a split that is a word as it stands, not a noun with a one-letter possessive. */
const plainHalf = (a: Analysis) => a.verb || !['م', 'ت', 'ش'].includes(a.suffix.replace(ZWNJ, ''));

/** Two known words run together: بابابزرگ → بابا بزرگ (or with a half-space if listed so). */
function splitOptions(lex: Lexicon, word: string): Option[] {
  if (word.length < 4 || word.includes(ZWNJ)) return [];
  const out: Option[] = [];
  // A half is a listed word with a few endings at most: a long joined token is not tried at
  // every position.
  const longest = lex.longestWord + MAX_ENDING_LETTERS;
  for (let i = Math.max(2, word.length - longest); i <= Math.min(word.length - 2, longest); i++) {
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
    // A half read as a noun plus a one-letter possessive (شکارت = شکار + ت) is a guess: offered,
    // never best. Verb forms (من رفتم) and other endings (کتاب‌ها) count as words.
    const whole = paired || (plainHalf(la) && plainHalf(ra));
    out.push(
      { value: forms[0], weight, reason: 'split', whole },
      { value: forms[1], weight: weight * 0.99, reason: 'split', whole },
    );
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, 4);
}

/** Weight factor per unit of edit cost: one plain edit makes a word 0.3 times as likely. */
const EDIT_FACTOR = 0.3;
/** Edit cost searched: one plain edit for short words, a little more for longer ones. */
const maxEditCost = (word: string) => (soundKey(word).length >= 5 ? 1.5 : 1);
const EDITS = 5;
/** Edits up to this cost make an unknown word doubtful by default. */
const CLOSE_EDIT = 1;
/** An unknown word is replaced by a sound-alike only if that is this many times likelier than any other option. */
const CLEAR_MARGIN = 1;
/** Letters of a word: diacritics, tatweel and half-spaces do not count. */
const letters = (word: string) => word.replace(/[\u200c\u064b-\u0670\u0640]/g, '').length;
/** Confidence of an unknown word kept because no option is clearly best. */
const DOUBTFUL = 0.5;

/**
 * Similar frequent words: the recognizer misheard a sound, dropped a vowel or got a letter wrong
 * (بیمرستن → بیمارستان, فهمیتم → فهمیدم). The word as a whole first, then the stem before an ending,
 * with the ending put back; such a form must be a known word.
 */
function editOptions(lex: Lexicon, word: string, prev?: string, next?: string): Option[] {
  const best = new Map<string, Option>();
  const add = (value: string, stem: string, cost: number, factor: number, guess = false) => {
    if (value === word) return;
    const weight = freq(lex, stem) * EDIT_FACTOR ** cost * factor * contextBonus(lex, value, prev, next);
    if (weight > (best.get(value)?.weight ?? 0)) best.set(value, { value, weight, cost, reason: 'unknown', guess });
  };
  // The index holds bare verb stems for the ending search below; as a whole word only a form
  // that stands on its own (آهنج is a stem, no word).
  for (const s of lex.similar(word, maxEditCost(word))) if (isKnown(lex, s.word)) add(s.word, s.word, s.cost, 1);
  // The stem before a noun ending gets the ending back as a noun does (خانه‌ام); a verb stem
  // plainly (فهمیت‌م → فهمیدم). Reading a noun ending into an unknown word is a guess (کیوشنتر is no
  // کیوان + تر): it counts as half an edit more.
  const stems: [string, (w: string) => string, number][] = [
    ...endingSplits(word).slice(1).map(([rest, ending]): [string, (w: string) => string, number] => [rest, (w) => attach(w, ending), 0.5]),
    ...verbEndingSplits(word).map(([rest, ending]): [string, (w: string) => string, number] => [rest, (w) => w + ending, 0]),
  ];
  for (const [rest, form, extra] of stems) {
    if (rest.length < 2) continue;
    for (const s of lex.similar(rest, maxEditCost(rest))) {
      const value = form(s.word);
      if (isKnown(lex, value)) add(value, s.word, s.cost + extra, 0.5);
    }
  }
  // A letter written twice inside a word (جاسوسسی, ناپااک, مععظه): a recognizer artefact,
  // collapsed cheaply. Not at the start: ططبیق is a misheard تطبیق, not طبیق. Some words really
  // have a doubled letter (مقرر, محقق), so these are offered but never a rival of a sound-alike.
  const collapsed = word[0] + word.slice(1).replace(/(.)\1+/gu, '$1');
  if (collapsed !== word && collapsed.length >= 2) {
    const extra = COLLAPSE_COST * (word.length - collapsed.length);
    const own = analyze(lex, collapsed);
    if (own) add(collapsed, own.stem, extra, 1, true);
    for (const s of lex.similar(collapsed, maxEditCost(collapsed))) {
      if (isKnown(lex, s.word)) add(s.word, s.word, s.cost + extra, 1, true);
    }
  }
  const yeh = finalYehOption(lex, word, prev, next);
  if (yeh) add(yeh.value, analyze(lex, yeh.value)!.stem, FINAL_YEH_COST, 1);
  for (const o of mergedEditOptions(lex, word)) if (o.weight > (best.get(o.value)?.weight ?? 0)) best.set(o.value, o);
  return [...best.values()].sort((a, b) => b.weight - a.weight).slice(0, EDITS);
}

/** Final ی heard as ه: کمه → کمی, دلواپسه → دلواپسی (also next to the colloquial reading کم است). */
function finalYehOption(lex: Lexicon, word: string, prev?: string, next?: string): Option | undefined {
  // Not after ی: حقیقتیه is حقیقتی است, and حقیقتیی is no word.
  if (word.length < 3 || !word.endsWith('ه') || word.endsWith('یه')) return undefined;
  const value = word.slice(0, -1) + 'ی';
  const a = analyze(lex, value);
  if (!a) return undefined;
  const weight = freq(lex, a.stem) * EDIT_FACTOR ** FINAL_YEH_COST * contextBonus(lex, value, prev, next);
  return { value, weight, cost: FINAL_YEH_COST, reason: 'unknown' };
}

/** Cost per letter of a doubled letter collapsed. */
const COLLAPSE_COST = 0.2;
/** Cost of a final ه read as ی. */
const FINAL_YEH_COST = 0.4;
/** Edit cost allowed in one half of two words run together. */
const MERGED_EDIT_COST = 0.6;
/**
 * The half heard right must be one of these short, frequent words: recognizers run them into the
 * next or previous word. A free choice of half splits almost any long word into noise.
 */
const MERGED_ANCHORS = new Set(['به', 'با', 'که', 'از', 'در', 'این', 'آن', 'هم', 'تو', 'من', 'او', 'ما', 'را', 'یک', 'یه', 'کسی', 'چه', 'هر', 'بی', 'نه', 'دو', 'سه']);
/** A split and an edit are two mistakes at once: such an option counts this much less. */
const MERGED_FACTOR = 0.1;
const MERGED_MAX_LENGTH = 12;

/**
 * Two words run together where one half was misheard too: کسیخم → کسی هم, بهاد → به یاد. One half
 * must be a common word as written, the other a cheap edit away from a word. Never best by itself.
 */
function mergedEditOptions(lex: Lexicon, word: string): Option[] {
  // Long tokens are several words or none: not worth a search at every position.
  if (word.length < 4 || word.length > MERGED_MAX_LENGTH || word.includes(ZWNJ)) return [];
  const out: Option[] = [];
  for (let i = 2; i <= word.length - 2; i++) {
    const halves = [word.slice(0, i), word.slice(i)];
    for (const exact of [0, 1]) {
      const sure = halves[exact];
      if (!MERGED_ANCHORS.has(sure)) continue;
      for (const s of lex.similar(halves[1 - exact], MERGED_EDIT_COST)) {
        if ((lex.rank(s.word) ?? Infinity) > SPLIT_MAX_RANK) continue;
        const pair = exact === 0 ? [sure, s.word] : [s.word, sure];
        // Joined, the pair is a word: that word is the better reading (ناپااک → ناپاک, not نا پاک).
        if (isKnown(lex, pair.join(''))) continue;
        const paired = lex.isPair(pair[0], pair[1]);
        const weight =
          Math.sqrt(freq(lex, pair[0]) * freq(lex, pair[1])) * EDIT_FACTOR ** s.cost * MERGED_FACTOR * (paired ? PAIR_BONUS : 1);
        // The split counts as one more edit: such an option alone never makes a word doubtful.
        out.push({ value: pair.join(' '), weight, cost: s.cost + 1, reason: 'split', guess: true });
      }
    }
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, 2);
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
  opts: Required<Pick<SuggestOptions, 'colloquial' | 'maxCandidates' | 'mark'>> & SuggestOptions,
): WordSuggestion {
  const { text } = token;
  const written = opts.colloquial === 'off' ? undefined : writtenForm(lex, text);
  const known = !!written || isKnown(lex, text);
  const result = (best: string, options: Option[], confidence: number, reasons: SuggestionReason[]) => {
    const all = best === text ? options : [{ value: text, weight: 0 }, ...options];
    const candidates = uniqueValues(all, best).slice(0, opts.maxCandidates);
    // Strict marking: an unknown word kept as written is worth a look even with nothing to offer.
    const unknownKept = opts.mark === 'unknown' && !known && best === text;
    return {
      start: token.start,
      end: token.end,
      text,
      best,
      candidates,
      confidence: Math.round(confidence * 100) / 100,
      reasons,
      known,
      uncertain: (confidence < UNCERTAIN_BELOW && candidates.length > 0) || unknownKept,
    };
  };

  const learned = opts.learned?.(text, prev, next);
  if (learned && learned !== text) return result(learned, [], 1, ['learned']);

  const homophones = soundAlikeOptions(lex, text, prev, next);
  if (written) {
    const spoken = { value: text, weight: 1 };
    const form = { value: written, weight: 1, reason: 'colloquial' as const };
    // کمه may be کم است or a misheard کمی: offer both.
    const yeh = written === `${text.slice(0, -1)} است` ? finalYehOption(lex, text, prev, next) : undefined;
    if (yeh) homophones.unshift(yeh);
    return opts.colloquial === 'replace'
      ? result(written, [spoken, ...homophones], 0.9, ['colloquial'])
      : result(text, [form, ...homophones], 0.9, ['colloquial']);
  }

  if (known) {
    const a = analyze(lex, text)!;
    const base = a.verb ? 1 / 1000 : freq(lex, a.stem);
    const own = base * contextBonus(lex, text, prev, next);
    const ownLift = liftOf(text, prev, next);
    // A written word the model does not know (most inflected forms, names like مانوی) has no evidence
    // either way: whether it is replaced is decided as without the model, from frequencies and the
    // frequent pairs, so the context never pushes it out (مانوی → معنوی). It may still be marked.
    const unseen = contextModel !== undefined && !contextModel.countOf(text) && ownLift !== undefined;
    homophones.sort((x, y) => y.weight - x.weight);
    const top = homophones[0];
    const topLift = top && liftOf(top.value, prev, next);
    // A lift counts as evidence only if the model knows both words: a sound-alike it does not know
    // (most inflected forms) has the backoff, not a measured lift.
    const measured = !unseen && ownLift !== undefined && topLift !== undefined && contextModel!.countOf(top.value) > 0;
    // Without a measured lift for both words, the model has no evidence for the choice: replacing and
    // marking are decided as without it (also when only the sound-alike is missing from the model).
    const fallback = top !== undefined && ownLift !== undefined && !measured;
    const pairBonus = (w: string) => (lex.isPair(prev, w) || lex.isPair(w, next) ? PAIR_BONUS : 1);
    /** A weight as without the model: its context factor replaced by the frequent-pair bonus. */
    const neutral = (o: Option) => (o.weight / contextBonus(lex, o.value, prev, next)) * pairBonus(o.value);
    const ownForSwitch = fallback ? base * pairBonus(text) : own;
    // The fallback picks its winner by the neutral weights too, as without the model (صمع → سما).
    const winner = fallback ? homophones.reduce((w, o) => (neutral(o) > neutral(w) ? o : w)) : top;
    const topForSwitch = winner && (fallback ? neutral(winner) : winner.weight);
    const totalNeutral = fallback ? ownForSwitch + homophones.reduce((s, o) => s + neutral(o), 0) : 0;
    // A neighbour that pairs with the sound-alike but not with the word lowers the bar: سد تومان → صد.
    const context =
      top !== undefined &&
      (measured
        ? topLift > ownLift * PREFERS
        : fallback
          ? pairBonus(winner!.value) > pairBonus(text)
          : contextBonus(lex, top.value, prev, next) > contextBonus(lex, text, prev, next));
    const total = own + homophones.reduce((s, o) => s + o.weight, 0);
    // A clear sound-alike replaces the word first; only then may the context merely mark it.
    if (winner && topForSwitch! > ownForSwitch * (context ? CONTEXT_SWITCH_FACTOR : SWITCH_FACTOR)) {
      // Confidence from the same weights as the decision, so loading the model does not flip uncertain.
      return result(winner.value, homophones, fallback ? topForSwitch! / totalNeutral : winner.weight / total, ['homophone']);
    }
    // With the context model: a known word that hardly fits, next to a similar word that does.
    const misfit = contextOptions(lex, text, prev, next);
    if (misfit.length) return result(text, [...misfit, ...homophones], DOUBTFUL, ['context']);
    if (!top) return result(text, [], 1, []);
    // With lifts for both words, a sound-alike is a doubt only when the context prefers it (آمریکا,
    // حرم, عازم and علی are not marked without evidence); it is still offered. Frequencies alone decide
    // only where the model has no lift for the written word.
    if (measured && !context) return result(text, homophones, Math.max(own / total, UNCERTAIN_BELOW), ['homophone']);
    // Without evidence from the model, the frequencies alone mark the word, as without the model.
    if (fallback) {
      return result(text, homophones, ownForSwitch / totalNeutral, ['homophone']);
    }
    return result(text, homophones, own / total, ['homophone']);
  }

  // Not a known word: a sound-alike is the best guess, then a split, else keep it and offer edits.
  // Clients may apply best without asking, so best changes the word only when the choice is clear;
  // otherwise the word stays, is doubtful and the options are offered.
  const splits = splitOptions(lex, text);
  const edits = editOptions(lex, text, prev, next);
  if (homophones.length) {
    homophones.sort((x, y) => y.weight - x.weight);
    const options = [...homophones, ...splits];
    const total = UNKNOWN_WEIGHT + options.reduce((s, o) => s + o.weight, 0);
    const top = homophones[0];
    // Rivals are other words: an edit may reach the sound-alike itself.
    // A split guessed with an edit in one half (see mergedEditOptions) is too weak to be a rival.
    const rivals = [...homophones.slice(1), ...splits, ...edits].filter((o) => o.value !== top.value && !o.guess);
    const rival = Math.max(0, ...rivals.map((o) => o.weight));
    // A two-letter word sounds like too many others (سط: ست, but also صف).
    if (letters(text) >= 3 && !top.guess && top.weight > CLEAR_MARGIN * rival) {
      return result(top.value, options, Math.min(0.95, top.weight / total), ['unknown', 'homophone']);
    }
    // Weaker readings (collapsed doubles, guessed splits) after the sound-alikes and plain edits.
    const offered = [...options, ...edits].sort((x, y) => Number(!!x.guess) - Number(!!y.guess) || y.weight - x.weight);
    return result(text, offered, DOUBTFUL, ['unknown', 'homophone']);
  }
  if (splits.length) {
    const top = splits[0];
    // A strong split (a known pair, or two common words of three letters or more) is the best
    // guess, if both halves are words as they stand. A weak one is only offered: the word is more
    // likely one the dictionary lacks, unless a close word is likelier still (بزرک: بز رک, but بزرگ).
    if (top.weight >= WEAK_SPLIT_LIMIT) {
      // A close word at least as likely beats the split (کتبخانه: کتابخانه, not کتب خانه).
      const rival = edits.find((o) => !o.guess && o.weight >= top.weight);
      if (top.whole && !rival) return result(top.value, [...splits, ...edits], 0.6, ['unknown', 'split']);
      const offered = [...splits, ...edits].sort((x, y) => y.weight - x.weight);
      return result(text, offered, DOUBTFUL, rival ? ['unknown'] : ['unknown', 'split']);
    }
    const edit = edits.find((o) => o.cost! <= CLOSE_EDIT && o.weight > top.weight);
    return edit
      ? result(text, [...edits, ...splits], 0.3, ['unknown'])
      : result(text, [...splits, ...edits], 0.8, ['unknown', 'split']);
  }
  // A close word (one plain edit or less) puts the word in doubt; farther ones are only offered.
  if (edits.length) return result(text, edits, edits.some((o) => o.cost! <= CLOSE_EDIT) ? 0.3 : 0.8, ['unknown']);
  // Nothing close: most likely a name or a foreign word, so leave it.
  return result(text, [], 0.8, ['unknown']);
}

const PERFECT_ENDINGS = new Set(['اند', 'ایم', 'اید']);

/** One word written apart: هیچ وقت → هیچ‌وقت, بی کار → بی‌کار, when a part is not a word alone. */
function mergedForm(lex: Lexicon, a: string, b: string): string | undefined {
  // اند is a word of its own, but after a participle or a noun it belongs to it: نوشته اند, خوب اند.
  const perfect = PERFECT_ENDINGS.has(b);
  if (!perfect && isKnown(lex, a) && isKnown(lex, b)) return undefined;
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
  const opts = { colloquial: 'offer' as const, maxCandidates: 6, mark: 'doubtful' as const, ...options };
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
          known: false,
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

export interface CandidatesOptions {
  /** The neighbouring words, for context. */
  prev?: string;
  next?: string;
  /** Default 8. */
  max?: number;
  /** Offer the written form of a colloquial word, default true. */
  colloquial?: boolean;
}

/**
 * Other spellings for any word, also one that looks right, most likely first: the written form of
 * a colloquial word, words that sound the same, similar words a recognizer could have misheard and
 * two words written together. For a word the user wants to change although nothing marked it.
 * Costs more than suggest() for one word; meant for one word at a time, on request.
 */
export function candidatesFor(word: string, options: CandidatesOptions = {}): string[] {
  const text = word.trim().replace(/^\u200c+|\u200c+$/g, '');
  if (!text) return [];
  const lex = getLexicon();
  const { prev, next, max = 8, colloquial = true } = options;
  const written = colloquial ? writtenForm(lex, text) : undefined;
  // Sound-alikes first (nothing but the spelling changes), then the nearest words; a weak split
  // of a known word (بیمار ستان) is noise.
  const byWeight = (a: Option, b: Option) => b.weight - a.weight;
  const known = isKnown(lex, text);
  const homophones = soundAlikeOptions(lex, text, prev, next).sort(byWeight);
  const splits = splitOptions(lex, text).filter((o) => !known || o.weight >= WEAK_SPLIT_LIMIT);
  const near = [...editOptions(lex, text, prev, next), ...splits].sort(byWeight);
  const first = written ? [{ value: written, weight: 1 }] : [];
  return uniqueValues([...first, ...homophones, ...near], text).slice(0, max);
}
