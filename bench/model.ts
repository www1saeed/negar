import { resolve } from 'node:path';

/** Only for the accuracy runner and Vitest. Never register as a build alias. */
export function localModelAlias(root: string) {
  if (process.env.NEGAR_LOCAL_MODEL !== '1') return [];
  return [{ find: /^\.\/ngramData\/index$/, replacement: resolve(root, 'src/engine/ngramData.ts') }];
}
