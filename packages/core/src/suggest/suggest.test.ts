import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  applySuggestions,
  candidatesFor,
  contextModelLoaded,
  isKnownWord,
  loadContextModel,
  soundKey,
  suggest,
  type WordSuggestion,
} from './index';
import { editCost, getLexicon, Lexicon, withinOneEdit } from './lexicon';

const Z = '‌';
/** The suggestion for one word of the text. */
const of = (words: WordSuggestion[], text: string) => {
  const w = words.find((s) => s.text === text);
  if (!w) throw new Error(`no suggestion for ${text}`);
  return w;
};

describe('soundKey', () => {
  it('gives words that sound the same the same key', () => {
    expect(soundKey('صد')).toBe(soundKey('سد'));
    expect(soundKey('موضوع')).toBe(soundKey('موزوع'));
    expect(soundKey('خواست')).toBe(soundKey('خاست'));
    expect(soundKey('حال')).toBe(soundKey('هال'));
    expect(soundKey('هیچ‌وقت')).toBe(soundKey('هیچ وقت'));
  });

  it('keeps sounds apart that differ', () => {
    expect(soundKey('سد')).not.toBe(soundKey('شد'));
    expect(soundKey('کار')).not.toBe(soundKey('گار'));
  });
});

describe('isKnownWord', () => {
  it('accepts dictionary words, function words and inflections', () => {
    for (const w of ['کتاب', 'و', 'است', 'بود', 'رفت', `کتاب${Z}هایمان`, `می${Z}روم`, `نرفته${Z}اند`, `بزرگ${Z}ترین`, 'هستند', `خانه${Z}ام`, 'خواهد', 'دانشجویان', 'پرندگان']) {
      expect(isKnownWord(w), w).toBe(true);
    }
  });

  it('rejects words with endings in an impossible order', () => {
    expect(isKnownWord('قلبشی')).toBe(false);
    expect(isKnownWord('موزوع')).toBe(false);
  });

  it('rejects letter sequences explained only by three endings in a row', () => {
    expect(isKnownWord('کشتریم')).toBe(false);
    expect(isKnownWord('گرمانیش')).toBe(false);
    for (const w of ['دوستانمان', `بزرگ${Z}ترینش`, 'دانشجویانش']) expect(isKnownWord(w), w).toBe(true);
  });

  it('accepts a copula as third ending', () => {
    for (const w of [`همکارانمان${Z}اند`, `نزدیک${Z}ترینمان${Z}اند`, `دوستانمان${Z}ایم`]) expect(isKnownWord(w), w).toBe(true);
    expect(isKnownWord('کشتریم')).toBe(false);
  });

  it('accepts tanwin adverbs, the glide after ب and ن, half-space compounds and everyday loanwords', () => {
    for (const w of ['حتماً', 'لطفاً', 'تقریباً', 'بیا', 'نیامد', 'بیاورید', `هیچ${Z}وقت`, 'رستوران', 'پارک', 'کامپیوتر']) {
      expect(isKnownWord(w), w).toBe(true);
    }
  });
});

describe('candidatesFor', () => {
  it('offers no bare verb stem as a whole word', () => {
    expect(isKnownWord('آهنج')).toBe(false);
    const [w] = suggest('ژهنج');
    expect(w.candidates).not.toContain('آهنج');
    expect(candidatesFor('ژهنج')).not.toContain('آهنج');
  });

  it('offers other spellings for a word that looks right, sound-alikes first', () => {
    expect(candidatesFor('سد')[0]).toBe('صد');
    expect(candidatesFor('خوب')).toEqual(expect.arrayContaining(['خواب', 'خوبی']));
    expect(candidatesFor('دیگه')[0]).toBe('دیگر');
  });

  it('finds the intended word for a misheard one and respects the limit', () => {
    expect(candidatesFor('بیمرستن')).toContain('بیمارستان');
    expect(candidatesFor('کتاب', { max: 2 })).toHaveLength(2);
    expect(candidatesFor(' ')).toEqual([]);
    expect(candidatesFor('سد')).not.toContain('سد');
  });
});

