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
  it('lernt dauerhaft und überlebt einen Neustart', () => {
    const { kv, store } = make();
    store.learn('sorat', 'صورت');
    const reopened = new CorrectionsStore(kv);
    expect(reopened.lookup('sorat')).toBe('صورت');
  });

  it('normalisiert arabische Zeichen beim Speichern', () => {
    const { store } = make();
    store.learn('ali', 'علي');
    expect(store.lookup('ali')).toBe('علی');
  });

  it('Kontext hat Vorrang vor globalem Eintrag', () => {
    const { store } = make();
    store.learn('dar', 'دار', { prev: 'man' });
    store.learn('dar', 'در', { prev: 'khane' });
    expect(store.lookup('dar', 'man')).toBe('دار');
    expect(store.lookup('dar', 'khane')).toBe('در');
    expect(store.lookup('dar', 'unbekannt')).toBe('در'); // zuletzt global gelernt
  });

  it('Wert gleich Engine-Ergebnis entfernt die Korrektur', () => {
    const { store } = make();
    store.learn('sorat', 'صورت', { prev: 'in' });
    store.learn('sorat', 'سرت', { prev: 'in', base: 'سرت' });
    expect(store.lookup('sorat', 'in')).toBeUndefined();
    expect(store.size).toBe(0);
  });

  it('ignoriert leere Werte', () => {
    const { store } = make();
    store.learn('x', '   ');
    expect(store.size).toBe(0);
  });

  it('remove / removeKey / clear', () => {
    const { store } = make();
    store.learn('a', 'آ', { prev: 'p' });
    store.learn('b', 'ب');
    store.remove(entryId('a', 'p'));
    expect(store.lookup('a', 'p')).toBe('آ'); // global bleibt
    store.removeKey('a');
    expect(store.lookup('a')).toBeUndefined();
    store.clear();
    expect(store.size).toBe(0);
  });

  it('Export → Import (merge, neuere gewinnen) und einfaches Objektformat', () => {
    const { store } = make();
    store.learn('sorat', 'صورت');
    store.learn('dar', 'دار', { prev: 'man' });
    const json = store.exportJSON();

    const other = make().store;
    expect(other.importJSON(json)).toBe(3);
    expect(other.lookup('dar', 'man')).toBe('دار');

    expect(other.importJSON(JSON.stringify({ salam: 'سلامم' }))).toBe(1);
    expect(other.lookup('salam')).toBe('سلامم');
    expect(() => other.importJSON('[1,2]')).toThrow();
  });

  it('benachrichtigt Abonnenten und erhöht die Version', () => {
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

  it('defekte Daten führen nicht zum Absturz und werden gesichert', () => {
    const kv = memoryKV({ [CORRECTIONS_STORAGE_KEY]: '{kaputt' });
    const store = new CorrectionsStore(kv, CORRECTIONS_STORAGE_KEY, () => 42);
    expect(store.size).toBe(0);
    expect(kv.getItem(`${CORRECTIONS_STORAGE_KEY}.corrupt-42`)).toBe('{kaputt');
  });
});

describe('Integration Engine + Store', () => {
  it('Korrektur wird bei äquivalenter Eingabe wieder angewendet', () => {
    const { store } = make();
    const seg = convertText('mirawam').find((s) => s.kind === 'word')!;
    store.learn(seg.key!, 'میروم', { base: seg.base });
    for (const input of ['mirawam', 'mi rawam', 'mi-rawam', 'miravam']) {
      expect(pinglishToPersian(input, { lookup: store.lookup })).toBe('میروم');
    }
  });

  describe('Wortstämme', () => {
    it('ist standardmäßig aus und lässt sich ein- und ausschalten', () => {
      const { store } = make();
      store.learn('tarah', 'طراح');
      expect(store.isStem('tarah')).toBe(false);
      expect(store.stems().size).toBe(0);
      store.setStem('tarah', true);
      expect(store.stems().get('tarah')).toBe('طراح');
      expect(pinglishToPersian('tarahi', { lookup: store.lookup, stems: store.stems() })).toBe('طراحی');
      store.setStem('tarah', false);
      expect(store.stems().size).toBe(0);
      expect(store.lookup('tarah')).toBe('طراح'); // Korrektur selbst bleibt
    });

    it('legt beim Einschalten einen fehlenden Eintrag an', () => {
      const { store } = make();
      store.setStem('tarah', true, 'طراح');
      expect(store.lookup('tarah')).toBe('طراح');
      expect(store.isStem('tarah')).toBe(true);
    });

    it('bleibt erhalten, wenn der Wert dem Engine-Ergebnis entspricht oder neu gelernt wird', () => {
      const { store } = make();
      store.learn('tarah', 'طراح', { base: 'طراح', stem: true });
      expect(store.isStem('tarah')).toBe(true);
      store.learn('tarah', 'طرّاح');
      expect(store.stems().get('tarah')).toBe('طرّاح');
    });

    it('gilt nur für globale Einträge und übersteht Neustart und Export/Import', () => {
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
