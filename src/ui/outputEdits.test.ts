import { describe, expect, it } from 'vitest';
import { carryOverrides, convertText, segmentsToText, type Overrides } from '../engine';
import { OutputEdits, PAUSE_MS } from './outputEdits';

/** Edit the output like a user and return what is left to learn after the last edit. */
function session(src: string) {
  let segs = convertText(src);
  let ov: Overrides = [];
  let now = 0;
  let edits = new OutputEdits();
  const pending = new Map<string, string>();
  const text = () => segmentsToText(segs, ov);
  const put = (next: string, caret: number) => {
    const r = edits.apply(segs, ov, text(), next, caret, (now += 100));
    ov = r.overrides;
    for (const s of [...r.touched.map((i) => segs[i]), ...r.replaced]) pending.delete(s.key!);
    for (const e of r.learn) pending.set(e.key, e.value);
    expect(text()).toBe(next);
  };
  const self = {
    text,
    /** Source words holding changed text. */
    changed: () => segs.flatMap((s, i) => (ov[i] ? [`${s.src}=${ov[i]}`] : [])),
    learned: () => [...pending].map(([key, value]) => `${key}=${value}`),
    pause: () => { now += PAUSE_MS + 1; return self; },
    /** Convert again, as after learning a correction. */
    refresh: () => { segs = convertText(src); return self; },
    /** Change the input. The spellings follow the text. */
    input: (next: string) => {
      const changed = convertText(next);
      ov = carryOverrides(segs, ov, changed);
      segs = changed;
      edits.follow(segs, ov);
      pending.clear();
      return self;
    },
    /** Clear the input and paste the same text again. */
    leaveAndReturn: () => {
      const before = { segs, ov };
      self.input('');
      ({ segs, ov } = before);
      edits.follow(segs, ov);
      return self;
    },
    /** Open the saved draft again. */
    reload: () => { edits = new OutputEdits(); pending.clear(); return self; },
    reset: (key: string) => { ov = ov.map((v, i) => (segs[i].key === key ? undefined : v)); return self; },
    /** Select a passage and type over it one character at a time. An empty text deletes it. */
    over: (old: string, typed: string) => {
      const all = text();
      const at = all.indexOf(old);
      expect(at).toBeGreaterThanOrEqual(0);
      if (!typed) put(all.slice(0, at) + all.slice(at + old.length), at);
      for (let n = 1; n <= typed.length; n++) put(all.slice(0, at) + typed.slice(0, n) + all.slice(at + old.length), at + n);
      return self;
    },
    /** Remove a passage from its end, one character at a time. */
    backspace: (old: string) => {
      const all = text();
      const at = all.indexOf(old);
      for (let n = old.length - 1; n >= 0; n--) put(all.slice(0, at + n) + all.slice(at + old.length), at + n);
      return self;
    },
    insert: (at: number, typed: string) => {
      const all = text();
      for (let n = 1; n <= typed.length; n++) put(all.slice(0, at) + typed.slice(0, n) + all.slice(at), at + n);
      return self;
    },
  };
  return self;
}

const SRC = 'in ketab khub ast vali man raft';

describe('text that replaces several words is not learned for one', () => {
  it.each<[string, (s: ReturnType<typeof session>) => unknown]>([
    ['typed over the selection', (s) => s.over('خوب است', 'عالیه')],
    ['typed with a pause', (s) => s.over('خوب است', 'عا').pause().refresh().over('عا', 'عالیه')],
    ['typed after deleting both', (s) => { const at = s.text().indexOf('خوب'); s.over('خوب است', '').pause().insert(at, 'عالیه'); }],
    ['removed from the end', (s) => s.backspace('ب است').over('خو', 'عالیه')],
    ['first word deleted, second changed', (s) => s.over('خوب ', '').over('است', 'عالیه')],
    ['first word changed, second deleted', (s) => s.over('خوب', 'خوبه').over(' است', '')],
    ['first word changed, second removed from the end', (s) => s.over('خوب', 'عالیه').backspace(' است')],
    ['second word changed, first deleted', (s) => s.over('است', 'عالیه').over('خوب ', '')],
    ['edited again after a reload', (s) => s.over('خوب است', 'عالی').pause().reload().over('عالی', 'عالیه')],
    ['edited again after input changes', (s) => s.over('خوب است', 'عالی').pause()
      .input('un ketab khub ast vali man raft').input('un ketab khub ast vali man bud').over('عالی', 'عالیه')],
    ['removed and typed again', (s) => { const at = s.text().indexOf('خوب'); s.over('خوب است', 'عالی').pause().backspace('عالی').insert(at, 'عالیه'); }],
    ['changed later through the automatic spelling', (s) => s.over('خوب است', 'خوبه').pause().backspace('ه').insert(s.text().indexOf('خوب') + 3, 'ی')],
    ['typed over later through the automatic spelling', (s) => s.over('خوب است', 'عالیه').pause().over('عالیه', 'خوبه')],
    ['three words', (s) => s.over('خوب است ولی', 'عالیه')],
  ])('%s', (_, run) => {
    const s = session(SRC);
    run(s);
    expect(s.text()).toMatch(/عالیه|خوبه|خوبی/);
    expect(s.learned()).toEqual([]);
  });

  it.each([
    ['in sal 1400 bud', 'سال ۱۴۰۰', 'امسال'],
    ['in 12 nafar bud', '۱۲ نفر', 'گروه'],
    ['in ketab `abc` ast', 'کتاب abc', 'دفتر'],
    ['in ketab خوب ast', 'کتاب خوب', 'دفتر'],
  ])('with a number, literal or Persian text: %s', (src, old, typed) => {
    expect(session(src).over(old, typed).learned()).toEqual([]);
  });
});

