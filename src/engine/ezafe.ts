import { ADJECTIVES } from './adjectives';
import { DICT_CONFIDENT, DICT_FALLBACK } from './dictionary';
import type { LexLookup } from './lexicon';
import { transliterate } from './translit';
import { nominalRoot } from './morphology';
import { chooseReading, PRONOUNS, temporalContext, TEMPORAL_READINGS, type WordContext } from './wordContext';

/** Score penalty for a stem with Ezafe relative to the whole-word reading. */
export const EZAFE_PENALTY = 0.25;
/**
  * Stems excluded from automatic Ezafe selection because they are vulgar or misleading
  * (kase bozorg → کاسه بزرگ). They can still be offered as candidates.
 */
const EZAFE_STEM_BLOCKLIST: ReadonlySet<string> = new Set(['کس', 'کیر', 'کون']);

/** An adjective makes Ezafe likely, so let an equally strong stem reading win. */
export const EZAFE_PENALTY_BEFORE_ADJECTIVE = 0;

/** Words that follow a body part with a pronoun (paye man dard mikonad → پای من). */
const BODY_CONTEXT: ReadonlySet<string> = new Set(
  `درد دردم دردش شکست شکسته زخم زخمی ورم پیچ پیچید خواب سرد گرم لرزید لرزه خسته خون`.split(/\s+/),
);

/** A pronoun followed by a body-part cue: paye man dard mikonad, daste shoma dard nakone. */
export function bodyContext(ctx: WordContext): boolean {
  if (ctx.nextFa === undefined || !PRONOUNS.has(ctx.nextFa) || ctx.afterNextFa === undefined) return false;
  // شکست خوردن is "be defeated", not a broken body part: daste ma shekast khord → دسته ما.
  if (ctx.afterNextFa === 'شکست' && ctx.thirdKey !== undefined && /^(?:n?e?mi|na|be|bo)?kh[ou]r/.test(ctx.thirdKey)) return false;
  return BODY_CONTEXT.has(ctx.afterNextFa);
}

/** Arabic loans can omit the initial ayn in speech and the final
 * hamza in Persian writing. Require an attested plural spelling. */
export function hamzaPlural(stem: string, lex: LexLookup): string | undefined {
  if (!lex.dict || !/^a[^aeiou]+a$/.test(stem) || lex.get(stem)) return;
  const plural = lex.dict.lookup("a'" + stem.slice(1)).find(h => h.cost <= DICT_CONFIDENT && /^اع.اء$/.test(h.fa));
  return plural?.fa.slice(0, -1);
}

/**
  * Remove -ye after a vowel stem ending in ا or و and append ی
  * (hava → هوا → هوای). Use the same scoring rules as for consonant stems.
 */
function vowelEzafeStem(
  c: string,
  lex: LexLookup,
  whole: { fa: string; score: number } | undefined,
  penalty: number,
  ctx: WordContext,
): { fa: string; wins: boolean; alts?: string[] } | null {
  const stem = c.slice(0, -2);
  if (stem.length < 2) return null;
  const learned = lex.stems?.get(stem);
  if (learned) return /[او]$/.test(learned) ? { fa: learned + 'ی', wins: true } : null;
  // Curated lexical stems include ruya → رویای and chay → چای.
  const lexStem = lex.get(stem)?.fa;
  // A silent final ayn still takes unwritten Ezafe (e.g. اوضاع).
  if (lexStem?.endsWith('اع')) return { fa: lexStem, wins: true };
  if (lexStem && /[او]$/.test(lexStem)) return { fa: lexStem + 'ی', wins: true };
  const lexWithY = lex.get(c.slice(0, -1))?.fa;
  if (lexWithY && /[او]ی$/.test(lexWithY)) return { fa: lexWithY, wins: true };
  const dict = lex.dict;
  if (!dict) return null;
  const entry = lex.get(stem);
  const plural = hamzaPlural(stem, lex);
  if (plural) return { fa: plural + 'ی', wins: true };
  const hit = entry ? dict.lookup(stem).find((m) => m.fa === entry.fa) : dict.lookup(stem, 1)[0];
  if (!hit) {
    // A vowel-only word can have an empty skeleton (âvâ → آوا). Check rule spellings directly.
    const t = transliterate(stem);
    const exact = [t.text, ...t.candidates].find((v) => /[او]$/.test(v) && dict.has(v));
    return exact ? { fa: exact + 'ی', wins: !whole } : null;
  }
  if (hit.cost > DICT_CONFIDENT || !/[او]$/.test(hit.fa)) return null;
  // Written -ye keeps its score penalty before an adjective (paye bozorg-e miz → پایه بزرگ میز).
  // An adjective that carries the Ezafe itself is eligible for the lower penalty.
  const adjectiveStem = ADJECTIVES.has(hit.fa) && !(whole && ADJECTIVES.has(whole.fa));
  // A pronoun followed by a body-part cue favors پای من in paye man dard mikonad.
  // Without the cue, a pronoun alone can preserve پایه, as in paye man az felz ast.
  const p = adjectiveStem || bodyContext(ctx) ? EZAFE_PENALTY_BEFORE_ADJECTIVE : Math.max(penalty, EZAFE_PENALTY);
  // Include other stems with their Ezafe: abruye gives آبروی and ابروی.
  const alts = dict
    .lookup(stem)
    .filter((m) => m.fa !== hit.fa && /[او]$/.test(m.fa) && m.cost <= DICT_FALLBACK)
    .map((m) => m.fa + 'ی');
  return { fa: hit.fa + 'ی', wins: hit.score + p < (whole?.score ?? Infinity), alts };
}

