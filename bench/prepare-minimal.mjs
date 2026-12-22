import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { runnerImport } from 'vite';
import { readPacked } from './local-asset.ts';
import { minimalHash } from '../tools/minimal-model.ts';

const load = async path => (await runnerImport(path, { configFile: false })).module;
const { readModel } = await load('./bench/packed.ts');
const { minimalModel } = await load('./bench/minimal.ts');
const { bytes, vocabulary, bigrams, standalone } = minimalModel(readModel(readPacked()));
const sha256 = createHash('sha256').update(bytes).digest('hex');
console.log({ sha256, vocabulary, bigrams, standalone, bytes: bytes.length, gzip: gzipSync(bytes).length });
if (sha256 !== minimalHash) throw Error('Projection differs from the reviewed V5 Minimal artifact');
writeFileSync('bench/local/minimal.bin', bytes);
