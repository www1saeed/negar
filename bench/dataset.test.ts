import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadDataset } from './dataset';

const dir = fileURLToPath(new URL('./data', import.meta.url));

describe('benchmark dataset', () => {
  const { manifest, items } = loadDataset(dir);

  it('is valid and has at least 500 items', () => {
    expect(items.length).toBeGreaterThanOrEqual(500);
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('keeps the 580 original items of dataset 1.0.0', () => {
    expect(items.filter((i) => i.since === '1.0.0')).toHaveLength(580);
  });

  it('adds no item whose input an earlier dataset version already has', () => {
    // The first item (by dataset version) with each input; later versions must not repeat it.
    const key = (s: string) => s.trim().toLowerCase();
    const byVersion = [...items].sort((a, b) => a.since.localeCompare(b.since, 'en', { numeric: true }));
    const first = new Map<string, (typeof items)[number]>();
    for (const i of byVersion) {
      const earlier = first.get(key(i.input));
      if (earlier === undefined) first.set(key(i.input), i);
      else expect(earlier.since === i.since, `${i.id} repeats ${earlier.id}`).toBe(true);
    }
  });

  it('marks the source of every item', () => {
    for (const i of items) expect(Object.keys(manifest.sources)).toContain(i.source);
  });

  it('covers every category and every difficulty', () => {
    const cats = new Set(items.map((i) => i.category));
    expect([...cats].sort()).toEqual(Object.keys(manifest.categories).sort());
    for (const d of [1, 2, 3, 4]) expect(items.some((i) => i.difficulty === d)).toBe(true);
  });

  it('has no duplicate inputs within a category', () => {
    const seen = new Set<string>();
    for (const i of items) {
      const k = `${i.category}\u0000${i.input}`;
      expect(seen.has(k), `${i.id}: ${i.input}`).toBe(false);
      seen.add(k);
    }
  });
});
