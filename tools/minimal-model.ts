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

// Only the pinned aggregate can be embedded. Research flags and paths have no effect.
export function minimalBuild(root: string) {
  if (!minimalEnabled()) return undefined;
  return {
    resolve: { alias: [{ find: /^\.\/ngramData\/index$/, replacement: resolve(root, 'bench/embedded-model.ts') }] },
    define: { NEGAR_MINIMAL_BYTES: JSON.stringify(readMinimal(root).toString('base64')) },
  };
}
