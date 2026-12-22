// Compare standard artifacts with a fresh smaller build of the same checkout.
// CPU timings depend on the machine, so CI only enforces the size limits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkBudgets, verifyMeasuredArtifacts } from './budgets.ts';

const { values } = parseArgs({ options: { 'size-only': { type: 'boolean' } } });
execFileSync(process.execPath, ['scripts/check-default-model.mjs'], { stdio: 'inherit' });

function buildVariant(dir, minimal) {
  const options = { env: { ...process.env, NEGAR_MINIMAL_MODEL: minimal }, stdio: ['ignore', 'ignore', 'inherit'] };
  const vite = ['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'bundle'];
  execFileSync(process.execPath, [...vite, '--outDir', join(dir, 'dist')], options);
  if (minimal === '1') {
    execFileSync(process.execPath, [...vite, '--mode', 'web', '--outDir', join(dir, 'dist-web')], options);
  }
  execFileSync(process.execPath, ['extension/build.mjs', '--out-dir', join(dir, 'dist-extension')], options);
}

const temp = mkdtempSync(join(tmpdir(), 'negar-budgets-'));
try {
  const standard = join(temp, 'standard'), smaller = join(temp, 'smaller');
  buildVariant(standard, '1');
  verifyMeasuredArtifacts(process.cwd(), standard);
  buildVariant(smaller, '0');
  const delta = path => statSync(join(standard, path)).size - statSync(join(smaller, path)).size;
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
