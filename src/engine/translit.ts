/**
 * Regelbasierte Transliteration (Fallback, wenn Lexikon & Morphologie nichts finden).
 *
 * Arbeitet auf dem kanonischen Schlüssel, zerlegt ihn in Laut-Einheiten und
 * wählt pro Einheit die persische Schreibung abhängig von der Position
 * (Wortanfang / Wortinneres / Wortende). Pro Einheit werden Alternativen
 * gesammelt (س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ, ا/آ, kurzes a mit/ohne ا),
 * daraus entstehen die Kandidaten für die Auswahlleiste.
 */

const DIGRAPHS = ['kh', 'gh', 'sh', 'ch', 'zh', 'aa'];
const VOWEL_UNITS = new Set(['a', 'aa', 'e', 'i', 'o', 'u']);

const CONSONANTS: Record<string, string[]> = {
  b: ['ب'], p: ['پ'], t: ['ت', 'ط'], s: ['س', 'ص', 'ث'], j: ['ج'], ch: ['چ'],
  h: ['ه', 'ح'], kh: ['خ'], d: ['د'], z: ['ز', 'ذ', 'ض', 'ظ'], r: ['ر'], zh: ['ژ'],
  sh: ['ش'], gh: ['ق', 'غ'], f: ['ف'], k: ['ک'], g: ['گ'], l: ['ل'], m: ['م'],
  n: ['ن'], v: ['و'], y: ['ی'], "'": ['ع'],
};

export function parseUnits(c: string): string[] {
  const units: string[] = [];
  let i = 0;
  while (i < c.length) {
    const two = c.slice(i, i + 2);
    if (DIGRAPHS.includes(two)) {
      units.push(two);
      i += 2;
    } else {
      units.push(c[i]);
      i += 1;
    }
  }
  return units;
}

const isVowel = (u: string | undefined) => u !== undefined && VOWEL_UNITS.has(u);

function vowelOptions(u: string, i: number, units: string[]): string[] {
  const n = units.length;
  const prev = units[i - 1];
  const next = units[i + 1];
  const first = i === 0;
  const last = i === n - 1;

  if (first) {
    if (last) return ({ a: ['آ', 'ا'], aa: ['آ'], e: ['ا'], i: ['ای'], o: ['او'], u: ['او'] } as Record<string, string[]>)[u];
    switch (u) {
      case 'a': return ['ا', 'آ'];
      case 'aa': return ['آ'];
      case 'e': return ['ا', 'ع'];
      case 'i': return ['ای'];
      case 'o': return ['ا', 'او'];
      default: return ['او'];
    }
  }
  if (last) {
    switch (u) {
      case 'a':
      case 'aa': return ['ا'];
      case 'e': return prev && isVowel(prev) ? ['ه', 'ئه'] : ['ه'];
      case 'i': return ['ی'];
      default: return ['و'];
    }
  }
  switch (u) {
    case 'aa': return ['ا'];
    case 'a': {
      // langes a vor/nach Vokal, vor ع und vor wortfinalem h (ماه, راه)
      const forced = isVowel(next) || isVowel(prev) || next === "'" || (next === 'h' && i + 1 === n - 1);
      return forced ? ['ا'] : ['', 'ا'];
    }
    case 'e': return isVowel(prev) ? ['ئ'] : [''];
    case 'i': return ['ی'];
    case 'o': return isVowel(next) ? ['و'] : ['', 'و'];
    default: return ['و'];
  }
}

export interface TranslitResult {
  text: string;
  candidates: string[];
}

export function transliterate(c: string, maxCandidates = 8): TranslitResult {
  if (!c) return { text: '', candidates: [] };
  const units = parseUnits(c);
  const options: string[][] = units.map((u, i) => {
    if (VOWEL_UNITS.has(u)) return vowelOptions(u, i, units);
    if (i > 0 && units[i - 1] === u) return ['']; // Doppelkonsonant (Tashdid) → einfach
    return CONSONANTS[u] ?? [u];
  });

  const text = options.map((o) => o[0]).join('');
  const seen = new Set([text]);
  const candidates: string[] = [];
  for (let i = 0; i < options.length && candidates.length < maxCandidates; i++) {
    for (const alt of options[i].slice(1)) {
      const variant = options.map((o, j) => (j === i ? alt : o[0])).join('');
      if (!seen.has(variant)) {
        seen.add(variant);
        candidates.push(variant);
        if (candidates.length >= maxCandidates) break;
      }
    }
  }
  return { text, candidates };
}
