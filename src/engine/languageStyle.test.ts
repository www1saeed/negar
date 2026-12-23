import { describe, expect, it } from 'vitest';
import { convertText, pinglishToPersian } from './engine';

describe('conversion language styles', () => {
  it.each([
    ['mikhaham komak konam', 'می‌خواهم کمک کنم', 'می‌خوام کمک کنم'],
    ['miram khane', 'می‌روم خانه', 'می‌رم خانه'],
    ['nemishe', 'نمی‌شود', 'نمی‌شه'],
    ['midunam', 'می‌دانم', 'می‌دونم'],
    ['nemitunam', 'نمی‌توانم', 'نمی‌تونم'],
  ])('writes both registers for %s', (input, written, colloquial) => {
    expect(pinglishToPersian(input, { languageStyle: 'written' })).toBe(written);
    expect(pinglishToPersian(input, { languageStyle: 'colloquial' })).toBe(colloquial);
    expect(pinglishToPersian(input, { languageStyle: 'auto' })).toBe(pinglishToPersian(input));
  });

  it.each(['auto', 'written', 'colloquial'] as const)('preserves saved corrections in %s', (languageStyle) => {
    expect(pinglishToPersian('mikhaham', { languageStyle, lookup: () => 'می‌خواهم' })).toBe('می‌خواهم');
    expect(pinglishToPersian('miram', { languageStyle, stems: new Map([['miram', 'می‌رم']]) })).toBe('می‌رم');
    expect(pinglishToPersian('`می‌خوام`', { languageStyle })).toBe('می‌خوام');
  });

  it('keeps the original candidate after choosing a style', () => {
    const [segment] = convertText('mikhaham', { languageStyle: 'colloquial' });
    expect(segment.key).toBe('mikhaham');
    expect(segment.candidates.slice(0, 2)).toEqual(['می‌خوام', 'می‌خواهم']);
  });
});
