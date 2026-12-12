import { describe, expect, it } from 'vitest';
import { CORRECTIONS_STORAGE_KEY } from '../src/storage/correctionsStore';
import { convertField, type Correction } from './convert';
import { ExtensionCorrections } from './corrections';

function localStorageArea() {
  const data: Record<string, unknown> = {};
  return {
    data,
    get: (key: string) => Promise.resolve({ [key]: data[key] }),
    set: async (entries: Record<string, unknown>) => {
      await Promise.resolve();
      Object.assign(data, entries);
    },
  };
}

const permit = () => Promise.resolve(true);
const fix = (word: { key: string; prev?: string; next?: string; base: string }, value: string): Correction => ({
  type: 'correct-word',
  action: 'learn',
  key: word.key,
  prev: word.prev,
  next: word.next,
  base: word.base,
  value,
});

describe('extension suggestions and learning', () => {
  it('uses the app candidates and keeps their spans offset by the exact output text', () => {
    const result = convertField('salam, khubi?', 8);
    expect(result.text).toBe('سلام، خوبی؟');
    expect(result.words.map((word) => result.text.slice(word.start, word.end))).toEqual(['سلام', 'خوبی']);
    expect(result.words[0].alternatives).toContain('salam');
    expect(result.words[1].alternatives).toContain('خوبی');
  });

  it('remembers the context after a new worker starts and can reset a word', async () => {
    const area = localStorageArea();
    const first = new ExtensionCorrections(area);
    const text = 'salam khubi';
    const word = convertField(text, 0).words[0];
    expect(await first.write(fix(word, 'درود'), permit)).toBe(true);

    const restarted = new ExtensionCorrections(area);
    const store = await restarted.read();
    expect(convertField(text, 0, { lookup: store.lookup }).text).toBe('درود خوبی');
    expect(convertField('salam', 0, { lookup: store.lookup }).text).toBe('سلام');
    await restarted.write({ ...fix(word, word.base), action: 'reset' }, permit);
    const reset = await first.read();
    expect(convertField(text, 0, { lookup: reset.lookup }).text).toBe('سلام خوبی');
  });

  it('keeps simultaneous corrections and blocks writes for disabled sites', async () => {
    const area = localStorageArea();
    const loader = new ExtensionCorrections(area);
    const salam = convertField('salam', 0).words[0];
    const khubi = convertField('khubi', 0).words[0];
    expect(await Promise.all([
      loader.write(fix(salam, 'درود'), permit),
      loader.write(fix(khubi, 'خوبی؟'), permit),
    ])).toEqual([true, true]);
    expect(await loader.write({ ...fix(salam, 'سلام'), action: 'reset' }, () => Promise.resolve(false))).toBe(false);
    const store = await loader.read();
    expect(store.lookup(salam.key)).toBe('درود');
    expect(store.lookup(khubi.key)).toBe('خوبی؟');
    expect(Object.keys(area.data)).toEqual([CORRECTIONS_STORAGE_KEY]);
  });

  it('reuses stem learning from the app and can remove a stem flag', async () => {
    const area = localStorageArea();
    const corrections = new ExtensionCorrections(area);
    const tarah = convertField('tarah', 0).words[0];
    await corrections.write({ ...fix(tarah, 'طراح'), stem: true }, permit);
    const store = await corrections.read();
    expect(convertField('tarahi', 0, { lookup: store.lookup, stems: store.stems() }).text).toBe('طراحی');
    expect(convertField('tarah', 0, { lookup: store.lookup, stems: store.stems() }).words[0].stem).toBe(true);
    await corrections.write({ ...fix(tarah, 'طراح'), stem: false }, permit);
    expect((await corrections.read()).stems().has(tarah.key)).toBe(false);
  });
});
