import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { expect, it, vi } from 'vitest';
import { localModelAlias, localModelMode } from './model';
import { getOfflineLM } from '../src/engine/ngram';

it('uses the selected benchmark model and defaults to the production choice', () => {
  const mode = process.env.NEGAR_LOCAL_MODEL ?? (process.env.NEGAR_MINIMAL_MODEL === '0' ? '0' : 'minimal');
  expect(localModelMode()).toBe(mode);
  expect(Boolean(getOfflineLM())).toBe(mode !== '0');
  expect(Boolean(getOfflineLM()?.minimal)).toBe(mode === 'minimal');
});

it('rejects a mistyped local model instead of measuring the fallback', () => {
  try {
    vi.stubEnv('NEGAR_LOCAL_MODEL', 'packd');
    expect(() => localModelAlias('.')).toThrow('NEGAR_LOCAL_MODEL');
    vi.stubEnv('NEGAR_LOCAL_MODEL', '0');
    expect(localModelAlias('.')).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
  }
});

it('rejects new predictions on the retired holdout before loading private data', () => {
  const result = spawnSync(process.execPath, [resolve(__dirname, 'register-run.mjs'), 'predict'], {
    encoding: 'utf8', cwd: tmpdir(), timeout: 10000,
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Holdout retired');
});

it('cannot report an app offline check as a successful model profile', () => {
  const result = spawnSync(process.execPath, [resolve(__dirname, 'performance.mjs'), '--model-profile', '--offline-check'], {
    encoding: 'utf8',
    env: { ...process.env, NEGAR_LOCAL_MODEL: 'packed' },
    timeout: 10000,
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('--offline-check cannot be combined with --model-profile');
});

it('bundles the empty module even when a sibling model file exists', async () => {
  const root = mkdtempSync(join(tmpdir(), 'negar-bundle-'));
  try {
    const engine = resolve(__dirname, '../src/engine');
    copyFileSync(join(engine, 'ngram.ts'), join(root, 'ngram.ts'));
    copyFileSync(join(engine, 'ngramWords.ts'), join(root, 'ngramWords.ts'));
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
