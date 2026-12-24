/** Spacing of a converted word: compare, split and join without changing its letters. */
import type { Dictionary } from './dictionary';
import { cleanZwnj, ZWNJ } from './orthography';

const letters = (s: string) => s.replace(/[\s\u200C]+/g, '');

/** Same letters, possibly with other spaces or ZWNJs (کتابخانه, کتاب خانه). */
export const sameLetters = (a: string, b: string): boolean => letters(a) === letters(b);

/** Write a word apart: at its ZWNJs, otherwise between two dictionary words. */
export function splitWord(value: string, dict: Pick<Dictionary, 'has'>): string | undefined {
  if (/\s/.test(value)) return undefined;
  if (value.includes(ZWNJ)) return value.split(ZWNJ).filter(Boolean).join(' ');
  let best: string | undefined;
  // Shorter halves cut ordinary words apart (مادر → ما در).
  let bestSize = 2;
  for (let i = 3; i <= value.length - 3; i++) {
    const [a, b] = [value.slice(0, i), value.slice(i)];
    // Prefer balanced halves.
    const size = Math.min(a.length, b.length);
    if (size > bestSize && dict.has(a) && dict.has(b)) {
      best = `${a} ${b}`;
      bestSize = size;
    }
  }
  return best;
}

/** Join separated parts as in a known spelling with the same letters, otherwise with ZWNJs. */
export function joinWord(value: string, known: readonly string[] = []): string | undefined {
  const parts = value.trim().split(/\s+/);
  if (parts.length < 2) return undefined;
  return known.find((k) => !/\s/.test(k) && sameLetters(k, value)) ?? cleanZwnj(parts.join(ZWNJ));
}
