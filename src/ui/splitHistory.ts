import { entryId, type CorrectionEntry, type CorrectionsStore } from '../storage/correctionsStore';

/** A word with its neighbours, as the store learns it. */
export interface WordInContext {
  key: string;
  prev?: string;
  next?: string;
  base?: string;
}

interface Split extends WordInContext {
  /** Spelling before the split. */
  value: string;
  split: string;
}

/** Corrections of a key before its first split, and the splits made since. */
interface State {
  entries: CorrectionEntry[];
  splits: Split[];
  /** Words joined again, with their spelling, while other splits remain. */
  joined: (WordInContext & { value?: string })[];
}

const sameContext = (a: WordInContext, b: WordInContext) => a.prev === b.prev && a.next === b.next;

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
  split(word: WordInContext, value: string, split: string, learn: () => void): void {
    const { entries, splits, joined } = this.states.get(this.id(word.key)) ?? { entries: this.store.entriesFor(word.key), splits: [], joined: [] };
    learn();
    this.states.set(this.id(word.key), {
      entries,
      splits: [...splits.filter((s) => !sameContext(s, word)), { ...word, value, split }],
      joined: joined.filter((j) => !sameContext(j, word)),
    });
  }

  /**
   * Find the spelling to join a split word with, and how to save it. Words of the text tell
   * which splits have lost their context because a neighbour changed.
   */
  join(word: WordInContext, split: string, words: readonly WordInContext[]): { value?: string; save: () => void } | undefined {
    const { key } = word;
    const state = this.states.get(this.id(key));
    if (!state) return undefined;
    const own = state.splits.find((s) => sameContext(s, word));
    const target = own ?? this.moved(state.splits, word, words);
    // Without a split of its own, the word took over the spelling of the others.
    if (target ? target.split !== split : !state.splits.some((s) => s.split === split)) return undefined;
    const saved = new Map(state.entries.map((e) => [entryId(e.key, e.prev, e.next), e]));
    const before = (w: WordInContext) => this.store.lookup(key, w.prev, w.next, false, saved);
    const value = own ? own.value : before(word);
    if (value && /\s/.test(value)) return undefined;
    return {
      value,
      save: () => {
        this.store.restoreKey(key, state.entries);
        const splits = state.splits.filter((s) => s !== target);
        const joined = splits.length ? [...state.joined.filter((j) => !sameContext(j, word)), { ...word, value }] : [];
        for (const s of splits) this.store.learn(key, s.split, s);
        // The remaining splits can become general, so keep the joined words as they were.
        for (const j of joined) {
          const spelling = j.value ?? j.base;
          if (spelling && this.store.lookup(key, j.prev, j.next) !== before(j)) this.store.learn(key, spelling, j);
        }
        if (splits.length) this.states.set(this.id(key), { entries: state.entries, splits, joined });
      },
    };
  }

  /** The split whose neighbours changed to those of this word, unless several fit. */
  private moved(splits: Split[], word: WordInContext, words: readonly WordInContext[]): Split | undefined {
    const gone = splits.filter((s) => !words.some((w) => w.key === word.key && sameContext(w, s)));
    if (gone.length < 2) return gone[0];
    const near = gone.filter((s) => (s.prev && s.prev === word.prev) || (s.next && s.next === word.next));
    return near.length === 1 ? near[0] : undefined;
  }
}
