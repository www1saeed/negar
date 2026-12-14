import { describe, expect, it } from 'vitest';
import { parseItems, referenceProblems, type Manifest } from './dataset';
import { compare, evaluate } from './evaluate';
import {
  charScore,
  editDistance,
  joints,
  normalizeForCompare,
  orthographyIssues,
  prf,
  punctuation,
  punctuationScore,
  rate,
  wordScore,
  zwnjCounts,
} from './metrics';

const Z = '‌';

describe('normalizeForCompare', () => {
  it('collapses whitespace and trims', () => {
    expect(normalizeForCompare('  سلام   دنیا \n')).toBe('سلام دنیا');
  });
  it('drops only ZWNJs that do not change the rendering', () => {
    expect(normalizeForCompare(`می${Z}روم`)).toBe(`می${Z}روم`);
    expect(normalizeForCompare(`در${Z}ها`)).toBe('درها'); // after non-joining ر
    expect(normalizeForCompare(`می${Z}${Z}روم`)).toBe(`می${Z}روم`);
    expect(normalizeForCompare(`${Z}سلام${Z} دنیا`)).toBe('سلام دنیا');
  });
  it('keeps letter variants, digits and punctuation', () => {
    expect(normalizeForCompare('علي، 12')).toBe('علي، 12');
  });
});

describe('edit distance', () => {
  it('counts insertions, deletions and substitutions', () => {
    expect(editDistance([], [])).toBe(0);
    expect(editDistance([...'abc'], [])).toBe(3);
    expect(editDistance([...'kitten'], [...'sitting'])).toBe(3);
  });
  it('CER and WER against the reference length', () => {
    expect(charScore('کتاب', 'کتاب')).toEqual({ edits: 0, length: 4 });
    expect(charScore('کطاب', 'کتاب')).toEqual({ edits: 1, length: 4 });
    expect(wordScore('من به خانه رفتم', 'من به خانه رفتم')).toEqual({ edits: 0, length: 4 });
    expect(wordScore('من خانه رفتم', 'من به خانه رفتم')).toEqual({ edits: 1, length: 4 });
    // A ZWNJ keeps the verb one word: "می روم" is two wrong words against one.
    expect(wordScore('می روم', `می${Z}روم`)).toEqual({ edits: 2, length: 1 });
    expect(rate([{ edits: 1, length: 4 }, { edits: 0, length: 6 }])).toBeCloseTo(0.1);
    expect(rate([])).toBe(0);
  });
});

describe('ZWNJ', () => {
  it('labels what separates the letters', () => {
    expect(joints(`می${Z}روم بعد`).joints).toEqual(['none', 'none', 'zwnj', 'none', 'none', 'space', 'none', 'none']);
  });
  it('counts hits, misses and confusions', () => {
    expect(zwnjCounts(`می${Z}روم`, `می${Z}روم`)).toMatchObject({ tp: 1, fp: 0, fn: 0 });
    expect(zwnjCounts('می روم', `می${Z}روم`)).toMatchObject({ tp: 0, fn: 1, zwnjAsSpace: 1 });
    expect(zwnjCounts('میروم', `می${Z}روم`)).toMatchObject({ fn: 1, zwnjAsJoined: 1 });
    expect(zwnjCounts(`کتاب${Z}خانه`, 'کتاب خانه')).toMatchObject({ fp: 1, spaceAsZwnj: 1 });
  });
  it('still compares the ZWNJ when a letter elsewhere is wrong', () => {
    expect(zwnjCounts(`می${Z}رفطم`, `می${Z}رفتم`)).toMatchObject({ tp: 1, fp: 0, fn: 0 });
  });
  it('precision / recall with empty sets', () => {
    expect(prf({ tp: 0, fp: 0, fn: 0 })).toEqual({ precision: 1, recall: 1, f1: 1 });
    expect(prf({ tp: 1, fp: 1, fn: 0 })).toEqual({ precision: 0.5, recall: 1, f1: 2 / 3 });
  });
});

describe('orthography', () => {
  it('finds Arabic letters, wrong digits, Latin rest and ASCII punctuation', () => {
    expect(orthographyIssues('علي', 'علی')).toEqual({ arabicLetters: 1 });
    expect(orthographyIssues('کتاب ١٢', 'کتاب ۱۲')).toEqual({ arabicDigits: 2 });
    expect(orthographyIssues('کتاب 12', 'کتاب ۱۲')).toEqual({ digitScript: 2 });
    expect(orthographyIssues('salam دنیا', 'سلام دنیا')).toEqual({ latinLeft: 5 });
    expect(orthographyIssues('خوبی?', 'خوبی؟')).toEqual({ asciiPunctuation: 1 });
  });
  it('accepts Latin text when the reference has it too', () => {
    expect(orthographyIssues('من iPhone دارم', 'من iPhone دارم')).toEqual({});
  });
  it('still finds unconverted words next to expected Latin text', () => {
    expect(orthographyIssues('سلام GitHub salam', 'سلام GitHub سلام')).toEqual({ latinLeft: 5 });
  });
  it('finds stray ZWNJs and double spaces in the raw output', () => {
    expect(orthographyIssues(`در${Z}ها`, 'درها')).toEqual({ badZwnj: 1 });
    expect(orthographyIssues('من  رفتم', 'من رفتم')).toEqual({ extraSpace: 1 });
  });
});

describe('punctuation', () => {
  it('extracts marks in order and scores them', () => {
    expect(punctuation('سلام، خوبی؟ «آره»')).toEqual(['،', '؟', '«', '»']);
    expect(punctuationScore('سلام، خوبی?', 'سلام، خوبی؟')).toEqual({ edits: 1, length: 2 });
  });
});

