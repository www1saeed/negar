/**
 * Rules added from the benchmark error analysis (#36). The examples are deliberately NOT taken
 * from the benchmark dataset, so they also check that the rules generalize beyond it.
 */
import { describe, expect, it } from 'vitest';
import { commonVoiceRanks, Dictionary } from './dictionary';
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

describe('Common Voice frequencies in the dictionary ranking (#36)', () => {
  it('ranks a word by the better of both ranks', () => {
    // two words with the same consonants, both rare in the main list (fillers have no skeleton)
    const words = [...Array.from({ length: 500 }, (_, i) => `x${i}`), 'خب', ...Array.from({ length: 500 }, (_, i) => `y${i}`), 'خواب'];
    const plain = new Dictionary(words);
    const ranked = new Dictionary(words, new Map([['خواب', 0]]));
    expect(plain.lookup('khab', 1)[0].fa).toBe('خب');
    expect(ranked.lookup('khab', 1)[0].fa).toBe('خواب');
  });

  it('ignores a frequency list built for another word list', () => {
    expect(commonVoiceRanks(['الف', 'ب']).size).toBe(0);
  });

  it('is active for the built-in dictionary', () => {
    expect(p2f('khab didam')).toBe('خواب دیدم');
    // a deliberately chosen reading stays (#23)
    expect(p2f('abru')).toBe('آبرو');
  });
});

describe('review findings on #44', () => {
  it.each([
    // opening brackets and quotes do not end the clause: the Ezafe stays
    ['esme (ali)', 'اسم (علی)'],
    ['esme «ali»', 'اسم «علی»'],
    // closing ones do
    ['in khube)', 'این خوبه)'],
    // ye after a spaced mi-verb, the future auxiliary and lexicon verb forms
    ['mi khori ye sib', 'می‌خوری یه سیب'],
    ['khahi ye soal beporsi', 'خواهی یه سؤال بپرسی'],
    ['dari ye ketab?', 'داری یه کتاب؟'],
    // felan before a noun or after a preposition is the determiner فلان
    ['felan shakhs ro nadidam', 'فلان شخص رو ندیدم'],
    ['be felan goftam', 'به فلان گفتم'],
    ['felan kelas daram', 'فعلاً کلاس دارم'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});
