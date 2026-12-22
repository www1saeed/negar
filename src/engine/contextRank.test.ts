import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_RANK, rankContext } from './contextRank';
import { Dictionary } from './dictionary';
import { pinglishToPersian, type Segment } from './engine';
import { parseLexicon, withDictionary } from './lexicon';
import { getOfflineLM } from './ngram';

// Make a competing reading overwhelmingly likely even on builds without data.
// The original is attested in isolation, but the competing spelling is more frequent.
const competing = new Set(['صفر', 'سرد', 'خوبی', 'سوال']);
const model = {
  start: 1,
  end: 2,
  lookup: () => [],
  tokens: (word: string) => [word === 'سفر' ? 3 : competing.has(word) ? 4 : 5],
  evidence: (_a: number, _b: number, c: number) => c === 4 ? 100 : 0,
  counts: (a: number, b: number, c: number) => ({
    u: c === 4 ? 100 : 1,
    b: 0,
    t: a === 1 && (b === 3 || b === 4) && c === 2 ? 1 : 0,
  }),
};

vi.mock('./ngram', async (importOriginal) => ({
  ...await importOriginal<typeof import('./ngram')>(),
  getOfflineLM: vi.fn(() => model),
}));

describe('context evidence at word boundaries', () => {
  it.each([
    ['daftaro', 'دفتر', 'دفترو', 'دفطرو'],
    ['daftaresham', 'دفتر', 'دفترشم', 'دفطرشم'],
    ['daftarasham', 'دفتر', 'دفترشم', 'دفتراشم'],
  ])('checks generated contractions against a lexical stem for %s', (key, stem, valid, invalid) => {
    const lex = withDictionary(parseLexicon('daftar = ' + stem), new Dictionary([]));
    const word: Segment = { kind: 'word', source: 'rule', key, src: key,
      base: stem, auto: stem, candidates: [stem, valid, invalid] };
    const tokens = vi.spyOn(model, 'tokens');
    try {
      rankContext([word], lex, 'zwnj');
      expect(tokens).toHaveBeenCalledWith(valid);
      expect(tokens).not.toHaveBeenCalledWith(invalid);
    } finally {
      tokens.mockRestore();
    }
  });

  const lexicon = parseLexicon('safar = سفر | صفر\nin = این');
  const convert = (input: string) => pinglishToPersian(input, { lexicon });

  it('opens the model only when a phrase has a choice of readings', () => {
    vi.mocked(getOfflineLM).mockClear();
    expect(convert('in')).toBe('این');
    expect(pinglishToPersian('safar', { lexicon, lookup: () => 'سَفَر' })).toBe('سَفَر');
    expect(getOfflineLM).not.toHaveBeenCalled();
    convert('in safar');
    expect(getOfflineLM).toHaveBeenCalledOnce();
  });

  it('keeps an attested isolated reading across punctuation and line breaks', () => {
    expect(convert('safar')).toBe('سفر');
    expect(convert('in (safar)')).toBe('این (سفر)');
    expect(convert('in\nsafar')).toBe('این\nسفر');
  });

  it('allows a contextual switch within a phrase and honors the explicit fallback', () => {
    expect(convert('in safar')).toBe('این صفر');
    expect(pinglishToPersian('in safar', { lexicon, contextRank: { ...DEFAULT_RANK, lm: false } })).toBe('این سفر');
  });

  it('keeps a learned override even when the model favors another reading', () => {
    const lookup = (key: string) => key === 'safar' ? 'سَفَر' : undefined;
    expect(pinglishToPersian('in safar', { lexicon, lookup })).toBe('این سَفَر');
  });

  it('retains the clause-final copula and the adjective in an Ezafe chain', () => {
    expect(pinglishToPersian('hava sarde')).toBe('هوا سرده');
    expect(pinglishToPersian('doste khube man')).toBe('دوست خوب من');
  });

  it('requires phrase evidence to replace a hamza spelling', () => {
    expect(pinglishToPersian('in soal')).toBe('این سؤال');
  });
});
