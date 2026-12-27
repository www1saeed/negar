import { describe, expect, it } from 'vitest';
import { canonical } from './canonical';
import { convertText, pinglishToPersian as p2f } from './engine';
import { cleanZwnj, normalizeChars, normalizePersian, ZWNJ } from './orthography';
import type { WordPart } from './wordParts';

const Z = ZWNJ;

describe('Canonicalization', () => {
  it('normalizes equivalent spellings', () => {
    expect(canonical('mirawam')).toBe(canonical('miravam'));
    expect(canonical('mi-rawam')).toBe('miravam');
    expect(canonical('migooyam')).toBe('miguyam');
    expect(canonical('miguiam')).toBe('miguyam');
    expect(canonical('rafteh')).toBe('rafte');
    expect(canonical('Qahve')).toBe('ghahve');
    expect(canonical('xub')).toBe('khub');
  });
  it('distinguishes a from aa', () => {
    expect(canonical('dar')).not.toBe(canonical('daar'));
  });
  it('keeps plain keys equivalent to the full ordered spelling rewrites', () => {
    // A separator forces the full path and disappears before the rewrites.
    for (const word of [
      'SALAM', "ba'd", 'phone', 'check', 'cafe', 'xak', 'qom', 'web',
      'door', 'rouz', 'seeb', 'bia', 'rafteh', 'aia', 'ooiam', 'eeeh',
    ]) {
      expect(canonical(word)).toBe(canonical(word + '_'));
    }
  });
});

describe('ZWNJ in می‌ and نمی‌ prefixes', () => {
  it.each(['mirawam', 'mi rawam', 'miravam', 'mi-rawam', 'Mirawam'])('%s → می‌روم', (input) => {
    expect(p2f(input)).toBe(`می${Z}روم`);
  });
  it.each(['mikhoram', 'mi khoram', 'mi-khoram', 'mixoram'])('%s → می‌خورم', (input) => {
    expect(p2f(input)).toBe(`می${Z}خورم`);
  });
  it.each(['migooyam', 'mi gooyam', 'miguyam', 'miguiam', 'mi-gooyam'])('%s → می‌گویم', (input) => {
    expect(p2f(input)).toBe(`می${Z}گویم`);
  });
  it('writes نمی‌دانم', () => {
    expect(p2f('nemidanam')).toBe(`نمی${Z}دانم`);
    expect(p2f('nemi danam')).toBe(`نمی${Z}دانم`);
  });
  it('writes other verb forms', () => {
    expect(p2f('miayam')).toBe(`می${Z}آیم`);
    expect(p2f('miraftam')).toBe(`می${Z}رفتم`);
    expect(p2f('nemikonim')).toBe(`نمی${Z}کنیم`);
    expect(p2f('raftam')).toBe('رفتم');
    expect(p2f('naraftand')).toBe('نرفتند');
    expect(p2f('beravam')).toBe('بروم');
    expect(p2f('bekhor')).toBe('بخور');
    expect(p2f('mige')).toBe(`می${Z}گه`);
  });
  it('handles verbs with an object clitic', () => {
    expect(p2f('mibinamet')).toBe(`می${Z}بینمت`);
    expect(p2f('didamesh')).toBe('دیدمش');
  });
  it('handles colloquial verbs', () => {
    expect(p2f('nemidunam chi begam')).toBe(`نمی${Z}دونم چی بگم`);
    expect(p2f('midoonam ke to mitooni')).toBe(`می${Z}دونم که تو می${Z}تونی`);
  });
  it('inserts a ZWNJ after mi in unfamiliar verbs', () => {
    expect(p2f('mi telefonam')).toMatch(new RegExp(`^می${Z}`));
  });
  it('writes standalone mi as می', () => {
    expect(p2f('mi')).toBe('می');
  });
});

