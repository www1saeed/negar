import { expect, it } from 'vitest';
import { convertText } from '../engine';
import { outputOffset, scrollToShow } from './followCaret';

it('finds the output behind the source caret', () => {
  const segs = convertText('salam man', { dictionary: null });
  expect(outputOffset(segs, [], 0)).toBe(0);
  expect(outputOffset(segs, [], 3)).toBe('سلام'.length);
  expect(outputOffset(segs, [], 6)).toBe('سلام '.length);
  expect(outputOffset(segs, ['درودها'], 9)).toBe('درودها من'.length);
});

it('scrolls only as far as the line needs, with a line of space', () => {
  expect(scrollToShow({ top: 400, bottom: 440 }, 0, 400)).toBe(80);
  expect(scrollToShow({ top: 200, bottom: 240 }, 100, 400)).toBe(100);
  expect(scrollToShow({ top: 200, bottom: 240 }, 300, 400)).toBe(160);
  expect(scrollToShow({ top: 0, bottom: 40 }, 300, 400)).toBe(0);
  // A field hardly higher than one line centers it.
  expect(scrollToShow({ top: 400, bottom: 440 }, 0, 60)).toBe(390);
});
