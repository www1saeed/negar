import { describe, expect, it } from 'vitest';
import { canonical } from './canonical';
import { alignmentCost, Dictionary, getDictionary, persianSkeletons, pinglishSkeleton } from './dictionary';
import { convertText, convertWord, pinglishToPersian as p2f } from './engine';
import { ZWNJ } from './orthography';
import { isKnownPair, pairsMatchDictionary } from './pairs';
import { parseUnits, transliterate } from './translit';

const Z = ZWNJ;
const word = (input: string) => convertText(input).find((s) => s.kind === 'word')!;

describe('Consonant skeleton', () => {
  it('collapses letters with the same sound', () => {
    expect(persianSkeletons('صبر')[0]).toBe(persianSkeletons('سبر')[0]);
    expect(persianSkeletons('طرف')[0]).toBe(persianSkeletons('ترف')[0]);
    expect(new Set(['ذهن', 'زهن', 'ضهن', 'ظهن'].map((w) => persianSkeletons(w)[0])).size).toBe(1);
    expect(persianSkeletons('حسین')[0]).toBe(persianSkeletons('هسین')[0]);
    expect(persianSkeletons('غزل')[0]).toBe(persianSkeletons('قزل')[0]);
  });
  it('drops vowel letters and ع, and indexes final ه both ways', () => {
    expect(persianSkeletons('علی')).toEqual(['l']);
    expect(persianSkeletons('مدرسه')).toEqual(['mdrsh', 'mdrs']);
  });
  it('gives the same key for Pinglish spellings', () => {
    expect(pinglishSkeleton(canonical('fatemeh'))).toBe(persianSkeletons('فاطمه')[1]);
    expect(pinglishSkeleton(canonical('faateme'))).toBe(pinglishSkeleton(canonical('fatemeh')));
    expect(pinglishSkeleton(canonical('tavallod'))).toBe(persianSkeletons('تولد')[0]);
  });
});

describe('Alignment cost', () => {
  it('prefers spellings whose vowels fit what was typed', () => {
    const u = parseUnits('dust');
    expect(alignmentCost(u, 'دوست')).toBeLessThan(alignmentCost(u, 'دست'));
    const k = parseUnits('ketab');
    expect(alignmentCost(k, 'کتاب')).toBeLessThan(alignmentCost(k, 'کاتب'));
  });
  it('a typed vowel at the start needs a letter (#23)', () => {
    const u = parseUnits('abru');
    expect(alignmentCost(u, 'ابرو')).toBeLessThan(alignmentCost(u, 'برو'));
    const a = parseUnits('abr');
    expect(alignmentCost(a, 'ابر')).toBeLessThan(alignmentCost(a, 'بر'));
  });
  it.each([
    ['abr', 'ابر'],
    ['anar', 'انار'],
    ['ettela', 'اطلاع'],
    ['abru', 'آبرو'],
    ['abruye man', 'آبروی من'],
    ['abruha', 'آبروها'],
  ])('initial vowel (#23): %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['man onlain hastam', 'من آنلاین هستم'],
    ['enghadr khoshhalam', 'آن‌قدر خوشحالم'],
    ['onja', 'آنجا'],
    ['on', 'آن'],
    ['enja', 'اینجا'],
    ['ozr', 'عذر'],
  ])('initial e/o can stand for آ (review): %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('offers the other stems with their Ezafe (review)', () => {
    expect(word('abruye man').candidates).toContain('ابروی');
    expect(word('abru ye man').candidates).toContain('ابروی');
  });
  it('keeps the reading without the initial vowel as a candidate (review)', () => {
    expect(word('abad').candidates).toContain('بعد');
    expect(word('abru').candidates).toContain('برو');
  });
  it('keeps ابرو as a candidate, and words without an initial vowel', () => {
    expect(word('abru').candidates).toContain('ابرو');
    expect(p2f('boro')).toBe('برو');
    expect(p2f('bar')).toBe('بر');
    expect(p2f('baad')).toBe('بعد');
  });
  it('ranks by frequency when the fit is equal', () => {
    const d = new Dictionary(['نظر', 'نذر']);
    expect(d.lookup('nazar').map((m) => m.fa)).toEqual(['نظر', 'نذر']);
  });
});

