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
}

/**
 * Find the choices after an edit. Follow them from the previous text, which keeps them when both
 * neighbours change one after the other. Those lost on the way return if the text at the time of
 * the choice matches again.
 */
export function followChoices(state: OvState, last: Places | null, segs: Segment[]): Places {
  const initial = state.ov.map((v, i) => (v === undefined ? undefined : i));
  if (state.segs === segs) return { segs, from: initial, followed: initial };
  const original = carryOverrides(state.segs, initial, segs);
  const followed = last ? carryOverrides(last.segs, last.followed, segs) : original;
  const placed = new Set(followed);
  const from = keepReplacements(state.ov, followed.map((o, i) => o ?? (placed.has(original[i]) ? undefined : original[i])));
  return { segs, from, followed: followed.map((o, i) => (from[i] === undefined ? undefined : o)) };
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
