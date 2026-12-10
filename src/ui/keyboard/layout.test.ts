import { describe, expect, it, vi } from 'vitest';
import { BASE_LAYER, handlePhysicalKey, physicalToPersian, SHIFT_LAYER, ZWNJ } from './layout';

const ev = (code: string, key: string, mods: Partial<Record<'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey', boolean>> = {}) => ({
  code,
  key,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
  preventDefault: vi.fn(),
});

describe('Tastaturlayout', () => {
  it('bildet die physische Tastatur auf „Persisch Standard“ ab', () => {
    const word = ['KeyX', 'KeyV', 'KeyH', 'KeyP', 'KeyD'].map((code) => physicalToPersian({ code, shiftKey: false })).join('');
    expect(word).toBe('طراحی');
    expect(physicalToPersian({ code: 'KeyH', shiftKey: true })).toBe('آ');
    expect(physicalToPersian({ code: 'KeyC', shiftKey: true })).toBe('ژ');
    expect(physicalToPersian({ code: 'Slash', shiftKey: true })).toBe('؟');
    expect(physicalToPersian({ code: 'Digit5', shiftKey: false })).toBe('۵');
    expect(physicalToPersian({ code: 'Period', shiftKey: false })).toBe('.');
    expect(physicalToPersian({ code: 'F5', shiftKey: false })).toBeNull();
  });

  it('jede Taste ist pro Ebene eindeutig', () => {
    for (const layer of [BASE_LAYER, SHIFT_LAYER]) {
      const chars = layer.flat().map((k) => k.ch);
      expect(new Set(chars).size).toBe(chars.length);
    }
  });
});

describe('handlePhysicalKey', () => {
  it('fügt das persische Zeichen ein und lässt die Taste aufleuchten', () => {
    const insert = vi.fn();
    const pulse = vi.fn();
    const e = ev('KeyQ', 'q');
    expect(handlePhysicalKey(e, { insert, pulse })).toBe(true);
    expect(insert).toHaveBeenCalledWith('ض');
    expect(pulse).toHaveBeenCalledWith('ض');
    expect(e.preventDefault).toHaveBeenCalled();
  });

  it('Umschalt+Leertaste ergibt نیم‌فاصله, normale Leertaste bleibt beim Feld', () => {
    const insert = vi.fn();
    expect(handlePhysicalKey(ev('Space', ' ', { shiftKey: true }), { insert })).toBe(true);
    expect(insert).toHaveBeenCalledWith(ZWNJ);
    const plain = ev('Space', ' ');
    expect(handlePhysicalKey(plain, { insert })).toBe(false);
    expect(plain.preventDefault).not.toHaveBeenCalled();
  });

  it('lässt Tastenkürzel, Steuertasten und ein aktives persisches Systemlayout in Ruhe', () => {
    const insert = vi.fn();
    expect(handlePhysicalKey(ev('KeyC', 'c', { ctrlKey: true }), { insert })).toBe(false);
    expect(handlePhysicalKey(ev('KeyM', 'm', { altKey: true }), { insert })).toBe(false);
    expect(handlePhysicalKey(ev('Backspace', 'Backspace'), { insert })).toBe(false);
    expect(handlePhysicalKey(ev('ArrowLeft', 'ArrowLeft'), { insert })).toBe(false);
    expect(handlePhysicalKey(ev('KeyQ', 'ض'), { insert })).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });
});
