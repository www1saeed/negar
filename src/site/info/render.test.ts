import { version } from '../../../package.json';
import { describe, expect, it } from 'vitest';
import { alignmentCost, alignmentTrace, costTables } from '../../engine/dictionary';
import { parseUnits } from '../../engine/translit';
import { DICT } from '../../ui/i18n';
import { SITE_URL } from '../config';
import { renderPages } from '../render';
import { INFO_LANGS, INFO_PAGES, infoLangFor, infoPath, TRACE_WORDS, type BenchData, type BenchRun } from './config';
import { infoClient } from './client';
import { renderInfoPage } from './render';
import { convert, engineFacts, ezafeCompare, traceWord } from './trace';

const summary = (exactMatch: number, items = 580) => ({ items, exactMatch, cer: 0.01, wer: 0.03 });
const run = (label: string, exact: number, items = 580): BenchRun => ({
  label,
  datasetVersion: items === 580 ? '1.0.0' : '1.1.0',
  overall: summary(exact, items),
  original: summary(exact),
  byCategory: { chat: summary(exact - 0.2, 35), words: summary(exact, 100) },
  byCategoryAll: { chat: summary(exact - 0.2, items === 580 ? 35 : 54), words: summary(exact, items === 580 ? 100 : 106) },
  byDifficulty: { '1': summary(exact, 339), '4': summary(exact - 0.2, 35) },
  bySince: items === 580 ? undefined : { '1.0.0': summary(exact), '1.1.0': summary(exact - 0.1, 92) },
  zwnjF1: 1,
});
const bench: BenchData = { releases: [run('1.0.0', 0.848), run('1.1.0', 0.919)], current: { ...run('main', 0.972, 672), commit: 'abc1234', ms: 300 } };
const assets = { head: '<script type="module" src="/assets/app.js"></script>\n<link rel="stylesheet" href="/assets/app.css">', bench };

const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const all = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);

