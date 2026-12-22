import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Match the packages and editor used for measurement, excluding dated site metadata. */
export function verifyMeasuredArtifacts(root: string, fresh: string) {
  const files = new Set([
    'dist/index.html', 'dist-extension/negar-extension.zip', 'dist-extension/negar-firefox.zip',
    'dist-web/en/index.html',
  ]);
  for (const dir of [root, fresh]) {
    for (const name of readdirSync(join(dir, 'dist-web/assets'), { recursive: true, encoding: 'utf8' })) {
      if (name.endsWith('.js') || name.endsWith('.css')) files.add('dist-web/assets/' + name);
    }
  }
  for (const file of files) {
    const built = join(root, file), expected = join(fresh, file);
    if (!existsSync(built) || !existsSync(expected) || !readFileSync(built).equals(readFileSync(expected))) {
      throw Error(`Stale or missing ${file}. Run npm run build and npm run build:extension again.`);
    }
  }
}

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
