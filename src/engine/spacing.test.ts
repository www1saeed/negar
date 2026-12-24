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
  ])('offers the article directly after the Ezafe: %s', (src, article, ezafe) => {
    const { candidates } = convertText(src + ' gorbe')[0];
    expect(candidates[0]).toBe(ezafe);
    expect(candidates[1]).toBe(article);
    expect(candidates).not.toContain(article.replace(' یه', 'ی'));
  });
});
