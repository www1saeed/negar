import { beforeAll, describe, expect, it } from 'vitest';
import { pinglishToPersian as p2f } from './engine';
import { LEIPZIG_PAIRS_COUNT, LEIPZIG_PAIRS_DICTIONARY } from './leipzigPairData';
import { loadLeipzigPairs } from './leipzigPairs';
import { addLeipzigPairs } from './leipzigPairsStatic';
import { ZWNJ } from './orthography';
import { addWordPairs, isKnownPair, knownPairCount, pairsMatchDictionary } from './pairs';

const Z = ZWNJ;

// Vitest runs each test file in its own module state, so the pairs start unloaded here.
describe('Leipzig word pairs (#37)', () => {
  it('match the current word list (rerun build-leipzig-pairs.mjs after build-dictionary.mjs)', () => {
    expect(pairsMatchDictionary({ dictionary: LEIPZIG_PAIRS_DICTIONARY })).toBe(true);
  });
  it('are unused until loaded, then merged with the Common Voice pairs', async () => {
    const before = knownPairCount();
    expect(isKnownPair('فصل', 'بهار')).toBe(false);
    expect(p2f('fasle bahar')).toBe('فاصله بهار');
    expect(await loadLeipzigPairs()).toBe(true);
    expect(await loadLeipzigPairs()).toBe(true);
    expect(isKnownPair('فصل', 'بهار')).toBe(true);
    expect(isKnownPair('دست', 'راست')).toBe(true);
    // Shared pairs are stored once.
    expect(knownPairCount()).toBeGreaterThan(before);
    expect(knownPairCount()).toBeLessThan(before + LEIPZIG_PAIRS_COUNT);
    expect(addLeipzigPairs()).toBe(true);
    expect(knownPairCount()).toBeLessThan(before + LEIPZIG_PAIRS_COUNT);
  });
  it('ignore a pair list built from another word list', () => {
    expect(addWordPairs({ dictionary: '1:x', count: 1, pairs: 'AQ==' })).toBe(false);
  });
  // Last in the file, so the unloaded-state check above still runs first (and alone).
  describe('once loaded', () => {
    beforeAll(async () => {
      expect(await loadLeipzigPairs()).toBe(true);
    });
    it.each([
      ['fasle bahar', 'فصل بهار'],
      ['eyde noruz', 'عید نوروز'],
      ['chera esrar mikoni', `چرا اصرار می${Z}کنی`],
      ['tu kuche ye gorbe didam', 'تو کوچه یه گربه دیدم'],
      ['baraye khale ye hedye kharidam', 'برای خاله یه هدیه خریدم'],
      ['az baba ye soal porsidam', 'از بابا یه سؤال پرسیدم'],
      ['ali ro tu khune ye doost didam', `علی رو تو خونه${Z}ی دوست دیدم`],
      ['mano tu khune ye doost did', `منو تو خونه${Z}ی دوست دید`],
      ['kelido be hamsaye ye madar dadam', `کلیدو به همسایه${Z}ی مادر دادم`],
      ['az bacheha ye kelas porsidam', `از بچه${Z}های کلاس پرسیدم`],
      ['maryam ye bache ye pesar dare', `مریم یه بچه${Z}ی پسر داره`],
      ['az baba ye dokhtar porsidam', 'از بابای دختر پرسیدم'],
      ['bara baba ye mashin kharidim', 'برا بابا یه ماشین خریدیم'],
      ['do ta bache ye pesar daram', `دو تا بچه${Z}ی پسر دارم`],
      ['ye doone bache ye pesar daram', `یه دونه بچه${Z}ی پسر دارم`],
      ['diruz ye bache ye gorbe didam', `دیروز یه بچه${Z}ی گربه دیدم`],
    ])('decide between close readings: %s → %s', (input, expected) => {
      expect(p2f(input)).toBe(expected);
    });
  });
});
