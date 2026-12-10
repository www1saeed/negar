/** Persische Rechtschreib-Normalisierung (reine Funktionen, keine Abhängigkeiten). */

export const ZWNJ = '‌';

/** Buchstaben, die sich nicht mit dem folgenden Buchstaben verbinden. */
export const NON_JOINING = new Set(['ا', 'آ', 'أ', 'إ', 'د', 'ذ', 'ر', 'ز', 'ژ', 'و', 'ؤ', 'ة']);

const CHAR_MAP: Record<string, string> = {
  'ي': 'ی', // arabisches Yeh
  'ى': 'ی', // Alef Maqsura
  'ك': 'ک', // arabisches Kaf
  'ة': 'ه', // Teh Marbuta → He (im Persischen üblich)
  '٠': '۰', '١': '۱', '٢': '۲', '٣': '۳', '٤': '۴',
  '٥': '۵', '٦': '۶', '٧': '۷', '٨': '۸', '٩': '۹',
};

/**
 * Ersetzt arabische Zeichenvarianten 1:1 durch persische.
 * Länge bleibt gleich → Cursor-Positionen bleiben gültig.
 */
export function normalizeChars(text: string): string {
  return text.replace(/[يىكة٠-٩]/g, (c) => CHAR_MAP[c] ?? c);
}

/**
 * Räumt Halbleerzeichen auf: keine doppelten ZWNJ, keine ZWNJ neben Leerraum
 * oder am Wortrand, keine (überflüssige) ZWNJ nach nicht-verbindenden Buchstaben.
 */
export function cleanZwnj(text: string): string {
  let s = text.replace(/‌{2,}/g, ZWNJ);
  s = s.replace(/‌(?=\s|$)/g, '').replace(/(^|\s)‌/g, '$1');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === ZWNJ && i > 0 && NON_JOINING.has(s[i - 1])) continue;
    out += c;
  }
  return out;
}

/** Vollständige Normalisierung für gespeicherte/kopierte Texte. */
export function normalizePersian(text: string): string {
  return cleanZwnj(normalizeChars(text));
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toPersianDigits(num: string): string {
  return num
    .replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)])
    .replace(/(?<=[۰-۹])\.(?=[۰-۹])/g, '٫') // Dezimaltrennzeichen
    .replace(/(?<=[۰-۹]),(?=[۰-۹]{3})/g, '٬'); // Tausendertrennzeichen
}

export const PUNCT_MAP: Record<string, string> = {
  ',': '،',
  ';': '؛',
  '?': '؟',
  '%': '٪',
};

export function mapPunctuation(p: string): string {
  return PUNCT_MAP[p] ?? p;
}
