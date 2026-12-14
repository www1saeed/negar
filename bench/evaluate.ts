/**
 * Scoring of a converter on the benchmark dataset, report format and version comparison.
 * Independent of the engine: the converter is passed in as a plain function.
 */
import type { BenchItem, Dataset } from './dataset';
import {
  addZwnj,
  charScore,
  emptyZwnj,
  normalizeForCompare,
  ORTHOGRAPHY_ISSUES,
  orthographyIssues,
  type OrthographyIssue,
  type PairScore,
  prf,
  punctuationScore,
  rate,
  wordScore,
  type ZwnjCounts,
  zwnjCounts,
} from './metrics';

/** Version of the report format; bump when fields change meaning. */
export const REPORT_SCHEMA = 2;

export interface ItemResult {
  id: string;
  category: string;
  /** Dataset version that added the item (missing in reports before dataset 1.1.0). */
  since?: string;
  difficulty: number;
  input: string;
  output: string;
  /** The accepted reference closest to the output. */
  reference: string;
  /** All accepted references (normalized); comparisons re-score both reports against these. */
  references: string[];
  exact: boolean;
  chars: PairScore;
  words: PairScore;
  punct: PairScore;
  zwnj: ZwnjCounts;
  orthography: Partial<Record<OrthographyIssue, number>>;
}

export interface Summary {
  items: number;
  exactMatch: number;
  cer: number;
  wer: number;
}

export interface Report {
  schema: number;
  /** Free label of the measured engine, e.g. "v1.0.0" or a commit. */
  label: string;
  engine: { version: string; commit: string };
  dataset: { name: string; version: string; items: number; sources: Record<string, number> };
  options: Record<string, unknown>;
  overall: Summary & {
    zwnj: ZwnjCounts & { precision: number; recall: number; f1: number };
    orthography: { itemsWithIssues: number; rate: number; issues: Record<OrthographyIssue, number> };
    punctuation: {
      items: number;
      exactItems: number;
      /** Punctuation edits (including marks the reference does not have). */
      edits: number;
      /** Punctuation marks in the references. */
      marks: number;
      /** edits ÷ marks; null when the references have no punctuation. */
      errorRate: number | null;
    };
  };
  byCategory: Record<string, Summary>;
  byDifficulty: Record<string, Summary>;
  /** By the dataset version that added the items (original 1.0.0 items apart from new ones). */
  bySince?: Record<string, Summary>;
  items: ItemResult[];
}

export type Converter = (input: string) => string;

const round = (x: number) => Math.round(x * 1e4) / 1e4;

/** Scores one item; the reference among `reference` and `accept` closest to the output counts. */
export function scoreItem(item: BenchItem, rawOutput: string): ItemResult {
  return scoreAgainst(item, rawOutput, [item.reference, ...item.accept].map(normalizeForCompare));
}

/** Scores an output against a given set of normalized accepted references. */
export function scoreAgainst(
  item: Pick<ItemResult, 'id' | 'category' | 'difficulty' | 'input'> & { since?: string },
  rawOutput: string,
  refs: string[],
): ItemResult {
  const output = normalizeForCompare(rawOutput);
  let best = refs[0];
  let bestChars = charScore(output, best);
  for (const r of refs.slice(1)) {
    const c = charScore(output, r);
    if (c.edits < bestChars.edits) {
      best = r;
      bestChars = c;
    }
  }
  return {
    id: item.id,
    category: item.category,
    ...(item.since !== undefined ? { since: item.since } : {}),
    difficulty: item.difficulty,
    input: item.input,
    output,
    reference: best,
    references: refs,
    exact: bestChars.edits === 0,
    chars: bestChars,
    words: wordScore(output, best),
    punct: punctuationScore(output, best),
    zwnj: zwnjCounts(output, best),
    orthography: orthographyIssues(rawOutput, best),
  };
}

export function summarize(results: readonly ItemResult[]): Summary {
  return {
    items: results.length,
    exactMatch: round(results.length ? results.filter((r) => r.exact).length / results.length : 0),
    cer: round(rate(results.map((r) => r.chars))),
    wer: round(rate(results.map((r) => r.words))),
  };
}

