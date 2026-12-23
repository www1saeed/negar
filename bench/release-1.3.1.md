# Negar 1.3.1 evaluation

Negar 1.3.1 improves the analysis of Persian compounds, noun and verb inflection,
Ezafe and loanwords. The offline ranker uses local context to choose spellings.
Confirmed corrections take priority. Standard builds continue to use compressed
V5 Minimal and the compact dialogue table. The first conversion shares the
built-in word list and its fingerprint between the frequency and pair indexes.
The dictionary index also avoids allocating a temporary skeleton list per word.

## Quality

The 500-sentence evaluation contains 3,822 input words from 500 distinct source
documents and 1,115 accepted references. Inputs and references were sealed before
the blinded comparison. Both versions ran locally with the same production
model configuration and without learned corrections. Later revisions used those
same sentences for error analysis, so the final column is a development result.

| Metric | Negar 1.3.0, blind | Negar 1.3.1, blind | Negar 1.3.1, after tuning |
|---|---:|---:|---:|
| Normalized sentence exact match | 183/500 (36.60%) | 320/500 (64.00%) | 471/500 (94.20%) |
| Strict exact match | 166/500 (33.20%) | 292/500 (58.40%) | 428/500 (85.60%) |
| Character error rate | 4.86% | 2.01% | 0.25% |
| Word error rate | 14.27% | 6.95% | 1.78% |
| Candidate recall at comparable positions | 437/467 | 454/467 | 464/467 |

Normalized exact match compares character sequences after folding Arabic
yeh/kaf, removing selected marks and ignoring word boundaries. Strict exact
match requires the output to equal an accepted reference. CER and WER use the
closest reference at character and word level respectively. Candidate recall
uses the logged ranking pool on 467 aligned, unambiguous positions.

The blind exact-match gain was 27.40 percentage points (paired bootstrap 95%
interval, 23.60 to 31.40). It corrected 137 sentences with zero exact-match
losses. Five sentences had more character or word edits. The last tuning round
corrected 17 sentences and introduced zero new sentence, character or word
regressions across 3,072 evaluated cases.

The [public benchmark](results/v1.3.1.md) separately covers 672 development
cases. Negar 1.3.1 matched 650 exactly, up from 640, with 0.59% CER and 1.61% WER.
There were zero regressions in the versioned benchmark comparison.

## Performance

In the final tuning round, the median time to convert the same 500 inputs fell
from 450.23 ms to 443.20 ms (−1.56%). Each revision ran 80 times in alternating
order. The two measurement blocks changed by −3.36% and +3.51%. These timings
measure local conversion of the entire set in Node and exclude application
startup and browser input handling. In the initial frozen blind comparison, the
older 1.3.0 engine took 307.81 ms and the initial 1.3.1 engine took 445.97 ms in
separate median measurements. Those timings use a different run design from
the final paired comparison.

## Build and browser checks

The Web/PWA, standalone HTML, Chromium ZIP and Firefox ZIP builds completed.
The offline Chrome check passed for PWA navigation and standalone conversion.
The extra payload from V5 Minimal measured 394,195 bytes in desktop HTML
and 191,048 bytes in each extension ZIP, within their respective 500,000 and
200,000 byte limits.

| Chrome 159 on Windows, 4× CPU throttling | Before, two runs | After, verification run | Limit |
|---|---:|---:|---:|
| First conversion | 462.5–463.0 ms | 384.5 ms | 450 ms |
| Editing 1,000 words | 32.3–34.2 ms | 32.7 ms | 50 ms |
| Editing 10,000 words | 55.7–56.9 ms | 51.9 ms | 80 ms |
| JS heap with word pairs | 8.31 MiB | 7.56 MiB | 10 MiB |

An earlier measurement with the startup optimization recorded 439.5 ms for
first conversion. The final budget check passed all seven limits. The review
fixes and the startup optimization preserved all 500 sentence outputs and
the 464/467 candidate-recall result. The public benchmark preserved 650/672
exact matches.

The source corpora, sentence lists and annotation records remain local.
