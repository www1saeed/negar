import { describe, expect, it } from 'vitest';
import { canonical } from './canonical';
import { convertText, pinglishToPersian as p2f } from './engine';
import { cleanZwnj, normalizeChars, normalizePersian, ZWNJ } from './orthography';

const Z = ZWNJ;

describe('Kanonisierung', () => {
  it('vereinheitlicht gleichwertige Schreibweisen', () => {
    expect(canonical('mirawam')).toBe(canonical('miravam'));
    expect(canonical('mi-rawam')).toBe('miravam');
    expect(canonical('migooyam')).toBe('miguyam');
    expect(canonical('miguiam')).toBe('miguyam');
    expect(canonical('rafteh')).toBe('rafte');
    expect(canonical('Qahve')).toBe('ghahve');
    expect(canonical('xub')).toBe('khub');
  });
  it('unterscheidet a und aa', () => {
    expect(canonical('dar')).not.toBe(canonical('daar'));
  });
});

describe('می‌ / نمی‌ mit ZWNJ', () => {
  it.each(['mirawam', 'mi rawam', 'miravam', 'mi-rawam', 'Mirawam'])('%s → می‌روم', (input) => {
    expect(p2f(input)).toBe(`می${Z}روم`);
  });
  it.each(['mikhoram', 'mi khoram', 'mi-khoram', 'mixoram'])('%s → می‌خورم', (input) => {
    expect(p2f(input)).toBe(`می${Z}خورم`);
  });
  it.each(['migooyam', 'mi gooyam', 'miguyam', 'miguiam', 'mi-gooyam'])('%s → می‌گویم', (input) => {
    expect(p2f(input)).toBe(`می${Z}گویم`);
  });
  it('نمی‌دانم', () => {
    expect(p2f('nemidanam')).toBe(`نمی${Z}دانم`);
    expect(p2f('nemi danam')).toBe(`نمی${Z}دانم`);
  });
  it('weitere Verbformen', () => {
    expect(p2f('miayam')).toBe(`می${Z}آیم`);
    expect(p2f('miraftam')).toBe(`می${Z}رفتم`);
    expect(p2f('nemikonim')).toBe(`نمی${Z}کنیم`);
    expect(p2f('raftam')).toBe('رفتم');
    expect(p2f('naraftand')).toBe('نرفتند');
    expect(p2f('beravam')).toBe('بروم');
    expect(p2f('bekhor')).toBe('بخور');
    expect(p2f('mige')).toBe(`می${Z}گه`);
  });
  it('Verben mit Objekt-Klitikon', () => {
    expect(p2f('mibinamet')).toBe(`می${Z}بینمت`);
    expect(p2f('didamesh')).toBe('دیدمش');
  });
  it('Umgangssprache', () => {
    expect(p2f('nemidunam chi begam')).toBe(`نمی${Z}دونم چی بگم`);
    expect(p2f('midoonam ke to mitooni')).toBe(`می${Z}دونم که تو می${Z}تونی`);
  });
  it('unbekannte Verben mit mi bekommen trotzdem ZWNJ', () => {
    expect(p2f('mi telefonam')).toMatch(new RegExp(`^می${Z}`));
  });
  it('mi allein bleibt می', () => {
    expect(p2f('mi')).toBe('می');
  });
});

describe('Perfekt mit است', () => {
  it.each(['rafte ast', 'rafteh ast', 'rafte-ast', 'rafteast'])('%s → رفته‌است', (input) => {
    expect(p2f(input)).toBe(`رفته${Z}است`);
  });
  it('konfigurierbar mit Leerzeichen', () => {
    expect(p2f('rafte ast', { astMode: 'space' })).toBe('رفته است');
  });
  it('آمده‌است / شده‌است', () => {
    expect(p2f('amade ast')).toBe(`آمده${Z}است`);
    expect(p2f('shode ast')).toBe(`شده${Z}است`);
    expect(p2f('rafte am')).toBe(`رفته${Z}ام`);
  });
  it('است nach Konsonant bleibt getrennt', () => {
    expect(p2f('khub ast')).toBe('خوب است');
  });
});