function groupBy(results: readonly ItemResult[], key: (r: ItemResult) => string): Record<string, Summary> {
  const groups = new Map<string, ItemResult[]>();
  for (const r of results) {
    const k = key(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  return Object.fromEntries([...groups.keys()].sort().map((k) => [k, summarize(groups.get(k)!)]));
}

export interface EvaluateMeta {
  label: string;
  engine: { version: string; commit: string };
  options: Record<string, unknown>;
}

export function evaluate(dataset: Dataset, convert: Converter, meta: EvaluateMeta): Report {
  const items = dataset.items.map((item) => scoreItem(item, convert(item.input)));
  return buildReport(dataset, items, meta);
}

export function buildReport(dataset: Dataset, items: ItemResult[], meta: EvaluateMeta): Report {
  const zwnj = items.reduce((acc, r) => addZwnj(acc, r.zwnj), emptyZwnj());
  const z = prf(zwnj);
  const issues = Object.fromEntries(ORTHOGRAPHY_ISSUES.map((k) => [k, 0])) as Record<OrthographyIssue, number>;
  let itemsWithIssues = 0;
  for (const r of items) {
    const ks = Object.keys(r.orthography) as OrthographyIssue[];
    if (ks.length) itemsWithIssues++;
    for (const k of ks) issues[k] += r.orthography[k] ?? 0;
  }
  const withPunct = items.filter((r) => r.punct.length > 0 || r.punct.edits > 0);
  const punctEdits = withPunct.reduce((n, r) => n + r.punct.edits, 0);
  const punctMarks = withPunct.reduce((n, r) => n + r.punct.length, 0);
  const sources: Record<string, number> = {};
  for (const i of dataset.items) sources[i.source] = (sources[i.source] ?? 0) + 1;
  return {
    schema: REPORT_SCHEMA,
    label: meta.label,
    engine: meta.engine,
    dataset: { name: dataset.manifest.name, version: dataset.manifest.version, items: dataset.items.length, sources },
    options: meta.options,
    overall: {
      ...summarize(items),
      zwnj: { ...zwnj, precision: round(z.precision), recall: round(z.recall), f1: round(z.f1) },
      orthography: { itemsWithIssues, rate: round(items.length ? itemsWithIssues / items.length : 0), issues },
      punctuation: {
        items: withPunct.length,
        exactItems: withPunct.filter((r) => r.punct.edits === 0).length,
        edits: punctEdits,
        marks: punctMarks,
        errorRate: punctMarks === 0 ? null : round(punctEdits / punctMarks),
      },
    },
    byCategory: groupBy(items, (r) => r.category),
    byDifficulty: groupBy(items, (r) => String(r.difficulty)),
    bySince: groupBy(items, (r) => r.since ?? '1.0.0'),
    items,
  };
}

// ---------------------------------------------------------------------------------------------
// Comparison

export interface ItemChange {
  id: string;
  input: string;
  reference: string;
  before: string;
  after: string;
  cerBefore: number;
  cerAfter: number;
}

export interface Comparison {
  baseLabel: string;
  headLabel: string;
  /** Items present in both reports (comparisons use only these). */
  common: number;
  onlyInBase: number;
  onlyInHead: number;
  base: Summary;
  head: Summary;
  byCategory: Record<string, { base: Summary; head: Summary }>;
  /** Items whose character errors grew. */
  regressed: ItemChange[];
  /** Items whose character errors shrank. */
  improved: ItemChange[];
}

const itemCer = (r: ItemResult) => (r.chars.length ? r.chars.edits / r.chars.length : r.chars.edits);

/**
 * Compares two reports on the items they share (same id and same input). The base output is
 * re-scored against the head's accepted references, so a corrected or added reference changes
 * both sides alike and never shows up as a regression or an improvement of the engine.
 */
export function compare(base: Report, head: Report): Comparison {
  const baseById = new Map(base.items.map((r) => [r.id, r]));
  const pairs: Array<[ItemResult, ItemResult]> = [];
  for (const h of head.items) {
    const b = baseById.get(h.id);
    if (b && b.input === h.input) pairs.push([scoreAgainst(b, b.output, h.references), h]);
  }
  const common = new Set(pairs.map(([, h]) => h.id));
  const change = ([b, h]: [ItemResult, ItemResult]): ItemChange => ({
    id: h.id,
    input: h.input,
    reference: h.reference,
    before: b.output,
    after: h.output,
    cerBefore: round(itemCer(b)),
    cerAfter: round(itemCer(h)),
  });
  const cats = [...new Set(pairs.map(([, h]) => h.category))].sort();
  return {
    baseLabel: base.label,
    headLabel: head.label,
    common: pairs.length,
    onlyInBase: base.items.filter((r) => !common.has(r.id)).length,
    onlyInHead: head.items.filter((r) => !common.has(r.id)).length,
    base: summarize(pairs.map(([b]) => b)),
    head: summarize(pairs.map(([, h]) => h)),
    byCategory: Object.fromEntries(
      cats.map((c) => {
        const ps = pairs.filter(([, h]) => h.category === c);
        return [c, { base: summarize(ps.map(([b]) => b)), head: summarize(ps.map(([, h]) => h)) }];
      }),
    ),
    regressed: pairs.filter(([b, h]) => h.chars.edits > b.chars.edits || (b.exact && !h.exact)).map(change),
    improved: pairs.filter(([b, h]) => h.chars.edits < b.chars.edits).map(change),
  };
}

// ---------------------------------------------------------------------------------------------
// Markdown

const pct = (x: number) => `${(x * 100).toFixed(1)} %`;
const signed = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${Math.abs(x * 100).toFixed(1)}`;

export function reportMarkdown(r: Report): string {
  const o = r.overall;
  const lines = [
    `# Negar benchmark – ${r.label}`,
    '',
    `Engine ${r.engine.version} (${r.engine.commit}) · dataset ${r.dataset.name} ${r.dataset.version}, ${r.dataset.items} items · options ${JSON.stringify(r.options)}`,
    '',
    '| Metric | Value |',
    '|---|---|',
    `| Exact match | ${pct(o.exactMatch)} (${r.items.filter((i) => i.exact).length} / ${o.items}) |`,
    `| CER | ${pct(o.cer)} |`,
    `| WER | ${pct(o.wer)} |`,
    `| ZWNJ precision / recall / F1 | ${pct(o.zwnj.precision)} / ${pct(o.zwnj.recall)} / ${pct(o.zwnj.f1)} |`,
    `| Items with orthography issues | ${pct(o.orthography.rate)} (${o.orthography.itemsWithIssues}) |`,
    `| Punctuation error rate | ${o.punctuation.errorRate === null ? 'n/a' : pct(o.punctuation.errorRate)} (${o.punctuation.edits} edits on ${o.punctuation.marks} marks; ${o.punctuation.exactItems} / ${o.punctuation.items} items exact) |`,
    '',
    `ZWNJ errors: ${o.zwnj.zwnjAsSpace} written as space, ${o.zwnj.zwnjAsJoined} glued, ${o.zwnj.spaceAsZwnj} ZWNJ instead of a space, ${o.zwnj.joinedAsZwnj} ZWNJ inside a joined word.`,
    '',
    `Orthography issues: ${
      Object.entries(o.orthography.issues)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => `${k} ${n}`)
        .join(', ') || 'none'
    }.`,
    '',
    '## By category',
    '',
    '| Category | Items | Exact | CER | WER |',
    '|---|---:|---:|---:|---:|',
    ...Object.entries(r.byCategory).map(([c, s]) => `| ${c} | ${s.items} | ${pct(s.exactMatch)} | ${pct(s.cer)} | ${pct(s.wer)} |`),
    '',
    '## By difficulty',
    '',
    '| Difficulty | Items | Exact | CER | WER |',
    '|---|---:|---:|---:|---:|',
    ...Object.entries(r.byDifficulty).map(([c, s]) => `| ${c} | ${s.items} | ${pct(s.exactMatch)} | ${pct(s.cer)} | ${pct(s.wer)} |`),
    '',
    ...(r.bySince && Object.keys(r.bySince).length > 1
      ? [
          '## By dataset version',
          '',
          'Items added in later dataset versions are reported apart from the original items.',
          '',
          '| Added in | Items | Exact | CER | WER |',
          '|---|---:|---:|---:|---:|',
          ...Object.entries(r.bySince)
            .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
            .map(([c, s]) => `| ${c} | ${s.items} | ${pct(s.exactMatch)} | ${pct(s.cer)} | ${pct(s.wer)} |`),
          '',
        ]
      : []),
  ];
  return lines.join('\n');
}

