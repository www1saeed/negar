import { describe, expect, it, vi } from 'vitest';
import { convertText, pinglishToPersian } from '../engine';
import { CORRECTIONS_STORAGE_KEY, CorrectionsStore, entryId } from './correctionsStore';
import { memoryKV } from './kv';

const make = () => {
  const kv = memoryKV();
  let t = 1000;
  const store = new CorrectionsStore(kv, CORRECTIONS_STORAGE_KEY, () => ++t);
  return { kv, store };
};

describe('CorrectionsStore', () => {
  it('applies a learned article reading without changing Ezafe elsewhere', () => {
    const { store } = make();
    const learn = (src: string) => {
      const s = convertText(src, { lookup: store.lookup }).find((x) => x.key === 'kucheye')!;
      store.learn('kucheye', 'کوچه یه', { prev: s.prevKey, next: s.nextKey, base: s.base });
    };
    const p2f = (src: string) => pinglishToPersian(src, { lookup: store.lookup, stems: store.stems() });
    learn('tu kuche ye gorbe');
    learn('tu kuche ye sag');
    expect(p2f('tu kuche ye gorbe')).toBe('تو کوچه یه گربه');
    expect(p2f('in kuche ye gorbe')).toContain('کوچه یه گربه');
    expect(p2f('tu kuche ye ma')).toContain('کوچه‌ی ما');
    expect(p2f('tu kucheye gorbe')).not.toContain('کوچه یه');
    expect(store.list().every((e) => e.next)).toBe(true);
  });

  it('ignores an article reading saved without the following word', () => {
    const { store } = make();
    store.importJSON('{"dafeye":"دفعه یه"}');
    for (const src of ['dafeye aval', 'dafe ye aval']) {
      expect(pinglishToPersian(src, { lookup: store.lookup })).toBe('دفعه‌ی اول');
    }
    store.clear();
    store.learn('kucheye', 'کوچه یه');
    store.learn('kucheye', 'کوچه یه', { prev: 'tu' });
    expect(store.size).toBe(0);
  });

  it('replaces an earlier reading in every context and falls through for the attached spelling', () => {
    const { store } = make();
    store.learn('kucheye', 'کوچۀ');
    const ctx = { prev: 'tu', next: 'gorbe' };
    store.learn('kucheye', 'کوچه ی', ctx);
    store.learn('kucheye', 'کوچه یه', ctx);
    expect(store.lookup('kucheye', 'tu', 'gorbe')).toBe('کوچه یه');
    expect(store.lookup('kucheye', 'tu', 'gorbe', true)).toBe('کوچۀ');
    expect(store.lookup('kucheye', 'tu', 'ma')).toBe('کوچۀ');
  });

  it.each([false, true])('returns to a computed article without losing a global correction (stem: %s)', (stem) => {
    const { store } = make();
    store.learn('dafeye', 'دفعۀ', { stem });
    const p2f = (src: string) => pinglishToPersian(src, { lookup: store.lookup, stems: store.stems() });
    expect(p2f('ye dafe ye nafar')).toBe('یه دفعۀ نفر');
    store.learn('dafeye', 'دفعه یه', { prev: 'ye', next: 'nafar', base: 'دفعه یه' });
    expect(p2f('ye dafe ye nafar')).toBe('یه دفعه یه نفر');
    expect(p2f('dafeye sevom')).toBe('دفعۀ سوم');
    expect(store.isStem('dafeye')).toBe(stem);
  });

  it('does not apply a learned article to a hyphenated Ezafe', () => {
    const { store } = make();
    store.learn('kucheye', 'کوچه یه', { prev: 'tu', next: 'gorbe' });
    expect(pinglishToPersian('tu kuche-ye gorbe', { lookup: store.lookup })).toBe('تو کوچه‌ی گربه');
  });

  it('keeps an Ezafe chosen over the computed article with its following word', () => {
    const { store } = make();
    for (const next of ['ketab', 'film']) store.learn('shomaye', 'شمای', { prev: 'be', next, base: 'شما یه' });
    expect(store.lookup('shomaye', 'be', 'film')).toBe('شمای');
    expect(store.lookup('shomaye', 'be', 'nafar')).toBeUndefined();
  });

  it('invalidates cached stems and persists the new entries when importing in replace mode', () => {
    const { kv, store } = make();
    store.learn('tarah', 'طراح', { stem: true });
    expect(store.stems().get('tarah')).toBe('طراح');
    const version = store.getVersion();

    expect(store.importJSON('{"ali":"علي"}', 'replace')).toBe(1);
    expect(store.stems().size).toBe(0);
    expect(store.getVersion()).toBe(version + 1);
    const reopened = new CorrectionsStore(kv);
    expect(reopened.lookup('ali')).toBe('علی');
    expect(reopened.lookup('tarah')).toBeUndefined();
  });

  it('persists a learned correction across restart', () => {
    const { kv, store } = make();
    store.learn('sorat', 'صورت');
    const reopened = new CorrectionsStore(kv);
    expect(reopened.lookup('sorat')).toBe('صورت');
  });

  it('normalizes Arabic characters on write', () => {
    const { store } = make();
    store.learn('ali', 'علي');
    expect(store.lookup('ali')).toBe('علی');
  });

  it('prefers context over the global entry', () => {
    const { store } = make();
    store.learn('dar', 'در');
    store.learn('dar', 'دار', { prev: 'man' });
    expect(store.lookup('dar', 'man')).toBe('دار');
    expect(store.lookup('dar', 'unbekannt')).toBe('در'); // Global entry remains.
  });

  describe('Following-word context (#21)', () => {
    it('learns following-word context and checks previous, following and global entries in order', () => {
      const { store } = make();
      store.learn('bade', 'باد', { next: 'saba' });
      expect(store.lookup('bade', undefined, 'saba')).toBe('باد');
      expect(store.lookup('bade', undefined, 'nahar')).toBeUndefined();
      store.learn('bade', 'بد', { prev: 'kare' });
      expect(store.lookup('bade', 'kare', 'saba')).toBe('بد');
    });

    it('keeps a correction scoped to its sentence context', () => {
      const { store } = make();
      store.learn('bade', 'باد', { prev: 'dar', next: 'saba' });
      expect(store.lookup('bade')).toBeUndefined();
      expect(store.lookup('bade', 'dar')).toBe('باد');
      expect(store.lookup('bade', undefined, 'saba')).toBe('باد');
    });

    it('promotes a reading seen in another context to a global correction', () => {
      const { store } = make();
      store.learn('sara', 'سارا', { next: 'amad' });
      store.learn('sara', 'سارا', { prev: 'ba' });
      expect(store.lookup('sara')).toBe('سارا');
    });

    it('preserves a different global entry', () => {
      const { store } = make();
      store.learn('dar', 'در');
      store.learn('dar', 'دار', { next: 'miad' });
      expect(store.lookup('dar')).toBe('در');
      expect(store.lookup('dar', undefined, 'miad')).toBe('دار');
    });

    it('removes following-word context when restoring the computed value', () => {
      const { store } = make();
      store.learn('bade', 'باد', { next: 'nahar' });
      store.learn('bade', 'بعد', { next: 'nahar', base: 'بعد' });
      expect(store.size).toBe(0);
    });

    it('supports restart, removal and export/import', () => {
      const { kv, store } = make();
      store.learn('bade', 'باد', { next: 'saba' });
      expect(new CorrectionsStore(kv).lookup('bade', undefined, 'saba')).toBe('باد');
      const other = make().store;
      expect(other.importJSON(store.exportJSON())).toBe(1);
      expect(other.list()[0]).toMatchObject({ key: 'bade', next: 'saba', value: 'باد' });
      other.remove(entryId('bade', undefined, 'saba'));
      expect(other.size).toBe(0);
    });

    it('keeps a global stem when learning a contextual correction', () => {
      const { store } = make();
      store.learn('tarah', 'طراح', { stem: true });
      store.learn('tarah', 'طرح', { next: 'jadid', base: 'طراح' });
      expect(store.lookup('tarah')).toBe('طراح');
      expect(store.stems().get('tarah')).toBe('طراح');
      expect(store.lookup('tarah', undefined, 'jadid')).toBe('طرح');
    });

    it('keeps a pair with a different previous word contextual', () => {
      const { store } = make();
      store.learn('paye', 'پای', { prev: 'in', next: 'man' });
      store.learn('paye', 'پای', { prev: 'hamin', next: 'man' });
      expect(store.lookup('paye')).toBeUndefined();
      expect(store.lookup('paye', undefined, 'miz')).toBeUndefined();
      // A different following word promotes it to a global entry.
      store.learn('paye', 'پای', { next: 'to' });
      expect(store.lookup('paye')).toBe('پای');
    });

    it('prefers two-sided context over one-sided context', () => {
      const { store } = make();
      store.learn('paye', 'پای', { prev: 'yek', next: 'man' });
      store.learn('paye', 'پایه', { prev: 'yek', next: 'miz' });
      expect(store.lookup('paye', 'yek', 'man')).toBe('پای');
      expect(store.lookup('paye', 'yek', 'miz')).toBe('پایه');
      expect(store.list().find((e) => e.prev === 'yek' && e.next === 'man')).toBeTruthy();
    });

    it('still reads older entries without a following word', () => {
      const kv = memoryKV({
        [CORRECTIONS_STORAGE_KEY]: JSON.stringify({
          version: 1,
          entries: [
            { key: 'dar', value: 'در', updatedAt: 1, hits: 1 },
            { key: 'dar', prev: 'man', value: 'دار', updatedAt: 1, hits: 1 },
          ],
        }),
      });
      const store = new CorrectionsStore(kv);
      expect(store.lookup('dar', 'man')).toBe('دار');
      expect(store.lookup('dar', 'to', 'miad')).toBe('در');
    });
  });

  it('removes a correction when the computed value is restored', () => {
    const { store } = make();
    store.learn('sorat', 'صورت', { prev: 'in' });
    store.learn('sorat', 'سرت', { prev: 'in', base: 'سرت' });
    expect(store.lookup('sorat', 'in')).toBeUndefined();
    expect(store.size).toBe(0);
  });

  it('ignores empty values', () => {
    const { store } = make();
    store.learn('x', '   ');
    expect(store.size).toBe(0);
  });

  it('remove / removeKey / clear', () => {
    const { store } = make();
    store.learn('a', 'آ');
    store.learn('a', 'آ', { prev: 'p' });
    store.learn('b', 'ب');
    store.remove(entryId('a', 'p'));
    expect(store.lookup('a', 'p')).toBe('آ'); // Global entry remains.
    store.removeKey('a');
    expect(store.lookup('a')).toBeUndefined();
    store.clear();
    expect(store.size).toBe(0);
  });

  it('round-trips exports, merges newer entries and accepts plain objects', () => {
    const { store } = make();
    store.learn('sorat', 'صورت');
    store.learn('dar', 'دار', { prev: 'man' });
    const json = store.exportJSON();

    const other = make().store;
    expect(other.importJSON(json)).toBe(2); // Contextual correction without a global entry.
    expect(other.lookup('dar', 'man')).toBe('دار');

    expect(other.importJSON(JSON.stringify({ salam: 'سلامم' }))).toBe(1);
    expect(other.lookup('salam')).toBe('سلامم');
    expect(() => other.importJSON('[1,2]')).toThrow();
  });

  it('notifies subscribers and increments the version', () => {
    const { store } = make();
    const fn = vi.fn();
    const off = store.subscribe(fn);
    const v = store.getVersion();
    store.learn('k', 'ک');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(store.getVersion()).toBe(v + 1);
    off();
    store.learn('k', 'کا');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('backs up corrupt data and continues', () => {
    const kv = memoryKV({ [CORRECTIONS_STORAGE_KEY]: '{kaputt' });
    const store = new CorrectionsStore(kv, CORRECTIONS_STORAGE_KEY, () => 42);
    expect(store.size).toBe(0);
    expect(kv.getItem(`${CORRECTIONS_STORAGE_KEY}.corrupt-42`)).toBe('{kaputt');
  });
});

describe('Engine and store integration', () => {
  it('learns bade saba with باد while preserving بعد before nahar', () => {
    const { store } = make();
    const seg = convertText('bade saba').find((s) => s.kind === 'word')!;
    expect(seg.nextKey).toBe('saba');
    store.learn(seg.key!, 'باد', { prev: seg.prevKey, next: seg.nextKey, base: 'بد' });
    expect(pinglishToPersian('bade saba', { lookup: store.lookup })).toBe('باد صبا');
    expect(pinglishToPersian('dar bade saba', { lookup: store.lookup })).toBe('در باد صبا');
    expect(pinglishToPersian('bade nahar', { lookup: store.lookup })).toBe('بعد ناهار');
  });

  it('includes Persian neighbors in the learning context', () => {
    const { store } = make();
    const seg = convertText('paye من').find((s) => s.kind === 'word')!;
    expect(seg.nextKey).toBe('من');
    store.learn(seg.key!, 'پای', { prev: seg.prevKey, next: seg.nextKey, base: seg.base });
    expect(store.lookup('paye')).toBeUndefined();
    expect(pinglishToPersian('paye من', { lookup: store.lookup })).toBe('پای من');
    expect(pinglishToPersian('paye miz shekast', { lookup: store.lookup })).toBe('پایه میز شکست');
    expect(convertText('من paye').find((s) => s.kind === 'word')!.prevKey).toBe('من');
  });

  it('learns پای before man while retaining پایه before miz', () => {
    const { store } = make();
    const seg = convertText('paye man').find((s) => s.kind === 'word')!;
    store.learn(seg.key!, 'پای', { prev: seg.prevKey, next: seg.nextKey, base: seg.base });
    expect(pinglishToPersian('paye man', { lookup: store.lookup })).toBe('پای من');
    expect(pinglishToPersian('paye miz shekast', { lookup: store.lookup })).toBe('پایه میز شکست');
  });

  it('reapplies corrections to equivalent inputs', () => {
    const { store } = make();
    const seg = convertText('mirawam').find((s) => s.kind === 'word')!;
    store.learn(seg.key!, 'میروم', { base: seg.base });
    for (const input of ['mirawam', 'mi rawam', 'mi-rawam', 'miravam']) {
      expect(pinglishToPersian(input, { lookup: store.lookup })).toBe('میروم');
    }
  });

  describe('Word stems', () => {
    it('defaults to off and can be toggled', () => {
      const { store } = make();
      store.learn('tarah', 'طراح');
      expect(store.isStem('tarah')).toBe(false);
      expect(store.stems().size).toBe(0);
      store.setStem('tarah', true);
      expect(store.stems().get('tarah')).toBe('طراح');
      expect(pinglishToPersian('tarahi', { lookup: store.lookup, stems: store.stems() })).toBe('طراحی');
      store.setStem('tarah', false);
      expect(store.stems().size).toBe(0);
      expect(store.lookup('tarah')).toBe('طراح'); // The correction remains.
    });

    it('creates a missing entry when enabled', () => {
      const { store } = make();
      store.setStem('tarah', true, 'طراح');
      expect(store.lookup('tarah')).toBe('طراح');
      expect(store.isStem('tarah')).toBe(true);
    });

    it('preserves the stem flag on repeated learning and when restoring the computed value', () => {
      const { store } = make();
      store.learn('tarah', 'طراح', { base: 'طراح', stem: true });
      expect(store.isStem('tarah')).toBe(true);
      store.learn('tarah', 'طرّاح');
      expect(store.stems().get('tarah')).toBe('طرّاح');
    });

    it('persists the flag on global entries across restart and export/import', () => {
      const { kv, store } = make();
      store.learn('tarah', 'طراح', { prev: 'man', stem: true });
      const ctx = store.list().find((e) => e.prev === 'man');
      expect(ctx?.stem).toBeUndefined();
      expect(new CorrectionsStore(kv).isStem('tarah')).toBe(true);
      const other = make().store;
      other.importJSON(store.exportJSON());
      expect(other.stems().get('tarah')).toBe('طراح');
    });
  });
});

describe('Word parts', () => {
  it('keeps a word start when the word itself is written apart', () => {
    const { store } = make();
    store.learn('ketabkhane', 'کتابخانه', { stem: true });
    store.learn('ketabkhane', 'کتاب خانه', { prev: 'in' });
    expect(store.lookup('ketabkhane', 'in')).toBe('کتاب خانه');
    expect(store.stems().get('ketabkhane')).toBe('کتابخانه');
    store.learn('ketabkhane', 'کتاب خانه');
    expect(store.stems().size).toBe(0);
  });

  it('stores positions, join and exceptions across restart and export', () => {
    const { kv, store } = make();
    store.setPart('tarah', 'طراح', { start: true, middle: true, end: true, join: 'zwnj', except: ['tarahi', 'tarahi'] });
    const expected = { fa: 'طراح', start: true, middle: true, end: true, join: 'zwnj', except: new Set(['tarahi']) };
    expect(store.parts().get('tarah')).toEqual(expected);
    expect(store.stems().get('tarah')).toBe('طراح');
    expect(new CorrectionsStore(kv).parts().get('tarah')).toEqual(expected);
    const other = make().store;
    other.importJSON(store.exportJSON());
    expect(other.parts().get('tarah')).toEqual(expected);
  });

  it('keeps the settings when the spelling is corrected and drops them without a position', () => {
    const { store } = make();
    store.setPart('tarah', 'طراح', { end: true, join: 'space' });
    store.learn('tarah', 'طرّاح');
    expect(store.parts().get('tarah')).toMatchObject({ fa: 'طرّاح', end: true, join: 'space' });
    store.setPart('tarah', 'طراح', {});
    expect(store.parts().size).toBe(0);
    expect(store.lookup('tarah')).toBe('طراح');
  });

  it('rejects short middle and end parts and invalid imported settings', () => {
    const { store } = make();
    store.setPart('dar', 'دار', { start: true, middle: true, end: true });
    expect(store.parts().get('dar')).toMatchObject({ start: true, middle: false, end: true });
    store.importJSON(JSON.stringify({ entries: [
      { key: 'pur', value: 'پور', end: true, join: 'x', except: [1, 'a'] },
      { key: 'pur', value: 'پور', prev: 'a', end: true },
    ] }));
    expect(store.parts().get('pur')).toEqual({ fa: 'پور', start: false, middle: false, end: true, except: new Set(['a']) });
    expect(store.list().find((e) => e.prev)?.end).toBeUndefined();
  });

  it('keeps end and middle parts when the word itself returns to its computed value', () => {
    const { store } = make();
    store.setPart('tarah', 'طراح', { end: true });
    store.learn('tarah', 'طرح', { prev: 'in', base: 'طرح' });
    expect(store.parts().has('tarah')).toBe(true);
    expect(store.lookup('tarah', 'in')).toBeUndefined();
    store.setStem('tarah', true, 'طرح');
    expect(store.stems().get('tarah')).toBe('طرح');
    store.setPart('tarah', 'طراح', { end: true });
    store.learn('tarah', 'طراح');
    expect(store.lookup('tarah')).toBe('طراح');
    expect(store.parts().get('tarah')).toMatchObject({ fa: 'طراح', end: true });
  });
});

describe('Scope of a correction', () => {
  const ctx = { prev: 'in', next: 'ast' };
  it('applies only with the same neighbours', () => {
    const { store } = make();
    store.learn('tarah', 'طراح');
    store.setScope('tarah', 'طراح', 'here', ctx);
    expect(store.lookup('tarah', 'in', 'ast')).toBe('طراح');
    expect(store.lookup('tarah', 'in', 'bud')).toBeUndefined();
    expect(store.lookup('tarah')).toBeUndefined();
  });

  it('keeps a word part when the word itself is limited to one context', () => {
    const { store } = make();
    store.setPart('tarah', 'طراح', { start: true, end: true });
    store.setScope('tarah', 'طراح', 'here', ctx);
    expect(store.parts().get('tarah')).toMatchObject({ fa: 'طراح', start: false, end: true });
    expect(store.lookup('tarah')).toBeUndefined();
    expect(store.lookup('tarah', 'in', 'ast')).toBe('طراح');
  });

  it('keeps a different general correction', () => {
    const { store } = make();
    store.learn('tarah', 'طراح');
    store.setScope('tarah', 'ترح', 'here', ctx);
    expect(store.lookup('tarah', 'in', 'ast')).toBe('ترح');
    expect(store.lookup('tarah', 'yek')).toBe('طراح');
  });

  it('switches between always and word part', () => {
    const { store } = make();
    store.learn('tarah', 'طراح', ctx);
    store.setScope('tarah', 'طراح', 'part', ctx, { start: true, end: true, except: ['hamtarah'] });
    expect(store.list()).toHaveLength(1);
    expect(store.parts().get('tarah')).toMatchObject({ start: true, end: true, except: new Set(['hamtarah']) });
    store.setScope('tarah', 'طراح', 'always', ctx);
    expect(store.parts().size).toBe(0);
    expect(store.lookup('tarah', 'an')).toBe('طراح');
  });
});
