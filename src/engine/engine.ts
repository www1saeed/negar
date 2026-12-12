/**
 * Pinglish → Persisch Pipeline
 *
 *   1. Tokenisierung           (tokenizer.ts)
 *   2. Gruppierung             mi + Verb, Wort + ha/ast/tar, Ezafe, Bindestrich-Komposita
 *   3. Gelernte Korrekturen    (Lookup-Funktion aus der Persistenzschicht, kontextsensitiv)
 *   4. Lexikon → Morphologie → regelbasierte Transliteration
 *   5. Orthografie             ZWNJ-Bereinigung, persische Ziffern & Satzzeichen
 *
 * Ergebnis ist eine Liste von Segmenten; concat(segment.auto) = Ausgabetext.
 * Jedes Segment kennt seine Pinglish-Quelle (src) und seinen Lern-Schlüssel (key).
 */
import { canonical, endsWithE } from './canonical';
import { ADJECTIVES } from './adjectives';
import { getDictionary, getVerbStems, pinglishSkeleton, type Dictionary } from './dictionary';
import { DEFAULT_LEXICON, withDictionary, withStems, type LexLookup } from './lexicon';
import {
  analyzeNoun,
  analyzeVerb,
  analyzeVerbWithStems,
  AUX_FA,
  DETACHED_SUFFIXES,
  splitUnknownMiVerb,
  type AstMode,
} from './morphology';
import { cleanZwnj, mapPunctuation, normalizeChars, toPersianDigits, ZWNJ } from './orthography';
import { isKnownPair } from './pairs';
import { tokenize, type RawToken } from './tokenizer';
import { transliterate } from './translit';

export type SegmentKind = 'word' | 'space' | 'punct' | 'number' | 'raw' | 'end';
export type SegmentSource = 'learned' | 'stem' | 'lexicon' | 'dictionary' | 'morph' | 'rule' | 'raw';

export interface Segment {
  kind: SegmentKind;
  /** Pinglish-Quelltext (inkl. zusammengefasster Trennzeichen, z. B. "mi rawam"). */
  src: string;
  /** Angezeigter Auto-Wert (gelernt oder berechnet). */
  auto: string;
  /** Berechneter Wert ohne gelernte Korrekturen. */
  base: string;
  /** Kanonischer Lern-Schlüssel (nur Wörter). */
  key?: string;
  /** Schlüssel des vorherigen Worts (Kontext). */
  prevKey?: string;
  /** Schlüssel des folgenden Worts (Kontext, z. B. bade ‹saba›). */
  nextKey?: string;
  candidates: string[];
  source?: SegmentSource;
  /** Originalschreibung in lateinischen Buchstaben ("englisch lassen", nur Wörter). */
  latin?: string;
}

export type LearnedLookup = (key: string, prevKey?: string, nextKey?: string) => string | undefined;

export interface ConvertOptions {
  lookup?: LearnedLookup;
  astMode?: AstMode;
  persianDigits?: boolean;
  lexicon?: LexLookup;
  /** Als Wortstamm gelernte Korrekturen (kanonischer Schlüssel → persisch). */
  stems?: ReadonlyMap<string, string>;
  /** Großes Wörterbuch (Standard: eingebautes Wörterbuch; null schaltet es ab). */
  dictionary?: Dictionary | null;
}

interface WordResult {
  fa: string;
  alts: string[];
  source: SegmentSource;
  /** Lesarten, die fast so gut passen, dass ein Wortpaar zwischen ihnen entscheiden darf. */
  pairAlts?: string[];
}

/** Score-Abstand zum besten Wörterbuch-Treffer, bis zu dem ein Wortpaar umstimmen darf. */
const PAIR_MARGIN = 0.35;

const PREFIX_FA: Record<string, string> = { mi: 'می' + ZWNJ, nemi: 'نمی' + ZWNJ };
/** Wörter auf -e, nach denen "am/i/ast…" kein Hilfsverb ist. */
const NO_AUX_AFTER = new Set(['ke', 'che', 'ye', 'be', 'se', 'ne', 'de', 'na']);
const MAX_CANDIDATES = 9;

