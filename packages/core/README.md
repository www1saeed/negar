# @1irani/negar

**English** · [Deutsch](README.de.md) · [فارسی](README.fa.md)

Persian (Farsi) text normalization from [Negar](https://github.com/www1saeed/negar), as a small
library: pure functions, no dependencies, no network. Used by Negar itself and by
[AVA Negar](https://github.com/www1saeed/ava-negar) to clean up speech recognition output.

```sh
npm install @1irani/negar
```

```ts
import { fixPunctuation, fixSpacing, insertHalfSpaces, normalizePersian } from '@1irani/negar';

const raw = 'اين گوشي ها خيلي بزرگ تر از قبلي ها هستند , نه ?';
fixPunctuation(insertHalfSpaces(fixSpacing(normalizePersian(raw))));
// → 'این گوشی‌ها خیلی بزرگ‌تر از قبلی‌ها هستند، نه؟'
```

## API

| Export                      | What it does                                                                     |
| --------------------------- | -------------------------------------------------------------------------------- |
| `normalizeChars(text)`      | Arabic ي ى ك ة and Arabic-Indic digits → Persian; keeps the string length        |
| `cleanZwnj(text)`           | collapses repeated ZWNJ, removes it at word edges and after non-joining letters  |
| `normalizePersian(text)`    | `normalizeChars` + `cleanZwnj`                                                   |
| `toPersianDigits(text)`     | 0–9 → ۰–۹, decimal `٫` and thousands separator `٬`                               |
| `insertHalfSpaces(text)`    | می/نمی‌, ‌ها/‌های…, ‌تر/‌ترین, ‌ام/‌ای after silent ه                            |
| `fixPunctuation(text)`      | `, ; ? %` → `، ؛ ؟ ٪` after Persian text; spacing around punctuation             |
| `fixSpacing(text)`          | collapses spaces, trims lines, at most one empty line in a row                   |
| `mapPunctuation(char)`      | one Latin punctuation mark → its Persian form                                    |
| `ZWNJ`, `NON_JOINING`, `PUNCT_MAP` | constants                                                                 |

All functions are idempotent: applying them twice gives the same result as once. ESM only,
Node 18+ and all current browsers.

## Word suggestions: `@1irani/negar/suggest`

For text that is already Persian, such as speech recognizer output: for every word, the most
likely spelling, the alternatives, how sure the choice is and why. A separate entry point, because
it brings a word list (about 27,000 words with frequency ranks, ~430 KB as source) that the
normalization functions do not need; the list is parsed on first use.

```ts
import { applySuggestions, suggest } from '@1irani/negar/suggest';

const words = suggest('این موزوع دیگه خیلی مهم است');
// [{ text: 'این', best: 'این', confidence: 0.99, … },
//  { text: 'موزوع', best: 'موضوع', candidates: ['موزوع'], reasons: ['unknown', 'homophone'], … },
//  { text: 'دیگه', best: 'دیگه', candidates: ['دیگر'], reasons: ['colloquial'], … }, …]
applySuggestions('این موزوع', suggest('این موزوع')); // → 'این موضوع'
```

What it looks for:

- **Words that sound alike.** Speech recognizers confuse letters with the same sound: ت/ط,
  س/ص/ث, ز/ذ/ض/ظ, ه/ح, ق/غ and ا/ع/ء. A word outside the dictionary becomes the dictionary word
  that sounds the same (موزوع → موضوع), endings included (موزوعات → موضوعات). A known word stays,
  but its sound-alikes are offered, ranked by frequency and by frequent word pairs with its
  neighbours.
- **Unknown words** get similar frequent words as candidates: one letter off, a sound-alike
  letter plus a dropped vowel, or the same consonants with the long vowels dropped (بیمرستن →
  بیمارستان, کتبخنه → کتابخانه); for a misheard verb or noun the stem is corrected and the ending
  kept (فهمیتم → فهمیدم). The word itself is kept, since it may be a name; a close candidate
  makes it uncertain. With `mark: 'unknown'` every unknown word is uncertain.
- **Words run together or written apart:** هیچوقت → هیچ وقت / هیچ‌وقت, کتاب ها → کتاب‌ها.
  A merge suggestion spans both words.
- **Colloquial words** (دیگه, نیومدی, حقیقتیه, تهرون) get their written form (دیگر, نیامدی,
  حقیقتی است, تهران). This is not an error, so by default it is only a candidate.
- **Inflections** are recognized, so they are not taken for errors: کتاب‌هایمان, نرفته‌اند,
  بزرگ‌ترین, دانشجویان, بیا, نیامد, حتماً, هیچ‌وقت. At most two noun endings follow each other,
  so letter sequences such as کشتریم are not explained away as کش + تر + ی + م.

| Field        | Meaning                                                                      |
| ------------ | ---------------------------------------------------------------------------- |
| `start`, `end` | offsets in the text (end exclusive)                                        |
| `text`       | the word as written                                                          |
| `best`       | the most likely spelling (may differ from `text`)                            |
| `candidates` | other spellings, most likely first; `text` is among them when `best` differs |
| `confidence` | 0–1                                                                          |
| `reasons`    | `unknown`, `homophone`, `split`, `merge`, `colloquial`, `learned`            |
| `known`      | a dictionary word, a known inflection or a colloquial form                   |
| `uncertain`  | confidence below 0.75 and something to choose from: worth marking; with `mark: 'unknown'` also every unknown word kept as written |

Options: `colloquial: 'off' | 'offer' | 'replace'` (default `offer`), `maxCandidates` (default 6),
`mark: 'doubtful' | 'unknown'` (default `doubtful`; `unknown` also marks every word the dictionary
does not know, for recognizer output from unclear audio) and `learned(word, prev, next)`, a lookup
of corrections the user made before, with the neighbouring words as context as in Negar; the app
keeps its own storage.

`candidatesFor(word, { prev, next, max, colloquial })` gives other spellings for any word, also one
that looks right, most likely first: for a word the user wants to change although nothing marked
it. Also exported: `applySuggestions(text, words, keep?)`, `isKnownWord(word)` and `soundKey(word)`.

### Context model

```js
import { loadContextModel, suggest } from '@1irani/negar/suggest';

await loadContextModel(); // once, early: about 2.3 MB, a separate chunk for bundlers
suggest('رئیس دولت موت استعفا داد'); // موت is marked, with موقت offered (reason 'context')
```

`loadContextModel()` loads a word bigram model counted in a Persian news corpus. `suggest()` works
without it; once it has loaded, the suggestions also:

- weigh candidates by their neighbours;
- mark a word that sounds like another only when the context prefers the other (آمریکا next to
  امریکا, حرم next to هرم are no longer marked without evidence);
- flag a known word that hardly fits its neighbours when a similar word fits much better: the word
  is kept, `uncertain` and `reasons: ['context']`, with the better words as candidates. Words of
  two letters and other inflections of the same word (دیدم/دیده) are left alone.

`contextModelLoaded()` tells whether it has finished loading.

`npm run bench:suggest` in the repository measures how well misheard words are found and fixed.

## License

MIT. The word list comes from [hazm](https://github.com/roshan-research/hazm) (MIT); word
frequencies and pairs from the [Mozilla Common Voice](https://github.com/common-voice/common-voice)
Persian sentences (CC0 1.0); the context model from the
[Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download), Persian news corpus
2024 (CC BY 4.0, see `licenses/leipzig-corpora.txt`): only word and pair counts, no sentences.