describe('Dictionary words in the conversion', () => {
  it.each([
    ['nazar', 'نظر'],
    ['taraf', 'طرف'],
    ['ghazal', 'غزل'],
    ['fatemeh', 'فاطمه'],
    ['mohammad', 'محمد'],
    ['hossein', 'حسین'],
    ['ahmad', 'احمد'],
    ['sorat', 'صورت'],
    ['tamiz', 'تمیز'],
    ['zohr', 'ظهر'],
    ['tabiat', 'طبیعت'],
    ['mosafer', 'مسافر'],
    ['tasmim', 'تصمیم'],
    ['hezb', 'حزب'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('marks the source and offers other words with the same skeleton', () => {
    const seg = word('nazar');
    expect(seg.source).toBe('dictionary');
    expect(seg.candidates).toEqual(expect.arrayContaining(['ناظر', 'نذر']));
  });
  it('uses dictionary stems for suffixes', () => {
    expect(p2f('nazaram')).toBe('نظرم');
    expect(p2f('tarafha')).toBe(`طرف${Z}ها`);
    expect(p2f('taraf ha')).toBe(`طرف${Z}ها`);
  });
  it('uses the verb list for verbs without a hand-written stem', () => {
    expect(p2f('mipazam')).toBe(`می${Z}پزم`);
    expect(p2f('nemifahmidam')).toBe(`نمی${Z}فهمیدم`);
    expect(p2f('mijangim')).toBe(`می${Z}جنگیم`);
  });
  it.each(['miposhim', 'mi poshim', 'mi-poshim'])('verb list also for separated mi: %s → می‌پوشیم', (input) => {
    expect(p2f(input)).toBe(`می${Z}پوشیم`);
  });
  it('prefers a plausible past-tense verb over a similar name', () => {
    expect(p2f('bastam')).toBe('بستم');
    expect(p2f('dar ra bastam')).toBe('در را بستم');
    expect(p2f('nabastand')).toBe('نبستند');
    expect(word('bastam').candidates).toContain('بسطام');
  });
  it('lexicon and learned corrections keep precedence', () => {
    expect(p2f('dar')).toBe('در');
    const lookup = (k: string) => (k === 'nazar' ? 'نذر' : undefined);
    expect(p2f('nazar', { lookup })).toBe('نذر');
  });
  it('can be switched off', () => {
    expect(p2f('nazar', { dictionary: null })).not.toBe('نظر');
  });
});

describe('Glued Ezafe (#10)', () => {
  it.each([
    ['dar morede in', 'در مورد این'],
    ['esme man', 'اسم من'],
    ['nazare shoma', 'نظر شما'],
    ['shahre tehran', 'شهر تهران'],
    ['ketabe man', 'کتاب من'],
    ['tarze fekr', 'طرز فکر'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['in khane bozorg ast', 'این خانه بزرگ است'],
    ['madrese ma', 'مدرسه ما'],
    ['hafte ayande', 'هفته آینده'],
    ['name ra neveshtam', 'نامه را نوشتم'],
    ['zende bad', 'زنده بد'],
    ['rafte bud', 'رفته بود'],
    ['dar khaneye ma', `در خانه${Z}ی ما`],
    ['daneshjuye khub', 'دانشجوی خوب'],
  ])('keeps real -e words and the written Ezafe: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('only splits when a word follows', () => {
    expect(p2f('morede')).not.toBe('مورد');
    expect(p2f('morede.')).not.toBe('مورد.');
  });
  it('no Ezafe before a verb, but the stem stays a candidate', () => {
    expect(p2f('pirahanam pare shod')).toBe('پیراهنم پاره شد');
    expect(p2f('kaghaz ra pare kard')).toBe('کاغذ را پاره کرد');
    expect(p2f('kaghaz ra pare kon')).toBe('کاغذ را پاره کن');
    expect(p2f('pare mishavad')).toBe(`پاره می${Z}شود`);
    expect(word('pare shod').candidates).toContain('پر');
  });
  it('a following word written in Persian counts as context', () => {
    expect(p2f('dar morede این')).toBe('در مورد این');
    expect(p2f('pare شد')).toBe('پاره شد');
    expect(p2f('dar morede ، in')).toBe('در مرده ، این');
    // A number is Ezafe context too (#50).
    expect(p2f('morede 12')).toBe('مورد ۱۲');
  });
  it('allows short stems that pass the same comparison', () => {
    expect(p2f('abe sard')).toBe('آب سرد');
    expect(p2f('ab e sard')).toBe('آب سرد');
  });
  it.each([
    ['gole sorkh', 'گل سرخ'],
    ['gole ziba', 'گل زیبا'],
    ['kare khub', 'کار خوب'],
    ['otaghe tamiz', 'اتاق تمیز'],
    ['zabane farsi', 'زبان فارسی'],
    ['moje bozorg', 'موج بزرگ'],
    ['gole سرخ', 'گل سرخ'],
  ])('before an adjective a tie goes to the stem (#12): %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['zende bad', 'زنده بد'],
    ['parde sabz', 'پرده سبز'],
    ['mive taze', 'میوه تازه'],
    ['gole roz', 'گله روز'],
  ])('keeps whole words that fit clearly better or are adjectives themselves: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('never picks a blocked stem, even before an adjective', () => {
    expect(p2f('kase bozorg ra shostam')).toBe('کاسه بزرگ را شستم');
    expect(word('kase bozorg').candidates).toContain('کس');
  });
  it('recognizes a Persian adjective followed by punctuation', () => {
    expect(p2f('gole سرخ،')).toBe('گل سرخ،');
    expect(p2f('pare شد.')).toBe('پاره شد.');
  });
  it('recognizes an adjective that carries its own Ezafe', () => {
    expect(p2f('gole sorkh e man')).toBe('گل سرخ من');
  });
  it.each([
    ['gole sorkhe man', 'گل سرخ من'],
    ['mashine sefide pedaram', 'ماشین سفید پدرم'],
    ['shire garme man', 'شیر گرم من'],
    ['kare khube to', 'کار خوب تو'],
    ['ketabe jadide man', 'کتاب جدید من'],
    ['khaneye bozorge ma', `خانه${Z}ی بزرگ ما`],
  ])('an adjective carries its own glued Ezafe (#14): %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('no Ezafe before را, conjunctions or prepositions', () => {
    expect(p2f('zarde ra joda kardam')).toBe('زرده را جدا کردم');
    expect(p2f('sefide ra joda kardam')).toBe('سفیده را جدا کردم');
    expect(p2f('sefide را joda kardam')).toBe('سفیده را جدا کردم');
  });
  it('a typed -eh on the next word is not an adjective with Ezafe', () => {
    expect(p2f('name zardeh')).toBe('نامه زرده');
    expect(p2f('name زرده')).toBe('نامه زرده');
  });
  it('recognizes an adjective with a written -ye', () => {
    expect(p2f('gole tazeye man')).toBe(`گل تازه${Z}ی من`);
    expect(p2f('gole zibaye man')).toBe('گل زیبای من');
  });
  it('keeps adjectives that end in ه and sentence-final forms', () => {
    expect(p2f('mive taze ra kharidam')).toBe('میوه تازه را خریدم');
    expect(p2f('sorkhe')).toBe('سرخه');
    expect(word('sorkhe man').candidates).toContain('سرخه');
  });
  it('keeps the whole word as a candidate before an adjective', () => {
    expect(word('gole sorkh').candidates).toContain('گله');
  });
  it('treats a typed -eh as the final ه, never as Ezafe', () => {
    expect(p2f('bandeh khoda')).toBe('بنده خدا');
    expect(p2f('moredeh in')).not.toBe('مورد این');
  });
  it('offers the other reading as a candidate', () => {
    const split = convertText('morede in').find((s) => s.kind === 'word')!;
    expect(split.auto).toBe('مورد');
    expect(split.candidates).toContain('مرده');
    const whole = convertText('name ra').find((s) => s.kind === 'word')!;
    expect(whole.auto).toBe('نامه');
    expect(whole.candidates).toContain('نام');
  });
});

