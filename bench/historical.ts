import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function scoreHistorical(root: string, convert: (input: string) => string): number {
  const tests = join(root, 'bench/local');
  const source = join(tests, 'historical_regression_500.tsv');
  const [header, ...rows] = readFileSync(source, 'utf8').replace(/^\uFEFF/, '').replace(/\r?\n$/, '').split(/\r?\n/);
  if (header !== 'id\tset\tcategory\tinput\treference' || rows.length !== 500)
    throw new Error('Expected the historical TSV header and 500 cases');

  // The kit uses plain, unquoted TSV. Reject unexpected quoting or embedded tabs.
  const ids = new Set<string>();
  const predictions = rows.map((row, i) => {
    const fields = row.split('\t');
    const [id, , , input, reference] = fields;
    if (fields.length !== 5 || row.includes('"') || !id || ids.has(id) || !input || !reference)
      throw new Error(`Invalid historical TSV row ${i + 2}`);
    ids.add(id);
    return `${id}\t"${convert(input).replaceAll('"', '""')}"`;
  });

  const results = join(root, 'bench/results');
  mkdirSync(results, { recursive: true });
  const output = join(results, 'latest.historical.tsv');
  writeFileSync(output, ['id\toutput', ...predictions, ''].join('\n'));
  execFileSync(process.env.PYTHON || 'python', [join(tests, 'score_outputs.py'), source, output], { stdio: 'inherit' });
  return 0;
}
