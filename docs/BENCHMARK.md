# Quality benchmark

## Negar 1.4.0

The [672-case benchmark](../bench/results/v1.4.0.md) yields the same prediction as 1.3.1 for
every case. The [release report](../bench/release-1.4.0.md) covers the other checks.

## Negar 1.3.1

The [672-case benchmark](../bench/results/v1.3.1.md) yields 650 exact matches,
0.59% CER and 1.61% WER. The [release evaluation](../bench/release-1.3.1.md)
also reports the separate 500-sentence blind comparison and later tuning results.

## Negar 1.3.0

The [summary](../bench/results/v1.3.0.md) and [predictions](../bench/results/v1.3.0.json)
record the default model at `186f2c2`. Against [1.2.1](../bench/results/v1.2.1.json),
`colloquial-085` gained an exact match and `chat-037` needed fewer edits.
The remaining 670 predictions were unchanged. The Markdown summary rounds
percentages to one decimal place. The JSON retains rates to four decimal places.

For the [1.3.0 study](RESEARCH.md), run `npm run bench -- --no-write --compare bench/results/v1.2.1.json` with the default build settings. The 672 cases measure regressions. Run `npm run bench -- --historical` separately only with the local 500-case kit. That mode takes no other flags. Neither set is a blind test. Follow the [holdout protocol](../bench/holdout.md) with fresh data for new claims. The scored 600, 600 and 868 sentence sets are retired.

Negar's conversion quality is measured with a fixed, versioned dataset of realistic Finglish
inputs and their correct Persian spelling. Every change to the engine (`src/engine/`) should
report its effect on this benchmark: before and after, overall and per category.

The benchmark runs fully offline, needs no extra dependency and is deterministic: the same
engine and dataset always give the same report.

### Reading the public results

