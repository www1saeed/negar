import { describe, expect, it } from 'vitest';
import { convertText, pinglishToPersian as convert, segmentsToText } from './engine';
import { applyOutputEdit, realignOverrides, segmentAt } from './sync';

describe('optional written links and ambiguous possessives', () => {
  it.each([
    ['darbareye film', 'درباره فیلم'],
    ['hameye ma', 'همه ما'],
    ['baghiyeye mardom', 'بقیه مردم'],
    ['darbare ye film', 'درباره‌ی فیلم'],
    ['hame ye ma', 'همه‌ی ما'],
    ['khaneye ma', 'خانه‌ی ما'],
    ['masraf konandeye ab', 'مصرف کننده آب'],
    ['tolid konandeye film', 'تولید کننده فیلم'],
    ['konandeye kar', 'کننده‌ی کار'],
    ['tabligh konandeye film', 'تبلیغ کننده فیلم'],
    ['be neveshteye u', 'به نوشته او'],
    ['esme khaneye ma', 'اسم خانه ما'],
    ['esme khane ye ma', 'اسم خانه‌ی ما'],
    ['barnameye toseeye shahr', 'برنامه‌ی توسعه شهر'],
    ['ye khaneye ziba', 'یه خانه‌ی زیبا'],
    ['panjshanbe hafteye pish', 'پنج‌شنبه هفته‌ی پیش'],
  ])('converts %s', (src, fa) => expect(convert(src)).toBe(fa));

  it('keeps the explicit link selectable and respects a learned preference', () => {
    expect(convertText('hameye ma')[0].candidates).toContain('همه‌ی');
    expect(convert('hameye ma', { stems: new Map([['hameye', 'همه‌ی']]) })).toBe('همه‌ی ما');
  });

  it('keeps a medial link editable under its original key', () => {
    const text = 'esme khaneye ma';
    const middle = convertText(text)[2];
    expect(middle.key).toBe('khaneye');
    expect(middle.candidates).toContain('خانه‌ی');
    expect(convert(text, { stems: new Map([['khaneye', 'خانه‌ی']]) })).toBe('اسم خانه‌ی ما');
  });

  it.each([
    ['dasteman', 'دستمان', 'دسته‌مان'],
    ['dastetan', 'دستتان', 'دسته‌تان'],
    ['dasteshan', 'دستشان', 'دسته‌شان'],
  ])('offers both possessive stems for %s', (src, first, alt) => {
    expect(convert(src)).toBe(first);
    expect(convertText(src)[0].candidates).toContain(alt);
  });
});

describe('detached article ye', () => {
  it.each([
    ['ye dafe ye nafar ro didam', 'یه دفعه یه نفر رو دیدم'],
    ['ye hafte ye bar', 'یه هفته یه بار'],
    ['ye daghighe ye lahze sabr kon', 'یه دقیقه یه لحظه صبر کن'],
    ['hala ye chiz begam', 'حالا یه چیز بگم'],
    ['ma ye mashin darim', 'ما یه ماشین داریم'],
    ['inja ye moshkel hast', 'اینجا یه مشکل هست'],
    ['mikham be to ye chizi begam', 'می‌خوام به تو یه چیزی بگم'],
    ['ali ye mashin kharid', 'علی یه ماشین خرید'],
    ['emruz sara ye film did', 'امروز سارا یه فیلم دید'],
    ['be sara ye ketab dadam', 'به سارا یه کتاب دادم'],
    ['baraye nima ye ketab kharidam', 'برای نیما یه کتاب خریدم'],
    ['az mina ye soal porsidam', 'از مینا یه سؤال پرسیدم'],
    ['ye dafe ye dokhtar didam', 'یه دفعه یه دختر دیدم'],
    ['ye lahze ye fekri kardam', 'یه لحظه یه فکری کردم'],
  ])('reads the article in %s', (src, fa) => expect(convert(src)).toBe(fa));

  it.each([
    ['dafe ye aval', 'دفعه‌ی اول'],
    ['dafe ye bad', 'دفعه‌ی بعد'],
    ['hafte ye bad', 'هفته‌ی بعد'],
    ['khune ye doostam', 'خونه‌ی دوستم'],
    ['ye khane ye bozorg', 'یه خانه‌ی بزرگ'],
    ['bache ye khub', 'بچه‌ی خوب'],
    ['hame ye ma', 'همه‌ی ما'],
    ['reza ye bozorg amad', 'رضای بزرگ آمد'],
    ['reza ye doostam goft', 'رضای دوستم گفت'],
    ['leila ye man umad', 'لیلای من اومد'],
    ['sara ye ahmadi goft', 'سارای احمدی گفت'],
    ['be shoma ye aziz salam mikonam', 'به شمای عزیز سلام می‌کنم'],
    ['ma ye irani hamishe dir miresim', 'مای ایرانی همیشه دیر می‌رسیم'],
    ['ta inja ye dastan ro khundam', 'تا اینجای داستان رو خوندم'],
    ['inja ye badanam dard mikone', 'اینجای بدنم درد می‌کنه'],
    ['be to ye ahmagh goftam', 'به توی احمق گفتم'],
    ['ye dafe ye dige', 'یه دفعه‌ی دیگه'],
    ['ma ye iraniha', 'مای ایرانی‌ها'],
    ['shoma ye bacheha', 'شمای بچه‌ها'],
    ['ye lahze ye hassas bud', 'یه لحظه‌ی حساس بود'],
  ])('keeps the Ezafe in %s', (src, fa) => expect(convert(src)).toBe(fa));

  it('offers the Ezafe reading and applies a correction saved for it', () => {
    const word = convertText('hala ye chiz')[0];
    expect(word).toMatchObject({ src: 'hala ye', key: 'halaye', auto: 'حالا یه' });
    expect(convertText('shoma ye ketab')[0].candidates).toEqual(expect.arrayContaining(['شما یه', 'شمای']));
    const lookup = (key: string) => (key === 'shomaye' ? 'شمای' : undefined);
    expect(convert('shoma ye ketab', { lookup })).toBe('شمای کتاب');
  });
});

