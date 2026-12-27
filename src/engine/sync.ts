/**
 * Synchronize Pinglish source with manually edited output.
 *
 * Output is the concatenation of override[i] ?? segment[i].auto.
 *  - applyOutputEdit maps an output edit to overrides on the affected segments.
 *    Rendering those overrides preserves the edited text and its caret position.
 *    The caller can restore the caret after rendering.
 *  - realignOverrides keeps overrides on segments with source text shared by
 *    the beginning or end of the old and new input.
 */
import { canonical } from './canonical';
import type { Segment } from './engine';
import { DETACHED_SUFFIXES } from './morphology';
import { sameLetters } from './spacing';

export type Overrides = (string | undefined)[];

export interface LearnEvent {
  /** Pinglish source as typed. */
  src: string;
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
 * Can an edit containing a space be learned for this word? Accept an offered reading
 * (دفعه یه), the same letters spaced differently (کتابخانه → کتاب خانه) or a separate ending. Other text,
 * such as a new word typed next to this one, stays a local edit.
 */
function learnableSpacing(seg: Segment, value: string): boolean {
  if (/[\r\n]/.test(value)) return false;
  const v = value.trim();
  if (v === seg.auto) return false;
  // An ending typed apart may stay apart while the word before it changes (logo hay: لگوهای → لوگو های).
  const [, ending] = /^\S+[ \t]+(\S+)$/.exec(seg.src.trim()) ?? [];
  if (ending && /^\S+ \S+$/.test(v)) {
    const suffix = canonical(ending);
    if (Object.hasOwn(DETACHED_SUFFIXES, suffix) && v.endsWith(` ${DETACHED_SUFFIXES[suffix]}`)) return true;
  }
  return seg.candidates.includes(v) || [seg.auto, seg.base].some((a) => sameLetters(a, v));
}

/**
 * @param caret Optional caret position after the edit.
 *              Disambiguates edits involving repeated characters.
 * @param emptiedIn Optional order in which segments were emptied. New text goes to the word emptied last.
 */
export function applyOutputEdit(
  segs: Segment[],
  overrides: Overrides,
  oldText: string,
  newText: string,
  caret?: number,
  emptiedIn: (number | undefined)[] = [],
): EditResult {
  const ov: Overrides = segs.map((_, i) => overrides[i]);
  if (oldText === newText) return { overrides: ov, touched: [], learn: [] };

  // 1. Find the edited range.
  const maxSfx = Math.min(oldText.length, newText.length, caret !== undefined ? newText.length - caret : Infinity);
  let sfx = 0;
  while (sfx < maxSfx && oldText[oldText.length - 1 - sfx] === newText[newText.length - 1 - sfx]) sfx++;
  const maxP = Math.min(oldText.length - sfx, newText.length - sfx);
  let p = 0;
  while (p < maxP && oldText[p] === newText[p]) p++;
  const oldEnd = oldText.length - sfx;
  const inserted = newText.slice(p, newText.length - sfx);

  // 2. Find the affected segments.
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
      let empty = -1; // Empty segment at the insertion point.
      let lastWord = -1; // Word emptied last at the insertion point.
      for (let i = 0; i < segs.length; i++) {
        if (outs[i].length === 0) {
          if (starts[i] !== p || i <= prev) continue;
          if (empty < 0) empty = i;
          if (segs[i].kind === 'word' && (emptiedIn[i] ?? -1) > (emptiedIn[lastWord] ?? -1)) lastWord = i;
          continue;
        }
        if (end(i) === p) prev = i;
        if (starts[i] === p && next < 0) next = i;
      }
      if (lastWord > prev && !/^\s/.test(inserted)) empty = lastWord;
      const isWord = (i: number) => i >= 0 && segs[i].kind === 'word';
      if (isWord(prev) && !/^\s/.test(inserted)) a = prev;
      else if (isWord(next) && !/\s$/.test(inserted)) a = next;
      // Continue a replacement that began in a number or symbol and emptied the words behind it.
      else if (empty >= 0 && ov[prev] !== undefined && /\S$/.test(outs[prev]) && !/^\s/.test(inserted)) a = prev;
      else if (empty >= 0) a = empty;
      else a = next >= 0 ? next : prev >= 0 ? prev : last;
      b = a;
    }
  }
  if (a < 0) a = b = last;

  // 3. Distribute the replacement text.
  const regionStart = starts[a];
  const regionEnd = end(b) + (newText.length - oldText.length);
  const replacement = newText.slice(regionStart, regionEnd);
  const touched: number[] = [];
  for (let i = a; i <= b; i++) touched.push(i);

  if (a === b) {
    ov[a] = replacement;
  } else if (!inserted && p === starts[a] && /^\s+$/.test(segs[b].auto) && outs[b].trim()) {
    // Deleting a word leaves text typed into the space behind it (خوب و است) where it is.
    for (let i = a; i < b; i++) ov[i] = '';
    ov[b] = replacement;
  } else {
    const parts = replacement.match(/\s+|[^\s]+/g) ?? [];
    const shape = touched.map((i) => /^\s+$/.test(outs[i]));
    const fits = parts.length === touched.length && parts.every((part, k) => /^\s+$/.test(part) === shape[k]);
    if (fits) touched.forEach((i, k) => (ov[i] = parts[k]));
    else touched.forEach((i, k) => (ov[i] = k === 0 ? replacement : ''));
  }

  // Typing a second word after an edited one lands in the following space,
  // punctuation or end sentinel (دفعه + " یه "). Move it back when both words form a reading of this segment.
  for (const i of [...touched]) {
    const text = ov[i];
    const word = segs[i - 1];
    if (!text?.endsWith(segs[i].auto) || segs[i].kind === 'word' || word?.kind !== 'word') continue;
    const typed = text.slice(0, text.length - segs[i].auto.length);
    if (!/^[ \t]+\S+$/.test(typed)) continue;
    const joined = (ov[i - 1] ?? word.auto) + typed;
    if (!word.candidates.includes(joined)) continue;
    ov[i - 1] = joined;
    ov[i] = undefined;
    if (!touched.includes(i - 1)) touched.unshift(i - 1);
  }

  // 4. Drop overrides matching automatic output and collect learning events.
  const learn: LearnEvent[] = [];
  for (const i of touched) {
    const seg = segs[i];
    if (ov[i] === seg.auto) ov[i] = undefined;
    const v = ov[i];
    if (seg.kind === 'word' && seg.key && v !== undefined && v.trim() !== '' && (!/\s/.test(v) || learnableSpacing(seg, v))) {
      learn.push({ src: seg.src, key: seg.key, prevKey: seg.prevKey, nextKey: seg.nextKey, value: v, base: seg.base });
    }
  }
  return { overrides: ov, touched, learn };
}

