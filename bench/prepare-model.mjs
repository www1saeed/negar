import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { runnerImport } from 'vite';
import { verifyPacked } from './local-asset.ts';

const hash = createHash('sha256').update(readFileSync('src/engine/ngramData.ts')).digest('hex');
if (hash !== '2d3771c881b74668d1af1ac8869c677280420280135441f58ea537d67708f08e') throw Error('Unexpected V5 source');
const { module: { pack } } = await runnerImport('./bench/pack.ts', {
  configFile: false,
});
const bytes = pack(await import('../src/engine/ngramData.ts'));
verifyPacked(bytes);
mkdirSync('bench/local', { recursive: true });
writeFileSync('bench/local/model.bin', bytes);
console.log({ bytes: bytes.length, gzip: gzipSync(bytes).length });
