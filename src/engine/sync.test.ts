import { describe, expect, it } from 'vitest';
import { convertText, segmentsToText, type Segment } from './engine';
import { applyOutputEdit, realignOverrides, segmentAt, type Overrides } from './sync';
import { ZWNJ } from './orthography';

/** Ohne Wörterbuch: die Tests brauchen Wörter, die die Regel-Engine falsch schreibt (sorat → سرت). */
function setup(input: string, lookup?: (k: string, p?: string) => string | undefined) {
  const segs = convertText(input, { lookup, dictionary: null });
  return { segs, ov: [] as Overrides, text: segmentsToText(segs) };
}

/** Simuliert eine Eingabe im Ausgabefeld und prüft, dass das Rendern exakt den Text ergibt. */
function edit(segs: Segment[], ov: Overrides, oldText: string, newText: string, caret?: number) {
  const res = applyOutputEdit(segs, ov, oldText, newText, caret);
  expect(segmentsToText(segs, res.overrides)).toBe(newText);
  return res;
}

describe('applyOutputEdit', () => {
  it('Ersetzen eines ganzen Worts → Override + Lern-Ereignis mit Schlüssel & Kontext', () => {
    const { segs, ov, text } = setup('sorat man');
    expect(text).toBe('سرت من');
    const next = 'صورت من';
    const res = edit(segs, ov, text, next, 4);
    expect(res.learn).toEqual([{ key: 'sorat', prevKey: undefined, nextKey: 'man', value: 'صورت', base: 'سرت' }]);
    expect(res.overrides[0]).toBe('صورت');
  });

  it('Buchstabe in der Wortmitte einfügen/löschen', () => {
    const { segs, ov, text } = setup('salam dust');
    // "سلام دوست" → "سلام دست" (و löschen)
    const next = text.replace('دوست', 'دست');
    const res = edit(segs, ov, text, next, 6);
    expect(res.learn[0]).toMatchObject({ key: 'dust', value: 'دست', prevKey: 'salam' });
  });

  it('Tippen am Wortende hängt an das Wort an (nicht an das Leerzeichen)', () => {
    const { segs, ov, text } = setup('man to');
    const next = text + 'ی';
    const res = edit(segs, ov, text, next, next.length);
    const wordIdx = segs.findIndex((s) => s.src === 'to');
    expect(res.overrides[wordIdx]).toBe('توی');
    expect(res.learn[0].key).toBe('to');
  });

  it('Text hinter allen Segmenten landet im Sentinel, ohne zu lernen', () => {
    const { segs, ov, text } = setup('salam');
    const next = text + ' دوست';
    const res = edit(segs, ov, text, next, next.length);
    expect(res.overrides[segs.length - 1]).toBe(' دوست');
    expect(res.learn).toEqual([]);
  });

  it('Editieren in leerer Ausgabe funktioniert', () => {
    const { segs, ov, text } = setup('');
    const res = edit(segs, ov, text, 'سلام', 4);
    expect(res.overrides[0]).toBe('سلام');
  });

  it('Änderung über mehrere Wörter mit gleicher Struktur wird pro Wort verteilt', () => {
    const { segs, ov, text } = setup('sorat sabr');
    const next = 'صورت صبور';
    const res = edit(segs, ov, text, next);
    expect(res.learn.map((l) => l.value)).toEqual(['صورت', 'صبور']);
  });

  it('Wort löschen erzeugt leeren Override, aber keine Lern-Ereignisse', () => {
    const { segs, ov, text } = setup('man to');
    const next = 'من ';
    const res = edit(segs, ov, text, next, 3);
    expect(res.learn).toEqual([]);
  });

  it('Rücksetzen auf den Auto-Wert entfernt den Override', () => {
    const { segs, text } = setup('man');
    const res1 = edit(segs, [], text, 'منن', 3);
    const res2 = edit(segs, res1.overrides, 'منن', 'من', 2);
    expect(res2.overrides[0]).toBeUndefined();
  });

  it('ZWNJ-Eingabe (Shift+Space) bleibt erhalten', () => {
    const { segs, ov, text } = setup('mirawam');
    const next = text.replace(ZWNJ, '') ; // Nutzer entfernt die ZWNJ
    const res = edit(segs, ov, text, next, 2);
    expect(res.learn[0]).toMatchObject({ key: 'miravam', value: 'میروم' });
  });
});

describe('realignOverrides', () => {
  it('behält Overrides unveränderter Wörter, wenn weiter getippt wird', () => {
    const a = setup('sorat man');
    const r = applyOutputEdit(a.segs, a.ov, a.text, 'صورت من', 4);
    const b = convertText('sorat man khube');
    const ov = realignOverrides(a.segs, r.overrides, b);
    expect(segmentsToText(b, ov).startsWith('صورت من')).toBe(true);
  });

  it('verwirft Overrides, wenn sich das Quellwort ändert', () => {
    const a = setup('sorat');
    const r = applyOutputEdit(a.segs, a.ov, a.text, 'صورت', 4);
    const b = convertText('sorati');
    const ov = realignOverrides(a.segs, r.overrides, b);
    expect(ov.every((v) => v === undefined)).toBe(true);
  });

  it('Overrides, die dem neuen Auto-Wert (gelernt) entsprechen, entfallen', () => {
    const a = setup('sorat');
    const r = applyOutputEdit(a.segs, a.ov, a.text, 'صورت', 4);
    const b = convertText('sorat', { lookup: (k) => (k === 'sorat' ? 'صورت' : undefined) });
    expect(realignOverrides(a.segs, r.overrides, b)[0]).toBeUndefined();
  });
});

describe('segmentAt', () => {
  it('findet das Wort unter dem Cursor (auch direkt dahinter)', () => {
    const { segs } = setup('man to');
    expect(segs[segmentAt(segs, [], 1)].src).toBe('man');
    expect(segs[segmentAt(segs, [], 2)].src).toBe('man');
    expect(segs[segmentAt(segs, [], 4)].src).toBe('to');
  });
});