describe('Perfect tense with است', () => {
  it.each(['rafte ast', 'rafteh ast', 'rafte-ast', 'rafteast'])('%s → رفته‌است', (input) => {
    expect(p2f(input)).toBe(`رفته${Z}است`);
  });
  it('can separate است using a space', () => {
    expect(p2f('rafte ast', { astMode: 'space' })).toBe('رفته است');
  });
  it('joins the auxiliary in آمده‌است and شده‌است', () => {
    expect(p2f('amade ast')).toBe(`آمده${Z}است`);
    expect(p2f('shode ast')).toBe(`شده${Z}است`);
    expect(p2f('rafte am')).toBe(`رفته${Z}ام`);
  });
  it('separates است after a consonant', () => {
    expect(p2f('khub ast')).toBe('خوب است');
  });
});

describe('Plural ‌ها', () => {
  it.each(['mah ha', 'mahha', 'mah-ha', 'maah ha'])('%s → ماه‌ها', (input) => {
    expect(p2f(input)).toBe(`ماه${Z}ها`);
  });
  it('keeps the ZWNJ in کتاب‌ها', () => {
    expect(p2f('ketabha')).toBe(`کتاب${Z}ها`);
    expect(p2f('ketab ha')).toBe(`کتاب${Z}ها`);
    expect(p2f('ketabhaye')).toBe(`کتاب${Z}های`);
  });
  it('omits redundant ZWNJ after non-joining letters', () => {
    expect(p2f('daru ha')).toBe('داروها');
    expect(p2f('dokhtar ha')).toBe('دخترها');
  });
  it('joins comparatives with a ZWNJ', () => {
    expect(p2f('bozorgtar')).toBe(`بزرگ${Z}تر`);
  });
});

describe('Lexicon and orthography', () => {
  it('writes an initial آ', () => {
    expect(p2f('ab')).toBe('آب');
    expect(p2f('amad')).toBe('آمد');
    expect(p2f('aaftab')).toMatch(/^آ/);
  });
  it('converts a full sentence', () => {
    expect(p2f('ketabhaye jadid ro kharidam va khundam.')).toBe(`کتاب${Z}های جدید رو خریدم و خوندم.`);
    expect(p2f('emruz mikhastam beram bazar vali nashod.')).toBe(`امروز می${Z}خواستم برم بازار ولی نشد.`);
    expect(p2f('bache ha dar khane hastand')).toBe(`بچه${Z}ها در خانه هستند`);
  });
  it('maps sentence punctuation to Persian', () => {
    expect(p2f('salam, chetori?')).toBe('سلام، چطوری؟');
    expect(p2f('man khube; to?')).toMatch(/؛ تو؟$/);
  });
  it('writes possessive and indefinite suffixes', () => {
    expect(p2f('ketabam')).toBe('کتابم');
    expect(p2f('khaneam')).toBe(`خانه${Z}ام`);
    expect(p2f('khubi?')).toBe('خوبی؟');
  });
  it('Ezafe', () => {
    expect(p2f('ketab e man')).toBe('کتاب من');
    expect(p2f('khane ye ma')).toBe(`خانه${Z}ی ما`);
  });
  it('supports both Persian and Latin digits', () => {
    expect(p2f('2 ta 3.5')).toBe('۲ تا ۳٫۵');
    expect(p2f('12', { persianDigits: false })).toBe('12');
  });
  it('preserves Persian and literal text', () => {
    expect(p2f('salam سلام')).toBe('سلام سلام');
    expect(p2f('`WhatsApp` salam')).toBe('WhatsApp سلام');
  });
  it('normalizes Arabic characters to Persian', () => {
    expect(p2f('يك كتاب')).toBe('یک کتاب');
  });
  it('falls back to transliteration rules', () => {
    expect(p2f('sabad')).toBe('سبد');
    expect(p2f('shirin')).toBe('شیرین');
  });
  it('preserves line breaks and spaces', () => {
    expect(p2f('salam\nkhubi')).toBe('سلام\nخوبی');
    expect(p2f('man  to')).toBe('من  تو');
  });
});

