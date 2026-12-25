<p align="center">
  <img src="docs/banner.svg" alt="Negar · نگار – Pinglish to Persian" width="720">
</p>

<p align="center">
  <b>Type Persian in Latin letters. Get clean, correctly spelled Persian – offline.</b><br>
  <sub>فارسی را با حروف لاتین بنویسید و متن فارسیِ درست و تمیز تحویل بگیرید – بدون اینترنت.</sub>
</p>

<p align="center">
  <b>English</b> · <a href="README.de.md">Deutsch</a> · <a href="README.fa.md">فارسی</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-16856e"></a>
  <img alt="Offline first" src="https://img.shields.io/badge/offline-first-16856e">
  <img alt="UI languages" src="https://img.shields.io/badge/UI-fa%20·%20en%20·%20de%20·%20fr%20·%20es%20·%20it-16856e">
</p>

---

**Negar** (نگار – Persian for *writing, painting*) converts **Finglish / Pinglish** into proper
Persian script with right-to-left layout, correct half-spaces (نیم‌فاصله / ZWNJ) and Persian
punctuation. The Persian output is directly editable, and Negar can remember confirmed
corrections in this browser profile while local storage is available.

### Negar 1.4.0

Add, edit and undo saved corrections, and choose where each one applies. The browser extension is available in Persian, English and German. See the [changelog](CHANGELOG.md) and the [release report](bench/release-1.4.0.md).

Conversion matches 1.3.1 on both evaluation sets. On the 500-sentence evaluation, normalized exact match was 64.0% at the blind checkpoint and 94.2% after tuning on the same sentences. The separate public regression benchmark matched 650 of 672 cases. See the [Negar 1.3.1 evaluation](bench/release-1.3.1.md).

