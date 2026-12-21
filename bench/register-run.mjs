import { runnerImport } from 'vite';
import { localModelAlias } from './model.ts';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';

const dir = 'bench/local/h84/';
const read = file => readFileSync(dir + file);
const hash = data => createHash('sha256').update(data).digest('hex');
const task = process.argv[2];
process.env.NEGAR_LOCAL_MODEL = '1';
const config = { configFile: false, resolve: { alias: localModelAlias(process.cwd()) }, logLevel: 'error' };
if (task === 'tune') {
  const { module } = await runnerImport(resolve('bench/register-dev.ts'), config);
  module.tune();
  module.tune(true);
} else if (['predict', 'time'].includes(task)) {
  const lock = JSON.parse(readFileSync('bench/candidate.json', 'utf8'));
  const check = (actual, expected) => { if (actual !== expected) throw Error('Frozen artifact mismatch'); };
  check(hash(read('register.json')), lock.model);
  check(hash(readFileSync('src/engine/ngramData.ts')), lock.v5);
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
  if (task === 'predict') {
    check(git('status','--porcelain'), '');
    check(hash(read('inputs.json')), lock.inputs);
  }
  const modes = ['base','v3','v5','candidate'];
  const manifest = {commit:git('rev-parse','HEAD'), predictions:{}};
  for (const [dirName, ref] of [['base', 'v1.2.1'], ['frozen', lock.baseline]]) {
    const records = git('ls-tree', '-r', ref, 'src/engine', 'packages/core/src').split('\n');
    for (const record of records) {
      const [meta, path] = record.split('\t');
      const bytes = readFileSync('.local-eval/' + dirName + '/' + path);
      check(createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex'), meta.split(' ')[2]);
    }
  }
  for (const name of modes) {
    const old = name === 'base' ? 'base' : 'frozen';
    const root = name === 'candidate' ? '../../..' : '../../../.local-eval/' + old;
    const entry = resolve(dir, task + '-' + process.pid + '-' + name + '.mjs');
    const imports = [
      "export {pinglishToPersian} from '" + root + "/src/engine/engine.ts';",
      "export {addLeipzigPairs} from '" + root + "/src/engine/leipzigPairsStatic.ts';",
    ];
    if (name !== 'base') imports.push("export {hasOfflineLM} from '" + root + "/src/engine/ngram.ts';");
    if (name === 'candidate') imports.push(
      "export {DEFAULT_RANK} from '../../../src/engine/contextRank.ts';",
      "export {withRegister} from '../../../src/engine/register.ts';"
    );
    writeFileSync(entry, imports.join('\n'), {flag:'wx'});
    try {
      const {module:m} = await runnerImport(entry, name === 'base' || name === 'v3' ? {configFile:false} : config);
      if (name !== 'base') check(m.hasOfflineLM, name !== 'v3');
      if (!m.addLeipzigPairs()) throw Error('Could not load Leipzig pairs');
      const options = { astMode:'zwnj', persianDigits:true };
      const cases = readFileSync('bench/data/chat.jsonl','utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s).input);
      if (name === 'candidate') console.log('Additional bytes / gzip',read('register.json').length,gzipSync(read('register.json')).length);
      const start = performance.now();
      if (name === 'candidate') {
        const model = JSON.parse(read('register.json'));
        options.contextRank = {...m.DEFAULT_RANK, register:m.withRegister({...lock.parameters, model})};
      }
      const convert = input => m.pinglishToPersian(input, options);
      if (task === 'predict') {
        const inputs = JSON.parse(read('inputs.json'));
        const predictions = Object.fromEntries(Object.entries(inputs).map(([id,input]) => [id,convert(input)]));
        const data = JSON.stringify(predictions);
        writeFileSync(dir+name+'.json', data, {flag:'wx'});
        manifest.predictions[name] = hash(data);
        console.log(name, Object.keys(predictions).length);
      } else {
        cases.forEach(convert);
        const cold = performance.now()-start;
        cases.forEach(convert);
        const samples = [];
        for (let i=0;i<15;i++) {
          const t = performance.now();
          cases.forEach(convert);
          samples.push((performance.now()-t)/cases.length);
        }
        console.log(name, 'first batch / median warm per input ms', cold, samples.sort((a,b)=>a-b)[7]);
      }
    } finally { unlinkSync(entry); }
  }
  if (task === 'predict') writeFileSync(dir+'predictions.json', JSON.stringify(manifest), {flag:'wx'});
} else throw Error('Expected tune, time or predict');