describe('Candidates', () => {
  it('offers candidates for ambiguous letters', () => {
    const seg = convertText('sabr').find((s) => s.kind === 'word')!;
    expect(seg.auto).toBe('صبر');
    const seg2 = convertText('sorat', { dictionary: null }).find((s) => s.kind === 'word')!;
    expect(seg2.candidates).toEqual(expect.arrayContaining(['صرت', 'سرط', 'سرات']));
  });
  it('includes the original Latin spelling', () => {
    const words = convertText('salam WhatsApp mi-rawam').filter((s) => s.kind === 'word');
    expect(words.map((w) => w.latin)).toEqual(['salam', 'WhatsApp', 'mi-rawam']);
  });
  it('reapplies a learned Latin spelling', () => {
    const lookup = (k: string) => (k === 'vatsap' ? 'WhatsApp' : undefined);
    expect(p2f('man watsap daram', { lookup })).toBe('من WhatsApp دارم');
  });
  it('offers both spellings of است', () => {
    const seg = convertText('rafte ast').find((s) => s.kind === 'word')!;
    expect(seg.candidates).toContain('رفته است');
  });
});

describe('Learned corrections in the engine', () => {
  it('override automatic output using context', () => {
    const lookup = (key: string, prev?: string) =>
      prev === 'man' && key === 'dar' ? 'دار' : key === 'sorat' ? 'صورت' : undefined;
    const segs = convertText('sorat man dar', { lookup, dictionary: null });
    const words = segs.filter((s) => s.kind === 'word');
    expect(words[0].auto).toBe('صورت');
    expect(words[0].source).toBe('learned');
    expect(words[0].base).not.toBe('صورت');
    expect(words[2].auto).toBe('دار');
    expect(words[2].prevKey).toBe('man');
  });
  it('use the same key for equivalent inputs', () => {
    const keys = ['mirawam', 'mi rawam', 'mi-rawam', 'miravam'].map(
      (s) => convertText(s).find((x) => x.kind === 'word')!.key,
    );
    expect(new Set(keys).size).toBe(1);
    const k2 = ['rafte ast', 'rafteh ast', 'rafteast'].map((s) => convertText(s).find((x) => x.kind === 'word')!.key);
    expect(new Set(k2).size).toBe(1);
  });
});

describe('Orthography', () => {
  it('normalizes Arabic digits and letters without losing paragraph boundaries', () => {
    const input = `${Z}كتاب ١٢٣\r\n${Z}على${Z}`;
    const normalized = normalizePersian(input);
    expect(normalized).toBe('کتاب ۱۲۳\r\nعلی');
    expect(normalizePersian(normalized)).toBe(normalized);
  });

  it('normalizeChars preserves length', () => {
    const s = 'كتاب علي';
    expect(normalizeChars(s)).toBe('کتاب علی');
    expect(normalizeChars(s).length).toBe(s.length);
  });
  it('cleanZwnj', () => {
    expect(cleanZwnj(`دارو${Z}ها`)).toBe('داروها');
    expect(cleanZwnj(`می${Z}${Z}روم`)).toBe(`می${Z}روم`);
    expect(cleanZwnj(`رفته${Z} است`)).toBe('رفته است');
    expect(normalizePersian(`كتاب${Z}`)).toBe('کتاب');
  });
});

