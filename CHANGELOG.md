# Changelog

All notable changes to Negar are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Long website pages show a round button that leads back to the top. Its ring fills as you
  read. Next to the converter it stays hidden, so it never covers the text fields.

### Fixed

- The Persian output follows what you type in a long text and keeps some space below the
  current line, so the suggestions no longer cover it.
- A correction of a word also applies when its ending is typed separately: with `logo` →
  لوگو, `logo hay` becomes لوگوهای. Typing لوگو های in the output is learned as well.
- A separately typed `e` after a vowel is read as Ezafe: `radio e man` becomes رادیوی من.
  A correction also applies with an attached `-ye`: with `logo` → لوگو, `logoye` becomes لوگوی.
- In the extension's panels, the name Negar lines up with the title next to it.

## [1.4.0] – 2026-12-25

### Added

- The browser extension is available in Persian, English and German. It follows the
  browser language, with English for all others, and lays out Persian right to left.
- Add and edit saved corrections in the list, which has its own toolbar button.
- Choose where a correction applies: only here, always, or as a word part with
  positions, a join and a preview to exclude wrong words. This replaces the "Word
  start" switch.
- Split or join the active word with one button. The browser extension also learns
  corrections that contain a space.
- Show what Negar learned or forgot, with an undo button. Resetting a word first
  forgets only the correction for its context.
- Word parts: a saved spelling can apply at the start, inside or at the end of
  longer words, with a chosen join and exceptions. Known words keep their
  spelling (`dar` → دار no longer changes `darya`).

### Changed

- Headers on phones are compact: a language menu replaces the row of links, and the
  information pages show their navigation in one strip that scrolls sideways.
- The information pages show the version in small print above the title. Persian pages
  use the name نگار in titles.

### Fixed

- A chosen spelling stays on screen when the words on both sides of it change.
  It also survives retyping the word and reloading the page.
- Replacing several words with one is no longer learned for the first word alone
  (`khub ast` → عالیه changed every later `khub` in the same context).
- Text typed between two words (خوب، است) keeps its space when a deleted word next to it returns.
- A word deleted in the Persian text no longer sticks to the next one when it returns
  because its Pinglish source was changed.
- Joining a word again after splitting it restores its saved spelling and word part.
  Other places where the same word was split keep their spelling, even if their
  neighbouring words changed.
- Word ends with a chosen join also apply before plural endings (`sinapurha`).
- Read a separately typed `ye` as the article یه after pronouns, adverbs, time
  words and names in clear contexts (`ye dafe ye nafar` → یه دفعه یه نفر). After common people, animals and
  places, also use the verb and known word pairs (`tu kuche ye gorbe didam`).
- Learn corrections that contain a space, such as دفعه یه or a split compound.
  Learned article readings apply only before the same word and never to
  attached Ezafe (`dafeye aval`).

### Quality

- Conversion matches 1.3.1 on all 672 public benchmark cases and on the 500-sentence
  development set. The [release report](bench/release-1.4.0.md) also covers updates from 1.3.1.

## [1.3.1] – 2026-12-23

### Changed

- Improve offline spelling choices for Persian plurals, compounds, names and
  verbs. Preserve confirmed corrections and the existing compressed V5 Minimal
  model.
- Add a public improvements page with charts and refresh the benchmark for
  Negar 1.3.1. Remove repository, commit and documentation links from the app
  and public information pages.
- Reuse dictionary data across offline indexes to shorten the first conversion.

### Fixed

- Correct false country readings, ambiguous perfect and permissive verbs, and
  common colloquial nouns. Preserve learned stems in contextual noun readings.

### Quality

- In the blinded 500-sentence comparison, normalized exact match rose from
  36.60% in 1.3.0 to 64.00% in 1.3.1. After tuning on those sentences, the
  result was 94.20%, with 0.25% CER and 1.78% WER.
- Match 650 of 672 cases in the separate public regression benchmark.
  The [evaluation report](bench/release-1.3.1.md) includes candidate recall,
  measured runtime and the limits of each comparison.

## [1.3.0] – 2026-12-22

