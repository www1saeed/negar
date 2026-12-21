import { expect, it } from 'vitest';
import { Dictionary } from '../src/engine/dictionary';
import { compress, pack } from './pack';
import { CountTable, blockSize, readModel } from './packed';
import { verifyPacked } from './local-asset';

it('preserves sparse wide keys, block boundaries, counts and misses across cache collisions', () => {
  const rows = Array.from({ length: 2 * blockSize + 1 }, (_, i) =>
    [i === 0 ? 0 : 2 ** 48 + i * 2048, i % 2 ? 1 : 100000 + i] as const);
  const table = new CountTable(compress(rows));
  for (const [key, count] of rows.reverse()) {
    expect(table.get(key)).toBe(count);
    expect(table.get(key + 1)).toBe(0);
    expect(table.get(key)).toBe(count);
  }
  expect(new CountTable(compress([])).get(0)).toBe(0);
});

it('preserves candidate ranks and stable ties without building a live dictionary', () => {
  const words = ['?', '<', '>', 'شهر', 'شیر', 'شور', 'خانه', 'فرد'];
  const model = readModel(pack({
    META: { vocabulary: words.length, token_events: 20, unigrams: 5, bigrams: 0, trigrams: 0 },
    WORDS: words.join('\n'),
    UNIGRAM: Buffer.from([3, 5, 1, 6, 1, 5, 1, 3, 1, 1]).toString('base64'),
    BIGRAM: '', TRIGRAM: '',
  }));
  const dict = new Dictionary(['شیر', 'شهر', 'شور', 'خانه']);
  expect(model.wordId('فرد')).toBe(7);
  expect(model.wordId('ناشناخته')).toBe(0);
  for (const key of ['shir', 'shahr', 'shur', 'khane', 'khaneh', 'fard', 'xyz']) {
    expect(model.lookup(key)).toEqual(dict.lookup(key, 4, true));
    expect(model.lookup(key)).toEqual(dict.lookup(key, 4, true));
  }
});

it('rejects invalid files and truncated section directories', () => {
  expect(() => verifyPacked(new Uint8Array(64))).toThrow('Unexpected packed model');
  expect(() => readModel(new Uint8Array(80))).toThrow('Invalid local model');
  expect(() => new CountTable(new Uint8Array([5, 0, 0, 0]))).toThrow('Invalid count table');
});

it('rejects incomplete count and delta varints without caching a false miss', () => {
  for (const encoded of [compress([[7, 128]]), compress([[0, 1], [128, 1]])]) {
    const table = new CountTable(encoded.subarray(0, -1));
    for (let attempt = 0; attempt < 2; attempt++)
      expect(() => table.get(128)).toThrow('Invalid count block');
  }
});

it('rejects a block boundary beyond the encoded stream', () => {
  const encoded = compress(Array.from({ length: blockSize + 1 }, (_, i) => [i, 1] as const));
  new DataView(encoded.buffer).setUint32(8 + 2 * 8 + 4, encoded.length + 1, true);
  expect(() => new CountTable(encoded).get(0)).toThrow('Invalid count block');
});