describe('Choosing among lexicon readings with Ezafe (#16)', () => {
  it.each([
    ['bade saba', 'باد صبا'],
    ['baade saba', 'باد صبا'],
    ['bade shadid', 'باد شدید'],
    ['dar bade saba', 'در باد صبا'],
    ['bade az nahar bade saba amad', 'بعد از ناهار باد صبا آمد'],
    ['bade nahar', 'بعد ناهار'],
    ['baade nahar', 'بعد ناهار'],
    ['bade jang', 'بعد جنگ'],
    ['bade to', 'بعد تو'],
    ['ghable shoma', 'قبل شما'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['bade az nahar', 'بعد از ناهار'],
    ['bad az nahar', 'بعد از ناهار'],
    ['baad az nahar', 'بعد از ناهار'],
  ])('بعد before از: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['ruze bad', 'روز بد'],
    ['bad shod', 'بد شد'],
    ['hale bad', 'حال بد'],
    ['in kare bad ast', 'این کار بد است'],
    ['bad', 'بد'],
  ])('keeps بد where it is meant: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['in kare bad az nazare man eshtebah ast', 'این کار بد از نظر من اشتباه است'],
    ['badeh az angur dorost mishavad', 'باده از انگور درست می‌شود'],
    ['kare bade man', 'کار بد من'],
    ['bade از ناهار', 'بعد از ناهار'],
    ['ناهار، bade saba', 'ناهار، باد صبا'],
  ])('review cases: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps the other readings as candidates', () => {
    expect(word('bade saba').candidates).toEqual(expect.arrayContaining(['بد', 'بعد']));
  });
});