describe('suggest', () => {
  it('leaves correct text alone', () => {
    const words = suggest('من به مدرسه رفتم و کتاب خواندم');
    expect(words.map((w) => w.text)).toEqual(['من', 'به', 'مدرسه', 'رفتم', 'و', 'کتاب', 'خواندم']);
    expect(words.filter((w) => w.uncertain || w.best !== w.text)).toEqual([]);
  });

  it('replaces an unknown word with the dictionary word that sounds the same', () => {
    const w = of(suggest('این موزوع مهم است'), 'موزوع');
    expect(w.best).toBe('موضوع');
    expect(w.candidates).toContain('موزوع');
    expect(w.reasons).toEqual(['unknown', 'homophone']);
  });

  it('keeps a known word but offers its sound-alikes and marks real doubt', () => {
    const w = of(suggest('سد تومان'), 'سد');
    expect(w.best).toBe('سد');
    expect(w.candidates[0]).toBe('صد');
    expect(w.uncertain).toBe(true);
    // The more frequent spelling is surer, and a neighbour that pairs with it settles it.
    const likely = of(suggest('صد تومان'), 'صد');
    expect(likely.best).toBe('صد');
    expect(likely.confidence).toBeGreaterThan(w.confidence);
    expect(of(suggest('او صد کتاب'), 'صد').uncertain).toBe(false);
  });

  it('offers the written verb that sounds like a rarer one', () => {
    const w = of(suggest('او خاست برود'), 'خاست');
    expect(w.candidates).toContain('خواست');
    expect(w.uncertain).toBe(true);
  });

  it('carries endings over to the sound-alike', () => {
    const w = of(suggest('موزوعات'), 'موزوعات');
    expect([w.best, ...w.candidates]).toContain('موضوعات');
  });

  it('does not offer a half-space variant as another word', () => {
    expect(of(suggest('آنها رفتند'), 'آنها').candidates).not.toContain(`آن${Z}ها`);
  });

  it('splits two words written together', () => {
    const w = of(suggest('هیچوقت نرفتم'), 'هیچوقت');
    expect(w.reasons).toContain('split');
    expect([w.best, ...w.candidates]).toEqual(expect.arrayContaining(['هیچ وقت', `هیچ${Z}وقت`]));
  });

  it('joins a word written apart into one suggestion over both parts', () => {
    const text = 'کتاب ها را خواندم';
    const w = suggest(text)[0];
    expect(w).toMatchObject({ start: 0, end: 7, text: 'کتاب ها', best: `کتاب${Z}ها`, reasons: ['merge'] });
    expect(text.slice(w.start, w.end)).toBe(w.text);
  });

  it('keeps an unknown word and offers similar words', () => {
    const w = of(suggest('منوک'), 'منوک');
    expect(w.best).toBe('منوک');
    expect(w.candidates.length).toBeGreaterThan(0);
    expect(w.uncertain).toBe(true);
  });

  it('leaves an unknown word with nothing close, such as a name', () => {
    const w = of(suggest('کیوشنتر'), 'کیوشنتر');
    expect(w).toMatchObject({ best: 'کیوشنتر', known: false, uncertain: false });
  });

  it('reports whether a word is known', () => {
    const words = suggest('این موزوع دیگه کتاب ها کیوشنتر');
    expect(of(words, 'این').known).toBe(true);
    expect(of(words, 'موزوع').known).toBe(false);
    expect(of(words, 'دیگه').known).toBe(true);
    expect(of(words, 'کتاب ها').known).toBe(false);
    expect(of(words, 'کیوشنتر').known).toBe(false);
  });

  it('marks every unknown word kept as written when asked, even with nothing to offer', () => {
    const text = 'او کیوشنتر و زرتوپ را دید';
    const strict = suggest(text, { mark: 'unknown' });
    expect(of(strict, 'کیوشنتر')).toMatchObject({ uncertain: true, known: false });
    expect(of(strict, 'زرتوپ').uncertain).toBe(true);
    expect(strict.filter((w) => w.known).every((w) => !w.uncertain)).toBe(true);
    expect(of(suggest(text), 'کیوشنتر').uncertain).toBe(false);
    expect(of(suggest(text), 'زرتوپ').uncertain).toBe(false);
    // A word replaced by its likely spelling is not marked for being unknown: the change shows.
    expect(of(suggest('این موزوع', { mark: 'unknown' }), 'موزوع')).toMatchObject({ best: 'موضوع' });
  });

  it('finds words with dropped vowels and two letters off', () => {
    expect(of(suggest('بیمرستن'), 'بیمرستن').candidates).toContain('بیمارستان');
    expect(of(suggest('کتبخنه'), 'کتبخنه').candidates).toContain('کتابخانه');
    expect(of(suggest('اغتصاد'), 'اغتصاد').best).toBe('اقتصاد');
  });

  it('finds a misheard verb stem and keeps the ending', () => {
    const w = of(suggest('من فهمیتم'), 'فهمیتم');
    expect(w.candidates).toContain('فهمیدم');
    expect(w.uncertain).toBe(true);
  });

  it('prefers a close frequent word over a weak split', () => {
    const w = of(suggest('خانه بزرک'), 'بزرک');
    expect(w.candidates[0]).toBe('بزرگ');
    expect(w.uncertain).toBe(true);
  });

  describe('colloquial words', () => {
    it('offers the written form by default', () => {
      const words = suggest('دیگه نیومدی چون حقیقتیه و تهرون اینجوری خوبه');
      expect(of(words, 'دیگه')).toMatchObject({ best: 'دیگه', reasons: ['colloquial'] });
      expect(of(words, 'دیگه').candidates[0]).toBe('دیگر');
      expect(of(words, 'نیومدی').candidates[0]).toBe('نیامدی');
      expect(of(words, 'حقیقتیه').candidates[0]).toBe('حقیقتی است');
      expect(of(words, 'تهرون').candidates[0]).toBe('تهران');
      expect(of(words, 'اینجوری').candidates[0]).toBe(`این${Z}طور`);
      expect(of(words, 'خوبه').candidates[0]).toBe('خوب است');
      expect(words.some((w) => w.uncertain)).toBe(false);
    });

    it('uses the written form when asked', () => {
      const w = of(suggest('میخوام برم', { colloquial: 'replace' }), 'میخوام');
      expect(w.best).toBe(`می${Z}خواهم`);
      expect(w.candidates[0]).toBe('میخوام');
    });

    it('can be turned off', () => {
      expect(of(suggest('دیگه', { colloquial: 'off' }), 'دیگه').reasons).not.toContain('colloquial');
    });

    it('treats a missing half-space as spelling, not as colloquial', () => {
      expect(of(suggest('میکنم'), 'میکنم').reasons).not.toContain('colloquial');
    });

    it('does not take written words for colloquial ones', () => {
      for (const w of ['رفتن', 'میان', 'بیان']) expect(of(suggest(w), w).reasons, w).not.toContain('colloquial');
    });
  });

  it('applies a learned correction with its context', () => {
    const learned = (word: string, prev?: string) => (word === 'سد' && prev === 'پول' ? 'صد' : undefined);
    const words = suggest('پول سد بود و سد بزرگ', { learned });
    expect(words[1]).toMatchObject({ text: 'سد', best: 'صد', reasons: ['learned'], confidence: 1, uncertain: false });
    expect(words[4].reasons).not.toContain('learned');
  });

  it('lets a learned correction win over joining two words', () => {
    const learned = (w: string) => (w === 'کتاب' ? 'دفتر' : undefined);
    const words = suggest('کتاب ها', { learned });
    expect(words[0]).toMatchObject({ text: 'کتاب', best: 'دفتر', reasons: ['learned'] });
    expect(words.some((w) => w.reasons.includes('merge'))).toBe(false);
  });

  it('passes no context across a sentence end, a number or a Latin word', () => {
    const contextOf = (text: string) => {
      const seen = new Set<string>();
      suggest(text, { learned: (w, prev, next) => void (w === 'سد' && seen.add(`${prev}|${next}`)) });
      return [...seen];
    };
    const learned = (w: string, prev?: string) => (w === 'سد' && prev === 'پول' ? 'صد' : undefined);
    expect(suggest('پول. سد بود', { learned })[1].best).toBe('سد');
    expect(contextOf('پول. سد بود')).toEqual(['undefined|بود']);
    expect(contextOf('پول ۱۲ سد test بود')).toEqual(['undefined|undefined']);
    expect(contextOf(`پول سد${Z} بود`)).toEqual(['پول|بود']);
    expect(suggest('پول سد بود', { learned })[1].best).toBe('صد');
  });

  it('limits the candidates', () => {
    expect(suggest('کتاب ها', { maxCandidates: 0 })[0].candidates).toEqual([]);
    expect(of(suggest('منوک', { maxCandidates: 2 }), 'منوک').candidates).toHaveLength(2);
  });

  it('reports offsets past other text and half-spaces at the edges', () => {
    const text = `۱۲ «موزوع»، ${Z}کتاب`;
    for (const w of suggest(text)) expect(text.slice(w.start, w.end)).toBe(w.text);
    expect(suggest(text).map((w) => w.text)).toEqual(['موزوع', 'کتاب']);
  });

  it('is fast enough for a long transcript', () => {
    const text = Array(40).fill('من فکر میکنم که این موزوع خیلی مهم است و سد تومان دادم').join(' ');
    const t0 = performance.now();
    suggest(text);
    expect(performance.now() - t0).toBeLessThan(1500);
  });

  it('is fast enough for a transcript full of unknown words', () => {
    suggest('زرتوپ'); // builds the index of similar words
    const words = ['نکتابم', 'سنگشی', 'بلمادی', 'فرسکان', 'پوسکی', 'ترلانی', 'دربشم', 'زرتوپ', 'بیمرستن', 'فهمیتم'];
    const text = Array.from({ length: 1000 }, (_, i) => `${words[i % 10]}${'ابپتسشکگلمنی'[i % 12]}`).join(' ');
    const t0 = performance.now();
    suggest(text, { mark: 'unknown' });
    expect(performance.now() - t0).toBeLessThan(3000);
  });

  it('stays fast for one very long joined token', () => {
    suggest('زرتوپ');
    for (const n of [512, 1024, 4096]) {
      const token = 'سلامتکمنبدرپ'.repeat(Math.ceil(n / 12)).slice(0, n);
      const t0 = performance.now();
      const [w] = suggest(token, { mark: 'unknown' });
      candidatesFor(token);
      expect(performance.now() - t0, `${n} letters`).toBeLessThan(100);
      expect(w.known).toBe(false);
    }
  });
});