describe('Optional learned stems', () => {
  const stems = new Map([['tarah', 'طراح']]);

  it('uses the default reading without a learned stem', () => {
    expect(p2f('tarahi')).not.toBe('طراحی');
  });

  it.each([
    ['tarahi', 'طراحی'],
    ['tarahha', `طراح${Z}ها`],
    ['tarah-ha', `طراح${Z}ها`],
    ['tarah ha', `طراح${Z}ها`],
    ['tarahesh', 'طراحش'],
    ['tarahiha', `طراحی${Z}ها`],
    ['tarahan', 'طراحان'],
    ['tarahane', 'طراحانه'],
    ['tarahe', 'طراحه'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input, { stems })).toBe(expected);
  });

  it('identifies the stem source and offers the unlearned reading', () => {
    const [seg] = convertText('tarahi', { stems });
    expect(seg.source).toBe('stem');
    expect(seg.base).toBe('طراحی');
    expect(seg.candidates).toContain(p2f('tarahi'));
  });

  it('gives priority to exact corrections, lexical readings and verbs', () => {
    const dar = new Map([['dar', 'دار']]);
    expect(p2f('daram', { stems: dar })).toBe('دارم');
    expect(p2f('midaram', { stems: dar })).toBe(p2f('midaram'));
    expect(p2f('dare', { stems: dar })).toBe(p2f('dare'));
    const lookup = (k: string) => (k === 'tarahi' ? 'ترحی' : undefined);
    expect(p2f('tarahi', { stems, lookup })).toBe('ترحی');
  });

  it('applies short stems to suffixes only', () => {
    const ab = new Map([['ab', 'آب']]);
    expect(p2f('abi', { stems: ab })).toBe('آبی');
    expect(p2f('abru', { stems: ab })).toBe(p2f('abru'));
  });
});

describe('Word parts', () => {
  const convert = (src: string, entries: Record<string, WordPart>) => {
    const parts = new Map(Object.entries(entries));
    const stems = new Map([...parts].filter(([, p]) => p.start).map(([k, p]) => [k, p.fa]));
    return p2f(src, { parts, stems });
  };
  const tarah: WordPart = { fa: 'طراح', start: true, middle: true, end: true };

  it.each([
    ['tarahamun', 'طراحمون'],
    ['hamtarah', 'همطراح'],
    ['hamtarahi', 'همطراحی'],
    ['bitarah', `بی${Z}طراح`],
    ['hamtarahgar', 'همطراحگر'],
  ])('applies a part at any chosen position: %s', (src, fa) => expect(convert(src, { tarah })).toBe(fa));

  it('combines two parts and joins them as chosen', () => {
    const hatami: WordPart = { fa: 'حاتمی', start: true };
    expect(convert('hatamipur', { hatami, pur: { fa: 'پور', end: true } })).toBe(`حاتمی${Z}پور`);
    expect(convert('hatamipur', { hatami, pur: { fa: 'پور', end: true, join: 'none' } })).toBe('حاتمیپور');
    expect(convert('hatamipur', { hatami, pur: { fa: 'پور', end: true, join: 'space' } })).toBe('حاتمی پور');
  });

  it('only applies at the chosen positions', () => {
    expect(convert('hamtarah', { tarah: { fa: 'طراح', start: true } })).toBe(p2f('hamtarah'));
    expect(convert('tarahi', { tarah: { fa: 'طراح', end: true } })).toBe(p2f('tarahi'));
  });

  it.each(['darya', 'daryaft', 'darbare ye film', 'darakht'])('keeps the known word %s', (src) => {
    expect(convert(src, { dar: { fa: 'دار', start: true, end: true } })).toBe(p2f(src));
  });

  it('keeps words that morphology already knows', () => {
    const parts: Record<string, WordPart> = {
      dar: { fa: 'دار', end: true }, saz: { fa: 'ساز', end: true }, bin: { fa: 'بین', end: true },
      khan: { fa: 'خان', end: true }, kard: { fa: 'کرد', middle: true, end: true },
    };
    for (const src of ['madaram', 'baradaram', 'madarha', 'pedare man', 'besazam', 'nasazi', 'bebinam', 'bekhanam', 'nakardam', 'nakarde bud']) {
      expect(convert(src, parts)).toBe(p2f(src));
    }
  });

  it.each([
    ['hamtarahan', 'همطراحان'],
    ['hamtarahe khub', 'همطراح خوب'],
    ['hamtarah ha', `همطراح${Z}ها`],
    ['hamtarahha', `همطراح${Z}ها`],
    ['bitarah e khub', `بی${Z}طراح خوب`],
  ])('inflects a word with a part: %s', (src, fa) => {
    expect(convert(src, { tarah })).toBe(fa);
    expect(convert(src, { tarah: { fa: 'طراح', end: true } })).toBe(fa);
  });

  it('prefers a longer learned start and respaces known compounds on request', () => {
    const pur: WordPart = { fa: 'پور', end: true };
    expect(convert('hatamipuri', { pur, hatamipur: { fa: 'حاتم‌پور', start: true } })).toBe('حاتم‌پوری');
    expect(p2f('karimzade')).toBe(`کریم${Z}زاده`);
    expect(convert('karimzade', { zade: { fa: 'زاده', end: true, join: 'space' } })).toBe('کریم زاده');
    expect(convert('karimpure aziz', { pur: { ...pur, join: 'space' } })).toBe('کریم پور عزیز');
    expect(convert('sinapurha', { pur: { ...pur, join: 'none' } })).toBe('سیناپورها');
    expect(convert('hatamnezhadhaye irani', { nezhad: { fa: 'نژاد', end: true, join: 'zwnj' } })).toBe(`حاتم${Z}نژادهای ایرانی`);
    expect(convert('ma hamkarim', { kar: { fa: 'کار', end: true, join: 'none' } })).toBe('ما همکاریم');
    expect(convert('forudgahe', { gah: { fa: 'گاه', end: true, join: 'zwnj' } })).toBe('فرودگاه');
    expect(convert('madaram', { dar: { fa: 'دار', end: true, join: 'none' } })).toBe('مادرم');
    for (const join of ['none', 'zwnj', 'space'] as const) {
      expect(convert('rudkhaneye bozorg', { khan: { fa: 'خان', middle: true, end: true, join } })).toBe(p2f('rudkhaneye bozorg'));
    }
  });

  it.each([
    ['rezam', { reza: 'رضا' }, 'رضام'],
    ['sinayi', { sina: 'سینا' }, 'سینایی'],
    ['alim', { ali: 'علی' }, 'علیم'],
    ['taram', { tara: 'تارا' }, 'تارام'],
  ])('keeps a saved name ending in a vowel before short endings: %s', (src, stems, fa) => {
    expect(p2f(src, { stems: new Map(Object.entries(stems)) })).toBe(fa);
  });

  it('keeps exceptions and offers the part as an alternative', () => {
    const except = new Set(['tarahi', 'hamtarah']);
    for (const src of ['tarahi', 'hamtarah']) expect(convert(src, { tarah: { ...tarah, except } })).toBe(p2f(src));
    const [seg] = convertText('samimi', { stems: new Map([['sam', 'سام']]) });
    expect(seg.auto).toBe('صمیمی');
    expect(seg.candidates.some((c) => c.startsWith('سام'))).toBe(true);
  });
});

