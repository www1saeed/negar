/**
 * Benchmark for @1irani/negar/suggest.
 *
 * Sentence sets, each with the correct text (same words, some misheard):
 * - cases.jsonl: sound-alike letters or one letter off
 * - asr-cases.jsonl: harder recognizer errors: dropped vowels, two letters off, misheard endings
 *
 * - flagged: the word got a different best spelling or is marked uncertain
 * - precision: flagged words that really were wrong
 * - recall: wrong words that were flagged
 * - top-1: wrong words whose best spelling is the correct one
 * - top-k: wrong words whose correct spelling is best or among the candidates
 *
 * Word sets:
 * - nonsense-words.txt: letter sequences that are no Persian words; how many are reported as
 *   unknown, and how many are flagged by default and with `mark: 'unknown'`
 * - real words: every Persian word of the reference texts of the conversion benchmark (bench/data,
 *   without names, loanwords and colloquial or chat forms); how many are reported as known
 */
import { readdirSync, readFileSync } from 'node:fs';
import { suggest, type SuggestOptions } from '../../packages/core/src/suggest/index';

export interface SuggestCase {
  input: string;
  expected: string;
}

export interface SuggestMetrics {
  words: number;
  errors: number;
  flagged: number;
  precision: number;
  recall: number;
  top1: number;
  topK: number;
  misses: string[];
  falseFlags: string[];
}

export function loadCases(file = new URL('./cases.jsonl', import.meta.url)): SuggestCase[] {
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as SuggestCase);
}

export const loadAsrCases = () => loadCases(new URL('./asr-cases.jsonl', import.meta.url));
export const loadContextCases = () => loadCases(new URL('./context-cases.jsonl', import.meta.url));

export function loadNonsense(): string[] {
  return readFileSync(new URL('./nonsense-words.txt', import.meta.url), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

/** Categories of the conversion benchmark whose references are standard written Persian. */
const STANDARD = ['words', 'verbs', 'ezafe', 'zwnj', 'sentences', 'numbers-punctuation'];

/** Every distinct Persian word of the standard reference texts of the conversion benchmark. */
export function loadRealWords(): string[] {
  const dir = new URL('../data/', import.meta.url);
  const words = new Set<string>();
  for (const file of readdirSync(dir).filter((f) => STANDARD.includes(f.replace(/\.jsonl$/, '')))) {
    for (const line of readFileSync(new URL(file, dir), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const { reference } = JSON.parse(line) as { reference: string };
      for (const w of suggest(reference, { colloquial: 'off' })) if (!w.text.includes(' ')) words.add(w.text);
    }
  }
  return [...words];
}

/** The standard reference sentences of the conversion benchmark: correct text in context. */
export function loadRealSentences(): string[] {
  const dir = new URL('../data/', import.meta.url);
  const out: string[] = [];
  for (const file of readdirSync(dir).filter((f) => STANDARD.includes(f.replace(/\.jsonl$/, '')))) {
    for (const line of readFileSync(new URL(file, dir), 'utf8').split('\n')) {
      if (line.trim()) out.push((JSON.parse(line) as { reference: string }).reference);
    }
  }
  return out;
}

const ratio = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 1000 : 1);

export function evaluate(cases: readonly SuggestCase[], options: SuggestOptions = {}): SuggestMetrics {
  let words = 0;
  let errors = 0;
  let flagged = 0;
  let truePositives = 0;
  let top1 = 0;
  let topK = 0;
  const misses: string[] = [];
  const falseFlags: string[] = [];
  for (const c of cases) {
    const input = c.input.split(' ');
    const expected = c.expected.split(' ');
    // Score word by word: merge and split suggestions change the word count and are left out here.
    const byStart = new Map(suggest(c.input, { colloquial: 'off', ...options }).map((s) => [s.start, s]));
    let offset = 0;
    input.forEach((word, i) => {
      const s = byStart.get(offset);
      offset += word.length + 1;
      words++;
      const wrong = word !== expected[i];
      const flag = !!s && s.text === word && (s.best !== word || s.uncertain);
      if (wrong) errors++;
      if (flag) flagged++;
      if (wrong && flag) truePositives++;
      if (wrong && s?.best === expected[i]) top1++;
      if (wrong && s && [s.best, ...s.candidates].includes(expected[i])) topK++;
      if (wrong && !flag) misses.push(`${word} (${expected[i]})`);
      if (!wrong && flag) falseFlags.push(`${word} → ${s.best}`);
    });
  }
  return {
    words,
    errors,
    flagged,
    precision: ratio(truePositives, flagged),
    recall: ratio(truePositives, errors),
    top1: ratio(top1, errors),
    topK: ratio(topK, errors),
    misses,
    falseFlags,
  };
}

export interface WordSetMetrics {
  words: number;
  /** Share reported as known. */
  known: number;
  /** Share flagged (best differs or uncertain) with the default marking. */
  flagged: number;
  /** Share flagged with `mark: 'unknown'`. */
  flaggedStrict: number;
  /** Words reported as known. */
  knownWords: string[];
  /** Words flagged with `mark: 'unknown'`. */
  flaggedWords: string[];
}

export function evaluateWords(words: readonly string[]): WordSetMetrics {
  const flags = (mark: SuggestOptions['mark']) =>
    words.map((w) => suggest(w, { colloquial: 'off', mark })[0]).map((s) => !!s && (s.best !== s.text || s.uncertain));
  const known = words.filter((w) => suggest(w, { colloquial: 'off' })[0]?.known);
  const lenient = flags('doubtful');
  const strict = flags('unknown');
  return {
    words: words.length,
    known: ratio(known.length, words.length),
    flagged: ratio(lenient.filter(Boolean).length, words.length),
    flaggedStrict: ratio(strict.filter(Boolean).length, words.length),
    knownWords: known,
    flaggedWords: words.filter((_, i) => strict[i]),
  };
}

function report(name: string, m: SuggestMetrics) {
  console.log(`${name}: words ${m.words}, errors ${m.errors}, flagged ${m.flagged}`);
  console.log(`  precision ${m.precision}  recall ${m.recall}  top-1 ${m.top1}  top-k ${m.topK}`);
  if (m.misses.length) console.log(`  missed: ${m.misses.join('، ')}`);
  if (m.falseFlags.length) console.log(`  false flags: ${m.falseFlags.join('، ')}`);
}

export function main(): number {
  report('cases', evaluate(loadCases()));
  report('asr-cases', evaluate(loadAsrCases()));
  report('asr-cases (mark unknown)', evaluate(loadAsrCases(), { mark: 'unknown' }));
  const nonsense = evaluateWords(loadNonsense());
  console.log(`nonsense: words ${nonsense.words}, known ${nonsense.known}, flagged ${nonsense.flagged}, flagged (mark unknown) ${nonsense.flaggedStrict}`);
  if (nonsense.knownWords.length) console.log(`  taken as known: ${nonsense.knownWords.join('، ')}`);
  const real = evaluateWords(loadRealWords());
  console.log(`real words: words ${real.words}, known ${real.known}, flagged ${real.flagged}, flagged (mark unknown) ${real.flaggedStrict}`);
  if (real.flaggedWords.length) console.log(`  flagged (mark unknown): ${real.flaggedWords.join('، ')}`);
  return 0;
}
