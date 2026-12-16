import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadReleases } from '../tools/bench-data';

const results = resolve(__dirname, 'results');
let dir: string | undefined;

afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

describe('Benchmark-Daten der Website', () => {
  it('liest die Releases mit ihrer eigenen Version', () => {
    expect(loadReleases(resolve(__dirname, '..')).map((r) => r.label)).toEqual(['1.0.0', '1.1.0', '1.2.0']);
  });

  it('behält das Label, wenn ein älterer Bericht fehlt', () => {
    dir = mkdtempSync(join(tmpdir(), 'negar-bench-'));
    mkdirSync(join(dir, 'bench/results'), { recursive: true });
    copyFileSync(join(results, 'v1.1.0.json'), join(dir, 'bench/results/v1.1.0.json'));
    const releases = loadReleases(dir);
    expect(releases.map((r) => r.label)).toEqual(['1.1.0']);
    expect(releases[0].datasetVersion).toBe(loadReleases(resolve(__dirname, '..'))[1].datasetVersion);
  });
});
