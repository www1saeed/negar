# Negar 1.3.0 release notes and verification

[Negar 1.3.0](https://github.com/www1saeed/negar/releases/tag/v1.3.0) was published on 2026-12-22 at `8355d38`. The [Pages deployment](https://github.com/www1saeed/negar/actions/runs/51107379899) enabled the desktop download. Browser stores distribute updates separately.

## Release notes

Negar 1.3.0 uses neighboring words to choose Persian spellings offline,
including conversational phrases. Your saved corrections still take
priority. The correction keyboard now stays closed when you resume
typing Finglish. The PWA, desktop HTML, and Chrome, Edge and Firefox
extensions include the same offline ranking data.

The desktop file is about 1.62 MB and each browser extension is about
580 KB. The first conversion can take longer while the model loads.
The [Minimal data license](../licenses/v5-minimal.txt) is CC BY-SA 4.0.
The application and independent dialogue counts remain MIT licensed.

## Release verification

The [verification at 186f2c2](https://github.com/www1saeed/negar/issues/85#issuecomment-7957134085) covers the application and extension sources for this release. The standard build includes the dialogue model and compressed V5 Minimal. Full V5 remains excluded under [#98](https://github.com/www1saeed/negar/issues/98).

| Development set | Version | Exact | CER | WER |
|---|---|---:|---:|---:|
| Versioned | [1.2.1](results/v1.2.1.json) | 639/672 | 0.84% | 2.45% |
| Versioned | [1.3.0](results/v1.3.0.json) | 640/672 | 0.81% | 2.31% |
| Historical | 1.2.1 | 161/500 | 5.150% | 15.546% |
| Historical | 1.3.0 | 188/500 | 4.677% | 14.168% |

The [benchmark summary](results/v1.3.0.md) covers the public set. Two predictions improved and none regressed. Neither development set estimates accuracy on unseen messages. The [868-sentence study](compression.md) compared Minimal with dialogue alone. The 600-sentence comparison below predates both models.

All 923 tests passed. In Chrome 159 on Windows at 4× CPU slowdown, the budget run measured 377.7 ms for first conversion, 29.3 ms and 56.5 ms for edits in 1,000 and 10,000 words, and 7.61 MiB of JS heap after loading word pairs. All seven [limits](../docs/PERFORMANCE.md) passed.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Desktop HTML | 1,624,805 | `8b70fa5182be9a0ec5407f2991bf5e5c05556839d020997d6f5b7f236ace2893` |
| Chromium ZIP | 580,258 | `f3f6e8d32f48daef2d673fe019bf1f028525e44b976f184fbc6e23d5f1eba07a` |
| Firefox ZIP | 580,353 | `8ba7ccf1afb7c7f3dc049d698c319553d3f1b5a094904da57213b86312cfc25f` |
| Firefox source ZIP (Windows) | 2,320,996 | `c7f13f5a3cb53add9ddd88150945d37f8113986c3a0d8e1fe8cb71baf0de8e33` |

### Earlier browser verification at 964f4c9

- Both manifests and the app report version 1.3.0. Chrome and Firefox
  packages have the same 15 paths and identical contents except for
  the manifest. The six project and data license files match the sources.
  An isolated install from the Firefox source archive with Node 24 and
  `npm ci --offline` rebuilt both ZIPs byte for byte on Windows.
- Chrome 159 and Edge 159 passed the unpacked extension tests, including
  offline use, correction persistence, keyboard input, undo and editor
  integration. Edge required the port-based launcher after the pipe
  launcher timed out. Firefox 153.9 passed the temporary add-on tests.
  These checks do not cover store installations.
- Chrome upgraded the local PWA from the 1.2.1 cache `c614a57723d7` to
  `0b9ab17fb1ba` and back. Offline navigation, a seeded correction and
  a Leipzig-dependent phrase worked after both transitions. The upgraded
  app also produced the expected Minimal reading. Cache IDs refer to the
  local builds and can differ with deployment settings.
- The [independent evaluation](compression.md) and [measurements](../DEVELOPMENT.md)
  cover the model change. No retired holdout was reused. The smaller build
  remains available with `NEGAR_MINIMAL_MODEL=0`.
- The [standalone mobile test](../DEVELOPMENT.md#mobile-editor-measurements-83)
  ran in Chrome on a physical Android phone for #83. The maintainer
  recorded 206.3 ms to editor readiness, 116.5 ms for the first 63 words
  and 7.1 ms per edit in 10,000 words. Its approximate browser heap
  includes the editor workload. All seven reference budgets passed in #99.

Follow the [rollback plan](#rollback)
if necessary. Preserve saved corrections and restore the whole web tree,
including the service worker. For a model-only fallback, rebuild every
channel with Minimal disabled and check that its payload and notice are absent.

## Earlier release evaluation freeze

Compare v1.2.1 (d1e5c49618a1649d797a421bd294009fc3c20275) against
1afed9e94f0e4b309f7ddbb9f5f8559b7a156299, engine tree
ade0ec928fc98d4ea77e28c3537bbe8e37a17b7c. Use the shipping defaults with
Leipzig pairs loaded, Persian digits, ZWNJ and empty learning state.
Only packaging, evaluation tools and documentation may change.

Frozen local weights (SHA-256), all excluded from distribution under #82:

- V5 source `2d3771c881b74668d1af1ac8869c677280420280135441f58ea537d67708f08e`
- Packed V5 `d0bce626b92485ca4c8bd4c7d7acc0b1cd0ee507d80dbb987ea26ab797e090f2`
- Register `ba82ca824193712c55943f77013a0a552dc460ee199b79705e752db60cc59791`
  with fixed boost 0.9 and smoothing 8.

Use the [previous protocol](holdout.md) and its upstream snapshot, excluding
all previous selections on both sides before taking the next 600 eligible
pairs in hash order. Require at least 500. No inspection, adaptation or tuning.
Commit input and sealed reference hashes before prediction, then freeze both
output hashes before scoring. Report normalized EM, pooled CER and WER,
raw output changes, exact gains and losses, and paired bootstrap intervals.
Compare builds with the same browser harness and machine. Do not tag or publish.

## Earlier evaluation results

Freeze 650fa77. The runtime tree is unchanged from the merge of #89.
Packaging changes include the app, lockfile and extension versions and the
project license banner. Timing measurements precede the banner addition.
The separately published core package stays at 0.4.0.

### Accuracy

| Set | Version | Exact | EM | CER | WER |
|---|---|---:|---:|---:|---:|
| Official | Both | 639/672 | 95.09% | 0.84% | 2.45% |
| Historical | 1.2.1 | 161/500 | 32.20% | 5.150% | 15.546% |
| Historical | 1.3.0 RC | 173/500 | 34.60% | 4.895% | 14.918% |
| New holdout | 1.2.1 | 159/600 | 26.50% | 8.046% | 29.713% |
| New holdout | 1.3.0 RC | 161/600 | 26.83% | 7.980% | 29.654% |

All official outputs matched 1.2.1 byte for byte. Of 33 changed historical
predictions, 12 gained exact matches and none lost one. Both sets are development
data. Their scoring conventions differ from each other.

On the new holdout 23 raw outputs changed. Four became exact and **two lost
an exact match**. Character edits fell from 1,575 to 1,562 and word edits
from 1,521 to 1,518. Paired 95% intervals in percentage points for RC minus
1.2.1 (10,000 sentence resamples with seed 84) were EM [-0.50, +1.17],
CER [-0.121, -0.015] and WER [-0.189, +0.060]. Only the character error
interval excludes zero. Do not infer a general accuracy improvement.

The [external TTS dataset](https://github.com/mmahdibarghi/finglish-dataset/tree/45682a2d114559ea92cf9f544eb17a0e7b2a17fe)
is evaluation-only. This sample shares its source with #84 and has no separate
native-speaker adjudication. It cannot establish performance on natural chat.
The selector rejected 747 duplicates or near matches, including the 600
previously used pairs, checking both sides against development, training and
selected examples as applicable. No per-case review or tuning was performed.

### Audit trail

1. Extract the tagged 1.2.1 tree with Git archive. Verify engine and core source
   blobs against the tag. Run the same Node 24 installation and dependencies
   for both builds. The tagged engine and the candidate have identical
   performance entry modules.
2. With the private snapshots from #84, run `python -B bench/holdout.py prepare-release`
   in a clean workspace. The original run locked input and reference hashes
   in 7c9b06b. Preparation now verifies both hashes in memory before writing
   to `bench/local/h85/` and refuses to replace an existing selection.
   Run `python -B -m unittest bench.test_holdout` for synthetic checks.
3. In separate Vite module runners with config disabled, call
   `addLeipzigPairs()` then `pinglishToPersian(input, {astMode:'zwnj', persianDigits:true})`
   for each input ID. Store ID-to-output JSON in base.json and candidate.json.
   Lock their hashes in predictions.json and the manifest hash in Git before
   opening references. See [the recorded hashes](release-1.3.json), commit 8451a0f.
4. `python -B bench/holdout.py score-release` checked those hashes and scored
   all 600 once. The sample is retired. Keep all data and predictions local.

### Performance and size

Chrome 159.0.8154.112 on Windows, same benchmark script against both builds.
Medians from five setups and three editor sessions. The second profile uses
4× CPU throttling on the same host. These are local observations with no
physical phone measurements.

| Metric | 1.2.1 | 1.3.0 RC | 1.2.1 at 4× | RC at 4× |
|---|---:|---:|---:|---:|
| First conversion (ms) | 28.0 | 32.5 | 215.9 | 237.4 |
| Editor ready (ms) | 315.9 | 357.9 | 2,273.1 | 2,081.0 |
| Edit 1,000 words (ms) | 3.0 | 3.1 | 26.1 | 27.8 |
| Edit 10,000 words (ms) | 7.9 | 7.4 | 50.1 | 51.6 |
| Heap with Leipzig (MiB) | 5.9 | 6.1 | 5.9 | 6.1 |

| Raw bytes | 1.2.1 | 1.3.0 RC |
|---|---:|---:|
| Desktop HTML | 1,190,250 | 1,198,419 |
| Web entry JS | 833,167 | 841,322 |
| Chromium ZIP | 371,459 | 374,150 |
| Firefox ZIP | 371,554 | 374,245 |

### Verification and decision

- Clean install, all 882 Vitest cases, three Python holdout tests, type checking,
  official and historical benchmarks, CI baseline gate, suggestion benchmark,
  desktop/web/extension builds, core ESM imports and npm pack dry run passed.
- Offline standalone and PWA conversion passed. A local Chrome upgrade replaced
  cache c614a57723d7 with 58d3319c4b1e. Offline navigation loaded the RC entry,
  retained a seeded 1.2.1 correction and converted a phrase requiring Leipzig.
- Temporary Firefox 153.9.0 and unpacked Chrome 159 extension tests exercised
  conversion, undo, correction learning, reload, reset and rich text. The first
  Chrome run lost a DOM node during automation. A complete unchanged rerun
  passed. Browser checks used isolated local fixtures and profiles. No store
  installation, physical mobile device or separate Edge run was tested.
- Reviewed the diff from 1.2.1. Dictionaries, pair data, font notices and
  storage schema remain unchanged. Both ZIPs have the expected file list,
  matching scripts, 1.3.0 manifests, project LICENSE and all three data notices.
  The web and desktop bundles contain the project LICENSE, three data notices
  and font notice. The combined build and both individual build commands
  verify the complete notices in their respective outputs, including lazy chunks.
  The desktop file changed only by the 1,586-byte project notice and separator.
  No model assets or private dataset files were found.
- [Hazm](https://github.com/roshan-research/hazm) uses MIT,
  [Common Voice sentence data](https://github.com/common-voice/common-voice/blob/main/server/data/LICENSE)
  uses CC0, and [Vazirmatn](https://github.com/rastikerdar/vazirmatn) uses OFL 1.1.
  Retain [Leipzig attribution and changes](../licenses/leipzig-corpora.txt)
  under the recorded CC BY 4.0 terms. The review relies on the existing project
  record for Leipzig. No new permission was obtained. That build excluded the research data and weights. [#82](https://github.com/www1saeed/negar/issues/82) later cleared V5 Minimal.

The two exact losses and cold-start measurements above apply to the early evaluation build. See [release verification](#release-verification) for the final model.

## Rollback

Before deployment retain the 1.2.1 static build and the previous 1.2.0
extension packages. Restore the complete previous web tree and service worker
together, then verify the cache transition offline. Restore the previous
desktop file. For stores, submit the prior extension code under a higher
accepted version if a downgrade is unavailable. Preserve existing storage
and verify correction lookup after rollback. Merging main triggers Pages
deployment, so obtain approval before merging.
