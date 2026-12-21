// Builds always use this empty vocabulary. Only tests and the accuracy benchmark
// can explicitly substitute a local model.
export const META = { vocabulary: 0, token_events: 0, unigrams: 0, bigrams: 0, trigrams: 0 };
export const WORDS = '';
export const UNIGRAM = '';
export const BIGRAM = '';
export const TRIGRAM = '';