describe('Plural ‌ها', () => {
  it.each(['mah ha', 'mahha', 'mah-ha', 'maah ha'])('%s → ماه‌ها', (input) => {
    expect(p2f(input)).toBe(`ماه${Z}ها`);
  });
  it('کتاب‌ها', () => {
    expect(p2f('ketabha')).toBe(`کتاب${Z}ها`);
    expect(p2f('ketab ha')).toBe(`کتاب${Z}ها`);
    expect(p2f('ketabhaye')).toBe(`کتاب${Z}های`);
  });
  it('keine überflüssige ZWNJ nach nicht-verbindenden Buchstaben', () => {
    expect(p2f('daru ha')).toBe('داروها');
    expect(p2f('dokhtar ha')).toBe('دخترها');
  });
  it('Komparativ mit ZWNJ', () => {
    expect(p2f('bozorgtar')).toBe(`بزرگ${Z}تر`);
  });
});

describe('Lexikon & Rechtschreibung', () => {
  it('آ am Wortanfang', () => {
    expect(p2f('ab')).toBe('آب');
    expect(p2f('amad')).toBe('آمد');
    expect(p2f('aaftab')).toMatch(/^آ/);
  });
  it('ganzer Satz', () => {
    expect(p2f('ketabhaye jadid ro kharidam va khundam.')).toBe(`کتاب${Z}های جدید رو خریدم و خوندم.`);
    expect(p2f('emruz mikhastam beram bazar vali nashod.')).toBe(`امروز می${Z}خواستم برم بازار ولی نشد.`);
    expect(p2f('bache ha dar khane hastand')).toBe(`بچه${Z}ها در خانه هستند`);
  });
  it('Sätze mit persischen Satzzeichen', () => {
    expect(p2f('salam, chetori?')).toBe('سلام، چطوری؟');
    expect(p2f('man khube; to?')).toMatch(/؛ تو؟$/);
  });
  it('Possessiv & Indefinit', () => {
    expect(p2f('ketabam')).toBe('کتابم');
    expect(p2f('khaneam')).toBe(`خانه${Z}ام`);
    expect(p2f('khubi?')).toBe('خوبی؟');
  });
  it('Ezafe', () => {
    expect(p2f('ketab e man')).toBe('کتاب من');
    expect(p2f('khane ye ma')).toBe(`خانه${Z}ی ما`);
  });
  it('Zahlen in persischen Ziffern (abschaltbar)', () => {
    expect(p2f('2 ta 3.5')).toBe('۲ تا ۳٫۵');
    expect(p2f('12', { persianDigits: false })).toBe('12');
  });
  it('persischer und `wörtlicher` Text bleiben erhalten', () => {
    expect(p2f('salam سلام')).toBe('سلام سلام');
    expect(p2f('`WhatsApp` salam')).toBe('WhatsApp سلام');
  });
  it('arabische Zeichen werden persisch', () => {
    expect(p2f('يك كتاب')).toBe('یک کتاب');
  });
  it('regelbasierter Fallback', () => {
    expect(p2f('sabad')).toBe('سبد');
    expect(p2f('shirin')).toBe('شیرین');
  });
  it('Zeilenumbrüche & Leerzeichen bleiben erhalten', () => {
    expect(p2f('salam\nkhubi')).toBe('سلام\nخوبی');
    expect(p2f('man  to')).toBe('من  تو');
  });
});

