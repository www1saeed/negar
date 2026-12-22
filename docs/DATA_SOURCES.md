# Data sources and licenses

The two pair sources overlap. Of the 13,537 Common Voice pairs and 109,391 Leipzig pairs, 9,055 occur in both. The merged index contains **113,873 distinct directional pairs**. The dialogue and Minimal models use separate statistics. The [algorithm page](https://negar.1irani.com/en/algorithm/) obtains the index size from the engine after loading both sources.

| Source | What Negar distributes | Notice |
|---|---|---|
| [hazm](https://github.com/roshan-research/hazm/tree/master/hazm/data) | 27,123 normalized Persian words in frequency order and 690 past/present verb stem pairs in `dictionaryData.ts` | [MIT and copyright notice](../licenses/hazm.txt) |
| [Common Voice Persian sentence collection](https://github.com/common-voice/common-voice/tree/main/server/data/fa) | 13,537 frequent directional word pairs in `pairData.ts` and frequency ranks for 2,507 dictionary words in `frequencyData.ts` | [CC0 1.0 and source attribution](../licenses/common-voice.txt) |
| [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download), Persian news corpus 2024 (`fas_news_2024_1M`) | 109,391 frequent directional word pairs (count ≥ 10) in `leipzigPairData.ts`, loaded on demand and merged with the Common Voice pairs | [CC BY 4.0 and source attribution](../licenses/leipzig-corpora.txt) |
| Negar contributors | Curated lexicon, rules, examples and the authored quality benchmark | [MIT](../LICENSE) |
| Negar dialogue examples | 424 words and smoothed ranking from counts of single words, pairs and triples in 200 original Persian utterances | [MIT](../LICENSE) and [source notice](../licenses/colloquial.txt) |
| [V5 Minimal](MODEL_RIGHTS.md#v5-minimal) | Default offline aggregate, restricted to rounded frequency bands over project forms, grammatical pairs and boundaries | [CC BY-SA 4.0 and credits](../licenses/v5-minimal.txt) |
| [Vazirmatn](https://github.com/rastikerdar/vazirmatn), packaged by [Fontsource](https://fontsource.org/fonts/vazirmatn) | App and website font files. The desktop HTML embeds WOFF2. | [SIL Open Font License 1.1 and copyright notice](../licenses/vazirmatn.txt) |

The generated engine data ships with the web app, desktop HTML, and browser extension. The
website and standalone file carry the engine data and font notices. Extension packages carry
the app license and the relevant engine data notices as files. The extension ships no bundled font.
The [model rights review](MODEL_RIGHTS.md) records why the larger V5 table stays local.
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

## Candidate corpora for issue #37

The comparison covers the releases and snapshots linked below. Sizes are upstream estimates
or download sizes, as indicated. Register, noise and integration effort are desk-review
estimates. Benchmark gains and the quality of extracted data still require measurement.
See [issue #37](https://github.com/www1saeed/negar/issues/37) and the [benchmark provenance rules](BENCHMARK.md#provenance-and-license).

| Source | License and provenance | Redistribution of word lists, frequencies or pairs | Size and register | Quality and integration effort | Recommendation |
|---|---|---|---|---|---|
| hazm updates | MIT for the upstream repository. Check the provenance of each additional resource before import. [Releases](https://github.com/roshan-research/hazm/releases), [lexical files](https://github.com/roshan-research/hazm/tree/master/hazm/data), [license](https://github.com/roshan-research/hazm/blob/master/LICENSE) | Keep the upstream notice for covered data. Pin the source revision and check for additional notices. | The current Negar extract has 27,123 words and 690 stem pairs. Upstream also has informal word and verb lists. The count of usable additions is unknown. | Low effort for a normalized diff of the existing files. Informal variants need separate review for ambiguity and duplicate spellings. | **Shipping candidate.** Compare upstream revisions and add only entries that improve coverage without regressing existing conversions. |
| Common Voice Persian, Scripted Speech 27.0 | CC0 1.0. [Release catalog](https://commonvoice.mozilla.org/az/datasets), [contribution terms](https://commonvoice.mozilla.org/terms/en.html) | The CC0 text can be used for derived counts. Record the release and retain source attribution in Negar. | 10.46 GB for the published speech package. Unique transcript count needs measuring. Prompted read speech with mixed sentence sources. | Medium effort. Deduplicate transcript text, normalize it, and compare the resulting coverage with the existing sentence collection. Repeated recordings of a prompt should not inflate its count. | **Shipping candidate.** Evaluate unique transcripts for frequency ranks and pairs. Keep the existing data unless the benchmark improves. |
| Persian Wikipedia | Wikimedia contributor text is generally CC BY-SA 4.0, with reuse details and imported-content exceptions. [Terms of Use, section 7](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use), [dump index](https://dumps.wikimedia.org/fawiki/latest/) | Preserve attribution and apply share-alike where the published extract is adapted material. Review the specific aggregate and underlying rights before distributing counts. | December 2026 articles dump about 1.5 GB compressed. Encyclopedic, predominantly formal prose. | High effort. Strip markup and templates, filter names and boilerplate, and check bias toward encyclopedic language. | **Local analysis.** Use as a formal-text comparator if more coverage is needed. |
| Persian Wiktionary | Wikimedia text reuse terms apply. Check imported content at entry level. [Terms of Use, section 7](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use), [project statistics](https://meta.wikimedia.org/wiki/Wiktionary/fa) | Review attribution and share-alike for a published lexicon extract. Assess aggregate counts independently of text or entry reuse. | Roughly 115,000 entries across languages on the Persian edition. Dictionary register with varied usage labels. | Medium to high effort. Select Persian sections, distinguish lemmas from forms, and normalize templates and spelling. Entry counts cannot establish usage frequency. | **Local analysis.** Cross-check candidate spellings and lemmas. |
| Tatoeba Persian | The standard sentence export is CC BY 2.0 FR. [Downloads](https://tatoeba.org/en/downloads), [attribution guidance](https://en.wiki.tatoeba.org/articles/show/faq), [language statistics](https://tatoeba.org/en/stats/sentences_by_language) | Preserve sentence IDs and author information for reused text and credit the source and license. Use a separately attributed benchmark split for reused or adapted sentences. | About 32,000 Persian sentences. Short conversational and translated examples alongside formal examples. | Low to medium effort. Screen translation artifacts, duplicates and ambiguous targets. Author Finglish inputs and check for overlap with existing evaluation data. | **Benchmark candidate.** Pilot a small, attributed held-out split. |
| OSCAR 23.01 Persian | CC0 covers metadata and annotations. The publisher identifies the text as Common Crawl content with underlying rights. [Dataset card and access terms](https://huggingface.co/datasets/oscar-corpus/OSCAR-2301) | No blanket redistribution permission for the crawled text. Release of a derived table would require review of the proposed extraction and its provenance. | Publisher reports 9.6 billion space-separated words and 93.2 GB for Persian. Mixed web register. | High effort. Sample before processing and inspect duplication, boilerplate, language identification and malformed text. | **Local analysis only where the applicable terms permit it.** Low priority. |
| CC-100 Persian | Built from 2018 Common Crawl snapshots. The corpus preparer makes no rights claim over preparation. Underlying web content has its own rights. [Corpus index](https://data.statmt.org/cc-100/), [Common Crawl terms](https://commoncrawl.org/terms-of-use) | No corpus-wide clearance for the underlying text or for publishing the proposed derived tables. | Persian download listed at 20 GB. Mixed web register. | High effort. Audit samples for duplicates, boilerplate and older web language before considering any counts. | **Local analysis only where permitted.** Low priority. |
| MADLAD-400 Persian | ODC-By 1.0 covers database rights and requires attribution. Rights in individual Common Crawl documents must be assessed separately. [Dataset card](https://huggingface.co/datasets/allenai/MADLAD-400), [paper](https://proceedings.neurips.cc/paper_files/paper/2023/file/d49042a5d49818711c401d34172f9900-Paper-Datasets_and_Benchmarks.pdf), [license](https://opendatacommons.org/licenses/by/1-0/) | Attribute the database where required and review content rights and the proposed aggregate before release. | Publisher's audit table lists about 23.1 million Persian documents considered. Mixed web register. | High effort. Sample the clean split and obtain a Persian-language quality review before processing at scale. | **Local analysis only where permitted.** Preferred of the three web crawls if broader coverage warrants a pilot. |
| UD Persian Seraji | CC BY-SA 4.0 for the UD release. [Treebank metadata and statistics](https://universaldependencies.org/treebanks/fa_seraji/) | Preserve attribution and share-alike for released adaptations. Review any proposed derived frequency or pair table separately. | About 152,000 tokens. News, fiction, medical, legal, nonfiction and some spoken material. | Low to medium effort. CoNLL-U annotations support targeted segmentation checks. The size limits rare-pair coverage. | **Benchmark candidate.** Use a separately attributed test set for tokenization, clitics and half-spaces. |
| UD Persian PerDT | CC BY-SA 4.0 for the UD release. [Treebank metadata and statistics](https://universaldependencies.org/treebanks/fa_perdt/) | Preserve attribution and share-alike for released adaptations. Review any proposed derived frequency or pair table separately. | About 494,000 tokens. News, fiction, academic text, blogs and other written genres. | Low to medium effort. Normalize multiword tokens and align the annotation with Negar's output conventions. | **Benchmark candidate.** Use a separately attributed test set for segmentation and inflected forms. |
| Bijankhan corpus | The hazm maintainers describe the available corpus as noncommercial research use with citation. Confirm terms with the distributor for the exact copy. [hazm corpus guide](https://virgool.io/product-hazm/%D9%85%D8%B9%D8%B1%D9%81%DB%8C-%D9%BE%DB%8C%DA%A9%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C-%D9%85%D9%87%D9%85-%D8%B2%D8%A8%D8%A7%D9%86-%D9%81%D8%A7%D8%B1%D8%B3%DB%8C-%D8%A8%D8%AE%D8%B4-%D8%AF%D9%88%D9%85-khut0llqitex) | No verified permission for Negar to redistribute text or derived data from this corpus. The UD Seraji license applies to its own release. | About 2.6 million tagged words across written genres. | Medium effort. Normalize historic segmentation and tag conventions. | **Local research only under the verified terms.** Prefer UD Seraji for a publishable benchmark. |
| Peykare | No redistribution terms verified for the larger Peykare release. Confirm the exact edition and terms with its distributor. [Corpus description](https://api.pageplace.de/preview/DT0400.9783110619225_A46870761/preview-9783110619225_A46870761.pdf#page=25) | No verified permission to distribute text or derived counts. | Published description reports 35,058 texts and over 100 million words, with formal and informal varieties. | High effort. Obtain a licensed copy and validate normalization, labels and genre balance. | **Defer.** Consider local research once access and use terms are verified. |
| Finglish-To-Persian-Dataset-Large | Publisher labels it Apache-2.0 and describes rule- and dictionary-generated pairs. The source-text and dictionary rights need verification for the exact snapshot. [Dataset card](https://huggingface.co/datasets/Arshia82sbn/Finglish-To-Persian-Dataset-Large) | Verify source provenance and applicable notices before publishing selected pairs or derived entries. | The card describes about 9.85 million pairs. The viewer reports 14.3 million rows, so pin and count the chosen revision. Synthetic Finglish with Persian target sentences. | Medium to high effort. Sample and deduplicate, check pronunciation variants and ambiguous targets, and screen for benchmark overlap. Generated inputs reflect the generator's spelling conventions. | **Local stress testing after provenance review.** Keep results separate from the human-authored benchmark. |

### Recommended order

1. Keep the shipped hazm, Common Voice and Leipzig extracts as the baseline. Leipzig pair
   counts and attribution are documented above. Evaluate the hazm delta and deduplicated
   Common Voice transcripts first for changes to shipped data.
2. Start benchmark expansion with a small Tatoeba pilot. Use the UD treebanks for focused
   segmentation tests where their annotations provide a reference. Pin source revisions
   and record source IDs, licenses and attribution for every published extract.
3. Before replacing a handwritten context rule, compare the current engine, the engine
   with the rule disabled, and the proposed data-backed replacement on the same fixtures
   and held-out examples. Record coverage, exact match, CER and WER by category, package
   size and cold index setup. Keep the rule if its cases are insufficiently covered or
   the replacement regresses supported readings.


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
