import { entryId, type CorrectionEntry, type CorrectionsStore } from '../storage/correctionsStore';

/** A word with its neighbours, as the store learns it. */
export interface WordInContext {
  key: string;
  prev?: string;
  next?: string;
  base?: string;
  /** Spelling in the text at the moment. */
  shown?: string;
}

/** An occurrence of the word that the user split or joined again. */
interface Place extends WordInContext {
  /** Spelling before the split, or undefined if the neighbours changed since. */
  value?: string;
  /** The split spelling, or undefined once joined. */
  split?: string;
  /** Index of the word in the current text, or undefined once it was removed. */
  at?: number;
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
  private words: readonly WordInContext[] = [];

  constructor(private readonly store: CorrectionsStore) {}

  clear(): void {
    this.states.clear();
  }

  private id(key: string): string {
    return `${key} ${JSON.stringify(this.store.entriesFor(key))}`;
  }

  /** Follow the split words through an edit. Call this with the words of the text after every change. */
  track(words: readonly WordInContext[]): void {
    const old = this.words;
    this.words = words.filter((w) => w.key);
    if (!this.states.size) return;
    const used = new Set([...this.states.values()].flatMap((s) => s.places.map((p) => p.at)));
    const moved = align(old, this.words, used);
    for (const state of this.states.values()) {
      state.places = state.places.map((p) => ({ ...p, at: p.at === undefined ? undefined : moved.get(p.at) }));
      // A word that was retyped in the same place is found again.
      for (const p of state.places) {
        if (p.at !== undefined) continue;
        const at = this.words.findIndex((w) => w.key === p.key && sameContext(w, p));
        if (at >= 0 && !state.places.some((o) => o.at === at)) p.at = at;
      }
    }
  }

  /** Run a change that learns the split spelling, and remember how to take it back. */
  split(word: WordInContext, value: string, split: string, words: readonly WordInContext[], learn: () => void): void {
    this.track(words);
    const { entries, places } = this.states.get(this.id(word.key)) ?? { entries: this.store.entriesFor(word.key), places: [] };
    learn();
    this.states.set(this.id(word.key), {
      entries,
      places: [...this.locate(places).filter((p) => !sameContext(p, word)), ...this.places({ ...word, value, split })],
    });
  }

  /** Find the spelling to join a split word with, and how to save it. */
  join(word: WordInContext, split: string, words: readonly WordInContext[]): { value?: string; save: () => void } | undefined {
    const { key } = word;
    this.track(words);
    const state = this.states.get(this.id(key));
    if (!state) return undefined;
    const places = this.locate(state.places);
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
        const rest: Place[] = [...places.filter((p) => !sameContext(p, word)), ...this.places({ ...word, value })];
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

  /** One place for every occurrence with these neighbours, because they share the correction. */
  private places(place: Omit<Place, 'at'>): Place[] {
    const found = this.words.flatMap((w, at) => (w.key === place.key && sameContext(w, place) ? [{ ...place, at }] : []));
    return found.length ? found : [place];
  }

  /** Give places their current neighbours. Places removed from the text keep their old ones. */
  private locate(places: readonly Place[]): Place[] {
    return places.map((p) => {
      const word = p.at === undefined ? undefined : this.words[p.at];
      if (!word || sameContext(word, p)) return p;
      // The split is gone from the text, so it only stays learned for its old neighbours.
      if (p.split && word.shown !== undefined && word.shown !== p.split) return p;
      return { ...p, prev: word.prev, next: word.next, base: word.base, value: undefined };
    });
  }
}

/** Map the indices of words before an edit to those after it. Only the used ones are searched for in rewritten text. */
function align(old: readonly WordInContext[], now: readonly WordInContext[], used: ReadonlySet<number | undefined>): Map<number, number> {
  const moved = new Map<number, number>();
  let [start, oldEnd, nowEnd] = [0, old.length, now.length];
  const trim = (equal: (a: WordInContext, b: WordInContext) => boolean) => {
    while (start < oldEnd && start < nowEnd && equal(old[start], now[start])) moved.set(start, start++);
    while (oldEnd > start && nowEnd > start && equal(old[oldEnd - 1], now[nowEnd - 1])) moved.set(--oldEnd, --nowEnd);
  };
  const sameKey = (a: WordInContext, b: WordInContext) => a.key === b.key;
  // Unchanged text around the edit comes first, then the words whose neighbours were edited.
  trim((a, b) => sameKey(a, b) && sameContext(a, b));
  trim(sameKey);
  // Longer rewritten text: a place needs the same neighbours, or one that no other word shares.
  const rewritten = [...used].filter((i) => i !== undefined && i >= start && i < oldEnd) as number[];
  const taken = new Set<number>();
  const find = (matches: (a: WordInContext, b: WordInContext) => boolean, unique: boolean) => {
    for (const i of rewritten) {
      if (moved.has(i)) continue;
      const found: number[] = [];
      for (let k = start; k < nowEnd; k++) if (!taken.has(k) && sameKey(old[i], now[k]) && matches(old[i], now[k])) found.push(k);
      if (!found.length || (unique && (found.length > 1 ||
        old.some((o, k) => k !== i && k >= start && k < oldEnd && !moved.has(k) && sameKey(o, old[i]) && matches(o, now[found[0]]))))) continue;
      moved.set(i, found[0]);
      taken.add(found[0]);
    }
  };
  find(sameContext, false);
  find(sharesNeighbour, true);
  return moved;
}
