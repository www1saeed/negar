import type { InfoContent } from '../types';

export const en: InfoContent = {
  ogLocale: 'en_US',
  nav: {
    label: 'Negar pages',
    app: 'Converter',
    algorithm: 'How it works',
    extension: 'Browser extension',
    benchmark: 'Benchmark',
    improvements: 'Improvements',
    languages: 'Languages',
    onThisPage: 'On this page',
  },
  common: {
    madeBy: 'Developed by',
    source: 'Source code on GitHub',
    license: 'Open source (MIT)',
    top: 'Back to top',
    tableView: 'Table',
    chartView: 'Chart',
    noscript: 'The interactive diagrams need JavaScript. All results are also listed in the tables on this page.',
    input: 'Finglish',
    output: 'Persian',
    example: 'Example',
    examples: 'Examples',
    more: 'Learn more',
  },
  teaser: {
    algorithm: {
      title: 'How Negar finds the right word',
      text: 'How Negar converts Finglish into Persian using a dictionary, Ezafe, word pairs, a dialogue model and V5 Minimal. Explore the calculations and examples.',
    },
    extension: {
      title: 'Negar for Firefox, Chrome and Edge',
      text: 'Convert Finglish to Persian offline in supported browser fields. Install Negar for Firefox, Chrome or Edge and check which editors work.',
    },
    improvements: { title: 'How Negar became more accurate', text: 'The main changes, measured results and limits of the evaluation.' },
    benchmark: {
      title: 'Benchmark and performance',
      text: 'How accurate and how fast Negar is: 672 test items, 11 categories, editor timings and file sizes per version.',
    },
  },

  algorithm: {
    title: 'How Negar converts Finglish to Persian – the algorithm',
    description: 'How Negar converts Finglish into Persian using a dictionary, Ezafe, word pairs, a dialogue model and V5 Minimal. Explore the calculations and examples.',
    h1: 'How Negar finds the right Persian word',
    lead: 'One Latin spelling can suggest several Persian words. Negar compares sounds and spelling, then checks the surrounding phrase. Conversion runs locally. The examples below show the final output of the engine at build time.',
    kpis: {
      words: 'dictionary words',
      lexicon: 'curated spellings',
      stems: 'verb stems',
      pairs: 'known word pairs',
      network: 'remote conversion calls',
    },
    toc: {
      pipeline: 'Pipeline',
      trace: 'Dictionary calculation',
      scoring: 'Cost model',
      cascade: 'Decision order',
      ezafe: 'Ezafe',
      pairs: 'Word pairs',
      morphology: 'Morphology',
      exceptions: 'Exceptions',
      orthography: 'Orthography',
      learning: 'Learning',
    },
    pipeline: {
      h2: 'The pipeline at a glance',
      intro: 'These eight views explain the conversion. The editor reuses unchanged lines. It also formats punctuation and digits while processing tokens. Select a step to see an example.',
      play: 'Play',
      pause: 'Pause',
      stages: {
        tokenize: {
          name: 'Tokenize',
          short: 'Split the text',
          text:
            'The input is split losslessly into words, spaces, line breaks, hyphens, numbers, punctuation, existing Persian text and literals in backticks. Joining the tokens gives back the exact input, so the editor can map every Persian character back to its source.',
        },
        group: {
          name: 'Group',
          short: 'Join what belongs together',
          text:
            'Separate pieces that form one word are joined: `mi` / `nemi` with the verb, detached suffixes (`ha`, `tar`, `tarin`), auxiliaries after a participle (`rafte ast`), the Ezafe `e` / `ye`, and anything joined with a hyphen. After a verb, `ye` stays the article یه.',
        },
        canonical: {
          name: 'Canonical key',
          short: 'One key per spelling',
          text:
            'Every spelling is reduced to one key: lowercase, accents removed, `x → kh`, `q → gh`, `w → v`, `ph → f`, `c → k`, `oo/ou → u`, `ee → i`, a final `eh → e`, and an i between vowels becomes the glide y. **a and aa stay different**, because they separate words like در and دار.',
        },
        context: {
          name: 'Context',
          short: 'Look at the neighbours',
          text:
            'For every word Negar reads its surroundings: the previous and next word, whether an Ezafe follows, an adjective, a pronoun with a body-part cue, a time word, the end of the clause, a following auxiliary or a nearby mi- verb.',
        },
        word: {
          name: 'Word decision',
          short: 'Choose an initial reading',
          text:
            'A cascade tries the reliable sources first: learned corrections, the curated lexicon with context pairs, verb and noun morphology, Ezafe stems, colloquial forms, then the dictionary of about 27,000 words ranked by alignment cost and frequency, and only then letter rules.',
        },
        pairs: {
          name: 'Word pairs',
          short: 'Settle close calls',
          text:
            'When a dictionary reading was close to another one, a second pass checks known word pairs with the actual neighbour. A candidate that forms a known pair wins over a first reading that does not: fasle bahar → فصل بهار instead of فاصله بهار.',
        },
        rank: {
          name: 'Context ranking',
          short: 'Compare sequences',
          text: 'Negar retains up to eight candidates per position. It checks grammar and phonetic fit, then keeps up to 64 sequences at each model step. Saved corrections and learned stems keep priority. When neighboring words support a reading from the 200 dialogue lines, that model takes priority for the phrase. Otherwise the standard build uses V5 Minimal, which stores rounded counts and restricted pairs.',
        },
        orthography: {
          name: 'Orthography',
          short: 'Persian typography',
          text:
            'Half-spaces (ZWNJ) are cleaned up, Persian ی and ک are used, digits become ۰–۹ with ٫ and ٬, and , ; ? % become ، ؛ ؟ ٪. Text in backticks stays untouched.',
        },
      },
    },
    trace: {
      h2: 'Dictionary calculation',
      intro:
        'Pick a word. You see how its key is built, which consonant skeleton it has, which dictionary words share that skeleton, what each one costs, and the full alignment table of the chosen word. The table is the dynamic programme that computes the cost; the highlighted path is the cheapest alignment.',
      pick: 'Choose a word',
      steps: 'Canonical key',
      key: 'Key',
      units: 'Sound units',
      unitsHint: 'Digraphs such as kh, gh, sh, ch, zh and aa count as one unit.',
      skeleton: 'Consonant skeleton',
      skeletonHint: 'Vowels, v, y and the apostrophe are dropped; letters with the same sound share one class.',
      candidates: 'Dictionary candidates with this skeleton',
      cols: { word: 'Word', cost: 'Alignment cost', rarity: 'Rarity penalty', score: 'Score', rank: 'Frequency rank' },
      chosen: 'Result',
      decidedBy: 'decided by',
      noHits: 'No dictionary word has this skeleton, or morphology decided first: the result comes from the rules shown under "Decision order".',
      matrix: 'Alignment table',
      matrixHint: 'Rows: typed units. Columns: letters of the Persian word. Each cell holds the cheapest cost to align everything up to there.',
      legend: { match: 'unit matches letter', skipPinglish: 'typed, not written', skipPersian: 'written, not typed' },
      reading: 'For this word the lookup reads the ending as {units}; the table aligns that reading.',
      surcharge: 'ending surcharge',
      sources: {
        learned: 'learned correction',
        stem: 'learned stem',
        lexicon: 'curated lexicon',
        dictionary: 'dictionary',
        morph: 'morphology',
        rule: 'letter rules',
        raw: 'unchanged',
      },
      alternatives: 'Alternatives offered',
    },
    scoring: {
      h2: 'The cost model',
      intro:
        'The dictionary is indexed by consonant skeletons. Every word in the bucket of the typed skeleton gets an alignment cost: a weighted edit distance between the typed sound units and the written letters. Lower is better.',
      formula: 'score = alignment cost + 0.3 × log₁₀(rank + 1)',
      formulaParts: {
        cost: 'how well the spelling fits what was typed',
        rarity: 'a small penalty for rare words',
        rank: 'frequency rank (0 = most common), the better of hazm and Common Voice',
      },
      thresholds: { confident: 'confident', fallback: 'fallback', max: 'discarded above' },
      thresholdsText:
        'A cost up to **0.8** is used automatically. Up to **1.6** a dictionary word is still preferred over letter rules, but only after morphology had its chance. Words above **3** are not offered at all. At most 8 matches are kept per lookup.',
      explorer: 'Try the formula',
      costLabel: 'Alignment cost',
      rankLabel: 'Frequency rank',
      verdict: {
        confident: 'Confident – used directly',
        fallback: 'Fallback – used if nothing better is found',
        candidate: 'Only offered as a candidate',
        dropped: 'Discarded',
      },
      tables: 'Cost tables',
      tablesIntro:
        'These are the values the engine uses, read from its code during the build. Consonants must match their sound class exactly (cost 0); the interesting part is the vowels and the silent letters.',
      positions: { initial: 'Word start', medial: 'Inside the word', final: 'Word end' },
      impossible: 'cannot match',
      skipTyped: 'A typed unit without a written letter',
      skipTypedCols: { unit: 'Unit', medial: 'inside', hiatus: 'before a vowel', final: 'at the end' },
      skipWritten: 'A written letter without a typed unit',
      skipWrittenCols: { letter: 'Letter', cost: 'Cost' },
      notes: [
        'A word-initial vowel always needs a letter (ا آ ع): leaving it out costs 2.',
        'A doubled consonant is written once (tashdid): the second one costs 0.',
        'ا or آ at the start costs nothing when the word was typed with a vowel: `ishan` → ایشان.',
        'و between خ and ا costs only 0.1: `khahar` → خواهر.',
        'A final a or aa may be read as ی after a consonant for +0.6 (`mostafa` → مصطفی), and a final -ai as -āyi for +0.4 (`nahai` → نهایی).',
      ],
    },
    cascade: {
      h2: 'Decision order',
      intro: 'These rules produce an initial reading. A saved correction can replace it before the pair and sequence passes. The examples show the final output, so later decisions can affect them.',
      steps: {
        verbContext: {
          title: 'Participle before an auxiliary',
          text: 'If the next word is an auxiliary (am, i, ast, budam …), a verb reading is preferred, and a lexicon word that is also a participle wins: `goshte budam` → گشته بودم, not گوشته.',
        },
        temporal: {
          title: 'Time word before az',
          text: 'Before `az` and not after a noun, `bad` and `ghabl` become بعد and قبل.',
        },
        lexicon: {
          title: 'Curated lexicon',
          text: 'About 640 hand-checked spellings. Fixed pairs choose another reading (`doste gol` → دسته گل), and at the end of a clause a lexicon -e form can be the colloquial copula (`u doste` → او دوسته).',
        },
        verbs: {
          title: 'Verb morphology',
          text: 'Prefixes می‌ / نمی‌ / ب / ن, about 100 frequent present and past stems, personal endings, object clitics and the perfect with است. Unknown verbs are matched against 690 stem pairs from hazm with a strict cost limit of 0.6.',
        },
        copula: {
          title: 'Colloquial copula',
          text: 'At the end of a clause, a typed -e after a consonant means "is": `khube` → خوبه. Words that are themselves written with ه keep it (`hafte` → هفته). -ie on an adjective gives آبیه.',
        },
        ezafe: {
          title: 'Ezafe stem',
          text: 'If an Ezafe may follow, the stem without the Ezafe competes with the whole word (see below). `morede in` → مورد این.',
        },
        pastVerb: {
          title: 'Past tense over a noun',
          text: 'If the lexicon lists a verb stem as an alternative, the past form wins: `goshtam` → گشتم. A plausible past tense also beats a similarly spelled name: `bastam` → بستم (بسطام stays a candidate).',
        },
        noun: {
          title: 'Noun suffixes',
          text: 'Known stems with ها, های, تر, ترین, possessives, the colloquial object marker -o and plural -a: `ketabam` → کتابم, `ketabaro` → کتابارو.',
        },
        colloquial: {
          title: 'Colloquial forms of known words',
          text: '-un for -ān (`tabestun` → تابستون, +0.1) and -st after ā (`kojast` → کجاست).',
        },
        dictionary: {
          title: 'Dictionary',
          text: 'The best skeleton match with cost ≤ 0.8. Close runners-up (score within 0.35) are kept for the word-pair pass.',
        },
        dictMorph: {
          title: 'Dictionary stems with suffixes',
          text: 'Dictionary nouns with suffixes (`nazaram` → نظرم) and verbs from the stem list without مي‌. Then the weaker dictionary match up to 1.6.',
        },
        rules: {
          title: 'Letter rules',
          text: 'A beam search (width 48) over all spellings of every sound: س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ, short a with or without ا. A spelling that is itself a dictionary word is preferred.',
        },
      },
      after:
        'Learned corrections and learned stems are checked before all of these steps; see "Learning".',
    },
    ezafe: {
      h2: 'Ezafe: the hardest part',
      intro:
        'The Ezafe (کسره اضافه) links a noun to what follows: `gole sorkh` – the red flower. In Finglish it looks exactly like a word that ends in e: `daste` can be دسته (handle) or دست + Ezafe (the hand of). Negar decides by comparing scores and by context.',
      rules: {
        consonant: {
          title: 'After a consonant',
          text: 'The Ezafe is not written: `gole sorkh` → گل سرخ. The stem competes with the whole word with a penalty of +0.25.',
        },
        vowel: {
          title: 'After a vowel',
          text: '-ye after ا or و becomes ی: `havaye bad` → هوای بد. After ه it becomes ‌ی with a half-space.',
        },
        afterI: {
          title: 'After -i',
          text: '-ie and -iye are not written: `abie` → آبی. If the word itself fits well (cost ≤ 1.0), it is kept: hediye → هدیه.',
        },
        temporal: {
          title: 'Time expressions',
          text: 'A time word makes بعد / قبل certain: `bade nahar` → بعد ناهار, but `bade saba` → باد صبا. `bad` after hafteye, sale, mahe … means "next".',
        },
        adjective: {
          title: 'Before an adjective',
          text: 'An adjective makes an Ezafe likely, so the penalty drops to 0. An adjective can carry its own Ezafe: `gole sorkhe man` → گل سرخ من.',
        },
        body: {
          title: 'Pronoun with a body cue',
          text: 'A pronoun followed by درد, زخم, شکسته … favours the noun stem: `paye man dard mikonad` → پای من. Without the cue پایه stays.',
        },
        number: {
          title: 'Before a number and dar',
          text: 'Before a number and before a closing `dar` the Ezafe reading wins: `sale 1402` → سال ۱۴۰۲.',
        },
      },
      compare: 'The basic comparison in numbers',
      compareIntro:
        'Best whole word versus best stem plus the Ezafe penalty. The lower value wins – unless context, the lexicon or a word pair decides otherwise.',
      compareCols: { input: 'Typed', whole: 'Whole word', stem: 'Stem + penalty', verdict: 'Without context' },
      wholeWins: 'whole word',
      stemWins: 'stem + Ezafe',
    },
    pairs: {
      h2: 'Word pairs settle close calls',
      intro:
        'Some readings are almost equally good. Then the neighbour decides: Negar knows which Persian words often follow each other.',
      points: [
        'Pairs come from Mozilla Common Voice (CC0, about 13,500) and the Persian news corpus of the Leipzig Corpora Collection (CC BY 4.0, about 109,000), stored as delta-encoded IDs and searched by binary search.',
        'Only candidates within a score margin of **0.35** of the best reading take part, plus the Ezafe stem after a consonant.',
        'The pass runs after all words have a first reading and looks at the real neighbour across spaces; punctuation is a boundary. Pronouns are no evidence, because they follow almost any noun.',
        'A candidate wins only if it forms a known pair and the first reading does not. Lexicon, morphology, context and learned decisions are never overridden.',
        'This pair check forms a preliminary reading. The context pass can still revise eligible alternatives.',
      ],
      count: 'known pairs in this build',
    },
    morphology: {
      h2: 'Morphology',
      intro: 'Persian builds many forms from one stem. Negar analyses them instead of storing every form.',
      verbs: 'Verbs',
      verbsText:
        'Prefix + stem + ending: می‌ / نمی‌ / ب / ن, present and past stems, endings م ی د یم ید ند (and colloquial ه ن ین), object clitics ش ت مون تون شون, the perfect with ‌ام ‌ای ‌است. ب/ن before آ gives بیا / نیا, before ا a بی / نی.',
      nouns: 'Nouns',
      nounsText:
        'ها / های / هایی with a half-space, تر / ترین, possessives that depend on the end of the stem (consonant, ه or vowel), the colloquial object marker -o and plural -a with رو.',
    },
    exceptions: {
      h2: 'Exceptions and special rules',
      intro:
        'General rules are not enough for real Persian. These special cases are deliberate, each backed by tests and the benchmark.',
      items: {
        aVsAa: { title: 'a and aa stay different', text: 'Unlike oo/u or x/kh, a and aa are not merged: they separate در and دار.' },
        finalAi: { title: 'Final -ai as -āyi', text: 'After a consonant, -ai may be read as ایی for +0.4.' },
        finalA: { title: 'Final a as ی', text: 'After a consonant, a final a may be ی (alef maqsura) for +0.6 – but only for whole words, never for stems: `milaha` stays میله‌ها.' },
        blocklist: { title: 'Blocked Ezafe stems', text: 'Vulgar or misleading stems are never chosen automatically as an Ezafe stem; they can still appear as candidates.' },
        notPlural: { title: 'Not a plural', text: 'dar and bar are prepositions first: `darham` → درهم, not در + هام. Short stems keep their reading: `raham` → راهم.' },
        noPerfect: { title: 'خسته, not خواسته', text: 'khaste(am) is "tired"; only with a prefix it is the perfect of خواستن.' },
        roStem: { title: 'رو needs a stem of three letters', text: 'Two letters are too ambiguous: `baro` is برو, not بارو.' },
        article: { title: 'ye after a verb', text: 'After a verb, ye is the article یه, not an Ezafe.' },
        progressive: { title: 'dare', text: 'dare is the progressive داره only when a mi- verb follows; otherwise it may be در + Ezafe.' },
        khaa: { title: 'خوا', text: 'The silent و in خوا costs only 0.1, so khahar and khastam find خواهر and خواستم.' },
        glide: { title: 'Glides', text: 'Vowel stems take ی before an ending: می‌گویم; ب/ن + ا becomes بی / نی.' },
        literal: { title: 'Literals', text: 'Text in backticks is kept as typed.' },
      },
    },
    orthography: {
      h2: 'Orthography',
      intro: 'The result should look like carefully typed Persian, not like a transliteration.',
      items: [
        'Half-space (ZWNJ) in می‌روم, کتاب‌ها, بزرگ‌تر, خانه‌ام – removed again after non-joining letters and at word edges.',
        'Persian ی and ک instead of the Arabic letters; ة becomes ه.',
        'Persian digits ۰–۹ with the decimal separator ٫ and the thousands separator ٬ (can be switched off).',
        'Persian punctuation: ، ؛ ؟ ٪.',
        'The perfect ending as رفته‌است or رفته است (setting).',
      ],
    },
    learning: {
      h2: 'Learning',
      intro: 'If you correct a word, Negar remembers it locally on your device. Learned knowledge has priority in this order:',
      order: [
        'Correction for this word with the same previous and next word',
        'Correction with the same previous word',
        'Correction with the same next word',
        'Correction for the word on its own',
        'Learned stem: tarah → طراح also gives tarahi → طراحی',
        'The automatic decision described on this page',
      ],
      note: 'The benchmark measures Negar without any learned corrections – what a new user gets.',
    },
  },

  extension: {
    title: 'Negar browser extension for Firefox, Chrome and Edge',
    description: 'Convert Finglish to Persian offline in supported browser fields. Install Negar for Firefox, Chrome or Edge and check which editors work.',
    h1: 'Negar in supported browser fields',
    lead: 'Select text or place the cursor in a supported field and press the conversion shortcut. Negar converts locally. Passwords and read-only fields are excluded. The website can still read text in its own fields.',
    status: { available: 'Available', install: 'Install' },
    stores: {
      firefox: { name: 'Firefox', note: 'Firefox Add-ons (AMO), Firefox 140 or later' },
      chrome: { name: 'Chrome', note: 'Chrome Web Store, also for Brave and Vivaldi' },
      edge: { name: 'Edge', note: 'Microsoft Edge Add-ons' },
    },
    benefits: {
      h2: 'Why the extension',
      items: [
        { title: 'Works where you write', text: 'Inputs, text areas and simple editable areas – for example chat boxes on Instagram and Facebook.' },
        { title: '100 % offline', text: 'The full engine with about 27,000 words and more than 100,000 word pairs is part of the extension. Nothing is sent anywhere.' },
        { title: 'No data collection', text: 'No analytics, no account, no remote conversion. Corrections stay in the browser’s local storage.' },
        { title: 'Minimal permissions', text: 'No permanent access to websites. Negar acts only on the active tab when you invoke it.' },
        { title: 'Suggestions and learning', text: 'Click a converted word to choose another spelling. Your choice is learned, also by context.' },
        { title: 'Persian keyboard included', text: 'An on-screen Persian keyboard with half-space and symbols types directly into the page.' },
        { title: 'Native undo', text: 'The edit is a normal browser edit: Ctrl+Z restores your Finglish.' },
        { title: 'Per site', text: 'Turn Negar off for a website with one click or shortcut.' },
      ],
    },
    install: {
      h2: 'Installation',
      intro: 'Choose your browser:',
      browsers: {
        firefox: [
          'Open the Negar page on **Firefox Add-ons** (button above).',
          'Click **Add to Firefox** and confirm the permissions.',
          'Optional: pin Negar to the toolbar via the puzzle icon.',
        ],
        chrome: [
          'Open the Negar page in the **Chrome Web Store** (button above).',
          'Click **Add to Chrome**, then **Add extension**.',
          'Optional: pin Negar via the puzzle icon in the toolbar.',
        ],
        edge: [
          'Open the Negar page on **Microsoft Edge Add-ons** (button above).',
          'Click **Get** and confirm.',
        ],
      },
    },
    usage: {
      h2: 'How to use it',
      intro: 'Four steps from Finglish to Persian:',
      steps: [
        { title: 'Type Finglish', text: 'Write as usual in any supported field: `salam, chetori? farda mibinamet`.' },
        { title: 'Convert', text: 'Press **Alt+Shift+Y** or right-click → **Convert Finglish to Persian**. With a selection only the selection is converted, otherwise the whole field.' },
        { title: 'Choose a spelling', text: 'Put the caret on a converted word: suggestions appear. Pick one or type your own and press **Learn**.' },
        { title: 'Undo anytime', text: 'Ctrl+Z restores the text. **Automatic** forgets a learned correction.' },
      ],
    },
    shortcuts: {
      h2: 'Keyboard shortcuts',
      action: 'Action',
      windows: 'Windows / Linux',
      mac: 'macOS',
      rows: [
        { action: 'Convert selection or field', win: 'Alt+Shift+Y', mac: 'Control+Shift+Y' },
        { action: 'Turn Negar on/off for this site', win: 'Alt+Shift+O', mac: 'Control+Shift+O' },
        { action: 'Open the Persian keyboard', win: 'Right-click → Open Persian keyboard', mac: 'Right-click → Open Persian keyboard' },
      ],
      note: 'Shortcuts can be changed at `chrome://extensions/shortcuts`, `edge://extensions/shortcuts` or in Firefox under Manage Extension Shortcuts.',
    },
    permissions: {
      h2: 'Permissions and privacy',
      intro: 'Negar asks only for what it needs:',
      cols: { permission: 'Permission', use: 'Why' },
      rows: [
        { name: 'activeTab', use: 'Temporary access to the current tab, only when you invoke Negar.' },
        { name: 'scripting', use: 'Insert the small editing script into that tab.' },
        { name: 'contextMenus', use: 'The two entries in the right-click menu.' },
        { name: 'storage', use: 'Save your corrections and disabled sites locally.' },
      ],
      note: 'No permanent host permissions, no preinstalled content scripts, no analytics, no remote calls. Password fields, read-only fields and sensitive autocomplete fields are skipped.',
    },
    compat: {
      h2: 'Where it works',
      works: 'Supported',
      worksItems: [
        'Text, search, URL and phone inputs and text areas',
        'Simple editable areas, including multiline',
        'Plain-text chat composers (Lexical), e.g. Instagram and Facebook messages',
        'React-controlled fields – the page keeps its state',
      ],
      limits: 'Not supported',
      limitsItems: [
        'Password and read-only fields (deliberately)',
        'Email inputs (no selection API)',
        'Rich-text editors with formatting, iframes and nested editors',
        'Canvas editors such as Google Docs, and browser-internal pages',
      ],
    },
    faq: {
      h2: 'Questions',
      items: [
        { q: 'Does the extension send my text anywhere?', a: 'No. The engine is part of the extension, and conversion runs on your device. There are no analytics.' },
        { q: 'Are corrections shared with the website or app?', a: 'No, each has its own storage. You can export and import corrections as JSON in the web app.' },
        { q: 'Why is Edge marked "in review"?', a: 'Microsoft reviews every listing before it appears. Until then, Edge can install the Chrome Web Store version.' },
        { q: 'Nothing happens on a site – why?', a: 'The field may be unsupported (see above), or Negar is off for this site: the toolbar icon shows OFF and Negar shows a notice when you call it. Click the Negar icon and choose Turn on for this site, or press Alt+Shift+O.' },
      ],
    },
  },

  benchmark: {
    title: 'Negar benchmark – accuracy and performance',
    description:
      'How accurate and fast is Negar? Exact match, CER and WER on 672 Finglish test items in 11 categories, editor timings and build sizes per version.',
    h1: 'How accurate and fast is Negar?',
    lead: 'See how often Negar matches the reference spellings and how long conversion takes. The 672 public benchmark cases also informed converter development. The measurements use the default engine without saved corrections.',
    toc: {
      quality: 'Accuracy',
      categories: 'Categories',
      difficulty: 'Difficulty',
      dataset: 'Dataset',
      speed: 'Speed',
      size: 'File size',
      method: 'Method',
    },
    kpis: {
      exact: 'exact match',
      cer: 'character error rate',
      wer: 'word error rate',
      zwnj: 'half-space F1',
      items: 'test items',
      time: 'for the whole benchmark',
    },
    kpiNote: '{run} on {items} items from dataset {dataset}. The time covers the benchmark in Node, including scoring.',
    holdout: 'On 868 separate sentences, adding V5 Minimal to the dialogue model raised exact matches from 88 to 98. Word error fell from 19.321% to 17.896%. Synthetic romanization accounted for 222 of the 236 fewer word edits. This test did not compare the final model with 1.2.1.',
    versions: { release: 'Release' },
    quality: {
      h2: 'Accuracy over the versions',
      intro: 'The first table covers the complete dataset. The chart and the category and difficulty breakdowns use the 580 original items common to all versions.',
      chart: 'Exact match on the original 580 items',
    },
    categories: {
      h2: 'By category',
      intro: 'Lower CER and WER mean fewer edits per reference character or word. Select a metric to compare the original items.',
      metric: { exact: 'Exact match', cer: 'CER', wer: 'WER' },
      names: {
        chat: 'Chat',
        colloquial: 'Colloquial',
        ezafe: 'Ezafe',
        loanwords: 'Loanwords',
        mixed: 'Mixed Latin/Persian',
        names: 'Names',
        'numbers-punctuation': 'Numbers & punctuation',
        sentences: 'Sentences',
        verbs: 'Verbs',
        words: 'Single words',
        zwnj: 'Half-space',
      },
    },
    difficulty: { h2: 'By difficulty', intro: 'Items are graded from 1 (common, clear) to 4 (chat with heavy colloquial style).', level: 'Level' },
    dataset: {
      h2: 'The dataset',
      intro: 'Written for Negar, with the correct Persian spelling and accepted alternatives.',
      original: 'original items (1.0.0)',
      added: 'new items (1.1.0)',
      points: [
        'The original items never change, so every version stays comparable.',
        'New items carry the version that added them and are reported apart.',
        'Accepted variants such as خانه‌ی / خانهٔ count as correct.',
        'The engine runs with default settings and without learned corrections.',
      ],
    },
    metrics: {
      h3: 'What the numbers mean',
      items: [
        { name: 'Exact match', text: 'Share of items whose output equals an accepted reference – how often you have nothing to fix.' },
        { name: 'CER', text: 'Character edits divided by reference characters – the size of the remaining errors.' },
        { name: 'WER', text: 'Word edits divided by reference words – how many words you have to touch.' },
        { name: 'Half-space F1', text: 'Quality of the ZWNJ decisions between letters both texts share.' },
      ],
    },
    speed: {
      h2: 'Speed',
      intro: 'The earlier comparisons below use normal speed and 4× CPU slowdown on a Windows desktop.',
      reference: 'Chrome 159 on Windows at 4× CPU slowdown. Medians of five setups and 21 single-character edits per length. First conversion follows module and index setup. Heap follows word pair loading and garbage collection. A separate Android phone test measured 7.1 ms per edit in 10,000 words.',
      optimization: 'The 1.1.0 editor optimization',
      optimizationIntro: 'Before and after: the editor now reuses unchanged lines and builds the dictionary only when needed. Logarithmic scale.',
      before: 'before',
      after: '1.1.0',
      check: 'Check for 1.2.0',
      checkIntro: 'Median of three alternating runs per version. 1.2.0 adds more than 100,000 word pairs and new rules; timings stay within a few percent.',
      profile: { desktop: 'Desktop', cpu4: '4× slower CPU' },
      rows: {
        editor: 'Editor visible after navigation',
        import: 'Load the engine',
        index: 'Build the dictionary index',
        first: 'First conversion',
        edit100: 'Edit in 100 words',
        edit1000: 'Edit in 1,000 words',
        edit10000: 'Edit in 10,000 words',
      },
      logNote: 'Logarithmic axis: each grid line is ten times the previous one.',
      heap: 'Retained memory after the first conversion',
      leipzig: 'The Leipzig word pairs load after startup in the background',
    },
    size: {
      h2: 'File size',
      intro: 'Historical build sizes before and after gzip in decimal kB.',
      versions: ['before 1.1.0', '1.1.0', '1.2.0 check'],
      rows: { webMain: 'Web app (needed to start)', webLeipzig: 'Leipzig word pairs (after start)', desktop: 'Desktop file (everything inline)' },
      gzip: 'gzip',
      raw: 'uncompressed',
      note: 'The word pairs load after the editor is ready and are cached for offline use. External scripts such as analytics are not included.',
    },
    method: {
      h2: 'Method',
      intro: 'The public benchmark runs offline after installation.',
      points: [
        'For each normalized output the scorer selects the accepted spelling with the fewest character edits. CER and WER use total edits divided by total reference length.',
        'This page uses archived release reports. The command below also scores older predictions against current references. CI uses 1.0.0 as its quality baseline.',
        'Timings are medians of several page loads and edits; edit time includes the React update and DOM writes.',
        'Hardware-dependent timings say more about relative change than absolute speed on your device.',
      ],
      reproduce: 'Reproduce',
    },
  },
};
