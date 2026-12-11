/**
 * Synchronisation zwischen Pinglish-Quelle und manuell bearbeiteter Ausgabe.
 *
 * Modell: Ausgabe = concat(override[i] ?? segment[i].auto).
 *  - applyOutputEdit: übersetzt eine Textänderung im Ausgabefeld in Overrides
 *    der betroffenen Segmente. Danach ergibt das Rendern exakt den getippten
 *    Text → Cursor & manuelle Änderungen bleiben erhalten.
 *  - realignOverrides: wenn sich die Pinglish-Eingabe ändert, bleiben Overrides
 *    aller Segmente mit unveränderter Quelle (gemeinsamer Präfix/Suffix) erhalten.
 */
import type { Segment } from './engine';

export type Overrides = (string | undefined)[];

export interface LearnEvent {
  key: string;
  prevKey?: string;
  nextKey?: string;
  value: string;
  base: string;
}

export interface EditResult {
  overrides: Overrides;
  touched: number[];
  learn: LearnEvent[];
}

function outputs(segs: Segment[], ov: Overrides): string[] {
  return segs.map((s, i) => ov[i] ?? s.auto);
}

/**
 * @param caret Cursorposition im neuen Text nach der Änderung (optional);
 *              löst Mehrdeutigkeiten bei wiederholten Zeichen auf.
 */
export function applyOutputEdit(
  segs: Segment[],
  overrides: Overrides,
  oldText: string,
  newText: string,
  caret?: number,
): EditResult {
  const ov: Overrides = segs.map((_, i) => overrides[i]);
  if (oldText === newText) return { overrides: ov, touched: [], learn: [] };

  // 1. geänderten Bereich bestimmen
  const maxSfx = Math.min(oldText.length, newText.length, caret !== undefined ? newText.length - caret : Infinity);
  let sfx = 0;
  while (sfx < maxSfx && oldText[oldText.length - 1 - sfx] === newText[newText.length - 1 - sfx]) sfx++;
  const maxP = Math.min(oldText.length - sfx, newText.length - sfx);
  let p = 0;
  while (p < maxP && oldText[p] === newText[p]) p++;
  const oldEnd = oldText.length - sfx;
  const inserted = newText.slice(p, newText.length - sfx);

  // 2. betroffene Segmente bestimmen
  const outs = outputs(segs, ov);
  const starts: number[] = [];
  let acc = 0;
  for (const o of outs) {
    starts.push(acc);
    acc += o.length;
  }
  const end = (i: number) => starts[i] + outs[i].length;
  const last = segs.length - 1;

  let a = -1;
  let b = -1;
  if (oldEnd > p) {
    for (let i = 0; i < segs.length; i++) {
      if (starts[i] < oldEnd && end(i) > p) {
        if (a < 0) a = i;
        b = i;
      }
    }
  } else {
    const inside = segs.findIndex((_, i) => starts[i] < p && end(i) > p);
    if (inside >= 0) a = b = inside;
    else {
      let prev = -1;
      let next = -1;
      let empty = -1; // leeres Segment (z. B. Sentinel) genau an der Einfügestelle
      for (let i = 0; i < segs.length; i++) {
        if (outs[i].length === 0) {
          if (starts[i] === p && empty < 0 && i > prev) empty = i;
          continue;
        }
        if (end(i) === p) prev = i;
        if (starts[i] === p && next < 0) next = i;
      }
      const isWord = (i: number) => i >= 0 && segs[i].kind === 'word';
      if (isWord(prev) && !/^\s/.test(inserted)) a = prev;
      else if (isWord(next) && !/\s$/.test(inserted)) a = next;
      else if (empty >= 0) a = empty;
      else a = next >= 0 ? next : prev >= 0 ? prev : last;
      b = a;
    }
  }
  if (a < 0) a = b = last;

  // 3. Ersatztext verteilen
  const regionStart = starts[a];
  const regionEnd = end(b) + (newText.length - oldText.length);
  const replacement = newText.slice(regionStart, regionEnd);
  const touched: number[] = [];
  for (let i = a; i <= b; i++) touched.push(i);

  if (a === b) {
    ov[a] = replacement;
  } else {
    const parts = replacement.match(/\s+|[^\s]+/g) ?? [];
    const shape = touched.map((i) => /^\s+$/.test(outs[i]));
    const fits = parts.length === touched.length && parts.every((part, k) => /^\s+$/.test(part) === shape[k]);
    if (fits) touched.forEach((i, k) => (ov[i] = parts[k]));
    else touched.forEach((i, k) => (ov[i] = k === 0 ? replacement : ''));
  }

  // 4. Overrides, die dem Auto-Wert entsprechen, verwerfen; Lern-Ereignisse sammeln
  const learn: LearnEvent[] = [];
  for (const i of touched) {
    const seg = segs[i];
    if (ov[i] === seg.auto) ov[i] = undefined;
    const v = ov[i];
    if (seg.kind === 'word' && seg.key && v !== undefined && v.trim() !== '' && !/\s/.test(v)) {
      learn.push({ key: seg.key, prevKey: seg.prevKey, nextKey: seg.nextKey, value: v, base: seg.base });
    }
  }
  return { overrides: ov, touched, learn };
}

/** Überträgt Overrides von alten auf neue Segmente (gleiche Quelle an Anfang/Ende). */
export function realignOverrides(oldSegs: Segment[], oldOv: Overrides, newSegs: Segment[]): Overrides {
  const ov: Overrides = new Array(newSegs.length).fill(undefined);
  if (!oldOv.some((v) => v !== undefined)) return ov;
  const same = (i: number, j: number) => oldSegs[i].src === newSegs[j].src && oldSegs[i].kind === newSegs[j].kind;
  let p = 0;
  while (p < oldSegs.length && p < newSegs.length && same(p, p)) {
    ov[p] = oldOv[p];
    p++;
  }
  let s = 0;
  while (
    s < oldSegs.length - p &&
    s < newSegs.length - p &&
    same(oldSegs.length - 1 - s, newSegs.length - 1 - s)
  ) {
    ov[newSegs.length - 1 - s] = oldOv[oldSegs.length - 1 - s];
    s++;
  }
  return ov.map((v, i) => (v === newSegs[i].auto ? undefined : v));
}

/** Index des Wort-Segments an einer Textposition (Cursor) – oder -1. */
export function segmentAt(segs: Segment[], overrides: Overrides, pos: number): number {
  let acc = 0;
  let fallback = -1;
  for (let i = 0; i < segs.length; i++) {
    const len = (overrides[i] ?? segs[i].auto).length;
    if (segs[i].kind === 'word' && pos >= acc && pos <= acc + len) {
      if (pos < acc + len) return i;
      fallback = i; // Cursor direkt hinter dem Wort
    }
    acc += len;
  }
  return fallback;
}