describe('applySuggestions', () => {
  it('writes the best spellings back, optionally filtered', () => {
    const text = 'این موزوع و کتاب ها دیگه';
    const words = suggest(text, { colloquial: 'replace' });
    expect(applySuggestions(text, words)).toBe(`این موضوع و کتاب${Z}ها دیگر`);
    expect(applySuggestions(text, words, (w) => !w.reasons.includes('colloquial'))).toBe(`این موضوع و کتاب${Z}ها دیگه`);
  });
});

describe('Lexicon', () => {
  it('works with a custom word list', () => {
    const lex = new Lexicon(['صد', 'سد', 'کتاب'], [['رفت', 'رو']]);
    expect(lex.has('صد')).toBe(true);
    expect(lex.soundAlikes('ثد')).toEqual(['صد', 'سد']);
    expect(lex.rank('سد')).toBe(1);
    expect(lex.isPair('صد', 'سد')).toBe(false);
    expect(lex.oneEditAway('کتب')).toEqual(['کتاب']);
  });

  it('finds words one edit away', () => {
    expect(withinOneEdit('کتاب', 'کتب')).toBe(true);
    expect(withinOneEdit('کتاب', 'کاتب')).toBe(true);
    expect(withinOneEdit('کتاب', 'کباب')).toBe(true);
    expect(withinOneEdit('کتاب', 'باتک')).toBe(false);
  });

  it('weighs edits by how easily a listener confuses them', () => {
    expect(editCost('کتاب', 'کتاب')).toBe(0);
    expect(editCost('صد', 'سد')).toBe(0.25);
    expect(editCost('کتب', 'کتاب')).toBe(0.5); // a dropped long vowel restored
    expect(editCost('کتاب', 'کباب')).toBe(1);
    expect(editCost('بیمرستن', 'بیمارستان')).toBe(1);
    expect(editCost('کاتب', 'کتاب')).toBe(1);
  });

  it('finds similar words by sound, cheapest first', () => {
    const lex = new Lexicon(['بیمارستان', 'کتاب', 'کباب', 'شتاب'], [['رفت', 'رو']]);
    expect(lex.similar('بیمرستن', 1.5)).toEqual([{ word: 'بیمارستان', cost: 1 }]);
    expect(lex.similar('بیمرستن', 1)).toEqual([]);
    expect(lex.similar('کطاب').map((s) => s.word)).toEqual(['کتاب', 'کباب']);
    expect(lex.similar('کطاب', 1.5).map((s) => s.word)).toEqual(['کتاب', 'کباب', 'شتاب']);
    expect(lex.similar('رفط').map((s) => s.word)).toContain('رفت');
  });
});

