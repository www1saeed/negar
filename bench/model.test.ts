import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { getOfflineLM } from '../src/engine/ngram';

it('only enables local frequency data in an explicitly opted-in test run', () => {
  expect(Boolean(getOfflineLM())).toBe(['1', 'packed'].includes(process.env.NEGAR_LOCAL_MODEL ?? ''));
});

it('bundles the empty module even when a sibling model file exists', async () => {
  const root = mkdtempSync(join(tmpdir(), 'negar-bundle-'));
  try {
    const engine = resolve(__dirname, '../src/engine');
    copyFileSync(join(engine, 'ngram.ts'), join(root, 'ngram.ts'));
    mkdirSync(join(root, 'ngramData'));
    copyFileSync(join(engine, 'ngramData/index.ts'), join(root, 'ngramData/index.ts'));
    // Fail at build time if resolution ever selects the private file.
    writeFileSync(join(root, 'ngramData.ts'), 'export { privateData } from "./must-never-load";');
    await build({
      root, configFile: false, publicDir: false, logLevel: 'silent',
      build: {
        write: false,
        lib: { entry: join(root, 'ngram.ts'), formats: ['es'], fileName: 'decoder' },
        rolldownOptions: { external: ['./dictionary'] },
      },
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
