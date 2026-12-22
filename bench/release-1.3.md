# Release evaluation freeze for #85

Compare v1.2.1 (d1e5c49618a1649d797a421bd294009fc3c20275) against
1afed9e94f0e4b309f7ddbb9f5f8559b7a156299, engine tree
ade0ec928fc98d4ea77e28c3537bbe8e37a17b7c. Use the shipping defaults with
Leipzig pairs loaded, Persian digits, ZWNJ and empty learning state.
Only packaging versions, evaluation tools and documentation may change.

Frozen local weights (SHA-256), all excluded from distribution under #82:

- V5 source `2d3771c881b74668d1af1ac8869c677280420280135441f58ea537d67708f08e`
- Packed V5 `d0bce626b92485ca4c8bd4c7d7acc0b1cd0ee507d80dbb987ea26ab797e090f2`
- Register `ba82ca824193712c55943f77013a0a552dc460ee199b79705e752db60cc59791`
  with fixed boost 0.9 and smoothing 8.

Use the [previous protocol](holdout.md) and its upstream snapshot, excluding
all previous selections on both sides before taking the next 600 eligible
pairs in hash order. Require at least 500. No inspection, adaptation or tuning.
Commit input and sealed reference hashes before prediction, then freeze both
output hashes before scoring. Report normalized EM, pooled CER and WER,
raw output changes, exact gains and losses, and paired bootstrap intervals.
Compare builds with the same browser harness and machine. Do not tag or publish.
