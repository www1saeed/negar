/**
 * Command line of the benchmark. Started by `bench/run.mjs` (npm run bench), which loads this
 * TypeScript file through Vite's module runner, so no extra tooling is needed.
 *
 *   npm run bench                                 run, write bench/results/latest.{json,md}
 *   npm run bench -- --historical                  score the local 500-case regression set
 *   npm run bench -- --compare bench/results/v1.0.0.json
 *   npm run bench -- --compare <file> --max-exact-drop 0.5 --max-cer-increase 0.2
 *   npm run bench -- --failures 30 --category verbs
 *   npm run bench -- --label v1.0.0 --out bench/results/v1.0.0.json
 *
 * Options:
 *   --label <name>             name of this run in the report (default: engine version + commit)
 *   --out <file.json>          report path; a Markdown summary is written next to it
 *   --no-write                 print only, write no files
 *   --compare <report.json>    compare with an earlier report (common items only)
 *   --max-exact-drop <pp>      fail (exit 1) if exact match drops by more than <pp> points
 *   --max-cer-increase <pp>    fail (exit 1) if CER grows by more than <pp> points
 *   --failures <n>             print the first n items that are not an exact match
 *   --category <name>          only items of this category (repeatable)
 *   --ast-mode zwnj|space      perfect ending رفته‌است / رفته است (default: zwnj, as in the app)
 *   --language-style auto|colloquial|written
 *   --latin-digits             keep 0–9 (default: Persian digits, as in the app)
 *   --no-leipzig               without the lazily loaded Leipzig word pairs (default: with them, as in the app)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pinglishToPersian, type AstMode, type LanguageStyle } from '../src/engine';
import { addLeipzigPairs } from '../src/engine/leipzigPairsStatic';
import { hasOfflineLM } from '../src/engine/ngram';
import { localModelMode } from './model';
import { loadDataset } from './dataset';
import { compare, comparisonMarkdown, evaluate, type Report, reportMarkdown } from './evaluate';
import { scoreHistorical } from './historical';

interface Args {
  label?: string;
  out: string;
  write: boolean;
  compare?: string;
  maxExactDrop?: number;
  maxCerIncrease?: number;
  failures: number;
  categories: string[];
  astMode: AstMode;
  languageStyle?: LanguageStyle;
  persianDigits: boolean;
  leipzig: boolean;
  historical?: boolean;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { out: 'bench/results/latest.json', write: true, failures: 0, categories: [], astMode: 'zwnj', persianDigits: true, leipzig: true };
  const num = (v: string | undefined, name: string) => {
    const n = Number(v);
    if (v === undefined || !Number.isFinite(n)) throw new Error(`${name} needs a number`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => {
      const x = argv[++i];
      if (x === undefined) throw new Error(`${k} needs a value`);
      return x;
    };
    switch (k) {
      case '--historical': a.historical = true; break;
      case '--label': a.label = v(); break;
      case '--out': a.out = v(); break;
      case '--no-write': a.write = false; break;
      case '--compare': a.compare = v(); break;
      case '--max-exact-drop': a.maxExactDrop = num(argv[++i], k); break;
      case '--max-cer-increase': a.maxCerIncrease = num(argv[++i], k); break;
      case '--failures': a.failures = num(argv[++i], k); break;
      case '--category': a.categories.push(v()); break;
      case '--ast-mode': {
        const m = v();
        if (m !== 'zwnj' && m !== 'space') throw new Error('--ast-mode is zwnj or space');
        a.astMode = m;
        break;
      }
      case '--language-style': {
        const style = v();
        if (style !== 'auto' && style !== 'colloquial' && style !== 'written')
          throw new Error('--language-style is auto, colloquial or written');
        a.languageStyle = style;
        break;
      }
      case '--latin-digits': a.persianDigits = false; break;
      case '--no-leipzig': a.leipzig = false; break;
      default: throw new Error(`unknown option ${k}`);
    }
  }
  return a;
}

function git(root: string, ...args: string[]): string {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/** Report as JSON with one line per item, so diffs between versions stay readable. */
function reportJson(report: Report): string {
  const { items, ...head } = report;
  const top = JSON.stringify({ ...head, items: [] }, null, 2).replace(/\n {2}"items": \[\]\n\}$/, '');
  return `${top}\n  "items": [\n${items.map((i) => `    ${JSON.stringify(i)}`).join(',\n')}\n  ]\n}\n`;
}

