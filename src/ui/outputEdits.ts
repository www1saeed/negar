import { applyOutputEdit, carryOverrides, type EditResult, type LearnEvent, type Overrides, type Segment } from '../engine';

/** A longer pause ends a run of typing. */
export const PAUSE_MS = 1200;

const hasContent = (s: Segment) => /[\p{L}\p{N}]/u.test(s.auto);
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
  private merged: (true | undefined)[] = [];
  /** Segments emptied and written in the current run. */
  private emptied = new Set<number>();
  private written = new Set<number>();
  private last = -Infinity;

  /** Keep the marks on their words when the input or the conversion changes. */
  follow(segs: Segment[]): void {
    if (segs === this.segs) return;
    const sameText = segs.length === this.segs.length && segs.every((s, i) => s.src === this.segs[i].src);
    if (!sameText) {
      this.merged = carryOverrides(this.segs, this.merged, segs);
      this.endRun();
    }
    this.segs = segs;
  }

  /** Apply an edit. `replaced` lists the words near it whose text also stands for a neighbour. */
  apply(segs: Segment[], ov: Overrides, oldText: string, newText: string, caret: number, now = Date.now()): EditResult & { replaced: Segment[] } {
    this.follow(segs);
    if (now - this.last > PAUSE_MS) this.endRun();
    // A restored draft has no marks yet. A changed word next to an empty one is a replacement there.
    if (this.last === -Infinity) {
      this.ov = ov;
      this.merged = segs.map((_, i) => (ov[i] && this.emptyNextTo(i).length ? true : undefined));
    }
    this.last = now;

    const result = applyOutputEdit(segs, ov, oldText, newText, caret);
    this.ov = result.overrides;
    for (const i of result.touched) {
      if (this.ov[i] === '') {
        if (ov[i] !== '') this.emptied.add(i);
        continue;
      }
      this.written.add(i);
      if (ov[i] === undefined) this.merged[i] = undefined;
      // Text typed into a passage deleted earlier replaces all of it.
      if (ov[i] === '' && !this.emptied.has(i) && this.emptyNextTo(i).length) this.merged[i] = true;
    }
    const near = [...new Set(result.touched.flatMap((i) => [i, this.neighbour(i, -1), this.neighbour(i, 1)]))].filter((i) => this.ov[i]);
    for (const i of near) {
      if (this.written.has(i) && this.emptyNextTo(i).some((j) => this.emptied.has(j))) this.merged[i] = true;
    }
    const replaced = near.filter((i) => segs[i].key && this.merged[i] && this.emptyNextTo(i).length).map((i) => segs[i]);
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
    for (let j = this.neighbour(i, -1) + 1; j < this.neighbour(i, 1); j++) {
      if (j !== i && hasContent(this.segs[j])) found.push(j);
    }
    return found;
  }

  private endRun(): void {
    this.emptied.clear();
    this.written.clear();
  }
}
