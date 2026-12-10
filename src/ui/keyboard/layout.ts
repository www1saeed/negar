/**
 * Persisches Tastaturlayout (angelehnt an ISIRI 9147 / „Persisch Standard“).
 * Reine Daten + Abbildung physischer Tasten – ohne React, frei wiederverwendbar.
 */

export const ZWNJ = '‌';

export interface KeyDef {
  /** eingefügtes Zeichen (zugleich Kennung für das Aufleuchten) */
  ch: string;
  /** Beschriftung (Standard: ch) */
  label?: string;
  /** kleiner Lauthinweis in Pinglish */
  hint?: string;
  /** physische Taste (KeyboardEvent.code) */
  code?: string;
}

const k = (ch: string, hint?: string, code?: string): KeyDef => ({ ch, hint, code });
/** Diakritikum auf gepunktetem Kreis darstellen */
const mark = (ch: string, hint?: string): KeyDef => ({ ch, label: '◌' + ch, hint });

/** Buchstabenebene: drei Reihen wie auf einer echten persischen Tastatur. */
export const BASE_LAYER: KeyDef[][] = [
  [
    k('ض', 'z', 'KeyQ'), k('ص', 's', 'KeyW'), k('ث', 's', 'KeyE'), k('ق', 'gh', 'KeyR'),
    k('ف', 'f', 'KeyT'), k('غ', 'gh', 'KeyY'), k('ع', "'", 'KeyU'), k('ه', 'h', 'KeyI'),
    k('خ', 'kh', 'KeyO'), k('ح', 'h', 'KeyP'), k('ج', 'j', 'BracketLeft'), k('چ', 'ch', 'BracketRight'),
  ],
  [
    k('ش', 'sh', 'KeyA'), k('س', 's', 'KeyS'), k('ی', 'i', 'KeyD'), k('ب', 'b', 'KeyF'),
    k('ل', 'l', 'KeyG'), k('ا', 'a', 'KeyH'), k('ت', 't', 'KeyJ'), k('ن', 'n', 'KeyK'),
    k('م', 'm', 'KeyL'), k('ک', 'k', 'Semicolon'), k('گ', 'g', 'Quote'),
  ],
  [
    k('ظ', 'z', 'KeyZ'), k('ط', 't', 'KeyX'), k('ز', 'z', 'KeyC'), k('ر', 'r', 'KeyV'),
    k('ذ', 'z', 'KeyB'), k('د', 'd', 'KeyN'), k('پ', 'p', 'KeyM'), k('و', 'v/u', 'Comma'),
    k('ژ', 'zh', 'Backslash'),
  ],
];

/** Zweite Ebene: Ziffern, Vokalzeichen, Hamza-Formen, Satzzeichen. */
export const SHIFT_LAYER: KeyDef[][] = [
  [
    k('۱', '1', 'Digit1'), k('۲', '2', 'Digit2'), k('۳', '3', 'Digit3'), k('۴', '4', 'Digit4'),
    k('۵', '5', 'Digit5'), k('۶', '6', 'Digit6'), k('۷', '7', 'Digit7'), k('۸', '8', 'Digit8'),
    k('۹', '9', 'Digit9'), k('۰', '0', 'Digit0'), k('ـ', '—'), mark('ٔ', 'hamze'),
  ],
  [
    mark('َ', 'a'), mark('ُ', 'o'), mark('ِ', 'e'), mark('ّ', 'tashdid'), mark('ْ', 'sokun'),
    mark('ً', 'an'), mark('ٌ', 'on'), mark('ٍ', 'en'), mark('ٰ'), k('«'), k('»'),
  ],
  [k('أ'), k('إ'), k('ؤ'), k('ئ'), k('ٱ'), k('.'), k('،'), k('؛'), k('؟')],
];

/** Unterste Reihe neben Leertaste und نیم‌فاصله (immer sichtbar). */
export const EXTRA_LEFT: KeyDef[] = [k('آ', 'aa'), k('ء', "'")];
export const EXTRA_RIGHT: KeyDef[] = [k('ئ', "'"), k('ؤ', "'")];

/** Physische Tasten ohne Umschalt (zusätzlich zu den Codes im Layout). */
const PLAIN_CODES: Record<string, string> = { Period: '.', Slash: '/' };
/** Physische Tasten mit Umschalt (wie Windows „Persisch Standard“). */
const SHIFT_CODES: Record<string, string> = {
  KeyH: 'آ', KeyC: 'ژ', KeyM: 'ء', KeyV: 'ئ', Comma: '،', Semicolon: '؛', Slash: '؟',
  Digit9: ')', Digit0: '(',
};

const CODE_MAP = new Map<string, string>(Object.entries(PLAIN_CODES));
for (const row of [...BASE_LAYER, ...SHIFT_LAYER]) for (const key of row) if (key.code) CODE_MAP.set(key.code, key.ch);

const PERSIAN_CHAR = /[؀-ۿ‌]/;

/** Persisches Zeichen für eine physische Taste (unabhängig vom eingestellten Systemlayout). */
export function physicalToPersian(e: { code: string; shiftKey: boolean }): string | null {
  return (e.shiftKey && SHIFT_CODES[e.code]) || CODE_MAP.get(e.code) || null;
}

export interface PhysicalKeyHandlers {
  /** Zeichen an der Schreibmarke einfügen */
  insert: (ch: string) => void;
  /** Taste auf der Bildschirmtastatur kurz aufleuchten lassen */
  pulse?: (id: string) => void;
}

/**
 * Bildet physische Tastendrücke auf das persische Layout ab. Ruft `preventDefault`
 * nur für selbst eingefügte Zeichen; alles andere (Pfeiltasten, Backspace, Enter,
 * Kürzel mit Strg/Alt) bleibt beim Feld. Gibt zurück, ob das Ereignis behandelt wurde.
 */
export function handlePhysicalKey(
  e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey' | 'preventDefault'>,
  { insert, pulse }: PhysicalKeyHandlers,
): boolean {
  if (e.ctrlKey || e.altKey || e.metaKey) return false;
  if (e.code === 'Space') {
    if (!e.shiftKey) {
      pulse?.('space');
      return false;
    }
    e.preventDefault(); // Umschalt+Leertaste → نیم‌فاصله
    insert(ZWNJ);
    pulse?.('zwnj');
    return true;
  }
  if (e.key === 'Backspace') {
    pulse?.('bksp');
    return false;
  }
  if (e.key.length === 1 && PERSIAN_CHAR.test(e.key)) {
    pulse?.(e.key); // persisches Systemlayout aktiv: Zeichen kommt direkt an
    return false;
  }
  const ch = physicalToPersian(e);
  if (!ch) return false;
  e.preventDefault();
  insert(ch);
  pulse?.(ch);
  return true;
}
