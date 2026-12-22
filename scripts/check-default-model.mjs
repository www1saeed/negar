// Check the actual release artifacts after both default build commands.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { unzipSync } from 'fflate';
import { minimalBuild, minimalNotice, readMinimal } from '../tools/minimal-model.ts';

const model = minimalBuild(process.cwd());
assert(model, 'Expected a standard build with V5 Minimal enabled');
const encoded = JSON.parse(model.define.NEGAR_MINIMAL_BYTES);
const raw = readMinimal();
const original = raw.toString('base64');
assert(encoded.length < original.length, 'Expected compressed V5 Minimal');
const notice = readFileSync(minimalNotice, 'utf8').replaceAll('\r\n', '\n').trimEnd();
function checkCompressedOnly(bytes, path) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert(!data.includes(raw) && !data.includes(original), 'Uncompressed model in ' + path);
}
function hasModelAndNotice(data) {
  return data.includes(encoded) && data.toString('utf8').replaceAll('\r\n', '\n').includes(notice);
}
const standalone = readFileSync('dist/index.html');
checkCompressedOnly(standalone, 'dist/index.html');
assert(hasModelAndNotice(standalone), 'Missing desktop model or notice');
// Public files can be copied to the web root without going through the JS bundler.
let found = false;
for (const file of readdirSync('dist-web', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  const data = readFileSync(path);
  checkCompressedOnly(data, path);
  if (path.startsWith(join('dist-web', 'assets') + sep) && file.name.endsWith('.js') && hasModelAndNotice(data)) found = true;
}
assert(found, 'Missing web model or notice');

for (const name of ['negar-extension.zip', 'negar-firefox.zip']) {
  const files = unzipSync(readFileSync('dist-extension/' + name));
  assert(Buffer.from(files['worker.js']).includes(encoded), name + ' is missing the model');
  for (const [path, data] of Object.entries(files)) checkCompressedOnly(data, name + '/' + path);
  assert(Buffer.from(files[minimalNotice]).equals(readFileSync(minimalNotice)), name + ' has an incorrect notice');
}
console.log('Verified V5 Minimal and its notice in all four default artifacts.');