describe('Informationsseiten', () => {
  for (const lang of INFO_LANGS) {
    for (const page of INFO_PAGES) {
      const html = renderInfoPage(lang, page, assets);
      it(`${lang}/${page}: lang, dir, Titel, Description, Canonical, hreflang`, () => {
        expect(html).toContain(`<html lang="${lang}" dir="${lang === 'fa' ? 'rtl' : 'ltr'}" data-page="info">`);
        const title = attr(html, /<title>(.*?)<\/title>/)!;
        expect(title.length).toBeGreaterThan(18);
        expect(title.length).toBeLessThanOrEqual(75);
        const desc = attr(html, /<meta name="description" content="(.*?)">/)!;
        expect(desc.length).toBeGreaterThanOrEqual(100);
        expect(desc.length).toBeLessThanOrEqual(175);
        expect(attr(html, /<link rel="canonical" href="(.*?)">/)).toBe(`${SITE_URL}/${lang}/${page}/`);
        expect(all(html, /<link rel="alternate" hreflang="(.*?)" href=/g)).toEqual([...INFO_LANGS, 'x-default']);
        expect(html).toContain('href="/assets/app.css"');
        expect(html).not.toContain('app.js');
        expect(html.replace(/<script>[\s\S]*?<\/script>/g, '')).not.toMatch(/undefined|NaN|\[object Object\]/);
      });

      it(`${lang}/${page}: genau eine h1 und keine übersprungenen Überschriftenebenen`, () => {
        const levels = all(html, /<h([1-6])[\s>]/g).map(Number);
        expect(levels.filter((l) => l === 1)).toHaveLength(1);
        expect(levels[0]).toBe(1);
        for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
      });

      it(`${lang}/${page}: interne Links zeigen auf vorhandene Seiten, IDs sind eindeutig`, () => {
        const files = new Set(renderPages(assets).map((p) => `/${p.file.replace(/index\.html$/, '')}`));
        for (const href of all(html, /href="(\/[^"#]*)"/g)) {
          if (/\.(svg|png|webmanifest|css)$/.test(href)) continue;
          expect(files.has(href), href).toBe(true);
        }
        const ids = all(html, /\sid="([^"]+)"/g);
        expect(new Set(ids).size).toBe(ids.length);
        for (const target of all(html, /href="#([^"]+)"/g)) expect(ids, target).toContain(target);
        for (const ref of all(html, /aria-controls="([^"]+)"/g)) expect(ids, ref).toContain(ref);
      });
    }
  }

  it.each(INFO_LANGS)('renders versioned quality pages without GitHub links (%s)', (lang) => {
    const benchmark = renderInfoPage(lang, 'benchmark', assets);
    const improvements = renderInfoPage(lang, 'improvements', assets);
    expect(benchmark).toContain(`href="/${lang}/improvements/"`);
    const label = lang === 'fa' ? `نگار ${version.replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]).replaceAll('.', '٫')}` : `Negar ${version}`;
    for (const html of [benchmark, improvements]) {
      expect(attr(html, /<title>(.*?)<\/title>/)).toContain(label);
      expect(html).not.toMatch(/github\.com|f5e4de0|1\.3\.0/);
    }
    expect(attr(benchmark, /<h1>(.*?)<\/h1>/)).not.toContain(label);
    expect(improvements).toContain('data-variant="progress"');
    expect(improvements).toContain('data-variant="errors"');
    expect(improvements).toContain('data-variant="runtime"');
  });

  it.each(INFO_LANGS)('shows the version in small print and the localized name in titles (%s)', (lang) => {
    const label = lang === 'fa' ? `نگار ${version.replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]).replaceAll('.', '٫')}` : `Negar ${version}`;
    for (const page of INFO_PAGES) {
      const html = renderInfoPage(lang, page, assets);
      expect(attr(html, /<h1>(.*?)<\/h1>/), page).not.toMatch(/[\d۰-۹][.٫][\d۰-۹]/);
      expect(html, page).toContain(`<span class="ihero__version">${label}</span>`);
      expect(attr(html, /<title>(.*?)<\/title>/), page).toContain(label);
      if (lang === 'fa') expect(`${attr(html, /<title>(.*?)<\/title>/)} ${attr(html, /<h1>(.*?)<\/h1>/)}`, page).not.toContain('Negar');
    }
  });

  it.each(INFO_LANGS)('offers the page in every language from the header menu (%s)', (lang) => {
    const header = renderInfoPage(lang, 'benchmark', assets).split('<header class="ihead">')[1].split('</header>')[0];
    expect(header).toContain('popovertarget="lang-menu"');
    const menu = header.split('id="lang-menu" popover')[1];
    expect(all(menu, /href="([^"]+)"/g)).toEqual(INFO_LANGS.map((l) => `/${l}/benchmark/`));
    expect(menu).toContain(`lang="${lang}" aria-current="page"`);
  });

  it.each([
    ['de', '672 Fälle des öffentlichen Benchmarks dienten auch zur Verbesserung'],
    ['en', '672 public benchmark cases also informed converter development'],
    ['fa', '۶۷۲ نمونهٔ بنچمارک عمومی برای بهبود مبدل هم استفاده کردیم'],
  ] as const)('discloses development use in the public benchmark introduction (%s)', (lang, disclosure) => {
    const html = renderInfoPage(lang, 'benchmark', assets);
    expect(attr(html, /<p class="ihero__lead">([^<]+)<\/p>/)).toContain(disclosure);
  });

  it('Seiten in fr/es/it verweisen auf die englische Fassung', () => {
    expect(infoLangFor('fr')).toBe('en');
    expect(infoLangFor('fa')).toBe('fa');
    expect(infoPath('de', 'benchmark')).toBe('/de/benchmark/');
  });

  it('das Client-Skript ist eigenständig und syntaktisch gültig', () => {
    const src = `(${infoClient.toString()})`;
    expect(() => new Function(src)).not.toThrow();
    expect(src).not.toMatch(/__vite_ssr|import\(|require\(/);
  });

  it('compares complete results only for the same dataset version and item count', () => {
    const releases = [
      { ...run('older', 0.81, 672), datasetVersion: '1.0.1' },
      run('partial', 0.82, 671),
      run('matching', 0.83, 672),
    ];
    const html = renderInfoPage('en', 'benchmark', { ...assets, bench: { ...bench, releases } });
    const comparison = html.split('id="quality"')[1].split('</table>')[0];
    expect(comparison).toContain('Release matching');
    expect(comparison).toContain(`Negar ${version}`);
    expect(comparison).not.toContain('Release older');
    expect(comparison).not.toContain('Release partial');
    expect(html).toContain('Release older');
  });

  it.each([
    ['de', 'Negar', 'Entwicklung'],
    ['en', 'Negar', 'Development'],
    ['fa', 'نگار', 'نسخهٔ در دست توسعه'],
  ] as const)('uses the public product name in every %s benchmark view', (lang, name, internal) => {
    const html = renderInfoPage(lang, 'benchmark', assets);
    const displayedVersion = lang === 'fa'
      ? version.replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]).replaceAll('.', '٫')
      : version;
    expect(html).toContain(`<th scope="row">${name} ${displayedVersion}</th>`);
    if (lang === 'fa') {
      expect(html).toContain('۹۴٫۲٪');
      expect(html).toContain('نسخهٔ ۱٫۱٫۰');
      expect(html).not.toContain('نسخهٔ 1.1.0');
    }
    expect(html).not.toContain(`${internal} ${version}`);
  });

  it('der Benchmark zeigt frühere Releases und die aktuelle Version', () => {
    const html = renderInfoPage('en', 'benchmark', assets);
    expect(html).toContain('Release 1.0.0');
    expect(html).toContain('97.2%');
    expect(html).toContain('94.2%');
    expect(html).not.toContain('1.3.0');
    // Without benchmark data the page still renders the performance sections.
    const bare = renderInfoPage('de', 'benchmark', { head: '' });
    expect(bare).toContain('id="speed"');
    expect(bare).toContain('/src/site/info/styles-entry.ts');
  });

  it('Balken, Gitterlinien und Achsenbeschriftungen bleiben innerhalb des Diagramms', () => {
    const html = renderInfoPage('de', 'benchmark', assets);
    const positions = [...html.matchAll(/(?:inset-inline-start:|--w:\s?)(-?[\d.]+)%/g)].map((m) => Number(m[1]));
    expect(positions.length).toBeGreaterThan(100);
    for (const p of positions) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }
  });

  it('die Erweiterungsseite verlinkt die Stores mit einem Installationsbutton für Edge', () => {
    const html = renderInfoPage('de', 'extension', assets);
    expect(html).toContain('https://addons.mozilla.org/de/firefox/addon/negar/');
    expect(html).toContain('https://chromewebstore.google.com/detail/maioifdblpmnblnpgglbklllbokpeeco');
    expect(html).toContain('href="https://microsoftedge.microsoft.com/addons/detail/negar-%E2%80%93-finglish-to-persi/fmcbcjbpnflaeneaneglkglkkhlhcmah" rel="noopener">Installieren · Edge</a>');
    expect(renderInfoPage('en', 'extension', assets)).toContain('https://addons.mozilla.org/en-US/firefox/addon/negar/');
  });
});