describe('article ye after a common noun', () => {
  it.each([
    ['bache ye ketab kharid', 'بچه یه کتاب خرید'],
    ['gorbe ye mush gereft', 'گربه یه موش گرفت'],
    ['hamsaye ye sag dare', 'همسایه یه سگ داره'],
    ['hamishe ye rah hast', 'همیشه یه راه هست'],
  ])('reads the article in %s', (src, fa) => expect(convert(src)).toBe(fa));

  it.each([
    ['bache ye hamsaye umad', 'بچه‌ی همسایه اومد'],
    ['khune ye pedar raftam', 'خونه‌ی پدر رفتم'],
    ['chehre ye mard didam', 'چهره‌ی مرد دیدم'],
    ['ghese ye shab goftam', 'قصه‌ی شب گفتم'],
    ['jalase ye emtehan dashtam', 'جلسه‌ی امتحان داشتم'],
    ['khane ye bozorg kharidam', 'خانه‌ی بزرگ خریدم'],
    ['kuche ye gorbe', 'کوچه‌ی گربه'],
  ])('keeps the Ezafe in %s', (src, fa) => expect(convert(src)).toBe(fa));
});

describe('phrase boundaries', () => {
  it.each([
    ['ketab ro ye bar bekhun', 'کتاب رو یه بار بخون'],
    ['ketab ro ye miz', 'کتاب روی میز'],
    ['ketab ro ye nafar kharid', 'کتاب رو یه نفر خرید'],
    ['ru ye miz', 'روی میز'],
    ['khane ye ma', 'خانه‌ی ما'],
    ['azadi ye mardom', 'آزادی مردم'],
    ['kashki ye ketab', 'کاشکی یه کتاب'],
    ['tuye ye khune', 'توی یه خونه'],
    ['mi khori ye sib', 'می‌خوری یه سیب'],
    ['yerooz', 'یه روز'],
    ['yedafe', 'یه دفعه'],
    ['az ineke', 'از اینکه'],
    ['moshkel ine ke', 'مشکل اینه که'],
    ['moshkel ineke', 'مشکل اینه که'],
  ])('resolves %s', (src, fa) => expect(convert(src)).toBe(fa));

  it.each([
    ['behtare berim', 'بهتره بریم'],
    ['khube ke', 'خوبه که'],
    ['vaghte khab', 'وقت خواب'],
    ['vaghte bazi', 'وقت بازی'],
    ['bande kif', 'بند کیف'],
    ['darde badan shoru mishe', 'درد بدن شروع می‌شه'],
    ['ba dide narm', 'با دیده نرم'],
    ['panele bargh', 'پنل برق'],
    ['nesfe pulam', 'نصف پولم'],
    ['kharide kafsh', 'خرید کفش'],
    ['kharide bud', 'خریده بود'],
    ['hafteye pish', 'هفته‌ی پیش'],
  ])('preserves predicate and noun distinctions in %s', (src, fa) => expect(convert(src)).toBe(fa));

  it('keeps detached suffix, auxiliary and consonant-link spans', () => {
    for (const prefix of ['mi', 'nemi']) {
      const fragment = prefix + ' ye';
      expect(convertText(fragment + ' livan')[0].auto).toBe(convert(fragment));
    }
    for (const src of ['mi ravim', 'ketab ha', 'rafte ast', 'bast e']) {
      expect(convertText(src).filter(s => s.kind === 'word').map(s => s.src)).toEqual([src]);
    }
    expect(convert('rafte ast', { astMode: 'space' })).toBe('رفته است');
  });

  it('maps both words to one correction key through editing, realignment and undo', () => {
    const src = 'ketab ro ye bar';
    const parts = convertText(src);
    const text = segmentsToText(parts);
    const index = parts.findIndex(s => s.src === 'ro ye');
    expect(parts.map(s => s.src).join('')).toBe(src);
    expect(parts[index]).toMatchObject({ key: 'roye', prevKey: 'ketab', nextKey: 'bar', auto: 'رو یه' });
    expect(parts[index].candidates).toContain('روی');
    const start = text.indexOf('رو یه');
    for (let i = 0; i < 'رو یه'.length; i++) expect(segmentAt(parts, [], start + i)).toBe(index);
    const edited = text.replace('رو یه', 'را یک');
    const change = applyOutputEdit(parts, [], text, edited, start + 5);
    // Multiword edits stay local. Only single-word corrections are learned.
    expect(change.learn).toEqual([]);
    const joined = applyOutputEdit(parts, [], text, text.replace('رو یه', 'روی'), start + 3);
    expect(joined.learn).toMatchObject([{ key: 'roye', prevKey: 'ketab', nextKey: 'bar', value: 'روی' }]);
    const extended = convertText(src + '!');
    expect(segmentsToText(extended, realignOverrides(parts, change.overrides, extended))).toBe(edited + '!');
    const undo = applyOutputEdit(parts, change.overrides, edited, text, start + 5);
    expect(segmentsToText(parts, undo.overrides)).toBe(text);
    expect(convert(src, { lookup: k => k === 'roye' ? 'را یک' : undefined })).toBe(edited);
  });
});
