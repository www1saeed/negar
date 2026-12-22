// The default build uses colloquial.ts. Opt-in builds substitute the pinned
// minimal aggregate. Full V5 can only be selected by the local benchmark.
export const hasOfflineLM = false;
export function openStore(): never {
  throw new Error('No local language model selected');
}
