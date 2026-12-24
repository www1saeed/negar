import { describe, expect, it } from 'vitest';
import { getDictionary } from './dictionary';
import { convertText } from './engine';
import { ZWNJ as Z } from './orthography';
import { joinWord, sameLetters, splitWord } from './spacing';

describe('Word spacing', () => {
  const dict = getDictionary();
  it('splits at ZWNJs or between two known words', () => {
    expect(splitWord(`هم${Z}کلاسی`, dict)).toBe('هم کلاسی');
    expect(splitWord('کتابخانه', dict)).toBe('کتاب خانه');
    expect(splitWord('کتاب خانه', dict)).toBeUndefined();
    expect(splitWord('من', dict)).toBeUndefined();
  });
  it.each(['مادر', 'تهران', 'بزرگ', 'دیدم', 'ماشین', 'خواهر', 'تلفن', 'دفتر'])('does not cut %s apart', (word) => {
    expect(splitWord(word, dict)).toBeUndefined();
  });
  it('restores a known spelling after a split', () => {
    const { auto, base, candidates } = convertText('ketabkhane')[0];
    expect(joinWord(splitWord(auto, dict)!, [base, ...candidates])).toBe(auto);
  });
  it('joins separated parts', () => {
    expect(joinWord('هم کلاسی')).toBe(`هم${Z}کلاسی`);
    expect(joinWord('کلاس')).toBeUndefined();
  });
  it('compares letters only', () => {
    expect(sameLetters('کتاب خانه', `کتاب${Z}خانه`)).toBe(true);
    expect(sameLetters('کتاب', 'کتب')).toBe(false);
  });
});

describe('Suggestions for a detached ye', () => {
  it.each([
    ['kuche ye', 'کوچه یه', `کوچه${Z}ی`],
    ['khune ye bozorg', 'خونه یه', `خونه${Z}ی`],
    ['ali ye', 'علی یه', 'علی'],
    ['hava ye', 'هوا یه', 'هوای'],
  ])('offers the article directly after the Ezafe: %s', (src, article, ezafe) => {
    const { candidates } = convertText(src + ' gorbe')[0];
    expect(candidates[0]).toBe(ezafe);
    expect(candidates[1]).toBe(article);
    if (ezafe.includes(Z)) expect(candidates).not.toContain(article.replace(' یه', 'ی'));
  });
});
