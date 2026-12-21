import { expect, it } from 'vitest';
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

it('preserves personal corrections with optional scoring enabled', () => {
  const result = pinglishToPersian('man raftam', {
    lookup: key => key === 'man' ? 'شخصی' : undefined,
    contextRank: {...DEFAULT_RANK, register: withRegister(config)},
  });
  expect(result).toContain('شخصی');
});
