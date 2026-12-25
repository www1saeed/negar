import { applyOutputEdit, carryOverrides, type EditResult, type LearnEvent, type Overrides, type Segment } from '../engine';

/** A longer pause ends a run of typing. */
export const PAUSE_MS = 1200;

export const hasContent = (s: Segment) => /[\p{L}\p{N}]/u.test(s.auto);
const spelling = (s: { src: string }, value = '') => `${s.src}\n${value}`;
const sameContext = (s: Segment, e: LearnEvent) => s.key === e.key && s.prevKey === e.prevKey && s.nextKey === e.nextKey;

/**
 * Edits of the Persian output. Finds words whose text also replaces a neighbour (خوب است → عالیه).
 * It stands for both words and must not be learned for one. A word that was only deleted leaves the
 * same empty segment behind, so the difference is whether text was typed next to it in the same run.
 */
export class OutputEdits {
  private segs: Segment[] = [];
  private ov: Overrides = [];
  /** Words holding the text for several words. */
  private merged: (boolean | undefined)[] = [];
  /** The run in which each segment was emptied, if known. */
  private emptiedIn: (number | undefined)[] = [];
  private run = 0;
  /** Segments written in the current run. */
  private written = new Set<number>();
  /** Whether a spelling of a source word ever stood for several words. */
  private known = new Map<string, boolean>();
  private last = -Infinity;

  /** Keep the marks on their words when the input, the conversion or the chosen spellings change. */
  follow(segs: Segment[], ov: Overrides): void {
    let before = this.ov;
    if (segs !== this.segs && (segs.length !== this.segs.length || segs.some((s, i) => s.src !== this.segs[i].src))) {
      before = carryOverrides(this.segs, this.ov, segs);
      this.merged = carryOverrides(this.segs, this.merged, segs);
      this.emptiedIn = carryOverrides(this.segs, this.emptiedIn, segs);
      this.endRun();
    }
    this.segs = segs;
    this.ov = ov;
    // Empty words that return without an edit come from a saved draft or a retyped input. A changed
    // word next to them returned with them and is a replacement, unless it is known to be a correction.
    for (let i = 0; i < segs.length; i++) {
      if (ov[i] !== '') continue;
      const end = this.neighbour(i, 1);
      let returned = false;
      for (let j = i; j < end; j++) returned ||= before[j] !== '' && hasContent(segs[j]);
      if (returned) for (const j of [i - 1, end]) if (ov[j]) this.merged[j] = this.known.get(spelling(segs[j], ov[j])) ?? true;
      i = end;
    }
  }

  /** Whether the spelling of a segment also stands for a neighbour. */
  isMerged(i: number): boolean {
    return !!this.merged[i] && this.emptyNextTo(i).length > 0;
  }

  /** Restore what was saved with a draft. */
  remember(src: string, value: string, merged: boolean): void {
    const key = spelling({ src }, value);
    this.known.set(key, merged || !!this.known.get(key));
  }

  /** Apply an edit. `replaced` lists the words near it whose text also stands for a neighbour. */
  apply(segs: Segment[], ov: Overrides, oldText: string, newText: string, caret: number, now = Date.now()): EditResult & { replaced: Segment[] } {
    if (oldText === newText) return { overrides: ov, touched: [], learn: [], replaced: [] };
    this.follow(segs, ov);
    if (now - this.last > PAUSE_MS) this.endRun();
    this.last = now;

    const result = applyOutputEdit(segs, ov, oldText, newText, caret, this.emptiedIn);
    this.ov = result.overrides;
    for (const i of result.touched) {
      if (this.ov[i] === '') {
        if (ov[i] !== '') this.emptiedIn[i] = this.run;
        continue;
      }
      // The automatic spelling ends a replacement, unless typing only passes through it (خوبه → خوب → خوبی).
      if (ov[i] === undefined && !this.written.has(i)) this.merged[i] = undefined;
      this.written.add(i);
      // Text typed into a deleted passage replaces everything deleted in the same run, and a number deleted later.
      const run = this.emptiedIn[i] ?? -1;
      if (ov[i] === '' && this.emptyNextTo(i).some((j) => (this.emptiedIn[j] ?? -1) >= run)) this.merged[i] = true;
    }
    const { touched } = result;
    const near = [this.neighbour(touched[0], -1), ...touched, this.neighbour(touched[touched.length - 1], 1)].filter((i) => this.ov[i]);
    for (const i of near) {
      if (this.written.has(i) && this.emptyNextTo(i).some((j) => this.emptiedIn[j] === this.run)) this.merged[i] = true;
      this.remember(segs[i].src, this.ov[i]!, this.isMerged(i));
    }
    const replaced = near.filter((i) => segs[i].key && this.isMerged(i)).map((i) => segs[i]);
    return { ...result, learn: result.learn.filter((e) => !replaced.some((s) => sameContext(s, e))), replaced };
  }

  /** The next segment with text on one side. */
  private neighbour(i: number, step: number): number {
    let j = i + step;
    while (this.ov[j] === '') j += step;
    return j;
  }

  /** Emptied words, numbers and literals directly next to segment i. */
  private emptyNextTo(i: number): number[] {
    const found: number[] = [];
    const end = this.neighbour(i, 1);
    for (let j = this.neighbour(i, -1) + 1; j < end; j++) {
      if (j !== i && hasContent(this.segs[j])) found.push(j);
    }
    return found;
  }

  private endRun(): void {
    this.run++;
    this.written.clear();
  }
}
