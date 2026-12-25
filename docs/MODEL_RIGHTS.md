# Negar 1.3.1 offline model distribution review

Negar 1.4.0 ships the same model files, so this decision still applies.

## Negar 1.3.1 distribution decision

| Artifact | Distribution decision | Basis |
|---|---|---|
| Colloquial counts | Include with the project MIT license and [source notice](../licenses/colloquial.txt) | Only 200 original dialogue lines written for this project, with a separate vocabulary. No V5 input, personal corrections, evaluation material or third-party training corpus. |
| V5 Minimal | Keep the [pinned aggregate](../src/engine/ngramData/minimal.bin) as the default offline model under [CC BY-SA 4.0](../licenses/v5-minimal.txt) | Project-generated forms, quantized statistics and disjoint pair contexts. No chains of three lexical words. |
| Full V5 source and losslessly packed Full V5 | Keep both artifacts local and untracked for research only. Exclude them from product builds, the public repository, downloads and release packages. | The same eight sources contribute to both forms. The upstream V5 label is CC BY-SA 4.0. Underlying rights and attribution remain unresolved. |

This decision closes the distribution review. Any future proposal to distribute
Full V5 or a modified artifact requires a separate assessment of the exact file
and distribution channel. [Initial review #82](https://github.com/www1saeed/negar/issues/82) · [Decision and open rights questions in #98](https://github.com/www1saeed/negar/issues/98)

The [frozen hashes](../bench/release-1.3.md) identify the original artifacts.
The colloquial file matches the [original training and model snapshot](../bench/candidate.json).
The 424 normalized terms were reviewed for obvious identifiers. The source
lines stay local. Every release channel includes the same counts, normalized
and tabulated by `trainRegister`. No data is sent to a service.

## Negar 1.3.1 blind comparison

Both models ran offline on the same Negar 1.3.1 engine commit (`06aa6f9`)
with Leipzig word pairs, Persian digits, ZWNJ spelling options and no learned
corrections. The test used 150 newly authored synthetic Pinglish sentences, with
50 each for personal chat, workplace messages and standard written Persian.
Each sentence had one Persian reference. The inputs and references were frozen
before prediction. Aggregate scores were locked before the randomized model
labels were revealed.

| Metric | V5 Minimal | Full V5 |
|---|---:|---:|
| Normalized exact matches | 93/150 (62.00%) | 95/150 (63.33%) |
| Character error rate | 2.45% | 2.35% |
| Word error rate | 7.26% | 7.10% |

Full V5 gained three exact matches and lost one, for a net gain of two
sentences (+1.33 percentage points). The paired 95% bootstrap interval for the
exact-match difference was −1.33 to +4.00 percentage points. The small,
uncertain gain on these synthetic inputs did not justify public distribution
given the documented extraction risk and outstanding redistribution questions.
The inputs, references and predictions stay local. [Blind-test protocol and results in #98](https://github.com/www1saeed/negar/issues/98#negar-131-blind-comparison-on-newly-authored-sentences)

## V5 Minimal

The decision covers only SHA-256
`e4547f384156e1f2a4a61d7250a638ebc3ab7f223b0bbb449ca0e3e4f83ebd89`.
The [projection](../bench/minimal.ts) queries the frozen store using a
vocabulary generated from the existing dictionary, verb stems, inflections,
lexicon, dialogue words and a fixed grammar list. It drops counts below
four and rounds down to powers of two. It rebuilds the vocabulary, IDs,
total and search index. Each retained word pair starts in the grammar list
and ends outside it. Each left word has at least two lexical continuations.
The only three-token entries describe one word between two sentence markers.
This prevents adjoining two lexical edges, even if the table is read directly.

The local source checks below found zero complete chains of adjacent pairs
across 59,240 distinct-within-file chunks of at least 11 words. None of the
1,419 multi-token name candidates matched as a retained normalized pair or
triple. This is a finite check. A frequency threshold counts occurrences,
not independent authors. Single words can still be names or homonyms.
No formal privacy guarantee or claim of universal anonymity is made.

We found no specific bar to sharing these aggregate bands. We rely on
the V5 table's CC BY-SA grant for covered data rights and retain the
upstream notices. The project supplies the forms. The output contains
neither original records, user identifiers from posts, article passages,
QA annotations nor the original collections' arrangement. We found no
identifiable protected expression in the restricted grammatical pairs.
This assessment considers what is preserved, including qualitative value,
as discussed in [C-203/02](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex%3A62002CJ0203).
It does not rely on a mining exception as a distribution license or on
relicensing third-party posts. The X aggregate analysis policy is consistent
with this narrow use but does not itself grant downstream rights.

The [notice](../licenses/v5-minimal.txt) accompanies the file in the
repository, inlined web and desktop builds, and both extension packages
by default. The lossless encoding embeds 288,342 bytes before Base64 and
restores the approved 804,620-byte file exactly. Credits, change history
and data terms remain unchanged. The [license, sections
2–4](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en) allows
redistribution without a build opt-in. Keep the aggregate available without
additional restrictions. The MIT code and dialogue table keep their own terms.
Use `NEGAR_MINIMAL_MODEL=0` to omit both the file and its notice.
Reassess before expanding the vocabulary, changing pair direction, including
trigrams, lowering thresholds or submitting to a store with further restrictions.

## V5 source and attribution inventory

The upstream repository links pin revisions containing each reported source
blob. All ten Git blob IDs matched the supplied provenance. The three MIT files
also matched their upstream blobs byte for byte. The eleven reconstructed
Wikipedia-based input slices and both Shekasteh slices matched the recorded
SHA-256 digests. For Shekasteh, write the first TSV field verbatim followed
by LF for each of the 917 development and 1,012 test rows in UTF-8.
Verification of processed slices from the other sources remains open.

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

### Packed model disclosure check

The [local packed store](../bench/packed-model.ts) accepted the pinned
11,793,920-byte file. We tested known source sequences against its count
interface without enumerating the vocabulary or recording any excerpts.
Use UD sentence text, QA and Shekasteh fields as above, PeQa tab fields
with underscores replaced by spaces, and ParsTwiNER lines. Apply the
archived training recipe's normalization and splitting only. Deduplicate
within each file and consider chunks of at least 11 words.

All overlapping triples in the tested chunks returned positive counts.
For a stronger check, count consecutive triples where both the triple and
its leading pair occur exactly once in the entire model. Given the starting
pair, each such step has only one possible observed continuation. Nine
steps give an 11-word run. Count each qualifying chunk once per file.

| Input | Distinct chunks tested | With a run of 11+ words | Longest run in words |
|---|---:|---:|---:|
| PerDT | 14,802 | 18 | 13 |
| Seraji | 3,862 | 5 | 17 |
| iPerUDT | 1,077 | 2 | 12 |
| PQuAD test | 6,996 | 6 | 13 |
| PQuAD validation | 7,194 | 5 | 13 |
| PersianQA | 5,732 | 17 | 15 |
| PeQa | 10,443 | 42 | 14 |
| ParsTwiNER | 7,518 | 160 | 29 |
| Shekasteh dev | 815 | 13 | 14 |
| Shekasteh test | 801 | 4 | 13 |

Eight ParsTwiNER chunks had runs of at least 20 words. Separately, after
applying the same normalization to the 1,419 source name matches above,
856 distinct two- or three-word forms had model count one. Shared sources
prevent attribution of a count to a particular input. Name tags may refer
to public figures or ambiguous terms. This test neither identifies people
nor demonstrates that the converter displays these passages.

### Distribution decision for the frozen bytes

The concrete concern is that the downloadable table preserves longer
sequences from third-party texts and rare name matches. Eleven words is
a diagnostic length, never a legal threshold. In [Infopaq, paragraph 51](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A62008CJ0005),
the court made protection of a short extract depend on creative expression.
This audit cannot establish that any particular sequence is protected.
The [EDPB opinion, paragraphs 38–40](https://www.edpb.europa.eu/system/files/documents/2024-12/edpb_opinion_202428_ai-models_en.pdf)
also supports assessing practical extraction and identification risk.
We cannot assume the artifact is anonymous or that all retained passages
are covered by the proposed grant. Withhold this exact file from public
distribution pending a basis for disclosing those sequences or a separately
evaluated replacement. This is a risk decision, not a finding of infringement.

- **PeQa.** The same contributor uploaded the identical blob to the
  [MIT repository](https://github.com/ZahraArshia/PeQa/commit/5efe34df67119d1aa04b4eeebd39681c859a3e96)
  and the [GPL repository](https://github.com/mut-deep/PEQA/commit/79210fe6f01b1794f9728b4f7d431faf20e6492b).
  The second copy does not by itself invalidate the MIT offer.
- **ParsTwiNER and Shekasteh.** The [ParsTwiNER paper](https://aclanthology.org/2021.wnut-1.16/)
  describes crawling public accounts. [Shekasteh](https://github.com/rasoolims/Shekasteh)
  describes evaluation material including subtitles, blog posts and forums.
  We found no express noncommercial condition in the pinned MIT grants.
  Neither repository establishes a separate license from every author of
  underlying expression preserved in the counts.
- **PersianQA.** Verified extraction excludes questions and annotations.
  Rely on Wikipedia terms for covered Wikipedia text. Do not assume a right
  to convert any GPL-covered adaptation to BY-SA under the
  [one-way compatibility rule](https://creativecommons.org/share-your-work/licensing-considerations/compatible-licenses/).
- **Treebanks and PQuAD.** No additional prohibition on count tables was
  found in the cited grants. The original iPerUDT repository above is the
  CC0 source used here.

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
  not decide the status of a small count table. The current API terms do
  not establish which contract applied to collection or whether it binds
  a downstream GitHub user.
- **Underlying works and privacy.** Verify authority over blog posts, forum
  text, subtitles and books, or establish a documented alternative legal basis.
  Repository licenses alone do not resolve those questions. If individuals
  can be identified, assess the legal basis for public disclosure separately.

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
