import { describe, expect, it } from 'vitest';
import { pinglishToPersian as convert } from './engine';
import { DEFAULT_LEXICON } from './lexicon';
import { analyzeVerb, nounAnalyses, verbAnalyses } from './morphology';

describe('derived nouns before plural endings', () => {
  it.each([
    ['pakistan', 'پاکستان'], ['pakestani', 'پاکستانی'],
    ['tajikistaniha', 'تاجیکستانی‌ها'], ['tajikestani ha', 'تاجیکستانی‌ها'],
    ['pakistanihaye', 'پاکستانی‌های'], ['dabestaniha', 'دبستانی‌ها'],
    ['iraniha', 'ایرانی‌ها'], ['esfahaniha', 'اصفهانی‌ها'],
    ['tehraniha', 'تهرانی‌ها'], ['doostani', 'دوستانی'],
  ])('preserves the stem of %s', (key, fa) => expect(convert(key)).toBe(fa));

  it('respects learned stems and whole-word corrections', () => {
    const stems = new Map([['pakistan', 'میهن']]);
    expect(convert('pakistaniha', { stems })).toBe('میهنی‌ها');
    expect(convert('pakistaniha', { stems, lookup: () => 'مردم' })).toBe('مردم');
  });
});

describe('spoken noun suffixes', () => {
  it('retains both singular and contracted plural possessives', () => {
    const forms = nounAnalyses('dustam', DEFAULT_LEXICON);
    expect(forms).toEqual([
      { stem: 'دوست', suffix: 'م', fa: 'دوستم', kind: 'noun', cost: 0 },
      { stem: 'دوست', suffix: 'ام', fa: 'دوستام', kind: 'plural', cost: 0.65 },
    ]);
    expect(convert('dustam')).toBe('دوستم');
    expect(convert('hame dustam')).toBe('همه دوستام');
    expect(convert('hame pulam')).toBe('همه پولم');
  });

  it.each([
    ['daftaresham', 'دفترشم'], ['ketabesho', 'کتابشو'], ['sedaro', 'صدارو'],
    ['panjarero', 'پنجره رو'], ['baro', 'برو'], ['velam', 'ولم'],
  ])('handles %s without splitting unrelated endings', (key, fa) => {
    expect(convert(key)).toBe(fa);
  });

  it('requires an attested stem and preserves learned overrides', () => {
    expect(nounAnalyses('zzzzesho', DEFAULT_LEXICON)).toEqual([]);
    expect(convert('ketabam', { stems: new Map([['ketab', 'دفتر']]) })).toBe('دفترم');
    expect(convert('az dasht', { lookup: k => k === 'dasht' ? 'داشت' : undefined })).toBe('از داشت');
  });
});

describe('spoken verbs and homophones', () => {
  it.each([
    ['dasht', 'داشت', 'دشت'], ['gozashtim', 'گذاشتیم', 'گذشتیم'],
    ['bogzarid', 'بگذارید', 'بگذرید'], ['rikht', 'ریخت', 'ریخته'],
  ])('keeps the preferred reading of %s and a bounded alternative', (key, first, second) => {
    expect(analyzeVerb(key)).toBe(first);
    expect(verbAnalyses(key).map(v => v.fa)).toEqual([first, second]);
  });

  it.each([
    ['dar dasht', 'در دشت'], ['dasht miraft', 'داشت می‌رفت'],
    ['ketab ro gozashtim', 'کتاب رو گذاشتیم'], ['az pul bogzarid', 'از پول بگذرید'],
    ['rikhte bud', 'ریخته بود'], ['avordi', 'آوردی'], ['nemiari', 'نمیاری'],
    ['biarin', 'بیارین'], ['miyad', 'میاد'], ['khondan', 'خوندن'], ['nakhandam', 'نخندم'],
  ])('disambiguates %s', (key, fa) => {
    expect(convert(key)).toBe(fa);
  });
});
