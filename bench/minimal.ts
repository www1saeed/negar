import { getDictionaryWords } from '../src/engine/dictionary';
import { DICTIONARY_VERBS } from '../src/engine/dictionaryData';
import { DEFAULT_LEXICON } from '../src/engine/lexicon';
import { ngramWords } from '../src/engine/ngramWords';
import type { ModelStore } from '../src/engine/ngram';
import dialogue from '../src/engine/colloquial.json';
import { packTables } from './pack';

// Fixed grammatical contexts. No names, corpus vocabulary or arbitrary phrase list.
const grammar = new Set(('از به برای در با تا که و یا اگر اما چون هم پس نه را رو این آن اون یک یه هر هیچ چه چرا چطور ' +
  'من تو او ما شما آنها اونا خود خیلی بیشتر فقط هنوز باید شاید میشه است هست بود شد نیست دارم داری داره داریم').split(' '));

function vocabulary() {
  const forms = [...getDictionaryWords(), ...dialogue.words, ...grammar];
  for (const { fa, alts } of DEFAULT_LEXICON.values()) forms.push(fa, ...alts);
  const words = new Set(forms.flatMap(ngramWords));
  const suffixes = ['م', 'ت', 'ش', 'مون', 'تون', 'شون', 'ها', 'های', 'ه', 'ی', 'یم', 'ین', 'ن'];
  for (const word of [...words]) {
    for (const suffix of suffixes) words.add(word + suffix);
  }
  for (const line of DICTIONARY_VERBS.trim().split('\n')) {
    for (const stem of line.trim().split('#').filter(Boolean)) {
      for (const prefix of ['', 'می', 'نمی', 'ب', 'ن']) {
        for (const ending of ['', 'م', 'ی', 'د', 'ه', 'یم', 'ید', 'ین', 'ند', 'ن'])
          words.add(prefix + stem + ending);
      }
    }
  }
  return words;
}

// Keep powers of two only. Never copy the input ID order, totals, or lookup index.
const bucket = (n: number) => n < 4 ? 0 : 2 ** Math.floor(Math.log2(n));

export function minimalModel(source: ModelStore, allowed = vocabulary()) {
  const words = ['<unk>', '<s>', '</s>'];
  const ids = [0, 1, 2];
  for (const word of [...allowed].sort()) {
    const id = source.wordId(word);
    if (id > 2 && bucket(source.unigram(id))) {
      words.push(word);
      ids.push(id);
    }
  }
  const uni = Uint32Array.from(ids, id => bucket(source.unigram(id)));
  const pairs: [number, number][] = [];
  for (let a = 1; a < words.length; a++) {
    if (a === 2) continue;
    const row: [number, number][] = [];
    function add(b: number) {
      const n = bucket(source.bigram(ids[a] * source.V + ids[b]));
      if (n) row.push([a * words.length + b, n]);
    }
    if (a === 1) add(1);
    else add(2);
    const boundary = row.length;
    // Disjoint left/right domains prevent chaining even two lexical pairs.
    if (a === 1 || grammar.has(words[a])) {
      for (let b = 3; b < words.length; b++) {
        if (a === 1 || !grammar.has(words[b])) add(b);
      }
    }
    // Never leave a single lexical continuation, even after filtering.
    if (row.length - boundary === 1) row.pop();
    for (const item of row) pairs.push(item);
  }
  // Only one lexical word between sentence markers, never three-word phrases.
  const boundaries: [number, number][] = [];
  for (let i = 3; i < words.length; i++) {
    const n = bucket(source.trigram((source.V + ids[i]) * source.V + 2));
    if (n) boundaries.push([(words.length + i) * words.length + 2, n]);
  }
  const bytes = packTables(words, uni, uni.reduce((a, b) => a + b, 0), pairs, boundaries);
  return { bytes, vocabulary: words.length, bigrams: pairs.length, standalone: boundaries.length };
}
