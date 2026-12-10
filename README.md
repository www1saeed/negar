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

**Negar** (نگار – Persian for *writing, painting*) converts **Pinglish / Finglish** into proper
Persian script with right-to-left layout, correct half-spaces (نیم‌فاصله / ZWNJ) and Persian
punctuation. The Persian output is directly editable, and every correction you make is
**learned permanently**.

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
- **Alternatives for ambiguous letters** (س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ) via click or `Alt+1…9`
- **Learns your corrections** permanently, also context-sensitively (by previous word), and
  you can search, delete, export or import them as JSON
- **Keep English words** in Latin letters with one click (`Alt+0`), e.g. *WhatsApp*
- **Write a word yourself** on the Persian on-screen keyboard (`Alt+T`) when the right spelling
  is not among the alternatives, e.g. `tarahi` → طراحی. Negar replaces the word and learns it.
- **Word-start corrections (optional)**: mark a correction as a word start and it also applies to
  longer words beginning with it. `tarah` → طراح then also gives `tarahi` → طراحی,
  `tarahha` / `tarah-ha` → طراح‌ها, `tarahan` → طراحان. Off by default, so short words like `dar` stay safe.
- **Keyboard mode** (`Alt+M`): type Persian directly in a single editor with a realistic on-screen
  keyboard. Your computer keyboard types Persian too (standard Persian layout). The text is kept
  exactly as typed, with no conversion or correction. When you switch, the already converted text
  is taken over. Both modes keep their own text.
- **One-click copy** of clean Unicode text for WhatsApp, e-mail, Word …
- **UI and built-in guide** in فارسی · English · Deutsch · Français · Español · Italiano
- **Private and offline**: no server and no tracking. All data stays in your browser profile.

## Quick start

Requirements: [Node.js](https://nodejs.org) 20.19+ or 22+.

```bash
git clone https://github.com/www1saeed/negar.git
cd negar
npm install
npm run dev          # http://localhost:5173
```

### Use it like a desktop app

`npm run build` produces **one self-contained file**, `dist/index.html`, with code, styles and
font embedded. Open it by double-click; no server is needed.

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

Updates are picked up automatically the next time you open Negar online. Your corrections stay in
that browser; use *Corrections → Export JSON / Import JSON* to back them up or move them.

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
│  ├─ translit.ts          position-aware rule fallback + candidates for ambiguous letters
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

```bash
npm test             # Vitest unit tests (engine, sync, storage)
npm run typecheck
npm run build        # single-file build in dist/
```

**Extending the lexicon:** add lines like `ketab, ketaab = کتاب | alternative` to
[`src/engine/lexiconData.ts`](src/engine/lexiconData.ts).

**Adding a UI language:** add an entry to `LANGS` and a dictionary in
[`src/ui/i18n.ts`](src/ui/i18n.ts). TypeScript checks that every string is translated.

### GitHub Pages

The workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `dist/` on every
push to `main`. Enable it once under **Settings → Pages → Source: GitHub Actions**.

## Limitations

Pinglish is ambiguous. Whether a short *a* is written with ا, and which of س/ص/ث is meant,
often cannot be decided from the Latin spelling alone. Unknown words go through the rule-based
fallback and may need one correction, which Negar then remembers. For words missing from the
alternatives, the Persian keyboard (`Alt+T`) lets you type the exact spelling.

## Author

Developed by **[Saeed Hatami](https://1saeed.com)**. Issues and pull requests are welcome.

## License

[MIT](LICENSE). The bundled font and the logo glyphs are based on
[Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL Open Font License 1.1).
