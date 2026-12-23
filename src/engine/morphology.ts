/**
 * Verb morphology (prefixes می‌/نمی‌/ب/ن, present and past stems, personal endings,
 * perfect tense with است) and noun suffixes (ها, تر, possessives and ی).
 * Expects canonical Pinglish keys.
 */
import { ZWNJ } from './orthography';
import { DICT_CONFIDENT, pinglishSkeleton, type Dictionary, type VerbStems } from './dictionary';
import type { LexLookup } from './lexicon';

export type AstMode = 'zwnj' | 'space';

interface Stem {
  /** Bare compound stems can be nouns, even with a trailing Ezafe. */
  inflectedOnly?: boolean;
  key: string;
  fa: string;
  /** Insert ی between a stem-final vowel and an ending that begins with a vowel (گو → گویم). */
  glide?: boolean;
  /** No unprefixed perfect or participle: khaste(am) is خسته(‌ام) (tired), nakhasteam stays نخواسته‌ام (#50). */
  noPerfect?: boolean;
}

const PRESENT_STEMS: Stem[] = [
  { key: 'gozaran', fa: 'گذران' }, { key: 'shomar', fa: 'شمار' },
  { key: 'nama', fa: 'نما', glide: true }, { key: 'farma', fa: 'فرما', glide: true },
  { key: 'yab', fa: 'یاب' },
  { key: 'kar', fa: 'کار' }, { key: 'rav', fa: 'رو' }, { key: 'khor', fa: 'خور' }, { key: 'gu', fa: 'گو', glide: true },
  { key: 'dan', fa: 'دان' }, { key: 'dun', fa: 'دون' }, { key: 'kon', fa: 'کن' },
  { key: 'shav', fa: 'شو' }, { key: 'a', fa: 'آ', glide: true }, { key: 'bin', fa: 'بین' },
  { key: 'khah', fa: 'خواه' }, { key: 'tavan', fa: 'توان' }, { key: 'tun', fa: 'تون' },
  { key: 'dar', fa: 'دار' }, { key: 'gir', fa: 'گیر' }, { key: 'zan', fa: 'زن' },
  { key: 'nevis', fa: 'نویس' }, { key: 'khan', fa: 'خوان' }, { key: 'khun', fa: 'خون' },
  { key: 'pors', fa: 'پرس' }, { key: 'shenav', fa: 'شنو' }, { key: 'ras', fa: 'رس' },
  { key: 'neshin', fa: 'نشین' }, { key: 'gozar', fa: 'گذار' }, { key: 'bar', fa: 'بر' },
  { key: 'avar', fa: 'آور' }, { key: 'dah', fa: 'ده' }, { key: 'resan', fa: 'رسان' },
  { key: 'kesh', fa: 'کش' }, { key: 'pazir', fa: 'پذیر' }, { key: 'fahm', fa: 'فهم' }, { key: 'ferest', fa: 'فرست' },
  { key: 'forush', fa: 'فروش' }, { key: 'khar', fa: 'خر' }, { key: 'saz', fa: 'ساز' },
  { key: 'push', fa: 'پوش' }, { key: 'khab', fa: 'خواب' }, { key: 'shuy', fa: 'شوی' },
  { key: 'raghs', fa: 'رقص' }, { key: 'dav', fa: 'دو' }, { key: 'shenas', fa: 'شناس' },
  { key: 'andaz', fa: 'انداز' }, { key: 'tars', fa: 'ترس' }, { key: 'khand', fa: 'خند' },
  { key: 'riz', fa: 'ریز' }, { key: 'mir', fa: 'میر' }, { key: 'bakhsh', fa: 'بخش' },
  { key: 'gard', fa: 'گرد' }, { key: 'oft', fa: 'افت' }, { key: 'ist', fa: 'ایست' },
  { key: 'pich', fa: 'پیچ' }, { key: 'sh', fa: 'ش' }, { key: 'g', fa: 'گ' },
  { key: 'd', fa: 'د' }, { key: 'r', fa: 'ر' },
];

