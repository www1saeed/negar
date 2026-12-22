import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { expect, it, vi } from 'vitest';
import { localModelAlias, localModelMode } from './model';
import { getOfflineLM } from '../src/engine/ngram';
import { minimalHash } from '../tools/minimal-model';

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

it.each([
  ['Desktop', '0'], ['Web', '0'], ['Desktop', '1'],
])('rejects stale %s builds before measuring Minimal=%s', (target, mode) => {
  const root = mkdtempSync(join(tmpdir(), 'negar-stale-'));
  try {
    mkdirSync(join(root, 'dist'));
    mkdirSync(join(root, 'dist-web/assets'), { recursive: true });
    if (mode === '1') {
      const asset = 'src/engine/ngramData/minimal.bin';
      mkdirSync(join(root, 'src/engine/ngramData'), { recursive: true });
      copyFileSync(resolve(__dirname, '..', asset), join(root, asset));
    }
    writeFileSync(join(root, 'dist/index.html'), target === 'Desktop' ? minimalHash : '');
    writeFileSync(join(root, 'dist-web/assets/index.js'), target === 'Web' ? minimalHash : '');
    const result = spawnSync(process.execPath, [resolve(__dirname, 'performance.mjs'), '--offline-check'], {
      cwd: root, encoding: 'utf8', timeout: 10000,
      env: { ...process.env, NEGAR_MINIMAL_MODEL: mode, NEGAR_CHROME: 'unused' },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(target + ' model mismatch');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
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
