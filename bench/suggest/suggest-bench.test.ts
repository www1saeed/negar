import { describe, expect, it } from 'vitest';
import { loadContextModel } from '../../packages/core/src/suggest/index';
import { evaluate, evaluateWords, loadAsrCases, loadCases, loadContextCases, loadNonsense, loadRealWords } from './evaluate';

describe('suggestion benchmark', () => {
  it('does not get worse than the measured baseline', () => {
    // Baseline of the first release of @1irani/negar/suggest (0.2.0): 0.957 for all four.
    // Since #73 an unknown word is replaced only when one option clearly wins: top-1 0.87, the
    // others (اغتصادی, سلامطی, ریازی) are marked with the intended word offered, so top-k is 1.
    const m = evaluate(loadCases());
    expect(m.errors).toBe(23);
    expect(m.precision).toBeGreaterThanOrEqual(0.95);
    expect(m.recall).toBeGreaterThanOrEqual(0.95);
    expect(m.top1).toBeGreaterThanOrEqual(0.85);
    expect(m.topK).toBe(1);
  });

  it('flags harder recognizer errors and offers the intended word', () => {
    // 0.2.0: recall 0.639, top-k 0.75. Now: recall 0.917, top-k 0.917; 1.0 with mark "unknown".
    const m = evaluate(loadAsrCases());
    expect(m.errors).toBe(36);
    // Since #73 (candidates that follow recognizer errors): recall 0.972, precision 0.946.
    expect(m.recall).toBeGreaterThanOrEqual(0.95);
    expect(m.precision).toBeGreaterThanOrEqual(0.9);
    expect(m.topK).toBeGreaterThanOrEqual(0.9);
    expect(evaluate(loadAsrCases(), { mark: 'unknown' }).recall).toBe(1);
  });

  it('reports letter sequences as unknown and marks them all in the strict mode', () => {
    // 0.2.0: 2 of 25 taken as known, 20 % flagged.
    const m = evaluateWords(loadNonsense());
    expect(m.knownWords).toEqual([]);
    expect(m.flaggedStrict).toBe(1);
    expect(m.flagged).toBeGreaterThanOrEqual(0.5);
  });

  it('keeps real words known and rarely flagged', () => {
    // Real words of the conversion benchmark: 96 % known, 6 % flagged in the strict mode
    // (sound-alike doubts such as زد/ضد and colloquial forms the colloquial list lacks).
    const m = evaluateWords(loadRealWords());
    expect(m.known).toBeGreaterThanOrEqual(0.95);
    expect(m.flaggedStrict).toBeLessThanOrEqual(0.07);
  });

  it('uses the context model for words that sound alike or hardly fit (#73)', async () => {
    // Without the model: precision 0.4, recall 0.333. With it: 0.778 and 0.583.
    await loadContextModel();
    const m = evaluate(loadContextCases());
    expect(m.precision).toBeGreaterThanOrEqual(0.75);
    expect(m.recall).toBeGreaterThanOrEqual(0.55);
  });
});
