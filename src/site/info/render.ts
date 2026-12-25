/**
 * Static information pages: how the algorithm works, the browser extension, and the benchmark.
 * Available in fa, en and de at /{lang}/{algorithm,extension,benchmark}/.
 *
 * Every page is complete HTML that is readable without JavaScript. Charts are rendered here as
 * HTML bars plus a data table; the inlined client script adds tabs, toggles and tooltips.
 */
import { version } from '../../../package.json';
import { APP_NAME, APP_NAME_FA, AUTHOR } from '../../ui/i18n';
import { OG_IMAGE, SITE_URL } from '../config';
import { brand, dirOf, esc, googleTagManager, inline as inlineMarkup, langMenu, plain, stylesheetsOnly, type PageAssets } from '../render';
import { toTop } from '../to-top';
import { infoClient } from './client';
import {
  CASCADE,
  EXCEPTIONS,
  EZAFE_COMPARE,
  EZAFE_RULES,
  INFO_LANGS,
  INFO_PAGES,
  infoPath,
  MORPH_EXAMPLES,
  ORTHOGRAPHY_EXAMPLES,
  PAIR_EXAMPLES,
  PERF_CHECK,
  PERF_OPTIMIZATION,
  PIPELINE,
  PIPELINE_EXAMPLES,
  SIZES,
  STORE,
  TRACE_WORDS,
  type BenchData,
  type BenchRun,
  type BenchSummary,
  type InfoLang,
  type InfoPage,
} from './config';
import { CONTENT_INFO } from './content';
import { QUALITY_COPY, QUALITY_RESULTS } from './quality-results';
import { INFO_CSS } from './style';
import { convert, engineFacts, ezafeCompare, traceWord, type WordTrace } from './trace';
import type { InfoContent } from './types';

const abs = (path: string) => SITE_URL + path;

/** Language of the page being rendered; set by renderInfoPage and infoTeaser. */
let pageLang: InfoLang = 'en';

/**
 * Inline markup, plus bidi isolation of Persian runs inside left-to-right text, so a phrase such
 * as „→ گشته بودم, nicht گوشته“ keeps its order. Persian pages need no isolation.
 */
function inline(s: string): string {
  const html = inlineMarkup(s);
  if (pageLang === 'fa') return html;
  return html.replace(/[\u0600-\u06FF][\u0600-\u06FF\u200C]*(?:[ \/][\u0600-\u06FF\u200C]+)*/g, (m) => `<bdi class="fa" lang="fa">${m}</bdi>`);
}
const LOCALE: Record<InfoLang, string> = { fa: 'fa-IR-u-nu-arabext', en: 'en-US', de: 'de-DE' };
const LANG_LABEL: Record<InfoLang, string> = { fa: 'فارسی', en: 'English', de: 'Deutsch' };
const localizedVersion = (value: string, lang: InfoLang) =>
  lang === 'fa' ? value.replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]).replaceAll('.', '٫') : value;
const productVersion = (lang: InfoLang) =>
  `${lang === 'fa' ? APP_NAME_FA : APP_NAME} ${localizedVersion(version, lang)}`;

