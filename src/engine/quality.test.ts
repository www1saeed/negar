/**
 * Rules added from the benchmark error analysis (#36). The examples are deliberately NOT taken
 * from the benchmark dataset, so they also check that the rules generalize beyond it.
 */
import { describe, expect, it } from 'vitest';
import { pinglishToPersian as p2f } from './engine';

describe('colloquial copula -e at the end of a clause (#36)', () => {
  it.each([
    ['hava sarde', 'هوا سرده'],
    ['in film jadide.', 'این فیلم جدیده.'],
    ['khiaban sholughe, nemiam', 'خیابان شلوغه، نمیام'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });

  it.each([
    // the word itself ends in ه
    ['in hafte', 'این هفته'],
    ['dar baste', 'در بسته'],
    // a number follows: Ezafe, not "is"
    ['otaghe 12', 'اتاق ۱۲'],
    // written Ezafe after a vowel stays as before
    ['havaye', 'حاوی'],
  ])('keeps %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('ye after a verb is the article یه (#36)', () => {
  it('separates it from the verb', () => {
    expect(p2f('didi ye film')).toBe('دیدی یه فیلم');
  });
  it('still reads ye after a noun as Ezafe', () => {
    expect(p2f('havaye bad')).toBe('هوای بد');
  });
});

describe('tanvin adverbs and the future auxiliary (#36)', () => {
  it.each([
    ['kamelan dorost', 'کاملاً درست'],
    ['mamulan', 'معمولاً'],
    ['khahand raft', 'خواهند رفت'],
    ['nakhaham goft', 'نخواهم گفت'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('یی after ا instead of ئی (#36)', () => {
  it.each([
    ['kojaeid', 'کجایید'],
    ['chaei', 'چایی'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});
