# Negar language style evaluation

The conversion engine accepts three styles. Automatic preserves its contextual
choice and is the default. Colloquial and written choose the requested spelling
for explicit equivalents, such as می‌رم and می‌روم. These preferences preserve
the original suggestion, token keys, literal text and learned corrections.

Negar ships a general V5 Minimal aggregate and a separate dialogue table
trained on 200 project-authored lines. The written path can skip the dialogue
table on some clauses. It still uses dialogue evidence for short or conversational
phrases and keeps the general model active. The project also has heuristic
register cues, a dictionary and pair counts. It ships no separately trained
written, regional, literary or technical register model.

## Accuracy

The public regression dataset has 672 items with fixed references. All three
runs use the default offline model and word-pair configuration, with learning
disabled. The automatic run produced the same 672 outputs as the archived
Negar 1.3.1 report.

| Style | Exact match | CER | WER | Outputs changed from automatic |
|---|---:|---:|---:|---:|
| Automatic | 650/672 (96.73%) | 0.59% | 1.61% | 0 |
| Colloquial | 636/672 (94.64%) | 0.82% | 2.59% | 14 |
| Written | 628/672 (93.45%) | 1.10% | 3.29% | 24 |

These are fixed-reference scores. The reference does not always match the
requested style. Every changed output in the final runs differed solely by a
listed spoken/written spelling pair. This comparison checks the tested
equivalents and preservation behaviour. It does not estimate accuracy on a
separately collected, style-labelled corpus. In the initial experiment,
disabling the dialogue table for all written-mode input also changed three
lexical readings, so the final path retains dialogue when it can matter.

## Startup at 4× CPU slowdown

Chrome 159 on Windows. Each measurement series used nine fresh page targets per
style and rotated the order. The first conversion column excludes module import
and explicit index setup, which the cold total includes. Values are medians in
milliseconds.

| Style | First conversion, series 1 | First conversion, series 2 | Cold total, series 1 | Cold total, series 2 |
|---|---:|---:|---:|---:|
| Automatic | 427.5 | 435.9 | 806.5 | 812.7 |
| Colloquial | 444.7 | 434.8 | 824.1 | 811.2 |
| Written | 443.7 | 436.8 | 823.9 | 821.6 |

Neither explicit style showed a repeatable startup improvement. The preferences
are available as engine options for further evaluation. The application settings
menu stays unchanged.

```sh
npm run build
npm run bench:performance -- --language-styles --unrounded
npm run bench -- --language-style auto --no-write
npm run bench -- --language-style colloquial --no-write
npm run bench -- --language-style written --no-write
```
