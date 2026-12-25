# Negar 1.4.0 release report

Negar 1.4.0 adds control over saved corrections and translates the browser extension
into Persian, English and German. The language models are the same files as in 1.3.1.
The [changelog](../CHANGELOG.md) lists all changes.

## Quality

Conversion was compared with 1.3.1 under default settings and without saved corrections.

| Set | 1.3.1 | 1.4.0 | Changed outputs |
|---|---:|---:|---:|
| [Public benchmark](results/v1.4.0.md), exact match | 650/672 | 650/672 | 0 |
| 500-sentence development set, normalized exact match | 471/500 | 471/500 | 0 |
| 500-sentence development set, strict exact match | 428/500 | 428/500 | 0 |
| Historical set, exact match | 257/500 | 257/500 | not compared |

All sets have served development, so these results measure regressions. They make no new
accuracy claim. The blind comparison in the [1.3.1 evaluation](release-1.3.1.md) remains the latest.
The new reading of `ye` as an article changes none of the compared outputs. Its unit
tests cover it.

## Update from 1.3.1

The 1.3.1 store learned 168 simulated corrections, 15 of them as word starts, while
converting the 672 benchmark inputs. This produced 248 entries.

- 1.4.0 loaded and imported all 248 entries unchanged. Every lookup gave the same spelling.
- With these corrections, 669 of 672 outputs matched 1.3.1. The other three contain a known
  word that a saved word start no longer changes: شماره once and شمال twice.
- After 1.4.0 saved the entries again with a new word part, 1.3.1 still read every old correction.
- In Chrome 159, the installed service worker updated from the 1.3.1 build to 1.4.0 through the
  update button. The draft and all corrections remained, and conversion worked offline.

## Performance and size

| Chrome 159 on Windows, 4× CPU throttling | 1.4.0 | Limit |
|---|---:|---:|
| First conversion | 133.1 ms | 450 ms |
| Editing 1,000 words | 13.5 ms | 50 ms |
| Editing 10,000 words | 38.8 ms | 80 ms |
| JS heap with word pairs | 7.60 MiB | 10 MiB |

The 1.3.1 report used a different run, so its timings do not show a speedup. V5 Minimal adds
394,191 of 500,000 allowed bytes to the desktop HTML and 191,040 of 200,000 to each extension ZIP.

## Checks

- 1,758 tests, the type check and the desktop, web and extension builds passed.
- The offline check passed for PWA navigation and the standalone file.
- The unpacked extension converted text in Chrome and Edge in Persian, English and German,
  with English for other browser languages.

## Open before publishing

- Extension panels in Firefox. The package installs in Firefox 153.
- Both commands in the native context menu
- A physical phone
- A native-speaker review of the new Persian and German texts
- Store listing texts for the added languages
