/**
 * Dauerhafte Speicherung gelernter Korrekturen.
 *
 *   kanonischer Pinglish-Schlüssel           → persisches Wort  (global)
 *   vorheriger Schlüssel ␟ Schlüssel         → persisches Wort  (Kontext, hat Vorrang)
 *
 * Synchron (localStorage) → Lookup ist billig und kann direkt in der
 * Engine-Pipeline verwendet werden. Beobachtbar für React (subscribe/getVersion).
 */
import { normalizePersian } from '../engine/orthography';
import type { KeyValueStore } from './kv';

export interface CorrectionEntry {
  key: string;
  prev?: string;
  value: string;
  updatedAt: number;
  hits: number;
}

export interface CorrectionsExport {
  format: 'pinglish-corrections';
  version: 1;
  exportedAt: string;
  entries: CorrectionEntry[];
}

const SEP = '␟';
export const CORRECTIONS_STORAGE_KEY = 'pinglish.corrections.v1';

export const entryId = (key: string, prev?: string) => (prev ? `${prev}${SEP}${key}` : key);

export class CorrectionsStore {
  private entries = new Map<string, CorrectionEntry>();
  private listeners = new Set<() => void>();
  private version = 0;

  constructor(
    private kv: KeyValueStore,
    private storageKey = CORRECTIONS_STORAGE_KEY,
    private now: () => number = Date.now,
  ) {
    this.load();
  }

  // --- Lesen -------------------------------------------------------------

  lookup = (key: string, prev?: string): string | undefined => {
    if (prev) {
      const ctx = this.entries.get(entryId(key, prev));
      if (ctx) return ctx.value;
    }
    return this.entries.get(key)?.value;
  };

  list(): CorrectionEntry[] {
    return [...this.entries.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get size(): number {
    return this.entries.size;
  }

  // --- Schreiben ---------------------------------------------------------

  /**
   * Lernt eine Korrektur. Entspricht der Wert dem Engine-Ergebnis (`base`),
   * werden die Einträge für diesen Schlüssel/Kontext stattdessen entfernt.
   */
  learn(key: string, value: string, opts: { prev?: string; base?: string } = {}): void {
    const v = normalizePersian(value).trim();
    if (!key || !v) return;
    const ids = [key, ...(opts.prev ? [entryId(key, opts.prev)] : [])];
    if (opts.base !== undefined && v === normalizePersian(opts.base)) {
      let changed = false;
      for (const id of ids) changed = this.entries.delete(id) || changed;
      if (changed) this.commit();
      return;
    }
    let changed = false;
    for (const id of ids) {
      const old = this.entries.get(id);
      if (old?.value === v) continue;
      this.entries.set(id, {
        key,
        ...(id !== key ? { prev: opts.prev } : {}),
        value: v,
        updatedAt: this.now(),
        hits: (old?.hits ?? 0) + 1,
      });
      changed = true;
    }
    if (changed) this.commit();
  }

  remove(id: string): void {
    if (this.entries.delete(id)) this.commit();
  }

  /** Entfernt den globalen und alle kontextbezogenen Einträge eines Schlüssels. */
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
   * Importiert Korrekturen. Akzeptiert das Export-Format oder ein einfaches
   * Objekt { "pinglish": "فارسی" }. Bei Konflikten gewinnt der neuere Eintrag.
   * @returns Anzahl übernommener Einträge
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
            value: normalizePersian(e.value).trim(),
            updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : t,
            hits: Number.isFinite(e.hits) ? e.hits : 1,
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
      const id = entryId(e.key, e.prev);
      const old = this.entries.get(id);
      if (!old || old.updatedAt <= e.updatedAt) {
        this.entries.set(id, e);
        count++;
      }
    }
    this.commit();
    return count;
  }

  // --- Beobachtung -------------------------------------------------------

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getVersion = (): number => this.version;

  // --- intern ------------------------------------------------------------

  private load(): void {
    try {
      const raw = this.kv.getItem(this.storageKey);
      if (!raw) return;
      const data = JSON.parse(raw) as { entries?: CorrectionEntry[] };
      for (const e of data.entries ?? []) {
        if (e && typeof e.key === 'string' && typeof e.value === 'string') {
          this.entries.set(entryId(e.key, e.prev), e);
        }
      }
    } catch {
      // defekte Daten nicht überschreiben, sondern sichern
      const raw = this.kv.getItem(this.storageKey);
      if (raw) this.kv.setItem(`${this.storageKey}.corrupt-${this.now()}`, raw);
    }
  }

  private commit(): void {
    this.kv.setItem(this.storageKey, JSON.stringify({ version: 1, entries: [...this.entries.values()] }));
    this.version++;
    for (const fn of this.listeners) fn();
  }
}
