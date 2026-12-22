# Lossless V5 Minimal evaluation for #82

Freeze the decoder and both weights at main 42f6188. Compare its standard
dialogue model, the uncompressed Minimal build (same data and runtime as
#96 at c0ec1c5), and the new transport. Require byte-identical restoration
and identical raw predictions for both Minimal versions. No training or
changes to ranking, model selection or data retention.

Follow [the original protocol](holdout.md) on previously unused sentences.
Exclude both #84 and #85 selections, development sets and dialogue training
by normalized character trigram similarity before predicting. Keep all text
and predictions local. Use the remaining 268 eligible [external TTS
pairs](https://github.com/mmahdibarghi/finglish-dataset/tree/45682a2d114559ea92cf9f544eb17a0e7b2a17fe)
and 600 pairs from [Arshia82sbn's parallel corpus](https://huggingface.co/datasets/Arshia82sbn/Finglish-To-Persian-Dataset-Large/tree/6493c38922f1992de3dd83b4d4a76e5bb21be407).
The latter uses synthetic dictionary and rule-based romanization. This is
a mixed external evaluation, not a representative sample of user input.
Overlap with every source behind the original V5 counts cannot be ruled out.

Use DuckDB 2.0.1 and shard_00_0.parquet as bench/local/h97/short.parquet.
The first shard checked (02_1) had no inputs within the 300-character
limit. Apply the same 4–30 word and script filters, hash order and
similarity threshold across strata. Keep source notices with local data.
Freeze selection hashes in compression.json before predicting. Use
`python bench/holdout.py prepare-compression`, `node bench/compression-predict.mjs`,
then lock the prediction manifest hash and commit before running
`python bench/holdout.py score-compression` once. Report both strata and
the full pooled result, including regressions and paired bootstrap intervals.
Retire this selection after scoring.

Use the built engine with Leipzig pairs, empty learning state and identical
options. Compare time for all 868 sentences in Node, one warm-up pass,
then three measured passes in rotating order. Separately measure actual
artifacts in Chrome with `npm run bench:performance` after building each
variant. Do not select or tune a decoder on these holdout results.
