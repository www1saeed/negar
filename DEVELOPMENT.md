# Negar 1.3.0 development baseline

Branch `develop/negar-v1.3.0` starts at `v1.2.1` (`d1e5c49618a1649d797a421bd294009fc3c20275`).
The engine and package version remain unchanged. Measurements used Windows, Node 24.19.0,
npm 11.17.0 and Python 3.13.15.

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
