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
    split: (w: WordInContext) => shown(w) !== SPLIT && history.split(w, shown(w)!, SPLIT, () => store.learn(w.key, SPLIT, w)),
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
  expect(shown(words[1])).toBe(SPLIT);
  expect(store.lookup('daneshju')).toBe(JOINED);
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

it('forgets the state when the corrections changed', () => {
  const { store, history, split } = make(JOINED);
  split(words[0]);
  expect(history.join(words[0], 'دانش جوی', words)).toBeUndefined();
  store.learn('daneshju', 'دانشجوی');
  expect(history.join(words[0], SPLIT, words)).toBeUndefined();
});