describe('Written Ezafe after a vowel (#18)', () => {
  it.each([
    ['havaye bad', 'هوای بد'],
    ['havaye garm', 'هوای گرم'],
    ['havaye tehran', 'هوای تهران'],
    ['jaye khali', 'جای خالی'],
    ['aghaye ahmadi', 'آقای احمدی'],
    ['ahuye vahshi', 'آهوی وحشی'],
    ['âvâye boland', 'آوای بلند'],
    ['paye man dard mikonad', `پای من درد می${Z}کند`],
    ['paye to dard gerefte', 'پای تو درد گرفته'],
    ['paye man shekast', 'پای من شکست'],
    ['ruyaye man', 'رؤیای من'],
    ['chaye dagh', 'چای داغ'],
    ['chaye shirin', 'چای شیرین'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['hava ye bad', 'هوای بد'],
    ['daryaye bozorg', 'دریای بزرگ'],
    ['donyaye ma', 'دنیای ما'],
    ['sedaye to', 'صدای تو'],
    ['khaneye ma', `خانه${Z}ی ما`],
    ['baraye man', 'برای من'],
    ['paye miz shekast', 'پایه میز شکست'],
    ['paye bozorg-e miz shekast', 'پایه بزرگ میز شکست'],
    ['paye man az felz ast', 'پایه من از فلز است'],
    ['paye un miz shekast', 'پایه اون میز شکست'],
  ])('keeps: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps the other reading as a candidate, and roya as رؤیا', () => {
    expect(word('paye man dard mikonad').candidates).toContain('پایه');
    expect(word('paye man').candidates).toContain('پای');
    expect(p2f('roya')).toBe('رؤیا');
    expect(p2f('paye')).toBe('پایه');
    expect(p2f('chaye')).toBe('چه');
  });
  it('leaves the word alone when nothing follows, and keeps it as a candidate', () => {
    expect(p2f('havaye')).toBe('حاوی');
    expect(word('havaye bad').candidates).toContain('حاوی');
  });
});

describe('dare: Ezafe or colloquial progressive (#12)', () => {
  it.each([
    ['dare khane', 'در خانه'],
    ['dare khaneye ma', `در خانه${Z}ی ما`],
    ['dare otagh baz ast', 'در اتاق باز است'],
    ['dare khane ra baz kard', 'در خانه را باز کرد'],
    ['dare bozorg', 'در بزرگ'],
  ])('Ezafe without a mi-verb: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['dare dars mikhune', `داره درس می${Z}خونه`],
    ['dare ghaza mikhore', `داره غذا می${Z}خوره`],
    ['dare baran miad', 'داره باران میاد'],
    ['ali dare dars mikhune', `علی داره درس می${Z}خونه`],
    ['dare miad', 'داره میاد'],
    ['dare', 'داره'],
    ['un dare', 'اون داره'],
  ])('keeps the progressive: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['in ketab dare aks', 'این کتاب داره عکس'],
    ['ali dare yek ketab', 'علی داره یک کتاب'],
    ['ali dare khane', 'علی داره خانه'],
    ['man dare khane budam', 'من در خانه بودم'],
    ['dare ghaza mipaze', `داره غذا می${Z}پزه`],
    ['dare ghaza mi paze', `داره غذا می${Z}پزه`],
    ['dare khane مینا', 'در خانه مینا'],
    ['dare khane، miad', 'در خانه، میاد'],
    ['ناهار، dare khane', 'ناهار، در خانه'],
  ])('review cases: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('a sentence end stops the search for the verb, and داره stays a candidate', () => {
    expect(p2f('dare khane. miad')).toBe('در خانه. میاد');
    expect(word('dare khane').candidates).toContain('داره');
  });
});

