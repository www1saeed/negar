/**
 * Rule-based transliteration fallback.
 *
 * Split a canonical key into sound units and select a Persian spelling
 * for each unit based on its position within the word.
 * Alternative spellings of individual units
 * (س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ, ا/آ and short a with or without ا)
 * supply additional candidates for the editor.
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
      // Long a next to a vowel, before ع, or before a final h (ماه, راه)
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

/** Alternate pronunciations of foreign vowel groups and voiced final s.
 * Keep the literal spelling first when the language of origin is unknown. */
export function loanAlternatives(key: string, fa: string): string[] {
  if (key.length < 5) return [];
  if (/[^aeiou]ai[^aeiou]/.test(key) && fa.includes('ای')) {
    return [fa.replace('ای', 'ی')];
  }
  if (/[aeiou][lmnrv]e?s$/.test(key) && fa.endsWith('س')) {
    const voiced = fa.slice(0, -1) + 'ز';
    return key.startsWith('a') && voiced.startsWith('ا') ? [voiced, 'آ' + voiced.slice(1)] : [voiced];
  }
  return [];
}

/** Preserve hiatus in borrowed names. A medial hamza distinguishes
 * adjacent vowels from a short vowel or a Persian suffix. */
export function loanHiatus(key: string): string | undefined {
  if (/^[^aeiou]+auer[dtkgs]?$/.test(key)) {
    const [head, tail] = key.split('aue');
    return transliterate(head).text + 'اوئ' + transliterate(tail).text;
  }
  if (/[^aeiou]eone$/.test(key)) {
    return transliterate(key.slice(0, -4)).text + 'ئونه';
  }
  if (/.ar?real$/.test(key)) {
    return transliterate(key.replace(/r?real$/, '')).text + 'رئال';
  }
}

/** Secondary transcription for unknown international words. Keep the
 * ordinary Persian readings available even when a foreign spelling wins. */
export function loanSpelling(key: string): string {
  // Long unfamiliar names with repeated open syllables often write
  // each a, including the glide in final -ay. Only used after lookup.
  if (/^(?:[bcdfgjklmnprstvz][aiu]){4,}y?$/.test(key) && /a.*a.*a/.test(key)) {
    return key.replaceAll('a', 'aa');
  }
  return key
    // Initial stop + liquid forms a single onset in short loans.
    .replace(/^([bgkpt][lr])a([nmrst])$/, '$1aa$2')
    // Foreign names with a nasal before a stop cluster often retain
    // written a. Romance -oria and -ola also retain their rounded vowel.
    .replace(/^([bdfgklmnprstvz])a(?!.*dge$)(?=m[bp][^aeiou]|n[dt][rl])/, '$1aa')
    .replace(/([^aeiou])o(?=(?:ria|rio|la|na)$)/, '$1u')
    // The short support vowel in a Latin onset with l or r is unwritten.
    .replace(/^([bfgkptv])e?([lr])a(?=[sb][ktpz])/, '$1$2aa')
    // In foreign clusters a before a liquid or a voiced stop is often
    // written long. Leave native suffixes and explicit aa alone.
    .replace(/^([^aeiou]+)a(?=[lr](?:sh|ch|t|k|s)$|[bdg][vlr][iu])/, '$1aa')
    // A single yeh carries the glide in -iya- and -iyo-. Retain the
    // following vowel instead of emitting two adjacent yeh characters.
    .replace(/([^aeiou])iya(?=[^aeiou]+i$)/, '$1iaa')
    .replace(/([^aeiou])iyo(?=ng$)/, '$1iu')
    .replace(/([^aeiou])ie(?=s[tp][aeo])/, '$1i')
    .replace(/a([lr][mpv])as$/, 'aa$1aas')
    .replace(/([^aeiou])olar$/, '$1ulaar')
    // Retain long final -ār in multisyllabic names with repeated a.
    // Exclude the Persian agent suffix -gar.
    .replace(/^([^aeiou]+a[^aeiou]+a[^aeiou]*[^aeioug])ar$/, '$1aar')
    // English consonant clusters and soft g in unstressed syllables.
    .replace(/dge$/, 'j')
    .replace(/([aei])g(?=e[nr][^aeiou])/, '$1j')
    .replace(/^([bdfgkpt][rl])[au](?=[mn][pbktdg])/, '$1aa')
    .replace(/^([bdfgkpt][rl])a(?=[^aeiou]{2})/, '$1aa')
    // Scientific combining forms and vowels in closed syllables.
    .replace(/^bio(?=[^aeiou].{3,})/, 'baayu')
    .replace(/o([^aeiou])amin$/, 'u$1aamin')
    .replace(/([^aeiou])ans(i?)$/, '$1aans$2')
    .replace(/([iu][^aeiou])al$/, '$1aal')
    .replace(/([^aeiou]{2})o([rn])$/, '$1u$2')
    .replace(/o([^aeiou](?:ik|ism|izm)i?)$/, 'u$1')
    .replace(/([^aeiou])ay(?=[^aeiou]$)/, '$1aay');
}

export function transliterate(c: string, maxCandidates = 8): TranslitResult {
  if (!c) return { text: '', candidates: [] };
  const units = parseUnits(c);
  const options: string[][] = units.map((u, i) => {
    if (VOWEL_UNITS.has(u)) return vowelOptions(u, i, units);
    if (i > 0 && units[i - 1] === u) return ['']; // Write a doubled consonant (tashdid) once.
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
