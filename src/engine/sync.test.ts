import { describe, expect, it } from 'vitest';
import { convertText, segmentsToText, type Segment } from './engine';
import { applyOutputEdit, realignOverrides, segmentAt, type Overrides } from './sync';
import { ZWNJ } from './orthography';

/** Disable the dictionary to exercise corrections to rule-based output (sorat → سرت). */
function setup(input: string, lookup?: (k: string, p?: string) => string | undefined) {
  const segs = convertText(input, { lookup, dictionary: null });
  return { segs, ov: [] as Overrides, text: segmentsToText(segs) };
}

/** Simulate an output edit and assert that re-rendering preserves it exactly. */
function edit(segs: Segment[], ov: Overrides, oldText: string, newText: string, caret?: number) {
  const res = applyOutputEdit(segs, ov, oldText, newText, caret);
  expect(segmentsToText(segs, res.overrides)).toBe(newText);
  return res;
}

describe('applyOutputEdit', () => {
  it('emits an override and contextual learning event for a word replacement', () => {
    const { segs, ov, text } = setup('sorat man');
    expect(text).toBe('سرت من');
    const next = 'صورت من';
    const res = edit(segs, ov, text, next, 4);
    expect(res.learn).toEqual([{ src: 'sorat', key: 'sorat', prevKey: undefined, nextKey: 'man', value: 'صورت', base: 'سرت' }]);
    expect(res.overrides[0]).toBe('صورت');
  });

  it('updates a word after a character edit', () => {
    const { segs, ov, text } = setup('salam dust');
    // "سلام دوست" → "سلام دست" (delete و)
    const next = text.replace('دوست', 'دست');
    const res = edit(segs, ov, text, next, 6);
    expect(res.learn[0]).toMatchObject({ key: 'dust', value: 'دست', prevKey: 'salam' });
  });

  it('assigns characters typed at a word end to that word', () => {
    const { segs, ov, text } = setup('man to');
    const next = text + 'ی';
    const res = edit(segs, ov, text, next, next.length);
    const wordIdx = segs.findIndex((s) => s.src === 'to');
    expect(res.overrides[wordIdx]).toBe('توی');
    expect(res.learn[0].key).toBe('to');
  });

  it('appends trailing text to the sentinel without learning', () => {
    const { segs, ov, text } = setup('salam');
    const next = text + ' دوست';
    const res = edit(segs, ov, text, next, next.length);
    expect(res.overrides[segs.length - 1]).toBe(' دوست');
    expect(res.learn).toEqual([]);
  });

  it('accepts edits in empty output', () => {
    const { segs, ov, text } = setup('');
    const res = edit(segs, ov, text, 'سلام', 4);
    expect(res.overrides[0]).toBe('سلام');
  });

  it('distributes a replacement across words when the token shape matches', () => {
    const { segs, ov, text } = setup('sorat sabr');
    const next = 'صورت صبور';
    const res = edit(segs, ov, text, next);
    expect(res.learn.map((l) => l.value)).toEqual(['صورت', 'صبور']);
  });

  it('records a deletion as an empty override without learning', () => {
    const { segs, ov, text } = setup('man to');
    const next = 'من ';
    const res = edit(segs, ov, text, next, 3);
    expect(res.learn).toEqual([]);
  });

  it('removes an override when the automatic value is restored', () => {
    const { segs, text } = setup('man');
    const res1 = edit(segs, [], text, 'منن', 3);
    const res2 = edit(segs, res1.overrides, 'منن', 'من', 2);
    expect(res2.overrides[0]).toBeUndefined();
  });

  it('preserves manual ZWNJ edits', () => {
    const { segs, ov, text } = setup('mirawam');
    const next = text.replace(ZWNJ, '') ; // User removes the ZWNJ.
    const res = edit(segs, ov, text, next, 2);
    expect(res.learn[0]).toMatchObject({ key: 'miravam', value: 'میروم' });
  });

  it('keeps a replacement spanning several words when the token shape changes', () => {
    const { segs, ov, text } = setup('man to');
    const result = edit(segs, ov, text, 'او', 2);
    expect(result.touched).toEqual([0, 1, 2]);
    expect(result.overrides.slice(0, 3)).toEqual(['او', '', '']);
  });

  it('assigns a prefix typed before a word to that word', () => {
    const { segs, ov, text } = setup('man to');
    const result = edit(segs, ov, text, 'من هتو', 4);
    expect(result.learn).toMatchObject([{ key: 'to', prevKey: 'man', value: 'هتو' }]);
  });
});

describe('realignOverrides', () => {
  it('keeps a correction on its word when the same word is typed before or after it', () => {
    const old = convertText('ketab khub ast');
    const ov: Overrides = old.map((_, i) => (i === 0 ? 'کتابی' : undefined));
    const before = convertText('ketab ketab khub ast');
    expect(realignOverrides(old, ov, before).map((v, i) => (v ? i : -1)).filter((i) => i >= 0)).toEqual([2]);
    const after = convertText('ketab khub ast ketab');
    expect(realignOverrides(old, ov, after)[0]).toBe('کتابی');
  });

  it('retains overrides for unchanged words while typing', () => {
    const a = setup('sorat man');
    const r = applyOutputEdit(a.segs, a.ov, a.text, 'صورت من', 4);
    const b = convertText('sorat man khube');
    const ov = realignOverrides(a.segs, r.overrides, b);
    expect(segmentsToText(b, ov).startsWith('صورت من')).toBe(true);
  });

  it('discards an override after its source word changes', () => {
    const a = setup('sorat');
    const r = applyOutputEdit(a.segs, a.ov, a.text, 'صورت', 4);
    const b = convertText('sorati');
    const ov = realignOverrides(a.segs, r.overrides, b);
    expect(ov.every((v) => v === undefined)).toBe(true);
  });

  it('discards overrides that match the new learned output', () => {
    const a = setup('sorat');
    const r = applyOutputEdit(a.segs, a.ov, a.text, 'صورت', 4);
    const b = convertText('sorat', { lookup: (k) => (k === 'sorat' ? 'صورت' : undefined) });
    expect(realignOverrides(a.segs, r.overrides, b)[0]).toBeUndefined();
  });
});

