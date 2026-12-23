/**
 * Rules added from the benchmark error analysis (#36). The examples are deliberately NOT taken
 * from the benchmark dataset, so they also check that the rules generalize beyond it.
 */
import { describe, expect, it, vi } from 'vitest';
import * as ranking from './contextRank';
import { parseLexicon } from './lexicon';
import { commonVoiceRanks, Dictionary } from './dictionary';
import { convertText, pinglishToPersian as p2f } from './engine';

describe('clause complements and linked nouns', () => {
  it.each([
    ['az hamkarash khaste dar ra bebandad', 'از همکارش خواسته در را ببندد'],
    ['az hamkarash khaste shod', 'از همکارش خسته شد'],
    ['gole be khodiye bazikon', 'گل به خودی بازیکن'],
    ['karkhaneye navarde folad', 'کارخانه نورد فولاد'],
    ['ma bichareim', 'ما بیچاره‌ایم'],
    ['vazife hame ast', 'وظیفه همه است'],
  ])('%s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('agent nouns, surnames and linked noun readings', () => {
  it.each([
    ['shatranjbazan', 'شطرنج‌بازان'],
    ['rezapur', 'رضاپور'],
    ['dar makane jadid', 'در مکان جدید'],
    ['ketabe sherash', 'کتاب شعرش'],
    ['dar jayi nabud', 'در جایی نبود'],
    ['paye miz', 'پایه میز'],
    ['shoyue bimari', 'شیوع بیماری'],
    ['mashruhe akhbar', 'مشروح اخبار'],
    ['adi shod', 'عادی شد'],
    ['ali be nazar miresad', 'عالی به نظر می‌رسد'],
  ])('%s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('human plurals, ordinal links and ambiguous predicates', () => {
  it.each([
    ['in moalleman', 'این معلمان'],
    ['pedarane ma', 'پدران ما'],
    ['raftare zanane', 'رفتار زنانه'],
    ['marhaleye sevome kar', 'مرحله سوم کار'],
    ['bazi az ma', 'بعضی از ما'],
    ['bazi az saat se', 'بازی از ساعت سه'],
    ['hak kardane nam', 'حک کردن نام'],
    ['hak kardane hesab', 'هک کردن حساب'],
    ['tebbe novin', 'طب نوین'],
    ['ezame pezeshkan', 'اعزام پزشکان'],
  ])('%s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('linked nouns and compound predicates', () => {
  it.each([
    ['dar fasle tabestan', 'در فصل تابستان'],
    ['barf rub', 'برف روب'],
    ['sandoghaye man', 'صندوق‌های من'],
    ['halle ekhtelaf', 'حل اختلاف'],
    ['vaghi neminahad', 'وقعی نمی‌نهاد'],
    ['khodam ra bad mizanam', 'خودم را باد می‌زنم'],
    ['shishe ra bad mizanad', 'شیشه را بد می‌زند'],
    ['mardom ham khuband', 'مردم هم خوب‌اند'],
  ])('%s', (input, expected) => {
    expect(p2f(input)).toBe(expected);
  });
});

describe('loan vowels, name components and nominal links', () => {
  it.each([
    ['fiesta', 'فیستا'],
    ['liyong', 'لیونگ'],
    ['intersolar', 'اینترسولار'],
    ['amiromid', 'امیرامید'],
    ['ali ebne hasan', 'علی بن حسن'],
    ['safheye kelid', 'صفحه کلید'],
    ['naghsheye shahr', 'نقشه شهر'],
    ['shabe zibayi', 'شب زیبایی'],
    ['kase zibayi', 'کاسه زیبایی'],
    ['zaman migozasht', 'زمان می‌گذشت'],
    ['vaght gozashtan', 'وقت گذاشتن'],
    ['ketab ra migozasht', 'کتاب را می‌گذاشت'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('keeps a learned transitive verb after a time expression', () => {
    const lookup = (key: string) => key === 'migozasht' ? 'می‌گذاشت' : undefined;
    expect(p2f('zaman migozasht', { lookup })).toBe('زمان می‌گذاشت');
  });
});

describe('formal noun phrases, derivation and prefixed verbs', () => {
  it.each([
    ['ta yekome mehr', 'تا یکم مهر'],
    ['nerkhe arz', 'نرخ ارز'],
    ['majmae ali', 'مجمع عالی'],
    ['jalaseye dolat', 'جلسه دولت'],
    ['koreye jonubi', 'کره جنوبی'],
    ['az in kar naf mibarim', 'از این کار نفع می‌بریم'],
    ['andishegar', 'اندیشه‌گر'],
    ['mandegar', 'ماندگار'],
    ['barandegiha', 'بارندگی‌ها'],
    ['gom shodegan', 'گم شدگان'],
    ['kharidane in', 'خریدن این'],
    ['laptopha', 'لپ‌تاپ‌ها'],
    ['tuphaye man', 'توپ‌های من'],
    ['tufa', 'طوف'],
    ['an ketab ra bardarid', 'آن کتاب را بردارید'],
    ['barmidarim', 'برمی‌داریم'],
    ['barnadarid', 'برندارید'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('respects a learned reading in a financial phrase', () => {
    const stems = new Map([['arz', 'عرض']]);
    expect(p2f('nerkhe arz', { stems })).toBe('نرخ عرض');
  });
});

describe('written vowel groups, compounds and inflection', () => {
  it.each([
    ['heyrat angiz', 'حیرت انگیز'],
    ['dard avar', 'درد آور'],
    ['nam gozari', 'نام گذاری'],
    ['mishomarim', 'می‌شماریم'],
    ['migozaranim', 'می‌گذرانیم'],
    ['begzarim', 'بگذاریم'],
    ['az inja begzarim', 'از اینجا بگذریم'],
    ['keyfiyatha', 'کیفیت‌ها'],
    ['shakhsiyati', 'شخصیتی'],
    ['vasee ast', 'وسیع است'],
    ['manabee mali', 'منابع مالی'],
    ['tasmime mohemtare modir', 'تصمیم مهم‌تر مدیر'],
    ['masule barnamehaye ma', 'مسئول برنامه‌های ما'],
    ['ghatar mitavanad harekat konad', 'قطار می‌تواند حرکت کند'],
    ['ghatar takzib kard', 'قطر تکذیب کرد'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));
});

describe('formal noun inflection and predicate boundaries', () => {
  it.each([
    ['safahat', 'صفحات'],
    ['karat', 'کارت'],
    ['moaleman', 'معلمان'],
    ['modiraneman', 'مدیرانمان'],
    ['zendegishan', 'زندگی‌شان'],
    ['amuzeshiman', 'آموزشی‌مان'],
    ['tasmime vizhe dashte bashid', 'تصمیم ویژه داشته باشید'],
    ['edari va ghazayi', 'اداری و قضایی'],
    ['ghazayi', 'غذایی'],
    ['daghigheye panjom', 'دقیقه پنجم'],
    ['marhaleye nahayi', 'مرحله نهایی'],
    ['nemidad', 'نمی‌داد'],
    ['tosee', 'توسعه'],
    ['tosi', 'توسی'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('retains explicit corrections in coordinated adjectives', () => {
    const stems = new Map([['ghazayi', 'غذایی']]);
    expect(p2f('edari va ghazayi', { stems })).toBe('اداری و غذایی');
  });
});

describe('optional spellings in the correction menu', () => {
  it.each([
    ['khane ye man', 'خانه‌ی', 'خانه'],
    ['tweet', 'توییت', 'توئیت'],
    ['bahrehmand', 'بهره‌مند', 'بهرمند'],
  ])('keeps the default for %s and offers the variant once', (key, standard, variant) => {
    const first = convertText(key)[0];
    expect(first.auto).toBe(standard);
    expect(first.candidates.filter(c => c === variant)).toHaveLength(1);
    expect(convertText(key, { lookup: k => k === first.key ? variant : undefined })[0].auto).toBe(variant);
  });

  it('offers an unmarked alif even without a dictionary suggestion', () => {
    const lexicon = parseLexicon('tasis = تأسیس');
    const [word] = convertText('tasis', { lexicon, dictionary: null });
    expect(word.candidates).toContain('تاسیس');
    expect(word.auto).toBe('تأسیس');
  });
});

describe('surname pronunciation in personal contexts', () => {
  it.each([
    ['john rivers', 'جان ریورز'],
    ['john williams', 'جان ویلیامز'],
    ['john wilkins', 'جان ویلکینز'],
    ['rivers', 'ریورس'],
    ['mohammad morsi', 'محمد مرسی'],
    ['kode morsi', 'کد مورسی'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));
});

describe('category labels, action nouns and compound predicates', () => {
  it.each([
    ['radeye vazni', 'رده وزنی'],
    ['radeye man', 'رده‌ی من'],
    ['dasteye shoghli', 'دسته شغلی'],
    ['hamleye nezami', 'حمله نظامی'],
    ['hamle ye nezami', 'حمله‌ی نظامی'],
    ['hamleye doshman', 'حمله‌ی دشمن'],
    ['niruye havayi', 'نیروی هوایی'],
    ['sahneye tasadof', 'صحنه تصادف'],
    ['sahneye bazi', 'صحنه‌ی بازی'],
    ['shiveye neveshtane ketab', 'شیوه نوشتن کتاب'],
    ['vasileye tahghigh dar iran', 'وسیله تحقیق در ایران'],
    ['vasileye man', 'وسیله‌ی من'],
    ['kam bar miayad', 'کام بر می‌آید'],
    ['kam az u bar nayamad', 'کام از او بر نیامد'],
    ['kam az man', 'کم از من'],
    ['kam baravard', 'کم برآورد'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('retains explicit alternatives and personal choices', () => {
    expect(convertText('radeye vazni')[0].candidates).toContain('رده‌ی');
    const stems = new Map([['kam', 'کم'], ['radeye', 'رده‌ی']]);
    expect(p2f('kam bar amad', { stems })).toBe('کم بر آمد');
    expect(p2f('radeye vazni', { stems })).toBe('رده‌ی وزنی');
  });
});

describe('written links, compounds and auxiliary readings', () => {
  it.each([
    ['ruye khaneye ma', 'روی خانه‌ی ما'],
    ['mahdudeye shahre shiraz', 'محدوده شهر شیراز'],
    ['zelzeleye kabul', 'زلزله کابل'],
    ['amade am ke beravam', 'آماده‌ام که بروم'],
    ['amade ast baraye emtehan bekhanad', 'آماده‌است برای امتحان بخواند'],
    ['amade ast vali nemiravad', 'آمده‌است ولی نمی‌رود'],
    ['sade delane', 'ساده دلانه'],
    ['sade andish', 'ساده اندیش'],
    ['mokhalefane', 'مخالفانه'],
    ['plan', 'پلان'],
    ['sauer', 'ساوئر'],
    ['montreal', 'مونترال'],
    ['villarreal', 'ویلارئال'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('respects a learned loan spelling', () => {
    expect(p2f('sauer', { stems: new Map([['sauer', 'ساور']]) })).toBe('ساور');
  });
});

describe('clause context and loan pronunciations', () => {
  it.each([
    ['az man khaste ke beravam', 'از من خواسته که بروم'],
    ['az man khaste shod', 'از من خسته شد'],
    ['az inja nagzashte am', 'از اینجا نگذشته‌ام'],
    ['nagzashtand', 'نگذاشتند'],
    ['ghatar az tahrim enteghad kard', 'قطر از تحریم انتقاد کرد'],
    ['ghatar az istgah harekat kard', 'قطار از ایستگاه حرکت کرد'],
    ['shoabe bishtari', 'شعب بیشتری'],
    ['shoabe bank', 'شعبه بانک'],
    ['moghabele hameye anha', 'مقابل همه آن‌ها'],
    ['attarian', 'عطاریان'],
    ['flasko', 'فلاسکو'],
    ['bambri', 'بامبری'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('lets learned readings override political context', () => {
    const stems = new Map([['ghatar', 'قطار']]);
    expect(p2f('ghatar az tahrim enteghad kard', { stems })).toMatch(/^قطار /);
  });

  it('offers the voiced final consonant without discarding the literal reading', () => {
    expect(convertText('miles')[0].candidates).toEqual(expect.arrayContaining(['میلس', 'میلز']));
  });
});

describe('phrase boundaries and homophones', () => {
  it.each([
    ['az farda be bad', 'از فردا به بعد'],
    ['az alan be bad', 'از الان به بعد'],
    ['ketab hayetan', 'کتاب‌هایتان'],
    ['ketab hashun', 'کتاب‌هاشون'],
    ['file e jadid', 'فایل جدید'],
    ['tebghe dovom', 'طبقه دوم'],
    ['tebghe gozaresh', 'طبق گزارش'],
    ['bargashte bud', 'برگشته بود'],
    ['bargashte ast', 'برگشته‌است'],
    ['be rah halha', 'به راه حل‌ها'],
    ['faalane kar mikonad', 'فعالانه کار می‌کند'],
    ['faalane madani', 'فعالان مدنی'],
    ['safire porteghal', 'سفیر پرتغال'],
    ['porteghal', 'پرتقال'],
    ['azaye tim', 'اعضای تیم'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('keeps a learned word in a temporal phrase', () => {
    expect(p2f('az farda be bad', { stems: new Map([['bad', 'باد']]) })).toBe('از فردا به باد');
  });
});

describe('compound names and ambiguous stems', () => {
  it.each([
    ['seyedreza', 'سیدرضا'],
    ['hasannejad', 'حسن‌نژاد'],
    ['ketabyar', 'کتابیار'],
    ['laptopha', 'لپ‌تاپ‌ها'],
    ['laptophaye jadid', 'لپ‌تاپ‌های جدید'],
    ['daryafte ast', 'دریافته‌است'],
    ['daramade salane', 'درآمد سالانه'],
    ['chi sakhti', 'چی ساختی'],
    ['be sakhti', 'به سختی'],
    ['javve aram', 'جو آرام'],
    ['sayyare zamin', 'سیاره زمین'],
    ['dar peye komak', 'در پی کمک'],
    ['dar miyane mardom', 'در میان مردم'],
    ['do dore', 'دو دوره'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('respects learned surname roots', () => {
    const stems = new Map([['hasan', 'حسان']]);
    expect(p2f('hasannejad', { stems })).toContain('حسان');
  });
});

describe('inflected nouns and compound verbs', () => {
  it.each([
    ['baraye pesarane bozorg', 'برای پسران بزرگ'],
    ['raftare kudakane', 'رفتار کودکانه'],
    ['dokhtaranam', 'دخترانم'],
    ['raftanash', 'رفتنش'],
    ['pishnahadatam', 'پیشنهاداتم'],
    ['taghirateman', 'تغییراتمان'],
    ['ketabhast', 'کتاب‌هاست'],
    ['darkhast', 'درخواست'],
    ['tanhast', 'تنهاست'],
    ['defaiyetan', 'دفاعیتان'],
    ['mokhalefand', 'مخالفند'],
    ['hukumate oman', 'حکومت عمان'],
    ['daryafte payam', 'دریافت پیام'],
    ['daryaftim', 'دریافتیم'],
    ['biyavarid', 'بیاورید'],
    ['mifarmayid', 'می‌فرمایید'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('respects learned roots in place of lexical plurals', () => {
    const stems = new Map([['dokhtar', 'دخترک']]);
    expect(p2f('dokhtaranam', { stems })).toContain('دخترک');
  });
});

describe('written stems and linked endings', () => {
  it.each([
    ['time dovom', 'تیم دوم'],
    ['timhaye jadid', 'تیم‌های جدید'],
    ['rahhaye digar', 'راه‌های دیگر'],
    ['daneshjuyane jadid', 'دانشجویان جدید'],
    ['hamiyane honar', 'حامیان هنر'],
    ['khaneyi kuchak', 'خانه‌ای کوچک'],
    ['bacheyi', 'بچه‌ای'],
    ['tavile asb', 'طویله اسب'],
    ['be daste gol', 'به دسته گل'],
    ['miyabim', 'می‌یابیم'],
  ])('%s → %s', (key, expected) => expect(p2f(key)).toBe(expected));

  it('keeps saved spellings before plural and linking suffixes', () => {
    const stems = new Map([['tim', 'گروه']]);
    expect(p2f('timhaye jadid', { stems })).toBe('گروه‌های جدید');
    expect(p2f('time dovom', { stems })).toBe('گروه دوم');
  });
});

describe('geographical names and homographs', () => {
  it.each([
    ['dar kabul', 'در کابل'],
    ['ghazni', 'غزنی'],
    ['saaveye markazi', 'ساوه مرکزی'],
    ['baneye kordestan', 'بانه کردستان'],
    ['maragheye iran', 'مراغه ایران'],
    ['obeye ziba', 'اوبه‌ی زیبا'],
  ])('distinguishes administrative and descriptive links in %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('offers the silent ayn in a surname and respects explicit or learned spellings', () => {
    expect(p2f('asadi')).toBe('اسدی');
    expect(convertText('asadi')[0].candidates).toContain('اسعدی');
    expect(p2f("as'adi")).toBe('اسعدی');
    expect(p2f('asadi', { stems: new Map([['asadi', 'اسعدی']]) })).toBe('اسعدی');
  });

  it.each([
    ['ghatar', 'قطار'],
    ['keshvare ghatar', 'کشور قطر'],
    ['safire oman', 'سفیر عمان'],
    ['keshvare yaman', 'کشور یمن'],
    ['dovlate sudan', 'دولت سودان'],
    ['shahre dohe', 'شهر دوحه'],
    ['daheye aval', 'دهه‌ی اول'],
    ['shahre marziye iran', 'شهر مرزی ایران'],
    ['shahram dar', 'شهرام در'],
    ['kalamata', 'کالاماتا'],
    ['majalleye esport', 'مجله‌ی اسپورت'],
    ['khastehaye ma', 'خواسته‌های ما'],
    ['garmaye badan', 'گرمای بدن'],
    ['sarmaye bazar', 'سرمایه بازار'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('respects a learned noun in a geographic context', () => {
    expect(p2f('keshvare ghatar', { stems: new Map([['ghatar', 'قطار']]) })).toBe('کشور قطار');
  });
});

describe('proper names and nominal links', () => {
  it.each([
    ['new zealand', 'نیو زیلند'],
    ['new jersey', 'نیو جرسی'],
    ['shahre luganske ukrayn', 'شهر لوگانسک اوکراین'],
    ['shahre gdansk', 'شهر گدانسک'],
    ['koriaye jonubi', 'کوریای جنوبی'],
    ['atiye khanande', 'عطیه خواننده'],
    ['atiye', 'آتیه'],
    ['nevisande va mojriye marasem', 'نویسنده و مجری مراسم'],
    ['dare donya', 'دار دنیا'],
    ['dare mire', 'داره می‌ره'],
    ['emruze ma', 'امروز ما'],
    ['emruze ketabha', 'امروزه کتاب‌ها'],
    ['ghome ma', 'قوم ما'],
    ['ghom', 'قم'],
    ['adle reza', 'عدل رضا'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('preserves a learned reading before an occupation', () => {
    expect(p2f('atiye khanande', { stems: new Map([['atiye', 'آتیه']]) })).toBe('آتیه خواننده');
  });
});

describe('titles, linked nouns and coordinated activities', () => {
  it.each([
    ['haj reza', 'حاج رضا'],
    ['haj', 'حج'],
    ['bare mashin', 'بار ماشین'],
    ['dare khane', 'در خانه'],
    ['barun mi bare', 'بارون می‌باره'],
    ['kare sakht va tolid', 'کار ساخت و تولید'],
    ['varzesh karan', 'ورزش کاران'],
    ['be sorat rasmi', 'به صورت رسمی'],
    ['helal', 'هلال'],
    ['halal', 'حلال'],
    ['alhelal', 'الهلال'],
    ['sufian', 'صوفیان'],
    ['sufiyan', 'صوفیان'],
    ['masire abadan', 'مسیر آبادان'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('respects a learned homophone before a name', () => {
    expect(p2f('haj ali', { stems: new Map([['haj', 'حج']]) })).toBe('حج علی');
  });
});

describe('nominal readings and productive suffixes', () => {
  it.each([
    ['nokate mohem', 'نکات مهم'],
    ['nokte', 'نکته'],
    ['eyne khodam', 'عین خودم'],
    ['chap kard', 'چاپ کرد'],
    ['daste chap', 'دست چپ'],
    ['parlemany', 'پارلمانی'],
    ['twitery', 'توییتری'],
    ['jamegan', 'جامگان'],
    ['moghatar', 'مقطر'],
    ['motasefim', 'متاسفیم'],
    ['tanam', 'تنم'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('respects a learned direction before a light verb', () => {
    expect(p2f('chap kard', { stems: new Map([['chap', 'چپ']]) })).toBe('چپ کرد');
  });
});

describe('participles, compounds and ambiguous nominal readings', () => {
  it.each([
    ['nemude ast', 'نموده‌است'],
    ['farmude ast', 'فرموده‌است'],
    ['karde ast', 'کرده‌است'],
    ['ezhare omidvari', 'اظهار امیدواری'],
    ['mozhe', 'مژه'],
    ['shabe yalda', 'شب یلدا'],
    ['danesh amuz', 'دانش آموز'],
    ['moze giri', 'موضع گیری'],
    ['hazineye sakht', 'هزینه‌ی ساخت'],
    ['raveshe sakhtash', 'روش ساختش'],
    ['kare sakht', 'کار سخت'],
    ['dorane kudaki', 'دوران کودکی'],
    ['zaman va makanash', 'زمان و مکانش'],
    ['banabarin', 'بنابراین'],
    ['yod', 'ید'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('keeps learned stems before an auxiliary', () => {
    expect(p2f('nemude ast', { stems: new Map([['nemude', 'نمونه']]) })).toBe('نمونه‌است');
  });
});

describe('loanword spelling, hiatus and verbal context', () => {
  it.each([
    ['khyli', 'خیلی'], ['olympik', 'المپیک'], ['suez', 'سوئز'],
    ['grand', 'گراند'], ['trunk', 'ترانک'], ['hedge', 'هج'],
    ['tagarg barid', 'تگرگ بارید'], ['barun mi bare', 'بارون می‌باره'],
    ['baran ra bebarad', 'باران را ببرد'], ['baran mibaram', 'باران می‌برم'],
    ['u koni', 'او کنی'], ['gholi', 'قلی'],
    ['soalat e shoma', 'سؤالات شما'], ['ketabat e man', 'کتابت من'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('respects a corrected verb after a precipitation noun', () => {
    expect(p2f('baran mibare', { lookup: key => key === 'mibare' ? 'می‌بره' : undefined })).toBe('باران می‌بره');
  });
});

describe('nominal complements and vowel-bearing suffixes', () => {
  it.each([
    ['moghabele un', 'مقابل اون'], ['moghabele ba bimari', 'مقابله با بیماری'],
    ['vasate shab', 'وسط شب'], ['vazne in ketab', 'وزن این کتاب'],
    ['mizane in kar', 'میزان این کار'], ['mizane be divar', 'می‌زنه به دیوار'],
    ['dar hesabdari', 'در حسابداری'], ['bardar', 'بردار'],
    ['khaneiye bozorg', 'خانه‌ای بزرگ'], ['pishrafte bozorgi', 'پیشرفت بزرگی'],
    ['aghayede u', 'عقاید او'], ['neshan midahad', 'نشان می‌دهد'],
    ['hamantor', 'همان‌طور'], ['barani', 'بارانی'], ['feshargir', 'فشارگیر'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('keeps learned readings ahead of a light verb', () => {
    expect(p2f('faal shod', { stems: new Map([['faal', 'فال']]) })).toBe('فال شد');
  });
});

describe('nominal links and coordinated stems', () => {
  it.each([
    ['sahme mast', 'سهم ماست'], ['ketabe ust', 'کتاب اوست'],
    ['sahme anan', 'سهم آنان'], ['az anan', 'از آنان'],
    ['raveshe pokhte berenj', 'روش پخت برنج'], ['ketabe neveshte man', 'کتاب نوشته من'],
    ['raft o amade mashinha', 'رفت و آمد ماشین‌ها'], ['raft o amade shod', 'رفت و آماده شد'],
    ['be bade kelas', 'به بعد کلاس'], ['be bade shadid', 'به باد شدید'],
    ['baid nist', 'بعید نیست'], ['baid beram', 'باید برم'],
    ['namayeshchi', 'نمایشچی'], ['nadorost', 'نادرست'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('keeps a learned word in a possessive phrase', () => {
    expect(p2f('sahme mast', { stems: new Map([['mast', 'مست']]) })).toBe('سهم مست');
  });
});

describe('written vowels and nominal derivation', () => {
  it.each([
    ['sedayeman', 'صدایمان'], ['sedayeshan', 'صدایشان'],
    ['daneshjuyam', 'دانشجویم'], ['daneshjuyat', 'دانشجویت'], ['amuyash', 'عمویش'],
    ['khodeman', 'خودمان'], ['khodemun', 'خودمون'],
    ['bozorgtari', 'بزرگ‌تری'], ['behtari', 'بهتری'],
    ['rostamzade', 'رستم‌زاده'], ['namzade man', 'نامزد من'],
    ['barhaye sangin', 'بارهای سنگین'], ['rahiye khane', 'راهی خانه'],
    ['azizan', 'عزیزان'], ['motmaenan', 'مطمئناً'], ['enerji', 'انرژی'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('respects a learned spelling of the complete compound', () => {
    expect(p2f('rostamzade', { lookup: key => key === 'rostamzade' ? 'رستم زاده' : undefined })).toBe('رستم زاده');
  });
});

describe('nominal patterns and compound boundaries', () => {
  it.each([
    ['makhazen', 'مخازن'], ['marakeze pezeshki', 'مراکز پزشکی'],
    ['shaghel', 'شاغل'], ['modafee shahr', 'مدافع شهر'], ['manabee digar', 'منابع دیگر'],
    ['ketabkhanesazi', 'کتابخانه‌سازی'], ['rooznamenevisi', 'روزنامه‌نویسی'],
    ['khodruyi', 'خودرویی'], ['azaye goruh', 'اعضای گروه'], ['aza', 'عزا'],
    ['do bar', 'دو بار'], ['ghazaye khub', 'غذای خوب'], ['mohafeze kari', 'محافظه کاری'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('respects learned roots before expanding a pattern', () => {
    expect(p2f('marakeze pezeshki', { stems: new Map([['marakez', 'مرکزهای']]) })).toBe('مرکزهای پزشکی');
  });
});

describe('nominal readings and explicit spelling cues', () => {
  it.each([
    ['khanandegani', 'خوانندگانی'], ['parandegane ziba', 'پرندگان زیبا'],
    ['honarmandane javan', 'هنرمندان جوان'], ['doostane', 'دوستانه'],
    ['enteghalat', 'انتقالات'], ['ketabat', 'کتابت'],
    ['daryayiye iran', 'دریایی ایران'], ['omidvarim', 'امیدواریم'],
    ['toseeye shahr', 'توسعه‌ی شهر'], ['tosiye', 'توصیه'],
    ['elam kard', 'اعلام کرد'], ['elm', 'علم'],
    ['ray', 'رأی'], ['ra', 'را'], ['tim', 'تیم'], ['timm', 'تیمم'],
  ])('converts %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it('keeps learned stems ahead of dictionary plurals', () => {
    expect(p2f('honarmandan', { stems: new Map([['honarmand', 'هنرور']]) })).toBe('هنروران');
  });
});

describe('lexical variants and candidate budgets (#105)', () => {
  it.each([
    ['ettelaat', 'اطلاعات'], ['ettela\'at', 'اطلاعات'], ['aabji', 'آبجی'],
    ['naanvaayi', 'نانوایی'], ['sheddat', 'شدت'], ['taghyir', 'تغییر'],
    ['vaase', 'واسه'], ['kelidam', 'کلیدم'], ['jibesh', 'جیبش'],
    ['yavaashtarin', 'یواش‌ترین'], ['baadan', 'بعداً'], ['badan', 'بدن'],
  ])('recognizes %s', (key, expected) => {
    expect(p2f(key)).toBe(expected);
  });

  it.each([
    ['avaz', ['آواز', 'عوض']], ['esrar', ['اسرار', 'اصرار']],
    ['sari', ['سری', 'ساری', 'سریع']], ['vase', ['واسه', 'واسع', 'وسع']],
    ['taghyirat', ['تغییرات', 'تغییرت']],
  ] as const)('retains competing readings for %s', (key, alternatives) => {
    expect(convertText(key)[0].candidates).toEqual(expect.arrayContaining([...alternatives]));
  });

  it('lets a learned stem and a direct correction override lexical variants', () => {
    expect(p2f('kelidam', { stems: new Map([['kelid', 'رمز']]) })).toBe('رمزم');
    expect(p2f('vaase', { lookup: () => 'برای' })).toBe('برای');
  });

  it('bounds the internal pool separately from visible suggestions', () => {
    const readings = Array.from({ length: 20 }, (_, i) => 'واژه' + i);
    const lexicon = parseLexicon('vazhe = ' + readings.join('|'));
    const spy = vi.spyOn(ranking, 'rankContext').mockImplementationOnce(segments => {
      expect(segments[0].candidates).toEqual(readings.slice(0, 16));
    });
    try {
      expect(convertText('vazhe', { lexicon })[0].candidates).toEqual(readings.slice(0, 9));
      expect(spy).toHaveBeenCalledOnce();
    } finally {
      spy.mockRestore();
    }
  });
});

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

it('keeps the plural interrogative before a verb', () => {
  expect(p2f('kia residan?')).toBe('کیا رسیدن؟');
  expect(p2f('CIA')).toBe('سی‌آی‌ای');
  expect(p2f('cia', { stems: new Map([['kia', 'کیا']]) })).toBe('کیا');
});

it('distinguishes a government action from a linked country name', () => {
  expect(p2f('dolat ghatar ra kharid')).toContain('دولت قطار');
  expect(p2f('dolate ghatar')).toBe('دولت قطر');
});

it.each([undefined, new Map([['amad', 'آمد']])])('keeps an arrival before a purpose clause (%s)', (stems) => {
  expect(p2f('az shiraz amade am ke komak konam', { stems })).toContain('آمده‌ام که');
  expect(p2f('be inja amade am ke komak konam', { stems })).toContain('آمده‌ام که');
});

it('keeps tired with a conjugated auxiliary before a purpose clause', () => {
  expect(p2f('az dars khaste shodim ke beravim')).toContain('خسته شدیم که');
  expect(p2f('az tamrin khaste budam ke beram')).toContain('خسته بودم');
  expect(p2f('az hamkaram khaste am ke komak konad')).toContain('خواسته‌ام');
});

it('preserves did not let before a colloquial dependent verb', () => {
  expect(p2f('az madrese nagozasht beram birun')).toContain('نگذاشت برم');
});

it('preserves a human plural at the end of a nominal phrase', () => {
  expect(p2f('hoghughe zanan')).toBe('حقوق زنان');
});

it.each([
  ['bazi az hame sakhttar ast', 'بازی'],
  ['baraye bazi az ma soal kardand', 'برای بازی'],
])('preserves the game noun in %s', (input, beginning) => {
  expect(p2f(input).startsWith(beginning)).toBe(true);
});

it('keeps bad as a predicate adjective after a calendar noun', () => {
  expect(p2f('in sal bad ast')).toBe('این سال بد است');
});

it.each([
  ['polhaye khiaban', 'pol', 'پول', 'پول‌های'],
  ['madarhaye chapi', 'madar', 'مادر', 'مادرهای'],
  ['be noi', 'no', 'نو', 'به نوی'],
])('keeps a learned base in %s', (input, key, form, expected) => {
  expect(p2f(input, { stems: new Map([[key, form]]) })).toContain(expected);
});

it('uses the elapsed-time predicate separi shodan', () => {
  expect(p2f('zamane ziadi separi shod')).toContain('سپری شد');
});

it('inflects the ear noun before a colloquial object suffix', () => {
  expect(p2f('goshato begir')).toContain('گوشاتو');
});