describe('word pairs', () => {
  it('decode to the same pairs as the app engine', async () => {
    const { isKnownPair } = await import('../../../../src/engine/pairs');
    const { getLexicon } = await import('./lexicon');
    const lex = getLexicon();
    const words = ['از', 'به', 'در', 'این', 'که', 'را', 'با', 'آن', 'یک', 'برای', 'می', 'هم', 'خود', 'تا', 'کار', 'سال', 'روز', 'مردم', 'ایران', 'کشور'];
    let known = 0;
    for (const a of words) {
      for (const b of words) {
        expect(lex.isPair(a, b), `${a} ${b}`).toBe(isKnownPair(a, b));
        if (isKnownPair(a, b)) known++;
      }
    }
    expect(known).toBeGreaterThan(5);
  });
});

describe('licence notices', () => {
  it('ship with the package and match the repository', () => {
    for (const file of ['hazm.txt', 'common-voice.txt']) {
      const shipped = readFileSync(new URL(`../../licenses/${file}`, import.meta.url), 'utf8');
      expect(shipped).toBe(readFileSync(new URL(`../../../../licenses/${file}`, import.meta.url), 'utf8'));
    }
    expect(readFileSync(new URL('../../licenses/hazm.txt', import.meta.url), 'utf8')).toContain('Copyright (c) 2013 Alireza Nourian');
    expect(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).files).toContain('licenses');
  });
});

