import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'dist-extension', 'unpacked');

async function bundle(name, format, emptyOutDir) {
  await build({
    root,
    configFile: false,
    publicDir: false,
    build: {
      outDir,
      emptyOutDir,
      lib: {
        entry: join(root, 'extension', `${name}.ts`),
        name: 'Negar',
        formats: [format],
        fileName: () => `${name}.js`,
      },
    },
  });
}

await bundle('worker', 'es', true);
await bundle('adapter', 'iife', false);
await bundle('keyboard-entry', 'iife', false);

const files = [
  ['extension/manifest.json', 'manifest.json'],
  ['extension/README.md', 'README.md'],
  ['public/icon-192.png', 'icon-192.png'],
  ['LICENSE', 'LICENSE'],
  ['licenses/hazm.txt', 'licenses/hazm.txt'],
  ['licenses/common-voice.txt', 'licenses/common-voice.txt'],
];
await mkdir(join(outDir, 'licenses'), { recursive: true });
await Promise.all(files.map(([source, destination]) => copyFile(join(root, source), join(outDir, destination))));

const packageEntries = await readdir(outDir, { recursive: true, withFileTypes: true });
const entries = await Promise.all(packageEntries.filter((entry) => entry.isFile()).map(async (entry) => {
  const absolute = join(entry.parentPath, entry.name);
  const name = absolute.slice(outDir.length + 1).replaceAll('\\', '/');
  return [name, await readFile(absolute)];
}));
const chromium = Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
const manifest = JSON.parse(chromium['manifest.json'].toString('utf8'));
const firefox = {
  ...manifest,
  background: { scripts: [manifest.background.service_worker], type: 'module' },
  browser_specific_settings: {
    gecko: {
      id: 'negar@1irani.com',
      strict_min_version: '140.0',
      data_collection_permissions: { required: ['none'] },
    },
  },
};

async function writePackage(name, files) {
  const zip = join(root, 'dist-extension', name);
  await writeFile(zip, zipSync(files));
  console.log(`Packaged ${zip}`);
}

await writePackage('negar-extension.zip', chromium);
await writePackage('negar-firefox.zip', {
  ...chromium,
  'manifest.json': strToU8(JSON.stringify(firefox, null, 2) + '\n'),
});
