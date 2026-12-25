import { applyOutputEdit, carryOverrides, type EditResult, type LearnEvent, type Overrides, type Segment } from '../engine';

/** A longer pause ends a run of typing. */
export const PAUSE_MS = 1200;

const hasContent = (s: Segment) => /[\p{L}\p{N}]/u.test(s.auto);
const sameContext = (s: Segment, e: LearnEvent) => s.key === e.key && s.prevKey === e.prevKey && s.nextKey === e.nextKey;

/**
 * Edits of the Persian output. Tells a word that was deleted from one that was replaced together
 * with its neighbour (خوب است → عالیه). Such text stands for both words and must not be learned for one.
 * Both leave an empty segment behind, so the difference is whether text was typed in the same run.
 */
export class OutputEdits {
  private segs: Segment[] = [];
  private ov: Overrides = [];
  /** Segments deleted on their own. Every other empty segment belongs to the text next to it. */
  private deleted: (true | undefined)[] = [];
  private emptied = new Set<number>();
  private written = new Set<number>();
  private last = -Infinity;

  /** Apply an edit. `replaced` lists the words near it whose text also stands for a neighbour. */
  apply(segs: Segment[], ov: Overrides, oldText: string, newText: string, caret: number, now = Date.now()): EditResult & { replaced: Segment[] } {
    if (segs !== this.segs || now - this.last > PAUSE_MS) this.endRun();
    if (segs !== this.segs) this.deleted = carryOverrides(this.segs, this.deleted, segs);
    this.segs = segs;
    this.last = now;
    const result = applyOutputEdit(segs, ov, oldText, newText, caret);
    this.ov = result.overrides;
    for (const i of result.touched) {
      if (this.ov[i] !== '') {
        // Text typed into a deleted passage replaces all of it.
        if (ov[i] === '' && this.deleted[i]) for (const j of this.around(i)) this.deleted[j] = undefined;
        this.written.add(i);
      } else if (ov[i] !== '') {
        this.emptied.add(i);
        this.deleted[i] = undefined;
      }
    }
    const near = new Set(result.touched.flatMap((i) => [i, ...this.around(i)]));
    const replaced = [...near].filter((i) => segs[i].key && this.ov[i] && this.replacesNeighbour(i)).map((i) => segs[i]);
    return { ...result, learn: result.learn.filter((e) => !replaced.some((s) => sameContext(s, e))), replaced };
  }

  /** The empty segments next to segment i, and the first one with text on each side. */
  private around(i: number): number[] {
    const found: number[] = [];
    for (const step of [-1, 1]) {
      let j = i + step;
      while (j >= 0 && j < this.segs.length) {
        found.push(j);
        if (this.ov[j] !== '') break;
        j += step;
      }
    }
    return found;
  }

  private replacesNeighbour(i: number): boolean {
    return this.around(i).some((j) => this.ov[j] === '' && !this.deleted[j] && hasContent(this.segs[j]));
  }

  private endRun(): void {
    for (const i of this.emptied) {
      if (this.ov[i] === '' && !this.around(i).some((j) => this.written.has(j) && this.ov[j])) this.deleted[i] = true;
    }
    this.emptied.clear();
    this.written.clear();
  }
}
