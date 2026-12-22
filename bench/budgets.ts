/** Keep full precision until a measurement is presented to the reader. */
export function profileMedian(samples: number[], unrounded: boolean) {
  const value = [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)];
  return unrounded ? value : Math.round(value * 10) / 10;
}

export interface CpuProfile {
  cpuThrottle: number;
  firstConversionMs: number;
  editMs: Record<number, number>;
  heapWithLeipzigPairsMiB: number;
}

export type Sizes = Record<'desktop' | 'chrome' | 'firefox', number>;

export function checkBudgets(extra: Sizes, cpu?: CpuProfile) {
  function check(metric: string, value: number, limit: number) {
    return { metric, value, limit, pass: Number.isFinite(value) && value >= 0 && value <= limit };
  }
  const checks = [
    check('Desktop HTML extra bytes', extra.desktop, 500_000),
    check('Chrome ZIP extra bytes', extra.chrome, 200_000),
    check('Firefox ZIP extra bytes', extra.firefox, 200_000),
  ];
  if (cpu) {
    if (cpu.cpuThrottle !== 4) throw Error('Expected the 4x CPU profile');
    checks.push(
      check('First conversion (ms)', cpu.firstConversionMs, 450),
      check('Edit 1,000 words (ms)', cpu.editMs[1000], 50),
      check('Edit 10,000 words (ms)', cpu.editMs[10000], 80),
      check('JS heap with Leipzig pairs (MiB)', cpu.heapWithLeipzigPairsMiB, 10),
    );
  }
  return checks;
}
