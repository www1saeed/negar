# Negar 1.3.0 and offline Persian spelling in context

Type **in chie dige?** in the [editor](https://negar.1irani.com/) and read **این چیه دیگه؟**. Once the web app is ready offline, disconnect and reload. The same compact language model runs on the device. Correct a name, close the Persian keyboard and keep typing in Latin letters. Saved readings take priority.

**Research question.** Can a small, locally stored model improve spelling choices on unseen sentences while keeping long drafts responsive? We tested the production configuration at [f5e4de0](https://github.com/www1saeed/negar/commit/f5e4de0). It includes the dialogue model and compressed V5 Minimal. The [1.3.0 benchmark](../bench/results/v1.3.0.md) confirms the same scores at `186f2c2`.

**Main result.** Adding Minimal to the dialogue build reduced word error from 19.321% to 17.896% on 868 held-out sentences. Compression preserved every output and cut the model payload by 64.2%. The additional context costs time on first use. Most of the word error reduction came from synthetic inputs.

## How the editor chooses a spelling

1. **Find candidates.** The [lexicon and pair data](DATA_SOURCES.md) include 27,123 dictionary words and 113,873 distinct pairs after merging the Common Voice and Leipzig tables. Verb stems and pronunciation rules help generate spellings. The editor reuses unchanged lines and looks up adjacent tokens directly. A literal spanning several lines requires whole-text processing. The first Pinglish word triggers dictionary indexing.
2. **Read the phrase.** V3 added context and morphology rules. The full V5 experiment then scored sequences of alternatives. It broke 24 tests and lost four benchmark matches. We restricted replacements using phonetic fit, phrase boundaries, Ezafe and verb endings. A separate review removed vocabulary and pairs that overlapped the regression set. The historical score fell from 263 to 217 out of 500 after removal. We report the reviewed results below.
3. **Recognize conversation.** We wrote 200 original dialogue lines and built a separate 26,056-byte table of word and sequence counts. Smoothing draws on shorter contexts when counts are sparse. We compared interpolation with fixed and adaptive positive boosts on development data, testing weights 0.15, 0.35, 0.6 and 0.9 and smoothing values 1, 8 and 32. The fixed 0.9 boost with smoothing 8 won the selection rule after a tie on smoothing. It reranks candidates with neighboring evidence.
4. **Reduce the data.** Minimal keeps project vocabulary, discards counts below four and rounds retained counts down to powers of two. Pair starts and ends come from disjoint sets, preventing chains of lexical pairs. The only triples surround a word with sentence markers. The [distribution review](MODEL_RIGHTS.md) covers this exact aggregate. Full V5 remains research-only. The finite source checks cannot guarantee anonymity.
5. **Protect ambiguous names.** Missing transitions count as unknown. The decoder uses existing pair evidence and limits the influence of phonetic distance. A preposition alone cannot promote a replacement with no better pronunciation match. We accepted a lower development score to remove a bias against uncommon names.
6. **Keep people in control.** The editor respects saved choices. Closing the correction keyboard returns typing to the original field. Tests cover both applying and dismissing a correction. The model uses no remote inference API. See [storage and analytics](PRIVACY.md).

## Evaluation design

We tuned on 672 versioned examples and 500 historical regressions. We froze code and data before the independent comparisons, filtered near-duplicates and separated prediction from reference scoring. We scored actual outputs and retired each holdout after evaluation. The [protocol](../bench/holdout.md) and [compression experiment](../bench/compression.md) record source revisions, exclusion rules and hashes. Private inputs stay local.

**Exact match (EM)** counts complete matches under each protocol. **Character error rate (CER)** and **word error rate (WER)** divide the total insertions, deletions and substitutions by the number of reference characters or words. Lower error rates are better. A sentence with one wrong letter can fail EM. Differences in normalization, accepted variants and text length limit comparisons across sets.

### Development results

| Configuration | Exact /672 | CER | WER | Historical exact /500 | CER | WER |
|---|---:|---:|---:|---:|---:|---:|
| 1.2.1 | 639 | 0.84% | 2.45% | 161 | 5.150% | 15.546% |
| Reviewed rules before dialogue | 639 | 0.84% | 2.45% | 173 | 4.895% | 14.918% |
| Full V5, local research | 647 | 0.65% | 1.75% | 217 | 4.210% | 12.935% |
| Initial Minimal with dialogue | 639 | 0.82% | 2.38% | 174 | 4.865% | 14.797% |
| **Reviewed Minimal with dialogue** | **640** | **0.81%** | **2.31%** | **188** | **4.677%** | **14.168%** |

Negar 1.3.0 improved on 1.2.1 by one exact result on the versioned set and 27 on the historical set. Full V5 scored higher but retains information excluded from distribution. The [development log](../DEVELOPMENT.md) includes rejected alternatives and per-stage regressions.

### Two examples from the versioned benchmark

| Input | 1.2.1 | 1.3.0 | Interpretation |
|---|---|---|---|
| `in chie dige?` | این چی دیگه؟ | این چیه دیگه؟ | The colloquial ending now matches the reference. |
| `man daram miam, ye rob dige oonjam` | من دارم میام، یه رب دیگه اونجم | من دارم میام، یه ربع دیگه اونجم | The quarter-hour expression improves. The last word still differs from اونجام. |

Run `npm run bench -- --no-write --compare bench/results/v1.2.1.json` to see these cases. The second illustrates why an improvement in edit distance need not increase the exact count.

### Three independent questions

| Study | Comparison on the same sentences | Exact matches |
|---|---|---:|
| [Dialogue research](../DEVELOPMENT.md#84--independent-comparison-and-colloquial-persian), 600 | Full V5 versus full V5 with fixed dialogue boost | 186 → 187 |
| [Early release evaluation](../bench/release-1.3.md), another 600 | 1.2.1 versus the candidate before dialogue and Minimal | 159 → 161 |
| [Minimal evaluation](../bench/compression.md), 868 | Dialogue alone versus dialogue with Minimal | 88 → 98 |

The early release test gained four matches and lost two. These studies do not establish a blinded advantage for 1.3.0 over 1.2.1. That question requires a fresh paired evaluation.

### What changed on the 868 sentences?

| Source | Exact before → after | CER before → after | WER before → after |
|---|---:|---:|---:|
| External TTS pairs, 268 | 71 → 75 | 7.755% → 7.471% | 29.683% → 29.050% |
| Synthetic romanization, 600 | 17 → 23 | 5.548% → 5.136% | 17.726% → 16.179% |
| **Pooled** | **88 → 98** | **5.822% → 5.427%** | **19.321% → 17.896%** |

Minimal changed 244 outputs. Ten gained exact matches and none lost one. Individual errors can still increase in sentences that miss both references. We resampled 868 sentence pairs with replacement 10,000 times (seed 84), recomputing pooled rates on each draw. The paired 95% bootstrap intervals for the change in percentage points were +0.46 to +1.96 for EM, −0.456 to −0.337 for CER and −1.618 to −1.239 for WER. Synthetic inputs contributed 222 of the 236 fewer word edits. Source overlap with the original counts cannot be ruled out. These results cannot predict accuracy for a particular person's messages.

![Change after adding Minimal, in percentage points. Exact match rose by 1.15, character error fell by 0.395 and word error fell by 1.425. The lines show the paired 95% intervals reported above.](minimal-effects.svg)

## Engineering experiments

| Experiment | Observation | Decision |
|---|---|---|
| Full V5 binary blocks and precomputed indexes | Engine heap plus backing storage fell from 75.6 to 23.6 MiB. Removing singleton triples cost one historical match. | Retain lossless indexing for the research comparison. |
| Local caching and gzip | A cached asset reduced repeat loads. Gzip increased throttled module load from 161.2 to 562.2 ms in the full model experiment. | Keep that experiment separate from the embedded production model. |
| Minimal CPU work | Skipping unnecessary rewrites and deferring phonetic costs reduced warm 4× conversion from 45.6 to 29.4 ms with the same predictions. | Reuse costs within each segment. |
| Lossless transport | Prefix coding and compact counts, offsets and postings reduced 804,620 bytes to 288,342 before Base64. Additional DEFLATE pushed first conversion to 429.2 ms at 4×. | Use the compact encoding without extra DEFLATE. |

### Cost of extra context

The [paired build experiment](../DEVELOPMENT.md#issue-82--lossless-compression-and-independent-evaluation) used the same reference machine. The two Minimal builds reproduced identical raw predictions on all 868 sentences. The smaller build omits Minimal.

| Measurement | Dialogue only | Minimal unpacked | Minimal compressed |
|---|---:|---:|---:|
| Desktop HTML, bytes | 1,230,094 | 2,311,028 | 1,623,574 |
| Chrome ZIP, bytes | 390,782 | 777,572 | 580,072 |
| Firefox ZIP, bytes | 390,877 | 777,667 | 580,167 |
| First conversion, desktop | 35.7 ms | 50.6 ms | 56.1 ms |
| First conversion, 4× CPU | 254.7 ms | 333.3 ms | 360.1 ms |
| Heap before word pairs | 6.0 MiB | 8.1 MiB | 7.4 MiB |

Compression added 26.8 ms to first conversion at 4× compared with unpacked Minimal. It saved 687,454 bytes in the standalone file. The 64.2% saving refers only to the model payload.

## Reproduction and deployment

Follow the [benchmark guide](BENCHMARK.md) and [performance protocol](PERFORMANCE.md). The [release verification](https://github.com/www1saeed/negar/issues/85#issuecomment-7954945297) records packages and checksums for `f5e4de0`. Updating the bundled README changes extension ZIP hashes even with identical code. Chrome on an Android phone took a median 7.1 ms to edit a character in 10,000 words. The [device protocol](../DEVELOPMENT.md#mobile-editor-measurements-83) measures synchronous editor work and excludes the next paint. Device model and browser version were not recorded. Store installations were outside this test.

[Try Negar](https://negar.1irani.com/) · [Install the extension](EXTENSION.md) · [Review the release and rollback plan](../bench/release-1.3.md)
