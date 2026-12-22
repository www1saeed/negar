# Offline model distribution review for [#82](https://github.com/www1saeed/negar/issues/82)

## Decision by artifact

| Artifact | Distribution decision | Basis |
|---|---|---|
| Colloquial counts | Include with the project MIT license and [source notice](../licenses/colloquial.txt) | Only 200 original dialogue lines written for this project, with a separate vocabulary. No V5 input, personal corrections, evaluation material or third-party training corpus. |
| V5 source and packed V5 | Keep local and excluded from product builds | The same eight sources contribute to both forms. The upstream V5 label is CC BY-SA 4.0. Underlying rights and attribution remain unresolved. |

The [frozen hashes](../bench/release-1.3.md) identify all three artifacts.
The colloquial file matches the [original training and model snapshot](../bench/candidate.json).
The 424 normalized terms were reviewed for obvious identifiers. The source
lines stay local. Every release channel includes the same counts, normalized
and tabulated by `trainRegister`. No data is sent to a service.

## V5 source and attribution inventory

The upstream repository links pin revisions containing each reported source
blob. All ten Git blob IDs matched the supplied provenance. The three MIT files
also matched their upstream blobs byte for byte. The eleven reconstructed
Wikipedia-based input slices matched the recorded SHA-256 digests. Verification
of processed slices from the other sources remains open.