describe('Ezafe after -i and after lexicon words (#26)', () => {
  it.each([
    ['lebase abie man', 'لباس آبی من'],
    ['rang abie aseman', 'رنگ آبی آسمان'],
    ['zabane farsie ma', 'زبان فارسی ما'],
    ['ketabe tarikhie man', 'کتاب تاریخی من'],
    ['lebase abiye man', 'لباس آبی من'],
    ['zabane farsiye ma', 'زبان فارسی ما'],
    ['dokhtare kuchike man', 'دختر کوچیک من'],
    ['khaneye kuchike ma', `خانه${Z}ی کوچیک ما`],
    ['bachehaye kuchike man', `بچه${Z}های کوچیک من`],
    ['kuchike man', 'کوچیک من'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['in khane kuchike', 'این خانه کوچیکه'],
    ['kuchike', 'کوچیکه'],
    ['hediye man', 'هدیه من'],
    ['hediye bozorg', 'هدیه بزرگ'],
    ['ghaziye chie', 'قضیه چیه'],
    ['zendegie man', 'زندگی من'],
    ['sandalie chubi', 'صندلی چوبی'],
    ['kashie divar shekast', 'کاشی دیوار شکست'],
    ['name marziye be dastam resid', 'نامه مرضیه به دستم رسید'],
  ])('unchanged: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps the whole-word reading as a candidate', () => {
    expect(word('kuchike man').candidates).toContain('کوچیکه');
  });
  it.each([
    ['doste iranie man', 'دوست ایرانی من'],
    ['doste man', 'دوست من'],
    ['doste ali', 'دوست علی'],
    ['dost daram', 'دوست دارم'],
    ['dostet daram', 'دوستت دارم'],
    ['dostam', 'دوستم'],
    ['goshte gav', 'گوشت گاو'],
    ['gosht', 'گوشت'],
    ['dast', 'دست'],
    ['daste gol', 'دسته گل'],
    ['gashte bud', 'گشته بود'],
    ['hame ja goshte budam', 'همه جا گشته بودم'],
    ['goshte bud', 'گشته بود'],
    ['goshte am', `گشته${Z}ام`],
    ['tamame shahr ra goshtam', 'تمام شهر را گشتم'],
    ['goshtam', 'گشتم'],
    ['doste gol ra dadam', 'دسته گل را دادم'],
    ['daste gol ra dadam', 'دسته گل را دادم'],
    ['man doste u budam', 'من دوست او بودم'],
  ])('typed o in dost/gosht (rest of #26): %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps دسته and گشته as candidates', () => {
    expect(word('doste').candidates).toContain('دسته');
    expect(word('goshte').candidates).toContain('گشته');
  });
});

describe('Longer Ezafe stems, common phrases, colloquial forms (#30)', () => {
  it.each([
    ['daneshgahe tehran', 'دانشگاه تهران'],
    ['daneshgahe man', 'دانشگاه من'],
    ['bimarestane shahr', 'بیمارستان شهر'],
    ['telefone hamrah', 'تلفن همراه'],
    ['kamputere man', 'کامپیوتر من'],
    ['cheshmane to', 'چشمان تو'],
    ['raise jomhur', 'رئیس جمهور'],
    ['khoda hafez', 'خدا حافظ'],
    ['ruze jome', 'روز جمعه'],
    ['shir o asal', 'شیر و عسل'],
    ['hafteye gozashte', `هفته${Z}ی گذشته`],
    ['nane barbari', 'نان بربری'],
    ['kare sakht', 'کار سخت'],
    ['lotfan befarmaid', 'لطفاً بفرمایید'],
    ['dostaye man', 'دوستای من'],
    ['u doste', 'او دوسته'],
    ['lebase man abie', 'لباس من آبیه'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['nane man', 'ننه من'],
    ['asl', 'اصل'],
    ['ketab ra gozashte am', `کتاب را گذاشته${Z}ام`],
    ['doste man', 'دوست من'],
    ['lebase abie man', 'لباس آبی من'],
    ['in khane kuchike', 'این خانه کوچیکه'],
    ['khane sakht', 'خانه سخت'],
    ['zendegie man', 'زندگی من'],
    ['u doste ast', `او دوست${Z}است`],
    ['u doste هست', 'او دوست هست'],
    ['yek kashie', 'یک کاشی'],
    ['mashin barbari amad', 'ماشین باربری آمد'],
    ['dar asal in dorost ast', 'در اصل این درست است'],
    ['ketab ra gozashte', 'کتاب را گذاشته'],
    ['nane سنگک', 'نان سنگک'],
    ['nane بربری', 'نان بربری'],
    ['نان barbari', 'نان بربری'],
  ])('unchanged or review cases: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps the other readings as candidates', () => {
    expect(word('asal').candidates).toContain('اصل');
    expect(word('nane barbari').candidates).toContain('ننه');
    expect(word('doste').candidates).toContain('دوست');
  });
});

describe('gozashte as attribute, -ie before a helper verb', () => {
  it.each([
    ['sale gozashte', 'سال گذشته'],
    ['mahe gozashte', 'ماه گذشته'],
    ['ruze gozashte', 'روز گذشته'],
    ['abie ast', `آبی${Z}است`],
    ['abie است', 'آبی است'],
    ['in lebas abie ast', `این لباس آبی${Z}است`],
    ['ketab ra gozashte', 'کتاب را گذاشته'],
    ['lebase man abie', 'لباس من آبیه'],
    ['ruye miz ye name gozashte', 'روی میز یه نامه گذاشته'],
    ['in lebas âbie bebin', 'این لباس آبیه ببین'],
    ['abiye ast', `آبی${Z}است`],
    ['abiye است', 'آبی است'],
    ['abie bud', 'آبی بود'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Word pairs as a tie-breaker (#21)', () => {
  it('the pair data matches the current word list (rerun build-pairs.mjs after build-dictionary.mjs)', () => {
    expect(pairsMatchDictionary()).toBe(true);
  });
  it('knows pairs from the Common Voice list', () => {
    expect(isKnownPair('دست', 'راست')).toBe(true);
    expect(isKnownPair('دسته', 'راست')).toBe(false);
    expect(isKnownPair(undefined, 'راست')).toBe(false);
  });
  it.each([
    ['daste rast', 'دست راست'],
    ['kenare darya', 'کنار دریا'],
    ['daste راست', 'دست راست'],
    ['daste rast،', 'دست راست،'],
    ['daste راست،', 'دست راست،'],
  ])('a known pair decides between close readings: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['daste gol', 'دسته گل'],
    ['paye man az felz ast', 'پایه من از فلز است'],
    ['badeh az angur dorost mishavad', `باده از انگور درست می${Z}شود`],
    ['daste', 'دسته'],
    ['daste man', 'دسته من'],
    ['daste man az se nafar tashkil shode', 'دسته من از سه نفر تشکیل شده'],
    ['daste، راست', 'دسته، راست'],
  ])('rules, pronoun neighbours and lone words stay: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps the other reading as a candidate', () => {
    expect(word('daste rast').candidates).toContain('دسته');
  });
  it('computes the engine reading (base) also under a learned correction', () => {
    const seg = convertText('daste rast', { lookup: (key) => (key === 'daste' ? 'دسته' : undefined) })[0];
    expect(seg.auto).toBe('دسته');
    expect(seg.base).toBe('دست');
  });
  it('a newline separates neighbours', () => {
    expect(p2f('daste\nrast')).toBe('دسته\nراست');
  });
});

describe('Final -ai read as -āyi (#37)', () => {
  it.each([
    ['nahai', 'نهایی'],
    ['emtehane nahai', 'امتحان نهایی'],
    ['tamashai', 'تماشایی'],
    ['rahnamai', 'راهنمایی'],
    ['ebtedai', 'ابتدایی'],
    ['kojai', 'کجایی'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['chai', 'چای'],
    ['jai', 'جای'],
    ['pai', 'پای'],
    ['sai', 'سعی'],
  ])('keeps words that end in ای or ی: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('still offers the ی reading as a candidate', () => {
    expect(word('nahai').candidates).toContain('نهی');
  });
});

describe('Colloquial plural with را and Ezafe (#36)', () => {
  it.each([
    ['ketabaro avordam', 'کتابارو آوردم'],
    ['aksaro didam', 'عکسارو دیدم'],
    ['chizaro', 'چیزارو'],
    ['dustaro', 'دوستارو'],
    ['cheshmaye siah', 'چشمای سیاه'],
    ['khodaro shokr', 'خدارو شکر'],
    ['shomaro', 'شمارو'],
    ['donyaro', 'دنیارو'],
    ['bacheharo', `بچه${Z}هارو`],
    ['ketabharo', `کتاب${Z}هارو`],
    ['bachehaaro', `بچه${Z}هارو`],
    ['ketabhaaro', `کتاب${Z}هارو`],
    ['chera tanharo gozashti', 'چرا تنهارو گذاشتی'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['baro', 'برو'],
    ['daro', 'دارو'],
  ])('leaves short and known words alone: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Final a written as ی (#50)', () => {
  it.each([
    ['mostafa', 'مصطفی'],
    ['mojtaba', 'مجتبی'],
    ['morteza', 'مرتضی'],
    ['hatta', 'حتی'],
    ['hata', 'حتی'],
    ['mostafaa', 'مصطفی'],
    ['mojtabaa', 'مجتبی'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['khoda', 'خدا'],
    ['darya', 'دریا'],
    ['tanha', 'تنها'],
    ['bala', 'بالا'],
    ['nahai', 'نهایی'],
    ['khodaa', 'خدا'],
    ['daryaa', 'دریا'],
    ['milaha ra didam', `میله${Z}ها را دیدم`],
    ['eynan ra didam', 'اینان را دیدم'],
  ])('keeps ا, other endings and suffixed stems: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('More tanvin adverbs (#50)', () => {
  it.each([
    ['kolan', 'کلاً'],
    ['takriban', 'تقریباً'],
    ['maslan', 'مثلاً'],
    ['tabiatan', 'طبیعتاً'],
    ['majburan', 'مجبوراً'],
    ['akhiran', 'اخیراً'],
    ['haghighatan', 'حقیقتاً'],
    ['amalan', 'عملاً'],
    ['ettefaghan', 'اتفاقاً'],
    ['zemnan', 'ضمناً'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it('keeps the plain spelling and کلان as candidates', () => {
    expect(word('kolan').candidates).toEqual(expect.arrayContaining(['کلا', 'کلان']));
  });
  it.each([
    ['badan', 'بدن'],
    ['zaman', 'زمان'],
  ])('does not turn other -an words into adverbs: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Verb forms of آمدن and خواستن (#50)', () => {
  it.each([
    ['miay', 'میای'],
    ['nemiad', 'نمیاد'],
    ['miaei', `می${Z}آیی`],
    ['nayamad', 'نیامد'],
    ['nayamadam', 'نیامدم'],
    ['nayavardam', 'نیاوردم'],
    ['nayoftad', 'نیفتاد'],
    ['nayumad', 'نیومد'],
    ['beoft', 'بیفت'],
    ['bioft', 'بیفت'],
    ['mi aei', `می${Z}آیی`],
    ['mi-aei', `می${Z}آیی`],
    ['nemiayn', 'نمیاین'],
    ['nemian', 'نمیان'],
    ['nemiaim', 'نمیایم'],
    ['beandaz', 'بینداز'],
    ['biyain', 'بیاین'],
    ['nemikhad', `نمی${Z}خواد`],
    ['nemikhay', `نمی${Z}خوای`],
    ['bekhad', 'بخواد'],
    ['nakhad', 'نخواد'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Object marker -o on pronouns and plural + possessive (#50)', () => {
  it.each([
    ['ino', 'اینو'],
    ['uno', 'اونو'],
    ['oono', 'اونو'],
    ['mano', 'منو'],
    ['ino bede', 'اینو بده'],
    ['bacheham', `بچه${Z}هام`],
    ['bachehamun', `بچه${Z}هامون`],
    ['ketabhat', `کتاب${Z}هات`],
    ['dastham', `دست${Z}هام`],
    ['bachehaam', `بچه${Z}هام`],
    ['ketabhaatun ro avordam', `کتاب${Z}هاتون رو آوردم`],
    ['ketabhatun ro avordam', `کتاب${Z}هاتون رو آوردم`],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['raham', 'راهم'],
    ['darham', 'درهم'],
    ['barham', 'برهم'],
    ['sad darham dadam', 'صد درهم دادم'],
    ['moham', 'مهم'],
    ['elham', 'الهام'],
  ])('keeps short stems and other words: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Colloquial words with a written long ā (#50)', () => {
  it.each([
    ['barat', 'برات'],
    ['barash', 'براش'],
    ['baratun', 'براتون'],
    ['bayad baram', 'باید برم'],
    ['chikar', 'چیکار'],
    ['chikara mikoni', `چیکارا می${Z}کنی`],
    ['chikare', 'چیکاره'],
    ['pasho', 'پاشو'],
    ['payin', 'پایین'],
    ['vaay', 'وای'],
    ['vay goft', 'وی گفت'],
    ['barash bede', 'براش بده'],
    ['barash khord', 'برش خورد'],
    ['pashidam', 'پاشیدم'],
    ['ab pashidam', 'آب پاشیدم'],
    ['pashin', 'پاشین'],
    ['mobilam', 'موبایلم'],
    ['madarbozorgam', 'مادربزرگم'],
    ['pedarbozorg', 'پدربزرگ'],
    ['ferestadam', 'فرستادم'],
    ['nafrestad', 'نفرستاد'],
    ['mifrestam', `می${Z}فرستم`],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });

  it('offers برام for baram and وای for vay', () => {
    expect(word('baram').candidates).toContain('برام');
    expect(word('vay').candidates).toContain('وای');
  });
});

describe('Homographs بد/بعد and خسته/خواسته (#50)', () => {
  it.each([
    ['hafteye bad', `هفته${Z}ی بعد`],
    ['hafte ye bad', `هفته${Z}ی بعد`],
    ['mahe bad', 'ماه بعد'],
    ['sale bad', 'سال بعد'],
    ['dafeye bad', `دفعه${Z}ی بعد`],
    ["daf'e ye bad", `دفعه${Z}ی بعد`],
    ['hafteye bad miam', `هفته${Z}ی بعد میام`],
    ['in dafe', 'این دفعه'],
    ['khasteam', `خسته${Z}ام`],
    ['khaste am', `خسته${Z}ام`],
    ['khaste-i', `خسته${Z}ای`],
    ['khasteid', `خسته${Z}اید`],
    ['khaste shodam', 'خسته شدم'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['ruze bad', 'روز بد'],
    ['adame bad', 'آدم بد'],
    ['sale gozashte', 'سال گذشته'],
    ['khastam', 'خواستم'],
    ['khastand', 'خواستند'],
    ['mikhastam', `می${Z}خواستم`],
    ['nakhasteam', `نخواسته${Z}ام`],
    ['nakhasteand', `نخواسته${Z}اند`],
    ['hafteye bad dashtam', `هفته${Z}ی بد داشتم`],
    ['hafteye bad bud', `هفته${Z}ی بد بود`],
  ])('keeps the other reading: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Ezafe before numbers, body cues and a closing dar (#50)', () => {
  it.each([
    ['sale 1402', 'سال ۱۴۰۲'],
    ['mahe 3', 'ماه ۳'],
    ['ruze 5', 'روز ۵'],
    ['safheye 10', `صفحه${Z}ی ۱۰`],
    ['daste shoma dard nakone', 'دست شما درد نکنه'],
    ['daste man dard mikone', `دست من درد می${Z}کنه`],
    ['poshte dar', 'پشت در'],
    ['morede 12', 'مورد ۱۲'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['daste man', 'دسته من'],
    ['dare khane', 'در خانه'],
    ['khaste 2', 'خسته ۲'],
    ['dore 2', 'دوره ۲'],
    ['shobe 2 baz ast', 'شعبه ۲ باز است'],
    ['pare dar 3 saniye shod', 'پاره در ۳ ثانیه شد'],
    ['daste ma shekast khord', 'دسته ما شکست خورد'],
    ['daste ma shekast nakhord', 'دسته ما شکست نخورد'],
    ['paye man dard mikonad', `پای من درد می${Z}کند`],
  ])('keeps the other reading: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('Colloquial -un, -st and possessive -o (#50)', () => {
  it.each([
    ['tabestun', 'تابستون'],
    ['baroon', 'بارون'],
    ['fekr konam barun miad', 'فکر کنم بارون میاد'],
    ['mehmun', 'مهمون'],
    ['tehrun', 'تهرون'],
    ['kojast', 'کجاست'],
    ['injast', 'اینجاست'],
    ['unjast', 'اونجاست'],
    ['ketabamo', 'کتابمو'],
    ['ketabeto', 'کتابتو'],
    ['ketabesho', 'کتابشو'],
    ['sedamo mishnavi?', `صدامو می${Z}شنوی؟`],
    ['kojato', 'کجاتو'],
    ['ketabmo gom kardam', 'کتابمو گم کردم'],
    ['ketabto bede', 'کتابتو بده'],
    ['ketabsho', 'کتابشو'],
    ['dastmo', 'دستمو'],
  ])('%s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
  it.each([
    ['ghanun', 'قانون'],
    ['birun', 'بیرون'],
    ['mamnun', 'ممنون'],
    ['sabun', 'صابون'],
    ['zeytun', 'زیتون'],
    ['rast', 'راست'],
    ['dast', 'دست'],
    ['khast', 'خواست'],
    ['khodamo', 'خودمو'],
    ['khodesho', 'خودشو'],
  ])('keeps words that are listed as they are: %s → %s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('N-best candidates', () => {
  it('include variants that change several letters', () => {
    const t = transliterate('fateme', 40);
    expect([t.text, ...t.candidates]).toContain('فاطمه');
  });
  it('are ordered by cost: the plain spelling comes first', () => {
    const t = transliterate('sabr');
    expect(t.text).toBe('سبر');
    expect(t.candidates.indexOf('صبر')).toBeLessThan(t.candidates.indexOf('ثبر'));
  });
});

/**
 * Regression corpus: frequent words and short phrases with the expected output.
 * Keep adding words that used to need manual correction.
 */
const CORPUS: [string, string][] = [
  ['salam', 'سلام'], ['ketab', 'کتاب'], ['madrese', 'مدرسه'], ['daneshgah', 'دانشگاه'],
  ['nazar', 'نظر'], ['taraf', 'طرف'], ['sobh', 'صبح'], ['zohr', 'ظهر'], ['asr', 'عصر'],
  ['shab', 'شب'], ['ruz', 'روز'], ['sal', 'سال'], ['mah', 'ماه'], ['hafte', 'هفته'],
  ['saat', 'ساعت'], ['daghighe', 'دقیقه'], ['vaght', 'وقت'], ['sabr', 'صبر'],
  ['soal', 'سؤال'], ['javab', 'جواب'], ['moshkel', 'مشکل'], ['mohem', 'مهم'],
  ['shahr', 'شهر'], ['keshvar', 'کشور'], ['dolat', 'دولت'], ['mardom', 'مردم'],
  ['tarikh', 'تاریخ'], ['tabiat', 'طبیعت'], ['hayat', 'حیات'], ['zendegi', 'زندگی'],
  ['eshgh', 'عشق'], ['ghalb', 'قلب'], ['fekr', 'فکر'], ['harf', 'حرف'], ['sohbat', 'صحبت'],
  ['hagh', 'حق'], ['ghanun', 'قانون'], ['sanat', 'صنعت'], ['zaman', 'زمان'],
  ['ghaza', 'غذا'], ['hava', 'هوا'], ['ab', 'آب'], ['nan', 'نان'], ['khahar', 'خواهر'],
  ['baradar', 'برادر'], ['pedar', 'پدر'], ['madar', 'مادر'], ['dust', 'دوست'], ['ostad', 'استاد'],
  ['mosafer', 'مسافر'], ['safar', 'سفر'], ['tasmim', 'تصمیم'], ['ehsas', 'احساس'], ['ettefagh', 'اتفاق'],
  ['ahmad', 'احمد'], ['mohammad', 'محمد'], ['hossein', 'حسین'], ['fatemeh', 'فاطمه'], ['reza', 'رضا'],
  ['tehran', 'تهران'], ['iran', 'ایران'], ['shiraz', 'شیراز'], ['esfahan', 'اصفهان'], ['tabriz', 'تبریز'],
  ['ghazal', 'غزل'], ['sher', 'شعر'], ['tasadof', 'تصادف'], ['ali', 'علی'], ['ketabkhane', 'کتابخانه'], ['bimarestan', 'بیمارستان'], ['doctor', 'دکتر'],
  ['mikonam', `می${Z}کنم`], ['dar morede in', 'در مورد این'], ['esme man', 'اسم من'], ['shahre ma', 'شهر ما'], ['abe sard', 'آب سرد'], ['gole sorkh', 'گل سرخ'], ['kare khub', 'کار خوب'], ['kase bozorg ra shostam', 'کاسه بزرگ را شستم'], ['gole sorkhe man', 'گل سرخ من'], ['zarde ra joda kardam', 'زرده را جدا کردم'], ['bade saba', 'باد صبا'], ['bade az nahar', 'بعد از ناهار'], ['bade nahar', 'بعد ناهار'], ['havaye bad', 'هوای بد'], ['jaye khali', 'جای خالی'], ['paye man dard mikonad', `پای من درد می${Z}کند`], ['abr', 'ابر'], ['anar', 'انار'], ['doste man', 'دوست من'], ['goshte gav', 'گوشت گاو'], ['lebase abie man', 'لباس آبی من'], ['dokhtare kuchike man', 'دختر کوچیک من'], ['dare khane', 'در خانه'], ['dare dars mikhune', `داره درس می${Z}خونه`], ['chaye dagh', 'چای داغ'], ['pare shod', 'پاره شد'], ['raftam', 'رفتم'], ['nazaram', 'نظرم'], ['ketabha', `کتاب${Z}ها`],
];

describe('Regression corpus', () => {
  const results = CORPUS.map(([input, expected]) => ({ input, expected, got: p2f(input) }));
  const wrong = results.filter((r) => r.got !== r.expected);
  it(`converts the corpus (${CORPUS.length - wrong.length}/${CORPUS.length} correct)`, () => {
    expect(wrong.map((r) => `${r.input}: ${r.got} ≠ ${r.expected}`)).toEqual([]);
  });
});

describe('Built-in dictionary', () => {
  it('does not impose a lexical pair on a word missing from the active lexicon', () => {
    const empty = new Map();
    const standalone = convertWord('avaz', empty, 'zwnj');
    for (const prevWord of ['lebas', 'rang', 'ja']) {
      expect(convertWord('avaz', empty, 'zwnj', false, { prevWord })).toEqual(standalone);
    }
  });
  it('loads tens of thousands of words', () => {
    const d = getDictionary();
    expect(d.words.length).toBeGreaterThan(20000);
    expect(d.has('دانشگاه')).toBe(true);
  });
});