/** Hide overrides that match the automatic output. */
export function visibleOverrides(segs: Segment[], ov: Overrides): Overrides {
  return ov.map((v, i) => (v === segs[i].auto ? undefined : v));
}

/** Transfer overrides for the shared source prefix and suffix, and hide those matching the automatic output. */
export function realignOverrides(oldSegs: Segment[], oldOv: Overrides, newSegs: Segment[]): Overrides {
  return visibleOverrides(newSegs, carryOverrides(oldSegs, oldOv, newSegs));
}

/** Transfer overrides for the shared source prefix and suffix, including those that match the automatic output. */
export function carryOverrides<T>(oldSegs: Segment[], oldOv: (T | undefined)[], newSegs: Segment[]): (T | undefined)[] {
  const ov: (T | undefined)[] = new Array(newSegs.length).fill(undefined);
  if (!oldOv.some((v) => v !== undefined)) return ov;
  const same = (i: number, j: number) => oldSegs[i].src === newSegs[j].src && oldSegs[i].kind === newSegs[j].kind;
  const shorter = Math.min(oldSegs.length, newSegs.length);
  let p = 0;
  while (p < shorter && same(p, p)) p++;
  let s = 0;
  while (s < shorter && same(oldSegs.length - 1 - s, newSegs.length - 1 - s)) s++;
  // Repeated words can match on both sides (typing daneshju before daneshju). The longer match wins.
  if (p + s > shorter) {
    if (s > p) p = shorter - s;
    else s = shorter - p;
  }
  for (let i = 0; i < p; i++) ov[i] = oldOv[i];
  for (let i = 1; i <= s; i++) ov[newSegs.length - i] = oldOv[oldSegs.length - i];
  return ov;
}

/** Return the word segment at the caret, or -1. */
export function segmentAt(segs: Segment[], overrides: Overrides, pos: number): number {
  let acc = 0;
  let fallback = -1;
  for (let i = 0; i < segs.length; i++) {
    const len = (overrides[i] ?? segs[i].auto).length;
    if (segs[i].kind === 'word' && pos >= acc && pos <= acc + len) {
      if (pos < acc + len) return i;
      fallback = i; // Caret immediately after the word.
    }
    acc += len;
  }
  return fallback;
}
