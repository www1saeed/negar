import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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

type Trace = { id: string; review: string; segments: ReturnType<typeof probe.result> };

// Evaluate annotations after decoding. The engine never receives reference spellings.
function candidateRecall(root: string, traces: Trace[]) {
  const file = join(root, 'bench/local/diag131.tsv');
  if (!existsSync(file)) return;
  const [header, ...targets] = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  assert(header.startsWith('id\tsrc\ttarget\t'));
  const sentences = new Map(traces.map(t => [t.id, t.segments]));
  const key = (text: string) => normalize(text).chars.join('');
  let present = 0, allowed = 0, selected = 0;
  for (const line of targets) {
    const [id, src, target] = line.split('\t');
    const matches = sentences.get(id)?.filter(s => s.src === src) ?? [];
    assert(matches.length === 1 && 'candidates' in matches[0], 'Check annotated span at ' + id);
    const segment = matches[0];
    const found = segment.candidates.filter(c => key(c.fa) === key(target));
    if (found.length) present++;
    if (found.some(c => c.rejection === null)) allowed++;
    if (key(segment.final) === key(target)) selected++;
  }
  console.log('Candidate recall', { total: targets.length, present, allowed, selected });
}

export function run(root: string, trace: boolean, compare = false) {
  const traces: Trace[] = [];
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
    const improved: string[] = [], regressed: string[] = [];
    for (const row of rows) {
      const segments = convertText(row.input + '.', options);
      if (trace && mode === 'shipping') {
        traces.push({ id: row.id, review: row.review, segments: probe.result(segments) });
      }
      const raw = segmentsToText(segments);
      assert(raw.endsWith('.'), 'Missing terminator at ' + row.id);
      const output = raw.slice(0, -1);
      if (output !== row[mode] || (mode === 'shipping' && output !== row.web)) mismatches.push(row.id);
      const pred = normalize(output), ref = row.reference;
      const edits = editDistance(pred.chars, ref.chars);
      if (compare && output !== row[mode]) {
        const previous = editDistance(normalize(row[mode]).chars, ref.chars);
        if (edits < previous) improved.push(row.id);
        if (edits > previous) regressed.push(row.id);
      }
      if (!edits) exact++;
      charEdits += edits;
      wordEdits += editDistance(pred.words, ref.words);
      chars += ref.chars.length;
      words += ref.words.length;
    }
    console.log(mode, JSON.stringify({ exact, charEdits, chars, wordEdits, words,
      ...(compare ? { changed: mismatches, improved, regressed } : { mismatches }) }));
    if (compare) continue;
    assert.deepEqual(mismatches, []);
    assert.deepEqual([exact, charEdits, chars, words], [expectedExact, expectedEdits, 2622, 686]);
    if (mode === 'shipping') assert.equal(wordEdits, 85);
  }
  if (trace) {
    candidateRecall(root, traces);
    writeFileSync(join(root, compare ? 'bench/local/current-trace.jsonl' : 'bench/local/dev-130-trace.jsonl'),
      traces.map(t => JSON.stringify(t)).join('\n') + '\n');
  }
}
