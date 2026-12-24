/**
 * Persistent storage for learned corrections.
 *
 *   canonical key                 → Persian word (global)
 *   previous ␟ key                → Persian word (previous word)
 *   key ␞ next                    → Persian word (following word)
 *   previous ␟ key ␞ next         → Persian word (both neighbors)
 *
 * Lookup checks both neighbors, then the previous word, then the following word,
 * then the global entry. Store a global entry for a correction learned in isolation,
 * a stem, or the same reading learned in a second context. A correction for bade saba
 * should preserve the reading of bade nahar.
 *
 * A global entry marked as a stem can apply to longer words that share its prefix
 * (tarah → طراح ⇒ tarahi → طراحی). Middle and end flags extend it to other positions
 * (pur → پور ⇒ hatamipur → حاتمی‌پور).
 *
 * The engine can read corrections synchronously. React observes changes through
 * subscribe and getVersion.
 */
import { isArticleReading, normalizePersian } from '../engine/orthography';
import { MIN_PART, type PartJoin, type WordPart } from '../engine/wordParts';
import type { KeyValueStore } from './kv';

export interface CorrectionEntry {
  key: string;
  prev?: string;
  /** Following word, alone or with prev. */
  next?: string;
  value: string;
  updatedAt: number;
  hits: number;
  /** Apply to longer words sharing the prefix. Available for global entries. */
  stem?: boolean;
  /** Apply inside or at the end of longer words. Available for global entries. */
  middle?: boolean;
  end?: boolean;
  /** The spelling only applies inside longer words, not to the word itself. */
  partOnly?: boolean;
  /** How a middle or end part joins the text before it. */
  join?: PartJoin;
  /** Canonical keys of longer words that keep their own spelling. */
  except?: string[];
}

/** Settings of a word part. The start position is the stem flag of an entry. */
export interface PartOptions {
  start?: boolean;
  middle?: boolean;
  end?: boolean;
  partOnly?: boolean;
  join?: PartJoin;
  except?: readonly string[];
}

/** Where a correction applies: with these neighbours, everywhere, or also inside longer words. */
export type Scope = 'here' | 'always' | 'part';

const JOINS: readonly PartJoin[] = ['none', 'zwnj', 'space'];

/** Keep only valid part settings, for global entries. */
function partFields(o: PartOptions, key: string, value: string): Pick<CorrectionEntry, 'stem' | 'middle' | 'end' | 'partOnly' | 'join' | 'except'> {
  const single = !/\s/.test(value);
  const middle = single && o.middle === true && key.length >= MIN_PART.middle;
  const end = single && o.end === true && key.length >= MIN_PART.end;
  const except = Array.isArray(o.except) ? [...new Set(o.except.filter((k) => typeof k === 'string' && k))] : [];
  return {
    ...(o.start === true ? { stem: true } : {}),
    ...(middle ? { middle } : {}),
    ...(end ? { end } : {}),
    // A start part also defines the word itself.
    ...((middle || end) && o.partOnly === true && o.start !== true ? { partOnly: true } : {}),
    ...((middle || end) && o.join && JOINS.includes(o.join) ? { join: o.join } : {}),
    ...(except.length && (o.start === true || middle || end) ? { except } : {}),
  };
}

export interface CorrectionsExport {
  format: 'pinglish-corrections';
  version: 1;
  exportedAt: string;
  entries: CorrectionEntry[];
}

const SEP = '␟';
const NEXT_SEP = '␞';
export const CORRECTIONS_STORAGE_KEY = 'pinglish.corrections.v1';

/** Storage ID for an entry with optional preceding and following context. */
export const entryId = (key: string, prev?: string, next?: string) =>
  `${prev ? prev + SEP : ''}${key}${next ? NEXT_SEP + next : ''}`;

export interface LearnOptions {
  prev?: string;
  next?: string;
  base?: string;
  stem?: boolean;
}

