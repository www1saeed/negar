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
  let bestSize = 1;
  for (let i = 2; i <= value.length - 2; i++) {
    const [a, b] = [value.slice(0, i), value.slice(i)];
    // Prefer balanced halves, because short fragments are often words by accident.
    const size = Math.min(a.length, b.length);
    if (size > bestSize && dict.has(a) && dict.has(b)) {
      best = `${a} ${b}`;
      bestSize = size;
    }
  }
  return best;
}

/** Join separated parts with ZWNJs. */
export function joinWord(value: string): string | undefined {
  const parts = value.trim().split(/\s+/);
  return parts.length > 1 ? cleanZwnj(parts.join(ZWNJ)) : undefined;
}