describe('quick wins from recognizer output (#73)', () => {
  const one = (word: string) => suggest(word, { mark: 'unknown' })[0];

  it('knows words the dictionary lacked', () => {
    for (const w of ['واداشت', 'ناکرده', 'فورا', 'معمولا', 'حتما', 'المومنین', 'المؤمنین', 'ذی', 'این‌هاست', 'کجاست']) {
      expect(isKnownWord(w), w).toBe(true);
    }
    // A tanwin adverb without the mark is no colloquial plural, and no other word than with it.
    expect(one('معمولا')).toMatchObject({ best: 'معمولا', reasons: [], uncertain: false });
    expect(one('حتماً').candidates).not.toContain('حتما');
  });

  it('offers the written form of more colloquial forms', () => {
    expect(one('خودشو')).toMatchObject({ reasons: ['colloquial'], candidates: ['خودش را'] });
    expect(one('میاره')).toMatchObject({ reasons: ['colloquial'], candidates: ['می\u200cآورد'] });
    expect(one('میخوره')).toMatchObject({ reasons: ['colloquial'], candidates: ['می\u200cخورد'] });
  });

  it('still joins a perfect ending or copula written apart', () => {
    expect(suggest('نوشته اند')[0]).toMatchObject({ best: 'نوشته\u200cاند', reasons: ['merge'] });
    expect(suggest('خوب اند')[0]).toMatchObject({ best: 'خوب\u200cاند', reasons: ['merge'] });
    expect(suggest('رفته ایم')[0]).toMatchObject({ best: 'رفته\u200cایم', reasons: ['merge'] });
  });

  it('keeps a standalone اید in doubt instead of replacing it', () => {
    // Before #73 it became عید; it may as well be a misheard آید or the ending of a word.
    expect(one('اید')).toMatchObject({ best: 'اید', uncertain: true });
  });

  it('reads the copula ست after a plural', () => {
    expect(isKnownWord('کتاب‌هاست')).toBe(true);
  });

  it('changes an unknown word only when one option clearly wins', () => {
    // Split with a half that is only a word plus an ending: offered, not applied.
    expect(one('شکارتخانه')).toMatchObject({ best: 'شکارتخانه', uncertain: true });
    expect(one('شکارتخانه').candidates).toContain('شکارت خانه');
    // A sound-alike that rests on a guessed ending, and a likelier edit: offered, not applied.
    expect(one('مسلت')).toMatchObject({ best: 'مسلت', uncertain: true });
    expect(one('مسلت').candidates).toContain('مسلط');
    // Two letters sound like too many words, also with a diacritic or a half-space.
    for (const w of ['سط', 'سَط', 'س\u200cط']) expect(one(w)).toMatchObject({ best: w, uncertain: true });
    // A close word at least as likely as a split keeps the word: offered, not split.
    for (const [w, close] of [['کتبخانه', 'کتابخانه'], ['ماهاره', 'ماهواره']]) {
      expect(one(w)).toMatchObject({ best: w, uncertain: true });
      expect(one(w).candidates[0]).toBe(close);
    }
    // A word of its own now, not آند.
    expect(one('اند').best).toBe('اند');
    // A clear sound-alike is still applied.
    expect(one('موزوع').best).toBe('موضوع');
  });
});

