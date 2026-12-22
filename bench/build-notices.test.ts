import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it.each(['desktop', 'web'])('checks the %s build independently of the other target', target => {
  const root = mkdtempSync(join(tmpdir(), 'negar-notices-'));
  const check = () => spawnSync(process.execPath, [
    resolve(__dirname, '../scripts/check-build-notices.mjs'), target,
  ], { cwd: root, encoding: 'utf8' });
  try {
    mkdirSync(join(root, 'licenses'));
    const notices = ['LICENSE', 'licenses/hazm.txt', 'licenses/common-voice.txt',
      'licenses/leipzig-corpora.txt', 'licenses/colloquial.txt', 'licenses/vazirmatn.txt',
      'licenses/v5-minimal.txt'];
    for (const path of notices) writeFileSync(join(root, path), path);
    const dir = join(root, target === 'web' ? 'dist-web/assets' : 'dist');
    mkdirSync(dir, { recursive: true });
    const output = join(dir, target === 'web' ? 'index.js' : 'index.html');
    writeFileSync(output, notices.join('\n'));
    expect(check().status).toBe(0);
    if (target === 'web') mkdirSync(join(dir, 'lazy'));
    writeFileSync(target === 'web' ? join(dir, 'lazy/data.js') : output, notices.slice(1).join('\n'));
    const failed = check();
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain('missing the complete notice from LICENSE');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
