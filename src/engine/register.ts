import type { RankConfig } from './contextRank';
import { ngramWords } from './ngramWords';

/** Counts trained independently of the research model. */
export interface RegisterModel {
  words: string[];
  // Unigrams, bigrams and trigrams as alternating radix-encoded keys and counts.
  tables: number[][];
}

export interface RegisterOptions {
  model: RegisterModel;
  weight: number;
  adaptive: boolean;
  smoothing: number;
  boostOnly?: boolean;
}

const spoken = /^(?:ye|ro|vas[ea]|mige|mishe|mishem|khune|dige|age|akhe|injori|baha[mts]|midunam|mikh[aou]m|mikhay|mitun\w*|nemidun\w*|miri|miram|miam|un|una|chetor[iy]|chikar|baram|barat|behet|bebin|biam|mikoni|mikonam|mikonan)$/;
const formal = /^(?:ra|agar|baraye|ast|mibash\w*|khahad|khahand|khahim|mitavan\w*|midan\w*|mikhah\w*|namud\w*|gardid\w*|mishavad|mishavand|shan|anha|injaneb|tavasot|tavas[s]ot|mikonand|mikonad|nemitavan\w*)$/;

/** Keep disambiguation evidence for short phrases and conversational clauses. */
export function needsDialogueEvidence(keys: readonly string[]): boolean {
  return keys.length <= 2 || keys.some(key => spoken.test(key) ||
    /^(?:na|ne)(?:bash|kon|shav)(?:i|id|in|an)?$/.test(key));
}

/** Score the typed phrase once. No reference text or predicted reading is involved. */
export function registerWeight(keys: string[], config: RegisterOptions): number {
  if (!config.adaptive) return config.weight;
  let balance = 0;
  for (const key of keys) {
    if (spoken.test(key)) balance++;
    if (formal.test(key)) balance -= 2;
  }
  return config.weight * Math.max(0, Math.min(1, (balance + 1) / 3));
}

/** Train on one utterance per line. IDs 0/1/2 denote unknown, start and end. */
export function trainRegister(lines: string[]): RegisterModel {
  const ids = new Map<string, number>();
  const sentences = lines.map(line => ngramWords(line).map(word => {
      if (!ids.has(word)) ids.set(word, ids.size + 3);
      return ids.get(word)!;
    }));
  const radix = ids.size + 3;
  const counts = [new Map<number, number>(), new Map<number, number>(), new Map<number, number>()];
  for (const sentence of sentences) {
    if (!sentence.length) continue;
    let a = 1, b = 1;
    for (const c of [...sentence, 2]) {
      [c, b * radix + c, (a * radix + b) * radix + c].forEach((key, order) => {
        const table = counts[order];
        table.set(key, (table.get(key) ?? 0) + 1);
      });
      a = b;
      b = c;
    }
  }
  return { words: [...ids.keys()], tables: counts.map(table => Array.from(table).flat()) };
}

/** Keep training independent of V5. Join shared vocabulary only at inference. */
export function compileRegister(model: RegisterModel, wordId: (word: string) => number) {
  const ids = new Map<number, number>([[1, 1], [2, 2]]);
  model.words.forEach((word, i) => {
    const id = wordId(word);
    if (id) ids.set(id, i + 3);
  });
  const { score } = registerCounts(model);
  return (left: number, prev: number, current: number, alpha: number) =>
    score(ids.get(left) ?? 0, ids.get(prev) ?? 0, ids.get(current) ?? 0, alpha);
}

export function registerCounts(model: RegisterModel) {
  const radix = model.words.length + 3;
  const [uni, bi, tri] = model.tables.map(values => {
    const table = new Map<number, number>();
    for (let i = 0; i < values.length; i += 2) table.set(values[i], values[i + 1]);
    return table;
  });
  const total = [...uni.values()].reduce((sum, n) => sum + n, 0);
  const score = (a: number, b: number, c: number, alpha: number) => {
    if (!c || !total) return 0;
    const bc = bi.get(b * radix + c) ?? 0;
    const abc = tri.get((a * radix + b) * radix + c) ?? 0;
    if (!bc && !abc) return 0;
    const p1 = ((uni.get(c) ?? 0) + .25) / (total + .25 * radix);
    const p2 = (bc + alpha * p1) / ((uni.get(b === 1 ? 2 : b) ?? 0) + alpha);
    const ab = a === 1 && b === 1 ? uni.get(2)! : bi.get(a * radix + b) ?? 0;
    const p3 = (abc + alpha * p2) / (ab + alpha);
    return Math.max(0, Math.min(4, Math.log(p3 / p1))) * (bc + abc) / (bc + abc + 1);
  };
  return { radix, total, uni, bi, tri, score };
}

export function withRegister(config: RegisterOptions): NonNullable<RankConfig['register']> {
  if (!(config.weight >= 0 && config.weight <= 1 && config.smoothing > 0)) throw Error('Invalid register parameters');
  const cache = new WeakMap<object, ReturnType<typeof compileRegister>>();
  return (keys, lm) => {
    const weight = registerWeight(keys, config);
    if (!weight) return undefined;
    let score = cache.get(lm);
    if (!score) {
      score = compileRegister(config.model, word => lm.wordId(word));
      cache.set(lm, score);
    }
    return (a, b, c, base) => {
      const local = score(a, b, c, config.smoothing);
      if (!local) return base;
      return base + weight * (config.boostOnly ? local : local - base);
    };
  };
}