export class CorrectionsStore {
  private entries = new Map<string, CorrectionEntry>();
  private listeners = new Set<() => void>();
  private version = 0;
  private stemCache: ReadonlyMap<string, string> | null = null;
  private partCache: ReadonlyMap<string, WordPart> | null = null;

  constructor(
    private kv: KeyValueStore,
    private storageKey = CORRECTIONS_STORAGE_KEY,
    private now: () => number = Date.now,
  ) {
    this.load();
  }

  // Reading

  /** Set attached for a single source word: dafeye never takes the article learned for dafe ye. */
  lookup = (key: string, prev?: string, next?: string, attached = false, entries: ReadonlyMap<string, CorrectionEntry> = this.entries): string | undefined => {
    const ids = [
      ...(prev && next ? [entryId(key, prev, next)] : []),
      ...(prev ? [entryId(key, prev)] : []),
      ...(next ? [entryId(key, undefined, next)] : []),
      key,
    ];
    for (const id of ids) {
      const e = entries.get(id);
      // An article depends on the following word, so ignore older entries saved without one.
      if (e && !e.partOnly && !(isArticleReading(key, e.value) && (attached || !e.next))) return e.value;
    }
    return undefined;
  };

  /** Corrections marked as stems, keyed by canonical Pinglish spelling. */
  stems = (): ReadonlyMap<string, string> => {
    if (!this.stemCache) {
      const m = new Map<string, string>();
      for (const e of this.entries.values()) if (e.stem && !e.prev && !e.next) m.set(e.key, e.value);
      this.stemCache = m;
    }
    return this.stemCache;
  };

  /** Word parts with their positions, keyed by canonical Pinglish spelling. */
  parts = (): ReadonlyMap<string, WordPart> => {
    if (!this.partCache) {
      const m = new Map<string, WordPart>();
      for (const e of this.entries.values()) {
        if (e.prev || e.next || !(e.stem || e.middle || e.end)) continue;
        m.set(e.key, {
          fa: e.value, start: e.stem === true, middle: e.middle === true, end: e.end === true,
          ...(e.join ? { join: e.join } : {}), ...(e.except ? { except: new Set(e.except) } : {}),
        });
      }
      this.partCache = m;
    }
    return this.partCache;
  };

  isStem(key: string): boolean {
    return this.entries.get(key)?.stem === true;
  }

