/**
 * Normalisierung von Pinglish-Schreibweisen zu einem kanonischen Schlüssel.
 *
 * Der Schlüssel dient (a) dem Lexikon-/Morphologie-Abgleich und (b) als Key für
 * gelernte Korrekturen. Er vereinheitlicht nur *gleichwertige* Varianten
 * (w/v, oo/ou/u, ee/i, q/gh, x/kh, …) – "a" vs. "aa" bleibt bewusst erhalten,
 * weil das im Persischen oft unterschiedliche Wörter sind (در / دار).
 */

const ACCENTS: Record<string, string> = {
  'â': 'aa', 'ā': 'aa', 'á': 'aa', 'à': 'a', 'ä': 'a',
  'ê': 'e', 'é': 'e', 'è': 'e', 'ë': 'e',
  'î': 'i', 'ī': 'i', 'í': 'i', 'ï': 'i',
  'ô': 'o', 'ó': 'o', 'ò': 'o', 'ö': 'o',
  'û': 'u', 'ū': 'u', 'ú': 'u', 'ü': 'u',
};

export function canonical(raw: string): string {
  let s = raw.toLowerCase();
  s = s.replace(/[âāáàäêéèëîīíïôóòöûūúü]/g, (c) => ACCENTS[c] ?? c);
  s = s.replace(/[’‘`´ʼ]/g, "'");
  s = s.replace(/[^a-z']/g, ''); // Trennzeichen (Leerzeichen, -, _) entfernen
  s = s
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/x/g, 'kh')
    .replace(/q/g, 'gh')
    .replace(/w/g, 'v')
    .replace(/c(?!h)/g, 'k');
  s = s.replace(/oo|ou/g, 'u').replace(/ee/g, 'i');
  // intervokalisches i ist ein Gleitlaut: migu-i-am → miguyam
  s = s.replace(/([aeiou])i(?=[aeiou])/g, '$1y');
  s = s.replace(/eh$/, 'e');
  return s;
}

/** Kanonischer Schlüssel für mehrteilige Eingaben ("mi rawam", "rafteh ast"). */
export function canonicalParts(parts: string[]): string {
  return parts.map(canonical).join('');
}

export const VOWELS = new Set(['a', 'aa', 'e', 'i', 'o', 'u']);

export function endsWithE(c: string): boolean {
  return c.length > 1 && c.endsWith('e');
}