| Repository and credit | Upstream notice and input | Verified Git blob ID |
|---|---|---|
| [PerDT](https://github.com/UniversalDependencies/UD_Persian-PerDT/tree/c64afd049f719f017892b1885fcec93633e2dbe7) · Mohammad Sadegh Rasooli, Pegah Safari, Amirsaeid Moloodi, Alireza Nourian (2020) | [CC BY-SA 4.0](https://universaldependencies.org/treebanks/fa_perdt/index.html), fa_perdt-ud-train.conllu | `6d28337af614c6110b7a555808dd7defcce98599` |
| [Seraji](https://github.com/UniversalDependencies/UD_Persian-Seraji/tree/5af470685991bc4669468d6e4dcfe2e097cd7ee7) · Mojgan Seraji, Filip Ginter, Joakim Nivre, Martin Popel, Daniel Zeman, Minoo Nassajian | [CC BY-SA 4.0](https://universaldependencies.org/treebanks/fa_seraji/index.html), fa_seraji-ud-train.conllu | `891306546de4949f2d605a4d6940da92df9a4e13` |
| [iPerUDT](https://github.com/royakabiri/iPerUDT/tree/d40ef93391a039e09d87b1630338e0b2dee47337) · Roya Kabiri, Simin Karimi, Mihai Surdeanu (2022) | CC0 1.0, iPerUDT_train.conllu, blog text | `5fcc26ad4c8bac1ddda227e84eec736b11f397ac` |
| [PQuAD](https://github.com/AUT-NLP/PQuAD/tree/b1724102bdb2f00a61c8ca9f81250ceff9db1872) · Kasra Darvishi, Newsha Shahbodaghkhan, Zahra Abbasiantaeb, Saeedeh Momtazi (2023) | CC BY-SA 4.0, Test.json and Validation.json, Wikipedia contexts and questions | `2ccefd2b76a855c3dd08ada7b77eac8a4c6d6ba9`, `e1f5675030a792de861b1d04ec290655ed03ca2c` |
| [PersianQA](https://github.com/sajjjadayobi/PersianQA/tree/ba4806eb7894b1e78e214e16e7e717840c129450) · Sajjad Ayobi, Persian Wikipedia contributors | GPL-3.0 repository, pqa_train.json, only Wikipedia contexts reported | `3a2554fe104bc536efae0571ac408a3a75e28e61` |
| [PeQa](https://github.com/ZahraArshia/PeQa/tree/e3f4a923e32e718b2afd040f9a6c11608e22b8c1) · © 2022 Zahra Arshia | MIT repository, formatted_data.txt, posts and replies | `dddd0a5714d97c8f4905279fa88e0a9c10e24473` |
| [ParsTwiNER](https://github.com/overfit-ir/parstwiner/tree/3ff969e1cb9fc040d4af8fe6fcc46be5b21e7ece) · © 2020 overfit.ir | MIT repository, twitter_data/extracted_data.txt, posts | `d04505279fcafe7617491c04906049545f720456` |
| [Shekasteh](https://github.com/rasoolims/Shekasteh/tree/0fa063b37d47579d4ce69dc6f355efd8bff4451c) · © 2020 Mohammad Sadegh Rasooli | MIT repository, dev.tsv and test.tsv, colloquial side only | `5b977bed0e4dad7051e0bddb65072886c12c91c0`, `9c240b3e8c4953b0dd1eebc5d2854075c6ad0587` |

### Source checks

For PQuAD, take each paragraph context followed by its questions in file
order (9,061 test and 9,079 validation records). For PersianQA, take only
the 901 contexts. Replace embedded LF characters with spaces and write each
split in UTF-8 batches of up to 2,000 records, each terminated by LF.
All 5 + 5 + 1 digests match the V5 training manifest.

The 1,135 title fields yielded 1,100 distinct lookup keys after trimming and
replacing spaces with underscores. Persian Wikipedia's API resolved 1,064
keys to 1,046 page IDs after redirects and a Unicode NFC retry. Of those
keys, 11 pointed to disambiguation pages. Another 36 keys had no match.
Current page IDs are candidates, not proof of the historical text source.

At the pinned ParsTwiNER revision, collect distinct two- and three-token
person spans from the train, dev and test IOB2 annotations. Restrict each
token to U+0622–U+06CC or U+200C. Of 2,227 spans, 1,263 pairs and 156
triples occurred verbatim as whitespace-delimited tokens on a single line
of the raw extracted file. This source-level check establishes neither
retention in V5 nor identification of any individual. The processed PeQa
and ParsTwiNER slice hashes could not be reproduced from simple line
splitting, whitespace normalization and separator cleanup.

### Why the mixed table remains local

- **Scope.** The training recipe normalizes Persian, segments and deduplicates
  utterances, then stores vocabulary and unigram, bigram and trigram counts,
  including single occurrences. The metadata reports 104,678 vocabulary entries
  and 1,717,754 distinct trigrams. Lossless packing preserves this information.
  The merged counts lack per-source contributions. Ordinary individual words do
  not settle rights in the selection, extraction or redistribution of a database.
  For example, German law distinguishes [mining copies](https://www.gesetze-im-internet.de/urhg/__44b.html)
  from [database rights](https://www.gesetze-im-internet.de/urhg/__87b.html).
  Applicability to this particular table would require a separate assessment.
- **Wikipedia.** Determine whether the counts exercise licensed rights.
  For covered text, the [Wikimedia reuse terms](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content)
  accept article links for attribution without requiring a specific revision
  for every link. Verify title matches and any additional credits where needed.
- **Posts.** Determine collection terms and their applicability to downstream
  use. X describes [conditional aggregate analysis](https://docs.x.com/developer-terms/more-on-restricted-use-cases)
  and [redistribution limits](https://docs.x.com/developer-terms/policy).
  The [developer agreement](https://docs.x.com/developer-terms/agreement)
  addresses foundation and frontier model training. That clause alone does
  not decide the status of a small count table. No blanket prohibition is assumed.
- **Underlying works and privacy.** Verify authority over blog posts, forum
  text, subtitles and books, or establish a documented alternative legal basis.
  Repository licenses alone do not resolve those questions. No evidence was
  supplied that identifiers or rare sequences are safe to disclose. Assess
  identifiability and extraction risk for the actual artifact where applicable,
  following the [EDPB guidance](https://www.edpb.europa.eu/news/news/2024/edpb-opinion-ai-models-gdpr-principles-support-responsible-ai_en).

### Packaging if V5 is cleared later

Keep the data license separate from the MIT program. Label any permitted
adaptation with the changes above, retain credits, links, license and disclaimer
notices, include the three MIT notices and resolved article credits. Follow
[CC BY-SA 4.0 sections 2–4](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en)
for covered adaptations and database rights, including share-alike and no
additional restrictions. The license does not itself settle third-party
privacy rights. Make notices available offline in the web/PWA precache,
inside standalone HTML, and in both extension archives. Check each store's
terms before submission. If permissions cannot be established, a different
table trained exclusively from cleared material would need a new evaluation.
