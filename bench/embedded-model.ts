import { readModel } from './packed';

declare const NEGAR_MINIMAL_BYTES: string;
export const hasOfflineLM = true;
function decode(data: string) {
  const typed = Uint8Array as typeof Uint8Array & { fromBase64?: (s: string) => Uint8Array };
  if (typed.fromBase64) return typed.fromBase64(data);
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

// Inverse of compressMinimal. Only called for the hash-pinned build asset.
export function restoreMinimal(encoded: string) {
  const data = decode(encoded);
  const bytes = new Uint8Array(804620);
  let at = 88;
  bytes.set(data.subarray(0, at));
  const header = new Uint32Array(bytes.buffer, 0, at / 4);
  const start = (i: number) => header[4 + 2 * i];
  const size = (i: number) => header[5 + 2 * i];
  const ints = (i: number) => new Uint32Array(bytes.buffer, start(i), size(i) / 4);
  function lines(i: number) {
    let dest = start(i), previous = dest;
    const end = dest + size(i);
    while (dest < end) {
      const n = data[at++];
      if (!(n <= 31 && n <= dest - previous)) throw Error('Invalid Minimal prefix');
      const line = dest;
      for (let j = 0; j < n; j++) bytes[dest++] = bytes[previous + j];
      while (dest < end && data[at] >= 32) bytes[dest++] = data[at++];
      if (dest < end) bytes[dest++] = 10;
      previous = line;
    }
  }
  lines(0);
  // Counts are zero or powers of two. Stable counting sort restores the
  // exact frequency order, including all ties in vocabulary order.
  const uni = ints(1), ranked = ints(2), ids = ints(5);
  const cursors = new Uint32Array(33);
  for (let i = 0; i < uni.length; i++) {
    const band = data[at + i];
    uni[i] = band ? 1 << (band - 1) : 0;
    if (i >= 3) cursors[band]++;
    // The three reserved markers sort in reverse, followed by sorted words.
    ids[i] = i < 3 ? 2 - i : i;
  }
  let rank = 0;
  for (let i = cursors.length - 1; i >= 0; i--) {
    const count = cursors[i];
    cursors[i] = rank;
    rank += count;
  }
  for (let i = 3; i < uni.length; i++) ranked[cursors[data[at + i]]++] = i;
  at += uni.length;
  for (const i of [3, 4]) {
    bytes.set(data.subarray(at, at + size(i)), start(i));
    at += size(i);
  }
  lines(6);
  const offsets = ints(7), postings = ints(8);
  let offset = 0;
  for (let i = 0; i < offsets.length; i++) offsets[i] = offset += data[at++];
  for (let i = 0; i < postings.length; i++) postings[i] = data[at++] | (data[at++] << 8);
  if (at !== data.length || offset !== postings.length) throw Error('Invalid Minimal index');
  return bytes;
}

export function openStore() {
  return { ...readModel(restoreMinimal(NEGAR_MINIMAL_BYTES)), minimal: true };
}