/** Maximum fit cost for treating -ie/-iye as part of the whole word (hediye → هدیه). */
const I_EZAFE_WHOLE_KEEP = 1.0;

/**
  * Ezafe after -i is unwritten: abie and abiye both yield آبی.
  * Look for a lexical or dictionary stem ending in ی (farsi → فارسی, kashi → کاشی).
  * Fall back to adding ی to a stem (iran → ایرانی) when the derivative is absent from the
  * dictionary. The result marks this last case with derived.
 */
export function iEzafeStem(
  c: string,
  lex: LexLookup,
  whole: { fa: string; score: number; cost?: number } | undefined,
): { fa: string; wins: boolean; alts?: string[]; derived?: boolean } | null {
  const stem = c.replace(/y?e$/, '');
  if (stem.length < 3) return null;
  const learned = lex.stems?.get(stem);
  if (learned) return /ی$/.test(learned) ? { fa: learned, wins: true } : null;
  // Preserve a well-matching whole word, such as hediye or ghaziye.
  const wins = !whole || (whole.cost ?? 0) > I_EZAFE_WHOLE_KEEP;
  const lexStem = lex.get(stem)?.fa;
  if (lexStem && /ی$/.test(lexStem)) return { fa: lexStem, wins };
  const dict = lex.dict;
  if (!dict) return null;
  const hit = nominalRoot(stem, lex);
  if (hit?.endsWith('ی')) return { fa: hit, wins };
  if (/[ao]yi$/.test(stem)) {
    const root = nominalRoot(stem.slice(0, -2), lex);
    if (root && /[او]$/.test(root)) return { fa: root + 'یی', wins, derived: true };
  }
  // To add ی, require a confident base that does not already end in a vowel letter.
  const baseKey = stem.slice(0, -1);
  if (baseKey.length < 2) return null;
  const base = nominalRoot(baseKey, lex);
  if (base?.endsWith('ه') && baseKey.endsWith('e')) return { fa: base + '\u200cای', wins, derived: true };
  if (!base || /[اوی]$/.test(base) || (base.endsWith('ه') && !baseKey.endsWith('h'))) return null;
  return { fa: base + 'ی', wins, derived: true };
}

