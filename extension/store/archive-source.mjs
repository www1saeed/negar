import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { values } = parseArgs({ options: { 'out-dir': { type: 'string' } } });
const outDir = resolve(root, values['out-dir'] ?? 'dist-extension');

async function sourceFiles(dir, recursive = false) {
  const entries = await readdir(join(root, dir), { recursive, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) =>
    relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'));
}

const files = [
  'LICENSE',
  'licenses/common-voice.txt',
  'licenses/colloquial.txt',
  'licenses/hazm.txt',
  'licenses/leipzig-corpora.txt',
  'package-lock.json',
  'package.json',
  'public/icon-192.png',
  'src/ui/keyboard/layout.ts',
  'tsconfig.json',
  ...await sourceFiles('extension'),
  // src/engine/orthography.ts re-exports the @1irani/negar sources.
  ...await sourceFiles('packages/core/src', true),
  // Never read private model inputs when packaging a checkout used for benchmarks.
  ...(await sourceFiles('src/engine', true)).filter(file =>
    file !== 'src/engine/ngramData.ts' && (file.endsWith('.ts') || file === 'src/engine/colloquial.json')),
  ...await sourceFiles('src/storage', true),
];

const entries = await Promise.all(files.sort().map(async (file) => [file, await readFile(join(root, file))]));
const readme = await readFile(join(root, 'extension/store/AMO-BUILD.md'));
const archive = join(outDir, 'negar-firefox-source.zip');
await mkdir(outDir, { recursive: true });
await writeFile(archive, zipSync({ 'README.md': readme, ...Object.fromEntries(entries) }, { mtime: new Date(2000, 0, 1) }));
console.log(`Packaged ${archive}`);
