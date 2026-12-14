# Data sources and licenses

| Source | What Negar distributes | Notice |
|---|---|---|
| [hazm](https://github.com/roshan-research/hazm/tree/master/hazm/data) | 27,123 normalized Persian words in frequency order and 690 past/present verb stem pairs in `dictionaryData.ts` | [MIT and copyright notice](../licenses/hazm.txt) |
| [Common Voice Persian sentence collection](https://github.com/common-voice/common-voice/tree/main/server/data/fa) | 13,537 frequent directional word pairs in `pairData.ts` and frequency ranks for 2,507 dictionary words in `frequencyData.ts` | [CC0 1.0 and source attribution](../licenses/common-voice.txt) |
| [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download), Persian news corpus 2024 (`fas_news_2024_1M`) | 109,127 frequent directional word pairs (count ≥ 10) in `leipzigPairData.ts`, loaded on demand and merged with the Common Voice pairs | [CC BY 4.0 and source attribution](../licenses/leipzig-corpora.txt) |
| Negar contributors | Curated lexicon, rules, examples and the authored quality benchmark | [MIT](../LICENSE) |
| [Vazirmatn](https://github.com/rastikerdar/vazirmatn), packaged by [Fontsource](https://fontsource.org/fonts/vazirmatn) | App and website font files. The desktop HTML embeds WOFF2. | [SIL Open Font License 1.1 and copyright notice](../licenses/vazirmatn.txt) |

The generated engine data ships with the web app, desktop HTML, and browser extension. The
website and standalone file carry the engine data and font notices. Extension packages carry
the app license and the three engine data notices as files. The extension ships no bundled font.
The benchmark dataset and reports are source-repository files. Runtime builds do not need them.

The raw hazm lists, Common Voice sentences and Leipzig corpus files are inputs to local regeneration. Negar does
not distribute the source lists, sentences or audio in its application artifacts. Pairs and
frequency ranks contain dictionary IDs. The engine checks a word-list fingerprint before using
those IDs, so datasets built against a different list are ignored.

The Leipzig pairs are a separate chunk in the web build. The app loads it after startup, and the
PWA precaches it for offline use. Until it arrives, conversion uses the Common Voice pairs only.
The standalone HTML and the extension inline the pairs; the extension service worker cannot load
modules on demand. The Leipzig corpus has no ZWNJ, so `build-leipzig-pairs.mjs` maps a joined
spelling such as میکنند to the one dictionary word that differs from it only by ZWNJ. The
Wortschatz Leipzig team confirmed in December 2026 that derived data may be published under MIT
with attribution (#37). Leipzig word frequencies were evaluated as well and are not used: they did
not improve the benchmark.

## Regenerate the data

Use locally checked-out upstream revisions and record the revisions in the change that replaces
the generated files. For the Common Voice generators, point to the Persian sentence-text folder.

```sh
node scripts/build-dictionary.mjs /path/to/words.dat /path/to/verbs.dat
node scripts/build-pairs.mjs /path/to/common-voice/server/data/fa
node scripts/build-frequencies.mjs /path/to/common-voice/server/data/fa
node scripts/build-leipzig-pairs.mjs /path/to/fas_news_2024_1M
npm test
npm run bench -- --compare bench/results/v1.0.0.json
```

Regenerate the Common Voice and Leipzig files after changing the dictionary. A new source needs a license
that permits redistribution of the material used and a source and license record in `licenses/`.
See the [benchmark dataset rules](BENCHMARK.md#provenance-and-license) for evaluation examples.
