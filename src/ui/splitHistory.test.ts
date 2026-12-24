import { expect, it } from 'vitest';
import { CorrectionsStore } from '../storage/correctionsStore';
import { SplitHistory, type WordInContext } from './splitHistory';

const JOINED = 'دانش\u200cجو';
const SPLIT = 'دانش جو';
const word = (prev?: string, next?: string): WordInContext => ({ key: 'daneshju', prev, next, base: 'دانشجو' });

function make(learned?: string) {
  const kv = new Map<string, string>();
  let now = 1;
  const store = new CorrectionsStore(
    { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => { kv.set(k, v); }, removeItem: (k) => { kv.delete(k); } },
    undefined, () => ++now,
  );
  if (learned) store.learn('daneshju', learned);
  const history = new SplitHistory(store);
  const shown = (w: WordInContext) => store.lookup(w.key, w.prev, w.next) ?? w.base;
  return {
    store, history, shown,
    // A word that already took over the split spelling has no split button.
    split: (w: WordInContext, text = words) => shown(w) !== SPLIT && history.split(w, shown(w)!, SPLIT, text, () => store.learn(w.key, SPLIT, w)),
  };
}

const words = [word('in', 'khub'), word('man'), word('un', 'ast')];
const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

it.each([undefined, JOINED])('joins three splits in any order (saved: %s)', (learned) => {
  for (const order of orders) {
    const { store, history, shown, split } = make(learned);
    const before = store.entriesFor('daneshju');
    const own = words.filter((w) => split(w) !== false);
    expect(own).toHaveLength(2); // The third word takes over the learned split.
    expect(shown(words[2])).toBe(SPLIT);
    order.forEach((n, i) => {
      if (shown(words[n]) === SPLIT) history.join(words[n], SPLIT, words)!.save();
      const joined = order.slice(0, i + 1);
      words.forEach((w, k) => {
        const label = `order ${order}, step ${i}, word ${k}`;
        if (joined.includes(k)) expect(shown(w), label).toBe(learned ?? w.base);
        else if (own.includes(w)) expect(shown(w), label).toBe(SPLIT);
      });
    });
    expect(store.entriesFor('daneshju')).toEqual(before);
  }
});

it('finds a split by the neighbour it kept', () => {
  const { store, history, shown, split } = make(JOINED);
  split(words[0]);
  split(words[1]);
  const moved = [word('un', 'khub'), word('un')];
  const found = history.join(moved[0], SPLIT, moved)!;
  expect(found.value).toBe(JOINED);
  found.save();
  expect(shown(moved[0])).toBe(JOINED);
  expect(shown(moved[1])).toBe(SPLIT);
  expect(store.lookup('daneshju')).toBe(JOINED);
});

it('leaves the split of another place alone when its neighbour changed', () => {
  const { history, shown, split } = make(JOINED);
  const first = word('un', 'shod');
  const original = [first, words[0], words[1]];
  split(words[0], original);
  split(words[1], original);
  const text = [first, word('az', 'khub'), words[1]];
  expect(shown(first)).toBe(SPLIT);
  history.join(first, SPLIT, text)!.save();
  expect(text.map(shown)).toEqual([JOINED, SPLIT, SPLIT]);
  history.join(text[1], SPLIT, text)!.save();
  expect(text.map(shown)).toEqual([JOINED, JOINED, SPLIT]);
});

it.each([undefined, JOINED])('keeps the split of a word on its own line (saved: %s)', (learned) => {
  const { store, history, shown, split } = make(learned);
  const before = store.entriesFor('daneshju');
  const text = [word(), word('man')];
  split(text[0]);
  expect(shown(text[1])).toBe(SPLIT);
  history.join(text[1], SPLIT, text)!.save();
  expect(text.map(shown)).toEqual([SPLIT, learned ?? 'دانشجو']);
  history.join(text[0], SPLIT, text)!.save();
  expect(store.entriesFor('daneshju')).toEqual(before);
});

it('finds the only split after both neighbours changed', () => {
  const { store, history, split } = make(JOINED);
  const before = store.entriesFor('daneshju');
  split(words[0]);
  const text = [word('az', 'bud')];
  history.join(text[0], SPLIT, text)!.save();
  expect(store.entriesFor('daneshju')).toEqual(before);
});

it('keeps every split when the changed neighbours are ambiguous', () => {
  const { store, history, shown, split } = make(JOINED);
  split(words[0]);
  split(words[1]);
  const moved = [word('un', 'ast')];
  history.join(moved[0], SPLIT, moved)!.save();
  expect(shown(moved[0])).toBe(JOINED);
  expect(shown(words[0])).toBe(SPLIT);
  expect(shown(words[1])).toBe(SPLIT);
  expect(store.entriesFor('daneshju').length).toBeGreaterThan(1);
});

it('uses the correction for the new neighbours after a split moved', () => {
  const { store, history, shown, split } = make('دانشجوی');
  store.learn('daneshju', JOINED, { prev: 'in' });
  const text = [word('in'), word('man', 'hast')];
  split(text[0], text);
  const edited = [word('az'), text[1]];
  split(text[1], edited);
  const found = history.join(edited[0], SPLIT, edited)!;
  expect(found.value).toBe('دانشجوی');
  found.save();
  expect(edited.map(shown)).toEqual(['دانشجوی', SPLIT]);
});

it('moves splits to their new neighbours when another word is joined', () => {
  for (const learned of [undefined, JOINED]) {
    const { store, history, shown, split } = make(learned);
    const before = store.entriesFor('daneshju');
    const text = [word('in', 'khub'), word('man', 'hast'), word('ke')];
    split(text[0], text);
    split(text[1], text);
    const edited = [word('un', 'bud'), word('to', 'shod'), word('ke')];
    history.join(edited[0], SPLIT, edited)!.save();
    expect(edited.map(shown).slice(0, 2)).toEqual([learned ?? 'دانشجو', SPLIT]);
    // The joined word moves too.
    const again = [word('az', 'bud'), word('to', 'shod'), word('ke')];
    history.join(again[1], SPLIT, again)!.save();
    expect(store.entriesFor('daneshju')).toEqual(before);
  }
});

it('keeps the twin of a split word whose neighbour changed', () => {
  const { store, history, shown, split } = make(JOINED);
  const before = store.entriesFor('daneshju');
  split(words[0], [words[0], words[0]]);
  const text = [word('ba', 'khub'), words[0]];
  history.join(text[0], SPLIT, text)!.save();
  expect(text.map(shown)).toEqual([JOINED, SPLIT]);
  history.join(text[1], SPLIT, text)!.save();
  expect(store.entriesFor('daneshju')).toEqual(before);
});

it('leaves a split behind that the word no longer shows', () => {
  const { store, history, split } = make(JOINED);
  split(words[0]);
  split(words[1]);
  const text = [{ ...word('az', 'bud'), shown: JOINED }, { ...words[1], shown: SPLIT }];
  history.join(text[1], SPLIT, text)!.save();
  expect(store.entriesFor('daneshju').some((e) => e.prev === 'az')).toBe(false);
  expect(store.lookup('daneshju', 'in', 'khub')).toBe(SPLIT);
});

it('forgets the state when the corrections changed', () => {
  const { store, history, split } = make(JOINED);
  split(words[0]);
  expect(history.join(words[0], 'دانش جوی', words)).toBeUndefined();
  store.learn('daneshju', 'دانشجوی');
  expect(history.join(words[0], SPLIT, words)).toBeUndefined();
});
