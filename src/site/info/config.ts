/**
 * Shared structure of the three information pages (algorithm, browser extension, benchmark).
 * Texts live in content/{fa,en,de}.ts; examples, links and measurements live here, so every
 * language shows the same data.
 */
import type { Lang } from '../../ui/i18n';

export const INFO_LANGS = ['fa', 'en', 'de'] as const satisfies readonly Lang[];
export type InfoLang = (typeof INFO_LANGS)[number];
export const INFO_PAGES = ['algorithm', 'extension', 'benchmark'] as const;
export type InfoPage = (typeof INFO_PAGES)[number];

export const isInfoLang = (l: string): l is InfoLang => (INFO_LANGS as readonly string[]).includes(l);
export const isInfoPage = (p: string): p is InfoPage => (INFO_PAGES as readonly string[]).includes(p);

/** Information pages exist in fa, en and de; other languages link to the English version. */
export const infoLangFor = (lang: Lang): InfoLang => (isInfoLang(lang) ? lang : 'en');
export const infoPath = (lang: InfoLang, page: InfoPage) => `/${lang}/${page}/`;

// ---------------------------------------------------------------------------------------------
// Algorithm page

/** Words traced step by step (canonical key, skeleton, candidates, alignment table). */
export const TRACE_WORDS = ['fatemeh', 'nazar', 'abad', 'nahai', 'mostafa', 'khahar', 'khube', 'bastam', 'ketabam', 'tabestun', 'kojast', 'mirawam'];

/** Conceptual stages. Orthography also applies during token conversion. */
export const PIPELINE = ['tokenize', 'group', 'canonical', 'context', 'word', 'pairs', 'rank', 'orthography'] as const;
export type PipelineStage = (typeof PIPELINE)[number];
/** One example input for each stage. */
export const PIPELINE_EXAMPLES: Record<PipelineStage, string> = {
  tokenize: 'salam, `WhatsApp` 10 ta!',
  group: 'mi rawam ketab ha',
  canonical: 'Xoshhaal',
  context: 'bade nahar',
  word: 'fatemeh',
  pairs: 'fasle bahar',
  rank: 'in chie dige?',
  orthography: 'chetori? 1402',
};

/** The decision cascade of convertWord, in the order the engine tries the steps. */
export const CASCADE = [
  { id: 'verbContext', examples: ['rafte budam', 'goshte budam'] },
  { id: 'temporal', examples: ['bad az nahar', 'ghabl az emtehan'] },
  { id: 'lexicon', examples: ['doste gol', 'u doste', 'salam'] },
  { id: 'verbs', examples: ['mirawam', 'nemikhoram', 'nayamad', 'mipazam'] },
  { id: 'copula', examples: ['khube', 'chetore', 'lebase man abie'] },
  { id: 'ezafe', examples: ['morede in', 'abe sard', 'havaye bad'] },
  { id: 'pastVerb', examples: ['goshtam', 'bastam'] },
  { id: 'noun', examples: ['ketabam', 'bacheha', 'ketabaro'] },
  { id: 'colloquial', examples: ['tabestun', 'kojast'] },
  { id: 'dictionary', examples: ['fatemeh', 'nazar'] },
  { id: 'dictMorph', examples: ['nazaram', 'nemifahmidam'] },
  { id: 'rules', examples: ['zoozoo', 'tiktak'] },
] as const;
export type CascadeStep = (typeof CASCADE)[number]['id'];

/** Ezafe rules with examples converted at build time. */
export const EZAFE_RULES = [
  { id: 'consonant', examples: ['gole sorkh', 'daste rast', 'abe sard'] },
  { id: 'vowel', examples: ['havaye bad', 'abruye man', 'cheshmaye siah'] },
  { id: 'afterI', examples: ['lebase abie man', 'zabane farsie ma'] },
  { id: 'temporal', examples: ['bade nahar', 'bade saba', 'hafteye bad', 'ruze bad'] },
  { id: 'adjective', examples: ['gole sorkhe man', 'zende bad'] },
  { id: 'body', examples: ['daste shoma dard nakone', 'paye man dard mikonad', 'paye man az felz ast'] },
  { id: 'number', examples: ['sale 1402', 'poshte dar'] },
] as const;
export type EzafeRule = (typeof EZAFE_RULES)[number]['id'];

/** Whole word against stem + Ezafe: the basic score comparison, shown with numbers. */
export const EZAFE_COMPARE = ['daste', 'fasle', 'morede', 'gole'];

/** Word pairs that decide between close readings. */
export const PAIR_EXAMPLES = ['fasle bahar', 'eyde noruz', 'daste rast', 'kenare darya', 'emtehane nahai'];

/** Exceptions and special rules, each with examples converted at build time. */
export const EXCEPTIONS = [
  { id: 'aVsAa', examples: ['dar', 'daar'] },
  { id: 'finalAi', examples: ['nahai', 'tamashai'] },
  { id: 'finalA', examples: ['mostafa', 'morteza', 'milaha'] },
  { id: 'blocklist', examples: ['kase bozorg'] },
  { id: 'notPlural', examples: ['darham', 'barham', 'raham'] },
  { id: 'noPerfect', examples: ['khasteam', 'nakhasteam'] },
  { id: 'roStem', examples: ['baro', 'tanharo', 'bacheharo'] },
  { id: 'article', examples: ['kardi ye zang'] },
  { id: 'progressive', examples: ['dare mire', 'dare khane'] },
  { id: 'khaa', examples: ['khahar', 'khastam'] },
  { id: 'glide', examples: ['miguyam', 'biyain', 'nayoftad'] },
  { id: 'literal', examples: ['man `GitHub` daram'] },
] as const;
export type ExceptionId = (typeof EXCEPTIONS)[number]['id'];

