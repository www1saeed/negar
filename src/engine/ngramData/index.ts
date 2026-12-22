// Fallback for builds without the pinned Minimal aggregate. Full V5 is
// available only through the isolated local benchmark and test aliases.
export const hasOfflineLM = false;
export function openStore(): never {
  throw new Error('No local language model selected');
}
