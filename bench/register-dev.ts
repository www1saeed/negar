import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { pinglishToPersian } from '../src/engine';
import { DEFAULT_RANK } from '../src/engine/contextRank';
import { addLeipzigPairs } from '../src/engine/leipzigPairsStatic';
import { trainRegister, withRegister } from '../src/engine/register';
import { hasOfflineLM } from '../src/engine/ngram';
import { loadDataset } from './dataset';
import { evaluate } from './evaluate';

export function tune(boostOnly = false) {
  const dir = 'bench/local/h84/';
  if (!hasOfflineLM) throw Error('V5 required');
  addLeipzigPairs();
  const training = readFileSync(dir + 'train.txt');
  if (createHash('sha256').update(training).digest('hex') !== '8085957cff54af1f10ab83fc82012a07339ec8702b3e28a3725f23aca22c4990')
    throw Error('Training snapshot mismatch');
  const model = trainRegister(training.toString().trim().split(/\r?\n/));
  const data = JSON.stringify(model);
  writeFileSync(dir + 'register.json', data);
  console.log({ words: model.words.length, counts: model.tables.map(t => t.length/2), bytes: Buffer.byteLength(data), gzip: gzipSync(data).length });
  const official = loadDataset('bench/data');
  const history = 'bench/local/historical_regression_500.tsv';
  const lines = readFileSync(history, 'utf8').trim().split(/\r?\n/).slice(1).map(s => s.split('\t'));
  const results = [];
  for (const weight of [0, .15, .35, .6, .9]) for (const adaptive of weight ? [true, false] : [false])
    for (const smoothing of weight ? [1, 8, 32] : [8]) {
      const register = weight ? withRegister({model, adaptive, smoothing, weight, boostOnly}) : undefined;
      const options = { contextRank: {...DEFAULT_RANK, register} };
      const convert = (s: string) => pinglishToPersian(s, options);
      const report = evaluate(official, convert, {label: 'development', engine: {version:'1.2.1',commit:'local'}, options:{}});
      const rows = lines.map(([id,,,input]) => id + '\t"' + convert(input).replaceAll('"','""') + '"');
      writeFileSync(dir + 'dev.tsv', ['id\toutput', ...rows].join('\n'));
      const scores = execFileSync(process.env.PYTHON || 'python', ['bench/local/score_outputs.py', history, dir+'dev.tsv'], {encoding:'utf8'});
      const total = scores.trim().split(/\r?\n/).map(s => JSON.parse(s)).find(s => s.set === 'TOTAL');
      const result = {weight,adaptive,smoothing,exact:report.items.filter(i=>i.exact).length,
        edits:report.items.reduce((s,i)=>s+i.chars.edits,0),official:report.overall.cer,wer:report.overall.wer,total};
      results.push(result);
      console.log(weight,adaptive,smoothing,result.exact,result.edits,total.exact,total.char_edits,total.word_edits);
    }
  writeFileSync(dir+(boostOnly ? 'boost.json' : 'grid.json'),JSON.stringify(results));
}
