/**
 * Benchmark results for the website's benchmark page: the committed release reports plus a
 * fresh run of the current engine on the current dataset (runs in a few hundred milliseconds).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDataset } from '../bench/dataset';
import { evaluate, summarize, type ItemResult, type Report, type Summary } from '../bench/evaluate';
import { pinglishToPersian } from '../src/engine';
import { addLeipzigPairs } from '../src/engine/leipzigPairsStatic';
import type { BenchData, BenchRun } from '../src/site/info/config';

/** Releases shown on the page, oldest first. */
const RELEASES = ['1.0.0', '1.1.0', '1.2.0'];

function groupBy(items: readonly ItemResult[], key: (r: ItemResult) => string): Record<string, Summary> {
  const groups = new Map<string, ItemResult[]>();
  for (const r of items) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
  return Object.fromEntries([...groups.keys()].sort().map((k) => [k, summarize(groups.get(k)!)]));
}

function toRun(label: string, r: Report): BenchRun {
  const original = r.items.filter((i) => (i.since ?? '1.0.0') === '1.0.0');
  return {
    label,
    datasetVersion: r.dataset.version,
    overall: { items: r.overall.items, exactMatch: r.overall.exactMatch, cer: r.overall.cer, wer: r.overall.wer },
    original: summarize(original),
    byCategory: r.byCategory,
    byDifficulty: r.byDifficulty,
    bySince: r.bySince,
    zwnjF1: r.overall.zwnj.f1,
    punctuationExact: [r.overall.punctuation.exactItems, r.overall.punctuation.items],
  };
}

/** The committed release reports that exist, each under its own version label. */
export function loadReleases(root: string): BenchRun[] {
  return RELEASES.map((version) => ({ version, file: join(root, `bench/results/v${version}.json`) }))
    .filter(({ file }) => existsSync(file))
    .map(({ version, file }) => toRun(version, JSON.parse(readFileSync(file, 'utf8')) as Report));
}

let cached: BenchData | undefined;

export function loadBenchData(root: string): BenchData {
  if (cached) return cached;
  const releases = loadReleases(root);
  let current: BenchData['current'];
  const dataDir = join(root, 'bench/data');
  if (existsSync(dataDir)) {
    addLeipzigPairs();
    const options = { astMode: 'zwnj' as const, persianDigits: true };
    let commit = 'unknown';
    try {
      commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    } catch {
      /* Not a git checkout. */
    }
    const t0 = performance.now();
    const report = evaluate(loadDataset(dataDir), (input) => pinglishToPersian(input, options), {
      label: commit,
      engine: { version: 'dev', commit },
      options,
    });
    const ms = performance.now() - t0;
    const run = toRun('main', report);
    // Compare categories and difficulty on the original items only, like the releases.
    const originalItems = report.items.filter((i) => (i.since ?? '1.0.0') === '1.0.0');
    current = {
      ...run,
      byCategory: groupBy(originalItems, (r) => r.category),
      byDifficulty: groupBy(originalItems, (r) => String(r.difficulty)),
      byCategoryAll: report.byCategory,
      commit,
      ms,
    };
  }
  return (cached = { releases, current });
}
