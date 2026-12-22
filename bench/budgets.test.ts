import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { checkBudgets, profileMedian, verifyMeasuredArtifacts } from './budgets';

const sizes = { desktop: 500_000, chrome: 200_000, firefox: 200_000 };

it('rejects same-size stale packages and editor assets before comparing variants', () => {
  const root = mkdtempSync(join(tmpdir(), 'negar-budget-test-'));
  const fresh = join(root, 'fresh');
  const files = ['dist/index.html', 'dist-extension/negar-extension.zip', 'dist-extension/negar-firefox.zip',
    'dist-web/en/index.html', 'dist-web/assets/index.js', 'dist-web/assets/style.css'];
  try {
    for (const dir of [root, fresh]) for (const file of files) {
      const path = join(dir, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, 'new');
    }
    verifyMeasuredArtifacts(root, fresh);
    for (const file of files) {
      writeFileSync(join(root, file), 'old');
      expect(() => verifyMeasuredArtifacts(root, fresh)).toThrow(file);
      writeFileSync(join(root, file), 'new');
    }
    writeFileSync(join(root, 'dist-web/assets/extra.js'), 'old');
    expect(() => verifyMeasuredArtifacts(root, fresh)).toThrow('extra.js');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const cpu = {
  cpuThrottle: 4, firstConversionMs: 450, editMs: { 1000: 50, 10000: 80 },
  heapWithLeipzigPairsMiB: 10,
};

it('rejects fractional overruns that disappear in the rounded performance report', () => {
  const samples = [10.04, 9.9, 10.02, 10, 10.1];
  expect(profileMedian(samples, false)).toBe(10);
  const checks = checkBudgets(sizes, {
    ...cpu, firstConversionMs: profileMedian([449, 450.01, 451], true),
    heapWithLeipzigPairsMiB: profileMedian(samples, true),
  });
  expect(checks.filter(check => !check.pass).map(check => check.value)).toEqual([450.01, 10.02]);
});

it('accepts the exact limits and checks all seven release metrics locally', () => {
  const checks = checkBudgets(sizes, cpu);
  expect(checks).toHaveLength(7);
  expect(checks.every(check => check.pass)).toBe(true);
  expect(checkBudgets(sizes)).toHaveLength(3);
});

it('flags each overrun independently and rejects missing measurements', () => {
  const checks = checkBudgets({ desktop: 500_001, chrome: 200_001, firefox: 200_001 }, {
    ...cpu, firstConversionMs: 451, editMs: { 1000: 51, 10000: 81 }, heapWithLeipzigPairsMiB: 10.1,
  });
  expect(checks.every(check => !check.pass)).toBe(true);
  expect(checkBudgets(sizes, { ...cpu, editMs: {} }).filter(check => !check.pass)).toHaveLength(2);
  expect(() => checkBudgets(sizes, { ...cpu, cpuThrottle: 1 })).toThrow('4x CPU');
});