/** Find an attached Ezafe stem and compare its score with the whole-word reading. */
export function ezafeStem(
  c: string,
  lex: LexLookup,
  whole: { fa: string; score: number; cost?: number } | undefined,
  penalty: number,
  ctx: WordContext = {},
): { fa: string; wins: boolean; alts?: string[] } | null {
  if (ctx.doubleEStem && !lex.stems?.has(c.slice(0, -2))) {
    const hit = lex.dict?.lookup(ctx.doubleEStem, 1)[0];
    if (hit && hit.cost <= DICT_CONFIDENT && hit.fa.endsWith('عه')) {
      return { fa: hit.fa + '\u200cی', wins: true, alts: [hit.fa] };
    }
  }
  // Written Ezafe after a/o/u: havaye bad → هوای بد, paye man → پای من.
  if (/[aou]ye$/.test(c)) return vowelEzafeStem(c, lex, whole, penalty, ctx);
  // Ezafe after -i: abie or abiye → آبی, farsie → فارسی.
  if (/[^aiou']i(?:ye|e)$/.test(c)) {
    const linked = iEzafeStem(c, lex, whole);
    // Prefer a known attributive adjective inside an Ezafe chain.
    if (linked && ctx.afterNoun && c.endsWith('iye') && whole?.fa === linked.fa + 'ه' &&
        ADJECTIVES.has(linked.fa)) return { ...linked, wins: true };
    return linked;
  }
  // The remaining case is consonant + e. The written Ezafe after ه is -eye.
  // Short stems also use the score comparison: abe sard → آب سرد.
  if (!/[^aeiou']e$/.test(c) || /[aeiou]ye$/.test(c) || c.length < 3) return null;
  const stem = c.slice(0, -1);
  const learned = lex.stems?.get(stem);
  if (learned) return { fa: learned, wins: true };
  const dict = lex.dict;
  if (!dict) return null;
  const entry = lex.get(stem);
  const reading = entry ? chooseReading([entry.fa, ...entry.alts], ctx) : undefined;
  const hit = entry
    ? (dict.lookup(stem).find((m) => m.fa === reading) ?? dict.lookup(stem).find((m) => m.fa === entry.fa))
    : dict.lookup(stem, 1)[0];
  // A lexical stem absent from the dictionary can win if the whole word lacks
  // a confident match (kuchike man → کوچیک من).
  if (!hit && entry && !EZAFE_STEM_BLOCKLIST.has(entry.fa)) {
    // A doubled final consonant may be the possessive -m or -t.
    // Keep the attested single consonant when it matches the input.
    if (!ctx.typedEh && stem.length >= 3 && !/([a-z])\1$|[aeiouy]$/.test(stem) &&
        dict.lookup(stem, 1)[0]?.fa === entry.fa + entry.fa.slice(-1) &&
        transliterate(stem).text === entry.fa) return { fa: entry.fa, wins: true };
    // An explicit plural in -āt retains its alif before unwritten Ezafe,
    // even when a singular in -eh shares the consonant skeleton.
    if (!ctx.typedEh && stem.endsWith('at') && entry.fa.endsWith('ات') &&
        whole?.fa === entry.fa.slice(0, -2) + 'ته') return { fa: entry.fa, wins: true };
    return { fa: entry.fa, wins: !whole || (whole.cost ?? 0) > DICT_CONFIDENT };
  }
  if (!hit) return null;
  // When neither spelling contains final heh, prefer an explicit
  // lexical stem to a weak dictionary match that ignores the ending.
  if (entry && hit.cost <= DICT_CONFIDENT && whole && (whole.cost ?? 0) > DICT_CONFIDENT &&
      !whole.fa.endsWith('ه') && !hit.fa.endsWith('ه') && !EZAFE_STEM_BLOCKLIST.has(hit.fa)) {
    return { fa: hit.fa, wins: true };
  }
  // A silent ayn inside a strong whole-word match is not an ending.
  // Stripping both it and final heh would change the lexical stem.
  if (!entry && whole && (whole.cost ?? 1) <= DICT_CONFIDENT && whole.fa.endsWith('ه') &&
      whole.fa.includes('ع') && whole.fa.slice(0, -1).replace('ع', '') === hit.fa) return null;
  // Before an indefinite adjective, prefer the noun with unwritten
  // Ezafe over a participle formed by adding a final heh.
  if (!ctx.typedEh && ctx.beforeAdjective && ctx.nextKey?.endsWith('i') &&
      hit.cost <= DICT_CONFIDENT && whole?.fa === hit.fa + 'ه' &&
      (/[تد]$/.test(hit.fa) || (entry && ctx.nextKey.endsWith('ayi') && entry.fa === hit.fa))) {
    return { fa: hit.fa, wins: true };
  }
  if (!entry && stem.length >= 3 && !/([a-z])\1$|[aeiouy]$/.test(stem) &&
      hit.cost <= DICT_CONFIDENT && /(.)\1$/.test(hit.fa)) {
    const direct = transliterate(stem).text;
    if (hit.fa === direct + direct.slice(-1)) return { fa: direct, wins: true };
  }
  if (hit.cost > DICT_CONFIDENT) {
    // Long stems with multiple short vowels can have a higher fit cost.
    // Use them when the whole word fits worse (daneshgahe tehran → دانشگاه تهران).
    if (hit.cost > DICT_FALLBACK || EZAFE_STEM_BLOCKLIST.has(hit.fa)) return null;
    return { fa: hit.fa, wins: !whole || (whole.cost ?? 0) > hit.cost };
  }
  // A time expression makes بعد/قبل with Ezafe unambiguous (bade nahar → بعد ناهار).
  if (TEMPORAL_READINGS.includes(hit.fa) && temporalContext(ctx)) return { fa: hit.fa, wins: true };
  // A stem adjective can carry its own Ezafe (sorkhe man → سرخ من).
  // Apply the usual penalty if the whole word is itself an adjective (taze → تازه).
  const adjectiveStem = ADJECTIVES.has(hit.fa) && !(whole && ADJECTIVES.has(whole.fa));
  const p = adjectiveStem ? Math.min(penalty, EZAFE_PENALTY_BEFORE_ADJECTIVE) : penalty;
  return { fa: hit.fa, wins: !EZAFE_STEM_BLOCKLIST.has(hit.fa) && hit.score + p < (whole?.score ?? Infinity) };
}
