import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { expect, it } from 'vitest';

it.each([undefined, '0', '1'])('keeps research artifacts out of Firefox source archives with minimal=%s', setting => {
  const mode = setting ?? '1';
  const dir = mkdtempSync(join(tmpdir(), 'negar-source-'));
  try {
    execFileSync(process.execPath, ['extension/store/archive-source.mjs', '--out-dir', dir], {
      env: { ...process.env, NEGAR_MINIMAL_MODEL: setting },
    });
    const files = unzipSync(readFileSync(join(dir, 'negar-firefox-source.zip')));
    expect(files['src/engine/ngramData.ts']).toBeUndefined();
    expect(files['src/engine/ngramData/index.ts']).toBeDefined();
    expect(files['tools/minimal-model.ts']).toBeDefined();
    expect(Boolean(files['src/engine/ngramData/minimal.bin'])).toBe(mode === '1');
    expect(Boolean(files['licenses/v5-minimal.txt'])).toBe(mode === '1');
    expect(new TextDecoder().decode(files['README.md'])).toContain('to `' + mode + '`');
    expect(files['extension/notices.mjs']).toBeDefined();
    for (const locale of ['en', 'de', 'fa']) expect(files[`extension/_locales/${locale}/messages.json`]).toBeDefined();
    const notices = ['LICENSE', 'licenses/hazm.txt', 'licenses/common-voice.txt',
      'licenses/leipzig-corpora.txt', 'licenses/colloquial.txt'];
    if (mode === '1') notices.push('licenses/v5-minimal.txt');
    for (const path of notices) {
      expect(Buffer.from(files[path]).equals(readFileSync(path)), path).toBe(true);
    }
    expect(Object.keys(files).some(path => path.startsWith('bench/local/'))).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
