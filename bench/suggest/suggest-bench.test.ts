import { describe, expect, it } from 'vitest';
import { evaluate, loadCases } from './evaluate';

describe('suggestion benchmark', () => {
  it('does not get worse than the measured baseline', () => {
    // Baseline of the first release of @1irani/negar/suggest (0.2.0): 0.957 for all four.
    const m = evaluate(loadCases());
    expect(m.errors).toBe(23);
    expect(m.precision).toBeGreaterThanOrEqual(0.95);
    expect(m.recall).toBeGreaterThanOrEqual(0.95);
    expect(m.top1).toBeGreaterThanOrEqual(0.95);
    expect(m.topK).toBeGreaterThanOrEqual(0.95);
  });
});