/** Number formatting with the page's digits and separators. */
function numberFormat(lang: InfoLang) {
  const loc = LOCALE[lang];
  return {
    int: (n: number) => new Intl.NumberFormat(loc).format(Math.round(n)),
    fix: (n: number, d = 2) => new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n),
    pct: (n: number, d = 1) => new Intl.NumberFormat(loc, { style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(n),
    ms: (n: number) => `${new Intl.NumberFormat(loc, { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n)} ms`,
    kb: (n: number) => `${new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(n)} kB`,
  };
}
type Fmt = ReturnType<typeof numberFormat>;

// ---------------------------------------------------------------------------------------------
// Small building blocks

const faSpan = (s: string) => `<span class="fa" lang="fa" dir="rtl">${esc(s)}</span>`;
const pg = (s: string) => `<code dir="ltr" lang="fa-Latn">${esc(s)}</code>`;
const arrow = (lang: InfoLang) => (lang === 'fa' ? '←' : '→');

/** Example chips: Finglish → Persian, converted by the engine at build time. */
function examples(inputs: readonly string[], lang: InfoLang): string {
  return `<ul class="ex">${inputs
    .map((i) => `<li>${pg(i)}<span class="arrow" aria-hidden="true">${arrow(lang)}</span>${faSpan(convert(i))}</li>`)
    .join('')}</ul>`;
}

function table(caption: string, head: string[], rows: string[][], numCols: number[] = [], cls = 'tbl'): string {
  const th = head.map((h, i) => `<th scope="col"${numCols.includes(i) ? ' class="num"' : ''}>${h}</th>`).join('');
  const body = rows
    .map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td${numCols.includes(i) ? ' class="num"' : ''}>${c}</td>`)).join('')}</tr>`)
    .join('');
  return `<div class="tbl-wrap"><table class="${cls}">${caption ? `<caption>${caption}</caption>` : ''}<thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
}

interface BarSeries {
  name: string;
}
interface BarGroup {
  label: string;
  sub?: string;
  values: (number | null)[];
  ranges?: ([number, number] | null)[];
}
interface BarOpts {
  series: BarSeries[];
  groups: BarGroup[];
  fmt: (v: number) => string;
  log?: boolean;
  max?: number;
  /** Index of the series that gets direct value labels (default: the last one). */
  labelSeries?: number[];
  ticks?: number[];
}

const niceMax = (v: number) => {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v) ?? v;
};

/** Horizontal grouped bars as HTML (logical properties, so they mirror on RTL pages). */
function bars(o: BarOpts): string {
  const all = o.groups.flatMap((g) => [...g.values, ...(g.ranges ?? []).flatMap((r) => r ?? [])]).filter((v): v is number => v !== null && v > 0);
  // A log axis spans whole decades, so every tick lands inside the track.
  const max = o.max ?? (o.log ? 10 ** Math.ceil(Math.log10(Math.max(...all))) : niceMax(Math.max(...all)));
  const min = o.log ? 10 ** Math.floor(Math.log10(Math.min(...all))) : 0;
  const pos = (v: number) => (o.log ? (Math.log10(Math.max(v, min)) - Math.log10(min)) / (Math.log10(max) - Math.log10(min)) : v / max) * 100;
  const ticks = o.ticks ?? (o.log
    ? Array.from({ length: Math.round(Math.log10(max) - Math.log10(min)) + 1 }, (_, i) => min * 10 ** i)
    : [0, 0.25, 0.5, 0.75, 1].map((f) => f * max));
  const labelled = new Set(o.labelSeries ?? [o.series.length - 1]);
  const grid = ticks.map((t) => `<span class="hb__grid" style="inset-inline-start:${pos(t).toFixed(2)}%"></span>`).join('');
  const rows = o.groups
    .map((g) => {
      const bs = g.values
        .map((v, si) => {
          const name = o.series[si].name;
          if (v === null) return `<div class="hb__bar c${si + 1} is-null" data-tip="${esc(`<b>${esc(name)}</b> · ${esc(g.label)}: –`)}"></div>`;
          const r = g.ranges?.[si];
          const range = r ? `<span class="hb__range" style="inset-inline-start:${pos(r[0]).toFixed(2)}%;width:${(pos(r[1]) - pos(r[0])).toFixed(2)}%"></span>` : '';
          const rangeTxt = r ? ` (${o.fmt(r[0])} – ${o.fmt(r[1])})` : '';
          const tipTxt = `<b>${esc(name)}</b><br>${esc(g.label)}: <b>${esc(o.fmt(v))}</b>${esc(rangeTxt)}`;
          const val = labelled.has(si) ? `<span class="hb__val">${esc(o.fmt(v))}</span>` : '';
          return `<div class="hb__bar c${si + 1}" style="--w:${pos(v).toFixed(2)}%" data-tip="${esc(tipTxt)}">${val}</div>${range ? `<div style="position:relative;height:0">${range}</div>` : ''}`;
        })
        .join('');
      return `<div class="hb__row"><div class="hb__label">${esc(g.label)}${g.sub ? `<small>${esc(g.sub)}</small>` : ''}</div><div class="hb__track">${grid}${bs}</div></div>`;
    })
    .join('');
  const axis = `<div class="hb__axis" aria-hidden="true"><span></span><div class="hb__ticks">${ticks
    .map((t) => `<span style="inset-inline-start:${pos(t).toFixed(2)}%">${esc(o.fmt(t))}</span>`)
    .join('')}</div></div>`;
  const legend = o.series.length > 1
    ? `<ul class="legend">${o.series.map((s, i) => `<li class="c${i + 1}">${esc(s.name)}</li>`).join('')}</ul>`
    : '';
  return `${legend}<div class="hb" aria-hidden="true">${rows}${axis}</div>`;
}

interface VizVariant {
  id: string;
  label: string;
  chart: string;
  table: string;
  note?: string;
}

/** A chart card with optional data variants and a chart/table switch. */
function viz(title: string, variants: VizVariant[], c: InfoContent): string {
  const tools = [
    variants.length > 1
      ? `<div class="seg" role="group">${variants.map((v, i) => `<button type="button" data-set-variant="${v.id}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join('')}</div>`
      : '',
    `<div class="seg" role="group"><button type="button" data-view="chart" aria-pressed="true">${esc(c.common.chartView)}</button><button type="button" data-view="table" aria-pressed="false">${esc(c.common.tableView)}</button></div>`,
  ].join('');
  const body = variants
    .map((v) => `<div data-variant="${v.id}"><div class="viz__chart">${v.chart}</div><div class="viz__table">${v.table}</div>${v.note ? `<p class="viz__note">${inline(v.note)}</p>` : ''}</div>`)
    .join('');
  return `<figure class="viz"><figcaption class="viz__head"><p class="viz__title">${esc(title)}</p><div class="viz__tools">${tools}</div></figcaption>${body}</figure>`;
}

// ---------------------------------------------------------------------------------------------
// Page shell

interface Shell {
  lang: InfoLang;
  page: InfoPage;
  title: string;
  description: string;
  body: string;
  assets: PageAssets;
  ld: object;
}

function shell(s: Shell): string {
  const c = CONTENT_INFO[s.lang];
  const dir = dirOf(s.lang);
  const url = abs(infoPath(s.lang, s.page));
  const img = abs(OG_IMAGE.path);
  const alternates = [
    ...INFO_LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${abs(infoPath(l, s.page))}">`),
    `<link rel="alternate" hreflang="x-default" href="${abs(infoPath('en', s.page))}">`,
  ].join('\n    ');
  // Production: the shared stylesheet (fonts, theme). Dev server: the same styles through a module.
  const styles = stylesheetsOnly(s.assets.head) || '<script type="module" src="/src/site/info/styles-entry.ts"></script>';
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: s.title,
        description: s.description,
        inLanguage: s.lang,
        isPartOf: { '@id': abs('/#website') },
        breadcrumb: { '@id': `${url}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: s.lang === 'fa' ? APP_NAME_FA : APP_NAME, item: abs(`/${s.lang}/`) },
          { '@type': 'ListItem', position: 2, name: plain(c.nav[s.page]), item: url },
        ],
      },
      s.ld,
    ],
  };
  const nav = (['app', ...INFO_PAGES] as const)
    .map((p) => {
      const href = p === 'app' ? `/${s.lang}/` : infoPath(s.lang, p);
      return `<li><a href="${href}"${p === s.page ? ' aria-current="page"' : ''}>${esc(c.nav[p])}</a></li>`;
    })
    .join('');
  const langs = INFO_LANGS.map((l) => ({ code: l, label: LANG_LABEL[l], href: infoPath(l, s.page) }));
  const others = INFO_PAGES.filter((p) => p !== s.page)
    .map((p) => `<li><a href="${infoPath(s.lang, p)}"><h3>${esc(c.teaser[p].title)}</h3><p>${inline(c.teaser[p].text)}</p></a></li>`)
    .join('');

  return `<!doctype html>
<html lang="${s.lang}" dir="${dir}" data-page="info">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(s.title)}</title>
    <meta name="description" content="${esc(s.description)}">
    <link rel="canonical" href="${url}">
    <meta name="robots" content="index, follow, max-image-preview:large">
    ${alternates}
    <meta name="theme-color" content="#16856e">
    <meta name="color-scheme" content="light dark">
    <link rel="icon" href="/logo.svg" type="image/svg+xml">
    <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="author" content="${esc(AUTHOR.name)}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="${APP_NAME} · ${APP_NAME_FA}">
    <meta property="og:title" content="${esc(s.title)}">
    <meta property="og:description" content="${esc(s.description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:locale" content="${c.ogLocale}">
    <meta property="og:image" content="${img}">
    <meta property="og:image:width" content="${OG_IMAGE.width}">
    <meta property="og:image:height" content="${OG_IMAGE.height}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(s.title)}">
    <meta name="twitter:description" content="${esc(s.description)}">
    <meta name="twitter:image" content="${img}">
    <script>
      document.documentElement.classList.add('js');
      try { var t = JSON.parse(localStorage.getItem('pinglish.settings.v1') || '{}').theme; if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) {}
    </script>
    ${styles}
    <style>${INFO_CSS}</style>
    ${googleTagManager}
    ${s.assets.extraHead ?? ''}
    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
  </head>
  <body class="info">
    <a class="skip" href="#main">${esc(c.common.top)}</a>
    <header class="ihead">
      <div class="wrap ihead__bar">
        ${brand(`/${s.lang}/`, s.lang)}
        <nav class="inav" aria-label="${esc(c.nav.label)}"><ul>${nav}</ul></nav>
        ${langMenu(c.nav.languages, s.lang, langs)}
      </div>
    </header>
    <main id="main">
      ${s.body}
    </main>
    <footer class="ifoot">
      <div class="wrap">
        <ul class="more-cards ifoot__cards">${others}</ul>
        <p>
          ${esc(c.common.madeBy)} <a href="${AUTHOR.url}" rel="author">${esc(AUTHOR.name)}</a> ·
          ${esc(c.common.license)} · ${productVersion(s.lang)} ·
          <a href="#main">${esc(c.common.top)}</a>
        </p>
      </div>
    </footer>
    ${toTop(s.lang)}
    <script>(${infoClient.toString()})();</script>
  </body>
</html>
`;
}

function hero(eyebrow: string, h1: string, lead: string, extra = ''): string {
  return `<header class="ihero"><div class="wrap">
        <p class="ihero__meta"><span class="ihero__eyebrow">${esc(eyebrow)}</span> <span class="ihero__version">${productVersion(pageLang)}</span></p>
        <h1>${inline(h1)}</h1>
        <p class="ihero__lead">${inline(lead)}</p>
        ${extra}
      </div></header>`;
}

const kpis = (items: [string, string][]) =>
  `<ul class="kpis">${items.map(([n, l]) => `<li class="kpi"><span class="kpi__num">${n}</span><span class="kpi__label">${esc(l)}</span></li>`).join('')}</ul>`;

function toc(c: InfoContent, entries: Record<string, string>): string {
  return `<nav class="itoc" aria-labelledby="toc-h"><h2 id="toc-h">${esc(c.nav.onThisPage)}</h2><ol>${Object.entries(entries)
    .map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`)
    .join('')}</ol></nav>`;
}

const section = (id: string, h2: string, body: string) =>
  `<section id="${id}" class="isec" aria-labelledby="${id}-h"><h2 id="${id}-h">${inline(h2)}</h2>${body}</section>`;

// ---------------------------------------------------------------------------------------------
// Algorithm page

function matrixTable(t: WordTrace, hitIndex: number, c: InfoContent, f: Fmt): string {
  const h = t.hits[hitIndex];
  const m = h.matrix;
  const reading = m.surcharge
    ? `<p class="hint">${esc(c.algorithm.trace.reading).replace('{units}', `<code dir="ltr">${esc(m.units.join(' '))}</code>`)}</p>`
    : '';
  const max = Math.max(...m.cost.flat().filter((v) => v >= 0), 1);
  const onPath = new Set(m.path.map((p) => `${p.i},${p.j}`));
  onPath.add('0,0');
  const head = `<tr><th></th><th>∅</th>${m.letters.map((l) => `<th>${esc(l)}</th>`).join('')}</tr>`;
  const rows = m.cost
    .map((row, i) => {
      const label = i === 0 ? '∅' : esc(m.units[i - 1]);
      const cells = row
        .map((v, j) => {
          if (v < 0) return '<td class="inf">∞</td>';
          const share = Math.round((v / max) * 85);
          const cls = [onPath.has(`${i},${j}`) ? 'path' : '', i === m.cost.length - 1 && j === row.length - 1 ? 'end' : '', share > 55 ? 'hot' : '']
            .filter(Boolean)
            .join(' ');
          return `<td${cls ? ` class="${cls}"` : ''} style="--h:${share}%">${f.fix(v, 1)}</td>`;
        })
        .join('');
      return `<tr><th scope="row">${label}</th>${cells}</tr>`;
    })
    .join('');
  return `${reading}<div class="matrix-wrap"><table class="matrix"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

function stepChips(t: WordTrace, hitIndex: number, c: InfoContent, f: Fmt): string {
  const a = c.algorithm.trace.legend;
  const h = t.hits[hitIndex];
  const cls = { match: 'm', skipPinglish: 'sp', skipPersian: 'sf' } as const;
  return `<ul class="steps">${h.matrix.path
    .map((p) => {
      const u = p.i > 0 && p.step !== 'skipPersian' ? h.matrix.units[p.i - 1] : '–';
      const l = p.j > 0 && p.step !== 'skipPinglish' ? h.matrix.letters[p.j - 1] : '–';
      const what = p.step === 'match' ? a.match : p.step === 'skipPinglish' ? a.skipPinglish : a.skipPersian;
      return `<li class="${cls[p.step]}" title="${esc(what)}"><bdi>${esc(u)}</bdi> ↔ <bdi class="fa">${esc(l)}</bdi> <b dir="ltr">+${f.fix(p.cost, 1)}</b></li>`;
    })
    .join('')}${h.matrix.surcharge ? `<li class="sc"><bdi>${esc(c.algorithm.trace.surcharge)}</bdi> <b dir="ltr">+${f.fix(h.matrix.surcharge, 1)}</b></li>` : ''}</ul>`;
}

function tracePanel(t: WordTrace, idx: number, c: InfoContent, f: Fmt): string {
  const a = c.algorithm.trace;
  const steps = [
    `<li><small>${esc(c.common.input)}</small><code>${esc(t.input)}</code></li>`,
    ...t.steps.map(([rule, res]) => `<li class="sep" aria-hidden="true">→</li><li><small>${esc(rule)}</small><code>${esc(res)}</code></li>`),
  ].join('');
  const units = t.units.map((u) => `<li class="${/^(a|aa|e|i|o|u)$/.test(u) ? 'v' : 'c'}">${esc(u)}</li>`).join('');
  const shown = t.hits.slice(0, 3);
  const cand = t.hits.length
    ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">${esc(a.cols.word)}</th><th class="num" scope="col">${esc(a.cols.cost)}</th><th class="num" scope="col">${esc(a.cols.rarity)}</th><th class="num" scope="col">${esc(a.cols.score)}</th><th class="num" scope="col">${esc(a.cols.rank)}</th></tr></thead><tbody>${t.hits
        .map((h, i) => {
          const sel = i < shown.length ? ` class="cand-row${i === 0 ? ' is-best' : ''}" data-matrix="${idx}-${i}" tabindex="0" aria-selected="${i === 0}"` : i === 0 ? ' class="is-best"' : '';
          return `<tr${sel}><th scope="row" class="fa" lang="fa">${esc(h.fa)}</th><td class="num">${f.fix(h.cost)}</td><td class="num">+${f.fix(h.rarity)}</td><td class="num"><b>${f.fix(h.score)}</b></td><td class="num">${f.int(h.rank)}</td></tr>`;
        })
        .join('')}</tbody></table></div>`
    : `<p class="hint">${esc(a.noHits)}</p>`;
  const matrices = shown
    .map((_, i) => `<div data-matrix-id="${idx}-${i}"${i ? ' hidden' : ''}>${matrixTable(t, i, c, f)}${stepChips(t, i, c, f)}</div>`)
    .join('');
  const alts = t.candidates.length ? `<p class="hint">${esc(a.alternatives)}: ${t.candidates.map(faSpan).join(' · ')}</p>` : '';
  return `<div class="trace__panel" role="tabpanel" id="trace-${idx}" aria-labelledby="trace-tab-${idx}"${idx ? ' hidden' : ''}>
    <div class="trace">
      <div class="card"><h3>${esc(a.steps)}</h3><ol class="flow">${steps}</ol></div>
      <div class="card"><h3>${esc(a.units)} · ${esc(a.skeleton)}</h3><ul class="units">${units}</ul><p class="hint">${esc(a.unitsHint)}</p>
        <p class="result"><code dir="ltr">${esc(t.skeleton || '∅')}</code></p><p class="hint">${esc(a.skeletonHint)}</p></div>
      <div class="card"><h3>${esc(a.chosen)}</h3><p class="result"><span class="fa-big" lang="fa" dir="rtl">${esc(t.output)}</span>
        <span class="tag">${esc(a.decidedBy)}: ${esc(t.source ? a.sources[t.source] : '–')}</span></p>${alts}</div>
      <div class="card trace__wide"><h3>${esc(a.candidates)} <code dir="ltr">${esc(t.skeleton)}</code></h3>${cand}</div>
      ${shown.length ? `<div class="card trace__wide"><h3>${esc(a.matrix)}</h3><p class="hint">${esc(a.matrixHint)}</p>${matrices}
        <p class="mlegend"><span class="lh">0 → ${f.fix(Math.max(...shown[0].matrix.cost.flat()), 1)}</span><span class="lp">${esc(a.legend.match)} / ${esc(a.legend.skipPinglish)} / ${esc(a.legend.skipPersian)}</span></p></div>` : ''}
    </div>
  </div>`;
}

function costTablesHtml(c: InfoContent, f: Fmt): string {
  const s = c.algorithm.scoring;
  const costs = engineFacts().costs;
  const cell = (v: number | null) => (v === null ? `<td class="kx" title="${esc(s.impossible)}">·</td>` : `<td class="${v === 0 ? 'k0' : v <= 0.3 ? 'k1' : 'k2'}">${f.fix(v, 1)}</td>`);
  const positions = (['initial', 'medial', 'final'] as const);
  const tabs = `<div class="seg" role="tablist" aria-label="${esc(s.tables)}">${positions
    .map((p, i) => `<button type="button" role="tab" id="ct-tab-${p}" aria-controls="ct-${p}" aria-selected="${i === 1}">${esc(s.positions[p])}</button>`)
    .join('')}</div>`;
  const panels = positions
    .map((p) => {
      const head = `<tr><th scope="col"></th>${costs.letters.map((l) => `<th scope="col" class="fa">${esc(l)}</th>`).join('')}</tr>`;
      const rows = costs.units.map((u, i) => `<tr><th scope="row"><code dir="ltr">${esc(u)}</code></th>${costs.match[p][i].map(cell).join('')}</tr>`).join('');
      return `<div role="tabpanel" id="ct-${p}" aria-labelledby="ct-tab-${p}"><div class="tbl-wrap"><table class="tbl ctable"><caption>${esc(s.positions[p])}</caption><thead>${head}</thead><tbody>${rows}</tbody></table></div></div>`;
    })
    .join('');
  const sc = s.skipTypedCols;
  const skipTyped = table(
    esc(s.skipTyped),
    [sc.unit, sc.medial, sc.hiatus, sc.final].map(esc),
    costs.skipPinglish.map((r) => [`<code dir="ltr">${esc(r.unit)}</code>`, f.fix(r.medial, 1), f.fix(r.hiatus, 1), f.fix(r.final, 1)]),
    [1, 2, 3],
  );
  const skipWritten = table(
    esc(s.skipWritten),
    [s.skipWrittenCols.letter, s.skipWrittenCols.cost].map(esc),
    costs.skipPersian.map((r) => [faSpan(r.letter), f.fix(r.cost, 1)]),
    [1],
  );
  return `<h3>${esc(s.tables)}</h3><p>${inline(s.tablesIntro)}</p>${tabs}${panels}
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))"><div>${skipTyped}</div><div>${skipWritten}</div></div>
    <ul class="checks">${s.notes.map((n) => `<li>${inline(n)}</li>`).join('')}</ul>`;
}

function renderAlgorithm(lang: InfoLang, assets: PageAssets): string {
  const c = CONTENT_INFO[lang];
  const a = c.algorithm;
  const f = numberFormat(lang);
  const facts = engineFacts();
  const k = facts.constants;

  const pipeTabs = PIPELINE.map(
    (st, i) => `<li class="pipe__stage"><button type="button" class="pipe__btn" role="tab" id="pipe-tab-${st}" aria-controls="pipe-${st}" aria-selected="${i === 0}">
      <span class="pipe__num">${f.int(i + 1)}</span><span class="pipe__name">${esc(a.pipeline.stages[st].name)}</span><span class="pipe__short">${esc(a.pipeline.stages[st].short)}</span></button></li>`,
  ).join('');
  const pipePanels = PIPELINE.map(
    (st) => `<div class="card pipe__panel" role="tabpanel" id="pipe-${st}" aria-labelledby="pipe-tab-${st}"><h3>${esc(a.pipeline.stages[st].name)}</h3><p>${inline(a.pipeline.stages[st].text)}</p>${examples([PIPELINE_EXAMPLES[st]], lang)}</div>`,
  ).join('');
  const pipeline = `<p class="isec__intro">${inline(a.pipeline.intro)}</p>
    <div class="pipe"><ol class="pipe__stages" role="tablist" id="pipe-list" aria-label="${esc(a.pipeline.h2)}">${pipeTabs}</ol>
    <div class="pipe__bar"><button type="button" class="btn" data-play="pipe-list" aria-pressed="false" data-label-play="▶ ${esc(a.pipeline.play)}" data-label-pause="❚❚ ${esc(a.pipeline.pause)}">▶ ${esc(a.pipeline.play)}</button></div>
    ${pipePanels}</div>`;

  const traces = TRACE_WORDS.map(traceWord);
  const trace = `<p class="isec__intro">${inline(a.trace.intro)}</p>
    <div class="chips" role="tablist" aria-label="${esc(a.trace.pick)}">${traces
      .map((t, i) => `<button type="button" role="tab" id="trace-tab-${i}" aria-controls="trace-${i}" aria-selected="${i === 0}">${esc(t.input)}</button>`)
      .join('')}</div>
    ${traces.map((t, i) => tracePanel(t, i, c, f)).join('')}`;

  const s = a.scoring;
  const z = (v: number) => ((v / k.MAX_COST) * 100).toFixed(2);
  const scale = `<div class="scale" aria-hidden="true">
      <div class="scale__track"><span class="scale__z1" style="width:${z(k.DICT_CONFIDENT)}%"></span><span class="scale__z2" style="width:${(Number(z(k.DICT_FALLBACK)) - Number(z(k.DICT_CONFIDENT))).toFixed(2)}%"></span><span class="scale__z3" style="flex:1"></span></div>
      <span class="scale__tick" style="left:${z(k.DICT_CONFIDENT)}%">${f.fix(k.DICT_CONFIDENT, 1)} · ${esc(s.thresholds.confident)}</span>
      <span class="scale__tick" style="left:${z(k.DICT_FALLBACK)}%">${f.fix(k.DICT_FALLBACK, 1)} · ${esc(s.thresholds.fallback)}</span>
      <span class="scale__tick" style="left:100%">${f.fix(k.MAX_COST, 0)}</span>
      <span class="scale__marker" style="left:20%"></span>
    </div>`;
  const scoring = `<p class="isec__intro">${inline(s.intro)}</p>
    <div class="formula">${esc(s.formula)}</div>
    <ul class="formula-parts"><li><b>${esc(s.costLabel)}</b> – ${esc(s.formulaParts.cost)}</li><li><b>${esc(a.trace.cols.rarity)}</b> – ${esc(s.formulaParts.rarity)}</li><li><b>${esc(s.rankLabel)}</b> – ${esc(s.formulaParts.rank)}</li></ul>
    <h3>${esc(s.explorer)}</h3>
    <div class="card" id="explorer" data-weight="${k.RARITY_WEIGHT}" data-confident="${k.DICT_CONFIDENT}" data-fallback="${k.DICT_FALLBACK}" data-max="${k.MAX_COST}"
      data-v-confident="${esc(s.verdict.confident)}" data-v-fallback="${esc(s.verdict.fallback)}" data-v-candidate="${esc(s.verdict.candidate)}" data-v-dropped="${esc(s.verdict.dropped)}">
      <div class="explorer">
        <div><label for="x-cost">${esc(s.costLabel)}: <output data-out="cost">0.60</output></label><input id="x-cost" type="range" min="0" max="3.5" step="0.05" value="0.6"></div>
        <div><label for="x-rank">${esc(s.rankLabel)}: <output data-out="rank">57</output></label><input id="x-rank" type="range" min="0" max="4.5" step="0.01" value="1.76"></div>
        <div><p class="hint">${esc(a.trace.cols.rarity)}: <b data-out="rarity">–</b></p><p style="margin:0">${esc(a.trace.cols.score)}: <output data-out="score">–</output></p><p class="verdict" data-out="verdict" aria-live="polite"></p></div>
      </div>
      ${scale}
    </div>
    <p>${inline(s.thresholdsText)}</p>
    ${costTablesHtml(c, f)}`;

  const cascade = `<p class="isec__intro">${inline(a.cascade.intro)}</p>
    <ol class="cascade">${CASCADE.map(
      (st, i) => `<li><details${i < 2 ? ' open' : ''}><summary>${esc(a.cascade.steps[st.id].title)}</summary><div class="body"><p>${inline(a.cascade.steps[st.id].text)}</p>${examples(st.examples, lang)}</div></details></li>`,
    ).join('')}</ol>
    <p class="hint">${inline(a.cascade.after)}</p>`;

  const e = a.ezafe;
  const cmp = EZAFE_COMPARE.map(ezafeCompare);
  const cmpRows = cmp.map((r) => {
    const stemTotal = r.stem ? r.stem.score + r.penalty : Infinity;
    const stemWins = stemTotal < (r.whole?.score ?? Infinity);
    return [
      pg(r.input),
      r.whole ? `${faSpan(r.whole.fa)} ${f.fix(r.whole.score)}` : '–',
      r.stem ? `${faSpan(r.stem.fa)} ${f.fix(r.stem.score)} + ${f.fix(r.penalty)} = <b>${f.fix(stemTotal)}</b>` : '–',
      `<span class="tag">${esc(stemWins ? e.stemWins : e.wholeWins)}</span>`,
    ];
  });
  const ezafe = `<p class="isec__intro">${inline(e.intro)}</p>
    <ul class="grid">${EZAFE_RULES.map((r) => `<li class="card"><h3>${esc(e.rules[r.id].title)}</h3><p>${inline(e.rules[r.id].text)}</p>${examples(r.examples, lang)}</li>`).join('')}</ul>
    <h3>${esc(e.compare)}</h3><p>${inline(e.compareIntro)}</p>
    ${table('', [e.compareCols.input, e.compareCols.whole, e.compareCols.stem, e.compareCols.verdict].map(esc), cmpRows)}`;

  const pairs = `<p class="isec__intro">${inline(a.pairs.intro)}</p>
    ${kpis([[f.int(facts.wordPairs), a.pairs.count], [f.fix(k.PAIR_MARGIN), 'PAIR_MARGIN']])}
    <ul class="checks">${a.pairs.points.map((p) => `<li>${inline(p)}</li>`).join('')}</ul>${examples(PAIR_EXAMPLES, lang)}`;

  const morphology = `<p class="isec__intro">${inline(a.morphology.intro)}</p>
    <div class="grid"><div class="card"><h3>${esc(a.morphology.verbs)}</h3><p>${inline(a.morphology.verbsText)}</p>${examples(MORPH_EXAMPLES.verbs, lang)}</div>
    <div class="card"><h3>${esc(a.morphology.nouns)}</h3><p>${inline(a.morphology.nounsText)}</p>${examples(MORPH_EXAMPLES.nouns, lang)}</div></div>`;

  const exceptions = `<p class="isec__intro">${inline(a.exceptions.intro)}</p>
    <ul class="grid">${EXCEPTIONS.map((x) => `<li class="card"><h3>${esc(a.exceptions.items[x.id].title)}</h3><p>${inline(a.exceptions.items[x.id].text)}</p>${examples(x.examples, lang)}</li>`).join('')}</ul>`;

  const orthography = `<p class="isec__intro">${inline(a.orthography.intro)}</p><ul class="checks">${a.orthography.items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>${examples(ORTHOGRAPHY_EXAMPLES, lang)}`;

  const learning = `<p class="isec__intro">${inline(a.learning.intro)}</p><ol class="ladder">${a.learning.order
    .map((o, i) => `<li style="--k:${Math.max(2, 22 - i * 5)}">${inline(o)}</li>`)
    .join('')}</ol><p class="hint">${inline(a.learning.note)}</p>`;

  const body = `${hero(
    c.nav.algorithm,
    a.h1,
    a.lead,
    kpis([
      [f.int(facts.dictionaryWords), a.kpis.words],
      [f.int(facts.lexiconKeys), a.kpis.lexicon],
      [f.int(facts.verbStems), a.kpis.stems],
      [f.int(facts.wordPairs), a.kpis.pairs],
      [f.int(0), a.kpis.network],
    ]),
  )}
    <div class="wrap ilayout">
      ${toc(c, a.toc)}
      <div>
        <noscript><p class="hint">${esc(c.common.noscript)}</p></noscript>
        ${section('pipeline', a.pipeline.h2, pipeline)}
        ${section('trace', a.trace.h2, trace)}
        ${section('scoring', s.h2, scoring)}
        ${section('cascade', a.cascade.h2, cascade)}
        ${section('ezafe', e.h2, ezafe)}
        ${section('pairs', a.pairs.h2, pairs)}
        ${section('morphology', a.morphology.h2, morphology)}
        ${section('exceptions', a.exceptions.h2, exceptions)}
        ${section('orthography', a.orthography.h2, orthography)}
        ${section('learning', a.learning.h2, learning)}
      </div>
    </div>`;
  const url = abs(infoPath(lang, 'algorithm'));
  return shell({
    lang,
    page: 'algorithm',
    title: `${productVersion(lang)} · ${c.nav.algorithm}`,
    description: a.description,
    body,
    assets,
    ld: {
      '@type': 'TechArticle',
      '@id': `${url}#article`,
      headline: plain(a.h1),
      description: a.description,
      inLanguage: lang,
      author: { '@id': abs('/#author') },
      about: { '@type': 'SoftwareApplication', name: APP_NAME, softwareVersion: version },
      mainEntityOfPage: { '@id': `${url}#webpage` },
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Extension page

const ICONS = {
  firefox: `<svg class="store__icon" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="gff" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffbd4f"/><stop offset=".5" stop-color="#ff6435"/><stop offset="1" stop-color="#d91e6b"/></linearGradient></defs><circle cx="24" cy="24" r="21" fill="url(#gff)"/><circle cx="24" cy="26" r="11" fill="#5b2bd0" opacity=".85"/><path d="M13 18c4-7 14-9 20-3-6-2-11 0-12 5 3-2 8-1 9 3-4-1-7 1-7 5 0 3 3 6 8 6-9 3-17-3-18-10" fill="#fff" opacity=".35"/></svg>`,
  chrome: `<svg class="store__icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#db4437"/><path d="M24 24 42.2 13.5A21 21 0 0 1 24 45z" fill="#f4b400"/><path d="M24 24 24 45A21 21 0 0 1 5.8 13.5z" fill="#0f9d58"/><path d="M24 24 5.8 13.5A21 21 0 0 1 42.2 13.5z" fill="#db4437"/><circle cx="24" cy="24" r="9.5" fill="#fff"/><circle cx="24" cy="24" r="7.5" fill="#4285f4"/></svg>`,
  edge: `<svg class="store__icon" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="ged" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#36c3f0"/><stop offset=".55" stop-color="#1f8fe0"/><stop offset="1" stop-color="#2fc469"/></linearGradient></defs><circle cx="24" cy="24" r="21" fill="url(#ged)"/><path d="M12 27c0-9 7-15 15-15 7 0 12 5 12 10 0 4-3 6-8 6H19c1 5 6 8 12 8 3 0 6-1 8-2-3 5-8 8-14 8-8 0-13-6-13-15z" fill="#fff" opacity=".85"/></svg>`,
} as const;

function renderExtension(lang: InfoLang, assets: PageAssets): string {
  const c = CONTENT_INFO[lang];
  const x = c.extension;
  const storeCard = (id: 'firefox' | 'chrome' | 'edge') => {
    const href = id === 'firefox' ? STORE.firefox(lang) : STORE[id];
    const tag = `<span class="tag">${esc(x.status.available)}</span>`;
    const btn = `<a class="btn btn--primary" href="${href}" rel="noopener">${esc(x.status.install)} · ${esc(x.stores[id].name)}</a>`;
    return `<li class="card store"><div class="store__top">${ICONS[id]}<div><h2>${esc(x.stores[id].name)}</h2>${tag}</div></div><p>${inline(x.stores[id].note)}</p>${btn}</li>`;
  };
  const demoIn = 'salam, chetori? farda mibinamet';
  const demo = `<div class="demo" aria-hidden="true"><div class="demo__box"><small>${esc(c.common.input)}</small><div class="demo__in">${esc(demoIn)}</div></div>
    <div class="demo__key"><kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>Y</kbd><br>${arrow(lang)}</div>
    <div class="demo__box"><small>${esc(c.common.output)}</small><div class="demo__out">${esc(convert(demoIn))}</div></div></div>`;
  const browserTabs = (['firefox', 'chrome', 'edge'] as const);
  const install = `<p>${inline(x.install.intro)}</p>
    <div class="seg" role="tablist" aria-label="${esc(x.install.h2)}">${browserTabs
      .map((b, i) => `<button type="button" role="tab" id="inst-tab-${b}" aria-controls="inst-${b}" aria-selected="${i === 0}">${esc(x.stores[b].name)}</button>`)
      .join('')}</div>
    ${browserTabs
      .map((b) => `<div class="card" role="tabpanel" id="inst-${b}" aria-labelledby="inst-tab-${b}" style="margin-top:12px"><ol class="steps-list">${x.install.browsers[b].map((st) => `<li><p>${inline(st)}</p></li>`).join('')}</ol></div>`)
      .join('')}`;
  const usage = `<p class="isec__intro">${inline(x.usage.intro)}</p><ol class="steps-list">${x.usage.steps
    .map((st) => `<li><h3>${esc(st.title)}</h3><p>${inline(st.text)}</p></li>`)
    .join('')}</ol>`;
  const kbd = (s: string) => (/^[A-Za-z+ ]+$/.test(s) ? s.split('+').map((k) => `<kbd>${esc(k.trim())}</kbd>`).join('+') : esc(s));
  const shortcuts = `${table('', [x.shortcuts.action, x.shortcuts.windows, x.shortcuts.mac].map(esc), x.shortcuts.rows.map((r) => [esc(r.action), kbd(r.win), kbd(r.mac)]))}
    <p class="hint">${inline(x.shortcuts.note)}</p>`;
  const permissions = `<p class="isec__intro">${inline(x.permissions.intro)}</p>
    ${table('', [x.permissions.cols.permission, x.permissions.cols.use].map(esc), x.permissions.rows.map((r) => [`<code dir="ltr">${esc(r.name)}</code>`, inline(r.use)]))}
    <p>${inline(x.permissions.note)}</p>`;
  const compat = `<div class="grid"><div class="card"><h3>${esc(x.compat.works)}</h3><ul class="checks">${x.compat.worksItems.map((i) => `<li>${inline(i)}</li>`).join('')}</ul></div>
    <div class="card"><h3>${esc(x.compat.limits)}</h3><ul class="checks crosses">${x.compat.limitsItems.map((i) => `<li>${inline(i)}</li>`).join('')}</ul></div></div>`;
  const faq = `<div class="faq-list">${x.faq.items.map((q) => `<details><summary>${inline(q.q)}</summary><p>${inline(q.a)}</p></details>`).join('')}</div>`;

  const body = `${hero(c.nav.extension, x.h1, x.lead, `<ul class="stores">${storeCard('firefox')}${storeCard('chrome')}${storeCard('edge')}</ul>${demo}`)}
    <div class="wrap ilayout">
      ${toc(c, { benefits: x.benefits.h2, install: x.install.h2, usage: x.usage.h2, shortcuts: x.shortcuts.h2, permissions: x.permissions.h2, compat: x.compat.h2, faq: x.faq.h2 })}
      <div>
        ${section('benefits', x.benefits.h2, `<ul class="grid">${x.benefits.items.map((b) => `<li class="card"><h3>${esc(b.title)}</h3><p>${inline(b.text)}</p></li>`).join('')}</ul>`)}
        ${section('install', x.install.h2, install)}
        ${section('usage', x.usage.h2, usage)}
        ${section('shortcuts', x.shortcuts.h2, shortcuts)}
        ${section('permissions', x.permissions.h2, permissions)}
        ${section('compat', x.compat.h2, compat)}
        ${section('faq', x.faq.h2, faq)}
      </div>
    </div>`;
  const url = abs(infoPath(lang, 'extension'));
  return shell({
    lang,
    page: 'extension',
    title: `${productVersion(lang)} · ${c.nav.extension}`,
    description: x.description,
    body,
    assets,
    ld: {
      '@type': 'SoftwareApplication',
      '@id': `${url}#extension`,
      name: `${APP_NAME} – Finglish to Persian`,
      applicationCategory: 'BrowserApplication',
      operatingSystem: 'Windows, macOS, Linux',
      browserRequirements: 'Firefox 140+, Chrome, Edge',
      softwareVersion: version,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      installUrl: [STORE.firefox(lang), STORE.chrome, STORE.edge],
      license: 'https://opensource.org/licenses/MIT',
      author: { '@id': abs('/#author') },
      mainEntityOfPage: { '@id': `${url}#webpage` },
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Benchmark page

function renderBenchmark(lang: InfoLang, assets: PageAssets): string {
  const c = CONTENT_INFO[lang];
  const b = c.benchmark;
  const f = numberFormat(lang);
  const data: BenchData = assets.bench ?? { releases: [] };
  const runs: BenchRun[] = [...data.releases, ...(data.current ? [data.current] : [])];
  const runName = (r: BenchRun) => r === data.current
    ? productVersion(lang)
    : `${b.versions.release} ${localizedVersion(r.label, lang)}`;
  const latest = runs[runs.length - 1];
  const series = runs.map((r) => ({ name: runName(r) }));

  // KPIs
  const kpiRun = latest;
  const kpiItems: [string, string][] = kpiRun
    ? [
        [f.pct(kpiRun.overall.exactMatch), b.kpis.exact],
        [f.pct(kpiRun.overall.cer), b.kpis.cer],
        [f.pct(kpiRun.overall.wer), b.kpis.wer],
        [f.pct(kpiRun.zwnjF1), b.kpis.zwnj],
        [f.int(kpiRun.overall.items), b.kpis.items],
        ...(data.current ? [[f.ms(data.current.ms), b.kpis.time] as [string, string]] : []),
      ]
    : [];
  const kpiNote = kpiRun ? b.kpiNote.replace('{run}', runName(kpiRun)).replace('{items}', f.int(kpiRun.overall.items))
    .replace('{dataset}', localizedVersion(kpiRun.datasetVersion, lang)) : '';

  // Accuracy over versions (original items).
  const qualityRows = runs.map((r) => [esc(runName(r)), f.pct(r.original.exactMatch), f.pct(r.original.cer), f.pct(r.original.wer)]);
  const complete = runs.filter(r =>
    r.datasetVersion === latest.datasetVersion && r.overall.items === latest.overall.items,
  );
  const quality = runs.length
    ? viz(b.quality.chart, [{
        id: 'q',
        label: '',
        chart: bars({ series: [{ name: b.categories.metric.exact }], groups: runs.map((r) => ({ label: runName(r), values: [r.original.exactMatch] })), fmt: (v) => f.pct(v, 0), max: 1, labelSeries: [0] }),
        table: table('', [b.versions.release, b.categories.metric.exact, b.categories.metric.cer, b.categories.metric.wer].map(esc), qualityRows, [1, 2, 3]),
      }], c)
    : '';

  const comparable = complete.length ? table(
    `${f.int(latest.overall.items)} ${b.kpis.items}`,
    [b.versions.release, b.categories.metric.exact, b.categories.metric.cer, b.categories.metric.wer].map(esc),
    complete.map(r => [esc(runName(r)), ...[r.overall.exactMatch, r.overall.cer, r.overall.wer].map(v => f.pct(v, 2))]),
    [1, 2, 3],
  ) : '';

  // Compare categories on the original items shared by every release.
  const cats = latest ? Object.keys(latest.byCategory) : [];
  const catLabel = (k: string) => b.categories.names[k] ?? k;
  const metric = (m: 'exactMatch' | 'cer' | 'wer') => {
    const sorted = [...cats].sort((x, y) => (latest.byCategory[x][m] - latest.byCategory[y][m]) * (m === 'exactMatch' ? 1 : -1));
    const groups = sorted.map((k) => ({ label: catLabel(k), values: runs.map((r) => r.byCategory[k]?.[m] ?? null) }));
    const pct = (v: number) => f.pct(v, m === 'exactMatch' ? 0 : 1);
    return {
      chart: bars({ series, groups, fmt: pct, max: m === 'exactMatch' ? 1 : undefined }),
      table: table('', [esc(b.categories.metric[m === 'exactMatch' ? 'exact' : m])].concat(series.map((s) => esc(s.name))), sorted.map((k) => [esc(catLabel(k)), ...runs.map((r) => (r.byCategory[k] ? f.pct(r.byCategory[k][m]) : '–'))]), runs.map((_, i) => i + 1)),
    };
  };
  const catNote = undefined;
  const categories = cats.length
    ? viz(b.categories.h2, (['exactMatch', 'cer', 'wer'] as const).map((m) => ({ id: m, label: b.categories.metric[m === 'exactMatch' ? 'exact' : m], ...metric(m), note: catNote })), c)
    : '';

  const levels = latest ? Object.keys(latest.byDifficulty).sort() : [];
  const difficulty = levels.length
    ? viz(b.difficulty.h2, [{
        id: 'd',
        label: '',
        chart: bars({ series, groups: levels.map((l) => ({ label: `${b.difficulty.level} ${f.int(Number(l))}`, values: runs.map((r) => r.byDifficulty[l]?.exactMatch ?? null) })), fmt: (v) => f.pct(v, 0), max: 1 }),
        table: table('', [esc(b.difficulty.level)].concat(series.map((s) => esc(s.name))), levels.map((l) => [f.int(Number(l)), ...runs.map((r) => (r.byDifficulty[l] ? f.pct(r.byDifficulty[l].exactMatch) : '–'))]), runs.map((_, i) => i + 1)),
      }], c)
    : '';

  // Dataset composition.
  const orig = data.releases[0];
  const dataset = latest && orig
    ? (() => {
        const all = latest.byCategoryAll ?? latest.byCategory;
        const rows = cats.map((k) => ({ k, o: orig.byCategory[k]?.items ?? 0, n: (all[k]?.items ?? 0) - (orig.byCategory[k]?.items ?? 0) }));
        const max = Math.max(...rows.map((r) => r.o + r.n));
        const chart = `<ul class="legend"><li class="c1">${esc(b.dataset.original)}</li><li class="c2">${esc(b.dataset.added)}</li></ul><div class="hb">${rows
          .map((r) => `<div class="hb__row"><div class="hb__label">${esc(catLabel(r.k))}</div><div class="stack" style="width:${(((r.o + r.n) / max) * 100).toFixed(1)}%">
            <span class="c1" style="flex:${r.o}" data-tip="${esc(`<b>${esc(catLabel(r.k))}</b><br>${esc(b.dataset.original)}: ${f.int(r.o)}`)}"></span>${r.n > 0 ? `<span class="c2" style="flex:${r.n}" data-tip="${esc(`<b>${esc(catLabel(r.k))}</b><br>${esc(b.dataset.added)}: ${f.int(r.n)}`)}"></span>` : ''}</div></div>`)
          .join('')}</div>`;
        const tbl = table('', ['', b.dataset.original, b.dataset.added].map(esc), rows.map((r) => [esc(catLabel(r.k)), f.int(r.o), f.int(r.n)]), [1, 2]);
        const since = data.current?.bySince;
        const sinceKpis = since ? kpis(Object.entries(since).map(([v, s]) => [f.pct(s.exactMatch), `${b.kpis.exact} · ${v === '1.0.0' ? b.dataset.original : b.dataset.added} (${f.int(s.items)})`])) : '';
        return `<p class="isec__intro">${inline(b.dataset.intro)}</p>${sinceKpis}${viz(b.dataset.h2, [{ id: 'ds', label: '', chart, table: tbl }], c)}
          <ul class="checks">${b.dataset.points.map((p) => `<li>${inline(p)}</li>`).join('')}</ul>
          <h3>${esc(b.metrics.h3)}</h3><ul class="grid">${b.metrics.items.map((m) => `<li class="card"><h3>${esc(m.name)}</h3><p>${inline(m.text)}</p></li>`).join('')}</ul>`;
      })()
    : `<ul class="checks">${b.dataset.points.map((p) => `<li>${inline(p)}</li>`).join('')}</ul>`;

  // Speed.
  const sp = b.speed;
  const optVariant = (profile: 'desktop' | 'cpu4') => {
    const rows = PERF_OPTIMIZATION.rows;
    return {
      id: `o-${profile}`,
      label: sp.profile[profile],
      chart: bars({ series: [{ name: sp.before }, { name: sp.after }], groups: rows.map((r) => ({ label: sp.rows[r.id], values: [...r[profile]] })), fmt: f.ms, log: true, labelSeries: [0, 1] }),
      table: table('', ['', sp.before, sp.after].map(esc), rows.map((r) => [esc(sp.rows[r.id]), f.ms(r[profile][0]), f.ms(r[profile][1])]), [1, 2]),
      note: sp.logNote,
    };
  };
  const checkVariant = (profile: 'desktop' | 'cpu4') => {
    const rows = PERF_CHECK.rows;
    const rng = (v: readonly number[]): [number, number] | null => (v.length === 3 ? [v[1], v[2]] : null);
    return {
      id: `c-${profile}`,
      label: sp.profile[profile],
      chart: bars({
        series: [{ name: localizedVersion('1.1.0', lang) }, { name: SIZE_V(b)[2] }],
        groups: rows.map((r) => ({ label: sp.rows[r.id], values: [r[profile][0][0], r[profile][1][0]], ranges: [rng(r[profile][0]), rng(r[profile][1])] })),
        fmt: f.ms,
        log: true,
        labelSeries: [0, 1],
      }),
      table: table('', ['', localizedVersion('1.1.0', lang), SIZE_V(b)[2]].map(esc), rows.map((r) => [esc(sp.rows[r.id]), ...r[profile].map((v) => (v.length === 3 ? `${f.ms(v[0])} (${f.ms(v[1])}–${f.ms(v[2])})` : f.ms(v[0])))]), [1, 2]),
      note: sp.logNote,
    };
  };
  const speed = `${kpis([[f.ms(QUALITY_RESULTS.runtime.final), QUALITY_COPY[lang].runtime]])}
    <p class="hint">${esc(QUALITY_COPY[lang].timing)}</p>
    <p class="isec__intro">${inline(sp.intro)}</p>
    <h3>${esc(sp.optimization)}</h3><p>${inline(sp.optimizationIntro)}</p>
    ${viz(sp.optimization, [optVariant('desktop'), optVariant('cpu4')], c)}
    <h3>${esc(sp.check)}</h3><p>${inline(sp.checkIntro)}</p>
    ${viz(sp.check, [checkVariant('desktop'), checkVariant('cpu4')], c)}
    ${kpis([
      [`${f.fix(PERF_CHECK.heap[0], 1)} → ${f.fix(PERF_CHECK.heap[1], 1)} MiB`, sp.heap],
      [`${f.ms(PERF_CHECK.leipzigLoad.desktop)} · ${f.int(PERF_CHECK.leipzigLoad.cpu4[0])}–${f.ms(PERF_CHECK.leipzigLoad.cpu4[1])}`, `${sp.leipzig} (${sp.profile.desktop} · ${sp.profile.cpu4})`],
    ])}`;

  const sz = b.size;
  const sizeVariant = (kind: 'gzip' | 'raw') => ({
    id: kind,
    label: sz[kind],
    chart: bars({ series: sz.versions.map((n) => ({ name: n })), groups: SIZES.map((s) => ({ label: sz.rows[s.id], values: s[kind].map((v) => (v ? v : null)) })), fmt: f.kb }),
    table: table('', ['', ...sz.versions].map(esc), SIZES.map((s) => [esc(sz.rows[s.id]), ...s[kind].map((v) => (v ? f.kb(v) : '–'))]), [1, 2, 3]),
    note: sz.note,
  });
  const size = `<p class="isec__intro">${inline(sz.intro)}</p>${viz(sz.h2, [sizeVariant('gzip'), sizeVariant('raw')], c)}`;

  const method = `<p class="isec__intro">${inline(b.method.intro)}</p>
    <ul class="checks">${b.method.points.map((p) => `<li>${inline(p)}</li>`).join('')}</ul>`;

  const current = QUALITY_COPY[lang];
  const qualitySummary = `${kpis([
    [f.pct(QUALITY_RESULTS.final.matches / QUALITY_RESULTS.items, 1), current.exact],
    [f.pct(QUALITY_RESULTS.final.cer, 2), b.kpis.cer],
    [f.pct(QUALITY_RESULTS.final.wer, 2), b.kpis.wer],
  ])}<p>${esc(current.note)}</p><p><a href="${infoPath(lang, 'improvements')}">${esc(c.nav.improvements)}</a></p>`;

  const body = `${hero(c.nav.benchmark, b.h1, b.lead, qualitySummary)}
    <div class="wrap ilayout">
      ${toc(c, b.toc)}
      <div>
        ${section('quality', b.quality.h2, `<p class="isec__intro">${inline(b.quality.intro)}</p>${kpis(kpiItems)}${kpiNote ? `<p class="hint">${esc(kpiNote)}</p>` : ''}${comparable}${quality}`)}
        ${section('categories', b.categories.h2, `<p class="isec__intro">${inline(b.categories.intro)}</p>${categories}`)}
        ${section('difficulty', b.difficulty.h2, `<p class="isec__intro">${inline(b.difficulty.intro)}</p>${difficulty}`)}
        ${section('dataset', b.dataset.h2, dataset)}
        ${section('speed', sp.h2, speed)}
        ${section('size', sz.h2, size)}
        ${section('method', b.method.h2, method)}
      </div>
    </div>`;
  const url = abs(infoPath(lang, 'benchmark'));
  return shell({
    lang,
    page: 'benchmark',
    title: `${b.h1} · ${productVersion(lang)}`,
    description: b.description,
    body,
    assets,
    ld: {
      '@type': 'Dataset',
      '@id': `${url}#dataset`,
      name: 'negar-bench',
      description: b.description,
      inLanguage: ['fa', 'fa-Latn'],
      license: 'https://opensource.org/licenses/MIT',
      url,
      creator: { '@id': abs('/#author') },
      version: latest?.datasetVersion,
    },
  });
}

const SIZE_V = (b: InfoContent['benchmark']) => b.size.versions;

// ---------------------------------------------------------------------------------------------

function renderImprovements(lang: InfoLang, assets: PageAssets): string {
  const c = CONTENT_INFO[lang];
  const copy = QUALITY_COPY[lang];
  const results = QUALITY_RESULTS;
  const f = numberFormat(lang);
  const title = `${productVersion(lang)} · ${c.nav.improvements}`;
  const formatPct = (value: number) => f.pct(value, 2);
  const progressRows = results.checkpoints.map((matches, index) => ({
    label: copy.stages[index], values: [matches / results.items],
  }));
  const progress = viz(copy.progress, [{
    id: 'progress', label: '',
    chart: bars({ series: [{ name: copy.exact }], groups: progressRows, fmt: formatPct, max: 1, labelSeries: [0] }),
    table: table('', [copy.progress, copy.exact, copy.error].map(esc),
      progressRows.map(({ label, values }, i) => [esc(label), formatPct(values[0]), f.int(results.items - results.checkpoints[i])]), [1, 2]),
  }], c);
  const errorRows = [
    { label: c.benchmark.kpis.cer, values: [results.start.cer, results.final.cer] },
    { label: c.benchmark.kpis.wer, values: [results.start.wer, results.final.wer] },
  ];
  const errors = viz(copy.comparison, [{
    id: 'errors', label: '',
    chart: bars({ series: [{ name: copy.before }, { name: copy.after }], groups: errorRows, fmt: formatPct, labelSeries: [0, 1] }),
    table: table('', [copy.comparison, copy.before, copy.after].map(esc),
      errorRows.map(({ label, values }) => [esc(label), ...values.map(formatPct)]), [1, 2]),
  }], c);
  const runtime = viz(copy.runtime, [{
    id: 'runtime', label: '',
    chart: bars({
      series: [{ name: copy.runtime }],
      groups: [{ label: copy.stages[2], values: [results.runtime.before] }, { label: copy.stages[3], values: [results.runtime.final] }],
      fmt: f.ms, labelSeries: [0],
    }),
    table: table('', [copy.progress, copy.runtime].map(esc),
      [[esc(copy.stages[2]), f.ms(results.runtime.before)], [esc(copy.stages[3]), f.ms(results.runtime.final)]], [1]),
    note: copy.timing,
  }], c);
  const modelRows = [
    { label: copy.original, values: [results.modelBytes.original / 1000] },
    { label: copy.compressed, values: [results.modelBytes.compressed / 1000] },
  ];
  const model = viz(copy.model, [{
    id: 'model', label: '',
    chart: bars({ series: [{ name: copy.model }], groups: modelRows, fmt: f.kb, labelSeries: [0] }),
    table: table('', ['', copy.model].map(esc),
      modelRows.map(({ label, values }) => [esc(label), f.kb(values[0])]), [1]),
  }], c);
  const cards = copy.topics.map(([heading, detail]) => `<li class="card"><h3>${esc(heading)}</h3><p>${esc(detail)}</p></li>`).join('');
  const body = `${hero(c.nav.improvements, c.teaser.improvements.title, copy.description, kpis([
    [f.pct(results.final.matches / results.items, 1), copy.exact],
    [f.pct(results.final.strict / results.items, 1), copy.strict],
    [f.pct(results.recall.final / results.recall.positions, 2), copy.recall],
  ]))}
    <div class="wrap">
      ${section('approach', copy.approach, `<ul class="grid">${cards}</ul>`)}
      ${section('quality', copy.progress, progress + errors)}
      ${section('runtime', copy.runtime, runtime)}
      ${section('model', copy.model, model)}
      ${section('method', copy.method, `<p>${esc(copy.pageNote)}</p><p><a href="${infoPath(lang, 'benchmark')}">${esc(c.nav.benchmark)}</a></p>`)}
    </div>`;
  return shell({ lang, page: 'improvements', title, description: copy.description, body, assets, ld: {
    '@type': 'Article', headline: title, description: copy.description, inLanguage: lang,
    author: { '@id': abs('/#author') },
  } });
}

export function renderInfoPage(lang: InfoLang, page: InfoPage, assets: PageAssets): string {
  pageLang = lang;
  if (page === 'improvements') return renderImprovements(lang, assets);
  return page === 'algorithm' ? renderAlgorithm(lang, assets) : page === 'extension' ? renderExtension(lang, assets) : renderBenchmark(lang, assets);
}

/** Teaser cards linking to the information pages, for the landing pages. */
export function infoTeaser(lang: InfoLang): string {
  pageLang = lang;
  const c = CONTENT_INFO[lang];
  return `<ul class="more-cards" lang="${lang}" dir="${dirOf(lang)}">${INFO_PAGES.map((p) => `<li><a href="${infoPath(lang, p)}" hreflang="${lang}"><h3>${esc(c.teaser[p].title)}</h3><p>${inline(c.teaser[p].text)}</p></a></li>`).join('')}</ul>`;
}

export { INFO_CSS };
export type { BenchSummary };
