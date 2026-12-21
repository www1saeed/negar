import { resolve } from 'node:path';

/** Only for isolated benchmarks and Vitest. Never register as an app build alias. */
export function localModelAlias(root: string, browser = false) {
  if (!['1', 'packed'].includes(process.env.NEGAR_LOCAL_MODEL ?? '')) return [];
  const store = process.env.NEGAR_LOCAL_MODEL === 'packed' ? (browser ? 'browser-model' : 'packed-model') : 'source-model';
  return [
    { find: /^\.\/ngramData\/index$/, replacement: resolve(root, 'bench', store + '.ts') },
    { find: /^\.\/source-data$/, replacement: resolve(root, 'src/engine/ngramData.ts') },
  ];
}
