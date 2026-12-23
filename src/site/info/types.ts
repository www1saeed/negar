import type { CascadeStep, EzafeRule, ExceptionId, PipelineStage } from './config';

/**
 * Texts of the information pages in one language. Inline markup as on the landing pages:
 * `code` and **bold**; everything else is escaped.
 */
export interface InfoContent {
  ogLocale: string;
  nav: {
    label: string;
    app: string;
    algorithm: string;
    extension: string;
    benchmark: string;
    improvements: string;
    languages: string;
    onThisPage: string;
  };
  common: {
    madeBy: string;
    source: string;
    license: string;
    top: string;
    tableView: string;
    chartView: string;
    noscript: string;
    input: string;
    output: string;
    example: string;
    examples: string;
    more: string;
  };
  /** Teaser cards for the landing pages and the other info pages. */
  teaser: Record<'algorithm' | 'extension' | 'benchmark' | 'improvements', { title: string; text: string }>;
  algorithm: AlgorithmContent;
  extension: ExtensionContent;
  benchmark: BenchmarkContent;
}

interface PageHead {
  title: string;
  description: string;
  h1: string;
  lead: string;
}

export interface AlgorithmContent extends PageHead {
  kpis: { words: string; lexicon: string; stems: string; pairs: string; network: string };
  toc: Record<'pipeline' | 'trace' | 'scoring' | 'cascade' | 'ezafe' | 'pairs' | 'morphology' | 'exceptions' | 'orthography' | 'learning', string>;
  pipeline: {
    h2: string;
    intro: string;
    play: string;
    pause: string;
    stages: Record<PipelineStage, { name: string; short: string; text: string }>;
  };
  trace: {
    h2: string;
    intro: string;
    pick: string;
    steps: string;
    key: string;
    units: string;
    unitsHint: string;
    skeleton: string;
    skeletonHint: string;
    candidates: string;
    cols: { word: string; cost: string; rarity: string; score: string; rank: string };
    chosen: string;
    decidedBy: string;
    noHits: string;
    matrix: string;
    matrixHint: string;
    legend: { match: string; skipPinglish: string; skipPersian: string };
    /** Shown when the lookup read the ending differently (-āyi, final ی); {units} is that reading. */
    reading: string;
    surcharge: string;
    sources: Record<'learned' | 'stem' | 'lexicon' | 'dictionary' | 'morph' | 'rule' | 'raw', string>;
    alternatives: string;
  };
  scoring: {
    h2: string;
    intro: string;
    formula: string;
    formulaParts: { cost: string; rarity: string; rank: string };
    thresholds: { confident: string; fallback: string; max: string };
    thresholdsText: string;
    explorer: string;
    costLabel: string;
    rankLabel: string;
    verdict: { confident: string; fallback: string; candidate: string; dropped: string };
    tables: string;
    tablesIntro: string;
    positions: { initial: string; medial: string; final: string };
    impossible: string;
    skipTyped: string;
    skipTypedCols: { unit: string; medial: string; hiatus: string; final: string };
    skipWritten: string;
    skipWrittenCols: { letter: string; cost: string };
    notes: string[];
  };
  cascade: {
    h2: string;
    intro: string;
    steps: Record<CascadeStep, { title: string; text: string }>;
    after: string;
  };
  ezafe: {
    h2: string;
    intro: string;
    rules: Record<EzafeRule, { title: string; text: string }>;
    compare: string;
    compareIntro: string;
    compareCols: { input: string; whole: string; stem: string; verdict: string };
    wholeWins: string;
    stemWins: string;
  };
  pairs: { h2: string; intro: string; points: string[]; count: string };
  morphology: { h2: string; intro: string; verbs: string; verbsText: string; nouns: string; nounsText: string };
  exceptions: { h2: string; intro: string; items: Record<ExceptionId, { title: string; text: string }> };
  orthography: { h2: string; intro: string; items: string[] };
  learning: { h2: string; intro: string; order: string[]; note: string };
}

export interface ExtensionContent extends PageHead {
  status: { available: string; install: string };
  stores: Record<'firefox' | 'chrome' | 'edge', { name: string; note: string }>;
  benefits: { h2: string; items: { title: string; text: string }[] };
  install: { h2: string; intro: string; browsers: Record<'firefox' | 'chrome' | 'edge', string[]> };
  usage: { h2: string; intro: string; steps: { title: string; text: string }[] };
  shortcuts: { h2: string; action: string; windows: string; mac: string; rows: { action: string; win: string; mac: string }[]; note: string };
  permissions: { h2: string; intro: string; cols: { permission: string; use: string }; rows: { name: string; use: string }[]; note: string };
  compat: { h2: string; works: string; worksItems: string[]; limits: string; limitsItems: string[] };
  faq: { h2: string; items: { q: string; a: string }[] };
}

export interface BenchmarkContent extends PageHead {
  toc: Record<'quality' | 'categories' | 'difficulty' | 'dataset' | 'speed' | 'size' | 'method', string>;
  kpis: { exact: string; cer: string; wer: string; zwnj: string; items: string; time: string };
  kpiNote: string;
  holdout: string;
  versions: { release: string };
  quality: { h2: string; intro: string; chart: string };
  categories: { h2: string; intro: string; metric: { exact: string; cer: string; wer: string }; names: Record<string, string> };
  difficulty: { h2: string; intro: string; level: string };
  dataset: { h2: string; intro: string; original: string; added: string; points: string[] };
  metrics: { h3: string; items: { name: string; text: string }[] };
  speed: {
    h2: string;
    intro: string;
    reference: string;
    optimization: string;
    optimizationIntro: string;
    before: string;
    after: string;
    check: string;
    checkIntro: string;
    profile: { desktop: string; cpu4: string };
    rows: Record<'editor' | 'import' | 'index' | 'first' | 'edit100' | 'edit1000' | 'edit10000', string>;
    logNote: string;
    heap: string;
    leipzig: string;
  };
  size: {
    h2: string;
    intro: string;
    versions: [string, string, string];
    rows: Record<'webMain' | 'webLeipzig' | 'desktop', string>;
    gzip: string;
    raw: string;
    note: string;
  };
  method: { h2: string; intro: string; points: string[]; reproduce: string };
}