The [public benchmark](https://negar.1irani.com/en/benchmark/) computes the
current engine score at build time with the application model selection
and Leipzig pairs. The top figures cover all 672 development items. The
first table compares versions with the same full dataset. The trend chart
and the category and difficulty plots cover the original 580 items.
Node timing includes scoring. The separate Chrome measurements identify
the reference build. See the [audit](../DEVELOPMENT.md#public-documentation-audit-for-85)
for the previous discrepancy and the verified scores.

## Running it

```bash
npm run bench                                          # run, print, write bench/results/latest.{json,md}
npm run bench -- --compare bench/results/v1.0.0.json   # compare with the v1.0.0 baseline
npm run bench -- --failures 30                         # also print 30 items that differ
npm run bench -- --category ezafe --category verbs     # only some categories
npm run bench -- --no-write                            # print only
```

| Option | Meaning |
|---|---|
| `--label <name>` | name of the run in the report (default: engine version and commit) |
| `--out <file.json>` | report path; a Markdown summary is written next to it |
| `--no-write` | write no files |
| `--compare <report.json>` | compare with an earlier report on the items both share; must not be the `--out` file |
| `--max-exact-drop <points>` | exit code 1 if exact match drops by more than this many percentage points (or if the reports share no items) |
| `--max-cer-increase <points>` | exit code 1 if CER grows by more than this many percentage points |
| `--failures <n>` | print the first n items that are not an exact match |
| `--category <name>` | only this category (repeatable) |
| `--ast-mode zwnj\|space` | perfect ending رفته‌است / رفته است (default `zwnj`, as in the app) |
| `--latin-digits` | keep 0–9 (default: Persian digits, as in the app) |

The engine runs with the app's default settings, the built-in dictionary and word pairs, and
**no learned corrections**: the benchmark measures what a new user gets.

`bench/results/latest.*` is ignored by Git. Reports of released versions are committed as
`bench/results/v<version>.json` / `.md`.

### In CI

`.github/workflows/ci.yml` runs

```bash
npm run bench -- --no-write --compare bench/results/v1.0.0.json --max-exact-drop 0 --max-cer-increase 0
```

so a pull request fails if it makes the engine worse **overall** than the last release on the
common items, or if the two reports share no items at all. Single items may still regress when others improve more: the comparison lists
them (*Regressed*), and the pull request should explain each one.

## What is measured

All texts are compared after a **rendering-neutral normalization**: Unicode NFC, trimmed,
whitespace runs collapsed, and ZWNJs removed only where they change nothing on screen (doubled,
next to a space, or after a non-joining letter such as ا د ر ز و). Letter variants (ي/ی, ك/ک),
digits and punctuation are *not* normalized – they are scored.

An item may list further correct spellings in `accept` (e.g. خانه‌ی / خانهٔ / خانه for an Ezafe
after h, or لطفاً / لطفا). The output is scored against the closest of them.

| Metric | Definition | Read it as |
|---|---|---|
| **Exact match** | share of items whose output equals an accepted reference | "how often the user has nothing to fix" – the headline number |
| **CER** | character edits (Levenshtein) ÷ reference characters, summed over all items | size of the remaining errors; one wrong letter in a long sentence counts little |
| **WER** | word edits ÷ reference words (words split at spaces; a ZWNJ keeps one word) | how many words the user has to touch |
| **ZWNJ precision / recall / F1** | ZWNJ decisions between letters that output and reference share | half-space quality, independent of letter errors elsewhere |
| ZWNJ error kinds | written as a space, glued, ZWNJ instead of a space, ZWNJ inside a joined word | which way the half-space goes wrong |
| **Orthography** | items whose raw output has Arabic ي/ى/ك, Arabic-Indic digits, digits in the other script, Latin words the reference does not have (expected Latin text such as `GitHub` is matched word by word), ASCII `, ; ?`, diacritics, stray ZWNJs or double spaces – each only if the reference does not have it | Persian typography beyond the letters |
| **Punctuation error rate** | edits between the punctuation sequences of output and reference ÷ reference punctuation marks, over items where either side has punctuation; the edit count is always shown, and the rate is *n/a* when the references have no marks | ، ؛ ؟ « » and the like, including marks the output adds |

Results are also broken down **per category** and **per difficulty**.

### Interpreting changes

- Exact match and CER usually move together. A change that fixes many short words raises exact
  match more than CER; a change in long chat messages lowers CER more than it raises exact match.
- Look at the category table first: a gain in one category must not be paid for by another.
- The comparison re-scores the older output against the **current** accepted references, so a
  corrected or added reference changes both sides alike and is never reported as an engine change.
- Always read the *Regressed* list. A regression on a deliberately chosen item (see `notes` in
  the dataset) is a real loss, even when the totals improve.
- Differences of one or two items are real (the engine is deterministic) but small: 1 item is
  0.17 percentage points of exact match at 580 items.

## The dataset

`bench/data/` – one JSON Lines file per category, plus `manifest.json`.

| Category | What it covers |
|---|---|
| `words` | single common words and their spelling variants (kh/x, gh/q, oo/u) |
| `verbs` | mi-/nemi-, endings, past, perfect, future, subjunctive, imperative, clitics, compound verbs |
| `ezafe` | -e / -ye after consonants, vowels and h, adjectives, prepositions, context readings |
| `zwnj` | plurals with -ha, -tar/-tarin, suffixes after h, compounds |
| `colloquial` | spoken Tehrani forms as typed in chats |
| `names` | personal names, cities, countries, poets |
| `loanwords` | English, French and Arabic loanwords in Persian script |
| `mixed` | Persian with English words, and Latin text in backticks |
| `numbers-punctuation` | digits, decimal and thousands separators, ، ؛ ؟ |
| `sentences` | complete standard sentences, homographs in context |
| `chat` | longer chat messages with several clauses |

Difficulty: **1** single word, **2** phrase, **3** sentence, **4** longer or chat-style text.

One item per line:

```json
{"id":"ezafe-002","difficulty":2,"input":"khaneye man","reference":"خانه‌ی من","accept":["خانهٔ من","خانه من"]}
```

| Field | |
|---|---|
| `id` | unique, `<category>-<number>` by convention; never reuse an id for a different input |
| `difficulty` | 1–4 |
| `input` | Finglish as people type it |
| `reference` | correct Persian; write ZWNJ as `‌` so it is visible in reviews |
| `accept` | optional further correct spellings |
| `source` | optional; default from the manifest |
| `since` | optional dataset version that added the item; default `1.0.0` |
| `notes` | optional: why the item is there, which reading is meant |

`npm test` validates the dataset (`bench/dataset.test.ts`): valid fields, unique ids, the 580
original items unchanged in number, at least 500 items, every category and difficulty present, references in Persian characters (no ي/ك, no
Arabic-Indic digits, no misplaced ZWNJ).

### Rules for references

- The reference is what a careful writer would write, **not** what the engine currently
  outputs. Never change a reference to make the engine pass.
- Standard modern orthography: ZWNJ in می‌/نمی‌, before ‌ها and after h before suffixes
  (خانه‌ام, خانه‌ای); Persian ی/ک and digits; Persian punctuation.
- Colloquial input gets a colloquial reference (`mikham` → می‌خوام), formal input a formal one.
- Where several spellings are equally correct, list them in `accept` instead of picking one.
- If an input is truly ambiguous without context, give it context or explain the intended
  reading in `notes`.

To add an item, choose the category file, allocate a new ID, and write the input,
reference and difficulty on one JSON line. Add alternatives or provenance when needed.
Update the dataset version and changelog, run `npm test`, then compare a new benchmark
report with the previous baseline. The comparison uses shared IDs, so review new items
directly in the new report.

### Provenance and license

All items of dataset 1.0.0 were **written for this benchmark** by the Negar maintainers
(`source: "negar-authored"`). None is copied from a corpus, website, chat log or other
third-party text. They are licensed with the repository under the MIT license.

External material may only be added with a license that allows redistribution, recorded as a
new entry in `manifest.json` → `sources` (provenance and license) and in `licenses/`. Text
under non-commercial or unclear licenses (e.g. CC BY-NC) must not be added.

The downloadable [Leipzig Corpora](https://wortschatz.uni-leipzig.de/en/download) are licensed
under CC BY 4.0, not CC BY-NC (see their [usage page](https://wortschatz.uni-leipzig.de/en/usage)).
The Wortschatz Leipzig team confirmed by email in December 2026 that data derived from them may be
published under MIT, provided the corpus is attributed. Such data needs a `sources` entry and a
`licenses/` file with the CC BY 4.0 attribution, like any other external source.

### Versioning

The dataset has its own version in `manifest.json` and a changelog in
[`bench/data/CHANGELOG.md`](../bench/data/CHANGELOG.md):

- **patch** – fixed references or notes (results of older reports may change slightly),
- **minor** – new items (comparisons use only common items, so older reports stay comparable),
- **major** – removed or renumbered items, or a changed scoring rule.

The report records engine version, commit and dataset version.

## Baseline: v1.0.0

[`bench/results/v1.0.0.md`](../bench/results/v1.0.0.md) – engine 1.0.0, dataset 1.0.0, 580 items:
exact match **84.8 %**, CER **3.0 %**, WER **8.6 %**, ZWNJ F1 100 %, no orthography issues,
no punctuation errors.

What the baseline shows:

- Orthography, ZWNJ and punctuation are solid; nearly all errors are **wrong word choices**.
- Weakest categories: `chat` (37 % exact), `mixed` (60 %), `loanwords` (75 %),
  `numbers-punctuation` (80 %).
- Typical errors: long vowels dropped in unknown words (`taksi` → تکسی, `online` → انلینه,
  `restoran` → رسترن), frequent words read as a rarer homograph (`bayad` → بید, `kaveh` → کوه,
  `khodaro` → خودرو), the colloquial copula -e dropped (`khube` → خوب, `chetore` → چطور), and
  `ye` glued to the previous word (`kardi ye` → کردیی).

These are the starting points of the quality work in #36.

## 1.1.0 release candidate

The [candidate report](../bench/results/v1.1.0-rc.md) and [JSON](../bench/results/v1.1.0-rc.json)
record the engine at `fef7d82` before the release version bump. Against v1.0.0 on the same
580 items, exact match rose from 84.8% to 91.9%, CER fell from 3.0% to 1.6%, and WER fell from
8.6% to 4.4%. The comparison reported 45 improvements and zero regressions. ZWNJ F1 stayed
at 100%, with zero punctuation errors in both reports.

```sh
npm run bench -- --no-write --compare bench/results/v1.0.0.json
```

## v1.1.0 final report

The [final report](../bench/results/v1.1.0.md) and [JSON](../bench/results/v1.1.0.json)
were generated after the version bump on `9232454`. All 580 outputs match the candidate
report. The final comparison with v1.0.0 records 45 improvements, zero regressions, and
an exact match of 533/580 (91.9%).

```sh
npm run bench -- --no-write --compare bench/results/v1.0.0.json --max-exact-drop 0 --max-cer-increase 0
```

## Dataset 1.1.0

Dataset 1.1.0 adds 92 items (`since: "1.1.0"`), written after the 1.2.0 engine work, mainly
for chat, colloquial, Ezafe, verbs and ZWNJ. The 580 original items and their ids are
unchanged. Reports list the two sets apart (*By dataset version*), because most 1.2.0 fixes
were found through failures of the original items. The new items are the fairer measure of
how far the fixes generalise.

| Engine | Original 580 items | New 92 items |
|---|---:|---:|
| v1.1.0 (`bb712b0`) | 91.9 % | 73.9 % |
| 1.2.0 work (`cc6ec3f` + dataset 1.1.0) | 97.2 % | 77.2 % |

Exact match. The parser of the 1.1.0 runner rejects the `since` field, so the v1.1.0 row uses
the 1.1.0 engine and CLI with the current parser, scoring and dataset. The 1.1.0 CLI does not
load the Leipzig word pairs, which 1.1.0 does not have. To reproduce it in Git Bash from the
repository root:

```sh
git worktree add --detach ../negar-v110 bb712b0
cp bench/dataset.ts bench/evaluate.ts bench/metrics.ts ../negar-v110/bench/
rm ../negar-v110/bench/data/*.jsonl && cp bench/data/* ../negar-v110/bench/data/
cd ../negar-v110 && npm ci && node bench/run.mjs --no-write
```

The report's *By dataset version* table gives both rows. Remove the worktree afterwards with
`git worktree remove ../negar-v110`.

## v1.2.0 final report

The [final report](../bench/results/v1.2.0.md) and [JSON](../bench/results/v1.2.0.json) were
generated after the version bump on `9a1365b`, with dataset 1.1.0 (672 items). Compared with
v1.1.0 on the 580 common items: 32 improvements, zero regressions, exact match
91.9 % → 97.2 %, CER 1.6 % → 0.6 %, WER 4.4 % → 1.5 %. Chat rose from 57.1 % to 82.9 %,
Ezafe from 88.3 % to 100 % and ZWNJ from 88.0 % to 96.0 %. The 92 items of dataset 1.1.0
reach 81.5 % (73.9 % with v1.1.0, see above).

```sh
npm run bench -- --no-write --compare bench/results/v1.1.0.json --max-exact-drop 0 --max-cer-increase 0
```
