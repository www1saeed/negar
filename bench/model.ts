import { resolve } from 'node:path';

/** Only for isolated benchmarks and Vitest. Never register as an app build alias. */
export function localModelAlias(root: string, browser = false) {
  const mode = process.env.NEGAR_LOCAL_MODEL;
  if (!mode || mode === '0') return [];
  if (!['1', 'packed', 'minimal'].includes(mode)) throw Error('NEGAR_LOCAL_MODEL must be 0, 1, packed or minimal');
  const store = mode === '1' ? 'source-model' : browser ? 'browser-model' : 'packed-model';
  return [
    { find: /^\.\/ngramData\/index$/, replacement: resolve(root, 'bench', store + '.ts') },
    { find: /^\.\/source-data$/, replacement: resolve(root, 'src/engine/ngramData.ts') },
  ];
}
