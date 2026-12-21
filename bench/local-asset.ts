import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Pin the verified, lossless format. Reject stale, truncated or experimental files.
export const packedHash = 'd0bce626b92485ca4c8bd4c7d7acc0b1cd0ee507d80dbb987ea26ab797e090f2';

export function verifyPacked(bytes: Uint8Array) {
  if (createHash('sha256').update(bytes).digest('hex') !== packedHash)
    throw Error('Unexpected packed model. Run npm run bench:prepare-model.');
}

export function readPacked() {
  const bytes = readFileSync('bench/local/model.bin');
  verifyPacked(bytes);
  return bytes;
}
