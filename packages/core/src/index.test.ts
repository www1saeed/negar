import { describe, expect, it } from 'vitest';
import * as core from './index';

describe('@1irani/negar-core public API', () => {
  it('exports the orthography and Virastar functions', () => {
    expect(Object.keys(core).sort()).toEqual(
      [
        'NON_JOINING',
        'PUNCT_MAP',
        'ZWNJ',
        'cleanZwnj',
        'fixPunctuation',
        'fixSpacing',
        'insertHalfSpaces',
        'mapPunctuation',
        'normalizeChars',
        'normalizePersian',
        'toPersianDigits',
      ].sort(),
    );
  });

  it('cleans typical speech recognition output', () => {
    const raw = 'اين گوشي ها خيلي بزرگ تر از قبلي ها هستند , نه ?';
    const text = core.fixPunctuation(
      core.insertHalfSpaces(core.fixSpacing(core.normalizePersian(raw))),
    );
    expect(text).toBe('این گوشی‌ها خیلی بزرگ‌تر از قبلی‌ها هستند، نه؟');
  });
});
