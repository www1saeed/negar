# Independent evaluation protocol for #84

Freeze before training or scoring. Use Git commit 5117cb0f242906b9f456efc0f992d6cd68adf36c
(engine tree b13d4caec873f3726626ccb755e1f9ac8ab61155) as the merged reference.
Run it without model data for post-review V3 and with the original V5 file
(SHA-256 2d3771c881b74668d1af1ac8869c677280420280135441f58ea537d67708f08e).
Also run v1.2.1 (d1e5c49618a1649d797a421bd294009fc3c20275).
Use Leipzig pairs, Persian digits, ZWNJ and no learned state in every run.

The [external TTS pairs](https://github.com/mmahdibarghi/finglish-dataset/tree/45682a2d114559ea92cf9f544eb17a0e7b2a17fe)
are evaluation-only. Preserve the upstream notice alongside the local file.
Keep inputs, references and predictions out of Git. The curator script separates
the two columns without displaying either. Select 600 unique pairs in deterministic
hash order, 4–30 words per side, Latin input, Persian target, no digits or mixed
scripts, comparable lengths. Reject normalized duplicates and similar sentences
(character trigram Jaccard ≥ 0.8 on either side) against official, historical,
new training and previously selected data. Halt if fewer than 500 survive.
Never select by output quality. Do not inspect references, predictions or
per-case errors before the candidate and all predictions are frozen. Additional
native-speaker review remains a separate validation step.

Choose on development data only. Require no official EM loss or increase in
official character edits against V5. Prefer lower historical character edits,
then higher historical exact count and lower word edits. Keep V5 as default
unless an independently evaluated improvement is supported. Lock the candidate
code, model, scoring script and predictions before one aggregate evaluation.
No tuning or rerunning a revised candidate on this set.

Use local score_outputs.py (SHA-256 d65ab7b28af7711b054a15fb33203fb3c29d5c9f30136b831629a3948aee00d1)
for normalization and distance. Report normalized EM, pooled CER and space-based
WER, exact gains/losses and changed predictions. Compute paired percentile
95% intervals for differences in percentage points with 10,000 sentence
resamples and seed 84. Report the full set regardless of the result. The sample
is external to development but provenance alone cannot prove absence from
every original V5 text or establish conversational representativeness.
