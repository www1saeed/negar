import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const notices = ['LICENSE', 'licenses/hazm.txt', 'licenses/common-voice.txt',
  'licenses/leipzig-corpora.txt', 'licenses/vazirmatn.txt'];
const chunks = readdirSync('dist-web/assets').filter(name => name.endsWith('.js'));
assert(chunks.length > 0, 'No web JavaScript bundles found');
for (const file of ['dist/index.html', ...chunks.map(name => 'dist-web/assets/' + name)]) {
  const bundle = read(file);
  for (const path of notices) {
    const notice = read(path).trimEnd().replaceAll('*/', '* /');
    assert(bundle.includes(notice), file + ' is missing the complete notice from ' + path);
  }
}
console.log('Verified project, data and font notices in standalone HTML and web JavaScript.');