/** Morphology: verb prefixes and noun suffixes. */
export const MORPH_EXAMPLES = {
  verbs: ['miravam', 'nemiravam', 'beravam', 'naraftam', 'rafteam', 'rafte ast', 'mibinamet', 'didamesh', 'bioftad'],
  nouns: ['ketabha', 'ketabhayam', 'bozorgtar', 'bozorgtarin', 'ketabesh', 'khaneash', 'bacheham', 'ketabamo', 'khodaro'],
};

export const ORTHOGRAPHY_EXAMPLES = ['salam, chetori?', 'ghimat 12.5 %', 'mi-ravam', 'ketab-haye man'];

// ---------------------------------------------------------------------------------------------
// Extension page

export const STORE = {
  firefox: (lang: InfoLang) =>
    `https://addons.mozilla.org/${lang === 'en' ? 'en-US' : lang}/firefox/addon/negar/`,
  chrome: 'https://chromewebstore.google.com/detail/maioifdblpmnblnpgglbklllbokpeeco',
  edge: 'https://microsoftedge.microsoft.com/addons/detail/negar-%E2%80%93-finglish-to-persi/fmcbcjbpnflaeneaneglkglkkhlhcmah',
} as const;

// ---------------------------------------------------------------------------------------------
// Benchmark and performance page

/** Summary of one benchmark scope. */
export interface BenchSummary {
  items: number;
  exactMatch: number;
  cer: number;
  wer: number;
}

export interface BenchRun {
  /** Version label, such as 1.0.0, 1.1.0 or main. */
  label: string;
  datasetVersion: string;
  overall: BenchSummary;
  /** Only items of dataset 1.0.0, so all runs are comparable. */
  original: BenchSummary;
  /** By category and difficulty, on the original items of dataset 1.0.0. */
  byCategory: Record<string, BenchSummary>;
  byDifficulty: Record<string, BenchSummary>;
  /** By category on all items of the run's dataset. */
  byCategoryAll?: Record<string, BenchSummary>;
  bySince?: Record<string, BenchSummary>;
  zwnjF1: number;
  punctuationExact?: [number, number];
}

export interface BenchData {
  releases: BenchRun[];
  /** The engine at build time, scored with the current dataset. */
  current?: BenchRun & { commit: string; ms: number };
}

/** Editor timings from docs/PERFORMANCE.md, in milliseconds (heap in MiB). */
export const PERF_OPTIMIZATION = {
  source: 'https://github.com/www1saeed/negar/blob/main/docs/PERFORMANCE.md',
  rows: [
    { id: 'editor', desktop: [527, 337], cpu4: [3336, 2293] },
    { id: 'import', desktop: [56, 55], cpu4: [105, 101] },
    { id: 'index', desktop: [80, 42], cpu4: [569, 279] },
    { id: 'first', desktop: [42, 26], cpu4: [313, 208] },
    { id: 'edit100', desktop: [10.9, 3.2], cpu4: [84.8, 34.0] },
    { id: 'edit1000', desktop: [39.9, 3.0], cpu4: [371.9, 31.2] },
    { id: 'edit10000', desktop: [348.2, 7.9], cpu4: [3821.2, 58.3] },
  ],
  heap: [5.9, 5.7],
} as const;

/** The 1.2.0 check against 1.1.0: median of three run medians, with the range of the runs. */
export const PERF_CHECK = {
  rows: [
    { id: 'editor', desktop: [[320, 283, 344], [317, 306, 379]], cpu4: [[2767, 2724, 3038], [2846, 2816, 2908]] },
    { id: 'import', desktop: [[52, 51, 54], [56, 52, 60]], cpu4: [[119, 110, 122], [127, 127, 128]] },
    { id: 'index', desktop: [[45, 43, 46], [46, 44, 46]], cpu4: [[344, 342, 356], [347, 314, 358]] },
    { id: 'first', desktop: [[27, 27, 30], [30, 29, 31]], cpu4: [[277, 275, 289], [290, 290, 299]] },
    { id: 'edit100', desktop: [[3.7], [3.8]], cpu4: [[43.7], [44.0]] },
    { id: 'edit1000', desktop: [[3.2], [3.4]], cpu4: [[36.5], [37.8]] },
    { id: 'edit10000', desktop: [[7.4], [7.5]], cpu4: [[68.5], [69.9]] },
  ],
  leipzigLoad: { desktop: 55, cpu4: [235, 255] },
  heap: [5.7, 5.9],
} as const;

/** Build sizes in kB (gzip and raw): 1.0.0 → 1.1.0 (#40), 1.2.0 check and 1.3.0 candidate at f5e4de0 (bench:performance). */
export const SIZES = [
  { id: 'webMain', gzip: [301.8, 284.2, 287.7, 488.4], raw: [872.4, 821.6, 831.4, 1266.5] },
  { id: 'webLeipzig', gzip: [0, 0, 131.2, 132.8], raw: [0, 0, 201.5, 209.3] },
  { id: 'desktop', gzip: [407.9, 390.5, 524.3, 725.5], raw: [1033.9, 983.1, 1187.6, 1623.6] },
] as const;