Type `in chie dige?` in [Negar](https://negar.1irani.com/) to get **این چیه دیگه؟**.
After the offline indicator appears, disconnect and reload to try it again.
Close the correction keyboard to resume Latin typing in the original editor.
[Read the research report](docs/RESEARCH.md) or [check the performance results](docs/PERFORMANCE.md).

Negar uses neighboring words to rank alternative spellings offline.
Your saved corrections still take priority. The desktop file, PWA and browser
extensions use the existing dictionary, word pairs and a small colloquial
Persian model trained on 200 original dialogue lines. The model ranks existing
alternatives in context, for example `ye bar dige` → یه بار دیگه.
Standard builds also embed the losslessly compressed [V5 Minimal](docs/MODEL_RIGHTS.md#v5-minimal),
an offline aggregate licensed separately under [CC BY-SA 4.0](licenses/v5-minimal.txt).
The dialogue model takes priority for phrases with matching neighbors.
The full V5 table stays local. For a smaller build without Minimal, set
`NEGAR_MINIMAL_MODEL=0` before `npm run build` or `npm run build:extension`.
On the [868-sentence holdout](DEVELOPMENT.md#issue-82--lossless-compression-and-independent-evaluation),
Minimal matched 98 sentences exactly, compared with 88 for the smaller build.
The word error rate fell from 19.32% to 17.90%. Most of this reduction came
from the 600 examples with synthetic romanization.

Before the colloquial model was added, 161 of 600 external sentences matched exactly after
normalization, compared with 159 for 1.2.1. Four sentences became correct and
two lost an exact match. See the [release evaluation](bench/release-1.3.md)
for error rates, performance costs and limitations. The [benchmark report](bench/results/v1.4.0.md) covers 672 development cases.
Download links point to published versions.

<p align="center">
  <img src="docs/screenshot.png" alt="Negar screenshot" width="900">
</p>

## Features

- **Live conversion** with any spelling variant – `mirawam`, `mi rawam`, `mi-rawam`, `miravam` → می‌روم
- **Persian orthography built in**
  - ZWNJ for می‌/نمی‌ verbs, plurals ‌ها and perfect tense ‌است: `mah ha` → ماه‌ها, `rafte ast` → رفته‌است
  - ی/ک instead of Arabic ي/ك, آ at word start, Persian digits ۰–۹, ، ؛ ؟
  - Possessive and indefinite suffixes, ezafe, verb clitics (`mibinamet` → می‌بینمت)
- **Editable output**: fix letters or words directly in the Persian text. Your edits survive
  while you keep typing in the Pinglish field.
- **Built-in dictionary of 27,123 Persian words**: words are matched by their consonants, so `nazar` → نظر, `taraf` → طرف, `fatemeh` → فاطمه work without correction
- **Contextual spelling** uses Ezafe and 113,873 distinct word pairs after the Leipzig data loads. Try `daste rast` → دست راست, `daneshgahe tehran` → دانشگاه تهران, `nane barbari` → نان بربری
- **Alternatives for ambiguous letters** (س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ) via click or `Alt+1…9`, ordered by likelihood, with dictionary words that share the same consonants first
- **Learns your corrections** locally, including context from the previous and following words, and
  you can search, delete, export or import them as JSON
- **Keep English words** in Latin letters with one click (`Alt+0`), e.g. *WhatsApp*
- **Write a word yourself** on the Persian on-screen keyboard (`Alt+T`) when the right spelling
  is not among the alternatives, e.g. `tarahi` → طراحی. Negar replaces the word and learns it.
- **Choose where a correction applies**: only here, always, or as a word part at the start, in the
  middle or at the end of longer words. `tarah` → طراح then also gives `tarahi` → طراحی and
  `tarahha` / `tarah-ha` → طراح‌ها. Known words keep their spelling, and a preview lets you exclude others.
- **Undo what was learned**: Negar shows each correction it learned or forgot, with an undo button.
  Add and edit corrections in the list, and split or join a word with one button.
- **Keyboard mode** (`Alt+M`): type Persian directly in a single editor with a realistic on-screen
  keyboard. Your computer keyboard types Persian too (standard Persian layout). The text is kept
  exactly as typed, with no conversion or correction. When you switch, the already converted text
  is taken over. Both modes keep their own text.
- **One-click copy** of clean Unicode text for WhatsApp, e-mail, Word …
- **Settings in one place** (⚙ or `Alt+S`): Persian digits, perfect ending رفته‌است / رفته است, visible ZWNJ, language, light or dark theme, font size
- **UI and built-in guide** in فارسی · English · Deutsch · Français · Español · Italiano
- **Private and offline**: the conversion runs on your device, so your text is never sent anywhere. All data stays in your browser profile.
  After the first visit the website works fully offline (installable PWA); the desktop build is
  a single HTML file that needs no server at all.

## Quick start

Local builds use [Node.js](https://nodejs.org) 24, as in CI.

```bash
git clone https://github.com/www1saeed/negar.git
cd negar
npm ci
npm run dev          # http://localhost:5173
```

### Use it like a desktop app

**Download:** get `negar.html` from the [latest release](https://github.com/www1saeed/negar/releases/latest) and open it by double-click – no build needed.

`npm run build` produces **one self-contained file**, `dist/index.html`, with code, styles and
font embedded (plus the website in `dist-web/`, see below). Open it by double-click; no server,
no internet and no service worker are needed. `npm run build:desktop` builds only this file.

On Windows, this creates a desktop shortcut **Negar** that opens the app in its own window:

```powershell
npm run shortcut
```

### Install & use offline (no build needed)

Open **https://negar.1irani.com** once while online. From then on it also works without internet.

- **Chrome / Edge** (Windows, macOS, Linux): click **Install app** in Negar's toolbar (or the
  install icon in the address bar). Negar then starts from the Start menu, desktop or Dock in its own window.
- **Android** (Chrome): menu ⋮ → *Install app* / *Add to home screen*.
- **iPhone / iPad** (Safari): Share → *Add to Home Screen*. **Mac** (Safari): File → *Add to Dock*.

Once everything is stored, the toolbar shows **Ready offline**. New versions download in the
background; **Update** in the toolbar applies one immediately, otherwise it is used the next time
you open Negar. Your corrections stay in that browser; use *Settings → Corrections → Export JSON / Import JSON*
to back them up or move them.

### Use Negar in other sites

The Chrome, Edge and Firefox extension converts a selection or the whole field from the
right-click menu. The same menu opens a Persian keyboard. After conversion, place the caret
on a converted word to see suggestions or learn a correction. See the
[extension guide](docs/EXTENSION.md#install) for local builds and store installation.
The extension stores its corrections separately from the app. See
[privacy and offline storage](docs/PRIVACY.md).

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Enter` / `Alt+C` | Copy Persian text |
| `Alt+1` … `Alt+9` | Pick an alternative for the word at the cursor |
| `Alt+0` | Keep the word in Latin letters |
| `Alt+R` | Reset word to the automatic suggestion and forget the correction |
| `Shift+Space` (Persian field) | Insert ZWNJ (نیم‌فاصله) |
| `Alt+N` | Show ZWNJ as `·` |
| `Alt+L` | Clear |
| `Alt+K` | Manage corrections |
| `Alt+S` | Settings |
| `Alt+T` | Persian keyboard: write the word at the cursor yourself |
| `Alt+M` | Switch between Pinglish and keyboard mode |
| `F1` / `Alt+H` | Guide |

`` `Text in backticks` `` is passed through unchanged. You can prefill a link with
`#lang=fa&text=salam`; the hash is never sent to a server.

## How it works

```
src/
├─ engine/                 pure TypeScript, no DOM, fully unit-tested
│  ├─ tokenizer.ts         lossless tokenization (words, numbers, punctuation, Persian text, `literals`)
│  ├─ canonical.ts         spelling normalization → canonical key (w/v, oo/u, q/gh, x/kh, eh/e …)
│  ├─ lexiconData.ts       ~370 common words (formal + colloquial) with alternatives
│  ├─ morphology.ts        verbs (prefix + stem + ending + clitic, perfect), noun suffixes
│  ├─ dictionary.ts        consonant-skeleton index over the word list, vowel-aware ranking
│  ├─ register.ts / colloquial.json  dialogue counts and context scoring
│  ├─ ngramData/minimal.bin  reduced aggregate, compressed at build time
│  ├─ dictionaryData.ts    27,123 words + 690 verb stem pairs (generated from hazm)
│  ├─ pairs.ts / pairData.ts  13,537 word pairs as a tie-breaker (generated from Common Voice)
│  ├─ frequencyData.ts     word frequencies that correct the dictionary ranking (generated, from Common Voice)
│  ├─ translit.ts          position-aware rule fallback + n-best candidates for ambiguous letters
│  ├─ orthography.ts       Persian character normalization, ZWNJ cleanup, digits, punctuation
│  ├─ engine.ts            pipeline: tokens → groups → learned › lexicon › morphology › rules
│  └─ sync.ts              maps edits in the output back to segments (overrides + learn events)
├─ storage/                persistence behind a small key-value interface (localStorage by default)
└─ ui/                     React UI, i18n (6 languages), guide, corrections manager
   └─ keyboard/            reusable Persian on-screen keyboard: layout + physical key mapping,
                           presentational component, caret-aware text hooks, themable CSS
```

The engine returns **segments** `{src, key, auto, base, candidates}`. The output text is
`concat(override ?? auto)`. An edit in the Persian field is diffed (prefix/suffix with a caret
hint) and stored as overrides on the affected segments. Re-rendering therefore reproduces
exactly what you typed, so the caret never jumps. Single-word edits are learned (debounced)
under the canonical key, so `mirawam`, `mi rawam` and `mi-rawam` share one correction.

## Development

See the [benchmark guide](docs/BENCHMARK.md), [data and licenses](docs/DATA_SOURCES.md), and
[build, QA and release guide](docs/RELEASING.md).

```bash
npm test             # Vitest unit tests (engine, sync, storage, keyboard, SEO pages)
npm run typecheck
npm run build        # typecheck + desktop file (dist/index.html) + website (dist-web/)
npm run build:desktop
npm run build:web
npm run preview      # serve dist-web/ on http://localhost:4173 (with service worker)
npm run og-image     # regenerate public/og-image.png (social preview)
npm run store-images # regenerate the store screenshots and promotional images
npm run bench        # quality benchmark: exact match, CER, WER, ZWNJ … (docs/BENCHMARK.md)
npm run build:extension
npm run bench:performance -- --offline-check
npm run bench:budgets
```

**Measuring quality:** run `npm run bench -- --no-write --compare bench/results/v1.2.1.json` before and
after a change to the engine and include the result in the pull request. See
[docs/BENCHMARK.md](docs/BENCHMARK.md) for the metrics, the dataset and how to add items.

**Extending the lexicon:** add lines like `ketab, ketaab = کتاب | alternative` to
[`src/engine/lexiconData.ts`](src/engine/lexiconData.ts).

**Adding a UI language:** add an entry to `LANGS` and a dictionary in
[`src/ui/i18n.ts`](src/ui/i18n.ts). TypeScript checks that every string is translated.

## Library: `@1irani/negar`

The orthography and Virastar rules (Persian letters and digits, half-spaces, punctuation,
spacing) are also published as the dependency-free npm package
[`@1irani/negar`](packages/core/README.md), used by [AVA Negar](https://github.com/www1saeed/ava-negar).
The app imports the same source from `packages/core/src`. Release: bump the version in
`packages/core/package.json`, then push a tag `core-vX.Y.Z`
([`publish-core.yml`](.github/workflows/publish-core.yml), npm Trusted Publishing, no token).

## Website, SEO & offline architecture

The website is generated at build time as **static, indexable HTML** – no framework change, just
a small Vite plugin ([`tools/site-plugin.ts`](tools/site-plugin.ts)):

```
/            language-neutral start page: full-screen app + links to all languages (x-default)
/fa/ /en/ /de/ /fr/ /es/ /it/
             landing page per language: hero, embedded converter, examples, features,
             offline & install guide, privacy, FAQ – readable without JavaScript
/sitemap.xml /robots.txt /404.html /sw.js /manifest.webmanifest
```

```
src/site/
├─ content/<lang>.ts       landing-page text per language (typed, all six complete)
├─ render.ts               HTML, meta tags, hreflang, Open Graph, JSON-LD, sitemap, robots
├─ config.ts               site URL, languages, example sentences (converted by the engine at build)
└─ site.css                landing-page styles (RTL/LTR, light/dark)
src/pwa/sw.template.js     service worker (versioned precache, network-first pages, controlled updates)
src/ui/pwa.ts, OfflineStatus.tsx   registration + “Ready offline / Offline / Update” status
tools/                     Vite plugins: site pages (web) and single-file inlining (desktop)
```

Each page has its own title, description, canonical URL, `hreflang` links for all languages,
Open Graph/Twitter metadata and structured data (`WebApplication`, `FAQPage`, `WebSite`,
`Person`). Details – caching strategies, browser support, Search Console setup, optional
privacy-friendly analytics and the test procedure – are in **[docs/WEBSITE.md](docs/WEBSITE.md)**.

### GitHub Pages

The workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs the tests, builds
both modes and publishes `dist-web/` on every push to `main`. Enable it once under
**Settings → Pages → Source: GitHub Actions** (custom domain: negar.1irani.com). Optional
repository variables for Search Console verification and cookieless analytics are described in
[docs/WEBSITE.md](docs/WEBSITE.md#6-deployment-github-pages).

## Limitations

Pinglish is ambiguous. Whether a short *a* is written with ا, and which of س/ص/ث is meant,
often cannot be decided from the Latin spelling alone. The dictionary picks the most frequent
matching word, which is not always the one you mean (`makan`: ماکان or مکان). Words that are not in
the dictionary go through the rule-based
fallback and may need one correction, which Negar then remembers. For words missing from the
alternatives, the Persian keyboard (`Alt+T`) lets you type the exact spelling.

Offline use needs one online visit first. Corrections are stored per browser (and per installed
app or desktop file); Safari may clear data of websites unused for 7 days unless Negar is added to
the home screen. Browser-specific install options are listed in [docs/WEBSITE.md](docs/WEBSITE.md#browser-support).

## Author

Developed by **[Saeed Hatami](https://1saeed.com)**. Issues and pull requests are welcome.

## License

[MIT](LICENSE). The bundled font and the logo glyphs are based on
[Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL Open Font License 1.1).
The word list and verb stems come from [hazm](https://github.com/roshan-research/hazm) (MIT). Regenerate them with
`node scripts/build-dictionary.mjs <words.dat> <verbs.dat>`.
The word pairs and word frequencies are counted in the Persian sentences of [Mozilla Common Voice](https://github.com/common-voice/common-voice/tree/main/server/data/fa) (CC0 1.0). Regenerate them with
`node scripts/build-pairs.mjs <folder with the fa/*.txt files>` and
`node scripts/build-frequencies.mjs <same folder>` (both after every run of `build-dictionary.mjs`).
Additional word pairs, loaded on demand, are counted in the Persian news corpus 2024 of the [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download) (CC BY 4.0, [attribution](licenses/leipzig-corpora.txt)). Regenerate them with
`node scripts/build-leipzig-pairs.mjs <fas_news_2024_1M folder>`.