describe('Kandidaten', () => {
  it('bietet Alternativen für mehrdeutige Buchstaben', () => {
    const seg = convertText('sabr').find((s) => s.kind === 'word')!;
    expect(seg.auto).toBe('صبر');
    const seg2 = convertText('sorat', { dictionary: null }).find((s) => s.kind === 'word')!;
    expect(seg2.candidates).toEqual(expect.arrayContaining(['صرت', 'سرط', 'سرات']));
  });
  it('liefert die lateinische Originalform ("englisch lassen")', () => {
    const words = convertText('salam WhatsApp mi-rawam').filter((s) => s.kind === 'word');
    expect(words.map((w) => w.latin)).toEqual(['salam', 'WhatsApp', 'mi-rawam']);
  });
  it('gelernte lateinische Form wird wieder verwendet', () => {
    const lookup = (k: string) => (k === 'vatsap' ? 'WhatsApp' : undefined);
    expect(p2f('man watsap daram', { lookup })).toBe('من WhatsApp دارم');
  });
  it('bietet für است beide Schreibweisen', () => {
    const seg = convertText('rafte ast').find((s) => s.kind === 'word')!;
    expect(seg.candidates).toContain('رفته است');
  });
});

describe('Gelernte Korrekturen im Engine-Lookup', () => {
  it('überschreiben den Auto-Wert und berücksichtigen Kontext', () => {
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
  it('äquivalente Eingaben teilen denselben Schlüssel', () => {
    const keys = ['mirawam', 'mi rawam', 'mi-rawam', 'miravam'].map(
      (s) => convertText(s).find((x) => x.kind === 'word')!.key,
    );
    expect(new Set(keys).size).toBe(1);
    const k2 = ['rafte ast', 'rafteh ast', 'rafteast'].map((s) => convertText(s).find((x) => x.kind === 'word')!.key);
    expect(new Set(k2).size).toBe(1);
  });
});

describe('Orthografie', () => {
  it('normalizeChars ist längenerhaltend', () => {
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

describe('Gelernte Wortstämme (optional)', () => {
  const stems = new Map([['tarah', 'طراح']]);

  it('ohne Stamm bleibt alles wie bisher', () => {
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

  it('markiert die Quelle und bietet die Form ohne Stamm als Alternative an', () => {
    const [seg] = convertText('tarahi', { stems });
    expect(seg.source).toBe('stem');
    expect(seg.base).toBe('طراحی');
    expect(seg.candidates).toContain(p2f('tarahi'));
  });

  it('exakte Korrekturen, Lexikon und Verben haben Vorrang', () => {
    const dar = new Map([['dar', 'دار']]);
    expect(p2f('daram', { stems: dar })).toBe('دارم');
    expect(p2f('midaram', { stems: dar })).toBe(p2f('midaram'));
    expect(p2f('dare', { stems: dar })).toBe(p2f('dare'));
    const lookup = (k: string) => (k === 'tarahi' ? 'ترحی' : undefined);
    expect(p2f('tarahi', { stems, lookup })).toBe('ترحی');
  });

  it('kurze Stämme gelten nur für Endungen, nicht als freier Wortanfang', () => {
    const ab = new Map([['ab', 'آب']]);
    expect(p2f('abi', { stems: ab })).toBe('آبی');
    expect(p2f('abru', { stems: ab })).toBe(p2f('abru'));
  });
});

describe('Persisch direkt eingegeben (Tastaturmodus)', () => {
  it('bleibt unverändert – keine Umwandlung, keine Korrektur', () => {
    const fa = `من طراحی می${Z}کنم، ولی کتاب${Z}ها را نخوانده${Z}ام؟ «۱۲۳»`;
    expect(p2f(fa)).toBe(fa);
    expect(convertText('طراحی').filter((s) => s.kind === 'word')).toHaveLength(0);
  });

  it('lässt sich mit Pinglish im selben Text mischen', () => {
    expect(p2f('man طراحی mikonam')).toBe(`من طراحی می${Z}کنم`);
  });

  it('vereinheitlicht nur arabische Zeichenvarianten', () => {
    expect(p2f('علي كتاب')).toBe('علی کتاب');
  });
});
