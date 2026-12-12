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
    // -aei- / -aai-: modern orthography writes یی after ا (کجایی, بفرمایید, می‌آیی), not ئی (#36)
    case 'e':
      if ((prev === 'a' || prev === 'aa') && next === 'i') return ['ی', 'ئ'];
      return isVowel(prev) ? ['ئ'] : [''];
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

  const ranked = nBest(options, BEAM_WIDTH).map((v) => v.text);
  const text = ranked[0];
  const candidates = [...new Set(ranked.slice(1))].filter((v) => v !== text).slice(0, maxCandidates);
  return { text, candidates };
}

/** Number of partial spellings kept per step of the n-best search. */
const BEAM_WIDTH = 48;

interface Variant {
  text: string;
  cost: number;
}

/**
 * N-best search over all ambiguous units: every option costs its position in the unit's
 * option list, so variants with several changes (fatemeh → فاطمه needs ا and ط) are
 * produced too, ordered by total cost. The first result is the all-first-options spelling.
 */
export function nBest(options: string[][], width = BEAM_WIDTH): Variant[] {
  let beam: Variant[] = [{ text: '', cost: 0 }];
  for (const opts of options) {
    const next: Variant[] = [];
    for (const v of beam) opts.forEach((o, k) => next.push({ text: v.text + o, cost: v.cost + k }));
    next.sort((a, b) => a.cost - b.cost);
    beam = next.slice(0, width);
  }
  return beam;
}
