// Compare standard artifacts with a fresh smaller build of the same checkout.
// CPU timings depend on the machine, so CI only enforces the size limits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkBudgets } from './budgets.ts';

const { values } = parseArgs({ options: { 'size-only': { type: 'boolean' } } });
execFileSync(process.execPath, ['scripts/check-default-model.mjs'], { stdio: 'inherit' });

const temp = mkdtempSync(join(tmpdir(), 'negar-budgets-'));
try {
  const options = { env: { ...process.env, NEGAR_MINIMAL_MODEL: '0' }, stdio: ['ignore', 'ignore', 'inherit'] };
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'bundle',
    '--outDir', join(temp, 'dist')], options);
  execFileSync(process.execPath, ['extension/build.mjs', '--out-dir', join(temp, 'dist-extension')], options);
  const delta = path => statSync(path).size - statSync(join(temp, path)).size;
  const extra = {
    desktop: delta('dist/index.html'),
    chrome: delta('dist-extension/negar-extension.zip'),
    firefox: delta('dist-extension/negar-firefox.zip'),
  };
  let profile;
  if (!values['size-only']) {
    const report = JSON.parse(execFileSync(process.execPath, ['bench/performance.mjs', '--unrounded'], { encoding: 'utf8' }));
    profile = report.profiles.mobileCpu;
    assert(profile, 'Missing CPU measurements');
    console.log(report.browser, '4x CPU throttling');
  }
  const checks = checkBudgets(extra, profile);
  console.table(checks);
  if (!checks.every(check => check.pass)) process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
