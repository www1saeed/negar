// Check the actual release artifacts after both default build commands.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { minimalBuild, minimalNotice, readMinimal } from '../tools/minimal-model.ts';

const model = minimalBuild(process.cwd());
assert(model, 'Expected a standard build with V5 Minimal enabled');
const encoded = JSON.parse(model.define.NEGAR_MINIMAL_BYTES);
const original = readMinimal().toString('base64');
assert(encoded.length < original.length, 'Expected compressed V5 Minimal');
const notice = readFileSync(minimalNotice, 'utf8').replaceAll('\r\n', '\n').trimEnd();
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const standalone = read('dist/index.html');
assert(standalone.includes(encoded) && standalone.includes(notice), 'Missing desktop model or notice');
assert(!standalone.includes(original), 'Uncompressed model in desktop HTML');
const web = readdirSync('dist-web/assets', { recursive: true }).filter(name => name.endsWith('.js'));
let found = false;
for (const name of web) {
  const chunk = read('dist-web/assets/' + name);
  assert(!chunk.includes(original), 'Uncompressed model in ' + name);
  if (chunk.includes(encoded) && chunk.includes(notice)) found = true;
}
assert(found, 'Missing web model or notice');

for (const name of ['negar-extension.zip', 'negar-firefox.zip']) {
  const files = unzipSync(readFileSync('dist-extension/' + name));
  assert(Buffer.from(files['worker.js']).includes(encoded), name + ' is missing the model');
  assert(!Object.values(files).some(file => Buffer.from(file).includes(original)), name + ' embeds the uncompressed model');
  assert(Buffer.from(files[minimalNotice]).equals(readFileSync(minimalNotice)), name + ' has an incorrect notice');
}
console.log('Verified V5 Minimal and its notice in all four default artifacts.');
