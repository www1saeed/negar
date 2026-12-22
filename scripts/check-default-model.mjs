// Check the actual release artifacts after both default build commands.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { minimalNotice, readMinimal } from '../tools/minimal-model.ts';

const encoded = readMinimal().toString('base64');
const notice = readFileSync(minimalNotice, 'utf8').replaceAll('\r\n', '\n').trimEnd();
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const standalone = read('dist/index.html');
assert(standalone.includes(encoded) && standalone.includes(notice), 'Missing desktop model or notice');
const web = readdirSync('dist-web/assets', { recursive: true }).filter(name => name.endsWith('.js'));
assert(web.some(name => {
  const chunk = read('dist-web/assets/' + name);
  return chunk.includes(encoded) && chunk.includes(notice);
}), 'Missing web model or notice');

for (const name of ['negar-extension.zip', 'negar-firefox.zip']) {
  const files = unzipSync(readFileSync('dist-extension/' + name));
  assert(Buffer.from(files['worker.js']).includes(encoded), name + ' is missing the model');
  assert(Buffer.from(files[minimalNotice]).equals(readFileSync(minimalNotice)), name + ' has an incorrect notice');
}
console.log('Verified V5 Minimal and its notice in all four default artifacts.');