const PAST_STEMS: Stem[] = [
  { key: 'bargasht', fa: 'برگشت', inflectedOnly: true },
  { key: 'daryaft', fa: 'دریافت', inflectedOnly: true },
  { key: 'daramad', fa: 'درآمد', inflectedOnly: true },
  { key: 'baramad', fa: 'برآمد', inflectedOnly: true },
  { key: 'yaft', fa: 'یافت' },
  { key: 'raft', fa: 'رفت' }, { key: 'khord', fa: 'خورد' }, { key: 'goft', fa: 'گفت' },
  { key: 'danest', fa: 'دانست' }, { key: 'kard', fa: 'کرد' }, { key: 'shod', fa: 'شد' },
  { key: 'amad', fa: 'آمد' }, { key: 'umad', fa: 'اومد' }, { key: 'did', fa: 'دید' },
  { key: 'khaast', fa: 'خواست', noPerfect: true }, { key: 'khast', fa: 'خواست', noPerfect: true }, { key: 'tavanest', fa: 'توانست' }, { key: 'tunest', fa: 'تونست' },
  { key: 'dasht', fa: 'داشت' }, { key: 'gereft', fa: 'گرفت' }, { key: 'zad', fa: 'زد' },
  { key: 'nevesht', fa: 'نوشت' }, { key: 'khand', fa: 'خواند' }, { key: 'khund', fa: 'خوند' },
  { key: 'porsid', fa: 'پرسید' }, { key: 'shenid', fa: 'شنید' }, { key: 'resid', fa: 'رسید' },
  { key: 'neshast', fa: 'نشست' }, { key: 'gozasht', fa: 'گذاشت' }, { key: 'bord', fa: 'برد' },
  { key: 'avard', fa: 'آورد' }, { key: 'dad', fa: 'داد' }, { key: 'kharid', fa: 'خرید' },
  { key: 'sakht', fa: 'ساخت' }, { key: 'bud', fa: 'بود' }, { key: 'pushid', fa: 'پوشید' },
  { key: 'khabid', fa: 'خوابید' }, { key: 'keshid', fa: 'کشید' }, { key: 'fahmid', fa: 'فهمید' },
  { key: 'forukht', fa: 'فروخت' }, { key: 'gasht', fa: 'گشت' }, { key: 'oftad', fa: 'افتاد' },
  { key: 'istad', fa: 'ایستاد' }, { key: 'khandid', fa: 'خندید' }, { key: 'tarsid', fa: 'ترسید' },
  { key: 'raghsid', fa: 'رقصید' }, { key: 'david', fa: 'دوید' }, { key: 'mord', fa: 'مرد' },
  { key: 'shost', fa: 'شست' }, { key: 'shenakht', fa: 'شناخت' }, { key: 'andakht', fa: 'انداخت' },
  { key: 'pazireft', fa: 'پذیرفت' }, { key: 'zist', fa: 'زیست' }, { key: 'gardid', fa: 'گردید' },
  { key: 'ferestad', fa: 'فرستاد' },
  { key: 'avord', fa: 'آورد' }, { key: 'khond', fa: 'خوند' }, { key: 'rikht', fa: 'ریخت' },
];

const byLengthDesc = (a: Stem, b: Stem) => b.key.length - a.key.length;
PRESENT_STEMS.sort(byLengthDesc);
PAST_STEMS.sort(byLengthDesc);

/** Auxiliary endings after a participle ending in ـه (رفته‌ام, رفته‌است …). */
export const AUX_FA: Record<string, string> = {
  am: 'ام', i: 'ای', ast: 'است', im: 'ایم', id: 'اید', and: 'اند',
};

export function joinAst(base: string, astMode: AstMode): string {
  return base + (astMode === 'space' ? ' ' : ZWNJ) + 'است';
}

const PRESENT_ENDINGS: Record<string, string> = {
  am: 'م', i: 'ی', ad: 'د', im: 'یم', id: 'ید', and: 'ند', e: 'ه', an: 'ن', in: 'ین', '': '',
};

const PAST_ENDINGS: Record<string, string> = {
  '': '', am: 'م', i: 'ی', im: 'یم', id: 'ید', and: 'ند', an: 'ن', e: 'ه', eh: 'ه',
};

type Prefix = 'nemi' | 'mi' | 'na' | 'ne' | 'be' | 'bi' | 'bo' | '';
const PREFIXES: Prefix[] = ['nemi', 'mi', 'na', 'ne', 'be', 'bi', 'bo', ''];
const PREFIX_FA: Record<Prefix, string> = {
  nemi: 'نمی' + ZWNJ, mi: 'می' + ZWNJ, na: 'ن', ne: 'ن', be: 'ب', bi: 'ب', bo: 'ب', '': '',
};

function attachPrefix(prefix: Prefix, stemFa: string): string {
  const p = PREFIX_FA[prefix];
  // ب/ن + آ → بیا / نیا (بیایم, نیامد)
  if ((p === 'ب' || p === 'ن') && stemFa.startsWith('آ')) return p + 'یا' + stemFa.slice(1);
  // ب/ن + ا before a consonant or و → بی / نی (نیفتاد, بینداز, نیومد); ای stays (نایستاد).
  if ((p === 'ب' || p === 'ن') && stemFa.startsWith('ا') && stemFa[1] !== 'ی') return p + 'ی' + stemFa.slice(1);
  return p + stemFa;
}

/** Perfect-tense participle endings: e/eh + (am|i|ast|im|id|and). */
function perfectEnding(tail: string, astMode: AstMode): string | null {
  const m = /^eh?(am|i|ast|im|id|and)$/.exec(tail);
  if (!m) return null;
  return m[1] === 'ast' ? (astMode === 'space' ? 'ه است' : 'ه' + ZWNJ + 'است') : 'ه' + ZWNJ + AUX_FA[m[1]];
}

/** Object clitics attached to verbs: mibinamet → می‌بینمت, didamesh → دیدمش. */
const CLITICS: [string, string][] = [
  ['eshun', 'شون'], ['eshan', 'شان'], ['etun', 'تون'], ['etan', 'تان'], ['emun', 'مون'], ['eman', 'مان'],
  ['esh', 'ش'], ['et', 'ت'],
];
const NO_CLITIC_AFTER = new Set(['e', 'eh', 'an', 'in']);

function matchEnding(tail: string, endings: Record<string, string>): { ending: string; fa: string } | null {
  if (tail in endings) return { ending: tail, fa: endings[tail] };
  for (const [cl, clFa] of CLITICS) {
    if (!tail.endsWith(cl)) continue;
    const ending = tail.slice(0, -cl.length);
    if (ending in endings && !NO_CLITIC_AFTER.has(ending)) return { ending, fa: endings[ending] + clFa };
  }
  return null;
}