### Fixed
- Keep typing in the original editor after applying or dismissing a correction.
  The Persian keyboard no longer reopens when the next Pinglish word starts
  ([#91](https://github.com/www1saeed/negar/issues/91)).

### Changed

- Reduce the Minimal payload from 804,620 to 288,342 bytes before Base64. Both encodings produced identical output on 868 held-out sentences. The [study](docs/RESEARCH.md) reports accuracy by source and first-use costs.
- Add [size and timing checks](docs/PERFORMANCE.md) for the default build.
- Rank alternative Persian spellings using neighboring words, dictionary
  evidence and morphology. Preserve manually learned readings.
- Recognize additional colloquial object and plural endings.
- Rank ambiguous phrases offline with a compact colloquial Persian model in
  the PWA, standalone HTML and both extensions.
- Include losslessly compressed [V5 Minimal](docs/MODEL_RIGHTS.md#v5-minimal) by default in the
  PWA, desktop HTML and both extensions. Set `NEGAR_MINIMAL_MODEL=0` to
  build without it. The reduced data file is licensed
  separately under CC BY-SA 4.0. Full V5 remains excluded from distribution.
- Add historical regression scoring and a [blinded comparison with 1.2.1](bench/release-1.3.md).
  Before adding the colloquial model and V5 Minimal, exact matches rose from 159 to 161
  with two losses on 600 new examples.
  First conversion took longer in the measured Chrome profiles.

### Quality
- On the [672 development cases](bench/results/v1.3.0.md), exact matches increased
  from 639 to 640 compared with 1.2.1. Character error fell from 0.84% to 0.81%
  and word error from 2.45% to 2.31%. Two outputs improved and none regressed.

## [1.2.1] – 2026-12-20

### Website
- Added a direct installation link to Microsoft Edge Add-ons and updated the Edge instructions.
- Linked to Ava from the localized landing pages.

### Documentation
- Compared Persian corpora for shipping, benchmark use and local analysis (#37).

### Library
- New npm package `@1irani/negar` (`packages/core`, version 0.1.0, npm organization
  `1irani`): the orthography functions and the Virastar rules for half-spaces, punctuation and
  spacing, without React or other dependencies. The app uses the same source; a tag `core-vX.Y.Z` publishes the package.
- `@1irani/negar` 0.2.0: word suggestions for text that is already Persian, such as speech
  recognizer output, as the new entry point `@1irani/negar/suggest` (#68). For each word it gives
  the most likely spelling, candidates, a confidence and the reasons: words that sound alike
  (موزوع → موضوع, سد/صد), unknown words, words run together or written apart (هیچوقت,
  کتاب ها), colloquial forms with their written form (دیگه → دیگر, حقیقتیه → حقیقتی است) and
  learned corrections with context. The dictionary, frequency and pair data moved into the package;
  the app engine re-exports them. `npm run bench:suggest` measures the suggestions.
- `@1irani/negar` 0.3.0: suggestions for speech recognizer output from unclear audio (#70).
  Every word now reports whether it is `known`; the option `mark: 'unknown'` marks every unknown
  word as uncertain, also without candidates. Unknown words find similar words by sound with a
  weighted edit cost: sound-alike letters, dropped long vowels and two edits for longer words
  (بیمرستن → بیمارستان), and a misheard stem keeps its ending (فهمیتم → فهمیدم). A close word
  beats a weak split (بزرک → بزرگ). The morphology allows at most two noun endings in a row
  (کشتریم is no longer known) and now knows tanwin adverbs (حتماً), the glide after ب/ن (بیا,
  نیامد), half-space compounds (هیچ‌وقت) and some everyday loanwords (رستوران, پارک). New
  `candidatesFor(word)` gives other spellings for any word on request. The benchmark has harder
  recognizer errors, letter sequences that are no words and real words from the conversion
  benchmark: recall on the harder errors 0.64 → 0.92 (1.0 with `mark: 'unknown'`), the intended
  word among the candidates 0.75 → 0.92, letter sequences flagged 20 % → 56 % (100 %).
- `@1irani/negar` 0.4.0: quick wins from real recognizer output (#73). Clients may apply
  `best` without asking, so an unknown word now changes only when one option clearly wins: a
  sound-alike must outweigh every other option, must not rest on an ending read into the word
  (مسلت is no longer مثلت) and the word must have three letters or more (سط stays); a split
  needs halves that are words as they stand (شکارتخانه is no longer شکارت خانه). Such words are
  kept, marked and the options offered. Newly known: tanwin adverbs without the mark (فورا,
  معمولا, no longer read as a colloquial plural), the copula ست after a vowel (این‌هاست, کجاست),
  اند as a word (no longer آند) while نوشته اند and خوب اند are still joined, and واداشت, ناکرده, ذی,
  المومنین. New colloquial forms: the object marker -و (خودشو → خودش را), present -ه
  (میخوره → می‌خورد) and آوردن (میاره → می‌آورد). Conversion benchmark: unchanged. Suggestion
  benchmark: the intended word among the candidates 0.957 → 1.0, best spelling 0.957 → 0.87;
  harder recognizer errors: precision 0.92 → 0.94, candidates 0.92 → 0.94.
- `@1irani/negar` 0.4.0: candidates that follow how recognizers err (#73). Near letters
  across sound classes cost half an edit (گ/غ/ق/ک, خ/ه/ح: گربت → غربت); restoring a dropped long
  vowel costs a little less than dropping one (طاف → طواف); a letter doubled inside a word
  collapses cheaply (جاسوسسی → جاسوسی, مععظه → موعظه); a final ه may be a ی (کمه → کمی, offered next
  to کم است); and two words run together are found when one half is a short frequent word and
  the other a cheap edit away (بهاد → به یاد, کسیخم → کسی هم). Such a split is only offered, and
  does not count as a rival of a clear sound-alike. Of 15 word pairs from a real recording, 13
  now have the intended word among the first five (6 before). Harder recognizer errors: recall
  0.917 → 0.972, precision 0.943 → 0.946; the other benchmarks are unchanged.
- `@1irani/negar` 0.4.0: a context model (#73). `loadContextModel()` loads a word bigram
  model (about 2.3 MB, a separate chunk) counted in the Leipzig Persian news corpus 2024 (CC BY
  4.0, only counts): dictionary words plus 30,000 frequent other words (verb and ezafe forms),
  pairs seen at least 3 times. Once loaded, candidates are weighed by their neighbours, a
  sound-alike is marked only when the context prefers it, and a known word that hardly fits is
  flagged when a similar word fits much better (new reason `context`; the word is kept). New
  context benchmark: precision 0.40 → 0.78, recall 0.33 → 0.58; flags on correct benchmark
  sentences 13 → 10; without a lift for both words, replacing and marking work as without the
  model; the other benchmarks are unchanged or better. suggest() on 3,000 words takes about 86 ms
  instead of 36 ms with the model loaded.

## [1.2.0] – 2026-12-16

### Conversion
- About 109,000 additional word pairs from the Persian news corpus of the Leipzig Corpora
  Collection (CC BY 4.0) complement the Common Voice pairs as a tie-breaker, for example
  fasle bahar → فصل بهار and eyde noruz → عید نوروز. The web app loads them after startup as a
  separate, precached file; the desktop HTML and the extension include them (#37).
- A final -ai after a consonant can now be read as -āyi: nahai → نهایی, tamashai → تماشایی,
  rahnamai → راهنمایی. Previously only the ی reading (نهی) fit cheaply, so the word pair
  امتحان نهایی could not decide emtehane nahai (#37).
- Colloquial plural forms with را and Ezafe: ketabaro → کتابارو, aksaro → عکسارو,
  cheshmaye siah → چشمای سیاه, khodaro shokr → خدارو شکر, bacheharo → بچه‌هارو (#36).
- A final a can be read as ی after a consonant: mostafa → مصطفی, mojtaba → مجتبی,
  morteza → مرتضی, hatta → حتی (#50).
- About 20 more tanvin adverbs and spellings: kolan → کلاً, takriban → تقریباً,
  maslan → مثلاً, tabiatan → طبیعتاً, majburan → مجبوراً, akhiran → اخیراً (#50).
- Verb forms of آمدن and خواستن: nayamad → نیامد, miay → میای, miaei → می‌آیی,
  biyain → بیاین, nemikhad → نمی‌خواد, bekhad → بخواد. ب/ن before a stem with ا now
  gives بی/نی: nayoftad → نیفتاد, beandaz → بینداز, nayumad → نیومد (#50).
- Pronouns with the colloquial object marker -o (ino → اینو, uno → اونو, mano → منو) and
  plural + possessive (bacheham → بچه‌هام, ketabhat → کتاب‌هات) (#50).
- Common colloquial words with a long ā: برات, براش, چیکار, پاشو, پایین, وای (vaay), موبایل,
  مادربزرگ, and the verb فرستادن (ferestadam → فرستادم). baram stays برم (باید برم) with
  برام as a candidate (#50).
- بعد after nouns that mean "next" (hafteye bad → هفته‌ی بعد, sale bad → سال بعد), while
  ruze bad stays روز بد; khasteam, khaste-i → خسته‌ام, خسته‌ای instead of خواسته‌ام; dafe →
  دفعه (#50).
- Ezafe before a number (sale 1402 → سال ۱۴۰۲), before a pronoun with a body cue
  (daste shoma dard nakone → دست شما درد نکنه) and before a closing dar (poshte dar → پشت در)
  (#50).
- Colloquial forms of known words: -un for -ān (tabestun → تابستون, baroon → بارون), -st
  after ā (kojast → کجاست, injast → اینجاست) and possessive + -o (ketabamo, ketabmo → کتابمو,
  ketabesho → کتابشو, sedamo → صدامو) (#50).

### Benchmark

- Dataset 1.1.0: 92 new items, mainly chat, colloquial, Ezafe, verbs and ZWNJ. The 580 original
  items are unchanged. Items carry the dataset version that added them (`since`), and reports
  list original and new items apart. On the new items, exact match is 73.9 % for v1.1.0 and
  81.5 % (75 of 92) for v1.2.0 (#50).

### Browser extension
- The 1.2.0 conversion improvements above apply to the extension too.
- Plain-text ProseMirror/Tiptap composers are supported, for example in Telegram Web, which the
  extension skipped before. Multiline drafts keep their paragraphs and undo in one step.
- The caret is placed inside an empty editor line instead of before it, so the Persian keyboard
  no longer adds an empty line in Firefox.
- The toolbar button opens a popup instead of silently turning Negar off for the site. The popup
  shows the site's state with an on/off button, a short guide and links to negar.1irani.com.
  **Alt+Shift+O** still toggles the site directly. On a site where Negar is off, its commands
  show a short notice instead of doing nothing.
- The suggestions and the Persian keyboard show the Negar logo and name, linked to the extension
  page on negar.1irani.com.
- Right-clicking the toolbar button offers **About Negar**, which opens the extension page on
  negar.1irani.com in Persian, German or English. The manifest names the page as the
  extension's homepage. No permission is added.

### Website
- New pages on the algorithm, the browser extension and the benchmark in Persian, English and
  German, linked from every landing page and the About dialog (#63).
- The website, including the web app pages, loads Google Tag Manager for site analytics. The
  desktop HTML file and the browser extension load no analytics. See `docs/PRIVACY.md`.

### Performance
- Checked against 1.1.0 (`docs/PERFORMANCE.md`). Accepted: a larger desktop HTML file
  (+34 % gzip), more web JavaScript (+47 % gzip, mostly the Leipzig chunk that loads after
  startup) and a small slowdown with 4× CPU throttling (+1–7 %) (#61, #62).

## [1.1.0] – 2026-12-13

### Browser extension
- Chrome, Edge and Firefox builds convert the selection or focused field through the context
  menu or a shortcut. The extension adds a Persian keyboard, word suggestions, local learning,
  per-site controls, and native undo on supported fields (#38).

### Documentation and QA
- Documented the browser extension, local data and licenses, offline behavior, release builds,
  and the browser QA matrix. Added the 1.1.0 benchmark comparison and updated all three
  READMEs. The web and desktop builds now carry the Common Voice and Vazirmatn notices alongside
  the hazm notice (#41).

### Performance
- Editing a 10,000-word multiline draft dropped from 348 to 8 ms per edit on desktop
  and from 3,821 to 58 ms with 4× CPU throttling in Chrome. The editor loads before building
  the dictionary index, and the raw web JavaScript bundle fell from 872 to 817 kB (#40).
- Added `npm run bench:performance` to reproduce the timings and
  `npm run test:coverage` to report engine and corrections-store coverage (#40).

### Website
- Improved metadata, indexing signals and structured data for the localized landing pages,
  and documented the website audit (#39).

### Quality
- Quality benchmark: 580 Finglish inputs written for Negar with their correct Persian spelling
  in 11 categories and 4 difficulty levels; `npm run bench` reports exact match, CER, WER,
  ZWNJ precision/recall, orthography and punctuation, per category and difficulty, and
  compares engine versions. Baseline for 1.0.0: exact match 84.8 %, CER 3.0 %. CI fails when
  a change makes the engine worse overall (#35).
- Better conversion, measured on the benchmark (exact match 84.8 % → 91.9 %, CER 3.0 % → 1.6 %,
  no regressions): tanvin adverbs (`masalan` → مثلاً), the future auxiliary (`khahad` → خواهد),
  `bayad` → باید, about 40 frequent loanwords (`taksi` → تاکسی, `online` → آنلاین), the colloquial
  copula at the end of a clause (`khube` → خوبه), `ye` after a verb as the article
  (`kardi ye zang`), and یی instead of ئی after ا (`kojaei` → کجایی) (#36).
- Word frequencies from Mozilla Common Voice (CC0) correct the unreliable frequency order of the
  dictionary for about 2,500 common words (`khab didam` → خواب دیدم, `kenare man` → کنار من);
  +10 KB (#36).

## [1.0.0] – 2026-12-12

First release. Negar converts Finglish / Pinglish (Persian in Latin letters) into correctly
written Persian script while you type, fully on your device.

### Conversion
- Live conversion of any Finglish spelling (`mirawam`, `mi-ravam`, `kh` / `x`, `gh` / `q` …)
  with Persian orthography: ZWNJ (نیم‌فاصله), ی / ک, آ at word start, Persian digits and
  punctuation, verb endings and clitics, perfect tense with است (#8).
- Built-in dictionary of ~27,000 Persian words and verb stems (hazm, MIT), matched by
  consonants and ranked by frequency (#8).
- About 13,500 frequent word pairs from Mozilla Common Voice (CC0) as a tie-breaker:
  `daste rast` → دست راست, `kenare darya` → کنار دریا (#29).
- Ezafe handling: glued Ezafe (`morede` → مورد), Ezafe before adjectives
  (`gole sorkh` → گل سرخ), on adjectives (`gole sorkhe man`), after vowels (`havaye bad`,
  `paye man`), after -i (`lebase abie man`), on longer words (`daneshgahe tehran`), and
  context-dependent readings (`bade saba` → باد صبا, `bade nahar` → بعد ناهار)
  (#11, #13, #15, #17, #19, #20, #27, #31).
- Context rules for `dare`, `dost` / `gosht`, typed vowels at the start of a word, common
  phrases (`raise jomhur`, `khoda hafez`, `ruze jome`, `nane barbari`), colloquial forms
  (`dostaye man`, `u doste`, `lebase man abie`), and `gozashte` after time nouns
  (`sale gozashte`) (#24, #25, #28, #31, #32).

### Editing and learning
- Editable Persian output; edits survive further typing.
- Alternatives for ambiguous letters by click or `Alt+1…9`; keep words in Latin letters
  (`Alt+0`); write a word yourself on the Persian on-screen keyboard (`Alt+T`).
- Corrections are learned permanently, also by the previous and next word, with optional
  word-start corrections; search, delete, export and import them as JSON (#22).
- Keyboard mode with a Persian on-screen keyboard, including a phone layout (#3).

### App and website
- Settings dialog (⚙ / `Alt+S`): Persian digits, perfect ending رفته‌است / رفته است, visible
  ZWNJ, language, light / dark / system theme, font size (#33).
- "About Negar" dialog (#33).
- UI and guide in Persian, English, German, French, Spanish and Italian.
- Works offline as an installable web app (PWA) and as a single self-contained HTML file for
  the desktop.
- Phone layout: compact header, bottom-sheet dialogs, and a layout that stays usable with the
  phone keyboard open (#5, #33).
- Static landing pages in six languages with SEO metadata and structured data (#1, #33).

[Unreleased]: https://github.com/www1saeed/negar/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/www1saeed/negar/compare/v1.3.1...v1.4.0
[1.3.1]: https://github.com/www1saeed/negar/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/www1saeed/negar/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/www1saeed/negar/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/www1saeed/negar/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/www1saeed/negar/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/www1saeed/negar/releases/tag/v1.0.0
