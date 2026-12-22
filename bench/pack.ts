import { blockSize, magic, readModel } from './packed';

import { persianSkeletons } from '../src/engine/dictionary';

function* entries(encoded: string, count: number) {
  const bytes = Buffer.from(encoded, 'base64');
  let at = 0, key = 0;
  function read() {
    let factor = 1, n = 0, byte: number;
    do {
      if (at >= bytes.length || factor > Number.MAX_SAFE_INTEGER) throw Error('Invalid source varint');
      byte = bytes[at++];
      n += (byte & 127) * factor;
      factor *= 128;
    } while (byte >= 128);
    return n;
  }
  for (let i = 0; i < count; i++) {
    key += read();
    yield [key, read()] as const;
  }
  if (at !== bytes.length) throw Error('Unexpected count table length');
}

export function compress(rows: Iterable<readonly [number, number]>) {
  const keys: number[] = [], offsets: number[] = [], data: number[] = [];
  function write(n: number) {
    if (!Number.isSafeInteger(n) || n < 0) throw Error('Invalid model integer');
    while (n >= 128) {
      data.push(128 | (n & 127));
      n = Math.floor(n / 128);
    }
    data.push(n);
  }
  let previous = 0, i = 0;
  for (const [key, count] of rows) {
    if (i++ % blockSize === 0) {
      keys.push(key);
      offsets.push(data.length);
      previous = key;
    }
    write(2 * (key - previous) + Number(count !== 1));
    if (count !== 1) write(count);
    previous = key;
  }
  const bytes = new Uint8Array(8 + 12 * keys.length + data.length);
  new DataView(bytes.buffer).setUint32(0, keys.length, true);
  new Float64Array(bytes.buffer, 8, keys.length).set(keys);
  new Uint32Array(bytes.buffer, 8 + 8 * keys.length, keys.length).set(offsets);
  bytes.set(data, 8 + 12 * keys.length);
  return bytes;
}

export function pack({ META, WORDS, UNIGRAM, BIGRAM, TRIGRAM }: typeof import('./source-data')) {
  const uni = new Uint32Array(META.vocabulary);
  for (const [id, count] of entries(UNIGRAM, META.unigrams)) uni[id] = count;
  const bytes = packTables(WORDS.split('\n'), uni, META.token_events,
    entries(BIGRAM, META.bigrams), entries(TRIGRAM, META.trigrams));
  const model = readModel(bytes);
  for (const [key, n] of entries(BIGRAM, META.bigrams))
    if (model.bigram(key) !== n) throw Error('Bigram mismatch');
  for (const [key, n] of entries(TRIGRAM, META.trigrams))
    if (model.trigram(key) !== n) throw Error('Trigram mismatch');
  return bytes;
}

export function packTables(words: string[], uni: Uint32Array, events: number,
  pairs: Iterable<readonly [number, number]>, triples: Iterable<readonly [number, number]>) {
  if (uni.length !== words.length) throw Error('Invalid vocabulary size');
  const ranked = Uint32Array.from(uni.keys()).filter(id => id > 2 && uni[id] >= 2)
    .sort((a, b) => uni[b] - uni[a]);
  const ids = Uint32Array.from(words.keys()).sort((a, b) => words[a] < words[b] ? -1 : words[a] > words[b] ? 1 : 0);
  const buckets = new Map<string, number[]>();
  ranked.forEach((id, rank) => {
    for (const key of new Set(persianSkeletons(words[id]))) {
      if (!key) continue;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(rank);
    }
  });
  const keys = [...buckets.keys()].sort();
  const offsets = [0], postings: number[] = [];
  for (const key of keys) {
    postings.push(...buckets.get(key)!);
    offsets.push(postings.length);
  }
  const parts = [
    new TextEncoder().encode(words.join('\n')), new Uint8Array(uni.buffer, uni.byteOffset, uni.byteLength), new Uint8Array(ranked.buffer),
    compress(pairs), compress(triples),
    new Uint8Array(ids.buffer), new TextEncoder().encode(keys.join('\n')),
    new Uint8Array(Uint32Array.from(offsets).buffer), new Uint8Array(Uint32Array.from(postings).buffer),
  ];
  const header = new Uint32Array(4 + 2 * parts.length);
  let length = header.byteLength;
  for (const [i, part] of parts.entries()) {
    length = Math.ceil(length / 8) * 8;
    header.set([length, part.length], 4 + 2 * i);
    length += part.length;
  }
  header.set([magic, length, words.length, events]);
  const bytes = new Uint8Array(length);
  bytes.set(new Uint8Array(header.buffer));
  parts.forEach((part, i) => bytes.set(part, header[4 + 2 * i]));
  const model = readModel(bytes);
  for (let id = 0; id < words.length; id++)
    if (model.wordId(words[id]) !== id) throw Error('Vocabulary mismatch');
  for (const [key, n] of uni.entries())
    if (model.unigram(key) !== n) throw Error('Unigram mismatch');
  return bytes;
}
