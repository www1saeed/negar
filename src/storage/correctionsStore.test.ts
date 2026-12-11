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
    store.learn('dar', 'در');
    store.learn('dar', 'دار', { prev: 'man' });
    expect(store.lookup('dar', 'man')).toBe('دار');
    expect(store.lookup('dar', 'unbekannt')).toBe('در'); // global bleibt
  });

  describe('Kontext: Wort danach (#21)', () => {
    it('lernt nach dem folgenden Wort; Reihenfolge Wort davor → Wort danach → global', () => {
      const { store } = make();
      store.learn('bade', 'باد', { next: 'saba' });
      expect(store.lookup('bade', undefined, 'saba')).toBe('باد');
      expect(store.lookup('bade', undefined, 'nahar')).toBeUndefined();
      store.learn('bade', 'بد', { prev: 'kare' });
      expect(store.lookup('bade', 'kare', 'saba')).toBe('بد');
    });

    it('eine Korrektur im Satz gilt nicht global (bade saba → باد, bade nahar bleibt)', () => {
      const { store } = make();
      store.learn('bade', 'باد', { prev: 'dar', next: 'saba' });
      expect(store.lookup('bade')).toBeUndefined();
      expect(store.lookup('bade', 'dar')).toBe('باد');
      expect(store.lookup('bade', undefined, 'saba')).toBe('باد');
    });

    it('derselbe Wert in einem zweiten Kontext wird global', () => {
      const { store } = make();
      store.learn('sara', 'سارا', { next: 'amad' });
      store.learn('sara', 'سارا', { prev: 'ba' });
      expect(store.lookup('sara')).toBe('سارا');
    });

    it('überschreibt einen globalen Eintrag mit anderem Wert nicht', () => {
      const { store } = make();
      store.learn('dar', 'در');
      store.learn('dar', 'دار', { next: 'miad' });
      expect(store.lookup('dar')).toBe('در');
      expect(store.lookup('dar', undefined, 'miad')).toBe('دار');
    });

    it('Wert gleich Engine-Ergebnis entfernt auch den Kontext danach', () => {
      const { store } = make();
      store.learn('bade', 'باد', { next: 'nahar' });
      store.learn('bade', 'بعد', { next: 'nahar', base: 'بعد' });
      expect(store.size).toBe(0);
    });

    it('übersteht Neustart, remove und Export/Import', () => {
      const { kv, store } = make();
      store.learn('bade', 'باد', { next: 'saba' });
      expect(new CorrectionsStore(kv).lookup('bade', undefined, 'saba')).toBe('باد');
      const other = make().store;
      expect(other.importJSON(store.exportJSON())).toBe(1);
      expect(other.list()[0]).toMatchObject({ key: 'bade', next: 'saba', value: 'باد' });
      other.remove(entryId('bade', undefined, 'saba'));
      expect(other.size).toBe(0);
    });

    it('eine Kontextkorrektur ändert einen globalen Wortstamm nicht (Review)', () => {
      const { store } = make();
      store.learn('tarah', 'طراح', { stem: true });
      store.learn('tarah', 'طرح', { next: 'jadid', base: 'طراح' });
      expect(store.lookup('tarah')).toBe('طراح');
      expect(store.stems().get('tarah')).toBe('طراح');
      expect(store.lookup('tarah', undefined, 'jadid')).toBe('طرح');
    });

    it('dasselbe Wortpaar mit anderem Wort davor wird nicht global (Review)', () => {
      const { store } = make();
      store.learn('paye', 'پای', { prev: 'in', next: 'man' });
      store.learn('paye', 'پای', { prev: 'hamin', next: 'man' });
      expect(store.lookup('paye')).toBeUndefined();
      expect(store.lookup('paye', undefined, 'miz')).toBeUndefined();
      // ein wirklich anderes Vorkommen (anderer rechter Nachbar) macht ihn global
      store.learn('paye', 'پای', { next: 'to' });
      expect(store.lookup('paye')).toBe('پای');
    });

    it('beide Nachbarn haben Vorrang vor einseitigen Einträgen (Review)', () => {
      const { store } = make();
      store.learn('paye', 'پای', { prev: 'yek', next: 'man' });
      store.learn('paye', 'پایه', { prev: 'yek', next: 'miz' });
      expect(store.lookup('paye', 'yek', 'man')).toBe('پای');
      expect(store.lookup('paye', 'yek', 'miz')).toBe('پایه');
      expect(store.list().find((e) => e.prev === 'yek' && e.next === 'man')).toBeTruthy();
    });

    it('alte Einträge ohne next funktionieren weiter', () => {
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
    store.learn('a', 'آ');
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
    expect(other.importJSON(json)).toBe(2); // Kontext-Korrektur ohne globalen Eintrag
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
  it('Kontext danach: bade saba → باد gelernt, bade nahar bleibt بعد (#21)', () => {
    const { store } = make();
    const seg = convertText('bade saba').find((s) => s.kind === 'word')!;
    expect(seg.nextKey).toBe('saba');
    store.learn(seg.key!, 'باد', { prev: seg.prevKey, next: seg.nextKey, base: 'بد' });
    expect(pinglishToPersian('bade saba', { lookup: store.lookup })).toBe('باد صبا');
    expect(pinglishToPersian('dar bade saba', { lookup: store.lookup })).toBe('در باد صبا');
    expect(pinglishToPersian('bade nahar', { lookup: store.lookup })).toBe('بعد ناهار');
  });

  it('persisch geschriebene Nachbarn sind Lernkontext (Review)', () => {
    const { store } = make();
    const seg = convertText('paye من').find((s) => s.kind === 'word')!;
    expect(seg.nextKey).toBe('من');
    store.learn(seg.key!, 'پای', { prev: seg.prevKey, next: seg.nextKey, base: seg.base });
    expect(store.lookup('paye')).toBeUndefined();
    expect(pinglishToPersian('paye من', { lookup: store.lookup })).toBe('پای من');
    expect(pinglishToPersian('paye miz shekast', { lookup: store.lookup })).toBe('پایه میز شکست');
    expect(convertText('من paye').find((s) => s.kind === 'word')!.prevKey).toBe('من');
  });

  it('Kontext danach: paye man → پای من gelernt, paye miz bleibt پایه (#21)', () => {
    const { store } = make();
    const seg = convertText('paye man').find((s) => s.kind === 'word')!;
    store.learn(seg.key!, 'پای', { prev: seg.prevKey, next: seg.nextKey, base: seg.base });
    expect(pinglishToPersian('paye man', { lookup: store.lookup })).toBe('پای من');
    expect(pinglishToPersian('paye miz shekast', { lookup: store.lookup })).toBe('پایه میز شکست');
  });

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
