import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { convertText, segmentsToText, type ConvertOptions } from '../src/engine/engine';
import { addLeipzigPairs } from '../src/engine/leipzigPairsStatic';
import { DEFAULT_RANK } from '../src/engine/contextRank';
import { getOfflineLM } from '../src/engine/ngram';
import { editDistance } from './metrics';
import { probe } from './external-trace';

function normalize(text: string) {
  const words = text.normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u064b-\u0652\u200c]/gu, '').trim().split(/\s+/u).filter(Boolean);
  return { words, chars: [...words.join('')] };
}

function load(root: string) {
  const bytes = readFileSync(join(root, 'bench/local/dev-130-external.tsv'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    'dfea67cb4790aa958e2681db77be4970fe9b045d10e89b712ad68a9364a02839', 'Unexpected fixture revision');
  const [, ...lines] = bytes.toString('utf8').replace(/\r?\n$/, '').split(/\r?\n/);
  assert.equal(lines.length, 100);
  return lines.map(line => {
    const [id, input, reference, web, unranked, pairs, shipping, review] = line.split('\t');
    return { id, input, reference: normalize(reference), web, unranked, pairs, shipping, review };
  });
}

export function run(root: string, trace: boolean) {
  const traces: string[] = [];
  const rows = load(root);
  addLeipzigPairs();
  assert(getOfflineLM()?.minimal);
  console.log('Review separately:', rows.filter(r => r.review).map(r => r.id).join(', '));
  const modes: ['unranked' | 'pairs' | 'shipping', ConvertOptions, number, number][] = [
    ['unranked', { contextRank: false }, 46, 97],
    ['pairs', { contextRank: { ...DEFAULT_RANK, lm: false } }, 46, 94],
    ['shipping', {}, 47, 90],
  ];
  for (const [mode, options, expectedExact, expectedEdits] of modes) {
    let exact = 0, chars = 0, words = 0, charEdits = 0, wordEdits = 0;
    const mismatches: string[] = [];
    for (const row of rows) {
      const segments = convertText(row.input + '.', options);
      if (trace && mode === 'shipping') {
        traces.push(JSON.stringify({ id: row.id, review: row.review, segments: probe.result(segments) }));
      }
      const raw = segmentsToText(segments);
      assert(raw.endsWith('.'), 'Missing terminator at ' + row.id);
      const output = raw.slice(0, -1);
      if (output !== row[mode] || (mode === 'shipping' && output !== row.web)) mismatches.push(row.id);
      const pred = normalize(output), ref = row.reference;
      const edits = editDistance(pred.chars, ref.chars);
      if (!edits) exact++;
      charEdits += edits;
      wordEdits += editDistance(pred.words, ref.words);
      chars += ref.chars.length;
      words += ref.words.length;
    }
    console.log(mode, { exact, charEdits, chars, wordEdits, words, mismatches });
    assert.deepEqual(mismatches, []);
    assert.deepEqual([exact, charEdits, chars, words], [expectedExact, expectedEdits, 2622, 686]);
    if (mode === 'shipping') assert.equal(wordEdits, 85);
  }
  if (trace) writeFileSync(join(root, 'bench/local/dev-130-trace.jsonl'), traces.join('\n') + '\n');
}
