/** Encode sorted pair IDs as base64 of unsigned, variable-length deltas. */
export function packPairs(pairs, wordCount) {
  if (wordCount > 65_536) throw new RangeError('Pair IDs must fit in 32 bits');
  const ids = pairs.map(([left, right]) => left * wordCount + right).sort((a, b) => a - b);
  const bytes = [];
  let previous = 0;
  for (const id of ids) {
    let delta = id - previous;
    while (delta >= 128) {
      bytes.push((delta & 127) | 128);
      delta >>>= 7;
    }
    bytes.push(delta);
    previous = id;
  }
  return Buffer.from(bytes).toString('base64');
}