  list(): CorrectionEntry[] {
    return [...this.entries.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get size(): number {
    return this.entries.size;
  }

  // Writing

  /**
   * Learn a correction. Restoring the computed output removes the correction for
   * the key and context. An explicit stem correction must still be stored.
   * Set stem to true or false to change the flag. Undefined preserves the flag.
   */
  learn(key: string, value: string, opts: LearnOptions = {}): void {
    const v = normalizePersian(value).trim();
    if (!key || !v) return;
    const contexts: Pick<CorrectionEntry, 'prev' | 'next'>[] = [
      ...(opts.prev && opts.next ? [{ prev: opts.prev, next: opts.next }] : []),
      ...(opts.prev ? [{ prev: opts.prev }] : []),
      ...(opts.next ? [{ next: opts.next }] : []),
    ];
    const ctxIds = contexts.map((c) => entryId(key, c.prev, c.next));
    // An explicit stem can be stored globally. An ordinary update preserves the
    // existing stem flag (tarah → طراح).
    // A spelling with a space cannot be part of a longer word.
    const spaced = /\s/.test(v);
    const explicitStem = opts.stem === true && !spaced;
    const saved = this.entries.get(key);
    const keepStem = !spaced && (opts.stem ?? saved?.stem === true);
    const keepsPart = spaced && !!(saved?.stem || saved?.middle || saved?.end) && !!(opts.prev || opts.next);
    const isBase = opts.base !== undefined && v === normalizePersian(opts.base) && !explicitStem;
    if (isBase && opts.next && isArticleReading(key, v)) {
      // Returning to a computed article concerns this following word only. Store it if another
      // correction for the key would still win here.
      let changed = false;
      for (const c of contexts) if (c.next) changed = this.entries.delete(entryId(key, c.prev, c.next)) || changed;
      if (this.lookup(key, opts.prev, opts.next) === undefined) {
        if (changed) this.commit();
        return;
      }
    } else if (isBase) {
      let changed = false;
      // Reverting a contextual correction preserves any existing global stem.
      const global = this.entries.get(key);
      const isPart = !keepStem && (global?.middle || global?.end);
      const ids = keepStem || isPart ? ctxIds : [key, ...ctxIds];
      for (const id of ids) changed = this.entries.delete(id) || changed;
      if (isPart && this.lookup(key, opts.prev, opts.next) !== undefined && this.lookup(key, opts.prev, opts.next) !== v) {
        // Keep the part for longer words, but let the word itself use the computed spelling.
        this.entries.set(key, { ...global!, partOnly: true, updatedAt: this.now() });
        changed = true;
      }
      if (changed) this.commit();
      return;
    }
    const writes: { id: string; ctx: Pick<CorrectionEntry, 'prev' | 'next'> }[] = contexts.map((ctx, i) => ({
      id: ctxIds[i],
      ctx,
    }));
    // Whether ye is an article depends on the word after it (ye dafe ye nafar, but ye dafe ye
    // digar), so store either choice only together with that word.
    const byNext = isArticleReading(key, v) || (!!opts.next && isArticleReading(key, opts.base ?? ''));
    let changed = false;
    if (byNext) {
      const replaced = opts.prev && opts.next ? this.entries.get(entryId(key, opts.prev, opts.next))?.value : undefined;
      for (let i = writes.length - 1; i >= 0; i--) {
        if (writes[i].ctx.next) continue;
        const { id } = writes[i];
        // Drop the previous-word copy of the reading that this correction replaces.
        if (replaced !== undefined && replaced !== v && this.entries.get(id)?.value === replaced) changed = this.entries.delete(id);
        writes.splice(i, 1);
      }
    }
    // In a sentence, leave a saved word part to the longer words.
    if (!byNext && !keepsPart && this.globalIsSafe(key, v, opts, explicitStem)) writes.push({ id: key, ctx: {} });
    for (const { id, ctx } of writes) {
      const old = this.entries.get(id);
      const stem = id === key && keepStem;
      if (old?.value === v && (old.stem === true) === stem && !old.partOnly) continue;
      this.entries.set(id, {
        key,
        ...ctx,
        value: v,
        updatedAt: this.now(),
        hits: (old?.hits ?? 0) + (old?.value === v ? 0 : 1),
        ...(id === key ? partFields({ ...old, start: stem, partOnly: false }, key, v) : {}),
      });
      changed = true;
    }
    if (changed) this.commit();
  }

  /**
   * A correction can become global when learned without context, marked as a stem,
   * or learned with a different following word. The same pair in "in paye man"
   * and "hamin paye man" counts once. A previous-only entry counts when there is
   * no two-sided entry with the same previous word and the current following word.
   * Contextual readings take precedence over a distinct global value.
   */
  private globalIsSafe(key: string, v: string, opts: LearnOptions, explicitStem: boolean): boolean {
    if ((!opts.prev && !opts.next) || explicitStem) return true;
    for (const e of this.entries.values()) {
      if (e.key !== key || e.value !== v || (!e.prev && !e.next)) continue;
      if (e.next) {
        if (e.next !== opts.next) return true;
        continue;
      }
      // Previous-word context only.
      if (e.prev === opts.prev) continue;
      if (opts.next && this.entries.has(entryId(key, e.prev, opts.next))) continue;
      return true;
    }
    return false;
  }

  /**
   * Toggle the stem flag on a global entry. Enabling it with a value can also
   * create a missing entry.
   */
  setStem(key: string, on: boolean, value?: string): void {
    const old = this.entries.get(key);
    if (!old) {
      if (on && value) this.learn(key, value, { stem: true });
      return;
    }
    if ((old.stem === true) === on) return;
    const next: CorrectionEntry = { ...old, updatedAt: this.now() };
    if (on) {
      next.stem = true;
      if (next.partOnly && value) next.value = normalizePersian(value);
      delete next.partOnly;
    }
    else delete next.stem;
    this.entries.set(key, next);
    this.commit();
  }

  /** Save a spelling for exactly the chosen scope, replacing what applied to this context. */
  setScope(key: string, value: string, scope: Scope, ctx: { prev?: string; next?: string } = {}, part: PartOptions = {}): void {
    const v = normalizePersian(value).trim();
    const { prev, next } = ctx;
    const here = scope === 'here';
    if (!key || !v || (here && !prev && !next) || (scope === 'part' && /\s/.test(v))) return;
    const ids = [entryId(key, prev, next), entryId(key, prev), entryId(key, undefined, next)];
    const old = this.entries.get(here ? ids[0] : key);
    for (const id of ids) if (id !== key) this.entries.delete(id);
    if (here) {
      const global = this.entries.get(key);
      // Narrow the same spelling to this context, but leave a different general one alone.
      if (global?.value === v) {
        if (global.middle || global.end) {
          const { stem: _stem, ...rest } = global;
          this.entries.set(key, { ...rest, partOnly: true });
        } else this.entries.delete(key);
      }
    }
    this.entries.set(here ? ids[0] : key, {
      key, ...(here && prev ? { prev } : {}), ...(here && next ? { next } : {}), value: v, updatedAt: this.now(),
      hits: (old?.hits ?? 0) + (old?.value === v ? 0 : 1), ...(scope === 'part' ? partFields(part, key, v) : {}),
    });
    this.commit();
  }

  /**
   * Save a word part: a global correction that also applies at the chosen positions of longer
   * words. With no position left, the entry stays an ordinary global correction.
   */
  setPart(key: string, value: string, options: PartOptions): void {
    const v = normalizePersian(value).trim();
    if (!key || !v || /\s/.test(v)) return;
    const old = this.entries.get(key);
    this.entries.set(key, { key, value: v, updatedAt: this.now(), hits: (old?.hits ?? 0) + (old?.value === v ? 0 : 1), ...partFields(options, key, v) });
    this.commit();
  }

  /** Change only the spelling of a saved entry. */
  setValue(id: string, value: string): void {
    const old = this.entries.get(id);
    const v = normalizePersian(value).trim();
    if (!old || !v || old.value === v) return;
    this.entries.set(id, { ...old, value: v, updatedAt: this.now() });
    this.commit();
  }

  remove(id: string): void {
    if (this.entries.delete(id)) this.commit();
  }

  /** Save a spelling for exactly these neighbours, without changing any other entry. */
  pin(key: string, value: string, { prev, next }: { prev?: string; next?: string }): void {
    const v = normalizePersian(value).trim();
    if (!key || !v || (!prev && !next)) return;
    const id = entryId(key, prev, next);
    const old = this.entries.get(id);
    this.entries.set(id, { key, ...(prev ? { prev } : {}), ...(next ? { next } : {}), value: v, updatedAt: this.now(), hits: (old?.hits ?? 0) + 1 });
    this.commit();
  }

  /** All entries of a key, to restore them with restoreKey. */
  entriesFor(key: string): CorrectionEntry[] {
    return [...this.entries.values()].filter((e) => e.key === key);
  }

  /** Undo later changes to a key by putting back exactly these entries. */
  restoreKey(key: string, entries: readonly CorrectionEntry[]): void {
    for (const [id, e] of this.entries) if (e.key === key) this.entries.delete(id);
    for (const e of entries) this.entries.set(entryId(e.key, e.prev, e.next), e);
    this.commit();
  }

  /**
   * Forget the corrections that apply here. Entries for this context go first, so other
   * sentences and a word part keep theirs. The global entry follows if there is none, or if it
   * would give the same spelling again and is not a word part.
   * @returns What was removed, if anything.
   */
  forget(key: string, prev?: string, next?: string): 'context' | 'global' | undefined {
    const ids = [entryId(key, prev, next), entryId(key, prev), entryId(key, undefined, next)].filter((id) => id !== key);
    const before = this.lookup(key, prev, next);
    const context = ids.map((id) => this.entries.delete(id)).some(Boolean);
    const global = this.entries.get(key);
    const repeats = global?.value === before && !global?.stem && !global?.middle && !global?.end;
    const removed = (!context || repeats) && this.entries.delete(key);
    if (!context && !removed) return undefined;
    this.commit();
    return removed ? 'global' : 'context';
  }

  /** Remove a key's global and contextual entries. */
  removeKey(key: string): void {
    let changed = false;
    for (const [id, e] of this.entries) {
      if (e.key === key) {
        this.entries.delete(id);
        changed = true;
      }
    }
    if (changed) this.commit();
  }

  clear(): void {
    if (!this.entries.size) return;
    this.entries.clear();
    this.commit();
  }

  // --- Export / Import ---------------------------------------------------

  exportJSON(): string {
    const data: CorrectionsExport = {
      format: 'pinglish-corrections',
      version: 1,
      exportedAt: new Date(this.now()).toISOString(),
      entries: this.list(),
    };
    return JSON.stringify(data, null, 2);
  }

  /**
   * Import corrections from an export or a plain object such as { "pinglish": "فارسی" }.
   * The newest entry wins in a conflict.
   * @returns Number of imported entries.
   */
  importJSON(json: string, mode: 'merge' | 'replace' = 'merge'): number {
    const data: unknown = JSON.parse(json);
    const incoming: CorrectionEntry[] = [];
    const t = this.now();
    if (data && typeof data === 'object' && Array.isArray((data as CorrectionsExport).entries)) {
      for (const e of (data as CorrectionsExport).entries) {
        if (typeof e?.key === 'string' && typeof e?.value === 'string' && e.key && e.value.trim()) {
          incoming.push({
            key: e.key,
            ...(typeof e.prev === 'string' && e.prev ? { prev: e.prev } : {}),
            ...(typeof e.next === 'string' && e.next ? { next: e.next } : {}),
            value: normalizePersian(e.value).trim(),
            updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : t,
            hits: Number.isFinite(e.hits) ? e.hits : 1,
            ...(!e.prev && !e.next ? partFields({ ...e, start: e.stem }, e.key, e.value) : {}),
          });
        }
      }
    } else if (data && typeof data === 'object' && !Array.isArray(data)) {
      for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
        if (typeof value === 'string' && key && value.trim()) {
          incoming.push({ key, value: normalizePersian(value).trim(), updatedAt: t, hits: 1 });
        }
      }
    } else {
      throw new Error('Unbekanntes Format');
    }

    if (mode === 'replace') this.entries.clear();
    let count = 0;
    for (const e of incoming) {
      const id = entryId(e.key, e.prev, e.next);
      const old = this.entries.get(id);
      if (!old || old.updatedAt <= e.updatedAt) {
        this.entries.set(id, e);
        count++;
      }
    }
    this.commit();
    return count;
  }

  // Subscriptions

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getVersion = (): number => this.version;

  private load(): void {
    try {
      const raw = this.kv.getItem(this.storageKey);
      if (!raw) return;
      const data = JSON.parse(raw) as { entries?: CorrectionEntry[] };
      for (const e of data.entries ?? []) {
        if (e && typeof e.key === 'string' && typeof e.value === 'string') {
          this.entries.set(entryId(e.key, e.prev, e.next), e);
        }
      }
    } catch {
      // Preserve a backup of the unreadable data.
      const raw = this.kv.getItem(this.storageKey);
      if (raw) this.kv.setItem(`${this.storageKey}.corrupt-${this.now()}`, raw);
    }
  }

  private commit(): void {
    this.stemCache = null;
    this.partCache = null;
    this.kv.setItem(this.storageKey, JSON.stringify({ version: 1, entries: [...this.entries.values()] }));
    this.version++;
    for (const fn of this.listeners) fn();
  }
}
