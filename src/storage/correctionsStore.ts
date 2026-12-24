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
 * (tarah → طراح ⇒ tarahi → طراحی).
 *
 * The engine can read corrections synchronously. React observes changes through
 * subscribe and getVersion.
 */
import { isArticleReading, normalizePersian } from '../engine/orthography';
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

  constructor(
    private kv: KeyValueStore,
    private storageKey = CORRECTIONS_STORAGE_KEY,
    private now: () => number = Date.now,
  ) {
    this.load();
  }

  // Reading

  lookup = (key: string, prev?: string, next?: string): string | undefined => {
    if (prev && next) {
      const both = this.entries.get(entryId(key, prev, next));
      if (both) return both.value;
    }
    if (prev) {
      const ctx = this.entries.get(entryId(key, prev));
      if (ctx) return ctx.value;
    }
    if (next) {
      const ctx = this.entries.get(entryId(key, undefined, next));
      if (ctx) return ctx.value;
    }
    return this.entries.get(key)?.value;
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
    const explicitStem = opts.stem === true;
    const keepStem = opts.stem ?? this.entries.get(key)?.stem === true;
    if (opts.base !== undefined && v === normalizePersian(opts.base) && !explicitStem) {
      let changed = false;
      // Reverting a contextual correction preserves any existing global stem.
      const ids = keepStem ? ctxIds : [key, ...ctxIds];
      for (const id of ids) changed = this.entries.delete(id) || changed;
      if (changed) this.commit();
      return;
    }
    const writes: { id: string; ctx: Pick<CorrectionEntry, 'prev' | 'next'> }[] = contexts.map((ctx, i) => ({
      id: ctxIds[i],
      ctx,
    }));
    // Whether ye is an article depends on the word after it, so the previous word
    // alone is no evidence (ye dafe ye nafar, but ye dafe ye digar).
    if (isArticleReading(key, v) && opts.next) {
      for (let i = writes.length - 1; i >= 0; i--) if (!writes[i].ctx.next) writes.splice(i, 1);
    }
    if (this.globalIsSafe(key, v, opts, explicitStem)) writes.push({ id: key, ctx: {} });
    let changed = false;
    for (const { id, ctx } of writes) {
      const old = this.entries.get(id);
      const stem = id === key && keepStem;
      if (old?.value === v && (old.stem === true) === stem) continue;
      this.entries.set(id, {
        key,
        ...ctx,
        value: v,
        updatedAt: this.now(),
        hits: (old?.hits ?? 0) + (old?.value === v ? 0 : 1),
        ...(stem ? { stem: true } : {}),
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
   * An article reading (dafe ye → دفعه یه) stays contextual.
   * Contextual readings take precedence over a distinct global value.
   */
  private globalIsSafe(key: string, v: string, opts: LearnOptions, explicitStem: boolean): boolean {
    if ((!opts.prev && !opts.next) || explicitStem) return true;
    if (isArticleReading(key, v)) return false;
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
    if (on) next.stem = true;
    else delete next.stem;
    this.entries.set(key, next);
    this.commit();
  }

  remove(id: string): void {
    if (this.entries.delete(id)) this.commit();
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
            ...(e.stem === true && !e.prev && !e.next ? { stem: true } : {}),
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
    this.kv.setItem(this.storageKey, JSON.stringify({ version: 1, entries: [...this.entries.values()] }));
    this.version++;
    for (const fn of this.listeners) fn();
  }
}