export interface Analysis {
  fa: string;
  stem: string;
  suffix: string;
  kind: 'verb' | 'noun' | 'plural' | 'object' | 'participle';
  cost: number;
}

function verb(stem: string, suffix: string, prefix: Prefix, cost = 0): Analysis {
  return { fa: attachPrefix(prefix, stem) + suffix, stem, suffix, kind: 'verb', cost };
}

// Spoken آمدن and آوردن lose the initial long vowel after the prefix.
// The optional Latin glide in miyam belongs to the stem, not the ending.
const COMING: Record<string, string> = { m: 'م', y: 'ی', d: 'د', n: 'ن', ym: 'یم', yn: 'ین' };
function spokenVerb(c: string): Analysis | undefined {
  const come = /^(nemi|mi|bi)y?a(m|y|d|n|ym|yn)$/.exec(c);
  if (come && (come[1] !== 'bi' || c.startsWith('biy'))) {
    const head = come[1] === 'bi' ? 'بیا' : come[1] === 'mi' ? 'میا' : 'نمیا';
    return verb(head, COMING[come[2]], '');
  }
  const bring = /^(nemi|mi|bi)y?ar(am|i|e|im|id|in|an)?$/.exec(c);
  if (bring && (bring[2] || bring[1] === 'bi')) {
    const head = bring[1] === 'bi' ? 'بیار' : bring[1] === 'mi' ? 'میار' : 'نمیار';
    return verb(head, PRESENT_ENDINGS[bring[2] ?? ''], '');
  }
}

/** Return the preferred parse without allocating an alternative list for ordinary verbs. */
function parseVerb(c: string, astMode: AstMode, beforeAuxiliary = false): Analysis | null {
  // The preverb in bardāshtan precedes the negative or imperfective
  // marker. The present stem dār keeps its long vowel in every person.
  const lift = /^bar(nemi|mi|na)?dar(am|i|ad|im|id|and|in|an)$/.exec(c);
  if (lift) {
    const marker = lift[1] === 'nemi' ? 'نمی' + ZWNJ : lift[1] === 'mi' ? 'می' + ZWNJ : lift[1] === 'na' ? 'ن' : '';
    return verb('بر' + marker + 'دار', PRESENT_ENDINGS[lift[2]], '');
  }
  const spoken = spokenVerb(c);
  if (spoken) return spoken;
  for (const prefix of PREFIXES) {
    if (!c.startsWith(prefix)) continue;
    // The glide in biyavar / biyamuz belongs to the prefix بیـ.
    const rest = c.slice(prefix.length + (prefix === 'bi' && c.startsWith('biya') ? 1 : 0));
    if (!rest) continue;
    const withMi = prefix === 'mi' || prefix === 'nemi';
    // The full past stem dād precedes the colloquial present d + ad.
    if (withMi && rest === 'dad') return verb('داد', '', prefix);

    // A few formal stems also occur unprefixed in the subjunctive.
    if (prefix !== '' || /^(?:(?:nama|farma)y?|yab)(?:am|i|ad|im|id|and)$/.test(rest)) {
      for (const stem of PRESENT_STEMS) {
        if (!rest.startsWith(stem.key)) continue;
        if (stem.key.length === 1 && !withMi && prefix !== 'be' && prefix !== 'bi') continue; // short colloquial stems need می or ب
        // bi is ب + ی before آ or ا (biar, bioft → بیار, بیفت), as attachPrefix writes it.
        if (prefix === 'bi' && !(stem.fa.startsWith('آ') || (stem.fa.startsWith('ا') && stem.fa[1] !== 'ی'))) continue;
        let tail = rest.slice(stem.key.length);
        if (stem.glide && tail.startsWith('y') && tail.length > 1) tail = tail.slice(1);
        const m = matchEnding(tail, PRESENT_ENDINGS);
        if (!m) continue;
        if (m.ending === '' && withMi) continue; // mi also requires a personal ending
        const glide = stem.glide && m.fa !== '' ? 'ی' : '';
        return verb(stem.fa, glide + m.fa, prefix);
      }
    }

    if (prefix === 'be' || prefix === 'bi' || prefix === 'bo') continue;
    // na/ne + y before a vowel-initial past stem: nayamad, nayavardam → نیامد, نیاوردم.
    const past = (prefix === 'na' || prefix === 'ne') && /^y[aeiou]/.test(rest) ? rest.slice(1) : rest;
    for (const stem of PAST_STEMS) {
      if (!past.startsWith(stem.key) || (past !== rest && !/^[aeiou]/.test(stem.key))) continue;
      const tail = past.slice(stem.key.length);
      if (stem.inflectedOnly && !prefix && (!tail || (!beforeAuxiliary && (tail === 'e' || tail === 'eh')))) continue;
      const adjective = stem.noPerfect && prefix === '';
      const perfect = adjective ? null : perfectEnding(tail, astMode);
      if (perfect) return verb(stem.fa, perfect, prefix);
      const m = matchEnding(tail, PAST_ENDINGS);
      if (m && adjective && (m.ending === 'e' || m.ending === 'eh')) continue;
      if (m) return verb(stem.fa, m.fa, prefix);
    }
  }
  return null;
}

