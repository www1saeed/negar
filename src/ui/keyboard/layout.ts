/**
 * Persian keyboard layout based on ISIRI 9147.
 * Layout data and physical key mappings shared by the app and extension.
 */

export const ZWNJ = '‌';

export interface KeyDef {
  /** Inserted character and visual key identifier. */
  ch: string;
  /** Key label. Defaults to ch. */
  label?: string;
  /** Small Pinglish phonetic hint. */
  hint?: string;
  /** Physical key, identified by KeyboardEvent.code. */
  code?: string;
}

const k = (ch: string, hint?: string, code?: string): KeyDef => ({ ch, hint, code });
/** Display a diacritic on a dotted circle. */
const mark = (ch: string, hint?: string): KeyDef => ({ ch, label: '◌' + ch, hint });

/** Three rows of letters arranged like a physical Persian keyboard. */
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

/** Second layer with digits, vowel marks, hamza forms and punctuation. */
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

/** Always-visible keys next to Space and ZWNJ. */
export const EXTRA_LEFT: KeyDef[] = [k('آ', 'aa'), k('ء', "'")];
export const EXTRA_RIGHT: KeyDef[] = [k('ئ', "'"), k('ؤ', "'")];

/** Additional unshifted physical keys. */
const PLAIN_CODES: Record<string, string> = { Period: '.', Slash: '/' };
/** Shifted keys in the standard Windows Persian layout. */
const SHIFT_CODES: Record<string, string> = {
  KeyH: 'آ', KeyC: 'ژ', KeyM: 'ء', KeyV: 'ئ', Comma: '،', Semicolon: '؛', Slash: '؟',
  Digit9: ')', Digit0: '(',
};

const CODE_MAP = new Map<string, string>(Object.entries(PLAIN_CODES));
for (const row of [...BASE_LAYER, ...SHIFT_LAYER]) for (const key of row) if (key.code) CODE_MAP.set(key.code, key.ch);

const PERSIAN_CHAR = /[؀-ۿ‌]/;

/** Persian character for a physical key, independent of the OS layout. */
export function physicalToPersian(e: { code: string; shiftKey: boolean }): string | null {
  return (e.shiftKey && SHIFT_CODES[e.code]) || CODE_MAP.get(e.code) || null;
}

export interface PhysicalKeyHandlers {
  /** Insert a character at the caret. */
  insert: (ch: string) => void;
  /** Briefly highlight the corresponding virtual key. */
  pulse?: (id: string) => void;
}

/**
 * Map keypresses to the Persian layout and prevent default when inserting text.
 * The field handles navigation, Backspace, Enter and Ctrl/Alt shortcuts.
 * Return true if the keypress was handled.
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
    e.preventDefault(); // Shift+Space inserts a ZWNJ.
    insert(ZWNJ);
    pulse?.('zwnj');
    return true;
  }
  if (e.key === 'Backspace') {
    pulse?.('bksp');
    return false;
  }
  if (e.key.length === 1 && PERSIAN_CHAR.test(e.key)) {
    pulse?.(e.key); // The OS already produced a Persian character.
    return false;
  }
  const ch = physicalToPersian(e);
  if (!ch) return false;
  e.preventDefault();
  insert(ch);
  pulse?.(ch);
  return true;
}
