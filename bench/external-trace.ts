import { strict as assert } from 'node:assert';
import type { Segment } from '../src/engine/engine';
import { alignmentTrace, bestReading, lookupReadings } from '../src/engine/dictionary';
import { parseUnits } from '../src/engine/translit';

type Option = { fa: string; kind: string; cost: number; alignment?: number };
type Path = { last: number; score: number };
type Score = {
  left: string | null;
  pairReward: number;
  adjustment: number;
  modelReward: number;
  prefixCost: number;
  endReward?: number;
};
type Choice = Option & {
  rejection: string | null;
  dialogueSupport: boolean;
  bestPrefix?: Score;
};
type Position = {
  base: string;
  pair: string;
  rankInputs: string[];
  frozen?: string;
  dictionary?: string[];
  pruned?: Option[];
  model?: string;
  anchor?: string;
  choices: Choice[];
  rejected: Map<number, string>;
  winningPath?: Score;
};

// This module is used only by the external fixture runner. State lives for
// one conversion. Keep the actual backtracked path distinct from local optima.
let positions: Position[] = [];
const bySegment = new WeakMap<Segment, Position>();
const paths = new WeakMap<Path, Score>();

export const probe = {
  before(segments: Segment[]) {
    positions = segments.map(s => {
      const pos: Position = { base: s.base, pair: s.auto, rankInputs: [], choices: [], rejected: new Map() };
      bySegment.set(s, pos);
      return pos;
    });
  },
  after(segments: Segment[]) {
    segments.forEach((s, i) => {
      positions[i].pair = s.auto;
      positions[i].rankInputs = [...s.candidates];
    });
  },
  freeze(s: Segment, reason: string) {
    bySegment.get(s)!.frozen = reason;
  },
  pruning(s: Segment, hits: { fa: string }[], pruned: Option[]) {
    const pos = bySegment.get(s)!;
    pos.dictionary = hits.map(h => h.fa);
    pos.pruned = pruned;
  },
  fixed(ids: number[], lists: Option[][]) {
    ids.forEach((id, i) => {
      const option = lists[i][0];
      positions[id].anchor = option.fa;
      positions[id].model = 'fixed';
      positions[id].choices = [{ ...option, rejection: null, dialogueSupport: false }];
    });
  },
  reject(id: number, j: number, condition: string) {
    positions[id].rejected.set(j, condition);
    return false;
  },
  options(ids: number[], lists: Option[][], anchor: number[], support: boolean[][] | undefined,
    allowed: boolean[][], minimal: boolean) {
    ids.forEach((id, i) => {
      const pos = positions[id];
      pos.model = minimal ? 'minimal' : 'dialogue';
      pos.anchor = lists[i][anchor[i]].fa;
      pos.choices = lists[i].map((c, j) => {
        const rejection = pos.rejected.get(j) ?? null;
        assert.equal(allowed[i][j], rejection === null, 'Unobserved candidate gate');
        return { ...c, rejection, dialogueSupport: support?.[i][j] ?? false };
      });
    });
  },
  score(path: Path, id: number, j: number, left: string | null, pairReward: number,
    adjustment: number, modelReward: number) {
    const c = positions[id].choices[j];
    const score = { left, pairReward, adjustment, modelReward, prefixCost: path.score };
    paths.set(path, score);
    if (!c.bestPrefix || path.score < c.bestPrefix.prefixCost) c.bestPrefix = score;
  },
  end(path: Path, reward: number) {
    paths.get(path)!.endReward = reward;
  },
  winner(id: number, path: Path) {
    positions[id].winningPath = paths.get(path);
  },
  result(segments: Segment[]) {
    let offset = 0;
    return segments.map((s, i) => {
      const start = offset;
      offset += s.src.length;
      const span = { start, end: offset, src: s.src, key: s.key, final: s.auto };
      if (s.kind !== 'word') return span;
      const { base, pair, model, anchor, choices, winningPath, rankInputs, dictionary, pruned, frozen } = positions[i];
      assert(model && anchor && choices.length, 'Incomplete rank trace');
      assert(model === 'fixed' || winningPath, 'Missing winning path');
      const readings = lookupReadings(parseUnits(s.key ?? ''), true);
      const candidates = choices.map(c => {
        const { reading, cost } = bestReading(readings, c.fa);
        const { path } = alignmentTrace(reading.units, c.fa);
        assert(c.rejection || c.bestPrefix || model === 'fixed', 'Missing candidate score');
        return { ...c, alignment: c.alignment ?? cost, units: reading.units, surcharge: reading.surcharge, path };
      });
      return { ...span, source: s.source, base, pair, anchor, model, winningPath,
        rankInputs, ui: s.candidates, dictionary, pruned, frozen, candidates };
    });
  },
};
