import { expect, it, vi } from 'vitest';
import { minimalBuild, readMinimal } from '../tools/minimal-model';
import { minimalModel } from './minimal';
import { readModel } from './packed';
import { openStore } from './embedded-model';

it('projects only frequent allowed forms and prevents chaining lexical pairs', () => {
  const words = ['?', '<', '>', 'از', 'به', 'خانه', 'شهر', 'سرد', 'نام'];
  const V = words.length;
  const { bytes } = minimalModel({
    V, events: 54321,
    wordId: w => Math.max(0, words.indexOf(w)),
    lookup: () => { throw Error('Must never expand the source vocabulary'); },
    unigram: i => i === 7 ? 3 : i ? 31 : 0,
    bigram: key => Math.floor(key / V) === 4 && key % V === 6 ? 3 : 7,
    trigram: () => 6,
  }, new Set(words.slice(3, -1)));
  const m = readModel(bytes);
  expect(m.wordId('نام')).toBe(0);
  expect(m.wordId('سرد')).toBe(0);
  expect(m.events).toBe(6 * 16);
  const a = m.wordId('از'), b = m.wordId('به'), c = m.wordId('خانه');
  expect(m.unigram(c)).toBe(16);
  expect(m.bigram(a * m.V + c)).toBe(4);
  expect(m.bigram(a * m.V + b)).toBe(0);
  expect(m.bigram(c * m.V + a)).toBe(0);
  expect(m.bigram(b * m.V + c)).toBe(0);
  expect(m.trigram((m.V + c) * m.V + 2)).toBe(4);
  expect(m.trigram((a * m.V + c) * m.V + b)).toBe(0);
});

it('decodes the pinned offline data with and without native base64 support', () => {
  const native = Uint8Array;
  const bytes = readMinimal();
  class LegacyBytes extends native {}
  Object.defineProperty(LegacyBytes, 'fromBase64', { value: undefined });
  try {
    vi.stubGlobal('NEGAR_MINIMAL_BYTES', bytes.toString('base64'));
    const current = openStore();
    vi.stubGlobal('Uint8Array', LegacyBytes);
    const legacy = openStore();
    expect(legacy.V).toBe(21559);
    expect(legacy.events).toBe(current.events);
    expect(legacy.lookup('salam')).toEqual(current.lookup('salam'));
    expect(legacy.lookup('salam').length).toBeGreaterThan(0);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('embeds only the pinned minimal asset on explicit build opt-in', () => {
  try {
    vi.stubEnv('NEGAR_LOCAL_MODEL', 'packed');
    vi.stubEnv('NEGAR_MINIMAL_MODEL', '0');
    expect(minimalBuild('.')).toBeUndefined();
    vi.stubEnv('NEGAR_MINIMAL_MODEL', 'packed');
    expect(() => minimalBuild('.')).toThrow('NEGAR_MINIMAL_MODEL');
    vi.stubEnv('NEGAR_MINIMAL_MODEL', '1');
    const config = minimalBuild('.')!;
    const bytes = Buffer.from(JSON.parse(config.define.NEGAR_MINIMAL_BYTES), 'base64');
    expect(bytes.equals(readMinimal())).toBe(true);
    expect(readModel(bytes).V).toBe(21559);
  } finally {
    vi.unstubAllEnvs();
  }
});