function uniq(values: string[], exclude?: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (!v || v === exclude || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

/** Mindestlänge eines Stamms für die freie Präfix-Regel (nicht für Endungen der Morphologie). */
const MIN_PREFIX_STEM = 3;

/**
 * Freie Präfix-Regel für gelernte Stämme: längster Stamm, mit dem das Wort beginnt,
 * plus der Rest als eigene Silbe (tarahan → طراح + ان, tarahe → طراح + ه).
 */
function applyStemPrefix(c: string, stems: ReadonlyMap<string, string> | undefined): string | null {
  if (!stems?.size) return null;
  let best: string | null = null;
  for (const key of stems.keys()) {
    if (key.length < MIN_PREFIX_STEM || key.length >= c.length || !c.startsWith(key)) continue;
    if (!best || key.length > best.length) best = key;
  }
  if (!best) return null;
  const rest = c.slice(best.length);
  return stems.get(best)! + (STEM_VOWEL_TAIL[rest] ?? transliterate(rest).text);
}

/** Einzelvokal hinter einem Stamm (allein transliteriert ergäbe er die Wortanfangsform اِ/ای/او). */
const STEM_VOWEL_TAIL: Record<string, string> = { e: 'ه', i: 'ی', u: 'و', o: 'و' };

/**
 * Bis zu diesen Alignment-Kosten gilt ein Wörterbuch-Treffer als sicher und wird
 * automatisch eingesetzt; darüber erscheint er nur in der Auswahlleiste.
 */
const DICT_CONFIDENT = 0.8;
/** Letzte Stufe vor der reinen Regel: ein echtes Wort mit etwas höheren Kosten ist besser als ein Nicht-Wort. */
const DICT_FALLBACK = 1.6;

/** Bester sicherer Wörterbuch-Treffer für einen Pinglish-Schlüssel. */
function dictBest(dict: Dictionary | null | undefined, c: string): string | undefined {
  const best = dict?.lookup(c, 1)[0];
  return best && best.cost <= DICT_CONFIDENT ? best.fa : undefined;
}

/** Transliteration, die gelernte Wortstämme und das Wörterbuch berücksichtigt (für Nomen-Stämme vor Suffixen). */
const stemAwareTranslit = (lex: LexLookup) => (s: string) =>
  lex.stems?.get(s) ?? applyStemPrefix(s, lex.stems) ?? dictBest(lex.dict, s) ?? transliterate(s).text;

/** Lexikon, das unbekannte Stämme im Wörterbuch nachschlägt (nazaram → نظر + م). */
const dictStemLex = (lex: LexLookup): LexLookup => ({
  ...lex,
  get: (key) => {
    const entry = lex.get(key);
    if (entry) return entry;
    const fa = pinglishSkeleton(key).length >= 2 ? dictBest(lex.dict, key) : undefined;
    return fa ? { fa, alts: [] } : undefined;
  },
});

/** Aufschlag für die Lesart Stamm + Ezafe: Sie muss klar besser passen als das ganze Wort. */
const EZAFE_PENALTY = 0.25;
/**
 * Stämme, die eine Ezafe-Trennung nie automatisch wählt (vulgär bzw. bei knapper
 * Entscheidung irreführend: kase bozorg → کاسه بزرگ, nicht کس بزرگ). Sie bleiben Kandidaten.
 */
const EZAFE_STEM_BLOCKLIST: ReadonlySet<string> = new Set(['کس', 'کیر', 'کون']);

/** Vor einem Adjektiv ist ein Ezafe sehr wahrscheinlich: Bei gleich guter Passung gewinnt der Stamm. */
const EZAFE_PENALTY_BEFORE_ADJECTIVE = 0;

/**
 * Angehängtes Ezafe (morede → مورد, esme → اسم): Nach einem Konsonanten wird es nicht
 * geschrieben. Liefert die Schreibung des Stamms und ob diese Lesart klar besser passt als das
 * ganze Wort (Wörterbuch-Score inkl. Häufigkeit). Nur aufrufen, wenn ein Wort folgt.
 */
/** Feste Wortpaare, in denen ein Lexikon-Wort eine andere Lesart hat (Schlüssel: „wort folgewort“). */
/** Nouns after which felan is the determiner فلان (felan shakhs → فلان شخص). */
const FELAN_NOUNS = [
  'shakhs', 'kas', 'kasi', 'adam', 'agha', 'aghaye', 'khanum', 'ja', 'jaye', 'chiz', 'chizi',
  'ruz', 'saat', 'tarikh', 'shahr', 'khiaban', 'mahale', 'sherkat', 'felan',
];

const LEXICON_PAIRS: ReadonlyMap<string, string> = new Map([
  ['doste gol', 'دسته'],
  // nane barbari → نان بربری (nane allein bleibt ننه)
  ['nane barbari', 'نان'],
  ['nane sangak', 'نان'],
  ['nane lavash', 'نان'],
  ['nane taftun', 'نان'],
  ['nane بربری', 'نان'],
  ['nane سنگک', 'نان'],
  ['nane لواش', 'نان'],
  ['nane تافتون', 'نان'],
  // felan before a noun is the determiner فلان ("so-and-so"), otherwise the adverb فعلاً (#36)
  ...FELAN_NOUNS.map((n): [string, string] => [`felan ${canonical(n)}`, 'فلان']),
]);

/** Lesart nach einem bestimmten Wort (Schlüssel: „vorher wort“): dar asal → در اصل. */
const LEXICON_AFTER: ReadonlyMap<string, string> = new Map([
  // after a preposition or "and", felan is the determiner: be felan, felan va felan (#36)
  ...['be', 'az', 'ba', 'va', 'o', 'felan'].map((w): [string, string] => [`${w} felan`, 'فلان']),
  ['dar asal', 'اصل'],
  ['در asal', 'اصل'],
  ['nane barbari', 'بربری'],
  ['نان barbari', 'بربری'],
]);

/** Lesart als Attribut nach einem Nomen mit Ezafe: hafteye gozashte → گذشته (sonst گذاشته). */
const LEXICON_AFTER_NOUN: ReadonlyMap<string, string> = new Map([['gozashte', 'گذشته']]);

/**
 * Zeitwörter mit Ezafe, nach denen gozashte Attribut ist (sale gozashte → سال گذشته).
 * Nach anderen Nomen bleibt es Prädikat: ruye miz ye name gozashte → نامه گذاشته.
 */
const TIME_NOUNS_EZAFE = new Set([
  'sale', 'mahe', 'hafteye', 'ruze', 'shabe', 'sobhe', 'asre', 'bare', 'dafeye', 'nobate',
  'gharne', 'daheye', 'doreye', 'zamane', 'jalaseye', 'zemestane', 'tabestane', 'bahare', 'paeize', 'paize',
  'salhaye', 'mahhaye', 'haftehaye', 'ruzhaye', 'shabhaye', 'saate', 'dighe', 'daghigheye',
]);

/** Ein ausdrückliches Hilfsverb folgt: das „ist“ steht schon da (abie ast → آبی است). */
const COPULA_KEYS = new Set(['ast', 'hast', 'nist', 'bud', 'nabud']);
const COPULA_FA = new Set(['است', 'هست', 'نیست', 'بود', 'نبود']);
const copulaNext = (ctx: WordContext) =>
  (ctx.nextKey !== undefined && COPULA_KEYS.has(ctx.nextKey)) || (ctx.nextFa !== undefined && COPULA_FA.has(ctx.nextFa));

/** Kein Wort folgt und kein Hilfsverb hängt dran: dann kann -e/-ie „ist“ sein (u doste → دوسته). */
function endOfClause(ctx: WordContext, preferVerb: boolean): boolean {
  return !preferVerb && ctx.nextKey === undefined && ctx.nextFa === undefined && !ctx.ezafeNext;
}

/** Führt ein Lexikon-Eintrag für einen Anfang von c eine Lesart, mit der die Verbform beginnt? */
function lexiconListsStem(c: string, verb: string, lex: LexLookup): boolean {
  for (let k = c.length - 1; k >= 3; k--) {
    const e = lex.get(c.slice(0, k));
    if (e) return e.alts.some((a) => verb.startsWith(a));
  }
  return false;
}

/** Lexikon-Einträge, die als umgangssprachliche Verlaufsform dienen (dare → داره). */
const PROGRESSIVE_AUX: ReadonlySet<string> = new Set(['dare']);

/** Lesarten wie بعد/قبل, die nur vor Zeitwörtern oder vor از passen (bade nahar → بعد ناهار). */
const TEMPORAL_READINGS = ['بعد', 'قبل'];

/** Zeitwörter und Ereignisse, vor denen بعد/قبل mit Ezafe steht (bade nahar → بعد ناهار). */
const TIME_WORDS: ReadonlySet<string> = new Set(
  `ناهار شام صبحانه صبح ظهر عصر شب روز امروز دیروز فردا جنگ مدرسه کار درس کلاس امتحان دانشگاه
   مهمانی مهمونی تعطیلات تعطیلی عید سال ماه هفته ساعت دقیقه غذا ازدواج انقلاب مرگ فوت تولد سفر
   جلسه نماز بازی فیلم کنسرت عمل ظهور اینکه آن این`.split(/\s+/).filter(Boolean),
);

/**
 * Wählt unter den Lexikon-Lesarten eines Stamms (bad → بد | بعد | باد) die zum Kontext passende:
 * بعد/قبل nur vor Zeitwörtern oder از; ohne Nomen davor eher ein Nomen als ein Adjektiv
 * (bade saba → باد صبا, aber gole sorkhe man → سرخ).
 */
/** Wörter nach „Körperteil + Pronomen“: dard, shekast, zakhm … (paye man dard mikonad → پای من). */
const BODY_CONTEXT: ReadonlySet<string> = new Set(
  `درد دردم دردش شکست شکسته زخم زخمی ورم پیچ پیچید خواب سرد گرم لرزید لرزه خسته خون`.split(/\s+/),
);

/** Pronomen: bade man → بعد من, aber kare bade man → کار بد من (Attribut eines Nomens). */
const PRONOUNS: ReadonlySet<string> = new Set(['من', 'تو', 'او', 'اون', 'ما', 'شما', 'ایشان', 'اونا']);

/**
 * Passt بعد/قبل hier? Vor Zeitwörtern immer; vor Pronomen und vor از nur, wenn kein Nomen mit
 * Ezafe davor steht (in kare bad az nazare man → بد: bad gehört zu kare).
 */
function temporalContext(ctx: WordContext): boolean {
  if (ctx.nextFa && TIME_WORDS.has(ctx.nextFa)) return true;
  if (ctx.afterNoun) return false;
  return ctx.nextKey === 'az' || (ctx.nextFa !== undefined && PRONOUNS.has(ctx.nextFa));
}

function chooseReading(readings: string[], ctx: WordContext): string {
  if (temporalContext(ctx)) {
    const temporal = readings.find((r) => TEMPORAL_READINGS.includes(r));
    if (temporal) return temporal;
  }
  const pool = readings.filter((r) => !TEMPORAL_READINGS.includes(r));
  const list = pool.length ? pool : readings;
  if (!ctx.afterNoun) return list.find((r) => !ADJECTIVES.has(r)) ?? list[0];
  return list[0];
}

/** بعد/قبل für bade az, bad az, baad az: vor از kein Ezafe, aber umgangssprachlich „nach“. */
function temporalBeforeAz(c: string, lex: LexLookup, typedEh = false): string | null {
  // badeh az angur → باده: ein getipptes -eh ist das ه, kein Ezafe
  const keys = [c, ...(!typedEh && /[^aeiou']e$/.test(c) ? [c.slice(0, -1)] : [])];
  for (const key of keys) {
    const entry = lex.get(key);
    const r = entry && [entry.fa, ...entry.alts].find((x) => TEMPORAL_READINGS.includes(x));
    if (r) return r;
  }
  return null;
}

/**
 * Ezafe nach einem Stamm auf Vokal: Stamm ohne -ye, dann ی anhängen (hava → هوا → هوای).
 * Nur Stämme, die auf ا oder و enden; dieselben Regeln wie beim Konsonanten-Fall.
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
  // Lexikon-Stamm (kuratiert): ruya → رویا → رویای, chay → چای (chaye dagh → چای داغ)
  const lexStem = lex.get(stem)?.fa;
  if (lexStem && /[او]$/.test(lexStem)) return { fa: lexStem + 'ی', wins: true };
  const lexWithY = lex.get(c.slice(0, -1))?.fa;
  if (lexWithY && /[او]ی$/.test(lexWithY)) return { fa: lexWithY, wins: true };
  const dict = lex.dict;
  if (!dict) return null;
  const entry = lex.get(stem);
  const hit = entry ? dict.lookup(stem).find((m) => m.fa === entry.fa) : dict.lookup(stem, 1)[0];
  if (!hit) {
    // nur Vokale (âvâ → آوا): das Skelett ist leer, also die Regel-Schreibung exakt prüfen
    const t = transliterate(stem);
    const exact = [t.text, ...t.candidates].find((v) => /[او]$/.test(v) && dict.has(v));
    return exact ? { fa: exact + 'ی', wins: !whole } : null;
  }
  if (hit.cost > DICT_CONFIDENT || !/[او]$/.test(hit.fa)) return null;
  // Das -ye ist ausgeschrieben: vor einem Adjektiv gilt kein kleinerer Aufschlag
  // (paye bozorg-e miz → پایه بزرگ میز); nur ein Adjektiv-Stamm trägt das Ezafe selbst.
  const adjectiveStem = ADJECTIVES.has(hit.fa) && !(whole && ADJECTIVES.has(whole.fa));
  // Pronomen + ein Wort, das zu einem Körperteil passt: paye man dard mikonad → پای من.
  // Ein Pronomen allein reicht nicht (paye man az felz ast → پایه من).
  const bodyContext =
    ctx.nextFa !== undefined && PRONOUNS.has(ctx.nextFa) && ctx.afterNextFa !== undefined && BODY_CONTEXT.has(ctx.afterNextFa);
  const p = adjectiveStem || bodyContext ? EZAFE_PENALTY_BEFORE_ADJECTIVE : Math.max(penalty, EZAFE_PENALTY);
  // andere Stämme mit ihrem Ezafe als Kandidaten: abruye → آبروی | ابروی
  const alts = dict
    .lookup(stem)
    .filter((m) => m.fa !== hit.fa && /[او]$/.test(m.fa) && m.cost <= DICT_FALLBACK)
    .map((m) => m.fa + 'ی');
  return { fa: hit.fa + 'ی', wins: hit.score + p < (whole?.score ?? Infinity), alts };
}

/** Bis zu dieser Kosten gilt das ganze Wort auf -ie/-iye als eigenes Wort (hediye → هدیه, nazariye → نظریه). */
const I_EZAFE_WHOLE_KEEP = 1.0;

/**
 * Ezafe nach einem Stamm auf -i: abie / abiye → آبی (das Ezafe nach ی wird nicht geschrieben).
 * Der Stamm ist ein Lexikon-Wort auf ی (farsi → فارسی), ein sicheres Wörterbuch-Wort auf ی
 * (kashi → کاشی), oder ein Wort + ی (iran → ایرانی, tarikh → تاریخی), denn solche Ableitungen
 * fehlen im Wörterbuch. `derived` markiert den letzten Fall.
 */
function iEzafeStem(
  c: string,
  lex: LexLookup,
  whole: { fa: string; score: number; cost?: number } | undefined,
): { fa: string; wins: boolean; alts?: string[]; derived?: boolean } | null {
  const stem = c.replace(/y?e$/, '');
  if (stem.length < 3) return null;
  const learned = lex.stems?.get(stem);
  if (learned) return /ی$/.test(learned) ? { fa: learned, wins: true } : null;
  // ein gut passendes ganzes Wort bleibt: hediye → هدیه, ghaziye → قضیه
  const wins = !whole || (whole.cost ?? 0) > I_EZAFE_WHOLE_KEEP;
  const lexStem = lex.get(stem)?.fa;
  if (lexStem && /ی$/.test(lexStem)) return { fa: lexStem, wins };
  const dict = lex.dict;
  if (!dict) return null;
  const hit = dict.lookup(stem, 1)[0];
  // ein belegtes Wort auf ی geht einer gebauten Ableitung vor: kashie divar → کاشی, nicht کش + ی
  if (hit && hit.cost <= DICT_CONFIDENT && /ی$/.test(hit.fa)) return { fa: hit.fa, wins };
  // Wort + ی: der Grundteil muss ein sicheres Wort sein, das nicht auf einen Vokalbuchstaben endet
  const baseKey = stem.slice(0, -1);
  if (baseKey.length < 2) return null;
  const baseLex = lex.get(baseKey)?.fa;
  const baseHit = baseLex ? undefined : dict.lookup(baseKey, 1)[0];
  const base = baseLex ?? (baseHit && baseHit.cost <= DICT_CONFIDENT ? baseHit.fa : undefined);
  if (!base || /[اوهی]$/.test(base)) return null;
  return { fa: base + 'ی', wins, derived: true };
}

function ezafeStem(
  c: string,
  lex: LexLookup,
  whole: { fa: string; score: number; cost?: number } | undefined,
  penalty: number,
  ctx: WordContext = {},
): { fa: string; wins: boolean; alts?: string[] } | null {
  // geschriebenes Ezafe nach a/o/u: havaye bad → هوای بد, paye man → پای من
  if (/[aou]ye$/.test(c)) return vowelEzafeStem(c, lex, whole, penalty, ctx);
  // nach -i: abie, abiye → آبی; farsie → فارسی
  if (/[^aeiou']i(?:ye|e)$/.test(c)) return iEzafeStem(c, lex, whole);
  // sonst nur Konsonant + e; -eye ist das geschriebene Ezafe nach ه (khaneye → خانه‌ی)
  // abe sard → آب سرد: auch kurze Stämme, sie müssen denselben Score-Vergleich bestehen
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
  // Lexikon-Wort, das nicht im Wörterbuch steht (kuchik → کوچیک): gilt, wenn das ganze
  // Wort kein sicherer Treffer ist (kuchike man → کوچیک من)
  if (!hit && entry && !EZAFE_STEM_BLOCKLIST.has(entry.fa)) {
    return { fa: entry.fa, wins: !whole || (whole.cost ?? 0) > DICT_CONFIDENT };
  }
  if (!hit) return null;
  if (hit.cost > DICT_CONFIDENT) {
    // längere Stämme mit mehreren kurzen a kosten mehr (daneshgah → دانشگاه 0.9): sie gelten,
    // wenn das ganze Wort keinen besseren Treffer hat (daneshgahe tehran → دانشگاه تهران)
    if (hit.cost > DICT_FALLBACK || EZAFE_STEM_BLOCKLIST.has(hit.fa)) return null;
    return { fa: hit.fa, wins: !whole || (whole.cost ?? 0) > hit.cost };
  }
  // vor einem Zeitwort ist بعد/قبل mit Ezafe eindeutig (bade nahar → بعد ناهار)
  if (TEMPORAL_READINGS.includes(hit.fa) && temporalContext(ctx)) return { fa: hit.fa, wins: true };
  // Ein Adjektiv trägt das Ezafe selbst (sorkhe man → سرخ من): wie vor einem Adjektiv,
  // außer das ganze Wort ist selbst ein Adjektiv (taze → تازه).
  const adjectiveStem = ADJECTIVES.has(hit.fa) && !(whole && ADJECTIVES.has(whole.fa));
  const p = adjectiveStem ? Math.min(penalty, EZAFE_PENALTY_BEFORE_ADJECTIVE) : penalty;
  return { fa: hit.fa, wins: !EZAFE_STEM_BLOCKLIST.has(hit.fa) && hit.score + p < (whole?.score ?? Infinity) };
}

export interface WordContext {
  /** Ein Wort (kein Verb) folgt und die Eingabe endet nicht auf -eh: ein angehängtes Ezafe ist möglich. */
  ezafeNext?: boolean;
  /** Ein Verb folgt: kein Ezafe (pare shod → پاره شد), der Stamm bleibt aber als Kandidat. */
  ezafeCandidateOnly?: boolean;
  /** Das Folgewort ist ein Adjektiv (gole sorkh → گل سرخ). */
  beforeAdjective?: boolean;
  /** Schlüssel und persische Form des Folgeworts (für bade nahar → بعد ناهار, bade az → بعد از). */
  nextKey?: string;
  nextFa?: string;
  /** Persische Form des Wortes nach dem Folgewort (paye man dard → درد). */
  afterNextFa?: string;
  /** Davor steht ein Nomen mit Ezafe (gole sorkhe → das Wort ist dessen Attribut). */
  afterNoun?: boolean;
  /** Die Eingabe endet auf -eh (badeh): das ه gehört zum Wort, kein Ezafe. */
  typedEh?: boolean;
  /** Das Wort davor: Lern-Schlüssel oder persische Schreibung (dar asal, نان barbari). */
  prevWord?: string;
  /**
   * Für dare: Lesart als Verb داره behalten – ein Präsens mit mi- folgt (dare dars mikhune)
   * oder ein Subjekt steht davor und kein anderes Verb folgt (in ketab dare aks).
   */
  keepProgressive?: boolean;
  /** Only punctuation, a line break or the end of the text follows (no word, number or literal). */
  clauseEnd?: boolean;
}

export function convertWord(c: string, lex: LexLookup, astMode: AstMode, preferVerb = false, ctx: WordContext = {}): WordResult {
  if (!c) return { fa: '', alts: [], source: 'rule' };
  const t = transliterate(c);
  const dict = lex.dict;
  const hits = dict ? dict.lookup(c) : [];
  const hitFa = hits.map((h) => h.fa);
  // getippter Vokal am Anfang: die Lesart ohne ihn bleibt wählbar (abad → ابد | بعد)
  if (dict && /^[aeo][^aeiou']/.test(c)) {
    const dropped = dict.lookup(c.slice(1), 2).map((h) => h.fa).filter((f) => !hitFa.includes(f));
    hitFa.splice(Math.min(3, hitFa.length), 0, ...dropped);
  }
  const extra = [...hitFa, t.text, ...t.candidates.slice(0, 4)];
  const entry = lex.get(c);
  const verb = analyzeVerb(c, astMode);

  if (preferVerb && verb) return { fa: verb, alts: entry ? [entry.fa, ...entry.alts] : [], source: 'morph' };
  if (ctx.nextKey === 'az' && !ctx.afterNoun) {
    const temporal = temporalBeforeAz(c, lex, ctx.typedEh);
    if (temporal) return { fa: temporal, alts: [...(entry ? [entry.fa, ...entry.alts] : []), ...extra], source: 'morph' };
  }
  // umgangssprachliche Verlaufsform داره nur mit einem mi-Verb im Satz (dare dars mikhune);
  // sonst ist dare + Wort das Ezafe: dare khane → در خانه
  if (entry && PROGRESSIVE_AUX.has(c) && ctx.ezafeNext && !ctx.keepProgressive) {
    const stem = lex.get(c.slice(0, -1));
    if (stem) return { fa: stem.fa, alts: [entry.fa, ...stem.alts, ...entry.alts, ...extra], source: 'morph' };
  }
  if (entry) {
    // feste Wortpaare: doste gol → دسته گل (nicht دوست)
    const pair =
      (ctx.nextKey !== undefined ? LEXICON_PAIRS.get(c + ' ' + ctx.nextKey) : undefined) ??
      (ctx.nextFa !== undefined ? LEXICON_PAIRS.get(c + ' ' + ctx.nextFa) : undefined) ??
      (ctx.prevWord !== undefined ? LEXICON_AFTER.get(ctx.prevWord + ' ' + c) : undefined) ??
      (ctx.afterNoun && ctx.prevWord !== undefined && TIME_NOUNS_EZAFE.has(ctx.prevWord)
        ? LEXICON_AFTER_NOUN.get(c)
        : undefined);
    if (pair) return { fa: pair, alts: [entry.fa, ...entry.alts.filter((a) => a !== pair), ...extra], source: 'lexicon' };
    // vor einem (Hilfs-)Verb gewinnt ein Partizip unter den Lesarten: goshte budam → گشته بودم
    if ((preferVerb || ctx.ezafeCandidateOnly) && dict) {
      const past = getVerbStems().past;
      const isParticiple = (f: string) => f.endsWith('ه') && past.has(f.slice(0, -1));
      const participle = isParticiple(entry.fa) ? undefined : entry.alts.find(isParticiple);
      if (participle) {
        return { fa: participle, alts: [entry.fa, ...entry.alts.filter((a) => a !== participle), ...extra], source: 'morph' };
      }
    }
    // am Satzende ist -e „ist“ (u doste → او دوسته), wenn der Eintrag diese Form führt
    const isForm = entry.fa + 'ه';
    if (/e$/.test(c) && endOfClause(ctx, preferVerb) && entry.alts.includes(isForm)) {
      return { fa: isForm, alts: [entry.fa, ...entry.alts.filter((a) => a !== isForm), ...extra], source: 'lexicon' };
    }
    return { fa: entry.fa, alts: [...entry.alts, ...extra], source: 'lexicon' };
  }
  if (verb) return { fa: verb, alts: extra, source: 'morph' };

  const stems = dict ? getVerbStems() : null;
  const miVerb = stems && analyzeVerbWithStems(c, stems, astMode, true);
  if (miVerb) return { fa: miVerb, alts: extra, source: 'morph' };

  // -ie ohne Folgewort ist umgangssprachlich „ist“: lebase man abie → آبیه (mit Folgewort: Ezafe)
  // -ie vor einem Hilfsverb: das „ist“ steht schon da (abie ast → آبی است)
  if (/[^aeiou'](ie|iye)$/.test(c) && copulaNext(ctx)) {
    const stemI = iEzafeStem(c, lex, hits[0]);
    if (stemI?.wins && (ADJECTIVES.has(stemI.fa) || stemI.derived)) return { fa: stemI.fa, alts: extra, source: 'morph' };
  }
  // nur bei Adjektiven: yek kashie → یک کاشی bleibt (kein „ist“ an einem Nomen)
  if (/[^aeiou']ie$/.test(c) && endOfClause(ctx, preferVerb)) {
    const stemI = iEzafeStem(c, lex, hits[0]);
    if (stemI?.wins && (ADJECTIVES.has(stemI.fa) || stemI.derived)) return { fa: stemI.fa + 'ه', alts: [stemI.fa, ...extra], source: 'morph' };
  }

  // Colloquial copula: at the end of a clause a typed -e after a consonant means "is"
  // (khube → خوبه, garme → گرمه, chetore → چطوره); an Ezafe cannot end a clause. Words that
  // are themselves written with a final ه keep it (hafte → هفته, kenare → کناره) (#36).
  if (/[^aeiouy']e$/.test(c) && c.length >= 4 && ctx.clauseEnd && endOfClause(ctx, preferVerb)) {
    const written = hits.some((h) => h.cost <= DICT_CONFIDENT && h.fa.endsWith('ه'));
    const base = c.slice(0, -1);
    const baseFa = lex.get(base)?.fa ?? dictBest(dict, base);
    if (!written && baseFa && !baseFa.endsWith('ه') && !baseFa.includes(' ')) {
      return { fa: baseFa + 'ه', alts: [baseFa, ...extra], source: 'morph' };
    }
  }

  // angehängtes Ezafe: morede in → مورد این. Die jeweils andere Lesart bleibt wählbar.
  // Ist das ganze Wort selbst ein Adjektiv (zende bad → زنده بد), gilt der normale Aufschlag.
  const penalty =
    ctx.beforeAdjective && !(hits[0] && ADJECTIVES.has(hits[0].fa)) ? EZAFE_PENALTY_BEFORE_ADJECTIVE : EZAFE_PENALTY;
  const ezafe = ctx.ezafeNext || ctx.ezafeCandidateOnly ? ezafeStem(c, lex, hits[0], penalty, ctx) : null;
  if (ezafe?.wins && ctx.ezafeNext) return { fa: ezafe.fa, alts: [...(ezafe.alts ?? []), ...extra], source: 'morph' };
  if (ezafe) for (const list of [hitFa, extra]) list.splice(1, 0, ezafe.fa, ...(ezafe.alts ?? []));
  // Stamm eines angehängten Ezafe nach Konsonant (daste rast → دست): ein Wortpaar darf entscheiden.
  // Nicht beim geschriebenen -ye und nicht vor einem Verb: dort entscheiden die Kontextregeln.
  const ezafeForPairs = ezafe && ctx.ezafeNext && /[^aeiou']e$/.test(c) && !/i(?:y)?e$/.test(c) ? ezafe.fa : undefined;
  // geschriebenes Ezafe nach Vokal (paye man): die Kontextregeln aus #18 entscheiden, keine Paare
  const pairsAllowed = !/[aeiou]ye$/.test(c);

  // Vergangenheitsform, deren Stamm der Lexikon-Eintrag als Lesart führt: goshtam → گشتم
  // (gosht = گوشت | گشت), nicht گوشتم
  if (stems) {
    const past = analyzeVerbWithStems(c, stems, astMode, false, true);
    if (past && lexiconListsStem(c, past, lex)) return { fa: past, alts: extra, source: 'morph' };
  }

  // Nomen mit Suffix auf einem Lexikon-Stamm (ketabam → کتابم)
  const translit = stemAwareTranslit(lex);
  const noun = analyzeNoun(c, lex, translit);
  if (noun) return { fa: noun, alts: extra, source: 'morph' };

  const stem = applyStemPrefix(c, lex.stems);
  if (stem) return { fa: stem, alts: extra, source: 'morph' };

  // ganzes Wort im Wörterbuch (nazar → نظر, fatemeh → فاطمه)
  const best = hits[0];
  if (best && best.cost <= DICT_CONFIDENT) {
    // eine plausible Vergangenheitsform geht einem ähnlich geschriebenen Wort vor:
    // bastam → بستم (nicht der Name بسطام, der als Alternative bleibt)
    const pastVerb = analyzeVerbWithStems(c, stems!, astMode, false, true);
    if (pastVerb && pastVerb !== best.fa) return { fa: pastVerb, alts: extra, source: 'morph' };
    return {
      fa: best.fa,
      alts: [...hitFa.slice(1), t.text, ...t.candidates.slice(0, 4)],
      source: 'dictionary',
      pairAlts: pairsAllowed ? closeHits(hits, best, ezafeForPairs) : undefined,
    };
  }

  if (dict) {
    // Nomen mit Suffix auf einem Wörterbuch-Stamm (nazaram → نظرم), Verben ohne می‌
    const dictNoun = analyzeNoun(c, dictStemLex(lex), translit);
    if (dictNoun) return { fa: dictNoun, alts: extra, source: 'morph' };
    const otherVerb = analyzeVerbWithStems(c, stems!, astMode, false);
    if (otherVerb) return { fa: otherVerb, alts: extra, source: 'morph' };
  }

  const mi = splitUnknownMiVerb(c);
  if (mi) return { fa: mi.prefixFa + translit(mi.rest), alts: extra, source: 'morph' };

  // Regel: eine Variante, die ein echtes Wort ist, hat Vorrang
  const known = dict ? [t.text, ...t.candidates].find((v) => dict.has(v)) : undefined;
  if (known) return { fa: known, alts: [...hitFa, t.text, ...t.candidates], source: 'dictionary' };
  if (best && best.cost <= DICT_FALLBACK) {
    return {
      fa: best.fa,
      alts: [...hitFa.slice(1), t.text, ...t.candidates],
      source: 'dictionary',
      pairAlts: pairsAllowed ? closeHits(hits, best, ezafeForPairs) : undefined,
    };
  }
  return { fa: t.text, alts: [...hitFa, ...t.candidates], source: 'rule' };
}

interface Group {
  words: string[];
  src: string;
}

/** Verb forms of the lexicon that end in a vowel and that analyzeVerb does not recognize. */
const LEXICON_VERB_FORMS = new Set([
  'dari', 'dare', 'bashe', 'bashi', 'boro', 'bego', 'begu', 'hasti', 'nisti', 'mikhay', 'mikhai',
]);

/**
 * Is the word group a verb form (mikhori, mi khori, kardi, khahi, dari)? Then a following ye is
 * the article یه, not a written Ezafe (#36).
 */
function isVerbGroup(groupCanon: string[]): boolean {
  const w = groupCanon.join('');
  return (
    !!analyzeVerb(w, 'zwnj') ||
    LEXICON_VERB_FORMS.has(w) ||
    /^(?:na)?khah(?:am|i|ad|im|id|and)$/.test(w) || // future auxiliary
    /^(?:ne)?mi[a-z']{4,}$/.test(w) // colloquial mi-verbs (mitoni, nemidoni); not mive, mili
  );
}

/** Entscheidet, ob ein Folgewort mit der aktuellen Gruppe verschmolzen wird. */
function shouldMerge(groupCanon: string[], next: string, sepIsHyphen: boolean): boolean {
  const last = groupCanon[groupCanon.length - 1];
  if (groupCanon.length === 1 && (last === 'mi' || last === 'nemi')) return true;
  if (next in DETACHED_SUFFIXES) return true;
  if (next in AUX_FA && endsWithE(last) && last.length >= 3 && !NO_AUX_AFTER.has(last)) return true;
  if (next === 'e' && /[^aeiou']$/.test(last) && last.length >= 2) return true; // Ezafe nach Konsonant
  // Ezafe after a vowel; after a verb, ye is the article یه (vaght kardi ye zang → کردی یه) (#36)
  if (next === 'ye' && /[aeiou]$/.test(last) && last.length >= 2) return !isVerbGroup(groupCanon);
  return sepIsHyphen;
}

/** Fasst Wort-Tokens zu Gruppen zusammen; andere Tokens bleiben einzeln. */
function group(tokens: RawToken[]): (RawToken | Group)[] {
  const out: (RawToken | Group)[] = [];
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.type !== 'word') {
      out.push(tok);
      i++;
      continue;
    }
    const g: Group = { words: [tok.text], src: tok.text };
    const canon = [canonical(tok.text)];
    i++;
    for (;;) {
      const sep = tokens[i];
      const next = tokens[i + 1];
      if (!sep || !next || next.type !== 'word') break;
      if (sep.type !== 'space' && !(sep.type === 'hyphen' && sep.text === '-')) break;
      const nc = canonical(next.text);
      if (!shouldMerge(canon, nc, sep.type === 'hyphen')) break;
      g.words.push(next.text);
      g.src += sep.text + next.text;
      canon.push(nc);
      i += 2;
    }
    out.push(g);
  }
  return out;
}

function convertGroup(words: string[], lex: LexLookup, astMode: AstMode, ctx: WordContext = {}): WordResult {
  const cs = words.map(canonical);
  if (cs.length === 1) {
    if (cs[0] === 'mi' || cs[0] === 'nemi') return { fa: cs[0] === 'mi' ? 'می' : 'نمی', alts: [], source: 'morph' };
    return convertWord(cs[0], lex, astMode, false, ctx);
  }

  let fa = '';
  let source: SegmentSource = 'morph';
  let alts: string[] = [];
  let pending: string | null = null;

  cs.forEach((c, i) => {
    const prev = cs[i - 1];
    if (i === 0) {
      if (c === 'mi' || c === 'nemi') {
        pending = c;
        return;
      }
      const preferVerb = cs[1] !== undefined && cs[1] in AUX_FA;
      // das Hilfsverb der Gruppe als Folgewort: abie ast → آبی‌است
      const r = convertWord(c, lex, astMode, preferVerb, preferVerb ? { nextKey: cs[1] } : {});
      fa = r.fa;
      source = r.source;
      alts = r.alts;
      return;
    }
    if (pending) {
      const joined = pending + c;
      fa =
        analyzeVerb(joined, astMode) ??
        (lex.dict ? analyzeVerbWithStems(joined, getVerbStems(), astMode, true) : null) ??
        PREFIX_FA[pending] + convertWord(c, lex, astMode).fa;
      pending = null;
      return;
    }
    if (c in DETACHED_SUFFIXES) fa += ZWNJ + DETACHED_SUFFIXES[c];
    else if (c in AUX_FA && endsWithE(prev)) fa += (c === 'ast' && astMode === 'space' ? ' ' : ZWNJ) + AUX_FA[c];
    else if (c === 'e') {
      /* Ezafe nach Konsonant wird nicht geschrieben */
    } else if (c === 'ye') fa += fa.endsWith('ه') ? ZWNJ + 'ی' : 'ی';
    else fa += ZWNJ + convertWord(c, lex, astMode).fa;
  });
  if (pending) fa = pending === 'mi' ? 'می' : 'نمی';
  // getrenntes Ezafe (abru ye man): auch die Alternativen des Wortes mit ی anbieten
  if (cs.length === 2 && cs[1] === 'ye') {
    alts = alts.flatMap((a) => (a.endsWith('ه') ? [a + ZWNJ + 'ی'] : /[او]$/.test(a) ? [a + 'ی'] : []));
  }

  // Alternativen: getrennt / zusammengeschrieben / als ein Wort analysiert
  const variants = fa.includes(ZWNJ) ? [fa.split(ZWNJ).join(' '), fa.split(ZWNJ).join('')] : [];
  const glued = convertWord(cs.join(''), lex, astMode).fa;
  const astFlip = fa.includes(ZWNJ + 'است')
    ? fa.replace(ZWNJ + 'است', ' است')
    : fa.includes(' است')
      ? fa.replace(' است', ZWNJ + 'است')
      : '';
  return { fa, alts: [astFlip, ...variants, glued, ...alts], source };
}

/** Persisch geschriebenes Wort (nicht nur Satzzeichen oder Ziffern wie ، ؟ ۱۲). */
const PERSIAN_WORD = /^[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]/;

/** Kurze Verbformen, die analyzeVerb allein nicht als Verb erkennt (Imperativ, Kopula). */
const VERB_WORDS = new Set(['kon', 'sho', 'bash', 'ast', 'hast', 'nist', 'hastam', 'hasti', 'hastim', 'hastid', 'hastand']);
const PERSIAN_VERB = /^(?:ن?می\u200C|(?:است|هست|نیست|شد|شده|شود|کرد|کرده|کن|کند|کنید|بود|باشد)$)/;

type Following = 'none' | 'word' | 'adjective' | 'verb';

/** Nächstes Wort-Element in Richtung `dir` (über Leerzeichen hinweg). */
function adjacent(items: (RawToken | Group)[], idx: number, dir: 1 | -1): Group | RawToken | null {
  for (let j = idx + dir; j >= 0 && j < items.length; j += dir) {
    const it = items[j];
    if ('words' in it) return it;
    if (it.type === 'raw' && PERSIAN_WORD.test(it.text)) return it;
    if (it.type !== 'space') return null;
  }
  return null;
}

const stripPersianPunct = (t: string) => t.replace(/[\u060C\u061B\u061F\u06D4]+$/, '');

/** Folgewort (Schlüssel/Persisch) und ob davor ein Nomen mit Ezafe steht. */
function neighbourContext(
  items: (RawToken | Group)[],
  idx: number,
  lex: LexLookup,
  astMode: AstMode,
): Pick<WordContext, 'nextKey' | 'nextFa' | 'afterNextFa' | 'afterNoun' | 'typedEh' | 'prevWord'> {
  const next = adjacent(items, idx, 1);
  const afterNext = next ? adjacent(items, items.indexOf(next), 1) : null;
  const faOf = (it: Group | RawToken | null) =>
    !it ? undefined : 'words' in it ? resolve(canonical(it.words[0]), lex) : stripPersianPunct(it.text);
  const afterNextFa = faOf(afterNext);
  const prev = adjacent(items, idx, -1);
  let nextKey: string | undefined;
  let nextFa: string | undefined;
  if (next && 'words' in next) {
    nextKey = canonical(next.words[0]);
    nextFa = resolve(nextKey, lex);
  } else if (next) {
    nextFa = stripPersianPunct(next.text);
    if (nextFa === 'از') nextKey = 'az'; // bade از ناهار wie bade az nahar
  }
  let afterNoun = false;
  if (prev && 'words' in prev) {
    const key = prev.words.map(canonical).join('');
    // nur ein Wort mit Ezafe (gole, khaneye, gol e) nimmt ein Attribut: nahar bade saba → باد
    const ezafe = /[^aeiou']e$|ye$/.test(key) && !/eh$/i.test(prev.words[prev.words.length - 1]);
    afterNoun = ezafe && !NO_EZAFE_BEFORE.has(key) && !VERB_WORDS.has(key) && !analyzeVerb(key, astMode);
  } else if (prev) {
    const fa = stripPersianPunct(prev.text);
    // ناهار، bade saba: das Satzzeichen trennt die Wortgruppen
    afterNoun = fa === prev.text && !NO_EZAFE_BEFORE_FA.has(fa) && !PERSIAN_VERB.test(fa);
  }
  const own = items[idx];
  const typedEh = 'words' in own && /eh$/i.test(own.words[own.words.length - 1]);
  const prevWord = !prev ? undefined : 'words' in prev ? prev.words.map(canonical).join('') : stripPersianPunct(prev.text);
  return { nextKey, nextFa, afterNextFa, afterNoun, typedEh, prevWord };
}

const resolve = (key: string, lex: LexLookup) => lex.get(key)?.fa ?? dictBest(lex.dict, key);

/**
 * Ist das Wort ein Adjektiv – auch mit angehängtem Ezafe (sorkhe → سرخ, tazeye → تازه)?
 * `typedEh`: Das Wort wurde mit -eh getippt (zardeh): Das ist das ه am Wortende, kein Ezafe.
 */
function isAdjectiveKey(key: string, lex: LexLookup, typedEh = false): boolean {
  const fa = resolve(key, lex);
  if (fa && ADJECTIVES.has(fa)) return true;
  if (key.length < 3) return false;
  // Ezafe nach -i: farsie, iranie → فارسی, ایرانی (Wort + ی ist ein Adjektiv: tarikhie → تاریخی)
  // nur, wenn die Lesart auch bei der Umwandlung gewinnt: marziye → مرضیه bleibt ein Name
  if (/[^aeiou']i(?:ye|e)$/.test(key)) {
    const r = iEzafeStem(key, lex, lex.dict?.lookup(key, 1)[0]);
    return !!r && r.wins && (ADJECTIVES.has(r.fa) || !!r.derived);
  }
  // geschriebenes Ezafe nach Vokal: tazeye, zibaye → تازه, زیبا
  if (/[aeiou]ye$/.test(key)) {
    const baseFa = resolve(key.slice(0, -2), lex);
    return baseFa !== undefined && ADJECTIVES.has(baseFa);
  }
  if (typedEh || !/[^aeiou']e$/.test(key)) return false;
  const stemFa = resolve(key.slice(0, -1), lex);
  return stemFa !== undefined && ADJECTIVES.has(stemFa);
}

/**
 * Wörter, vor denen nie ein Ezafe steht: را, Konjunktionen, Präpositionen
 * (zarde ra joda kardam → زرده را, nicht زرد را).
 */
const NO_EZAFE_BEFORE = new Set([
  'ra', 'ro', 'va', 'o', 'ke', 'ya', 'ta', 'az', 'ba', 'be', 'bar', 'dar', 'baraye', 'bara',
  'agar', 'age', 'amma', 'vali', 'chon', 'pas', 'ham', 'hata', 'balke', 'magar',
]);
const NO_EZAFE_BEFORE_FA = new Set(['را', 'و', 'که', 'یا', 'تا', 'از', 'با', 'به', 'بر', 'در', 'برای', 'اگر', 'اما', 'ولی', 'چون', 'پس', 'هم', 'حتی', 'بلکه', 'مگر']);

/** Was folgt auf dieses Element (über Leerzeichen hinweg, nicht über Zeilenumbrüche)? */
function following(items: (RawToken | Group)[], idx: number, lex: LexLookup, astMode: AstMode): Following {
  for (let j = idx + 1; j < items.length; j++) {
    const next = items[j];
    if ('words' in next) {
      const key = next.words.map(canonical).join('');
      if (NO_EZAFE_BEFORE.has(key)) return 'none';
      // Lexikon-Adjektiv geht der Verbform vor: kare sakht → کار سخت (nicht ساخت)
      const lexFa = next.words.length === 1 ? lex.get(key)?.fa : undefined;
      if (lexFa && ADJECTIVES.has(lexFa)) return 'adjective';
      // Attribut-Lesart nach einem Nomen geht der Partizip-Lesart vor: sale gozashte → سال گذشته
      const own = items[idx];
      const ownKey = 'words' in own ? own.words.map(canonical).join('') : '';
      if (next.words.length === 1 && LEXICON_AFTER_NOUN.has(key) && TIME_NOUNS_EZAFE.has(ownKey)) return 'adjective';
      if (VERB_WORDS.has(key) || analyzeVerb(key, astMode)) return 'verb';
      // Adjektiv mit eigenem Ezafe (sorkh e man) zählt ebenfalls: nur das erste Wort prüfen
      const parts = next.words.map(canonical);
      const head = parts.length === 1 || (parts.length === 2 && (parts[1] === 'e' || parts[1] === 'ye')) ? parts[0] : null;
      return head && isAdjectiveKey(head, lex, /eh$/i.test(next.words[0])) ? 'adjective' : 'word';
    }
    if (next.type === 'raw' && PERSIAN_WORD.test(next.text)) {
      // persische Satzzeichen hängen im selben Token: سرخ، → سرخ
      const word = next.text.replace(/[\u060C\u061B\u061F\u06D4]+$/, '');
      if (NO_EZAFE_BEFORE_FA.has(word)) return 'none';
      return PERSIAN_VERB.test(word) ? 'verb' : ADJECTIVES.has(word) ? 'adjective' : 'word';
    }
    if (next.type !== 'space') return 'none';
  }
  return 'none';
}

const toKind = (t: RawToken['type']): SegmentKind =>
  t === 'space' || t === 'newline' ? 'space' : t === 'number' ? 'number' : t === 'raw' || t === 'literal' ? 'raw' : 'punct';

function keepProgressive(items: (RawToken | Group)[], idx: number, lex: LexLookup, astMode: AstMode): boolean {
  const info = clauseInfo(items, idx, lex, astMode);
  return info.miVerb || (info.subjectBefore && !info.anyVerb);
}

const CLAUSE_LOOKAHEAD = 12;

/** Satzzeichen, die einen Satzteil beenden (auch persische, die am raw-Wort hängen). */
const CLAUSE_END = /[.!?؟،,;؛]/;
/** Persisch geschriebenes Präsens: می‌/نمی‌ mit Halbleerzeichen oder umgangssprachlich میاد, میام … */
const PERSIAN_PRESENT = /^(?:ن?می\u200C|ن?میا(?:د|م|ی|ین|یم|ن)$)/;

/**
 * Satzteil um `dare`: folgt ein Präsens mit mi-/nemi- (dare dars mikhune), irgendein Verb
 * (man dare khane budam) und steht davor ein Subjekt (in ketab dare aks)?
 */
function clauseInfo(
  items: (RawToken | Group)[],
  idx: number,
  lex: LexLookup,
  astMode: AstMode,
): { miVerb: boolean; anyVerb: boolean; subjectBefore: boolean } {
  const stems = lex.dict ? getVerbStems() : null;
  let miVerb = false;
  let anyVerb = false;
  // höchstens CLAUSE_LOOKAHEAD Wörter: das Verb der Verlaufsform steht nah, und so bleibt
  // die Arbeit auch bei langen Texten ohne Satzzeichen linear
  let seen = 0;
  for (let j = idx + 1; j < items.length && !miVerb && seen < CLAUSE_LOOKAHEAD; j++) {
    const it = items[j];
    if ('words' in it || it.type === 'raw') seen++;
    if ('words' in it) {
      const key = it.words.map(canonical).join('');
      const fa =
        lex.get(key)?.fa ??
        analyzeVerb(key, astMode) ??
        (stems ? analyzeVerbWithStems(key, stems, astMode, true) : null) ??
        '';
      if (/^ن?می/.test(fa) && /^n?e?mi/.test(key)) miVerb = true;
      else if (
        VERB_WORDS.has(key) ||
        analyzeVerb(key, astMode) ||
        (stems && analyzeVerbWithStems(key, stems, astMode, false, true))
      )
        anyVerb = true;
      continue;
    }
    if (it.type === 'raw') {
      const word = stripPersianPunct(it.text);
      if (PERSIAN_PRESENT.test(word)) miVerb = true;
      else if (PERSIAN_VERB.test(word)) anyVerb = true;
      if (CLAUSE_END.test(it.text)) break;
      continue;
    }
    if (it.type === 'newline' || (it.type === 'punct' && CLAUSE_END.test(it.text))) break;
  }
  let subjectBefore = false;
  for (let j = idx - 1; j >= 0; j--) {
    const it = items[j];
    if ('words' in it) {
      const key = it.words.map(canonical).join('');
      subjectBefore = !NO_EZAFE_BEFORE.has(key) && !VERB_WORDS.has(key);
      break;
    }
    if (it.type === 'raw') {
      if (CLAUSE_END.test(it.text)) break;
      subjectBefore = !NO_EZAFE_BEFORE_FA.has(stripPersianPunct(it.text));
      break;
    }
    if (it.type !== 'space') break;
  }
  return { miVerb, anyVerb, subjectBefore };
}

/** Lern-Schlüssel eines persisch geschriebenen Nachbarn (paye من → من). */
const rawKey = (text: string) => stripPersianPunct(normalizeChars(text));

/** Schlüssel des nächsten Worts bis zum Zeilenende (wie prevKey über Satzzeichen hinweg). */
function nextWordKey(items: (RawToken | Group)[], idx: number): string | undefined {
  for (let j = idx + 1; j < items.length; j++) {
    const it = items[j];
    if ('words' in it) return it.words.map(canonical).join('');
    if (it.type === 'raw' && PERSIAN_WORD.test(it.text)) return rawKey(it.text);
    if (it.type === 'newline') return undefined;
  }
  return undefined;
}

/** True if only spaces and then clause-ending punctuation, a line break or the end of the text follow. */
function atClauseEnd(items: (RawToken | Group)[], idx: number): boolean {
  for (let j = idx + 1; j < items.length; j++) {
    const it = items[j];
    if ('words' in it) return false;
    if (it.type === 'space') continue;
    // opening brackets and quotes start the complement: esme (ali) keeps its Ezafe
    return it.type === 'newline' || (it.type === 'punct' && CLAUSE_END_PUNCT.test(it.text));
  }
  return true;
}

/** Punctuation that can end a clause: . ! ? , ; : … and closing brackets / quotes. */
const CLAUSE_END_PUNCT = /^[.!?,;:…،؛؟)\]}»]/;

export function convertText(input: string, opts: ConvertOptions = {}): Segment[] {
  const lex = withDictionary(opts.lexicon ?? DEFAULT_LEXICON, opts.dictionary === undefined ? getDictionary() : opts.dictionary);
  const stemLex = opts.stems?.size ? withStems(lex, opts.stems) : null;
  const astMode = opts.astMode ?? 'zwnj';
  const digits = opts.persianDigits ?? true;
  const segments: Segment[] = [];
  const pairAlts = new Map<number, string[]>();
  let prevKey: string | undefined;

  const items = group(tokenize(input));
  items.forEach((item, idx) => {
    if ('words' in item) {
      const key = item.words.map(canonical).join('');
      const next = /eh$/i.test(item.words[item.words.length - 1]) ? 'none' : following(items, idx, lex, astMode);
      const ctx: WordContext = {
        ezafeNext: next === 'word' || next === 'adjective',
        ezafeCandidateOnly: next === 'verb',
        beforeAdjective: next === 'adjective',
        ...neighbourContext(items, idx, lex, astMode),
        // nur für dare: die Vorausschau läuft sonst für jedes Wort über den Rest des Satzes
        keepProgressive: PROGRESSIVE_AUX.has(key) ? keepProgressive(items, idx, lex, astMode) : undefined,
        clauseEnd: atClauseEnd(items, idx),
      };
      const plain = convertGroup(item.words, lex, astMode, ctx);
      // Gelernte Wortstämme: nur wenn sie das Ergebnis tatsächlich ändern;
      // die Form ohne Stamm bleibt als Alternative wählbar.
      const viaStem = stemLex ? convertGroup(item.words, stemLex, astMode, ctx) : null;
      const stemUsed = viaStem !== null && cleanZwnj(viaStem.fa) !== cleanZwnj(plain.fa);
      const r = stemUsed ? { ...viaStem, alts: [plain.fa, ...viaStem.alts] } : plain;
      const base = cleanZwnj(r.fa);
      const nextKey = nextWordKey(items, idx);
      const learned = opts.lookup?.(key, prevKey, nextKey);
      const auto = learned ?? base;
      if (r.pairAlts?.length && !stemUsed) pairAlts.set(segments.length, r.pairAlts.map(cleanZwnj));
      segments.push({
        kind: 'word',
        src: item.src,
        auto,
        base,
        key,
        prevKey,
        nextKey,
        candidates: uniq([base, ...r.alts.map(cleanZwnj)], undefined).slice(0, MAX_CANDIDATES),
        source: learned !== undefined ? 'learned' : stemUsed ? 'stem' : r.source,
        latin: item.src,
      });
      prevKey = key;
      return;
    }
    let out: string;
    switch (item.type) {
      case 'number':
        out = digits ? toPersianDigits(item.text) : item.text;
        break;
      case 'raw':
        out = normalizeChars(item.text);
        break;
      case 'literal':
        out = item.text.replace(/`/g, '');
        break;
      case 'punct':
        out = mapPunctuation(item.text);
        break;
      default:
        out = item.text;
    }
    if (item.type === 'newline') prevKey = undefined;
    else if (item.type === 'raw' && PERSIAN_WORD.test(item.text)) prevKey = rawKey(item.text);
    segments.push({ kind: toKind(item.type), src: item.text, auto: out, base: out, candidates: [] });
  });

  if (lex.dict) applyPairs(segments, pairAlts);
  // Sentinel: nimmt Text auf, der im Ausgabefeld hinter allen Segmenten eingefügt wird.
  segments.push({ kind: 'end', src: '', auto: '', base: '', candidates: [] });
  return segments;
}

/** Wörterbuch-Treffer nahe am besten (Score-Abstand ≤ PAIR_MARGIN), plus ein Ezafe-Stamm. */
function closeHits(hits: { fa: string; score: number }[], best: { fa: string; score: number }, ezafe?: string): string[] {
  const close = hits.filter((h) => h.fa !== best.fa && h.score - best.score <= PAIR_MARGIN).map((h) => h.fa);
  return ezafe && ezafe !== best.fa && !close.includes(ezafe) ? [ezafe, ...close] : close;
}

/**
 * Wortpaare als Entscheidungshilfe: Bildet die gewählte Lesart eines Wortes mit keinem Nachbarn
 * ein bekanntes Paar, eine der vorderen Alternativen aber schon, gewinnt diese
 * (z. B. eine reine Wörterbuch-Lesart neben einem passenden Nachbarn).
 * Nur Wörter, die das Wörterbuch oder die Regel-Umschrift entschieden hat: Lexikon, Morphologie
 * und Kontextregeln bleiben, ebenso gelernte Korrekturen.
 */
function applyPairs(segments: Segment[], pairAlts: Map<number, string[]>): void {
  // das tatsächlich angrenzende Wort; ein Satzzeichen dazwischen ist eine Grenze (daste راست، → راست)
  const neighbour = (i: number, dir: 1 | -1): string | undefined => {
    for (let j = i + dir; j >= 0 && j < segments.length; j += dir) {
      const s = segments[j];
      if (s.kind === 'space' && !s.src.includes('\n')) continue;
      if (s.kind === 'word') return s.auto;
      if (s.kind !== 'raw') return undefined;
      const m = s.auto.match(dir === 1 ? /^[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u200C]+/ : /[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u200C]+$/);
      return m ? m[0].replace(/^\u200C+|\u200C+$/g, '') : undefined;
    }
    return undefined;
  };
  // Pronomen passen zu fast jedem Nomen: daste man az se nafar … bleibt دسته من
  const evidence = (w: string | undefined) => (w !== undefined && !PRONOUNS.has(w) ? w : undefined);
  segments.forEach((s, i) => {
    const alts = pairAlts.get(i);
    if (!alts?.length) return;
    const left = evidence(neighbour(i, -1));
    const right = evidence(neighbour(i, 1));
    if (left === undefined && right === undefined) return;
    const fits = (c: string) => isKnownPair(left, c) || isKnownPair(c, right);
    if (fits(s.base)) return;
    const better = alts.find(fits);
    if (better === undefined) return;
    // der Engine-Vorschlag (base) ändert sich auch bei einer gelernten Korrektur; die bleibt in auto
    if (s.source !== 'learned') s.auto = better;
    s.base = better;
    s.candidates = [better, ...s.candidates.filter((c) => c !== better)];
  });
}

export function segmentsToText(segments: Segment[], overrides: (string | undefined)[] = []): string {
  let s = '';
  for (let i = 0; i < segments.length; i++) s += overrides[i] ?? segments[i].auto;
  return s;
}

/** Bequemer Einzelaufruf: Pinglish-Text → Persisch. */
export function pinglishToPersian(input: string, opts: ConvertOptions = {}): string {
  return segmentsToText(convertText(input, opts));
}
