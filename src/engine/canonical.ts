/**
 * Normalize Pinglish spellings to canonical keys.
 *
 * The engine uses the key for lexicon lookup, morphology and learned corrections.
 * Equivalent spellings share a key
 * (w/v, oo/ou/u, ee/i, q/gh and x/kh). Keep "a" and "aa" distinct because they
 * can distinguish Persian words, such as در and دار.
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
  // Most lookups already use plain Latin keys. A conservative check also
  // sends separators and accents through the full ordered rewrite below.
  if (!/[^a-z']|ph|[cxqw]|oo|ou|ee|[aeiou]i[aeiou]|eh$/.test(s)) return s;
  s = s.replace(/[âāáàäêéèëîīíïôóòöûūúü]/g, (c) => ACCENTS[c] ?? c);
  s = s.replace(/[’‘`´ʼ]/g, "'");
  s = s.replace(/[^a-z']/g, ''); // strip separators such as spaces, hyphens and underscores
  s = s
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/x/g, 'kh')
    .replace(/q/g, 'gh')
    .replace(/w/g, 'v')
    .replace(/c(?!h)/g, 'k');
  s = s.replace(/oo|ou/g, 'u').replace(/ee/g, 'i');
  // i between vowels represents a glide: migu-i-am → miguyam
  s = s.replace(/([aeiou])i(?=[aeiou])/g, '$1y');
  s = s.replace(/eh$/, 'e');
  return s;
}

/** Canonical key for multi-part input ("mi rawam", "rafteh ast"). */
export function canonicalParts(parts: string[]): string {
  return parts.map(canonical).join('');
}

export const VOWELS = new Set(['a', 'aa', 'e', 'i', 'o', 'u']);

export function endsWithE(c: string): boolean {
  return c.length > 1 && c.endsWith('e');
}
