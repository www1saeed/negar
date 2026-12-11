/**
 * Dauerhafte Speicherung gelernter Korrekturen.
 *
 *   kanonischer Pinglish-Schlüssel           → persisches Wort  (global)
 *   vorheriger Schlüssel ␟ Schlüssel         → persisches Wort  (Kontext: Wort davor)
 *   Schlüssel ␞ folgender Schlüssel          → persisches Wort  (Kontext: Wort danach)
 *   vorheriger ␟ Schlüssel ␞ folgender       → persisches Wort  (beide Nachbarn)
 *
 * Lookup: beide Nachbarn, Wort davor, Wort danach, dann global. Eine Korrektur im Satz wird nur
 * im Kontext gespeichert; global erst, wenn sie gefahrlos ist: ohne Kontext gelernt,
 * als Wortstamm, oder derselbe Wert in einem zweiten, anderen Kontext (bade saba → باد
 * soll nicht bade nahar → بعد überschreiben).
 *
 * Globale Einträge können optional als Wortstamm markiert werden (`stem`): sie gelten
 * dann auch für längere Wörter mit gleichem Anfang (tarah → طراح ⇒ tarahi → طراحی).
 *
 * Synchron (localStorage) → Lookup ist billig und kann direkt in der
 * Engine-Pipeline verwendet werden. Beobachtbar für React (subscribe/getVersion).
 */
import { normalizePersian } from '../engine/orthography';
import type { KeyValueStore } from './kv';

export interface CorrectionEntry {
  key: string;
  prev?: string;
  /** Kontext: folgendes Wort (allein oder zusammen mit `prev`). */
  next?: string;
  value: string;
  updatedAt: number;
  hits: number;
  /** Auch für Wörter mit gleichem Anfang anwenden (nur globale Einträge). */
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

/** Speicher-Id eines Eintrags: global, mit Wort davor oder mit Wort danach. */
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

  // --- Lesen -------------------------------------------------------------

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

  /** Als Wortstamm markierte Korrekturen: kanonischer Schlüssel → persisch. */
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

  // --- Schreiben ---------------------------------------------------------

  /**
   * Lernt eine Korrektur. Entspricht der Wert dem Engine-Ergebnis (`base`),
   * werden die Einträge für diesen Schlüssel/Kontext stattdessen entfernt –
   * außer der Eintrag soll als Wortstamm gelten (dann wird er gebraucht).
   * `stem`: true/false setzt die Stamm-Markierung, undefined lässt sie unverändert.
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
    // nur eine ausdrückliche Stamm-Korrektur gibt den globalen Eintrag frei; eine
    // vorhandene Markierung bleibt beim Aktualisieren erhalten (tarah → طراح)
    const explicitStem = opts.stem === true;
    const keepStem = opts.stem ?? this.entries.get(key)?.stem === true;
    if (opts.base !== undefined && v === normalizePersian(opts.base) && !explicitStem) {
      let changed = false;
      // ein vorhandener Wortstamm bleibt, eine Kontext-Rücknahme betrifft ihn nicht
      const ids = keepStem ? ctxIds : [key, ...ctxIds];
      for (const id of ids) changed = this.entries.delete(id) || changed;
      if (changed) this.commit();
      return;
    }
    const writes: { id: string; ctx: Pick<CorrectionEntry, 'prev' | 'next'> }[] = contexts.map((ctx, i) => ({
      id: ctxIds[i],
      ctx,
    }));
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
   * Darf die Korrektur auch global gelten? Ohne Kontext, als ausdrücklicher Wortstamm, oder
   * wenn derselbe Wert schon bei einem anderen Vorkommen gelernt wurde. Ein Vorkommen gilt
   * nur als anders, wenn sein rechter Nachbar anders ist; dasselbe Wortpaar (in paye man,
   * hamin paye man) zählt einmal. Ein Eintrag nur mit Wort davor zählt, wenn zu ihm kein
   * Eintrag mit beiden Nachbarn und dem aktuellen rechten Nachbarn existiert.
   * Ein globaler Eintrag mit anderem Wert bleibt sonst unverändert: Kontexte haben Vorrang.
   */
  private globalIsSafe(key: string, v: string, opts: LearnOptions, explicitStem: boolean): boolean {
    if ((!opts.prev && !opts.next) || explicitStem) return true;
    for (const e of this.entries.values()) {
      if (e.key !== key || e.value !== v || (!e.prev && !e.next)) continue;
      if (e.next) {
        if (e.next !== opts.next) return true;
        continue;
      }
      // nur Wort davor
      if (e.prev === opts.prev) continue;
      if (opts.next && this.entries.has(entryId(key, e.prev, opts.next))) continue;
      return true;
    }
    return false;
  }

  /**
   * Schaltet die Stamm-Markierung eines globalen Eintrags um. Gibt es noch keinen
   * Eintrag, wird er mit `value` angelegt (nur beim Einschalten).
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
          this.entries.set(entryId(e.key, e.prev, e.next), e);
        }
      }
    } catch {
      // defekte Daten nicht überschreiben, sondern sichern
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