export function comparisonMarkdown(c: Comparison, limit = 50): string {
  const row = (name: string, b: Summary, h: Summary) =>
    `| ${name} | ${b.items} | ${pct(b.exactMatch)} → ${pct(h.exactMatch)} (${signed(h.exactMatch - b.exactMatch)}) | ${pct(b.cer)} → ${pct(h.cer)} (${signed(h.cer - b.cer)}) | ${pct(b.wer)} → ${pct(h.wer)} (${signed(h.wer - b.wer)}) |`;
  const list = (xs: ItemChange[]) =>
    xs.slice(0, limit).map((x) => `| ${x.id} | \`${x.input}\` | ${x.reference} | ${x.before} | ${x.after} |`);
  return [
    `# ${c.baseLabel} → ${c.headLabel}`,
    '',
    `${c.common} common items (${c.onlyInBase} only in ${c.baseLabel}, ${c.onlyInHead} only in ${c.headLabel}).`,
    '',
    '| Scope | Items | Exact match | CER | WER |',
    '|---|---:|---|---|---|',
    row('**all**', c.base, c.head),
    ...Object.entries(c.byCategory).map(([k, v]) => row(k, v.base, v.head)),
    '',
    `## Regressed (${c.regressed.length})`,
    '',
    '| Id | Input | Reference | Before | After |',
    '|---|---|---|---|---|',
    ...list(c.regressed),
    '',
    `## Improved (${c.improved.length})`,
    '',
    '| Id | Input | Reference | Before | After |',
    '|---|---|---|---|---|',
    ...list(c.improved),
    '',
  ].join('\n');
}
