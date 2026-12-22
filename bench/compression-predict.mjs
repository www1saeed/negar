// One-shot evaluation of the two product configurations and the old transport.
// No references, text logs, learned corrections or external services.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { minimalBuild, readMinimal } from '../tools/minimal-model.ts';

const dir = 'bench/local/h97/';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const hash = data => createHash('sha256').update(data).digest('hex');
const lock = JSON.parse(readFileSync('bench/compression.json'));
assert(!lock.manifest, 'Holdout retired');
assert.equal(git('status', '--porcelain'), '');
assert.equal(git('rev-parse', 'HEAD:src/engine'), lock.engine);
const inputs = readFileSync(dir + 'inputs.json');
assert.equal(hash(inputs), lock.inputs);
const rows = Object.entries(JSON.parse(inputs));
assert.equal(rows.length, 868);
const manifest = { commit: git('rev-parse', 'HEAD'), predictions: {} };
const names = ['base', 'raw', 'candidate'];
const engines = {};
const times = {};
const outputs = {};
const save = (path, data) => writeFileSync(dir + path, data, { flag: 'wx' });
save('entry.mjs', [
  "export {pinglishToPersian} from '../../../src/engine/engine.ts';",
  "export {addLeipzigPairs} from '../../../src/engine/leipzigPairsStatic.ts';",
  "export {getOfflineLM} from '../../../src/engine/ngram.ts';",
].join('\n'));

for (const name of names) {
  process.env.NEGAR_MINIMAL_MODEL = name === 'base' ? '0' : '1';
  const config = minimalBuild(process.cwd());
  if (name === 'raw') {
    config.define.NEGAR_MINIMAL_BYTES = JSON.stringify(readMinimal().toString('base64'));
    config.plugins = [{
      name: 'original-transport', enforce: 'pre',
      load(id) {
        if (id.endsWith('/bench/embedded-model.ts'))
          return git('show', '42f6188:bench/embedded-model.ts');
      },
    }];
  }
  const [{ output }] = await build({
    ...config, configFile: false, publicDir: false, logLevel: 'silent',
    build: { write: false, lib: { entry: resolve(dir, 'entry.mjs'), formats: ['es'], fileName: 'engine' } },
  });
  const file = name + '.mjs';
  save(file, output.find(chunk => chunk.isEntry).code);
  const engine = await import(pathToFileURL(resolve(dir, file)));
  assert(engine.addLeipzigPairs());
  assert.equal(Boolean(engine.getOfflineLM()?.minimal), name !== 'base');
  engines[name] = engine;
  times[name] = [];
}

// Warm once, then rotate order so each build runs in every position.
for (let round = 0; round < 4; round++) {
  for (let i = 0; i < names.length; i++) {
    const name = names[(i + round) % names.length];
    const start = performance.now();
    const pairs = rows.map(([id, input]) => [id, engines[name].pinglishToPersian(input,
      { astMode: 'zwnj', persianDigits: true })]);
    if (round) times[name].push(performance.now() - start);
    const data = JSON.stringify(Object.fromEntries(pairs));
    if (round) assert.equal(hash(data), manifest.predictions[name]);
    else {
      outputs[name] = data;
      manifest.predictions[name] = hash(data);
    }
  }
}
assert.equal(manifest.predictions.raw, manifest.predictions.candidate);
for (const name of names) save(name + '.json', outputs[name]);
save('predictions.json', JSON.stringify(manifest));
console.log({ commit: manifest.commit, manifest: hash(JSON.stringify(manifest)), times });