/** Keep homophones in a closed set, without opening unrelated dictionary spellings. */
export function verbAnalyses(c: string, ast: AstMode = 'zwnj', beforeAuxiliary = false): Analysis[] {
  const imperative = /^b[oe]gzar(am|i|ad|im|id|and|in|an|e)?$/.exec(c);
  if (imperative) {
    const suffix = PRESENT_ENDINGS[imperative[1] ?? ''];
    const place = verb('گذار', suffix, 'bo');
    const pass = verb('گذر', suffix, 'bo', 0.6);
    return [place, pass];
  }
  const first = parseVerb(c, ast, beforeAuxiliary);
  if (!first) return [];
  if (first.fa === 'داشت') {
    return [first, { stem: 'دشت', suffix: '', fa: 'دشت', kind: 'noun', cost: 0.8 }];
  }
  if (first.stem === 'گذاشت' && !first.suffix.startsWith('ه')) {
    return [first, { ...first, stem: 'گذشت', fa: first.fa.replace('گذاشت', 'گذشت'), cost: 0.6 }];
  }
  if (first.fa === 'ریخت') {
    return [first, { ...first, fa: first.fa + 'ه', suffix: 'ه', kind: 'participle', cost: 1.2 }];
  }
  return [first];
}

export function analyzeVerb(c: string, astMode: AstMode = 'zwnj'): string | null {
  return verbAnalyses(c, astMode)[0]?.fa ?? null;
}

/** Maximum alignment cost for a suitable verb stem. */
const MAX_STEM_COST = 0.6;

/** Find the closest listed verb stem with at least two consonants. */
function lookupStem(dict: Dictionary, part: string): string | null {
  if (pinglishSkeleton(part).length < 2) return null;
  const best = dict.lookup(part, 1)[0];
  return best && best.cost <= MAX_STEM_COST ? best.fa : null;
}

/**
 * Look up verbs absent from the curated stems in the larger list of present
 * and past stems (mipazam → می‌پزم, nemifahmidam → نمی‌فهمیدم).
 * `strict` requires می‌ or نمی‌ to identify an unambiguous verb form.
 * `pastOnly` requires a past or perfect form with a personal ending (bastam → بستم).
 * These forms can take precedence over a similarly spelled dictionary word.
 */
export function analyzeVerbWithStems(
  c: string,
  stems: VerbStems,
  astMode: AstMode = 'zwnj',
  strict = true,
  pastOnly = false,
): string | null {
  for (const prefix of PREFIXES) {
    if (!c.startsWith(prefix)) continue;
    const withMi = prefix === 'mi' || prefix === 'nemi';
    if (strict !== withMi) continue;
    if (pastOnly && prefix !== '' && prefix !== 'na' && prefix !== 'ne') continue;
    const rest = c.slice(prefix.length);
    for (let k = rest.length; k >= 2; k--) {
      const part = rest.slice(0, k);
      const tail = rest.slice(k);
      // Present tense requires a prefix.
      if (prefix !== '' && !pastOnly) {
        const m = matchEnding(tail, PRESENT_ENDINGS);
        if (m && !(m.ending === '' && withMi)) {
          const fa = lookupStem(stems.present, part);
          if (fa) {
            const glide = m.fa !== '' && (/[aiou]$/.test(part) || (part.endsWith('y') && !fa.endsWith('ی'))) ? 'ی' : '';
            return attachPrefix(prefix, fa) + glide + m.fa;
          }
        }
      }
      // An unprefixed past or perfect form needs a personal ending.
      if (prefix === 'be' || prefix === 'bi' || prefix === 'bo') continue;
      const perfect = perfectEnding(tail, astMode);
      const m = perfect ? null : matchEnding(tail, PAST_ENDINGS);
      if (!perfect && !m) continue;
      const noPerson = !perfect && (m!.ending === '' || m!.ending === 'e' || m!.ending === 'eh');
      if ((prefix === '' || pastOnly) && noPerson) continue;
      const fa = lookupStem(stems.past, part);
      if (fa) return attachPrefix(prefix, fa) + (perfect ?? m!.fa);
    }
  }
  return null;
}

