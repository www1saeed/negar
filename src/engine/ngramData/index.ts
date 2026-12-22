// Product builds exclude V5. The independent small model lives in colloquial.ts.
// Only local V5 measurements substitute this module explicitly.
export const hasOfflineLM = false;
export function openStore(): never {
  throw new Error('No local language model selected');
}
