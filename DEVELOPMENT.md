# Negar 1.3.0 development baseline

For the current configuration, see the [research report](docs/RESEARCH.md) and [performance guide](docs/PERFORMANCE.md). The sections below preserve the original experiments, including superseded candidates.

Branch `develop/negar-v1.3.0` starts at `v1.2.1` (`d1e5c49618a1649d797a421bd294009fc3c20275`).
The baseline used the unmodified engine. Measurements used Windows, Node 24.19.0,
npm 11.17.0 and Python 3.13.15.

> **Measurement correction for [PR #87](https://github.com/www1saeed/negar/pull/87).**
> The earlier V3 and V5 historical scores below include vocabulary and phrase
> overrides overlapping the development set. Use the remeasurement at the end
> for the current decoder. These 500 examples cannot establish generalization.

## Checks

| Command | Result |
|---|---|
| `npm ci` | 91 packages installed, 92 audited, 0 vulnerabilities reported |
| `npm test` | 854 tests passed across 23 files |
| `npm run typecheck` | Both TypeScript projects passed |
| `npm run bench` | 672 items in 285 ms including setup. The JSON report was byte-identical after adding the historical option. |
| `npm run bench -- --historical` | 500 unique predictions scored against all 500 reference IDs |
| `npm run build` | Desktop and web builds passed |
| `npm run bench:performance` | Both CPU profiles completed |

The sandbox blocked the initial Vitest worker launch (`spawn EPERM`). The rerun passed.
Vite warned about import compatibility with its future native config loader. The project uses the bundle loader.

## Accuracy

Both runs used Leipzig pairs, Persian digits and ZWNJ for the perfect ending.
Official percentages use the rounded ratios in `bench/results/latest.json`.

| Dataset | Exact | EM (%) | CER (%) | WER (%) |
|---|---:|---:|---:|---:|
| negar-bench 1.1.0 | 639/672 | 95.09 | 0.84 | 2.45 |
| Historical S1 | 55/100 | 55 | 3.2169 | 12.2383 |
| Historical S2 | 20/100 | 20 | 6.3222 | 19.4639 |
| Historical S3 | 29/100 | 29 | 5.4634 | 14.9942 |
| Historical S4 | 28/100 | 28 | 5.4061 | 16.0521 |
| Historical S5 | 29/100 | 29 | 4.8019 | 14.0553 |
| Historical total | 161/500 | 32.2 | 5.1501 | 15.5464 |

Official ZWNJ precision, recall and F1 were 100.0%, 99.4% and 99.7%.
There were no orthography issues or punctuation edits.

The historical run requires the local `bench/local/historical_regression_500.tsv`
and adjacent `score_outputs.py`. Set `PYTHON` if Python 3 is unavailable as `python`.
The exporter writes actual engine predictions to the ignored `bench/results/latest.historical.tsv`
with columns `id` and `output`. The scorer normalizes characters, ignores spacing for EM
and CER, and splits words on whitespace for WER. It counted 849 character edits and 643 word edits.
These five previously used sets measure development regressions. Keep their results separate
from the official scores and reserve independent data for holdout evaluation.

## Performance

Chrome 159.0.8154.112 after a fresh build. Medians from five setup runs and three editor sessions
per profile. The second profile simulates slower CPU performance on the same machine.

| Measurement | Desktop | 4× CPU slowdown |
|---|---:|---:|
| Module load (ms) | 53.2 | 95.4 |
| Index setup (ms) | 42.8 | 263.8 |
| First conversion (ms) | 30.8 | 192.1 |
| Leipzig pairs (ms) | 56.5 | 195.7 |
| Heap before / after Leipzig pairs (MiB) | 5.7 / 5.9 | 5.7 / 5.9 |
| Editor ready (ms) | 342.7 | 2005.0 |
| Edit 100 words (ms) | 3.6 | 28.0 |
| Edit 1,000 words (ms) | 3.4 | 24.8 |
| Edit 10,000 words (ms) | 7.5 | 50.4 |

| Bundle | Bytes | Gzip bytes |
|---|---:|---:|
| Desktop HTML | 1,190,250 | 525,033 |
| Web entry JS | 833,167 | 288,216 |
| Leipzig pairs JS | 201,641 | 131,237 |

## Cumulative V2 + V3 patch

Baseline commit `162ab5e` contains the measurements above. The initial `git apply --check`
failed at `src/engine/engine.ts:8` because the patch used explicit TypeScript extensions.
After removing those extensions from import and re-export paths, the check passed.
The cumulative patch was applied once. A reverse check passed against all seven files.
No other engine changes or model overlays were included. The package version remains 1.2.1.

### Verification

- `npm test` passed all 854 tests in 23 files, including learned corrections and stems.
- `npm run typecheck` and `npm run build` passed.
- `npm run bench:performance -- --offline-check` passed offline PWA navigation and standalone file conversion.
- `npm run bench -- --compare bench/results/latest.baseline.json` produced identical outputs
  for all 672 cases. The run took 312 ms including setup, up from 285 ms.
- `npm run bench -- --historical` scored 500 predictions. The comparison used local copies
  of the original JSON and prediction TSV saved before rerunning the benchmarks.

### Accuracy comparison

| Metric | Baseline | Patch | Change (percentage points) |
|---|---:|---:|---:|
| Official EM | 95.09% | 95.09% | 0 |
| Official CER | 0.84% | 0.84% | 0 |
| Official WER | 2.45% | 2.45% | 0 |
| Historical EM | 32.2% | 45.4% | +13.2 |
| Historical CER | 5.1501% | 4.0643% | −1.0858 |
| Historical WER | 15.5464% | 13.0319% | −2.5145 |

| Historical set | Baseline exact | Patch exact | Patch CER (%) | Patch WER (%) |
|---|---:|---:|---:|---:|
| S1 | 55 | 98 | 0.1177 | 4.0258 |
| S2 | 20 | 27 | 5.3695 | 17.4825 |
| S3 | 29 | 35 | 4.8913 | 13.8408 |
| S4 | 28 | 35 | 4.7201 | 14.3167 |
| S5 | 29 | 32 | 4.1417 | 12.9032 |
| Total | 161 | 227 | 4.0643 | 13.0319 |

After normalization, 67 cases became exact and one previously exact case (`S4-094`)
regressed. Character edits fell from 849 to 670 and word edits from 643 to 539.
S1 accounts for 43 of the 66 net gains. These results cover previously used examples only.

### Performance comparison

`npm run bench:performance` used the same Chrome version and profiles after rebuilding.
Each cell shows baseline → patch. Timings vary between runs.

| Measurement | Desktop | 4× CPU slowdown |
|---|---:|---:|
| Module load (ms) | 53.2 → 51.5 | 95.4 → 102.0 |
| Index setup (ms) | 42.8 → 40.5 | 263.8 → 268.0 |
| First conversion (ms) | 30.8 → 32.9 | 192.1 → 237.5 |
| Leipzig pairs (ms) | 56.5 → 61.5 | 195.7 → 223.5 |
| Heap before Leipzig pairs (MiB) | 5.7 → 5.9 | 5.7 → 5.9 |
| Heap with Leipzig pairs (MiB) | 5.9 → 6.1 | 5.9 → 6.1 |
| Editor ready (ms) | 342.7 → 357.1 | 2005.0 → 2123.6 |
| Edit 100 words (ms) | 3.6 → 3.6 | 28.0 → 32.1 |
| Edit 1,000 words (ms) | 3.4 → 3.0 | 24.8 → 25.9 |
| Edit 10,000 words (ms) | 7.5 → 7.1 | 50.4 → 54.9 |

Desktop HTML grew by 8,281 bytes to 1,198,531 bytes (528,416 gzip).
The web entry grew by 8,281 bytes to 841,448 bytes (291,407 gzip).
The Leipzig bundle stayed unchanged.

## Step 3 — Initial local V5 evaluation before #81 fixes

Release plan [#86](https://github.com/www1saeed/negar/issues/86). V3 is commit
`a7ab82b`. The table below describes the **local build with the model**.
These early measurements used a local model that previously took precedence
at build time. Current builds always use the empty module. See the opt-in
instructions below for local tests and accuracy measurements. To disable
the model within an opted-in run, pass `contextRank: { ...DEFAULT_RANK, lm: false }`.
Setting `contextRank: false` disables the entire ranking pass.

The original file and local copy each measured 15,044,737 bytes and matched SHA-256
`2d3771c881b74668d1af1ac8869c677280420280135441f58ea537d67708f08e`.
No training or model edits were performed. The decoder uses the supplied weights.
Integration changes cover import paths, an unused binding and missing-model fallback.

### Checks and release blockers

- With V5, `npm test` passed 830/854 twice. Failures cover dictionary and Ezafe
  behavior (20), Leipzig pairs (1) and quality cases (3), including names and spelling.
  Existing assertions remain unchanged. See [#81](https://github.com/www1saeed/negar/issues/81).
- The existing learned-correction and stem tests passed. A separate smoke check
  with fetch blocked verified a learned override with the model enabled and disabled.
- `npm run typecheck`, `npm run build` and `npm run build:extension` passed.
  The web build warned about chunk size. Local extension archives measured
  9,892,328 bytes (Chromium) and 9,892,423 bytes (Firefox).
- `npm run bench:performance -- --offline-check` passed PWA navigation and
  standalone file conversion with networking disabled during conversion.
- An isolated checkout of the staged files without model data passed 854/854 tests,
  type checking, desktop, web and extension builds. All 672 outputs matched V3.

### Accuracy with Leipzig pairs

| Metric | 1.2.1 | V3 | V5 |
|---|---:|---:|---:|
| Official exact | 639/672 | 639/672 | 643/672 |
| Official EM | 95.09% | 95.09% | 95.68% |
| Official CER | 0.84% | 0.84% | 0.72% |
| Official WER | 2.45% | 2.45% | 2.03% |
| Historical exact | 161/500 | 227/500 | 262/500 |
| Historical EM | 32.2% | 45.4% | 52.4% |
| Historical CER | 5.1501% | 4.0643% | 3.5123% |
| Historical WER | 15.5464% | 13.0319% | 11.4362% |

`npm run bench` reported ten improvements and four regressions against V3
(`ezafe-024`, `names-001`, `numpunct-008`, `numpunct-030`). V3 and 1.2.1 had
identical official outputs. ZWNJ F1 remained 99.7% with zero orthography or punctuation errors.

`npm run bench -- --historical` measured 579 character edits and 473 word edits.
V5 gained 37 exact matches and lost two against V3, and gained 104 and lost three
against 1.2.1. The five development sets yielded 98, 36, 43, 42 and 43 exact matches.
Independent evaluation remains pending.

### Performance with the local model

Same Chrome version and measurement protocol as above. Timing columns show milliseconds.

| Measurement | 1.2.1 | V3 | V5 |
|---|---:|---:|---:|
| Official benchmark including setup | 285 | 312 | 770 |
| Desktop module load | 53.2 | 51.5 | 462.5 |
| Desktop index setup | 42.8 | 40.5 | 40.7 |
| Desktop first conversion | 30.8 | 32.9 | 388.8 |
| Desktop Leipzig pairs | 56.5 | 61.5 | 74.9 |
| Desktop editor ready | 342.7 | 357.1 | 603.7 |
| Desktop edits, 100 / 1,000 / 10,000 words | 3.6 / 3.4 / 7.5 | 3.6 / 3.0 / 7.1 | 4.6 / 3.2 / 7.8 |
| 4× module load | 95.4 | 102.0 | 547.6 |
| 4× index setup | 263.8 | 268.0 | 273.8 |
| 4× first conversion | 192.1 | 237.5 | 2361.0 |
| 4× Leipzig pairs | 195.7 | 223.5 | 307.1 |
| 4× editor ready | 2005.0 | 2123.6 | 2076.2 |
| 4× edits, 100 / 1,000 / 10,000 words | 29.1 / 24.8 / 50.4 | 32.1 / 25.9 / 54.9 | 34.1 / 28.7 / 55.9 |
| JS heap before / after Leipzig pairs (MiB, both profiles) | 5.7 / 5.9 | 5.9 / 6.1 | 15.3 / 15.4 |
| Desktop HTML (bytes) | 1,190,250 | 1,198,531 | 16,142,064 |
| Web entry (bytes) | 833,167 | 841,448 | 15,784,962 |

Heap figures measure JavaScript heap after garbage collection, excluding overall process
memory. V5 desktop HTML and web entry measured 9,752,200 and 9,515,939 bytes gzip.

### Data review — distribution blocked

The supplied frequency artifact is marked [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The provenance identifies [PerDT](https://universaldependencies.org/treebanks/fa_perdt/),
[Seraji](https://universaldependencies.org/treebanks/fa_seraji/) and
[PQuAD](https://github.com/AUT-NLP/PQuAD) as CC BY-SA 4.0 and
[iPerUDT](https://github.com/royakabiri/iPerUDT) as CC0. Verify attribution and revision
histories for Wikipedia extracts from [PersianQA](https://github.com/sajjjadayobi/PersianQA).
The provenance says the GPL repository's QA annotations were excluded.

[PeQa](https://github.com/ZahraArshia/PeQa), [ParsTwiNER](https://github.com/overfit-ir/parstwiner)
and [Shekasteh](https://github.com/rasoolims/Shekasteh) display MIT repository licenses.
The review did not establish rights for underlying posts, subtitles or novels.
Keep the model, source corpora and model-bearing packages local pending source rights,
privacy, platform terms and attribution review in [#82](https://github.com/www1saeed/negar/issues/82).

## Step 3 follow-up — Decoder regressions in [#81](https://github.com/www1saeed/negar/issues/81)

The original V5 decoder could override a well-supported isolated reading using
sentence-boundary counts. Frequent spellings could also erase a typed ending,
replace an adjective in an Ezafe chain or change the noun carrying written Ezafe.
One-sided context could displace a canonical hamza spelling.

The decoder now checks candidate eligibility against the V3 reading before beam
scoring. Isolated replacements need standalone evidence and a phonetic fit at
least as good as the original. The decoder shares the phrase parser's Ezafe
classification, preserves clause-final copulas and requires evidence from the
surrounding phrase to drop hamza. The model checksum, weights, existing assertions
and benchmark references are unchanged.

| Metric | 1.2.1 | V3 | Initial V5 | Corrected V5 |
|---|---:|---:|---:|---:|
| Official exact | 639/672 | 639/672 | 643/672 | 647/672 |
| Official EM | 95.09% | 95.09% | 95.68% | 96.28% |
| Official CER | 0.84% | 0.84% | 0.72% | 0.65% |
| Official WER | 2.45% | 2.45% | 2.03% | 1.75% |
| Historical exact | 161/500 | 227/500 | 262/500 | 263/500 |
| Historical EM | 32.2% | 45.4% | 52.4% | 52.6% |
| Historical CER | 5.1501% | 4.0643% | 3.5123% | 3.4941% |
| Historical WER | 15.5464% | 13.0319% | 11.4362% | 11.3636% |

Only four official outputs changed from initial V5. All four now match exactly
(`ezafe-024`, `names-001`, `numpunct-008`, `numpunct-030`). All ten official
improvements over V3 remain. Historical errors dropped from 579 to 576 character
edits and 473 to 470 word edits. No individual item in either set gained character
or word errors relative to initial V5. Compared with V3, one existing historical
regression remains (`S4-064`). These development results do not replace blinded evaluation.

Five new tests exercise the decoder using controlled frequency evidence even
without the local model. Three failed on the previous implementation at `74842b7`.
The isolated model-free checkout passed type checking and all 859 tests, with
zero official benchmark improvements or regressions against V3.

With the verified V5 file present, all 859 tests across 24 files passed, including
the 24 previously failing tests. Type checking, desktop, web and extension builds
passed. The Chrome offline check confirmed PWA navigation and standalone conversion.
The official benchmark took 834 ms including setup.

| Chrome 159 after rebuild | Desktop | 4× CPU slowdown |
|---|---:|---:|
| Module load (ms) | 455.8 | 561.9 |
| First conversion (ms) | 384.7 | 2529.9 |
| Editor ready (ms) | 644.3 | 2484.7 |
| Edit 100 / 1,000 / 10,000 words (ms) | 4.2 / 3.6 / 7.6 | 37.7 / 34.5 / 67.7 |
| JS heap before / after Leipzig pairs (MiB) | 15.3 / 15.4 | 15.3 / 15.4 |

The throttled first conversion took 168.9 ms longer than in the initial V5 run.
Performance remains open in [#83](https://github.com/www1saeed/negar/issues/83).
The local desktop HTML measured 16,143,034 bytes and the web entry 15,785,940 bytes.
The restriction on distributing the model and derived builds remains in effect.

## PR #87 — Remeasurement without the disputed vocabulary

The cumulative patch introduced six context pairs, a vocabulary block and a
duplicate standalone entry without independent provenance. The review identified
overlap with the historical inputs. We removed the entire addition and the
single-word override. The lexical data, word context tables and word converter
now match v1.2.1 byte for byte. The ranking model and weights were unchanged.

| Dataset with local V5 | Exact | EM | CER | WER |
|---|---:|---:|---:|---:|
| Official, before and after removal | 647/672 | 96.28% | 0.65% | 1.75% |
| Historical, before removal | 263/500 | 52.6% | 3.4941% | 11.3636% |
| Historical, after removal | 217/500 | 43.4% | 4.2099% | 12.9352% |

The official comparison reported zero improvements and zero regressions. Historical
exact counts by set were 67, 31, 39, 39 and 41. The 46 net lost matches include 31
from S1. The new totals are 694 character edits and 535 word edits. All 860 tests
passed with V5. No independent blinded set was available for this review.
Freeze the candidate and obtain a separate evaluation under [#84](https://github.com/www1saeed/negar/issues/84).

## PR #87 — Build isolation and current measurements

The decoder now imports `ngramData/index` explicitly. Desktop, web and extension
builds, the dev server and the browser performance benchmark use model-free
ranking even when the ignored model file exists. The opt-in alias is scoped to
Vitest and `bench/run.mjs`. The benchmark prints its mode and labels local-model reports.

Run `npm test`, `npm run bench` and `npm run bench -- --historical` normally to
measure the shipping configuration. To repeat the local evaluation with the
verified `src/engine/ngramData.ts`, set `$env:NEGAR_LOCAL_MODEL = '1'` in PowerShell,
run those same commands and clear the setting with `Remove-Item Env:NEGAR_LOCAL_MODEL`.
Keep the historical TSV and scorer in the ignored `bench/local/` directory.

| Configuration | Tests passed | Official exact | Official CER / WER | Historical exact | Historical CER / WER |
|---|---:|---:|---:|---:|---:|
| Default | 862/862 | 639/672 (95.09%) | 0.84% / 2.45% | 173/500 (34.6%) | 4.8954% / 14.9178% |
| Local opt-in | 862/862 | 647/672 (96.28%) | 0.65% / 1.75% | 217/500 (43.4%) | 4.2099% / 12.9352% |

All 672 default outputs matched 1.2.1. Both new isolation tests failed before
the change with the local file present. One exercises the actual test-runner
configuration. The other builds a temporary decoder with a deliberately invalid
neighboring data module to detect accidental bundling without private inputs.

Type checking, desktop, web, Chromium and Firefox builds passed with the local
file present and the opt-in still set. The desktop HTML measured 1,201,353 bytes,
the web entry 844,253 bytes and the extension ZIPs 376,367 and 376,462 bytes.
Offline PWA navigation and standalone conversion passed. Chrome measured 33.0 ms
for first conversion on desktop and 238.0 ms at 4× CPU slowdown. Editing 1,000
words took 3.4 and 25.9 ms respectively. Both profiles used 6.1 MiB JS heap
after Leipzig pairs. These are model-free build measurements.

## Step 5 — Local model performance ([#83](https://github.com/www1saeed/negar/issues/83))

Starting point `ce606bd` includes the vocabulary cleanup and the build isolation
from #87. The acceptance criterion for this experiment was identical conversion
output on both regression sets. No model weights, training inputs, scoring rules
or references changed. The previous data-rights restriction still applies.

### Measurements

Chrome 159.0.8154.112, five new pages per CPU profile. Each timing cell gives
desktop / 4× CPU slowdown in ms. Load includes the engine module and any local
asset. First conversion follows module and dictionary setup. Warm is the per-call
time over 20 repetitions of the same six-sentence sample with Leipzig pairs
loaded and networking disabled. Values are medians, not latency guarantees.
Memory is retained JS heap plus backing storage after garbage collection,
including the engine and typed arrays. It excludes other browser process memory
and does not measure peak RAM. Values were the same at both CPU settings.

| Variant | Model bytes | Heap + backing (MiB) | Load | First | Warm | Exact, official / historical |
|---|---:|---:|---:|---:|---:|---:|
| V5 source | 15,044,737 | 15.7 + 59.9 | 460.5 / 563.1 | 389.5 / 2315.4 | 5.0 / 39.6 | 647 / 217 |
| Binary blocks, live dictionary | 10,933,511 | 14.6 + 11.8 | 109.5 / 254.8 | 127.2 / 1014.5 | 4.7 / 41.6 | 647 / 217 |
| Remove singleton trigrams, rejected | 5,384,222 | 14.6 + 6.5 | 96.9 / 209.3 | 127.7 / 938.8 | 5.0 / 40.5 | 647 / 216 |
| Lossless blocks, precomputed indexes | 11,793,920 | 10.1 + 13.5 | 130.4 / 269.7 | 74.1 / 446.8 | 5.2 / 40.1 | 647 / 217 |
| Same asset in Cache Storage | 11,793,920 | 10.1 + 13.5 | 85.6 / 161.2 | 70.4 / 421.9 | 5.4 / 39.7 | 647 / 217 |
| Gzip with cached asset, rejected | 8,861,322 | 10.1 + 13.5 | 137.4 / 562.2 | 69.7 / 457.3 | 5.0 / 43.0 | 647 / 217 |
| Bounded count cache, cached asset | 11,793,920 | 10.1 + 13.5 | 90.1 / 149.5 | 71.6 / 424.3 | 4.8 / 40.0 | 647 / 217 |
| Fixed-phrase shortcut, uncached | 11,793,920 | 10.1 + 13.5 | 118.2 / 257.7 | 68.7 / 423.3 | 4.7 / 38.0 | 647 / 217 |
| Fixed-phrase shortcut, cached | 11,793,920 | 10.1 + 13.5 | 89.4 / 168.9 | 67.7 / 422.9 | 4.8 / 37.1 | 647 / 217 |
| Reviewed binary with browser checksum, uncached | 11,793,920 | 10.1 + 13.5 | 130.1 / 365.3 | 70.2 / 437.7 | 4.6 / 39.1 | 647 / 217 |
| Reviewed binary with browser checksum, cached | 11,793,920 | 10.1 + 13.5 | 105.0 / 249.4 | 68.4 / 447.2 | 4.8 / 37.0 | 647 / 217 |

The table compares the original TypeScript data file to the standalone binary
payload, excluding decoder code. The final model saves 21.6% on disk and the
measured engine footprint falls from 75.6 to 23.6 MiB. The precomputed indexes
add 860,409 bytes over the first binary prototype but avoid building a second
dictionary on the first ambiguous phrase. The final uncached dictionary setup
took 40.9 / 253.1 ms, compared with 41.4 / 282.7 ms at baseline.
The browser verifies SHA-256 on downloads and cache hits before opening the
model. This check is included in the reviewed load timings. A mismatch aborts
the measurement and evicts the invalid cached response.

The accuracy runner compared individual outputs with the post-review V5
reference. All lossless representations preserved 672/672 official and 500/500
historical **outputs**. Official EM/CER/WER remained 96.28% / 0.65% / 1.75%.
Historical scores remained 43.4% / 4.2099% / 12.9352%. Cache modes use the
same binary. Pruning changed two outputs on each set, even though official
aggregate scores did not change. Historical scores fell to 43.2% / 4.2220% /
12.9836%. Gzip preserved outputs but increased throttled cached loading by
401 ms. Neither experiment is part of the retained format.

### Local reproduction

1. Use Node 24 and run `npm run build` for the performance harness. With the
   verified local V5 source present, run `npm run bench:prepare-model`. This
   verifies the original checksum, each word ID and all recorded counts before
   writing the ignored `bench/local/model.bin`. It never rewrites the source.
2. Compare `$env:NEGAR_LOCAL_MODEL = '1'` for the reference and
   `$env:NEGAR_LOCAL_MODEL = 'packed'` for the binary. In each mode run
   `npm test`, `npm run bench`, `npm run bench -- --historical` and
   `npm run bench:performance -- --model-profile`. Save reports between runs.
3. In packed mode also run `npm run bench:performance -- --model-profile --cache-model`.
   The temporary browser profile uses a content-addressed asset served on
   loopback. Only the first request can succeed. Ten page loads required one
   asset request with the cache and ten without it. The profile is removed
   after the run. The ordinary app does not cache or ship restricted data.
4. Clear the variable with `Remove-Item Env:NEGAR_LOCAL_MODEL` in PowerShell.

The file stores dense unigram counts and sorted indexes. Each 32-entry bigram
or trigram block starts with an absolute key and byte offset. Lookups decode
only the required deltas, with a bounded 2,048-slot cache per table. The packed
browser benchmark preloads bytes locally before synchronous conversion. The
decoder opens indexes on demand and skips initialization for fully fixed phrases.

### Build verification

Type checking passed. All 866 tests across 26 files passed separately in default,
source and packed modes. The default benchmark matched 1.2.1 on all 672 official
outputs and kept 173/500 historical exact matches. The following product builds
ran with the packed option set and still excluded both model representations.

| Model-free build | Before #83 (bytes) | After (bytes) |
|---|---:|---:|
| Desktop HTML | 1,201,353 | 1,196,833 |
| Web entry | 844,253 | 839,736 |
| Chromium ZIP | 376,367 | 374,150 |
| Firefox ZIP | 376,462 | 374,245 |

Offline PWA navigation and standalone conversion passed. The ordinary browser
benchmark measured first conversion at 32.8 / 233.1 ms, 1,000-word edits at
4.0 / 27.0 ms and 10,000-word edits at 7.7 / 50.9 ms. Heap after Leipzig pairs
remained 6.1 MiB. Extension packaging was tested without installing the ZIPs.

## #84 — Independent comparison and colloquial Persian

**Decision.** Keep the supplement experimental. Only four of 600 predictions
changed against original V5. One more sentence matched exactly. The interval
for exact accuracy includes zero, and this sample cannot establish an effect
specific to chat. Product builds remain model-free pending #82. With local V5,
omitting the optional callback, zero weight or unsupported transitions retain
the V5 score. Learned corrections still take precedence. No runtime service,
training on user input or changes to V5 data are involved.

### Data and frozen sequence

- Merged baseline 5117cb0, [protocol](bench/holdout.md) f4c4da5,
  [candidate and hashes](bench/candidate.json) 2863628. SHA-256 of the local
  four-way prediction manifest before scoring was
  `558912d46a64429a3f81b25d5f774e5d0bb8f659f0faa8dd293f3e25ba65be35`.
- Training used only 200 newly written Persian conversational utterances for
  this experiment. No external corpus, evaluation examples or reference labels
  entered the counts. The evaluation-only upstream TTS pairs and MIT notice
  remain local. The selection script processed both sides without displaying
  them. It skipped 44 similar or duplicate pairs before reaching 600, checking
  against 1,172 development cases, accepted variants, training and prior picks.
  This was procedural blinding on one machine. No independent native-speaker
  adjudication was available. Overlap with the original V5 sources is unknown.
- The first prediction attempt stopped after two engines because a timing
  process held the same temporary entry name. Before scoring, a complete run
  with identical code reproduced both hashes. Temporary entry names now include
  task and process ID. No model or parameter change followed scoring. Retire
  these cases from future model selection and confirmatory evaluations.

### Development only

The supplement contains 424 words and 425 / 973 / 1,074 distinct unigram,
bigram and trigram entries including boundaries. JSON adds 26,056 bytes
(10,596 gzip) alongside the unchanged 15,044,737-byte V5 source. Training IDs
join V5 IDs only at inference. A 0.25 unigram pseudocount and successive
lower-order priors smooth conditional scores. Positive log ratios are clipped
and discounted for low support. Adaptive weighting uses typed register markers.

| Development run | Official exact /672 | CER / WER % | Historical exact /500 | CER / WER % |
|---|---:|---:|---:|---:|
| Original V5 | 647 | 0.65 / 1.75 | 217 | 4.210 / 12.935 |
| Adaptive boost 0.6 | 647 | 0.65 / 1.75 | 218 | 4.198 / 12.911 |
| Fixed boost 0.9 | 648 | 0.64 / 1.68 | 218 | 4.186 / 12.887 |

Compared interpolation and positive boosts, fixed and adaptive, weights
0.15 / 0.35 / 0.6 / 0.9 and smoothing 1 / 8 / 32 against zero weight.
Interpolation failed to improve on V5 under the selection rule. Fixed boost
0.9 reduced historical character edits from 694 to 690. All three smoothing
values tied there, so the middle value 8 was frozen.

### One blinded evaluation

| Engine | Exact /600 | EM % | CER % | WER % | Changed vs candidate | Candidate gains / losses |
|---|---:|---:|---:|---:|---:|---:|
| 1.2.1 | 158 | 26.33 | 7.707 | 29.836 | 110 | 33 / 4 |
| Post-review V3 | 157 | 26.17 | 7.665 | 29.896 | 96 | 33 / 3 |
| Original V5 | 186 | 31.00 | 7.096 | 28.660 | 4 | 1 / 0 |
| Fixed boost | 187 | 31.17 | 7.069 | 28.600 | — | — |

Paired 95% bootstrap intervals in percentage points, candidate minus reference,
10,000 sentence resamples with seed 84. Negative error differences favor the candidate.

| Reference | EM | CER | WER |
|---|---:|---:|---:|
| 1.2.1 | [3.00, 6.83] | [-0.802, -0.484] | [-1.633, -0.854] |
| V3 | [3.17, 7.00] | [-0.756, -0.448] | [-1.703, -0.908] |
| V5 | [0.00, 0.50] | [-0.058, -0.005] | [-0.138, 0.000] |

### Local audit and checks

Use a clean checkout at 2863628 with Node 24, Python 3 and the private
snapshots. Extract Git archives of `src/engine` and `packages/core/src` from
v1.2.1 and 5117cb0 into `.local-eval/base` and `.local-eval/frozen` respectively,
preserving paths and bytes. Use the existing local V5, historical TSV and
scorer. Place the pinned upstream file, license and original `train.txt` under
`bench/local/h84/`. The recorded sequence in a fresh directory was:

1. `python -B bench/holdout.py prepare` separates and filters the pairs.
2. `node bench/register-run.mjs tune` runs only on development material.
3. `node bench/register-run.mjs predict` checks the snapshots and locks outputs.
4. `python -B bench/holdout.py score` checks the manifest and reports aggregates.

Run timing separately. The repository alone cannot regenerate private inputs.
No training text, evaluation pairs, predictions or weights ship in this change.

Typecheck passed. All 877 tests passed in both default and original V5 modes.
Official and historical benchmarks reproduced 639/672 and 173/500 without
a model, 647/672 and 217/500 with V5. Desktop, web and extension builds,
browser performance, offline PWA navigation and standalone conversion passed.

### Conversion timings

Median of five separate Node runs of `node bench/register-run.mjs time` after
the other checks finished. Each run used the same engine order and 54 official
chat inputs. The first batch includes lazy model initialization and reading
the supplement, excludes module imports and Leipzig setup. Warm numbers are
medians over 15 passes after an extra warm-up pass.

| Engine | First batch ms | Warm ms/input |
|---|---:|---:|
| 1.2.1 | 131.7 | 0.187 |
| V3 | 130.5 | 0.272 |
| V5 | 579.5 | 0.475 |
| Fixed boost | 586.4 | 0.435 |

Warm ranges overlap (V5 0.428–0.545, candidate 0.413–0.442 ms). An earlier
five-run series overlapping other work gave 0.433 and 0.475 ms respectively.
The ordering is unstable and does not establish a speedup.

### #89 review — training and V5 tokenization

Training now shares the V5 word splitter, including punctuation removal,
Arabic letter normalization and joining separated verb prefixes. A regression
test failed on the old trainer and passes with the shared implementation.
Rebuilding the supplement in memory from the same 200 lines produced the
identical 26,056 bytes and SHA-256 recorded in `bench/candidate.json`.
The blinded evaluation remains sealed against further tuning.

### #89 review — retire the scored sample

The current runner refuses new predictions for #84 before reading private
data. The audit scorer verifies the original prediction manifest SHA-256
and candidate commit from the recorded run independently of the current
checkout. Test the checks with `python -B -m unittest bench.test_holdout`.
The historical commands above refer to the frozen checkout only.

### #89 review — sentence boundaries

The optional register scorer now receives the end token on each surviving
path, just as it receives ordinary words. Previously only V5 contributed to
the final transition despite the auxiliary model counting sentence endings.
With the original fixed parameters and unchanged model bytes the development
results remain 648/672 and 218/500, with 44 and 690 character edits respectively.
The blinded results above belong exclusively to 2863628. This revised decoder
has not been tested on those cases and needs fresh data for confirmation.

## #85 — 1.3.0 release candidate

[Freeze, metrics, packaging checks and rollback](bench/release-1.3.md).
The release configuration excludes all experimental weights. The new 600
cases were separate from #84. Against 1.2.1 the RC gained four exact matches
and lost two, reaching 161/600. First conversion rose from 28.0 to 32.5 ms
in desktop Chrome. Keep the candidate in draft pending packaging review and
maintainer approval. No tag or publication.

## #82 — Data rights and independent register model

Before changing the engine, fd3a327 scored 639/672 (CER 0.84%, WER 2.45%)
and 173/500 historical (CER 4.8954%, WER 14.9178%). Chrome 159 desktop
first conversion took 33.4 ms with 6.1 MiB heap after Leipzig. At 4× CPU
throttling it took 231.1 ms. Standalone HTML was 1,198,515 bytes.

See the [distribution decision and verified source revisions](docs/MODEL_RIGHTS.md).
The shipping decoder uses the unchanged 26,056-byte colloquial table (10,596
bytes gzip), independent word IDs and the prior fixed weight 0.9 and smoothing
8. It adds no candidate words. It only reranks an alternative with a matching
neighbor and respects learned and stem readings. Set `contextRank` to
`{ ...DEFAULT_RANK, lm: false }` to use the previous pair ranking.
Local V5 benchmarks still use the explicitly selected V5 store.

| Chrome 159 on Windows | Prior | Colloquial | Colloquial with neighbor check and notices |
|---|---:|---:|---:|
| Desktop first conversion, ms | 33.4 | 41.0 | 37.5 |
| First conversion at 4× CPU throttle, ms | 231.1 | 276.9 | 258.9 |
| Desktop edit of 1,000 words, ms | 3.1 | 3.8 | 3.1 |
| Heap including Leipzig, MiB | 6.1 | 6.2 | 6.2 |
| Standalone HTML, bytes | 1,198,515 | 1,228,132 | 1,228,891 |

Both experiments reproduced the 672 official outputs and historical scores
above without normalized changes. No gain on either benchmark. A targeted
check changed `ye bar dige` from یه بر دیگه to یه بار دیگه. The prior
holdouts are retired. No blinded accuracy claim applies to this new combination.

The web entry is 871,816 bytes. Chromium and Firefox ZIPs are 390,247 and
390,342 bytes. Building with the local packed flag set and unset gave identical
SHA-256 hashes for both ZIPs, standalone HTML and both web JS chunks.
Offline PWA and file tests exercised the phrase and a saved correction after
reload. Chrome and Firefox extension smoke tests covered offline conversion,
learning and undo. Default tests passed 896/896. Packed V5 passed 895 with
the production-only test skipped.

### #82 — Packed V5 distribution review

Verified the frozen source and packed SHA-256 values against the release
snapshot. A local count lookup audit covered all ten pinned inputs. Eight
ParsTwiNER chunks contained uniquely determined runs of 20 or more normalized
words given the initial pair. The longest was 29. Separately, 856 normalized
name candidates matched single occurrences. See the [method, results and
license assessment](docs/MODEL_RIGHTS.md#packed-model-disclosure-check).
Keep these exact bytes local. No retraining, fallback changes or product
build changes were made during this review.

### #82 — V5 Minimal, opt-in build

The [source and distribution review](docs/MODEL_RIGHTS.md#v5-minimal) covers
one pinned aggregate. No retraining or change to the original V5 weights.
With the original packed file available, `node bench/prepare-minimal.mjs`
recreated the reviewed bytes under `bench/local`. A regular checkout only
needs the included aggregate. Set `NEGAR_MINIMAL_MODEL=1` for the Web/PWA,
desktop or extension build. The independent dialogue model takes priority
on supported phrases. Learned corrections and the LM-off fallback remain.

For `npm run bench` and `npm run bench -- --historical`, select
`NEGAR_LOCAL_MODEL=0`, `packed` or `minimal`. Two runs produced identical
individual predictions per configuration. These are development results.
No retired holdout was reused. CER and WER are percentages.

| Model | Official EM /672 | CER | WER | Historical EM /500 | CER | WER |
|---|---:|---:|---:|---:|---:|---:|
| Default PR | 639 | 0.84 | 2.45 | 173 | 4.8954 | 14.9178 |
| Full V5 | 647 | 0.65 | 1.75 | 217 | 4.2099 | 12.9352 |
| V5 Minimal with dialogue priority | 639 | 0.82 | 2.38 | 174 | 4.8650 | 14.7969 |

Compared with full V5, Minimal lost eight exact matches and gained none on
the official set. It lost 45 and gained two historically. Compared with the
default it had no official EM transitions, two historical gains and one loss.
Keep the option off by default given the small net gain and bundle cost.

Early trials used grammatical pairs in both directions. A threshold of eight
gave 639/178 exact matches and 365,660 bytes. Adding generated word forms,
standalone counts and a threshold of four gave 639/182 and 855,524 bytes,
but failed two written Ezafe tests and preserved all adjacent edges in one
long source chunk. Disjoint lexical edges fixed both issues (639/175).
Keeping dialogue priority took precedence over one historical match.

Chrome 159, Windows, `npm run bench:performance -- --model-profile`.
Medians of five fresh setups. Warm values use 20 offline conversions per
setup. Model assets were served over loopback for this comparison. Heap
and backing storage are separate Chrome metrics after loading Leipzig.

| Metric | Packed V5 | Minimal |
|---|---:|---:|
| Bytes | 11,793,920 | 804,620 |
| Gzip bytes | 8,861,322 | 340,798 |
| Desktop module / indexes / first conversion, ms | 135.3 / 43.1 / 67.6 | 74.9 / 42.7 / 48.5 |
| Desktop warm, ms | 4.9 | 4.9 |
| Heap / backing, MiB | 10.2 / 13.6 | 7.5 / 2.3 |
| 4× CPU module / indexes / first conversion, ms | 361.2 / 288.8 / 425.7 | 177.8 / 333.1 / 401.1 |
| 4× CPU warm, ms | 39.5 | 49.7 |

Standard and optional builds passed typecheck, 900 tests each, offline PWA
and standalone checks. Packed V5 passed 899 with the dialogue-only test
skipped. Chrome and Firefox smoke tests passed with the optional build,
including offline conversion, learning and undo. Rebuilding the Firefox
package from the filtered source archive produced an identical SHA-256.
Checked the binary and notices in both ZIPs, the web entry and desktop file,
and their absence in default builds even with the packed research flag set.

The embedded build uses native Base64 decoding with a byte-loop fallback.
Compared with the first embedded prototype, desktop first conversion fell
from 128.2 to 50.6 ms and 4× CPU from 873.3 to 330.3 ms. An additional
decoder test and both archive tests passed after this change.

| Actual build | Default | Embedded Minimal |
|---|---:|---:|
| Desktop HTML bytes | 1,229,445 | 2,310,404 |
| Web entry bytes | 872,370 | 1,953,323 |
| Chrome / Firefox ZIP bytes | 390,465 / 390,560 | 777,209 / 777,304 |
| Desktop editor ready, ms | 300.5 | 319.4 |
| Desktop first conversion, ms | 36.2 | 50.6 |
| Desktop heap after Leipzig, MiB | 6.2 | 8.2 |
| Desktop edit of 1,000 words, ms | 3.8 | 3.1 |
| 4× CPU first conversion, ms | 249.7 | 330.3 |
| 4× CPU edit of 1,000 words, ms | 30.6 | 37.6 |

### #82 — Improve V5 Minimal ranking after #93

Baseline `9c6a7ad`. No retraining, vocabulary expansion, lower frequency
threshold, new pair data or additional persistence. The Minimal asset remains
804,620 bytes, SHA-256 `e4547f384156e1f2a4a61d7250a638ebc3ab7f223b0bbb449ca0e3e4f83ebd89`.
The original [projection and privacy assessment](docs/MODEL_RIGHTS.md#v5-minimal)
still apply to those bytes. The data checks say nothing about anonymity of
arbitrary text typed into the editor.

The second ranking pass now treats omitted Minimal transitions as unknown.
It scales positive evidence from the existing offline pair index by six,
retains the original syntax penalty and credits closer phonetic alignment
by at most one point. When only the alternative has a known first token,
the initial implementation refunded one candidate prior. Review of #94
showed that this could replace an unknown name with an unrelated common
word. The final decoder removes that refund. When an alternative fits
the pronunciation no better than the original, a preceding preposition
alone cannot boost its first token. Unigram and following-word evidence
remain available. Written Ezafe and explicit long vowels constrain changes.
Dialogue priority and learned spellings remain in place.

Tuning used the historical development cases. An early version scored
193/500 but failed four Ezafe tests. Rejecting that version and protecting
grammatical endings gave the results below. Both sets are regression checks.
No new blind evaluation was performed. CER and WER are percentages.

| Model | Official EM /672 | CER | WER | Historical EM /500 | CER | WER |
|---|---:|---:|---:|---:|---:|---:|
| Default | 639 | 0.84 | 2.45 | 173 | 4.8954 | 14.9178 |
| Minimal before | 639 | 0.82 | 2.38 | 174 | 4.8650 | 14.7969 |
| Minimal before #94 review | 641 | 0.80 | 2.24 | 192 | 4.5193 | 13.7814 |
| Minimal after #94 review | 640 | 0.81 | 2.31 | 188 | 4.6770 | 14.1683 |
| Full V5 | 647 | 0.65 | 1.75 | 217 | 4.2099 | 12.9352 |

Against Minimal on main, one official and 14 historical sentences became
exact, with zero losses on either set. Historical character edits decreased
on 25 sentences and increased on none. Against full V5, Minimal now gains
zero and loses seven official matches, gains six and loses 35 historical
matches. Relative to the default it gains 16 and loses one historically.
The option remains off by default.

Chrome 159 on Windows, same machine and isolated loopback model profiles.
Run `npm run bench`, `npm run bench -- --historical` and, after building,
`npm run bench:performance -- --model-profile` with `NEGAR_LOCAL_MODEL=minimal`
or `packed`. Full V5 requires the local research asset. Times are medians
over five setups. Warm times average 20 offline conversions per setup.
CPU throttling simulates a slower processor. Small differences may be noise.

| Metric | Minimal on main | Minimal before #94 review | Full V5 |
|---|---:|---:|---:|
| Model bytes | 804,620 | 804,620 | 11,793,920 |
| Desktop module / indexes / first conversion, ms | 85.7 / 41.6 / 50.0 | 74.8 / 40.2 / 50.2 | 143.6 / 42.1 / 69.2 |
| Desktop warm, ms | 4.9 | 4.6 | 4.9 |
| Heap / backing storage, MiB | 7.5 / 2.3 | 7.5 / 2.3 | 10.2 / 13.6 |
| 4× CPU first conversion, ms | 337.1 | 326.9 | 474.7 |
| 4× CPU warm, ms | 36.5 | 38.8 | 40.0 |

The post-review Minimal rerun measured 85.1 / 40.3 / 48.0 ms for desktop
module, indexes and first conversion, 4.5 ms warm and 7.5 / 2.3 MiB heap
and backing storage. The 4× CPU run was slower at 367.0 ms first and
46.2 ms warm. These are separate runs and do not establish causality.

After review, typecheck passed. Default and Minimal passed 905 tests each,
packed V5 passed 904 with the dialogue-only test skipped. Default and
packed predictions were unchanged. The Minimal builds passed asset and
notice checks for all channels, plus offline PWA and standalone conversion
and correction persistence. New regressions cover unknown names and
prepositions without adding a list of names to the engine.

Before review, default and Minimal passed 903 tests each. Packed V5
passed 902 with the dialogue-only test skipped. Default and packed V5
predictions matched their previous outputs on both sets. Checked the
embedded bytes and notices in the Minimal web, desktop and extension builds.
Offline PWA navigation, file conversion, saved corrections after reload
and Chrome and Firefox extension smoke tests passed.

## Issue #82 · V5 Minimal CPU time after #94

The baseline is `f7f79d8` (same tree as `55e2111`). Plain keys can skip
the ordered spelling rewrites. The decoder now uses whole-word alignment
costs for exact dictionary matches and computes missing costs only when
an alternative reaches the phonetic comparison. These values live on
the current segment's candidates. No new input storage, network calls,
weight changes or changes to the build default. The Minimal asset remains
804,620 bytes, SHA-256
`e4547f384156e1f2a4a61d7250a638ebc3ab7f223b0bbb449ca0e3e4f83ebd89`.

With `NEGAR_LOCAL_MODEL=minimal`, both the spelling change alone and the
combined changes reproduced every baseline prediction on the 672 public
and 500 historical development cases. EM, CER and WER remained 640/672,
0.81%, 2.31% and 188/500, 4.6770%, 14.1683% respectively.

Chrome 159, `npm run bench:performance -- --model-profile`. Each run
reports the median of five setups with 20 warm conversions per setup.
The first 4× CPU run measured 41.5 ms warm at baseline, 34.9 ms with
the spelling change and 29.4 ms with both changes. Two additional paired
runs reversed the order and then restored it. The table shows medians
across the three runs per version.

| Metric | Baseline | Optimized |
|---|---:|---:|
| 4× CPU warm, ms | 45.6 | 29.4 |
| 4× CPU first conversion, ms | 355.1 | 333.1 |
| 4× CPU module / indexes / pairs, ms | 166.2 / 245.7 / 275.1 | 164.4 / 252.9 / 249.9 |
| Desktop warm, ms | 4.7 | 3.6 |
| Desktop first conversion, ms | 48.3 | 48.0 |
| Heap / backing storage, MiB | 7.5 / 2.3 | 7.4 / 2.3 |

Warm conversion took 35.5% less time under simulated 4× throttling
(41.5–45.9 ms before, 29.3–30.4 ms after). Index setup was slightly
slower at the median with overlapping ranges. This isolated workload
does not measure end-to-end typing latency on physical phones.

The separate built-editor benchmark measured 38.3 / 35.9 / 67.4 ms
per edit at the 100 / 1,000 / 10,000 sizes under 4× CPU throttling.
Typecheck passed. Default and Minimal passed 906 tests each. Packed V5
passed 905 with one skipped. Default and packed V5 also reproduced
their previous predictions on both sets. Verified the pinned asset and
notices in the Minimal builds, offline PWA and standalone conversion
with saved corrections, and Chrome and Firefox extension smoke tests.

## Issue #82 · Lossless compression and independent evaluation

The #97 evaluation used the default from `42f6188` and enabled Minimal
with `NEGAR_MINIMAL_MODEL=1`. The uncompressed comparator is the same
Minimal runtime and bytes as #96. Only its build representation changes.
The [protocol](bench/compression.md) and selection were locked at
`8007ef5`, predictions at `e239cb4`. The 868-sentence holdout is retired.

### Accuracy

| Independent data | Default exact | Minimal exact | Default CER / WER | Minimal CER / WER |
|---|---:|---:|---:|---:|
| TTS, 268 | 71 (26.49%) | 75 (27.99%) | 7.755% / 29.683% | 7.471% / 29.050% |
| Synthetic romanization, 600 | 17 (2.83%) | 23 (3.83%) | 5.548% / 17.726% | 5.136% / 16.179% |
| Pooled, 868 | 88 (10.14%) | 98 (11.29%) | 5.822% / 19.321% | 5.427% / 17.896% |

Both Minimal builds produced identical raw output on all 868 sentences.
Against the default, 244 outputs changed, with ten exact gains (four TTS,
six synthetic) and zero exact losses. This does not rule out individual
errors on non-exact sentences. Character edits fell from 3,946 to 3,678
and word edits from 3,200 to 2,964. Paired 95% bootstrap intervals for
Minimal minus default in percentage points were EM [+0.46, +1.96],
CER [−0.456, −0.337], WER [−1.618, −1.239]. The synthetic group accounted
for 222 of the 236 fewer word edits. These pooled gains should not be
extrapolated to casual typing.

### Cost

| Metric | Default | Minimal as in #96 | Compact Minimal |
|---|---:|---:|---:|
| Desktop HTML bytes | 1,230,094 | 2,311,028 | 1,623,574 |
| Web entry bytes | 873,024 | 1,953,948 | 1,266,496 |
| Web entry gzip bytes | 305,109 | 686,138 | 488,423 |
| Chrome ZIP bytes | 390,782 | 777,572 | 580,072 |
| Firefox ZIP bytes | 390,877 | 777,667 | 580,167 |
| Node 24, 868 sentences, median ms | 1,469 | 1,787 | 1,922 |
| Chrome 159 desktop first conversion, ms | 35.7 | 50.6 | 56.1 |
| 4× CPU first conversion, ms | 254.7 | 333.3 | 360.1 |
| 4× CPU editor ready, ms | 2,037 | 2,013 | 2,253 |
| 4× CPU 1,000-word edit, ms | 27.1 | 29.3 | 30.4 |
| Heap before Leipzig pairs, MiB | 6.0 | 8.1 | 7.4 |

The three warm Node passes took 1,466–1,551 / 1,735–1,862 / 1,721–1,932
ms respectively. The two Minimal ranges overlap. The one-time unpack
precedes all measured Node passes. Browser timings use the built app
benchmark on Windows with simulated throttling. They include unpacking
on first use. These are local comparisons, not device guarantees.

Prefix coding and compact frequency, offset and posting fields reduce
the embedded payload from 804,620 to 288,342 bytes before Base64. The
decoder reconstructs the original sort orders and bytes. The pinned
aggregate, separate license, offline operation and learned corrections
are unchanged. Additional DEFLATE reduced desktop HTML to 1,450,693
bytes but took 429.2 ms on first conversion at 4× CPU. The selected
version meets both size targets without that extra decompression step.

Typecheck, 906 tests in each configuration and three holdout checks
passed. Both development suites reproduced their respective #95
predictions. Verified byte-for-byte reconstruction on both Base64 paths,
the payload and notices in all four artifacts, offline PWA and file
conversion with retained corrections, and both browser extension tests.

## Issue #82 · Compressed Minimal by default

After #97, standard builds use the compact column above. The previous
default is available with `NEGAR_MINIMAL_MODEL=0`. The desktop HTML grows
by 393,480 bytes and each extension ZIP by 189,290 bytes relative to the
smaller build. The independent dialogue model still ranks supported phrases
and saved corrections retain priority. The [distribution decision](docs/MODEL_RIGHTS.md#v5-minimal)
covers the same hash-pinned aggregate and its separate CC BY-SA 4.0 notice.
Full V5 remains excluded.

With both model variables unset, run `npm run build`, `npm run build:extension`
and `node scripts/check-default-model.mjs`. CI checks the compressed payload
and notices in all four artifacts and rejects extra uncompressed copies.
The smaller builds omitted the payload and notice. Typecheck, four holdout
protocol tests and 907 unit tests in each configuration passed.

The public and historical development predictions matched the corresponding
#97 runs byte for byte. The new default scored 640/672 and 188/500 exact,
compared with 639/672 and 173/500 for the smaller build. The independent
holdout remains retired. Offline PWA and standalone conversion with saved
corrections and Chrome and Firefox smoke tests passed.

The standard build rerun on Chrome 159 measured 57.6 ms for first
conversion and 3.3 ms for a 1,000-word edit on desktop. At 4× CPU
throttling these were 379.9 and 27.2 ms. Heap before Leipzig pairs was
7.4 MiB. The four artifact sizes matched the compact column exactly.

## #83 and #85 · Standard build budgets and release checks

Reference `964f4c9`, Windows, Chrome 159.0.8154.112. Run `npm run build`
and `npm run build:extension` with both model variables unset, then
`npm run bench:budgets`. The command rebuilds both variants in temporary
directories and rejects stale packages or editor assets before measuring.
Timing and heap checks use unrounded medians. Limits on package
growth use decimal bytes. CI runs `npm run bench:budgets -- --size-only`
because the timing limits apply to the reference machine.

| Metric | Measured | Maximum |
|---|---:|---:|
| Extra desktop HTML bytes | 393,480 | 500,000 |
| Extra Chrome / Edge ZIP bytes | 189,290 | 200,000 |
| Extra Firefox ZIP bytes | 189,290 | 200,000 |
| First conversion after module and index setup | 365.2 ms | 450 ms |
| Edit 1,000 words | 31.4 ms | 50 ms |
| Edit 10,000 words | 54.7 ms | 80 ms |
| JS heap after Leipzig pairs | 7.6 MiB | 10 MiB |

The last four rows use 4× CPU throttling, five setup samples and 21 edits
per length across three editor sessions. Heap excludes backing storage.
An independent `npm run bench:performance` run measured 55.4 / 362.7 ms
for first conversion on desktop / 4× CPU and 7.3 / 52.8 ms for a
10,000-word edit. See the [release review](bench/release-1.3.md)
for browser, package and rollback results.

### Mobile editor measurements (#83)

The maintainer ran the standalone offline test in Chrome on a physical
Android phone and reported the medians below.
The embedded editor matched the desktop HTML with the test instrumentation
from `964f4c9`. PR #99 changed no application code or model data.

| Metric | Median |
|---|---:|
| Editor ready inside the frame | 206.3 ms |
| First input of 63 words | 116.5 ms |
| Edit in 100 words | 4.0 ms |
| Edit in 1,000 words | 3.7 ms |
| Edit in 10,000 words | 7.1 ms |
| Approximate browser JS heap after edits | 33.5 MiB |

Three fresh frames used in-memory preferences. Each text length contributed
seven single-character edits per frame (21 samples). Timings include
synchronous conversion and DOM updates, excluding the next paint.
The first input includes editor work. The reference first-conversion test
measures the engine alone.

The mobile test reads `performance.memory.usedJSHeapSize` after the
10,000-word workload without forcing garbage collection. It cannot isolate
the model's retained memory. The 10 MiB limit applies only to the reference
engine after loading Leipzig pairs and forcing garbage collection (7.6 MiB).

## 1.3.0 documentation and package verification

The [research report](docs/RESEARCH.md) separates development results from the
three retired evaluations. The comparison with `bench/results/v1.2.1.json`
passed both quality gates on the default model. Two examples improved in
edit distance and one gained an exact match. No new holdout was scored.

Updating the embedded extension README changes the ZIP hashes recorded for
`f5e4de0`. Both rebuilt packages contained exactly the same files as the
downloaded CI packages. Only the README contents differed in each ZIP.
The source archive includes that README and excludes the private V5 file.
All three size checks passed with the previous growth values.

| Local artifact | Bytes | SHA-256 |
|---|---:|---|
| Chrome / Edge | 580,258 | `f3f6e8d32f48daef2d673fe019bf1f028525e44b976f184fbc6e23d5f1eba07a` |
| Firefox | 580,353 | `8ba7ccf1afb7c7f3dc049d698c319553d3f1b5a094904da57213b86312cfc25f` |

Verify the approved build again before publishing.

## Public documentation audit for #85

The previous website renderer loaded the fallback engine while the editor
embedded Minimal. Its 95.1% headline described the dialogue build. The site
now renders examples and scores predictions under the same model setting
as the app. On 672 development items the standard build scored 640 exact
(95.24%, CER 0.81%, WER 2.31%). The smaller build scored 639 (95.09%).
The historical run scored 188/500. Neither set estimates conversational
accuracy. The public performance tables identify their frozen reference
build, `f5e4de0`, separately from the fresh quality run.

Chrome 159 on Windows passed offline PWA and standalone conversion. A fresh
4× budget run measured 393.1 ms for first conversion, 35.1 and 55.0 ms
for edits in 1,000 and 10,000 words and 7.61 MiB after loading pairs.
All seven checks passed. The separate performance run measured 57.9 ms
for first conversion on desktop and 407.6 ms at 4×. The updated dialog
copy changed desktop HTML to 1,624,805 bytes (725,924 gzip) with SHA-256
`8b70fa5182be9a0ec5407f2991bf5e5c05556839d020997d6f5b7f236ace2893`.
The web entry measured 1,267,727 bytes (488,832 gzip). Both extension
hashes above stayed unchanged.

Checked the six About and Guide translations and all nine localized
information pages in Chrome at widths of 390 and 1,440 CSS pixels.
The site tests cover both model configurations and the sequence scoring
example. These results cover the local production build.

## Negar 1.3.1 · External regression baseline (#104)

The reference engine is Negar 1.3.0 at `8355d38`. Copy the original 100-row TSV
unchanged to `bench/local/dev-130-external.tsv`. The runner checks its SHA-256
before conversion. Keep the fixture and all traces local. These are development
cases with one reference each. Reserve a fresh blind evaluation for #109.

Run `npm run bench:external` to reproduce the baseline. Each conversion starts
without learned corrections, uses Leipzig pairs and receives one appended
period. Remove only that period before comparing raw outputs. All 100 shipping
outputs matched the web samples byte for byte. The two ablations run on the
same engine and also matched their stored outputs.

| Negar 1.3.0 configuration | Exact /100 | Character edits /2,622 | Word edits /686 |
|---|---:|---:|---:|
| Initial word pairs, context ranking disabled | 46 | 97 | 88 |
| Context ranking without language models | 46 | 94 | 86 |
| Compressed V5 Minimal and dialogue | 47 | 90 | 85 |

Normalize with NFKC, map Arabic yeh and kaf to Persian, remove U+064B–U+0652
and ZWNJ. Ignore whitespace for exact match and character edits. Split on
whitespace for word edits. Keep review flags from the fixture in the totals.
The public and historical benchmarks retained 640/672 and 188/500 exact.

Run `npm run bench:external -- --trace` to write shipping decisions to
`bench/local/dev-130-trace.jsonl`. Only this command instruments the isolated
Vite module graph. Source spans use UTF-16 offsets with an exclusive end.
`source` describes the initial decision, `kind` the candidate origin.
`bestPrefix` records the cheapest incoming path for each scored candidate
before beam pruning. `winningPath` follows the final backtrace. Pair and model
rewards reduce cost. The final boundary reward is separate. When changing
decoder structure, verify probe locations and compare traced and plain runs.

## Negar 1.3.1 · Paired verification (#109)

**Release gate open.** No new sealed gold set of 100–300 sentences with
multiple acceptable references was supplied. Freeze the engine at `6fb9783`
and keep both sets of weights unchanged for that evaluation. These three
sets measure regression performance after development on known cases.

Compared Negar 1.3.0 (`8355d38`, extracted from the tag) with Negar 1.3.1
(`6fb9783`). Both used compressed Minimal, dialogue, Leipzig pairs, default
orthography and no saved corrections. Both ran the same external harness
with `--trace`, adding `--compare` for Negar 1.3.1. The plain run agreed.
The public and historical runs used `NEGAR_LOCAL_MODEL=minimal` and
`NEGAR_MINIMAL_MODEL=1` with `npm run bench` and `npm run bench -- --historical`.
The 672 baseline items matched the archived results exactly. The extracted
tree inherited the enclosing Git metadata, so identify it by the tag above.
All fixtures, traces and per-case outputs remain local.

| Set | EM, Negar 1.3.0 → Negar 1.3.1 | Pooled CER | Pooled WER | Gains / losses | Exact McNemar p |
|---|---:|---:|---:|---:|---:|
| External 100 | 47 → 81 | 3.43% → 1.07% | 12.39% → 5.10% | 34 / 0 | 1.16 × 10⁻¹⁰ |
| Public 672 | 640 → 645 | 0.81% → 0.71% | 2.31% → 1.96% | 5 / 0 | 0.0625 |
| Historical 500 | 188 → 207 | 4.68% → 4.24% | 14.17% → 13.10% | 19 / 0 | 3.81 × 10⁻⁶ |

Use each suite's own normalization. Pool edit counts over reference lengths
within each suite. No sentence increased either edit count. All 47 external
controls remained exact. The two-sided exact test on public EM did not
reach 0.05. Paired percentile bootstrap intervals below use 10,000 sentence
resamples per set with seed 109. Deltas are percentage points.

| 95% intervals, Negar 1.3.1 minus Negar 1.3.0 | EM | CER | WER |
|---|---:|---:|---:|
| External | +25 to +43 | −3.14 to −1.66 | −9.53 to −5.18 |
| Public | +0.15 to +1.49 | −0.19 to −0.03 | −0.69 to −0.07 |
| Historical | +2.20 to +5.60 | −0.60 to −0.29 | −1.43 to −0.74 |

### Negar 1.3.1 · External diagnostics

Of 67 annotated targets in 53 sentences, 37 → 63 were present (55.22% →
94.03%), 30 → 61 passed ranking gates and 0 → 46 were selected. The recall
gain was 38.81 points (95% interval +27.94 to +50.00, resampling whole
sentences). These targets were selected from Negar 1.3.0 errors.

| External ablation | EM /100 | Character edits /2,622 | Word edits /686 |
|---|---:|---:|---:|
| Negar 1.3.0 → Negar 1.3.1, context disabled | 46 → 70 | 97 → 49 | 88 → 51 |
| Negar 1.3.0 → Negar 1.3.1, pairs without language models | 46 → 76 | 94 → 38 | 86 → 40 |
| Negar 1.3.0 → Negar 1.3.1, defaults | 47 → 81 | 90 → 28 | 85 → 35 |

With the local dialogue bonus disabled in #108, Negar 1.3.1 retained 81
external matches but fell to 642 public and 205 historical matches.
Six disputed references stayed unchanged and counted as misses. IDs 29
and 50 differ only in written Ezafe. IDs 31, 49, 66 and 93 require lexical,
register or spelling review. No reference was substituted.

| Set | Newly exact IDs in Negar 1.3.1 |
|---|---|
| External | 4, 6, 10, 12, 14, 26, 28, 32, 34, 37, 38, 42, 46, 47, 51, 53, 61, 62, 64, 65, 69, 70, 71, 72, 75, 77, 79, 81, 82, 86, 88, 89, 92, 95 |
| Public | chat-029, chat-037, chat-047, chat-049, colloquial-019 |
| Historical | S1-013, S1-014, S1-032, S1-036, S1-075, S1-086, S2-057, S2-070, S2-072, S3-013, S4-009, S4-061, S5-001, S5-002, S5-004, S5-005, S5-015, S5-029, S5-094 |

### Negar 1.3.1 · Build and rollback checks

All 997 tests passed, including learned corrections, stems and editor
mapping. Typecheck, desktop, web and extension builds passed. Offline PWA
navigation and standalone conversion passed. Both extension archives
contained all six required notices. Desktop and web notice checks passed.
The unchanged Minimal file matched the SHA-256 in `licenses/v5-minimal.txt`
(CC BY-SA 4.0). Compact dialogue JSON matched `licenses/colloquial.txt` (MIT).
No data source or license changed since Negar 1.3.0.

All seven budgets passed. Additional bytes over the smaller build were
394,200 for desktop and 189,675 each for Chromium and Firefox. Chrome 159
at 4× CPU throttling measured 135.2 ms for first conversion, 11.5 ms and
19.8 ms for edits at 1,000 and 10,000 words, and 7.71 MiB heap with pairs.

For a decoder rollback, rebuild `07592bd` and rerun the gates. For a full
rollback, retain Negar 1.3.0 at `8355d38`. Neither requires changing saved
corrections or model files.

## Detached ye and spaced corrections

Measured at `3c21cf4` before the engine change, with the local minimal model.
Neither set covers a detached article after a vowel, so new unit tests do.

| Measurement | Before | After |
|---|---:|---:|
| Public exact matches | 650/672 | 650/672 |
| Historical exact matches | 257/500 | 257/500 |
| Historical character / word edits | 527 / 446 | 527 / 446 |
| Unit tests | 1,455 | 1,504 |

`ye dafe ye nafar ro didam` gave یه دفعه‌ی نفر رو دیدم, and `hala ye chiz begam`
gave حالای چیز بگم. Editing the first to دفعه یه produced no learning event.
Both now convert correctly, and corrections containing a space are learned when they match an
offered reading or only change the spacing. Historical predictions are byte-identical.

### Article after a common noun

Word pairs alone did not separate the two readings. Requiring a person, animal or place before
`ye`, a verb that takes an object after the noun, an attested pair with یک and no known pair with
the head gave 12 of 18 article sentences (none before) and kept all 25 Ezafe sentences. These hand-written
sentences guided the rule, so they are not an independent evaluation.

## Word parts

Without saved parts, all public and historical predictions are unchanged. Parts only act on words
the lexicon and dictionary do not recognize with confidence, unless the rest is an inflectional ending.
With the stem `dar` → دار, `darbare ye film` used to become داربره‌ی فیلم and `darya` داریا.
Both now keep their known spelling.

## Negar 1.3.1 final evaluation

The optimization work concluded at the recorded 500-sentence development result of 471/500. The [release evaluation](bench/release-1.3.1.md) documents the blinded comparison, subsequent tuning, candidate recall and paired timing. The [public regression benchmark](bench/results/v1.3.1.md) covers 672 separate cases.
