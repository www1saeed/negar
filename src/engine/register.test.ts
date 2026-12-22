import { expect, it, vi } from 'vitest';
import * as ngram from './ngram';
import { OfflineLM } from './ngram';
import { DEFAULT_RANK } from './contextRank';
import { pinglishToPersian } from './engine';
import { trainRegister, withRegister } from './register';

const model = trainRegister(['من رفتم', 'او آمد', 'من رفتم']);
const config = {model, weight: .9, smoothing: 8, adaptive: false, boostOnly: true};
const lm = new OfflineLM({
  V: 100, events: 0, lookup: () => [], unigram: () => 0, bigram: () => 0, trigram: () => 0,
  wordId: word => ({ 'من': 11, 'رفتم': 12, 'او': 13, 'آمد': 14 }[word] ?? 0),
});

it('counts the same words as V5 across punctuation, Arabic forms and spaced prefixes', () => {
  const phrase = '«مَن»، مي رم؟ نمى کنم! كیف، خانۀ مدرسَة';
  const canonical = ['من', 'میرم', 'نمیکنم', 'کیف', 'خانه', 'مدرسه'];
  const trained = trainRegister([phrase, '؟!']);
  expect(trained.words).toEqual(canonical);
  expect(trained).toEqual(trainRegister([canonical.join(' ')]));
  const reader = new OfflineLM({
    V: 12, events: 0, lookup: () => [], unigram: () => 0, bigram: () => 0, trigram: () => 0,
    wordId: word => trained.words.indexOf(word) + 3,
  });
  expect(reader.tokens(phrase)).toEqual([3, 4, 5, 6, 7, 8]);
  expect(reader.tokens('؟!')).toEqual([0]);
});

it('backs off to unchanged evidence on unknown and unseen transitions', () => {
  const score = withRegister(config)([], lm)!;
  expect(score(1,11,0,-1)).toBe(-1);
  expect(score(1,11,14,2)).toBe(2);
  expect(withRegister({...config, weight: 0})([], lm)).toBeUndefined();
});

it('smooths observed trigrams toward lower orders', () => {
  const evidence = (smoothing: number) => withRegister({...config, smoothing})([], lm)!(1,11,12,0);
  expect(evidence(32)).toBeGreaterThan(0);
  expect(evidence(32)).toBeLessThan(evidence(1));
  expect(() => withRegister({...config, smoothing: 0})).toThrow();
});

it('attenuates evidence for neutral and formal input', () => {
  const adaptive = withRegister({...config, adaptive: true});
  expect(adaptive(['agar'], lm)).toBeUndefined();
  expect(adaptive([], lm)!(1,11,12,0)).toBeLessThan(adaptive(['age','mishe'], lm)!(1,11,12,0));
});

it('scores the sentence boundary with the same register as the words', () => {
  const mock = vi.spyOn(ngram, 'getOfflineLM').mockReturnValue(lm);
  try {
    const mix = vi.fn((_a: number, _b: number, _c: number, base: number) => base);
    pinglishToPersian('baran man raftam', {
      contextRank: {...DEFAULT_RANK, register: () => mix},
    });
    expect(mix).toHaveBeenCalledWith(11, 12, lm.end, expect.any(Number));
  } finally {
    mock.mockRestore();
  }
});

it('preserves personal corrections with optional scoring enabled', () => {
  const result = pinglishToPersian('man raftam', {
    lookup: key => key === 'man' ? 'شخصی' : undefined,
    contextRank: {...DEFAULT_RANK, register: withRegister(config)},
  });
  expect(result).toContain('شخصی');
});