describe('Rechnungen der Algorithmus-Seite', () => {
  it('die Alignment-Tabelle endet bei denselben Kosten wie alignmentCost', () => {
    for (const [pg, fa] of [['fateme', 'فاطمه'], ['nazar', 'نظر'], ['khahar', 'خواهر'], ['abru', 'ابرو'], ['soal', 'سؤال']]) {
      const units = parseUnits(pg);
      const t = alignmentTrace(units, fa);
      expect(t.total).toBeCloseTo(alignmentCost(units, fa), 9);
      // The path visits every unit and letter once and its step costs add up to the total.
      expect(t.path.reduce((s, p) => s + p.cost, 0)).toBeCloseTo(t.total, 9);
      expect(t.path.at(-1)).toMatchObject({ i: units.length, j: [...fa].length });
    }
  });

  it('Traces zeigen echte Ergebnisse der Engine', () => {
    const t = traceWord('fatemeh');
    expect(t.key).toBe('fateme');
    expect(t.skeleton).toBe('ftm');
    expect(t.output).toBe('فاطمه');
    expect(t.hits[0].fa).toBe('فاطمه');
    expect(t.hits[0].score).toBeCloseTo(t.hits[0].cost + t.hits[0].rarity, 2);
    expect(t.steps.at(-1)?.[1]).toBe('fateme');
    expect(convert('fasle bahar')).toBe('فصل بهار');
  });

  it('die Tabelle erklärt die angezeigten Kosten, auch bei umgelesener Endung', () => {
    for (const word of TRACE_WORDS) {
      for (const h of traceWord(word).hits) {
        const end = h.matrix.cost.at(-1)!.at(-1)!;
        expect(end + h.matrix.surcharge, `${word} → ${h.fa}`).toBeCloseTo(h.cost, 2);
      }
    }
    const mostafa = traceWord('mostafa').hits.find((h) => h.fa === 'مصطفی')!;
    expect(mostafa.matrix.surcharge).toBeGreaterThan(0);
    expect(mostafa.matrix.units.at(-1)).toBe('i');
    const nahai = traceWord('nahai').hits.find((h) => h.fa === 'نهایی')!;
    expect(nahai.matrix.units.slice(-2)).toEqual(['y', 'i']);
  });

  it('Kostentabellen und Konstanten kommen aus dem Code', () => {
    const c = costTables();
    expect(c.match.medial[c.units.indexOf('i')][c.letters.indexOf('ی')]).toBe(0);
    expect(c.match.initial[c.units.indexOf('e')][c.letters.indexOf('ا')]).toBe(0);
    expect(c.skipPinglish.find((r) => r.unit === 'a')).toMatchObject({ medial: 0.3, final: 1.5 });
    const f = engineFacts();
    expect(f.constants.DICT_CONFIDENT).toBe(0.8);
    expect(f.dictionaryWords).toBeGreaterThan(20000);
    expect(f.wordPairs).toBeGreaterThan(100000);
  });

  it('der Ezafe-Vergleich nutzt die Strafe des Codes', () => {
    const r = ezafeCompare('morede');
    expect(r.stem?.fa).toBe('مورد');
    expect(r.penalty).toBe(0.25);
  });
});

it('keeps the About figures in sync with the combined dictionary and pair index', () => {
  const { dictionaryWords, verbStems, wordPairs } = engineFacts();
  for (const { about } of Object.values(DICT)) {
    const digits = about.points.map(p => p.text).join(' ')
      .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6f0)).replace(/[^0-9]/g, '');
    for (const n of [dictionaryWords, verbStems, wordPairs]) expect(digits).toContain(String(n));
    expect(about.sources).toContain('V5 Minimal (CC BY-SA 4.0)');
  }
});

it('shows context ranking after the pair pass with a real example in every locale', () => {
  for (const lang of INFO_LANGS) {
    const html = renderInfoPage(lang, 'algorithm', assets);
    expect(html.indexOf('id="pipe-rank"')).toBeGreaterThan(html.indexOf('id="pipe-pairs"'));
    const panel = html.split('id="pipe-rank"')[1].split('id="pipe-orthography"')[0];
    expect(panel).toContain('V5 Minimal');
    expect(panel).toContain(convert('in chie dige?'));
  }
});
