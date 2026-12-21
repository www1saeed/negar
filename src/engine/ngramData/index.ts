// Product builds always use the model-free path. Local measurements substitute
// this module explicitly and never rely on a neighboring file taking precedence.
export const hasOfflineLM = false;
export function openStore(): never {
  throw new Error('No local language model selected');
}