describe('learning corrections with a space', () => {
  const load = (src: string) => {
    const segs = convertText(src);
    return { segs, text: segmentsToText(segs) };
  };

  it('learns an offered two-word reading', () => {
    const { segs, text } = load('kuche ye gorbe');
    const r = edit(segs, [], text, text.replace(`کوچه${ZWNJ}ی`, 'کوچه یه'));
    expect(r.learn).toMatchObject([{ key: 'kucheye', nextKey: 'gorbe', value: 'کوچه یه' }]);
  });

  it.each([
    ['kuche ye gorbe', 'kucheye', 'کوچه', 'یه', ' گربه'],
    ['rafte ast', 'rafteast', 'رفته', 'است', ''],
    ['rafte ast.', 'rafteast', 'رفته', 'است', '.'],
    ['rafte ast, man', 'rafteast', 'رفته', 'است', '، من'],
  ])('learns it when typed one character at a time in %s', (src, key, first, second, rest) => {
    const { segs } = load(src);
    let text = segmentsToText(segs);
    let ov: Overrides = [];
    let learn: unknown[] = [];
    const heads = [first, first + ' ', ...[...second].map((_, i) => `${first} ${second.slice(0, i + 1)}`)];
    for (const head of heads) {
      const r = edit(segs, ov, text, head + rest, head.length);
      ({ overrides: ov, learn } = r);
      text = head + rest;
    }
    expect(learn).toMatchObject([{ key, value: `${first} ${second}` }]);
    expect(ov.filter((v) => v !== undefined)).toEqual([`${first} ${second}`]);
  });

  it('learns a split of the same letters', () => {
    const { segs, text } = load('ketabkhane bozorg');
    const r = edit(segs, [], text, text.replace('کتابخانه', 'کتاب خانه'));
    expect(r.learn).toMatchObject([{ key: 'ketabkhane', value: 'کتاب خانه' }]);
  });

  it('keeps a new word typed beside or inside the text local', () => {
    const { segs, text } = load('salam khubi');
    expect(edit(segs, [], text, 'من ' + text).learn).toEqual([]);
    expect(edit(segs, [], text, text.replace('سلام', 'سلام من')).learn).toEqual([]);
    expect(edit(segs, [], text, text + ' من').learn).toEqual([]);
  });
});

describe('segmentAt', () => {
  it('finds the word under the cursor or immediately before it', () => {
    const { segs } = setup('man to');
    expect(segs[segmentAt(segs, [], 1)].src).toBe('man');
    expect(segs[segmentAt(segs, [], 2)].src).toBe('man');
    expect(segs[segmentAt(segs, [], 4)].src).toBe('to');
  });
});

describe('replacing several words with one', () => {
  const segs = convertText('in khub ast vali');
  const start = segmentsToText(segs, []);

  /** Apply output texts one after the other, with the caret behind the edit, and collect everything learned. */
  const editAll = (steps: [text: string, caret: number][]) => {
    let ov: Overrides = [];
    const learned: string[] = [];
    for (const [text, caret] of steps) {
      const r = applyOutputEdit(segs, ov, segmentsToText(segs, ov), text, caret);
      ov = r.overrides;
      learned.push(...r.learn.map((l) => `${l.key}=${l.value}`));
    }
    return { ov, learned, text: segmentsToText(segs, ov) };
  };
  const at = start.indexOf('خوب است');
  const put = (middle: string): [string, number] => [start.replace('خوب است', middle), at + middle.length];

  it('does not learn the replacement for a single word', () => {
    const r = editAll([put('عالیه')]);
    expect(r.text).toBe(start.replace('خوب است', 'عالیه'));
    expect(r.learned).toEqual([]);
  });

  it('does not learn it when it is typed one character at a time', () => {
    const r = editAll(['ع', 'عا', 'عال', 'عالی', 'عالیه'].map(put));
    expect(r.text).toBe(start.replace('خوب است', 'عالیه'));
    expect(r.learned).toEqual([]);
  });

  it('does not learn it for the last word when the first was deleted before', () => {
    const r = editAll([['است'], ['عالیه']].map(([m]) => put(m)));
    expect(r.text).toBe(start.replace('خوب است', 'عالیه'));
    expect(r.learned).toEqual([]);
  });

  it('still learns one word when only the other one or the space was deleted', () => {
    expect(editAll([put('خوب '), put('عالی ')]).learned).toEqual(['khub=عالی']);
    expect(editAll([[put('خوباست')[0], at + 'خوب'.length], [put('عالیاست')[0], at + 'عالی'.length]]).learned).toEqual(['khub=عالی']);
  });

  it('still learns each word when the number of words stays the same', () => {
    expect(editAll([put('عالی بود')]).learned).toEqual(['khub=عالی', 'ast=بود']);
  });
});
