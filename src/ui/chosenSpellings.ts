import { carryOverrides, type Overrides, type Segment } from '../engine';
import { hasContent } from './outputEdits';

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
  const kept = keepReplacements(state.ov, followed.map((o, i) => o ?? (placed.has(original[i]) ? undefined : original[i])));
  // Later edits decide again which separators are needed, so keep following the restored ones.
  const from = hideDoubleSpaces(state.ov, segs, restoreSeparators(state, segs, kept));
  return { segs, from, followed: followed.map((o, i) => (kept[i] === undefined ? undefined : o)), paused };
}

/** Whether a word is being corrected rather than replaced. A replacement across several words is released as a whole. */
function isRetyped({ segs, ov }: OvState, choice: number, src: string): boolean {
  const original = segs[choice].src;
  return ov[choice] !== '' && ov[choice + 1] !== '' && (src[0] === original[0] || src.at(-1) === original.at(-1));
}

/**
 * A deleted passage keeps only one of the spaces around it. If the input changes next to it, spaces
 * can meet that were apart before. Hide one, unless both were left there on purpose.
 */
function hideDoubleSpaces(ov: Overrides, segs: Segment[], from: Places['from']): Places['from'] {
  const isEmpty = (i: number) => from[i] !== undefined && ov[from[i]!] === '';
  const isSpace = (i: number) => result[i] === undefined && /^\s+$/.test(segs[i]?.auto ?? '');
  const result = [...from];
  for (let start = 0; start < segs.length; start++) {
    if (!isEmpty(start)) continue;
    let end = start;
    while (isEmpty(end + 1)) end++;
    const [first, last] = [from[start]!, from[end]!];
    const onPurpose = last - first === end - start && ov[first - 1] !== '' && ov[last + 1] !== '';
    if (!onPurpose && isSpace(start - 1) && isSpace(end + 1)) {
      const hidden = [start - 1, end + 1].find((i) => segs[i].auto === ' ');
      if (hidden !== undefined) result[hidden] = first;
    }
    start = end;
  }
  return result;
}

/** Release separators deleted next to a word that returns because its source changed. */
function restoreSeparators({ segs: original, ov }: OvState, segs: Segment[], from: Places['from']): Places['from'] {
  const now = from.map((o) => (o === undefined ? undefined : ov[o]));
  const wasDeleted = (word: number, separator: number) => from[word] === undefined && ov[from[separator]! + word - separator] === '';
  // Without its separator, the text on both sides was joined on purpose only if it touched at the time of the choice.
  const wasApart = (separator: number) => [-1, 1].some((step) => {
    let i = from[separator]!;
    while (ov[i] === '') i += step;
    return i < 0 || i >= original.length || /^\s+$/.test(ov[i] ?? original[i].auto);
  });
  const restored = separatorsToRestore(segs, now, wasDeleted, wasApart);
  return restored.size ? from.map((o, i) => (restored.has(i) ? undefined : o)) : from;
}

/**
 * Space and punctuation deleted together with a word that is shown again. They return with it if
 * the word would otherwise stick to the next text. Brackets and quotes only return in pairs.
 * A separator deleted on its own stays deleted. A space also returns if texts meet that were apart.
 */
