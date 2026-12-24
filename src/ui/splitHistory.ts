import { entryId, type CorrectionEntry, type CorrectionsStore } from '../storage/correctionsStore';

/** A word with its neighbours, as the store learns it. */
export interface WordInContext {
  key: string;
  prev?: string;
  next?: string;
  base?: string;
}

/** An occurrence of the word that the user split or joined again. */
interface Place extends WordInContext {
  /** Spelling before the split, or undefined if the neighbours changed since. */
  value?: string;
  /** The split spelling, or undefined once joined. */
  split?: string;
  /** Position among the occurrences of the word, to find it after its neighbours changed. */
  nth: number;
  total: number;
}

/** Corrections of a key before its first split, and the places changed since. */
interface State {
  entries: CorrectionEntry[];
  places: Place[];
}

const sameContext = (a: WordInContext, b: WordInContext) => a.prev === b.prev && a.next === b.next;
const sharesNeighbour = (a: WordInContext, b: WordInContext) =>
  (!!a.prev && a.prev === b.prev) || (!!a.next && a.next === b.next);

/**
 * Remembers split words, so joining one restores its corrections and keeps the other splits.
 * States belong to the exact corrections they led to. Undo therefore returns to the matching
 * state, and any other change to the corrections makes them unavailable.
 */
export class SplitHistory {
  private states = new Map<string, State>();

  constructor(private readonly store: CorrectionsStore) {}

  clear(): void {
    this.states.clear();
  }

  private id(key: string): string {
    return `${key} ${JSON.stringify(this.store.entriesFor(key))}`;
  }

  /** Run a change that learns the split spelling, and remember how to take it back. */
  split(word: WordInContext, value: string, split: string, words: readonly WordInContext[], learn: () => void): void {
    const same = words.filter((w) => w.key === word.key);
    const { entries, places } = this.states.get(this.id(word.key)) ?? { entries: this.store.entriesFor(word.key), places: [] };
    learn();
    this.states.set(this.id(word.key), {
      entries,
      places: [...locate(places, same).filter((p) => !sameContext(p, word)), { ...word, ...position(word, same), value, split }],
    });
  }

  /** Find the spelling to join a split word with, and how to save it. */
  join(word: WordInContext, split: string, words: readonly WordInContext[]): { value?: string; save: () => void } | undefined {
    const { key } = word;
    const state = this.states.get(this.id(key));
    if (!state) return undefined;
    const same = words.filter((w) => w.key === key);
    const places = locate(state.places, same);
    const own = places.find((p) => sameContext(p, word) && p.split);
    // Without a split of its own, the word took over the spelling of the others.
    if (own ? own.split !== split : !places.some((p) => p.split === split)) return undefined;
    const saved = new Map(state.entries.map((e) => [entryId(e.key, e.prev, e.next), e]));
    const before = (w: WordInContext) => this.store.lookup(key, w.prev, w.next, false, saved);
    const value = own?.value ?? before(word);
    if (value && /\s/.test(value)) return undefined;
    return {
      value,
      save: () => {
        this.store.restoreKey(key, state.entries);
        const rest: Place[] = [...places.filter((p) => !sameContext(p, word)), { ...word, ...position(word, same), value }];
        const splits = rest.filter((p) => p.split);
        if (!splits.length) return;
        for (const p of splits) this.store.learn(key, p.split!, p);
        // The remaining splits can be general, so keep the joined words as they were, and only there.
        for (const p of rest) {
          const spelling = p.value ?? before(p) ?? p.base;
          if (p.split || !spelling || this.store.lookup(key, p.prev, p.next) === before(p)) continue;
          if (p.prev || p.next) this.store.pin(key, spelling, p);
          else this.store.learn(key, spelling, p);
        }
        this.states.set(this.id(key), { entries: state.entries, places: rest });
      },
    };
  }
}

function position(word: WordInContext, same: readonly WordInContext[]): { nth: number; total: number } {
  return { nth: same.findIndex((w) => sameContext(w, word)), total: same.length };
}

/** Move places whose neighbours changed to the current ones. Places that cannot be found stay as they are. */
function locate(places: readonly Place[], same: readonly WordInContext[]): Place[] {
  const moved = new Map<Place, WordInContext>();
  const gone = () => places.filter((p) => !moved.has(p) && !same.some((w) => sameContext(w, p)));
  const free = () => same.filter((w, i) => ![...places, ...moved.values()].some((p) => sameContext(p, w)) &&
    same.findIndex((o) => sameContext(o, w)) === i);
  // Editing neighbours keeps the order of the occurrences, so position and one neighbour identify a place best.
  const byPosition = (accept: (p: Place, w: WordInContext) => boolean) => {
    for (const p of gone()) {
      const word = p.total === same.length ? same[p.nth] : undefined;
      if (word && free().includes(word) && accept(p, word)) moved.set(p, word);
    }
  };
  byPosition(sharesNeighbour);
  for (const p of gone()) {
    const near = free().filter((w) => sharesNeighbour(p, w));
    if (near.length === 1 && gone().filter((o) => sharesNeighbour(o, near[0])).length === 1) moved.set(p, near[0]);
  }
  byPosition(() => true);
  const [lost, left] = [gone(), free()];
  if (lost.length === 1 && left.length === 1) moved.set(lost[0], left[0]);
  return places.map((p) => {
    const word = moved.get(p);
    return word ? { ...p, ...word, ...position(word, same), value: undefined } : p;
  });
}