describe('corrections of one word are still learned', () => {
  it('after the next or previous word was deleted', () => {
    expect(session(SRC).over('است ', '').pause().over('ولی', 'اما').learned()).toEqual(['vali=اما']);
    expect(session(SRC).over(' است', '').pause().over('خوب', 'عالی').learned()).toEqual(['khub=عالی']);
    expect(session(SRC).over(' است', '').pause().refresh().over('خوب', 'عالی').learned()).toEqual(['khub=عالی']);
    expect(session('in khub ast\nvali raft').over('این خوب است\n', '').pause().over('ولی', 'اما').learned()).toEqual(['vali=اما']);
  });

  it('after a deletion and a reload or changes in the input', () => {
    expect(session(SRC).over('است ', '').pause().reload().over('ولی', 'اما').learned()).toEqual(['vali=اما']);
    const s = session(SRC).over('است ', '').pause().input('un ketab khub ast vali man raft').input('un ketab khub ast vali man bud');
    expect(s.over('ولی', 'اما').learned()).toEqual(['vali=اما']);
  });

  it('when its neighbour was deleted and the word is removed and typed again', () => {
    const s = session(SRC);
    const at = s.text().indexOf('خوب');
    expect(s.over(' است', '').pause().backspace('خوب').insert(at, 'عالی').learned()).toEqual(['khub=عالی']);
  });

  it('when it is typed after the words were deleted one after the other', () => {
    const s = session(SRC);
    const at = s.text().indexOf('خوب');
    s.over(' است', '').pause().over('خوب', '').pause().insert(at, 'عالی');
    expect(s.learned()).toEqual(['khub=عالی']);
    expect(s.pause().over('عالی', 'قشنگ').learned()).toEqual(['khub=قشنگ']);
    // The text stands for the word deleted last, not for the first one.
    expect(session(SRC).over('خوب ', '').pause().over('است', '').pause().insert(at, 'بود').learned()).toEqual(['ast=بود']);
  });

  it('and the text always goes to a word, not to a deleted space or number', () => {
    const at = session(SRC).text().indexOf('خوب');
    const s = session(SRC).over('خوب', '').pause().over(' است', '').pause().insert(at, 'عالی');
    expect([s.changed(), s.learned()]).toEqual([['ast=عالی'], ['ast=عالی']]);
    const t = session(SRC).over('خوب', '').pause().over('است', '').pause().over('  ', ' ').pause().insert(at, 'عالی');
    expect([t.changed(), t.learned()]).toEqual([['ast=عالی'], ['ast=عالی']]);
    // It replaces the number as well and is not learned for the word.
    const n = session('in sal 1400 bud').over('سال ', '').pause().over('۱۴۰۰', '').pause().insert(at - 'کتاب '.length, 'امسال');
    expect([n.changed(), n.learned()]).toEqual([['sal=امسال'], []]);
  });

  it('when the space before the word was deleted and typed again', () => {
    const s = session(SRC);
    const at = s.text().indexOf(' است');
    s.over(' است', '').pause().insert(at, ' بود');
    expect([s.changed(), s.learned()]).toEqual([['ast=بود'], ['ast=بود']]);
  });

  it('but not when the same spelling also replaced several words before', () => {
    const s = session('in khub ast vali un ketab khub bud').over('خوب است', 'عالیه').pause().over('خوب', 'عالیه').pause();
    expect(s.leaveAndReturn().over('عالیه', 'قشنگ').learned()).toEqual([]);
  });

  it('when a correction returns with a deleted word', () => {
    const s = session(SRC).over('است ', '').pause().over('ولی', 'اما').pause();
    expect(s.leaveAndReturn().over('اما', 'لیکن').learned()).toEqual(['vali=لیکن']);
    const merged = session(SRC).over('خوب است', 'عالیه').pause();
    expect(merged.leaveAndReturn().over('عالیه', 'قشنگ').learned()).toEqual([]);
  });

  it('behind a replacement or after the replacement was reset', () => {
    expect(session(SRC).over('خوب است ', 'عالیه ').pause().over('ولی', 'اما').learned()).toEqual(['vali=اما']);
    expect(session(SRC).over('خوب است', 'عالیه').pause().reset('khub').over('خوب', 'عالی').learned()).toEqual(['khub=عالی']);
  });

  it('when a deletion went one letter too far', () => {
    const s = session(SRC).backspace('ب است').over('خو', 'خوب').pause().over('خوب', 'عالی');
    expect(s.learned()).toEqual(['khub=عالی']);
  });

  it('when only the space was deleted or the number of words stays the same', () => {
    expect(session(SRC).over('خوب است', 'خوباست').learned()).not.toContain('khub=خوباست');
    expect(session(SRC).over('خوب', 'عالی').over('است', 'بود').learned()).toEqual(['khub=عالی', 'ast=بود']);
  });
});

it('stays fast when a long text is typed over', () => {
  const s = session('in ketab khub ast vali man raft '.repeat(700).trim());
  const all = s.text();
  const start = performance.now();
  s.over(all, 'سلام');
  // Searching the borders for each of the 9,800 segments took several seconds.
  expect(performance.now() - start).toBeLessThan(1000);
  expect(s.learned()).toEqual([]);
}, 30_000);
