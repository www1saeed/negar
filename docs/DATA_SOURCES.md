# Data sources and licenses

| Source | What Negar distributes | Notice |
|---|---|---|
| [hazm](https://github.com/roshan-research/hazm/tree/master/hazm/data) | 27,123 normalized Persian words in frequency order and 690 past/present verb stem pairs in `dictionaryData.ts` | [MIT and copyright notice](../licenses/hazm.txt) |
| [Common Voice Persian sentence collection](https://github.com/common-voice/common-voice/tree/main/server/data/fa) | 13,537 frequent directional word pairs in `pairData.ts` and frequency ranks for 2,507 dictionary words in `frequencyData.ts` | [CC0 1.0 and source attribution](../licenses/common-voice.txt) |
| Negar contributors | Curated lexicon, rules, examples and the authored quality benchmark | [MIT](../LICENSE) |
| [Vazirmatn](https://github.com/rastikerdar/vazirmatn), packaged by [Fontsource](https://fontsource.org/fonts/vazirmatn) | App and website font files. The desktop HTML embeds WOFF2. | [SIL Open Font License 1.1 and copyright notice](../licenses/vazirmatn.txt) |

The generated engine data ships with the web app, desktop HTML, and browser extension. The
website and standalone file carry the engine data and font notices. Extension packages carry
the app license and both engine data notices as files. The extension ships no bundled font.
The benchmark dataset and reports are source-repository files. Runtime builds do not need them.

The raw hazm lists and Common Voice sentences are inputs to local regeneration. Negar does
not distribute the source lists, sentences or audio in its application artifacts. Pairs and
frequency ranks contain dictionary IDs. The engine checks a word-list fingerprint before using
those IDs, so datasets built against a different list are ignored.

## Regenerate the data

Use locally checked-out upstream revisions and record the revisions in the change that replaces
the generated files. For the Common Voice generators, point to the Persian sentence-text folder.

```sh
node scripts/build-dictionary.mjs /path/to/words.dat /path/to/verbs.dat
node scripts/build-pairs.mjs /path/to/common-voice/server/data/fa
node scripts/build-frequencies.mjs /path/to/common-voice/server/data/fa
npm test
npm run bench -- --compare bench/results/v1.0.0.json
```

Regenerate both Common Voice files after changing the dictionary. A new source needs a license
that permits redistribution of the material used and a source and license record in `licenses/`.
See the [benchmark dataset rules](BENCHMARK.md#provenance-and-license) for evaluation examples.