/** Fallback for unfamiliar می‌/نمی‌ verbs with a stem of at least two characters and a personal ending. */
export function splitUnknownMiVerb(c: string): { prefixFa: string; rest: string } | null {
  const m = /^(nemi|mi)([a-z']{2,}?)(am|i|ad|im|id|and|e|an|in)$/.exec(c);
  if (!m) return null;
  return { prefixFa: PREFIX_FA[m[1] as Prefix], rest: m[2] + m[3] };
}

// ---------------------------------------------------------------------------
// Noun suffixes
// ---------------------------------------------------------------------------

type StemClass = 'e' | 'vowel' | 'cons';

function stemClass(fa: string, c: string): StemClass {
  if (fa.endsWith('ه') && c.endsWith('e')) return 'e';
  if (/[اوی]$/.test(fa) && /[aiou]$/.test(c)) return 'vowel';
  return 'cons';
}

type SuffixFn = (cls: StemClass) => string;
const z = (s: string): SuffixFn => () => ZWNJ + s;
const poss = (afterCons: string, afterE: string, afterVowel = afterCons): SuffixFn => (cls) =>
  cls === 'e' ? afterE : cls === 'vowel' ? afterVowel : afterCons;

/**
 * Longest suffix first. The open flag allows unfamiliar stems; after limits a suffix to stems
 * of that class.
 */
const POSS_FA = { shun: 'شون', mun: 'مون', tun: 'تون', m: 'م', t: 'ت' } as const;

/** Stems that are prepositions first, so the word is not split: darham → درهم, barham → برهم. */
const SHORT_OBJECT_STEMS = new Set(['harf', 'bahs', 'ketab', 'dars']);
const SHORT_PLURAL_STEMS = new Set(['chiz']);
const NOT_PLURAL_STEMS = new Set(['dar', 'bar']);

/** Competing spoken noun parses. Only extend a known stem, never a raw transliteration. */
export function nounAnalyses(key: string, lex: LexLookup): Analysis[] {
  const out: Analysis[] = [];
  const add = (stem: string, suffix: string, kind: Analysis['kind'], cost: number) => {
    out.push({ stem, suffix, kind, cost, fa: stem + suffix });
  };
  // In -eman/-etan/-eshan the initial e can also belong to a word
  // ending in silent heh. Keep both analyses for attested stem pairs.
  const owners = /^(.{2,})e(?:sh|[mt])[au]n$/.exec(key);
  if (owners) {
    const root = owners[1];
    const short = lex.get(root)?.fa;
    if (short && stemClass(short, root) === 'cons') {
      const long = short + 'ه';
      const suffix = key.slice(root.length);
      const ending = NOUN_SUFFIXES.find(s => s.key === suffix);
      if (ending && (lex.get(root + 'e')?.fa === long || lex.dict?.has(long))) {
        add(short, ending.fa('cons'), 'noun', 0);
        add(long, ending.fa('e'), 'noun', .45);
      }
    }
  }
  const possessive = /^(.{3,}?)(am|at|ash|esh|esham|asham|esho|asho)$/.exec(key);
  if (possessive) {
    const [, root, tail] = possessive;
    const stem = lex.get(root)?.fa;
    if (stem && stemClass(stem, root) === 'cons' && !NOT_PLURAL_STEMS.has(root)) {
      if (tail.endsWith('sho')) add(stem, 'شو', 'object', 0);
      else if (tail.endsWith('sham')) add(stem, 'شم', 'noun', 0.3);
      else {
        const ending = tail.endsWith('sh') ? 'ش' : tail.slice(-1) === 'm' ? 'م' : 'ت';
        add(stem, ending, 'noun', 0);
        if (tail.startsWith('a')) add(stem, 'ا' + ending, 'plural', 0.65);
      }
    }
  }
  // Long ā + enclitic: the a belongs to the stem. Keep consonant parses above.
  if (/a[mt]$/.test(key) && key.length >= 3) {
    const root = key.slice(0, -1);
    // In a longer word the a may start -am/-at. Require a curated stem
    // or an explicit doubled vowel before accepting that split.
    const hit = root.length === 2 || root.endsWith('aa') ? lex.dict?.lookup(root, 1)[0] : undefined;
    const stem = lex.get(root)?.fa ?? (hit && hit.cost <= DICT_CONFIDENT ? hit.fa : undefined);
    if (stem?.endsWith('ا') && !out.some(v => v.kind === 'plural' && v.stem + 'ا' === stem)) {
      add(stem, key.endsWith('m') ? 'م' : 'ت', 'noun', 0.45);
    }
  }
  if (key.length >= 4 && key.endsWith('o')) {
    const root = key.slice(0, -1);
    const entry = lex.get(root);
    if (entry && !entry.alts.length && stemClass(entry.fa, root) === 'cons') {
      add(entry.fa, 'و', 'object', 0.35);
    }
    if (key.endsWith('ro') && key.length >= 5) {
      const bare = key.slice(0, -2);
      // Some accents write the unstressed final vowel as a instead of e.
      const normalized = bare.replace(/a$/, 'e');
      const hit = lex.dict?.lookup(normalized, 1)[0];
      const stem = lex.get(bare)?.fa ?? lex.get(normalized)?.fa ??
        (hit && hit.cost <= DICT_CONFIDENT ? hit.fa : undefined);
      if (stem?.endsWith('ه') && normalized.endsWith('e')) add(stem, ' رو', 'object', 0.4);
      else if (stem?.endsWith('ا')) add(stem, 'رو', 'object', 0.4);
    }
  }
  return out;
}

const NOUN_SUFFIXES: {
  key: string;
  fa: SuffixFn;
  open?: boolean;
  after?: StemClass;
  possessivePlural?: boolean;
  /** Try the stem with the suffix's leading a first, as a vowel stem (sedamo → صدا + مو). */
  vowelStemFirst?: boolean;
  minStem?: number;
}[] = [
  { key: 'hayeshan', fa: z('هایشان') }, { key: 'hayeman', fa: z('هایمان') }, { key: 'hayetan', fa: z('هایتان') },
  { key: 'hayash', fa: z('هایش') }, { key: 'hayam', fa: z('هایم') }, { key: 'hayat', fa: z('هایت') },
  { key: 'haye', fa: z('های'), open: true }, { key: 'hayi', fa: z('هایی'), open: true },
  { key: 'hay', fa: z('های'), open: true }, { key: 'hash', fa: z('هاش') },
  // Colloquial plural + possessive, known stems only, also spelled haa (bacheham, bachehaam →
  // بچه‌هام) (#50).
  ...(['shun', 'mun', 'tun', 'm', 't'] as const).flatMap((p) => [
    { key: 'haa' + p, fa: z('ها' + POSS_FA[p]), possessivePlural: true },
    { key: 'ha' + p, fa: z('ها' + POSS_FA[p]), possessivePlural: true },
  ]),
  { key: 'ha', fa: z('ها'), open: true },
  { key: 'tarin', fa: z('ترین') }, { key: 'tar', fa: z('تر') },
  { key: 'eshan', fa: poss('شان', ZWNJ + 'شان') }, { key: 'eman', fa: poss('مان', ZWNJ + 'مان') },
  { key: 'etan', fa: poss('تان', ZWNJ + 'تان') }, { key: 'eshun', fa: poss('شون', ZWNJ + 'شون') },
  { key: 'emun', fa: poss('مون', ZWNJ + 'مون') }, { key: 'etun', fa: poss('تون', ZWNJ + 'تون') },
  // Possessive + colloquial object marker -o: ketabamo → کتابمو, ketabesho → کتابشو. A known
  // vowel stem keeps its final a: sedamo → صدامو, not صد + امو (#50).
  { key: 'amo', fa: poss('مو', ZWNJ + 'امو', 'مو'), vowelStemFirst: true },
  { key: 'ato', fa: poss('تو', ZWNJ + 'اتو', 'تو'), vowelStemFirst: true },
  { key: 'eto', fa: poss('تو', ZWNJ + 'اتو', 'تو') },
  { key: 'asho', fa: poss('شو', ZWNJ + 'اشو', 'شو'), vowelStemFirst: true },
  { key: 'esho', fa: poss('شو', ZWNJ + 'اشو', 'شو') },
  // The contracted spelling after a consonant: ketabmo → کتابمو, ketabto → کتابتو.
  { key: 'mo', fa: () => 'مو', after: 'cons', minStem: 3 }, { key: 'to', fa: () => 'تو', after: 'cons', minStem: 3 },
  { key: 'sho', fa: () => 'شو', after: 'cons', minStem: 3 },
  { key: 'ash', fa: poss('ش', ZWNJ + 'اش', 'یش') }, { key: 'esh', fa: poss('ش', ZWNJ + 'اش', 'ش') },
  { key: 'am', fa: poss('م', ZWNJ + 'ام', 'یم') }, { key: 'at', fa: poss('ت', ZWNJ + 'ات', 'یت') },
  { key: 'et', fa: poss('ت', ZWNJ + 'ات', 'ت') }, { key: 'i', fa: poss('ی', ZWNJ + 'ای', 'یی') },
  { key: 'ye', fa: poss('ی', ZWNJ + 'ی', 'ی') },
  // Colloquial plural -a with را/Ezafe after a consonant (کتابارو, چشمای) and رو after a vowel
  // (خدارو) (#36).
  { key: 'o', fa: () => 'و', after: 'cons' },
  { key: 'a', fa: () => 'ا', after: 'cons' },
  { key: 'ro', fa: () => 'رو', after: 'vowel' },
  { key: 'aro', fa: () => 'ارو', after: 'cons' }, { key: 'aye', fa: () => 'ای', after: 'cons' },
];

/** Suffixes that may follow the previous word after a space or hyphen. */
export const DETACHED_SUFFIXES: Record<string, string> = {
  hayeman: 'هایمان', hayetan: 'هایتان', hayeshan: 'هایشان',
  hashun: 'هاشون',
  ha: 'ها', haa: 'ها', haye: 'های', hay: 'های', hayi: 'هایی', tar: 'تر', tarin: 'ترین',
};

/** Multiple unwritten short vowels accumulate alignment costs in long
 * stems. Allow one short vowel per extra syllable only for an unambiguous
 * match, and only while recovering an inflected form. */
export function nominalRoot(key: string, lex: LexLookup): string | undefined {
  const entry = lex.get(key);
  if (entry) return entry.fa;
  const [hit, ...others] = lex.dict?.lookup(key, 3) ?? [];
  if (!hit) return;
  if (hit.cost <= DICT_CONFIDENT) return hit.fa;
  if (key.length < 6 || others.some(other => other.cost <= hit.cost + 0.3 &&
      other.fa.replaceAll(ZWNJ, '') !== hit.fa.replaceAll(ZWNJ, ''))) return;
  if (hit.cost <= Math.min(1.2, 0.3 * (key.match(/[aeiou]+/g)?.length ?? 0)) + 1e-8) return hit.fa;
}

/** Recover the long vowel in attested Arabic patterns. A short a and
 * an alif otherwise have the same alignment cost. */
export function patternedNoun(key: string, dict: Dictionary): string | undefined {
  const plural = /^ma[^aeiou]+a[^aeiou]+e[^aeiou]*$/.test(key);
  const medialYeh = /^[^aeiou]*a[^aeiou]+aye[^aeiou]+$/.test(key);
  const participle = /^(?:mo)?[^aeiou]+a[^aeiou]+e[^aeiou]+$/.test(key);
  const abstract = /^[^aeiou]+e[^aeiou]+ayat$/.test(key);
  const action = /^mo[^aeiou]+a[^aeiou]+e[^aeiou]+e$/.test(key);
  if (!plural && !medialYeh && !participle && !abstract && !action) return;
  const long = abstract ? key.replace(/ayat$/, 'aayat') : key.replace(/a(?=[^a]*$)/, 'aa');
  const hit = dict.lookup(long, 1)[0];
  if (!hit || hit.cost > DICT_CONFIDENT) return;
  if (plural && /^م.ا..$/.test(hit.fa)) return hit.fa;
  if (medialYeh && /^..ای.$/.test(hit.fa)) return hit.fa;
  if (participle && /^(?:م)?.ا..$/.test(hit.fa)) return hit.fa;
  if (abstract && /ایت$/.test(hit.fa)) return hit.fa;
  if (action && /^م.ا..ه$/.test(hit.fa)) return hit.fa;
}

/** Additional productive forms for words without a reliable whole reading. */
export function derivedNominal(key: string, lex: LexLookup): string | undefined {
  const dict = lex.dict;
  if (!dict) return;
  // In international spellings y between consonants may stand for
  // an unwritten short vowel. Require an attested base before adding -i.
  if (key.includes('y') && /^[^aeiou]*[aeiou].*[^aeiou]y[^aeiou]/.test(key)) {
    const spelling = key.replace(/([^aeiou])y(?=[^aeiou])/, '$1e');
    const word = dict.lookup(spelling, 1)[0];
    if (word && word.cost <= DICT_CONFIDENT) return word.fa;
    if (spelling.endsWith('i')) {
      const base = nominalRoot(spelling.slice(0, -1), lex);
      if (base && base.length >= 3 && !/[هاوی]$/.test(base)) return base + 'ی';
    }
  }
  // Restore the Arabic definite article only with a confident noun stem.
  if (/^al[^aeiou].{3,}$/.test(key)) {
    const stem = lex.get(key.slice(2))?.fa;
    if (stem && stem.length >= 3 && !stem.startsWith('ال') && dict.has(stem)) return 'ال' + stem;
    const [noun, alt] = dict.lookup(key.slice(2), 2);
    if (noun && noun.cost <= DICT_CONFIDENT && (!alt || alt.cost > noun.cost) &&
        noun.fa.length >= 3 && !noun.fa.startsWith('ال')) return 'ال' + noun.fa;
  }
  // The final ayn of a stem can be silent before the adjective suffix.
  if (key.endsWith('ei')) {
    const root = nominalRoot(key.slice(0, -1), lex);
    if (root?.endsWith('ع')) return root + 'ی';
  }
  // Relational -āni after a doubled consonant (written once in Persian).
  if (key.endsWith('ani') && !nominalRoot(key.slice(0, -1), lex)) {
    const root = nominalRoot(key.slice(0, -3), lex);
    if (root?.length === 2 && !/[هاوی]$/.test(root)) return root + 'انی';
  }
  if (key.endsWith('tor')) {
    const determiner = lex.get(key.slice(0, -3))?.fa;
    if (determiner && /^(?:این|آن|همین|همان)$/.test(determiner)) return determiner + ZWNJ + 'طور';
  }
  // The article ال is often pronounced ol in Persian compounds.
  if (/^.{2,}ol.{2,}$/.test(key)) {
    const spelling = key.replace(/ol(?=.{2,}$)/, 'al');
    const marked = spelling.endsWith('ei');
    const hit = dict.lookup(marked ? spelling.slice(0, -1) : spelling)
      .find(h => h.cost <= 1.5 && h.fa.includes(ZWNJ + 'ال'));
    if (hit && (!marked || hit.fa.endsWith('ه'))) return hit.fa + (marked ? ZWNJ + 'ای' : '');
  }
  // After long ī, both -ian and -iyan represent the same written یان.
  // Check the full stem before interpreting -ian as a family suffix.
  const linked = /^(.{3,}i)y?an(i?)$/.exec(key);
  if (linked) {
    const stem = lex.get(linked[1])?.fa;
    if (stem && stem.length >= 3 && stem.endsWith('ی')) return stem + 'ان' + (linked[2] ? 'ی' : '');
  }
  const compound = /^(.{3,})(shodegi|zade|tari|ian|chi|ran|gir)$/.exec(key);
  if (compound) {
    const base = nominalRoot(compound[1], lex);
    if (base && base.length >= 3) {
      switch (compound[2]) {
        case 'shodegi': return base + ZWNJ + 'شدگی';
        case 'chi': return base + 'چی';
        case 'ran': return base + 'ران';
        case 'gir': return base + 'گیر';
        case 'zade':
          // A complete word ending in zad can instead carry Ezafe.
          if (!dict.has(base + 'زد')) return base + ZWNJ + 'زاده';
          break;
        case 'tari': return (lex.get(key.slice(0, -1))?.fa ?? base + ZWNJ + 'تر') + 'ی';
        case 'ian': {
          // Occupational surnames use the agent noun (e.g. عطار),
          // even when a shorter homophone has the same alignment cost.
          if (!lex.stems?.has(compound[1]) && /^[^aeiou]*a[^aeiou]+a[^aeiou]+$/.test(compound[1])) {
            const trade = dict.lookup(compound[1]).find(h => h.cost <= DICT_CONFIDENT &&
              /^(?:عطار|نجار|کفاش|بزاز|قصاب|نقاش|حداد|خیاط|بقال|خباز)$/.test(h.fa));
            if (trade) return trade.fa + 'یان';
          }
          if (!/[اوهی]$/.test(base)) return base + 'یان';
          break;
        }
      }
    }
  }
  if (key.endsWith('ayi')) {
    const root = dict.lookup(key.slice(0, -2), 1)[0];
    if (root && root.cost <= 1.2 && root.fa.endsWith('اع')) return root.fa + 'ی';
  }
}

/** Formal plural stems can themselves carry Ezafe or indefinite -i.
 * The final silent heh of a noun in -e is replaced before -gan. */
export function formalPlural(key: string, lex: LexLookup): string | undefined {
  // Plural -an uses a glide after long u, but the final i already
  // supplies the written yeh (daneshju → دانشجویان, hami → حامیان).
  const linked = /^(.{3,}[iu])yan(i?)$/.exec(key);
  if (linked) {
    const base = nominalRoot(linked[1], lex);
    if (base && base.length >= 3 && /[وی]$/.test(base)) {
      return base + (base.endsWith('و') ? 'یان' : 'ان') + (linked[2] ? 'ی' : '');
    }
  }
  const parts = /^(.{2,}e)(gan)(i?)$/.exec(key) ?? /^(.{3,})(an)(i?)$/.exec(key);
  if (!parts) return;
  const [, root, ending, article] = parts;
  const fa = lex.get(root)?.fa ?? (lex.dict && patternedNoun(root, lex.dict)) ?? nominalRoot(root, lex);
  if (!fa || fa.length < 3) return;
  const tail = article ? 'ی' : '';
  if (ending === 'gan') {
    if (fa.endsWith('ه')) return fa.slice(0, -1) + 'گان' + tail;
    // The plural ending disambiguates homophones with a silent final heh.
    if (!lex.stems?.has(root)) {
      const base = lex.dict?.lookup(root).find(h => h.cost <= DICT_CONFIDENT && h.fa.length >= 3 && h.fa.endsWith('ه'));
      if (base) return base.fa.slice(0, -1) + 'گان' + tail;
    }
    return;
  }
  if (/[اوهی]$/.test(fa)) return;
  return fa + 'ان' + tail;
}

export function analyzeNoun(c: string, lex: LexLookup, translit: (c: string) => string): string | null {
  // A linking y before derivational -i after a long vowel yields two yehs.
  if (/[auo]yi$/.test(c) && c.length >= 5) {
    const root = lex.get(c.slice(0, -2));
    if (root && /[او]$/.test(root.fa) && !lex.stems?.has(c.slice(0, -1))) return root.fa + 'یی';
  }
  for (const suf of NOUN_SUFFIXES) {
    if (!c.endsWith(suf.key)) continue;
    const stem = c.slice(0, -suf.key.length);
    if (stem.length < (suf.minStem ?? 2)) continue;
    if (suf.key === 'o' && !SHORT_OBJECT_STEMS.has(stem)) continue;
    if (suf.key === 'a' && !SHORT_PLURAL_STEMS.has(stem)) continue;
    // A vowel stem wins unless the consonant stem is a curated word: sedamo → صدا + مو, kojato →
    // کجا + تو, but khodamo → خود + مو.
    if (suf.vowelStemFirst) {
      const vowelStem = lex.get(stem + 'a');
      const consStem = lex.get(stem);
      if (vowelStem && stemClass(vowelStem.fa, stem + 'a') === 'vowel' && (!consStem || consStem.fromDict)) {
        return vowelStem.fa + suf.fa('vowel');
      }
    }
    if (suf.possessivePlural) {
      // Short stems and established whole words keep their reading: raham → راهم, darham → درهم.
      if (stem.length < 3 || NOT_PLURAL_STEMS.has(stem)) continue;
      const whole = lex.dict?.lookup(c, 1)[0];
      if (whole && whole.cost <= DICT_CONFIDENT) continue;
    }
    if (suf.key === 'ro') {
      // A two-letter stem is too ambiguous (baro is برو, not بارو).
      if (stem.length < 3) continue;
      // A known vowel stem comes first (tanharo → تنها + رو), then a plural before رو, also
      // spelled haa (bacheharo, bachehaaro → بچه‌ها + رو).
      const known = lex.get(stem);
      if (known && stemClass(known.fa, stem) === 'vowel') return known.fa + suf.fa('vowel');
      const plural = /haa?$/.test(stem) ? analyzeNoun(stem.replace(/haa$/, 'ha'), lex, translit) : null;
      if (plural) return plural + suf.fa('vowel');
    }
    const entry = lex.get(stem);
    if (entry && (!suf.after || stemClass(entry.fa, stem) === suf.after)) {
      if (suf.key === 'am' && entry.fa.endsWith('ی') && /i$/.test(stem)) return entry.fa + ZWNJ + 'ام';
      return entry.fa + suf.fa(stemClass(entry.fa, stem));
    }
    if (entry) continue;
    if (suf.open && stem.length >= 3) {
      const fa = translit(stem);
      return fa + suf.fa(stemClass(fa, stem));
    }
  }
  return null;
}