describe('candidates that follow how recognizers err (#73)', () => {
  const offered = (word: string) => {
    const s = suggest(word)[0];
    return [s.best, ...s.candidates.slice(0, 5)];
  };

  it('offers the intended word within the first five', () => {
    const pairs = [
      ['گربت', 'غربت'], // گ/غ across sound classes
      ['قطفار', 'غفار'],
      ['طاف', 'طواف'], // a dropped long vowel
      ['جاسوسسی', 'جاسوسی'], // a doubled letter
      ['ناپااک', 'ناپاک'],
      ['تووافق', 'توافق'],
      ['مععظه', 'موعظه'],
      ['فرراانه', 'فرزانه'],
      ['کسیخم', 'کسی هم'], // run together, one half misheard
      ['بهاد', 'به یاد'],
      ['کمه', 'کمی'], // final ی heard as ه
      ['دلواپسه', 'دلواپسی'],
      ['پاکه', 'پاکی'],
    ];
    for (const [word, intended] of pairs) expect(offered(word), word).toContain(intended);
  });

  it('weighs near letters and restored vowels', () => {
    expect(editCost('گربت', 'غربت')).toBe(0.5);
    expect(editCost('طاف', 'طواف')).toBe(0.5); // restoring a dropped vowel
    expect(editCost('طواف', 'طاف')).toBe(0.6); // dropping one the recognizer added
  });

  it('keeps the colloquial reading next to the final ی', () => {
    const s = suggest('کمه')[0];
    expect(s.reasons).toEqual(['colloquial']);
    expect(s.candidates.slice(0, 2)).toEqual(['کم است', 'کمی']);
  });

  it('offers no final ی after ی', () => {
    expect(suggest('حقیقتیه')[0].candidates).not.toContain('حقیقتیی');
  });

  it('offers sound-alikes of a word with a real doubled letter before collapsed readings', () => {
    expect(suggest('مغرر')[0].candidates.slice(0, 2)).toEqual(['مکرر', 'مقرر']);
  });

  it('does not collapse a doubled first letter', () => {
    expect(suggest('ططبیق')[0].best).toBe('تطبیق');
  });

  it('never applies a split guessed with an edit by itself', () => {
    expect(suggest('کسیخم')[0].best).toBe('کسیخم');
    expect(suggest('باحوش')[0].best).toBe('باهوش');
  });
});

