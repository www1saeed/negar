import { carryOverrides, type Overrides, type Segment } from '../engine';

/** Spellings at the time of the last choice. */
export interface OvState {
  segs: Segment[];
  ov: Overrides;
}

/** Where the choices are in a later text: per segment, the index of the choice in OvState. */
export interface Places {
  segs: Segment[];
  from: (number | undefined)[];
  /** Those followed through every edit. The others are a guess that is made again after the next edit. */
  followed: (number | undefined)[];
  /** Words being retyped. Their choice returns once the word is complete again. */
  paused: (number | undefined)[];
}

/**
 * Find the choices after an edit. Follow them from the previous text, which keeps them when both
 * neighbours change one after the other. Those lost on the way return if the text at the time of
 * the choice matches again.
 */
export function followChoices(state: OvState, last: Places | null, segs: Segment[]): Places {
  const initial = state.ov.map((v, i) => (v === undefined ? undefined : i));
  if (state.segs === segs) return { segs, from: initial, followed: initial, paused: [] };
  const original = carryOverrides(state.segs, initial, segs);
  const followed = last ? carryOverrides(last.segs, last.followed, segs) : original;
  const paused = last ? carryOverrides(last.segs, last.paused, segs) : [];
  const edited = last ? editedWord(last.segs, segs) : -1;
  if (edited >= 0) {
    const choice = last!.followed[edited] ?? last!.paused[edited];
    paused[edited] = choice !== undefined && isRetyped(state, choice, segs[edited].src) ? choice : undefined;
  }
  paused.forEach((o, i) => {
    if (o === undefined || segs[i].src !== state.segs[o].src) return;
    followed[i] = o;
    paused[i] = undefined;
  });
  const placed = new Set([...followed, ...paused]);
  const from = keepReplacements(state.ov, followed.map((o, i) => o ?? (placed.has(original[i]) ? undefined : original[i])));
  return { segs, from, followed: followed.map((o, i) => (from[i] === undefined ? undefined : o)), paused };
}

/** Whether a word is being corrected rather than replaced. A replacement across several words is released as a whole. */
function isRetyped({ segs, ov }: OvState, choice: number, src: string): boolean {
  const original = segs[choice].src;
  return ov[choice] !== '' && ov[choice + 1] !== '' && (src[0] === original[0] || src.at(-1) === original.at(-1));
}

/** The index of the only word that changed, or -1. */
function editedWord(before: Segment[], now: Segment[]): number {
  if (before.length !== now.length) return -1;
  const changed = now.findIndex((s, i) => s.src !== before[i].src);
  if (changed < 0 || now[changed].kind !== 'word' || before[changed].kind !== 'word') return -1;
  return now.some((s, i) => i > changed && s.src !== before[i].src) ? -1 : changed;
}

/** Choices as they are saved with the draft: position and source of the segment, its spelling, and whether that stands for several words. */
export type SavedChoice = [start: number, src: string, value: string, merged?: boolean];

export function packChoices(segs: Segment[], chosen: Overrides, isMerged: (i: number) => boolean): SavedChoice[] {
  let start = 0;
  return segs.flatMap((s, i): SavedChoice[] => {
    const at = start;
    start += s.src.length;
    const value = chosen[i];
    return value === undefined ? [] : [value ? [at, s.src, value, isMerged(i)] : [at, s.src, value]];
  });
}

export function unpackChoices(segs: Segment[], saved: readonly SavedChoice[]): Overrides {
  let start = 0;
  return segs.map((s) => {
    const at = start;
    start += s.src.length;
    return saved.find(([from, src]) => from === at && src === s.src)?.[2];
  });
}

/** Text replacing several words sits in the first one and empties the others. Without it, they return. */
function keepReplacements(ov: Overrides, from: Places['from']): Places['from'] {
  const placed = new Set(from);
  return from.map((o) => {
    if (o === undefined || ov[o] !== '') return o;
    let head = o;
    while (ov[head] === '') head--;
    return ov[head] === undefined || placed.has(head) ? o : undefined;
  });
}