describe('Direct Persian input', () => {
  it('preserves Persian without transliteration or learned corrections', () => {
    const fa = `من طراحی می${Z}کنم، ولی کتاب${Z}ها را نخوانده${Z}ام؟ «۱۲۳»`;
    expect(p2f(fa)).toBe(fa);
    expect(convertText('طراحی').filter((s) => s.kind === 'word')).toHaveLength(0);
  });

  it('handles Persian mixed with Pinglish', () => {
    expect(p2f('man طراحی mikonam')).toBe(`من طراحی می${Z}کنم`);
  });

  it('normalizes Arabic character variants', () => {
    expect(p2f('علي كتاب')).toBe('علی کتاب');
  });
});

describe('Corrections before a separately typed ending', () => {
  const lookup = (k: string) => (({ logo: 'لوگو', ketab: 'کتابچه', mi: 'مای', khaste: 'خواسته' }) as Record<string, string>)[k];

  it.each([
    ['logo hay', 'لوگوهای'],
    ['logo haye man', 'لوگوهای من'],
    ['logo ha', 'لوگوها'],
    ['logo ye man', 'لوگوی من'],
    ['ketab ha', 'کتابچه‌ها'],
    ['khaste am', 'خواسته‌ام'],
  ])('%s → %s', (src, fa) => {
    expect(p2f(src, { lookup })).toBe(fa);
  });

  it('leaves verb prefixes and attached spellings alone', () => {
    expect(p2f('mi ravam', { lookup })).toBe(p2f('mi ravam'));
    expect(p2f('logohay', { lookup })).toBe(p2f('logohay'));
  });

  it('prefers a correction of the whole group and offers the computed reading', () => {
    const own = (k: string) => (k === 'logohay' ? 'نشان‌های' : lookup(k));
    expect(p2f('logo hay', { lookup: own })).toBe('نشان‌های');
    expect(convertText('logo hay', { lookup })[0].candidates).toContain('لگوهای');
  });

  it('uses the correction saved for the previous word', () => {
    const inContext = (k: string, prev?: string) => (k === 'logo' && prev === 'in' ? 'لوگو' : undefined);
    expect(p2f('in logo ha', { lookup: inContext })).toBe('این لوگوها');
    expect(p2f('logo ha', { lookup: inContext })).toBe(p2f('logo ha'));
  });

  it.each([
    ['khane ha', 'khane', 'خانه‌ی', 'خانه‌ها'],
    ['khane ha', 'khane', 'خانهٔ', 'خانه‌ها'],
    ['khane ha', 'khane', 'خانۀ', 'خانه‌ها'],
    ['khane ye man', 'khane', 'خانه‌ی', 'خانه‌ی من'],
    ['ketab ha', 'ketab', 'کتابِ', 'کتاب‌ها'],
    ['ketab e man', 'ketab', 'کتابِ', 'کتابِ من'],
    ['logo ha', 'logo', 'لوگوی', 'لوگوها'],
    ['chay ha', 'chay', 'چای', 'چای‌ها'],
  ])('drops a learned Ezafe before other endings: %s (%s → %s)', (src, key, value, fa) => {
    expect(p2f(src, { lookup: (k) => (k === key ? value : undefined) })).toBe(fa);
  });
});

