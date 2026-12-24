import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { minimalBuild, readMinimal } from '../tools/minimal-model';
import { minimalModel } from './minimal';
import { readModel } from './packed';
import { openStore, restoreMinimal } from './embedded-model';
import * as ngram from '../src/engine/ngram';
import { pinglishToPersian } from '../src/engine/engine';
import { DEFAULT_RANK } from '../src/engine/contextRank';

it('labels the Negar 1.3.1 distribution decision and blind comparison with the release version', () => {
  const document = readFileSync(new URL('../docs/MODEL_RIGHTS.md', import.meta.url), 'utf8');
  expect(document).toMatch(/^# Negar 1\.3\.1 offline model distribution review$/m);
  expect(document).toMatch(/^## Negar 1\.3\.1 distribution decision$/m);
  expect(document).toMatch(/^## Negar 1\.3\.1 blind comparison$/m);
});

it('treats omitted transitions as unknown only in Minimal and retains standalone evidence', () => {
  const store = {
    V: 6, events: 1024, wordId: () => 0, lookup: () => [],
    unigram: () => 64, bigram: (k: number) => k === 1 * 6 + 3 ? 32 : 0,
    trigram: (k: number) => k === (1 * 6 + 3) * 6 + 2 ? 16 : 0,
  };
  const sparse = new ngram.OfflineLM({ ...store, minimal: true });
  const full = new ngram.OfflineLM(store);
  const weights = { ...ngram.DEFAULT_LM, unigram: 0 };
  expect(sparse.evidence(1, 3, 4, weights)).toBe(0);
  expect(full.evidence(1, 3, 4, weights)).toBeLessThan(0);
  expect(sparse.evidence(1, 3, 2, weights)).toBeGreaterThan(0);
  expect(sparse.evidence(1, 1, 3, weights)).toBeGreaterThan(0);
});

it('preserves an unknown name next to a preposition without supporting context', () => {
  const model = new ngram.OfflineLM({ ...readModel(readMinimal()), minimal: true });
  const get = vi.spyOn(ngram, 'getOfflineLM').mockReturnValue(model);
  try {
    expect(model.wordId('کامیار')).toBe(0);
    expect(model.wordId('کمر')).toBeGreaterThan(0);
    expect(pinglishToPersian('ba kamyar raftam')).toBe('با کامیار رفتم');
    expect(pinglishToPersian('salam kamyar')).toBe('سلام کامیار');
    expect(pinglishToPersian('ba kamyar raftam', { lookup: k => k === 'kamyar' ? 'کام‌یار' : undefined }))
      .toBe('با کام‌یار رفتم');
  } finally {
    get.mockRestore();
  }
});

it('does not let a preposition alone displace an equally good or closer name reading', () => {
  const model = new ngram.OfflineLM({ ...readModel(readMinimal()), minimal: true });
  const get = vi.spyOn(ngram, 'getOfflineLM').mockReturnValue(model);
  try {
    expect(pinglishToPersian('az yasaman porsidam')).toBe('از یاسمن پرسیدم');
    expect(pinglishToPersian('be arash goftam')).toBe('به آرش گفتم');
    expect(pinglishToPersian('az yashar porsidam')).toBe('از یاشار پرسیدم');
  } finally {
    get.mockRestore();
  }
});

it('aligns unwritten Ezafe without treating the linking vowel as a written suffix', () => {
  const model = new ngram.OfflineLM({ ...readModel(readMinimal()), minimal: true });
  const get = vi.spyOn(ngram, 'getOfflineLM').mockReturnValue(model);
  try {
    expect(pinglishToPersian('be khode ostad')).toBe('به خود استاد');
    expect(pinglishToPersian('be khode shoma')).toBe('به خود شما');
    expect(pinglishToPersian('be khodi khod')).toBe('به خودی خود');
    expect(pinglishToPersian('be khode man', {
      lookup: key => key === 'khode' ? 'خوده' : undefined,
    })).toBe('به خوده من');
  } finally {
    get.mockRestore();
  }
});

it('uses Minimal for ambiguous words while respecting written links, corrections and opt-out', () => {
  const model = new ngram.OfflineLM({ ...readModel(readMinimal()), minimal: true });
  const get = vi.spyOn(ngram, 'getOfflineLM').mockReturnValue(model);
  try {
    expect(pinglishToPersian('in chie dige?')).toBe('این چیه دیگه؟');
    expect(pinglishToPersian('dar khaneye ma')).toBe('در خانه‌ی ما');
    expect(pinglishToPersian('sale gozashte')).toBe('سال گذشته');
    expect(pinglishToPersian('cheshmaye siah')).toBe('چشمای سیاه');
    expect(pinglishToPersian('in chie dige?', { lookup: k => k === 'chie' ? 'چی' : undefined }))
      .toBe('این چی دیگه؟');
    get.mockClear();
    pinglishToPersian('in chie dige?', { contextRank: { ...DEFAULT_RANK, lm: false } });
    expect(get).not.toHaveBeenCalled();
  } finally {
    get.mockRestore();
  }
});

it('retains the primary vocabulary and unrelated paths next to a dialogue pair', () => {
  const model = new ngram.OfflineLM({ ...readModel(readMinimal()), minimal: true });
  const get = vi.spyOn(ngram, 'getOfflineLM').mockReturnValue(model);
  const lookup = vi.spyOn(model, 'lookup');
  try {
    expect(pinglishToPersian('ye bar dige seda ro avaz kon')).toBe('یه بار دیگه صدا رو عوض کن');
    expect(lookup).toHaveBeenCalledWith('avaz');
    expect(pinglishToPersian('avaz khund')).toBe('آواز خوند');
    expect(pinglishToPersian('avaz\nkon')).toBe('آواز\nکن');
    expect(pinglishToPersian('ghati kon')).toBe('قاتی کن');
    expect(pinglishToPersian('be vasete')).toBe('به واسطه');
    expect(pinglishToPersian('az vasate bagh')).toBe('از وسط باغ');
    expect(pinglishToPersian('ye bar dige avaz kon', {
      lookup: key => key === 'avaz' ? 'آواز' : undefined,
    })).toBe('یه بار دیگه آواز کن');
    get.mockReturnValue(undefined);
    expect(pinglishToPersian('ye bar dige')).toBe('یه بار دیگه');
  } finally {
    lookup.mockRestore();
    get.mockRestore();
  }
});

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

it('restores every pinned byte through both fromBase64 and atob', () => {
  const native = Uint8Array;
  // Node 24 lacks fromBase64. Exercise the API branch even on that runtime.
  const fromBase64 = vi.fn((data: string) => native.from(Buffer.from(data, 'base64')));
  class ModernBytes extends native {}
  Object.defineProperty(ModernBytes, 'fromBase64', { value: fromBase64 });
  class LegacyBytes extends native {}
  Object.defineProperty(LegacyBytes, 'fromBase64', { value: undefined });
  try {
    vi.stubEnv('NEGAR_MINIMAL_MODEL', '1');
    const encoded = JSON.parse(minimalBuild('.')!.define.NEGAR_MINIMAL_BYTES);
    vi.stubGlobal('NEGAR_MINIMAL_BYTES', encoded);
    const fallback = vi.spyOn(globalThis, 'atob');
    vi.stubGlobal('Uint8Array', ModernBytes);
    expect(Buffer.from(restoreMinimal(encoded)).equals(readMinimal())).toBe(true);
    const current = openStore();
    expect(fromBase64).toHaveBeenCalledTimes(2);
    expect(fallback).not.toHaveBeenCalled();
    vi.stubGlobal('Uint8Array', LegacyBytes);
    expect(Buffer.from(restoreMinimal(encoded)).equals(readMinimal())).toBe(true);
    const legacy = openStore();
    expect(fallback).toHaveBeenCalledTimes(2);
    expect(legacy.V).toBe(21559);
    expect(legacy.events).toBe(current.events);
    expect(legacy.lookup('salam')).toEqual(current.lookup('salam'));
    expect(legacy.lookup('salam').length).toBeGreaterThan(0);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

it('embeds the pinned Minimal asset by default regardless of local research flags', () => {
  try {
    vi.stubEnv('NEGAR_LOCAL_MODEL', 'packed');
    vi.stubEnv('NEGAR_MINIMAL_MODEL', '0');
    expect(minimalBuild('.')).toBeUndefined();
    vi.stubEnv('NEGAR_MINIMAL_MODEL', 'packed');
    expect(() => minimalBuild('.')).toThrow('NEGAR_MINIMAL_MODEL');
    vi.stubEnv('NEGAR_MINIMAL_MODEL', undefined);
    const config = minimalBuild('.')!;
    vi.stubEnv('NEGAR_MINIMAL_MODEL', '1');
    expect(minimalBuild('.')).toEqual(config);
    const encoded = JSON.parse(config.define.NEGAR_MINIMAL_BYTES);
    expect(encoded.length).toBeLessThan(450000);
    const bytes = Buffer.from(restoreMinimal(encoded));
    expect(bytes.equals(readMinimal())).toBe(true);
    expect(readModel(bytes).V).toBe(21559);
  } finally {
    vi.unstubAllEnvs();
  }
});
