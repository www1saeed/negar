import { expect, it } from 'vitest';
import { checkBudgets, profileMedian } from './budgets';

const sizes = { desktop: 500_000, chrome: 200_000, firefox: 200_000 };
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
