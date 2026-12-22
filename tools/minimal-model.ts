import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const minimalHash = 'e4547f384156e1f2a4a61d7250a638ebc3ab7f223b0bbb449ca0e3e4f83ebd89';
export const minimalNotice = 'licenses/v5-minimal.txt';

export function readMinimal(root = process.cwd()) {
  const bytes = readFileSync(resolve(root, 'src/engine/ngramData/minimal.bin'));
  if (createHash('sha256').update(bytes).digest('hex') !== minimalHash)
    throw Error('Unexpected minimal model checksum');
  return bytes;
}

export function minimalEnabled() {
  const enabled = process.env.NEGAR_MINIMAL_MODEL ?? '1';
  if (enabled === '0') return false;
  if (enabled !== '1') throw Error('NEGAR_MINIMAL_MODEL must be 0 or 1');
  return true;
}

// Build-only transport for the pinned nine-section Minimal file. Keep the
// original header, count tables and IDs. The decoder restores every byte.
function compressMinimal(bytes: Buffer) {
  const section = (i: number) => {
    const start = bytes.readUInt32LE(16 + i * 8);
    return bytes.subarray(start, start + bytes.readUInt32LE(20 + i * 8));
  };
  const ints = (i: number) => {
    const part = section(i);
    return new Uint32Array(part.buffer, part.byteOffset, part.length / 4);
  };
  // Sorted UTF-8 lines share long prefixes. Control bytes encode the
  // shared byte count, so even a split multi-byte character is reversible.
  function prefixes(input: Buffer) {
    const data: number[] = [];
    let previous = 0, start = 0;
    for (let end = 0; end <= input.length; end++) {
      if (end < input.length && input[end] !== 10) {
        if (input[end] < 32) throw Error('Unexpected control byte');
        continue;
      }
      let n = 0;
      while (n < 31 && previous + n < start && start + n < end &&
             input[previous + n] === input[start + n]) n++;
      data.push(n, ...input.subarray(start + n, end));
      previous = start;
      start = end + 1;
    }
    return Buffer.from(data);
  }
  const offsets = ints(7);
  return Buffer.concat([
    bytes.subarray(0, 88), prefixes(section(0)),
    Buffer.from(ints(1).map(n => n ? 1 + Math.log2(n) : 0)),
    section(3), section(4), prefixes(section(6)),
    Buffer.from(offsets.map((n, i) => i ? n - offsets[i - 1] : n)),
    Buffer.from(Uint16Array.from(ints(8)).buffer),
  ]);
}

// Only the pinned aggregate can be embedded. Research flags and paths have no effect.
export function minimalBuild(root: string) {
  if (!minimalEnabled()) return undefined;
  return {
    resolve: { alias: [{ find: /^\.\/ngramData\/index$/, replacement: resolve(root, 'bench/embedded-model.ts') }] },
    define: { NEGAR_MINIMAL_BYTES: JSON.stringify(compressMinimal(readMinimal(root)).toString('base64')) },
  };
}
