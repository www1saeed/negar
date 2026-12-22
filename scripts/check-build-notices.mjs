import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { minimalEnabled, minimalNotice } from '../tools/minimal-model.ts';

const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const notices = ['LICENSE', 'licenses/hazm.txt', 'licenses/common-voice.txt',
  'licenses/leipzig-corpora.txt', 'licenses/colloquial.txt', 'licenses/vazirmatn.txt'];
const target = process.argv[2] ?? 'all';
if (minimalEnabled()) notices.push(minimalNotice);
assert(['all', 'desktop', 'web'].includes(target), 'Expected all, desktop or web');
const files = target === 'web' ? [] : ['dist/index.html'];
if (target !== 'desktop') {
  const chunks = readdirSync('dist-web/assets', { recursive: true }).filter(name => name.endsWith('.js'));
  assert(chunks.length > 0, 'No web JavaScript bundles found');
  files.push(...chunks.map(name => 'dist-web/assets/' + name));
}
for (const file of files) {
  const bundle = read(file);
  for (const path of notices) {
    const notice = read(path).trimEnd().replaceAll('*/', '* /');
    assert(bundle.includes(notice), file + ' is missing the complete notice from ' + path);
  }
}
console.log('Verified project, data and font notices in', files.join(', '));
