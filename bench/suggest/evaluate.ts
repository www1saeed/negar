/**
 * Benchmark for @1irani/negar/suggest: sentences as a speech recognizer might write them, each with
 * the correct text (same words, some misheard: sound-alike letters or one letter off).
 *
 * - flagged: the word got a different best spelling or is marked uncertain
 * - precision: flagged words that really were wrong
 * - recall: wrong words that were flagged
 * - top-1: wrong words whose best spelling is the correct one
 * - top-k: wrong words whose correct spelling is best or among the candidates
 */
import { readFileSync } from 'node:fs';
import { suggest } from '../../packages/core/src/suggest/index';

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

const ratio = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 1000 : 1);

export function evaluate(cases: readonly SuggestCase[]): SuggestMetrics {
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
    const byStart = new Map(suggest(c.input, { colloquial: 'off' }).map((s) => [s.start, s]));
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

export function main(): number {
  const m = evaluate(loadCases());
  console.log(`words ${m.words}, errors ${m.errors}, flagged ${m.flagged}`);
  console.log(`precision ${m.precision}  recall ${m.recall}  top-1 ${m.top1}  top-k ${m.topK}`);
  if (m.misses.length) console.log(`missed: ${m.misses.join('، ')}`);
  if (m.falseFlags.length) console.log(`false flags: ${m.falseFlags.join('، ')}`);
  return 0;
}