describe('context model (#73)', () => {
  const at = (text: string, word: string) => suggest(text).find((w) => w.text === word)!;

  it('loads on request, once', async () => {
    const first = loadContextModel();
    expect(loadContextModel()).toBe(first);
    await first;
    expect(contextModelLoaded()).toBe(true);
  });

  it('flags a known word that hardly fits, keeping it', async () => {
    await loadContextModel();
    expect(at('رئیس دولت موت استعفا داد', 'موت')).toMatchObject({ best: 'موت', uncertain: true, reasons: ['context'] });
    expect(at('رئیس دولت موت استعفا داد', 'موت').candidates).toContain('موقت');
    expect(at('وزیر امور خارجه با همتای خود دیوار کرد', 'دیوار').candidates).toContain('دیدار');
  });

  it('marks a sound-alike only when the context prefers it', async () => {
    await loadContextModel();
    for (const [text, word] of [['سفیر آمریکا احضار شد', 'آمریکا'], ['زائران در حرم امام رضا جمع شدند', 'حرم'], ['ساخت سد جدید آغاز شد', 'سد']]) {
      expect(at(text, word).uncertain, word).toBe(false);
    }
    expect(at('او سد تومان پول داشت', 'سد').best).toBe('صد');
  });

  it('leaves other inflections of the same word and short words alone', async () => {
    await loadContextModel();
    expect(at('من دیروز او را دیدم', 'دیدم').reasons).not.toContain('context');
    expect(at('من دیروز او را دیدم', 'او').reasons).not.toContain('context');
  });

  it('reads neighbours as the build counted them, and knows which it knows', async () => {
    const { ContextModel } = await import('./context');
    const model = new ContextModel(await import('./data/contextData'), getLexicon());
    // Arabic yeh and a diacritic in a neighbour do not hide it.
    expect(model.lift('آمریکا', 'سفير', 'احضار')).toBe(model.lift('آمریکا', 'سفیر', 'احضار'));
    expect(model.lift('آمریکا', 'سفیرِ', 'احضار')).toBe(model.lift('آمریکا', 'سفیر', 'احضار'));
    expect(model.neighboursKnown('ززززق', 'احضار')).toBe(1);
    // A word the model does not know counts as unseen next to known neighbours, not as neutral.
    expect(model.lift('ززززق', 'سفیر', 'احضار')).toBeLessThan(1);
  });

  it('does not let the context push out a written word it does not know', async () => {
    await loadContextModel();
    // کتاب‌هایش is a known word (an inflection) but not in the model: the context stays neutral.
    const w = at('او کتاب‌هایش را آورد', 'کتاب‌هایش');
    expect(w.best).toBe('کتاب‌هایش');
    expect(w.reasons).not.toContain('context');
  });

  it('keeps a word the model does not know as without the model, and an attested name unmarked', async () => {
    await loadContextModel();
    expect(at('آیین مانوی گسترش یافت', 'مانوی').best).toBe('مانوی');
    const ali = at('علی فردا می‌آید', 'علی');
    expect(ali).toMatchObject({ best: 'علی', uncertain: false });
  });

  it('decides words without a lift for both sides as without the model', async () => {
    // The baseline comes from a fresh module instance, in which the model was never loaded.
    vi.resetModules();
    const fresh = await import('./index');
    expect(fresh.contextModelLoaded()).toBe(false);
    await loadContextModel();
    for (const [text, word] of [['آیین مانوی گسترش یافت', 'مانوی'], ['به صمع شد', 'صمع'], ['با طبر رفتم', 'طبر']]) {
      const without = fresh.suggest(text).find((w) => w.text === word)!;
      const withModel = at(text, word);
      expect({ best: withModel.best, uncertain: withModel.uncertain }, word).toEqual({ best: without.best, uncertain: without.uncertain });
    }
  });
});
