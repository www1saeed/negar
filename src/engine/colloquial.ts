import data from './colloquial.json';
import { OfflineLM } from './ngram';
import { registerCounts } from './register';

/** Project-authored Persian dialogue counts. No external vocabulary or candidate expansion. */
function createModel() {
  const ids = new Map(data.words.map((word, i) => [word, i + 3]));
  const { radix, total, uni, bi, tri, score } = registerCounts(data);
  class ColloquialLM extends OfflineLM {
    override evidence(a: number, b: number, c: number) {
      return 0.9 * score(a, b, c, 8);
    }
  }
  return new ColloquialLM({
    V: radix, events: total,
    wordId: word => ids.get(word) ?? 0,
    lookup: () => [],
    unigram: id => uni.get(id) ?? 0,
    bigram: id => bi.get(id) ?? 0,
    trigram: id => tri.get(id) ?? 0,
  });
}

let model: OfflineLM | undefined;
export function getColloquialLM(): OfflineLM {
  return model ??= createModel();
}

/** Boundary counts alone must not change unrelated words in a long phrase. */
export function supportedReadings(lm: OfflineLM, tokens: number[][][]) {
  const pair = (a: number, b: number) => a !== 0 && b !== 0 && lm.counts(0, a, b).b > 0;
  return tokens.map((list, i) => list.map(words => {
    if (list.length === 1) return false;
    return (i > 0 && tokens[i - 1].some(left => pair(left.at(-1)!, words[0]))) ||
      (i + 1 < tokens.length && tokens[i + 1].some(right => pair(words.at(-1)!, right[0])));
  }));
}
