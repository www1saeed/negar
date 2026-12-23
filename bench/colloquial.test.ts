import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import data from '../src/engine/colloquial.json';
import { dialogueBonus, getColloquialLM, supportedReadings } from '../src/engine/colloquial';
import { DEFAULT_RANK } from '../src/engine/contextRank';
import { pinglishToPersian } from '../src/engine/engine';
import { DEFAULT_LM, getOfflineLM } from '../src/engine/ngram';
import { compileRegister } from '../src/engine/register';
import lock from './candidate.json';

it('ships the frozen independent counts without a V5 vocabulary', () => {
  expect(createHash('sha256').update(JSON.stringify(data)).digest('hex')).toBe(lock.model);
  const lm = getColloquialLM();
  const [a, b, c] = lm.tokens('یه بار دیگه');
  const joined = compileRegister(data, word => lm.wordId(word));
  expect(lm.evidence(a, b, c, DEFAULT_LM)).toBeCloseTo(
    lock.parameters.weight * joined(a, b, c, lock.parameters.smoothing),
  );
  expect(lm.tokens('xyz')).toEqual([0]);
  expect(supportedReadings(lm, [[[a]], [[b], [0]], [[c]]])).toEqual([[false], [true, false], [false]]);
  expect(supportedReadings(lm, [[[0]], [[b], [c]]])).toEqual([[false], [false, false]]);
  expect(dialogueBonus(lm, [0, a], [b, 0])).toBeGreaterThan(0);
  expect(dialogueBonus(lm, [a], [b])).toBeLessThanOrEqual(2);
  expect(dialogueBonus(lm, [a, 0], [b])).toBe(0);
  expect(dialogueBonus(lm, [a], [0, b])).toBe(0);
});

it.skipIf(getOfflineLM() && !getOfflineLM()?.minimal)('ranks existing alternatives offline and respects fallback, boundaries and learning', () => {
  const text = 'ye bar dige';
  const fallback = {contextRank: {...DEFAULT_RANK, lm: false as const}};
  expect(pinglishToPersian(text)).toBe('یه بار دیگه');
  expect(pinglishToPersian(text, fallback)).toBe('یه بر دیگه');
  expect(pinglishToPersian('ye\nbar')).toBe(pinglishToPersian('ye\nbar', fallback));
  expect(pinglishToPersian(text, {lookup: k => k === 'bar' ? 'بَر' : undefined})).toBe('یه بَر دیگه');
});