export function main(argv: string[], root: string): number {
  const args = parseArgs(argv);
  const mode = localModelMode();
  if (hasOfflineLM !== (['1', 'packed', 'minimal'].includes(mode)))
    throw new Error('Unexpected model configuration. Check NEGAR_LOCAL_MODEL and the local model file.');
  const modelLabel = mode === '1' ? 'source model' : mode + ' model';
  console.log(hasOfflineLM ? 'Using local ' + modelLabel : 'Using bundled colloquial ranking');
  if (args.historical && argv.length !== 1) throw new Error('Use --historical on its own');
  if (args.leipzig) addLeipzigPairs();
  const options = {
    astMode: args.astMode, persianDigits: args.persianDigits,
    ...(args.languageStyle ? { languageStyle: args.languageStyle } : {}),
  };
  const convert = (input: string) => pinglishToPersian(input, options);
  if (args.historical) return scoreHistorical(root, convert);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  let commit = git(root, 'rev-parse', '--short', 'HEAD') || 'unknown';
  if (git(root, 'status', '--porcelain', '--', 'src/engine')) commit += '+dirty';

  const out = resolve(root, args.out);
  const comparePath = args.compare ? resolve(root, args.compare) : undefined;
  if (args.write && comparePath && out.toLowerCase() === comparePath.toLowerCase())
    throw new Error('--out must not be the --compare report: it would overwrite the baseline');
  // Read the baseline before anything is written.
  const base = comparePath ? (JSON.parse(readFileSync(comparePath, 'utf8')) as Report) : undefined;

  const dataset = loadDataset(join(root, 'bench/data'));
  if (args.categories.length) {
    const unknown = args.categories.filter((c) => !(c in dataset.manifest.categories));
    if (unknown.length) throw new Error(`unknown category: ${unknown.join(', ')}`);
    dataset.items = dataset.items.filter((i) => args.categories.includes(i.category));
  }

  const t0 = performance.now();
  const report = evaluate(dataset, convert, {
    label: (args.label ?? `v${pkg.version} (${commit})`) + (hasOfflineLM ? ' + ' + modelLabel : ' + colloquial'),
    engine: { version: pkg.version, commit },
    options,
  });
  const ms = performance.now() - t0;

  const md = reportMarkdown(report);
  console.log(md);
  console.log(`(${report.items.length} items in ${Math.round(ms)} ms, including engine setup)\n`);

  if (args.failures > 0) {
    console.log(`## First ${args.failures} items that differ from the reference\n`);
    for (const r of report.items.filter((i) => !i.exact).slice(0, args.failures))
      console.log(`${r.id}  ${r.input}\n    out: ${r.output}\n    ref: ${r.reference}\n`);
  }

  if (args.write) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, reportJson(report));
    writeFileSync(out.replace(/\.json$/, '') + '.md', md);
    console.log(`Report written to ${args.out}`);
  }

  let code = 0;
  if (base) {
    const c = compare(base, report);
    console.log(`\n${comparisonMarkdown(c, 30)}`);
    const gated = args.maxExactDrop !== undefined || args.maxCerIncrease !== undefined;
    if (gated && c.common === 0) {
      console.error('FAIL: the reports share no items, so nothing could be compared.');
      code = 1;
    }
    const exactDrop = (c.base.exactMatch - c.head.exactMatch) * 100;
    const cerRise = (c.head.cer - c.base.cer) * 100;
    if (args.maxExactDrop !== undefined && exactDrop > args.maxExactDrop + 1e-9) {
      console.error(`FAIL: exact match dropped by ${exactDrop.toFixed(2)} points (limit ${args.maxExactDrop}).`);
      code = 1;
    }
    if (args.maxCerIncrease !== undefined && cerRise > args.maxCerIncrease + 1e-9) {
      console.error(`FAIL: CER grew by ${cerRise.toFixed(2)} points (limit ${args.maxCerIncrease}).`);
      code = 1;
    }
  }
  return code;
}
