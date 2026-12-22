import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { expect, it } from 'vitest';

it('keeps research artifacts out of Firefox source archives', () => {
  const dir = mkdtempSync(join(tmpdir(), 'negar-source-'));
  try {
    execFileSync(process.execPath, ['extension/store/archive-source.mjs', '--out-dir', dir], {
      env: { ...process.env, NEGAR_MINIMAL_MODEL: '0' },
    });
    const files = unzipSync(readFileSync(join(dir, 'negar-firefox-source.zip')));
    expect(files['src/engine/ngramData.ts']).toBeUndefined();
    expect(files['src/engine/ngramData/index.ts']).toBeDefined();
    expect(files['src/engine/ngramData/minimal.bin']).toBeUndefined();
    expect(files['licenses/colloquial.txt']).toBeDefined();
    expect(Object.keys(files).some(path => path.startsWith('bench/local/'))).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