export function separatorsToRestore(segs: Segment[], ov: Overrides, returned: (word: number, separator: number) => boolean, wasApart = (_separator: number) => false): Set<number> {
  const restored = new Set<number>();
  if (!ov.some((v, i) => v === '' && !hasContent(segs[i]))) return restored;
  const shown = [...ov];
  const restore = (i: number) => {
    shown[i] = undefined;
    restored.add(i);
  };
  const isBack = (word: number, separator: number) => !!segs[word] && hasText(segs[word]) && shown[word] !== '' && returned(word, separator);

  const partner = bracketPairs(segs);
  const opens = (i: number) => partner.get(i)! > i;
  const closes = (i: number) => partner.get(i)! < i;
  for (const [open, close] of partner) {
    if (open > close) continue;
    if ((ov[open] === '' && isBack(open + 1, open)) || (ov[close] === '' && isBack(close - 1, close))) {
      for (const i of [open, close]) if (ov[i] === '') restore(i);
    }
  }
  // First what belongs to returning words, then the spaces still missing between other texts.
  for (const forReturned of [true, false]) segs.forEach((s, i) => {
    if (shown[i] !== '' || hasContent(s)) return;
    for (const step of [-1, 1]) {
      const beside = i - step;
      const outsideBracket = restored.has(beside) && (step < 0 ? opens(beside) : closes(beside));
      const applies = forReturned
        ? outsideBracket || isBack(beside, i)
        : segs[beside] && hasContent(segs[beside]) && shown[beside] !== '' && !(step > 0 ? /\s$/ : /^\s/).test(shown[beside] ?? segs[beside].auto) && wasApart(i);
      if (!applies) continue;
      let next = i;
      while (shown[next] === '') next += step;
      const text = shown[next] ?? segs[next]?.auto;
      if (!text || (step > 0 ? closes(next) || NO_SPACE_BEFORE.test(text) : opens(next) || NO_SPACE_AFTER.test(text))) continue;
      for (let j = i; shown[j] === '' && !hasContent(segs[j]); j += step) {
        if (forReturned ? shown[partner.get(j) ?? -1] !== '' : /^\s+$/.test(segs[j].auto)) restore(j);
      }
    }
  });
  return restored;
}

/** The choices as shown in the later text. */
export function choicesAt({ ov }: OvState, { segs, from }: Places): Overrides {
  const shown = from.map((o) => (o === undefined ? undefined : ov[o]));
  const returned = (word: number, separator: number) => from[word] === undefined && from[separator] !== undefined && ov[from[separator]! + word - separator] === '';
  for (const [i, value] of spacesToRestore(segs, shown, returned)) shown[i] = value;
  return shown;
}

/**
 * Text typed into a space (خوب، است) loses the rest of that space if the word next to it is deleted.
 * Lists these texts with their space for words that are shown again.
 */
export function spacesToRestore(segs: Segment[], shown: Overrides, returned: (word: number, separator: number) => boolean): Map<number, string> {
  const restored = new Map<number, string>();
  shown.forEach((typed, i) => {
    if (!typed || !/^\s+$/.test(segs[i].auto)) return;
    const textOf = (word: number) => (segs[word] && hasText(segs[word]) && returned(word, i) ? shown[word] ?? segs[word].auto : '');
    const [before, after] = [textOf(i - 1), textOf(i + 1)];
    const start = before && !NO_SPACE_AFTER.test(before) && !NO_SPACE_BEFORE.test(typed) && !(JOINS_BEFORE.test(typed) && !/\s$/.test(typed)) ? segs[i].auto : '';
    const end = after && !NO_SPACE_AFTER.test(typed) && !NO_SPACE_BEFORE.test(after) && !(JOINS_AFTER.test(typed) && !/^\s/.test(typed)) ? segs[i].auto : '';
    if (start || end) restored.set(i, start + typed + end);
  });
  return restored;
}
/** Signs that join words (تهران-کرج), unless a space is left on their other side. */
const JOINS_BEFORE = /^[-–—_/\\+&@#=~*|'’]/;
const JOINS_AFTER = /[-–—_/\\+&@#=~*|'’]$/;
/** Words and punctuation: a new word can bring its own comma. */
const hasText = (s: Segment) => /\S/.test(s.auto);
const NO_SPACE_BEFORE = /^[\s\u200c.,:;!?،؛؟…)\]}»%٪]/;
const NO_SPACE_AFTER = /[\s\u200c([{«]$/;
const CLOSING: Record<string, string> = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”' };

/** Matching brackets and quotes within a line, in both directions. */
function bracketPairs(segs: Segment[]): Map<number, number> {
  const pairs = new Map<number, number>();
  let open: { at: number; closing: string }[] = [];
  segs.forEach((s, at) => {
    if (hasContent(s)) return;
    for (const char of s.auto) {
      if (char === '\n') open = [];
      const match = open.map((o) => o.closing).lastIndexOf(char);
      if (match >= 0) {
        pairs.set(open[match].at, at).set(at, open[match].at);
        open.length = match;
      } else if (CLOSING[char] || char === '"') open.push({ at, closing: CLOSING[char] ?? char });
    }
  });
  return pairs;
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