const manifest: Manifest = {
  name: 'test',
  version: '1.1.0',
  license: 'MIT',
  defaultSource: 'negar-authored',
  sources: { 'negar-authored': 'test' },
  categories: { words: 'test' },
};

describe('dataset parsing', () => {
  it('reads items and fills defaults', () => {
    const items = parseItems('words', '{"id":"w-1","difficulty":1,"input":"ketab","reference":"کتاب"}\n\n', manifest);
    expect(items).toEqual([
      { id: 'w-1', category: 'words', difficulty: 1, input: 'ketab', reference: 'کتاب', accept: [], source: 'negar-authored', since: '1.0.0' },
    ]);
  });
  it('reads the dataset version that added an item', () => {
    const line = (since: string) => `{"id":"w-1","difficulty":1,"input":"ketab","reference":"کتاب","since":"${since}"}`;
    expect(parseItems('words', line('1.0.0'), manifest)[0].since).toBe('1.0.0');
    expect(() => parseItems('words', line('9.0.0'), manifest)).toThrow(/since/);
    expect(() => parseItems('words', line('next'), manifest)).toThrow(/since/);
    expect(() => parseItems('words', line('0.9.0'), manifest)).toThrow(/since/);
    expect(() => parseItems('words', line('1.00.0'), manifest)).toThrow(/since/);
  });
  it('rejects malformed items', () => {
    const bad = [
      '{"id":"W 1","difficulty":1,"input":"a","reference":"آ"}',
      '{"id":"w-1","difficulty":5,"input":"a","reference":"آ"}',
      '{"id":"w-1","difficulty":1,"input":"ali","reference":"علي"}',
      '{"id":"w-1","difficulty":1,"input":"a","reference":"آ","source":"web"}',
      '{"id":"w-1","difficulty":1,"input":"a","reference":"آ","extra":1}',
      '{"id":"w-1",',
    ];
    for (const line of bad) expect(() => parseItems('words', line, manifest)).toThrow();
  });
  it('checks reference spelling', () => {
    expect(referenceProblems(`می${Z}روم`)).toEqual([]);
    expect(referenceProblems(`می ${Z}روم`)).toContain('ZWNJ doubled or next to a space');
    expect(referenceProblems('کتاب ٢')).toContain('Arabic-Indic digits instead of Persian ۰-۹');
  });
});

describe('evaluate and compare', () => {
  const dataset = {
    manifest: { ...manifest, categories: { words: 'test', verbs: 'test' } },
    items: [
      { id: 'a', category: 'words', difficulty: 1 as const, input: 'ketab', reference: 'کتاب', accept: [], source: 'negar-authored', since: '1.0.0' },
      { id: 'b', category: 'verbs', difficulty: 1 as const, input: 'miravam', reference: `می${Z}روم`, accept: [], source: 'negar-authored', since: '1.0.0' },
      { id: 'c', category: 'words', difficulty: 2 as const, input: 'khaneye man', reference: `خانه${Z}ی من`, accept: ['خانهٔ من'], source: 'negar-authored', since: '1.0.0' },
    ],
  };
  const meta = { label: 't', engine: { version: '0', commit: 'x' }, options: {} };
  const table: Record<string, string> = { ketab: 'کتاب', miravam: 'می روم', 'khaneye man': 'خانهٔ من' };
  const report = evaluate(dataset, (s) => table[s] ?? '', meta);

  it('scores against the closest accepted reference', () => {
    expect(report.items.map((i) => i.exact)).toEqual([true, false, true]);
    expect(report.items[2].reference).toBe('خانهٔ من');
    expect(report.overall.exactMatch).toBeCloseTo(0.6667, 4);
    expect(report.overall.zwnj).toMatchObject({ tp: 0, fn: 1, zwnjAsSpace: 1 });
    expect(Object.keys(report.byCategory)).toEqual(['verbs', 'words']);
    expect(report.dataset.sources).toEqual({ 'negar-authored': 3 });
  });

  it('is deterministic', () => {
    expect(JSON.stringify(evaluate(dataset, (s) => table[s] ?? '', meta))).toBe(JSON.stringify(report));
  });

  it('reports punctuation insertions and no rate without reference marks', () => {
    const d = { ...dataset, items: [{ ...dataset.items[0], input: 'x' }] };
    const r = evaluate(d, () => 'کتاب؟', meta);
    expect(r.overall.punctuation).toEqual({ items: 1, exactItems: 0, edits: 1, marks: 0, errorRate: null });
  });

  it('does not count a changed reference as a change of the engine', () => {
    const fixed = { ...dataset, items: dataset.items.map((i) => (i.id === 'a' ? { ...i, reference: 'کتب' } : i)) };
    const head = evaluate(fixed, (s) => table[s] ?? '', { ...meta, label: 'h' });
    const c = compare(report, head);
    expect(c.regressed).toEqual([]);
    expect(c.improved).toEqual([]);
    expect(c.head).toEqual(c.base);
  });

  it('lists improved and regressed items', () => {
    const next: Record<string, string> = { ...table, miravam: `می${Z}روم`, ketab: 'کطاب' };
    const head = evaluate(dataset, (s) => next[s] ?? '', { ...meta, label: 'h' });
    const c = compare(report, head);
    expect(c.common).toBe(3);
    expect(c.improved.map((x) => x.id)).toEqual(['b']);
    expect(c.regressed.map((x) => x.id)).toEqual(['a']);
    expect(c.head.exactMatch).toBe(c.base.exactMatch);
  });
});