describe('Ezafe after a vowel', () => {
  it.each([
    ['radio e man', 'رادیوی من'],
    ['khane e man', `خانه${Z}ی من`],
    ['abi e asemani', 'آبی آسمانی'],
    ['site e man', 'سایت من'],
  ])('writes the link of a separate e: %s → %s', (src, fa) => {
    expect(p2f(src)).toBe(fa);
  });

  it('keeps a separate e apart from verbs, function words and e-mail', () => {
    const words = (src: string) => convertText(src).filter((s) => s.kind === 'word').map((s) => s.src);
    expect(words('kardi e man')).toEqual(['kardi', 'e', 'man']);
    expect(words('hala e man')).toEqual(['hala', 'e', 'man']);
    expect(words('khane e-mail')).toEqual(['khane', 'e-mail']);
    // The colloquial copula stays visible.
    expect(words('in abi e')).toEqual(['in', 'abi', 'e']);
    expect(words('in abi e, na?')).toEqual(['in', 'abi', 'e', 'na']);
    expect(words('chi e in')).toEqual(['chi', 'e', 'in']);
  });

  const learn = (key: string, value: string) => (k: string) => (k === key ? value : undefined);
  it.each([
    ['logo e sherkat', 'logo', 'لوگو', 'لوگوی شرکت'],
    ['logoye sherkat', 'logo', 'لوگو', 'لوگوی شرکت'],
    ['logoye sherkat', 'logo', 'لوگوی', 'لوگوی شرکت'],
  ])('applies a correction before Ezafe: %s (%s → %s)', (src, key, value, fa) => {
    expect(p2f(src, { lookup: learn(key, value) })).toBe(fa);
  });

  it('keeps known words and exceptions that only look like an attached Ezafe', () => {
    expect(p2f('paye miz', { lookup: learn('pa', 'پا') })).toBe(p2f('paye miz'));
    const parts = new Map<string, WordPart>([['logo', { fa: 'لوگو', end: true, except: new Set(['logoye']) }]]);
    expect(p2f('logoye', { lookup: learn('logo', 'لوگو'), parts })).toBe(p2f('logoye'));
  });
});
