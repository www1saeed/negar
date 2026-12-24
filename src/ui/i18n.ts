/** Interface and help copy. Register a new language in LANGS and DICT. */

export const APP_NAME = 'Negar';
export const APP_NAME_FA = 'نگار';
export const AUTHOR = { name: 'Saeed Hatami', url: 'https://1saeed.com' };
export const REPO_URL = 'https://github.com/www1saeed/negar';

export type Lang = 'fa' | 'en' | 'de' | 'fr' | 'es' | 'it';

export const LANGS: { code: Lang; label: string; dir: 'rtl' | 'ltr' }[] = [
  { code: 'fa', label: 'فارسی', dir: 'rtl' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'it', label: 'Italiano', dir: 'ltr' },
];

export function detectLang(): Lang {
  const prefs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const p of prefs) {
    const code = p.slice(0, 2).toLowerCase();
    if (LANGS.some((l) => l.code === code)) return code as Lang;
  }
  return 'en';
}

export interface GuideSection {
  title: string;
  items: string[];
}

export interface Dict {
  tagline: string;
  language: string;
  showZwnj: string;
  persianDigits: string;
  astLabel: string;
  fontSize: string;
  /** Settings menu on mobile. */
  settings: string;
  corrections: (n: number) => string;
  help: string;
  install: string;
  installTitle: string;
  /** Web offline and update status. */
  pwa: {
    ready: string;
    readyTitle: string;
    offline: string;
    offlineTitle: string;
    offlineNotReady: string;
    update: string;
    updateTitle: string;
  };
  developedBy: string;
  inputTitle: string;
  clear: string;
  inputPlaceholder: string;
  words: (n: number) => string;
  manual: (n: number) => string;
  copy: string;
  copied: string;
  copyError: string;
  candidatesEmpty: string;
  sourceTitle: string;
  source: { learned: string; stem: string; lexicon: string; dictionary: string; morph: string; rule: string; manual: string };
  /** Where a correction applies. */
  scope: {
    button: string; title: string; here: string; always: string; part: string;
    hereHint: (context: string) => string; alwaysHint: string; partHint: string; articleHint: string;
    start: string; middle: string; end: string; join: string;
    joins: { auto: string; none: string; zwnj: string; space: string };
    preview: string; save: string;
  };
  latinTitle: string;
  resetTitle: string;
  spacing: { split: string; join: string };
  notice: { learned: (src: string, value: string) => string; forgottenHere: (src: string) => string; forgottenAll: (src: string) => string; forgottenGeneral: (src: string) => string; partRemoved: string; undo: string };
  kb: {
    open: string;
    title: string;
    placeholder: string;
    apply: string;
    close: string;
    shift: string;
    space: string;
    zwnj: string;
    tip: string;
    backspace: string;
  };
  mode: {
    label: string;
    pinglish: string;
    keyboard: string;
    title: string;
    placeholder: string;
    newline: string;
    tip: string;
    takeover: string;
    takeoverTitle: string;
    confirmTakeover: string;
  };
  sc: {
    copy: string;
    clear: string;
    pick: string;
    latin: string;
    reset: string;
    zwnjInsert: string;
    zwnjShow: string;
    corrections: string;
    keyboard: string;
    mode: string;
    help: string;
    backticks: string;
  };
  dlg: {
    title: (n: number) => string;
    search: string;
    exportJson: string;
    importJson: string;
    resetAll: string;
    confirmReset: (n: number) => string;
    imported: (n: number) => string;
    importFailed: (msg: string) => string;
    resetDone: string;
    noHits: string;
    empty: string;
    colKey: string;
    colContext: string;
    colPersian: string;
    colChanged: string;
    add: string;
    edit: string;
    exists: string;
    badKey: string;
    global: string;
    del: string;
    close: string;
  };
  prefs: {
    title: string;
    writing: string;
    display: string;
    data: string;
    digits: string;
    digitsHint: string;
    perfect: string;
    perfectHint: string;
    zwnj: string;
    zwnjHint: string;
    theme: string;
    themeSystem: string;
    themeLight: string;
    themeDark: string;
    dataHint: string;
  };
  about: {
    title: string;
    lead: string;
    points: { title: string; text: string }[];
    sources: string;
    version: string;
    more: string;
    pages: { algorithm: string; extension: string; benchmark: string; improvements: string };
  };
  guideTitle: string;
  guide: GuideSection[];
}

const examples = (arrow = '→') =>
  `\`mirawam\` ${arrow} می‌روم · \`ketabha\` ${arrow} کتاب‌ها · \`rafte ast\` ${arrow} رفته‌است`;

const en: Dict = {
  tagline: 'Pinglish → Persian',
  language: 'Language',
  showZwnj: 'Show ZWNJ (نیم‌فاصله)',
  persianDigits: 'Persian digits',
  astLabel: 'است:',
  fontSize: 'Font size',
  settings: 'Settings',
  corrections: (n) => `Corrections (${n})`,
  help: 'Guide',
  install: "Install app",
  installTitle: "Install Negar as an app – it then also works offline",
  pwa: {
    ready: "Ready offline",
    readyTitle: "All files are stored on this device – Negar also works without internet.",
    offline: "Offline",
    offlineTitle: "No internet connection – Negar keeps working, everything runs on this device.",
    offlineNotReady: "No internet connection. Open Negar once while online so it can be stored for offline use.",
    update: "Update",
    updateTitle: "A new version of Negar is ready – click to reload",
  },
  developedBy: 'Developed by',
  inputTitle: 'Pinglish',
  clear: 'Clear',
  inputPlaceholder: 'e.g. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} words`,
  manual: (n) => `${n} edited`,
  copy: 'Copy',
  copied: '✓ Copied',
  copyError: 'Error',
  candidatesEmpty: 'Put the cursor on a word to see alternatives.',
  sourceTitle: 'Pinglish source',
  source: { learned: 'learned', stem: 'learned (stem)', lexicon: 'lexicon', dictionary: 'dictionary', morph: 'morphology', rule: 'rule', manual: 'edited' },
  scope: {
    button: 'Applies to …', title: 'Where does this correction apply?', here: 'Only here', always: 'Always', part: 'Word part',
    hereHint: (context) => `Only next to the same words: ${context}`, alwaysHint: 'Everywhere this word is typed.',
    partHint: 'Also inside longer words. Known words keep their spelling.', articleHint: 'This reading depends on the next word. Learn it by correcting it in a text.',
    start: 'Start', middle: 'Middle', end: 'End', join: 'Join',
    joins: { auto: 'automatic', none: 'together', zwnj: 'half-space', space: 'space' },
    preview: 'Preview – tap a word to exclude it:', save: 'Save',
  },
  latinTitle: 'Keep this word in Latin letters and remember it (Alt+0)',
  resetTitle: 'Back to the automatic suggestion. Forgets the correction for this context first (Alt+R)',
  spacing: { split: 'Split', join: 'Join' },
  notice: { learned: (src, value) => `Learned: ${src} → ${value}`, forgottenHere: (src) => `Forgotten here: ${src}`, forgottenAll: (src) => `Forgotten everywhere: ${src}`, forgottenGeneral: (src) => `General correction forgotten: ${src}`, partRemoved: 'word part removed', undo: 'Undo' },
  kb: {
    open: 'Persian keyboard: type the word yourself (Alt+T)',
    title: 'Persian keyboard',
    placeholder: 'Type the Persian word …',
    apply: 'Apply',
    close: 'Close',
    shift: 'Digits, vowel marks & hamza forms',
    space: 'space',
    zwnj: 'Insert ZWNJ',
    tip: 'Tip: your computer keyboard works too (standard Persian layout: Q→ض, H→ا, Shift+H→آ). Enter applies and learns the word, Esc closes.',
    backspace: 'Delete',
  },
  mode: {
    label: 'Input method',
    pinglish: 'Pinglish',
    keyboard: 'Keyboard',
    title: 'Switch between Pinglish and the Persian keyboard (Alt+M)',
    placeholder: 'Type Persian directly …',
    newline: 'New line (Enter)',
    tip: 'What you type here stays exactly as it is – no conversion, no correction. Your computer keyboard types Persian too; Shift+Space = ZWNJ.',
    takeover: 'From Pinglish',
    takeoverTitle: 'Replace this text with the converted Pinglish text',
    confirmTakeover: 'Replace your edited text with the converted Pinglish text?',
  },

  sc: {
    copy: 'copy',
    clear: 'clear',
    pick: 'pick alternative',
    latin: 'keep Latin',
    reset: 'reset word',
    zwnjInsert: 'insert ZWNJ',
    zwnjShow: 'show ZWNJ',
    corrections: 'corrections',
    keyboard: 'keyboard',
    mode: 'Pinglish / keyboard',
    help: 'guide',
    backticks: '`Text in backticks` stays unchanged',
  },
  dlg: {
    title: (n) => `Saved corrections (${n})`,
    search: 'Search (Pinglish or Persian) …',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    resetAll: 'Reset all',
    confirmReset: (n) => `Delete all ${n} saved corrections? This cannot be undone.`,
    imported: (n) => `${n} entries imported.`,
    importFailed: (m) => `Import failed: ${m}`,
    resetDone: 'All corrections deleted.',
    noHits: 'No matches.',
    empty: 'No corrections yet. Edit a word in the Persian field or pick an alternative.',
    colKey: 'Pinglish key',
    colContext: 'Context (word before … or … after)',
    colPersian: 'Persian',
    colChanged: 'Changed',
    add: 'Add',
    edit: 'Edit',
    exists: 'This word already has a general correction. Saving replaces it.',
    badKey: 'Enter one word in Latin letters, as you type it in Pinglish.',
    global: 'global',
    del: 'Delete',
    close: 'Close',
  },
  prefs: {
    title: 'Settings',
    writing: 'Writing',
    display: 'Display',
    data: 'Your data',
    digits: 'Persian digits',
    digitsHint: 'Numbers become ۰–۹. Off: 0–9 stay as typed.',
    perfect: 'Perfect tense ending',
    perfectHint: 'How است is attached in forms like `rafte ast`. Both spellings are common.',
    zwnj: 'Show ZWNJ (نیم‌فاصله)',
    zwnjHint: 'Marks the half-space with · in the Persian field (Alt+N). Copied text stays clean.',
    theme: 'Color scheme',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    dataHint: 'Your learned corrections are stored only in this browser. Back them up as a file or move them to another device.',
  },
  about: {
    title: 'About Negar',
    lead: 'Negar (نگار) turns Persian typed in Latin letters – Finglish or Pinglish – into correctly written Persian script while you type. Free, private and built to work without internet.',
    points: [
      { title: 'Works fully offline', text: 'Conversion runs on your device without an account. Wait for “Ready offline” on the website. The standalone HTML also works without a connection.' },
      { title: 'Words in context', text: 'Negar uses 27,123 dictionary words and 690 verb stem pairs. After loading Leipzig data, it checks 113,873 distinct word pairs. The standard build combines a dialogue model with V5 Minimal.' },
      { title: 'Learns how you write', text: 'Correct a word once and Negar remembers it – even depending on the neighbouring word. Export your corrections and take them to another device.' },
      { title: 'Spelling variants', text: '`mirawam`, `miravam` or `mi-ravam`, `kh` or `x`, with or without spaces. Half-spaces, Ezafe and Persian punctuation are added automatically.' },
      { title: 'Free and open source', text: 'No ads, no registration. The source code is open under the MIT licence.' },
    ],
    sources: 'Word list and verb stems: hazm (MIT). Word pairs: Mozilla Common Voice (CC0) and Leipzig Corpora Collection (CC BY 4.0). Dialogue counts (MIT). V5 Minimal (CC BY-SA 4.0).',
    version: 'Version',
    more: 'Learn more',
    pages: { algorithm: 'How the algorithm works', extension: 'Browser extension', benchmark: 'Benchmark & performance', improvements: 'Improvements' },
  },
  guideTitle: 'How to use Negar',
  guide: [
    {
      title: 'Quick start',
      items: [
        'Type Pinglish (Persian in Latin letters) in the left field. The Persian text appears live on the right.',
        'Prefer to type Persian directly? Switch to “Keyboard” (Alt+M): the Pinglish fields are hidden and you get one Persian editor with the on-screen keyboard; your computer keyboard types Persian too (standard Persian layout). This text stays exactly as typed – no conversion, no correction. When you switch, the already converted Persian text is taken over so you can continue typing or editing. Both modes keep their own text: your Pinglish text stays unchanged, and “From Pinglish” takes it over again later.',
        `Spaces, hyphens or writing words together all work: ${examples()}.`,
        'Press Copy (Ctrl+Enter) and paste into WhatsApp, e-mail or any other program.',
      ],
    },
    {
      title: 'Writing tips',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Verbs with mi-/nemi- get a ZWNJ automatically (می‌روم, نمی‌دانم), as do plurals with -ha and perfect forms with ast.',
        'Numbers become Persian digits, and , ; ? become ، ؛ ؟.',
      ],
    },
    {
      title: "Correcting & learning",
      items: [
        "Click a word in the Persian field (right) and fix it like in any text editor: delete, insert or replace letters.",
        "Or put the cursor on the word and pick an alternative in the bar below the field – by click or Alt+1…9. ABC / Alt+0 keeps the word in Latin letters (e.g. WhatsApp).",
        'Word not in the list (e.g. `tarahi` → طراحی)? Click ⌨ in the bar or press Alt+T: the Persian keyboard opens with the current word. Type the correct spelling and press Enter – Negar replaces the word and remembers it.',
        "Press Esc to close the correction keyboard without applying your edit. After Enter or Esc, continue typing Finglish in the original input. Alt+M switches the whole editor to Persian keyboard mode.",
        'Under “Applies to …” in the bar, choose where a correction applies: only here, always, or as a word part. A word part also works at the start, in the middle or at the end of longer words – `tarah` → طراح then also gives `tarahi` → طراحی and `hamtarah` → همطراح. The preview shows examples; tap a wrong one to exclude it. Known words and exact corrections still take precedence.',
        "Negar saves the correction about one second after you stop typing, or when you leave the field. It is stored under the Pinglish spelling, so `mirawam`, `mi rawam` and `mi-rawam` all get it.",
        "If the same word should be written differently depending on the previous word, Negar also remembers that context.",
        "The label next to the word shows its origin: learned, lexicon, morphology, rule or edited.",
        "Wrong correction? Put the cursor on the word and press ↺ Auto (Alt+R). The learned entry is deleted.",
        "Changes across several words or containing spaces stay in the current text but are not learned.",
      ],
    },
    {
      title: "ZWNJ (نیم‌فاصله)",
      items: [
        "Shift+Space in the Persian field inserts a ZWNJ.",
        "Alt+N makes ZWNJs visible as “·”. Copying always gives clean Unicode text.",
      ],
    },
    {
      title: "Saving, export & import",
      items: [
        "All corrections are stored in this browser on this computer. Nothing is uploaded.",
        "Open “Corrections” (Alt+K) to search, check and delete single entries.",
        "Export JSON saves all corrections to a file: as a backup, or to move them to another computer or browser.",
        "Import JSON adds the entries of such a file to your existing corrections. If a word exists in both, the newer entry wins.",
        "“Reset all” deletes every correction after a confirmation. Export first if you want to keep them.",
        "Storage depends on the browser and profile. Export corrections before clearing site data or changing devices.",
      ],
    },
    {
      title: "Offline use & installation",
      items: [
        "Open https://negar.1irani.com online and wait for “Ready offline” before disconnecting. Reopen online after clearing site data.",
        "Chrome or Edge (Windows, macOS, Linux): click “Install app” in Negar’s toolbar or the install icon in the address bar. Negar then starts like a normal program from the Start menu, desktop or Dock, in its own window and offline.",
        "Android (Chrome): menu ⋮ → “Install app” or “Add to home screen”.",
        "iPhone / iPad (Safari): Share → “Add to Home Screen”. Mac (Safari): File → “Add to Dock”.",
        "Updates download in the background. When a new version is ready, “Update” appears in the toolbar; otherwise it is used the next time you open Negar. “Ready offline” means all files are stored on this device.",
        "Developers: `npm run build` creates one file, dist/index.html, that runs offline by double-click; `npm run shortcut` adds a Windows desktop shortcut. This file version keeps its own corrections – use export/import to move them.",
      ],
    },
  ],
};

const de: Dict = {
  tagline: 'Pinglish → Persisch',
  language: 'Sprache',
  showZwnj: 'نیم‌فاصله sichtbar',
  persianDigits: 'Persische Ziffern',
  astLabel: 'است:',
  fontSize: 'Schriftgröße',
  settings: 'Einstellungen',
  corrections: (n) => `Korrekturen (${n})`,
  help: 'Anleitung',
  install: "App installieren",
  installTitle: "Negar als App installieren – funktioniert dann auch offline",
  pwa: {
    ready: "Offline bereit",
    readyTitle: "Alle Dateien sind auf diesem Gerät gespeichert – Negar funktioniert auch ohne Internet.",
    offline: "Offline",
    offlineTitle: "Keine Internetverbindung – Negar arbeitet weiter, alles läuft auf diesem Gerät.",
    offlineNotReady: "Keine Internetverbindung. Öffne Negar einmal online, damit es für die Offline-Nutzung gespeichert wird.",
    update: "Aktualisieren",
    updateTitle: "Eine neue Version von Negar ist bereit – klicken zum Neuladen",
  },
  developedBy: 'Entwickelt von',
  inputTitle: 'Pinglish',
  clear: 'Leeren',
  inputPlaceholder: 'z. B. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} Wörter`,
  manual: (n) => `${n} manuell`,
  copy: 'Kopieren',
  copied: '✓ Kopiert',
  copyError: 'Fehler',
  candidatesEmpty: 'Cursor auf ein Wort setzen, um Alternativen zu sehen.',
  sourceTitle: 'Pinglish-Quelle',
  source: { learned: 'gelernt', stem: 'gelernt (Stamm)', lexicon: 'Lexikon', dictionary: 'Wörterbuch', morph: 'Morphologie', rule: 'Regel', manual: 'manuell' },
  scope: {
    button: 'Gilt für …', title: 'Wo gilt diese Korrektur?', here: 'Nur hier', always: 'Immer', part: 'Als Wortteil',
    hereHint: (context) => `Nur neben denselben Wörtern: ${context}`, alwaysHint: 'Überall, wo dieses Wort getippt wird.',
    partHint: 'Auch in längeren Wörtern. Bekannte Wörter behalten ihre Schreibweise.', articleHint: 'Diese Lesart hängt vom nächsten Wort ab. Sie wird gelernt, wenn du sie im Text korrigierst.',
    start: 'Anfang', middle: 'Mitte', end: 'Ende', join: 'Verbindung',
    joins: { auto: 'automatisch', none: 'zusammen', zwnj: 'Halbabstand', space: 'Leerzeichen' },
    preview: 'Vorschau – Wort antippen, um es auszunehmen:', save: 'Speichern',
  },
  latinTitle: 'Wort in lateinischen Buchstaben lassen und merken (Alt+0)',
  resetTitle: 'Zurück zum Auto-Vorschlag. Vergisst zuerst nur die Korrektur für diesen Zusammenhang (Alt+R)',
  spacing: { split: 'Trennen', join: 'Verbinden' },
  notice: { learned: (src, value) => `Gelernt: ${src} → ${value}`, forgottenHere: (src) => `Hier vergessen: ${src}`, forgottenAll: (src) => `Überall vergessen: ${src}`, forgottenGeneral: (src) => `Allgemeine Korrektur vergessen: ${src}`, partRemoved: 'Wortteil entfernt', undo: 'Rückgängig' },
  kb: {
    open: 'Persische Tastatur: Wort selbst eintippen (Alt+T)',
    title: 'Persische Tastatur',
    placeholder: 'Persisches Wort eintippen …',
    apply: 'Übernehmen',
    close: 'Schließen',
    shift: 'Ziffern, Vokalzeichen & Hamza-Formen',
    space: 'Leerzeichen',
    zwnj: 'نیم‌فاصله einfügen',
    tip: 'Tipp: Die Computertastatur funktioniert auch (Layout „Persisch Standard“: Q→ض, H→ا, Umschalt+H→آ). Enter übernimmt und merkt sich das Wort, Esc schließt.',
    backspace: 'Löschen',
  },
  mode: {
    label: 'Eingabeart',
    pinglish: 'Pinglish',
    keyboard: 'Tastatur',
    title: 'Zwischen Pinglish und persischer Tastatur wechseln (Alt+M)',
    placeholder: 'Direkt persisch schreiben …',
    newline: 'Neue Zeile (Enter)',
    tip: 'Was du hier schreibst, bleibt genau so – keine Umwandlung, keine Korrektur. Auch die Computertastatur schreibt persisch; Umschalt+Leertaste = نیم‌فاصله.',
    takeover: 'Aus Pinglish',
    takeoverTitle: 'Diesen Text durch den umgewandelten Pinglish-Text ersetzen',
    confirmTakeover: 'Deinen bearbeiteten Text durch den umgewandelten Pinglish-Text ersetzen?',
  },

  sc: {
    copy: 'kopieren',
    clear: 'leeren',
    pick: 'Alternative wählen',
    latin: 'englisch lassen',
    reset: 'Wort zurücksetzen',
    zwnjInsert: 'نیم‌فاصله einfügen',
    zwnjShow: 'نیم‌فاصله anzeigen',
    corrections: 'Korrekturen',
    keyboard: 'Tastatur',
    mode: 'Pinglish / Tastatur',
    help: 'Anleitung',
    backticks: '`Text in Backticks` bleibt unverändert',
  },
  dlg: {
    title: (n) => `Gespeicherte Korrekturen (${n})`,
    search: 'Suchen (Pinglish oder Persisch) …',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    resetAll: 'Alles zurücksetzen',
    confirmReset: (n) => `Alle ${n} gespeicherten Korrekturen löschen? Dies lässt sich nicht rückgängig machen.`,
    imported: (n) => `${n} Einträge importiert.`,
    importFailed: (m) => `Import fehlgeschlagen: ${m}`,
    resetDone: 'Alle Korrekturen gelöscht.',
    noHits: 'Keine Treffer.',
    empty: 'Noch keine Korrekturen. Bearbeite ein Wort im persischen Feld oder wähle eine Alternative.',
    colKey: 'Pinglish-Schlüssel',
    colContext: 'Kontext (Wort davor … oder … danach)',
    colPersian: 'Persisch',
    colChanged: 'Geändert',
    add: 'Neu',
    edit: 'Bearbeiten',
    exists: 'Für dieses Wort gibt es schon eine allgemeine Korrektur. Speichern ersetzt sie.',
    badKey: 'Ein Wort in lateinischen Buchstaben eingeben, so wie du es auf Pinglish tippst.',
    global: 'global',
    del: 'Löschen',
    close: 'Schließen',
  },
  prefs: {
    title: 'Einstellungen',
    writing: 'Schreibweise',
    display: 'Anzeige',
    data: 'Meine Daten',
    digits: 'Persische Ziffern',
    digitsHint: 'Zahlen werden zu ۰–۹. Aus: 0–9 bleiben wie getippt.',
    perfect: 'Perfekt-Endung',
    perfectHint: 'Wie است in Formen wie `rafte ast` angehängt wird. Beide Schreibweisen sind üblich.',
    zwnj: 'نیم‌فاصله sichtbar',
    zwnjHint: 'Zeigt das Halbleerzeichen im persischen Feld als · an (Alt+N). Kopierter Text bleibt sauber.',
    theme: 'Farbschema',
    themeSystem: 'System',
    themeLight: 'Hell',
    themeDark: 'Dunkel',
    dataHint: 'Deine gelernten Korrekturen liegen nur in diesem Browser. Sichere sie als Datei oder nimm sie auf ein anderes Gerät mit.',
  },
  about: {
    title: 'Über Negar',
    lead: 'Negar (نگار) macht aus Persisch in lateinischen Buchstaben – Finglish oder Pinglish – schon beim Tippen korrekt geschriebene persische Schrift. Kostenlos, privat und gebaut für die Arbeit ohne Internet.',
    points: [
      { title: 'Funktioniert komplett offline', text: 'Die Umwandlung läuft ohne Konto auf deinem Gerät. Warte auf der Website auf „Offline bereit“. Auch die einzelne HTML-Datei läuft offline.' },
      { title: 'Wörter im Satz', text: 'Negar nutzt 27.123 Wörter und 690 Verbstammpaare. Nach dem Laden der Leipziger Daten stehen 113.873 unterschiedliche Wortpaare bereit. Die Standardversion kombiniert ein Dialogmodell mit V5 Minimal.' },
      { title: 'Lernt, wie du schreibst', text: 'Ein Wort einmal korrigiert, und Negar merkt es sich – sogar abhängig vom Nachbarwort. Exportiere deine Korrekturen und nimm sie auf ein anderes Gerät mit.' },
      { title: 'Schreibvarianten', text: '`mirawam`, `miravam` oder `mi-ravam`, `kh` oder `x`, mit oder ohne Leerzeichen. Halbleerzeichen, Ezafe und persische Satzzeichen kommen automatisch.' },
      { title: 'Kostenlos und Open Source', text: 'Keine Werbung, keine Registrierung. Der Quellcode ist offen unter der MIT-Lizenz.' },
    ],
    sources: 'Wortliste und Verbstämme: hazm (MIT). Wortpaare: Mozilla Common Voice (CC0) und Leipzig Corpora Collection (CC BY 4.0). Dialogdaten (MIT). V5 Minimal (CC BY-SA 4.0).',
    version: 'Version',
    more: 'Mehr erfahren',
    pages: { algorithm: 'So funktioniert der Algorithmus', extension: 'Browser-Erweiterung', benchmark: 'Benchmark & Performance', improvements: 'Verbesserungen' },
  },
  guideTitle: 'So funktioniert Negar',
  guide: [
    {
      title: 'Schnellstart',
      items: [
        'Links Pinglish tippen (Persisch in lateinischen Buchstaben) – rechts erscheint sofort der persische Text.',
        'Lieber direkt persisch tippen? Auf „Tastatur“ umschalten (Alt+M): Die Pinglish-Felder werden ausgeblendet, und es gibt einen persischen Editor mit Bildschirmtastatur; auch die Computertastatur schreibt persisch (Layout „Persisch Standard“). Dieser Text bleibt genau so, wie getippt – ohne Umwandlung oder Korrektur. Beim Umschalten wird der bereits umgewandelte persische Text übernommen; darauf kann man weiterschreiben oder ihn bearbeiten. Beide Modi behalten ihren eigenen Text: Der Pinglish-Text bleibt unverändert, und „Aus Pinglish“ übernimmt ihn später erneut.',
        `Leerzeichen, Bindestrich oder zusammengeschrieben – alles klappt: ${examples()}.`,
        'Auf „Kopieren“ (Strg+Enter) drücken und in WhatsApp, E-Mail oder ein anderes Programm einfügen.',
      ],
    },
    {
      title: 'Schreibtipps',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Verben mit mi-/nemi- bekommen automatisch ein نیم‌فاصله (می‌روم, نمی‌دانم), ebenso Plural mit -ha und Perfekt mit ast.',
        'Zahlen werden zu persischen Ziffern, , ; ? zu ، ؛ ؟.',
      ],
    },
    {
      title: "Korrigieren & Lernen",
      items: [
        "Ein Wort im persischen Feld (rechts) anklicken und wie in jedem Texteditor korrigieren: Buchstaben löschen, einfügen oder ersetzen.",
        "Oder den Cursor auf das Wort setzen und in der Leiste unter dem Feld eine Alternative wählen – per Klick oder Alt+1…9. ABC / Alt+0 lässt das Wort lateinisch (z. B. WhatsApp).",
        'Wort fehlt in der Liste (z. B. `tarahi` → طراحی)? ⌨ in der Leiste anklicken oder Alt+T drücken: Die persische Tastatur öffnet sich mit dem aktuellen Wort. Richtige Schreibweise eintippen und Enter drücken – Negar ersetzt das Wort und merkt es sich.',
        "Mit Esc schließt du die Korrekturtastatur ohne Übernahme. Nach Enter oder Esc kannst du im ursprünglichen Feld weiter Pinglish tippen. Alt+M schaltet den gesamten Editor in den persischen Tastaturmodus.",
        'Unter „Gilt für …“ in der Leiste legst du fest, wo eine Korrektur gilt: nur hier, immer oder als Wortteil. Ein Wortteil wirkt auch am Anfang, in der Mitte oder am Ende längerer Wörter – `tarah` → طراح ergibt dann auch `tarahi` → طراحی und `hamtarah` → همطراح. Die Vorschau zeigt Beispiele; ein falsches antippen nimmt es aus. Bekannte Wörter und exakte Korrekturen haben weiter Vorrang.',
        "Negar speichert die Korrektur etwa eine Sekunde nach dem letzten Tastendruck oder beim Verlassen des Felds. Gespeichert wird unter der Pinglish-Schreibweise, daher gilt sie auch für `mirawam`, `mi rawam` und `mi-rawam`.",
        "Soll ein Wort je nach vorherigem Wort anders geschrieben werden, merkt sich Negar auch diesen Zusammenhang.",
        "Das Etikett neben dem Wort zeigt die Herkunft: gelernt, Lexikon, Morphologie, Regel oder manuell.",
        "Falsche Korrektur? Cursor auf das Wort setzen und ↺ Auto (Alt+R) drücken. Der gelernte Eintrag wird gelöscht.",
        "Änderungen über mehrere Wörter oder mit Leerzeichen bleiben im aktuellen Text, werden aber nicht gelernt.",
      ],
    },
    {
      title: "Halbleerzeichen (نیم‌فاصله)",
      items: [
        "Shift+Leertaste im persischen Feld fügt ein نیم‌فاصله ein.",
        "Alt+N zeigt نیم‌فاصله als „·“ an. Kopiert wird immer sauberer Unicode-Text.",
      ],
    },
    {
      title: "Speichern, Export & Import",
      items: [
        "Alle Korrekturen werden in diesem Browser auf diesem Computer gespeichert. Nichts wird hochgeladen.",
        "„Korrekturen“ (Alt+K) öffnen, um Einträge zu suchen, zu prüfen und einzeln zu löschen.",
        "Export JSON speichert alle Korrekturen in einer Datei: als Sicherung oder zum Übertragen auf einen anderen Computer oder Browser.",
        "Import JSON fügt die Einträge einer solchen Datei zu den vorhandenen hinzu. Gibt es ein Wort in beiden, gewinnt der neuere Eintrag.",
        "„Alles zurücksetzen“ löscht nach Rückfrage alle Korrekturen. Vorher exportieren, wenn du sie behalten willst.",
        "Der Speicher hängt von Browser und Profil ab. Exportiere Korrekturen vor einem Gerätewechsel oder dem Löschen von Websitedaten.",
      ],
    },
    {
      title: "Offline nutzen & installieren",
      items: [
        "Öffne https://negar.1irani.com online und warte auf „Offline bereit“, bevor du die Verbindung trennst. Nach dem Löschen der Websitedaten ist ein erneuter Online-Aufruf nötig.",
        "Chrome oder Edge (Windows, macOS, Linux): In Negars Werkzeugleiste auf „App installieren“ klicken oder auf das Installations-Symbol in der Adressleiste. Negar startet dann wie ein normales Programm aus Startmenü, Desktop oder Dock – im eigenen Fenster und offline.",
        "Android (Chrome): Menü ⋮ → „App installieren“ oder „Zum Startbildschirm hinzufügen“.",
        "iPhone / iPad (Safari): Teilen → „Zum Home-Bildschirm“. Mac (Safari): Ablage → „Zum Dock hinzufügen“.",
        "Updates werden im Hintergrund geladen. Ist eine neue Version bereit, erscheint „Aktualisieren“ in der Werkzeugleiste; sonst wird sie beim nächsten Öffnen verwendet. „Offline bereit“ heißt: alle Dateien sind auf diesem Gerät gespeichert.",
        "Für Entwickler: `npm run build` erzeugt eine einzelne Datei, dist/index.html, die per Doppelklick offline läuft; `npm run shortcut` legt unter Windows eine Desktop-Verknüpfung an. Diese Datei-Version hat eigene Korrekturen – zum Übertragen Export/Import nutzen.",
      ],
    },
  ],
};

const fa: Dict = {
  tagline: 'پینگلیش ← فارسی',
  language: 'زبان',
  showZwnj: 'نمایش نیم‌فاصله',
  persianDigits: 'اعداد فارسی',
  astLabel: 'است:',
  fontSize: 'اندازهٔ قلم',
  settings: 'تنظیمات',
  corrections: (n) => `اصلاحیه‌ها (${n.toLocaleString('fa-IR')})`,
  help: 'راهنما',
  install: "نصب برنامه",
  installTitle: "نگار را به‌صورت برنامه نصب کنید تا بدون اینترنت هم کار کند",
  pwa: {
    ready: "آمادهٔ کار آفلاین",
    readyTitle: "همهٔ فایل‌ها روی این دستگاه ذخیره شده‌اند – نگار بدون اینترنت هم کار می‌کند.",
    offline: "آفلاین",
    offlineTitle: "اینترنت وصل نیست – نگار به کارش ادامه می‌دهد؛ همه‌چیز روی همین دستگاه اجرا می‌شود.",
    offlineNotReady: "اینترنت وصل نیست. نگار را یک بار با اینترنت باز کنید تا برای کار آفلاین ذخیره شود.",
    update: "به‌روزرسانی",
    updateTitle: "نسخهٔ تازهٔ نگار آماده است – برای بارگذاری دوباره کلیک کنید",
  },
  developedBy: 'توسعه‌دهنده:',
  inputTitle: 'پینگلیش',
  clear: 'پاک کردن',
  inputPlaceholder: 'مثلاً: salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n.toLocaleString('fa-IR')} واژه`,
  manual: (n) => `${n.toLocaleString('fa-IR')} ویرایش دستی`,
  copy: 'کپی',
  copied: '✓ کپی شد',
  copyError: 'خطا',
  candidatesEmpty: 'برای دیدن گزینه‌های دیگر، مکان‌نما را روی یک واژه بگذارید.',
  sourceTitle: 'متن پینگلیش',
  source: { learned: 'آموخته', stem: 'آموخته (ریشه)', lexicon: 'واژه‌نامه', dictionary: 'فرهنگ واژگان', morph: 'ساخت‌واژه', rule: 'قاعده', manual: 'دستی' },
  scope: {
    button: 'کاربرد …', title: 'این اصلاحیه کجا به کار رود؟', here: 'فقط اینجا', always: 'همیشه', part: 'جزء واژه',
    hereHint: (context) => `فقط در کنار همین واژه‌ها: ${context}`, alwaysHint: 'هر جا این واژه نوشته شود.',
    partHint: 'در واژه‌های بلندتر هم به کار می‌رود. املای واژه‌های شناخته‌شده تغییر نمی‌کند.', articleHint: 'این خوانش به واژه‌ی بعدی بستگی دارد. برای آموختن، آن را در متن اصلاح کنید.',
    start: 'آغاز', middle: 'میان', end: 'پایان', join: 'پیوند',
    joins: { auto: 'خودکار', none: 'چسبیده', zwnj: 'نیم‌فاصله', space: 'فاصله' },
    preview: 'پیش‌نمایش – برای کنار گذاشتن واژه، روی آن بزنید:', save: 'ذخیره',
  },
  latinTitle: 'این واژه با حروف لاتین بماند و به خاطر سپرده شود (Alt+0)',
  resetTitle: 'بازگشت به پیشنهاد خودکار. نخست تنها اصلاحیه‌ی همین بافت فراموش می‌شود (Alt+R)',
  spacing: { split: 'جدا', join: 'پیوسته' },
  notice: { learned: (src, value) => `آموخته شد: ${src} ← ${value}`, forgottenHere: (src) => `در این بافت فراموش شد: ${src}`, forgottenAll: (src) => `در همه‌جا فراموش شد: ${src}`, forgottenGeneral: (src) => `اصلاحیه‌ی کلی فراموش شد: ${src}`, partRemoved: 'جزء واژه حذف شد', undo: 'واگرد' },
  kb: {
    open: 'صفحه‌کلید فارسی: واژه را خودتان بنویسید (Alt+T)',
    title: 'صفحه‌کلید فارسی',
    placeholder: 'واژهٔ فارسی را بنویسید…',
    apply: 'جایگزین کن',
    close: 'بستن',
    shift: 'اعداد، اعراب و شکل‌های همزه',
    space: 'فاصله',
    zwnj: 'درج نیم‌فاصله',
    tip: 'نکته: با صفحه‌کلید رایانه هم می‌توانید بنویسید (چینش استاندارد فارسی). کلید Enter واژه را جایگزین و ذخیره می‌کند و Esc می‌بندد.',
    backspace: 'پاک کردن',
  },
  mode: {
    label: 'روش نوشتن',
    pinglish: 'پینگلیش',
    keyboard: 'صفحه‌کلید',
    title: 'جابه‌جایی میان پینگلیش و صفحه‌کلید فارسی (Alt+M)',
    placeholder: 'مستقیم فارسی بنویسید…',
    newline: 'خط تازه (Enter)',
    tip: 'آنچه اینجا می‌نویسید همان‌گونه می‌ماند – بی‌تبدیل و بی‌اصلاح. صفحه‌کلید رایانه هم فارسی می‌نویسد؛ Shift+فاصله = نیم‌فاصله.',
    takeover: 'از پینگلیش',
    takeoverTitle: 'این متن با متن تبدیل‌شدهٔ پینگلیش جایگزین شود',
    confirmTakeover: 'متن ویرایش‌شدهٔ شما با متن تبدیل‌شدهٔ پینگلیش جایگزین شود؟',
  },

  sc: {
    copy: 'کپی',
    clear: 'پاک کردن',
    pick: 'انتخاب گزینه',
    latin: 'لاتین بماند',
    reset: 'بازگرداندن واژه',
    zwnjInsert: 'درج نیم‌فاصله',
    zwnjShow: 'نمایش نیم‌فاصله',
    corrections: 'اصلاحیه‌ها',
    keyboard: 'صفحه‌کلید',
    mode: 'پینگلیش / صفحه‌کلید',
    help: 'راهنما',
    backticks: 'متنِ میان `بک‌تیک` بدون تغییر می‌ماند',
  },
  dlg: {
    title: (n) => `اصلاحیه‌های ذخیره‌شده (${n.toLocaleString('fa-IR')})`,
    search: 'جست‌وجو (پینگلیش یا فارسی) …',
    exportJson: 'برون‌بری JSON',
    importJson: 'درون‌ریزی JSON',
    resetAll: 'حذف همه',
    confirmReset: (n) => `همهٔ ${n.toLocaleString('fa-IR')} اصلاحیه حذف شوند؟ این کار برگشت‌پذیر نیست.`,
    imported: (n) => `${n.toLocaleString('fa-IR')} مورد درون‌ریزی شد.`,
    importFailed: (m) => `درون‌ریزی ناموفق بود: ${m}`,
    resetDone: 'همهٔ اصلاحیه‌ها حذف شدند.',
    noHits: 'موردی یافت نشد.',
    empty: 'هنوز اصلاحیه‌ای نیست. یک واژه را در بخش فارسی ویرایش کنید یا گزینهٔ دیگری برگزینید.',
    colKey: 'کلید پینگلیش',
    colContext: 'بافت (واژهٔ پیشین … یا … پسین)',
    colPersian: 'فارسی',
    colChanged: 'تاریخ تغییر',
    add: 'افزودن',
    edit: 'ویرایش',
    exists: 'این واژه از پیش یک اصلاحیه‌ی کلی دارد. ذخیره جایگزین آن می‌شود.',
    badKey: 'یک واژه را با حروف لاتین بنویسید، همان‌طور که در پینگلیش می‌نویسید.',
    global: 'همه‌جا',
    del: 'حذف',
    close: 'بستن',
  },
  prefs: {
    title: 'تنظیمات',
    writing: 'نگارش',
    display: 'نمایش',
    data: 'داده‌های من',
    digits: 'اعداد فارسی',
    digitsHint: 'اعداد به ۰ تا ۹ تبدیل می‌شوند. خاموش: 0 تا 9 همان‌طور که تایپ شده می‌مانند.',
    perfect: 'پسوند ماضی نقلی',
    perfectHint: 'نحوهٔ چسباندن «است» در شکل‌هایی مانند `rafte ast`. هر دو نگارش رایج است.',
    zwnj: 'نمایش نیم‌فاصله',
    zwnjHint: 'نیم‌فاصله را در متن فارسی با · نشان می‌دهد (Alt+N). متن کپی‌شده تمیز می‌ماند.',
    theme: 'رنگ‌بندی',
    themeSystem: 'سیستم',
    themeLight: 'روشن',
    themeDark: 'تیره',
    dataHint: 'اصلاح‌های آموخته‌شدهٔ شما فقط در همین مرورگر ذخیره می‌شوند. از آن‌ها فایل پشتیبان بگیرید یا به دستگاه دیگری ببرید.',
  },
  about: {
    title: 'دربارهٔ نگار',
    lead: 'نگار فارسیِ نوشته‌شده با حروف لاتین (فینگلیش یا پینگلیش) را همزمان با تایپ به خط فارسیِ درست تبدیل می‌کند. رایگان، خصوصی و ساخته‌شده برای کار بدون اینترنت.',
    points: [
      { title: 'کاملاً آفلاین', text: 'تبدیل متن روی دستگاه شما و بدون حساب کاربری انجام می‌شود. در سایت منتظر «آمادهٔ کار آفلاین» بمانید. فایل مستقل HTML هم آفلاین کار می‌کند.' },
      { title: 'واژه‌ها در جمله', text: 'نگار از ۲۷٬۱۲۳ واژه و ۶۹۰ جفت بن فعل استفاده می‌کند. پس از بارگذاری داده‌های لایپزیگ، ۱۱۳٬۸۷۳ جفت‌واژهٔ یکتا در دسترس است. نسخهٔ استاندارد از مدل گفت‌وگو و V5 Minimal کمک می‌گیرد.' },
      { title: 'از نوشتن شما یاد می‌گیرد', text: 'یک واژه را یک بار اصلاح کنید تا نگار آن را به خاطر بسپارد؛ حتی بسته به واژهٔ کناری. اصلاح‌هایتان را برون‌برد کنید و به دستگاه دیگری ببرید.' },
      { title: 'شیوه‌های گوناگون نوشتن', text: '`mirawam`، `miravam` یا `mi-ravam`، `kh` یا `x`، با فاصله یا بدون آن. نیم‌فاصله، کسرهٔ اضافه و نشانه‌گذاری فارسی خودکار افزوده می‌شوند.' },
      { title: 'رایگان و متن‌باز', text: 'بدون تبلیغ و بدون ثبت‌نام. کد منبع با پروانهٔ MIT در دسترس است.' },
    ],
    sources: 'فهرست واژه‌ها و بن‌های فعل: hazm (MIT). جفت‌واژه‌ها: Mozilla Common Voice (CC0) و Leipzig Corpora Collection (CC BY 4.0). داده‌های گفت‌وگو (MIT). V5 Minimal (CC BY-SA 4.0).',
    version: 'نسخه',
    more: 'بیشتر بدانید',
    pages: { algorithm: 'الگوریتم نگار چطور کار می‌کند', extension: 'افزونهٔ مرورگر', benchmark: 'بنچمارک و کارایی', improvements: 'بهبودها' },
  },
  guideTitle: 'راهنمای نگار',
  guide: [
    {
      title: 'شروع سریع',
      items: [
        'در بخش چپ پینگلیش (فارسی با حروف لاتین) بنویسید؛ متن فارسی همزمان در سمت راست نمایش داده می‌شود.',
        'ترجیح می‌دهید مستقیم فارسی بنویسید؟ به «صفحه‌کلید» بروید (Alt+M): بخش‌های پینگلیش پنهان می‌شوند و یک ویرایشگر فارسی با صفحه‌کلید روی صفحه دارید؛ صفحه‌کلید رایانه هم فارسی می‌نویسد (چینش استاندارد فارسی). این متن همان‌گونه که نوشته‌اید می‌ماند – بی‌تبدیل و بی‌اصلاح. هنگام جابه‌جایی، متن فارسیِ تبدیل‌شده برداشته می‌شود تا بتوانید ادامه دهید یا ویرایشش کنید. هر حالت متن خودش را نگه می‌دارد: متن پینگلیش دست‌نخورده می‌ماند و «از پینگلیش» بعداً دوباره آن را برمی‌دارد.',
        `با فاصله، خط تیره یا سرهم – همه درست کار می‌کند: ${examples('←')}.`,
        'دکمهٔ «کپی» (Ctrl+Enter) را بزنید و متن را در واتس‌اپ، ایمیل یا هر برنامهٔ دیگری بچسبانید.',
      ],
    },
    {
      title: 'نکته‌های نوشتن',
      items: [
        'kh ← خ · gh/q ← ق · sh ← ش · ch ← چ · zh ← ژ · aa ← آ/ا · oo/u ← و · ee/i ← ی · \' ← ع',
        'فعل‌های دارای mi-/nemi- خودکار نیم‌فاصله می‌گیرند (می‌روم، نمی‌دانم)؛ همچنین جمع با -ha و ماضی نقلی با ast.',
        'عددها به رقم فارسی و , ; ? به ، ؛ ؟ تبدیل می‌شوند.',
      ],
    },
    {
      title: "ویرایش و یادگیری",
      items: [
        "روی یک واژه در بخش فارسی (سمت راست) کلیک کنید و مانند هر ویرایشگر متنی آن را درست کنید: حرف‌ها را پاک، اضافه یا جایگزین کنید.",
        "یا مکان‌نما را روی واژه بگذارید و از نوار زیر بخش فارسی گزینهٔ دیگری برگزینید – با کلیک یا Alt+1…9. با ABC / Alt+0 واژه لاتین می‌ماند (مثلاً WhatsApp).",
        'واژه در فهرست نیست (مثلاً `tarahi` → طراحی)؟ روی ⌨ در نوار بزنید یا Alt+T را فشار دهید: صفحه‌کلید فارسی با واژهٔ کنونی باز می‌شود. املای درست را بنویسید و Enter بزنید – نگار واژه را جایگزین می‌کند و به خاطر می‌سپارد.',
        "با Esc صفحه‌کلید اصلاح واژه را بدون ثبت تغییر ببندید. پس از Enter یا Esc در کادر اصلی به نوشتن فینگلیش ادامه دهید. Alt+M کل ویرایشگر را به حالت صفحه‌کلید فارسی می‌برد.",
        'در «کاربرد …» در نوار مشخص کنید اصلاحیه کجا به کار رود: فقط اینجا، همیشه یا به‌عنوان جزء واژه. جزء واژه در آغاز، میان یا پایان واژه‌های بلندتر هم اثر دارد – با `tarah` → طراح، `tarahi` → طراحی و `hamtarah` → همطراح می‌شود. پیش‌نمایش نمونه‌ها را نشان می‌دهد؛ با زدن روی نمونهٔ نادرست، آن را کنار بگذارید. واژه‌های شناخته‌شده و اصلاحیه‌های دقیق همچنان مقدم‌اند.',
        "نگار حدود یک ثانیه پس از پایان تایپ، یا هنگام بیرون رفتن از بخش فارسی، اصلاحیه را ذخیره می‌کند. ذخیره بر پایهٔ املای پینگلیش است؛ پس برای `mirawam`، `mi rawam` و `mi-rawam` هم به کار می‌رود.",
        "اگر واژه‌ای بسته به واژهٔ پیشین باید جور دیگری نوشته شود، نگار این بافت را هم به خاطر می‌سپارد.",
        "برچسب کنار واژه منبع آن را نشان می‌دهد: آموخته، واژه‌نامه، ساخت‌واژه، قاعده یا دستی.",
        "اصلاحیهٔ نادرست؟ مکان‌نما را روی واژه بگذارید و ↺ Auto (Alt+R) را بزنید؛ مورد آموخته حذف می‌شود.",
        "تغییرهایی که چند واژه را دربرمی‌گیرند یا فاصله دارند در متن کنونی می‌مانند، ولی آموخته نمی‌شوند.",
      ],
    },
    {
      title: "نیم‌فاصله",
      items: [
        "Shift+Space در بخش فارسی نیم‌فاصله درج می‌کند.",
        "Alt+N نیم‌فاصله‌ها را با «·» نمایش می‌دهد؛ کپی همیشه متن یونی‌کد تمیز می‌دهد.",
      ],
    },
    {
      title: "ذخیره، برون‌بری و درون‌ریزی",
      items: [
        "همهٔ اصلاحیه‌ها در همین مرورگر و روی همین رایانه ذخیره می‌شوند. چیزی بارگذاری نمی‌شود.",
        "با «اصلاحیه‌ها» (Alt+K) می‌توانید موردها را جست‌وجو، بررسی و تک‌تک حذف کنید.",
        "«برون‌بری JSON» همهٔ اصلاحیه‌ها را در یک فایل ذخیره می‌کند: برای پشتیبان‌گیری یا انتقال به رایانه یا مرورگری دیگر.",
        "«درون‌ریزی JSON» موردهای چنین فایلی را به اصلاحیه‌های کنونی می‌افزاید. اگر واژه‌ای در هر دو باشد، مورد تازه‌تر می‌ماند.",
        "«حذف همه» پس از تأیید، همهٔ اصلاحیه‌ها را پاک می‌کند. اگر می‌خواهید نگهشان دارید، پیش از آن برون‌بری کنید.",
        "ذخیره‌سازی به مرورگر و نمایه بستگی دارد. پیش از تغییر دستگاه یا پاک کردن داده‌های سایت، از اصلاح‌ها خروجی بگیرید.",
      ],
    },
    {
      title: "استفادهٔ آفلاین و نصب",
      items: [
        "صفحهٔ https://negar.1irani.com را با اینترنت باز کنید. پیش از قطع ارتباط منتظر پیام «آمادهٔ کار آفلاین» بمانید. پس از پاک کردن داده‌های سایت این کار را تکرار کنید.",
        "کروم یا اج (ویندوز، مک، لینوکس): در نوار ابزار نگار روی «نصب برنامه» یا روی نماد نصب در نوار نشانی کلیک کنید. نگار سپس مانند یک برنامهٔ معمولی از منوی Start، دسکتاپ یا Dock، در پنجرهٔ جداگانه و بدون اینترنت باز می‌شود.",
        "اندروید (کروم): منوی ⋮ ← «نصب برنامه» یا «افزودن به صفحهٔ اصلی».",
        "آیفون / آیپد (سافاری): اشتراک‌گذاری ← «Add to Home Screen». مک (سافاری): File ← «Add to Dock».",
        "به‌روزرسانی‌ها در پس‌زمینه دریافت می‌شوند. وقتی نسخهٔ تازه آماده باشد، «به‌روزرسانی» در نوار ابزار ظاهر می‌شود؛ وگرنه دفعهٔ بعد که نگار را باز کنید به کار می‌رود. «آمادهٔ کار آفلاین» یعنی همهٔ فایل‌ها روی این دستگاه ذخیره شده‌اند.",
        "برای برنامه‌نویسان: `npm run build` یک فایل تکی، dist/index.html، می‌سازد که با دوبار کلیک بدون اینترنت اجرا می‌شود؛ `npm run shortcut` در ویندوز میان‌بر دسکتاپ می‌سازد. این نسخهٔ فایلی اصلاحیه‌های جداگانه دارد – برای انتقال از برون‌بری/درون‌ریزی استفاده کنید.",
      ],
    },
  ],
};

const fr: Dict = {
  tagline: 'Pinglish → persan',
  language: 'Langue',
  showZwnj: 'Afficher le ZWNJ (نیم‌فاصله)',
  persianDigits: 'Chiffres persans',
  astLabel: 'است :',
  fontSize: 'Taille du texte',
  settings: 'Réglages',
  corrections: (n) => `Corrections (${n})`,
  help: 'Guide',
  install: "Installer l’app",
  installTitle: "Installer Negar comme application – elle fonctionne alors aussi hors ligne",
  pwa: {
    ready: "Prêt hors ligne",
    readyTitle: "Tous les fichiers sont enregistrés sur cet appareil – Negar fonctionne aussi sans Internet.",
    offline: "Hors ligne",
    offlineTitle: "Pas de connexion Internet – Negar continue de fonctionner, tout s’exécute sur cet appareil.",
    offlineNotReady: "Pas de connexion Internet. Ouvrez Negar une fois en ligne pour l’enregistrer en vue d’un usage hors ligne.",
    update: "Mettre à jour",
    updateTitle: "Une nouvelle version de Negar est prête – cliquez pour recharger",
  },
  developedBy: 'Développé par',
  inputTitle: 'Pinglish',
  clear: 'Effacer',
  inputPlaceholder: 'p. ex. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} mots`,
  manual: (n) => `${n} modifiés`,
  copy: 'Copier',
  copied: '✓ Copié',
  copyError: 'Erreur',
  candidatesEmpty: 'Placez le curseur sur un mot pour voir les alternatives.',
  sourceTitle: 'Source pinglish',
  source: { learned: 'appris', stem: 'appris (radical)', lexicon: 'lexique', dictionary: 'dictionnaire', morph: 'morphologie', rule: 'règle', manual: 'modifié' },
  scope: {
    button: 'S’applique …', title: 'Où cette correction s’applique-t-elle ?', here: 'Ici seulement', always: 'Toujours', part: 'Partie de mot',
    hereHint: (context) => `Seulement à côté des mêmes mots : ${context}`, alwaysHint: 'Partout où ce mot est saisi.',
    partHint: 'Aussi dans les mots plus longs. Les mots connus gardent leur orthographe.', articleHint: 'Cette lecture dépend du mot suivant. Corrigez-la dans un texte pour l’apprendre.',
    start: 'Début', middle: 'Milieu', end: 'Fin', join: 'Liaison',
    joins: { auto: 'automatique', none: 'collé', zwnj: 'demi-espace', space: 'espace' },
    preview: 'Aperçu – touchez un mot pour l’exclure :', save: 'Enregistrer',
  },
  latinTitle: 'Garder ce mot en lettres latines et le mémoriser (Alt+0)',
  resetTitle: 'Revenir à la suggestion automatique. Oublie d’abord la correction de ce contexte (Alt+R)',
  spacing: { split: 'Séparer', join: 'Joindre' },
  notice: { learned: (src, value) => `Appris : ${src} → ${value}`, forgottenHere: (src) => `Oublié ici : ${src}`, forgottenAll: (src) => `Oublié partout : ${src}`, forgottenGeneral: (src) => `Correction générale oubliée : ${src}`, partRemoved: 'partie de mot supprimée', undo: 'Annuler' },
  kb: {
    open: 'Clavier persan : saisir le mot vous-même (Alt+T)',
    title: 'Clavier persan',
    placeholder: 'Saisissez le mot persan …',
    apply: 'Appliquer',
    close: 'Fermer',
    shift: 'Chiffres, voyelles brèves et formes de hamza',
    space: 'espace',
    zwnj: 'Insérer un ZWNJ',
    tip: 'Astuce : le clavier de l’ordinateur fonctionne aussi (disposition persane standard : Q→ض, H→ا, Maj+H→آ). Entrée applique et mémorise le mot, Échap ferme.',
    backspace: 'Effacer',
  },
  mode: {
    label: 'Mode de saisie',
    pinglish: 'Pinglish',
    keyboard: 'Clavier',
    title: 'Basculer entre Pinglish et clavier persan (Alt+M)',
    placeholder: 'Écrivez directement en persan …',
    newline: 'Nouvelle ligne (Entrée)',
    tip: 'Ce que vous tapez ici reste tel quel – ni conversion, ni correction. Le clavier de l’ordinateur écrit aussi en persan ; Maj+Espace = ZWNJ.',
    takeover: 'Depuis le Pinglish',
    takeoverTitle: 'Remplacer ce texte par le texte Pinglish converti',
    confirmTakeover: 'Remplacer votre texte modifié par le texte Pinglish converti ?',
  },

  sc: {
    copy: 'copier',
    clear: 'effacer',
    pick: 'choisir une alternative',
    latin: 'garder en latin',
    reset: 'réinitialiser le mot',
    zwnjInsert: 'insérer un ZWNJ',
    zwnjShow: 'afficher les ZWNJ',
    corrections: 'corrections',
    keyboard: 'clavier',
    mode: 'Pinglish / clavier',
    help: 'guide',
    backticks: 'Le `texte entre backticks` reste inchangé',
  },
  dlg: {
    title: (n) => `Corrections enregistrées (${n})`,
    search: 'Rechercher (pinglish ou persan) …',
    exportJson: 'Exporter JSON',
    importJson: 'Importer JSON',
    resetAll: 'Tout supprimer',
    confirmReset: (n) => `Supprimer les ${n} corrections enregistrées ? Action irréversible.`,
    imported: (n) => `${n} entrées importées.`,
    importFailed: (m) => `Échec de l’import : ${m}`,
    resetDone: 'Toutes les corrections ont été supprimées.',
    noHits: 'Aucun résultat.',
    empty: 'Aucune correction pour l’instant. Modifiez un mot dans le champ persan ou choisissez une alternative.',
    colKey: 'Clé pinglish',
    colContext: 'Contexte (mot avant … ou … après)',
    colPersian: 'Persan',
    colChanged: 'Modifié',
    add: 'Ajouter',
    edit: 'Modifier',
    exists: 'Ce mot a déjà une correction générale. L’enregistrement la remplace.',
    badKey: 'Saisissez un seul mot en lettres latines, comme en pinglish.',
    global: 'global',
    del: 'Supprimer',
    close: 'Fermer',
  },
  prefs: {
    title: 'Réglages',
    writing: 'Écriture',
    display: 'Affichage',
    data: 'Mes données',
    digits: 'Chiffres persans',
    digitsHint: 'Les nombres deviennent ۰–۹. Désactivé : 0–9 restent tels quels.',
    perfect: 'Terminaison du parfait',
    perfectHint: 'Comment است est rattaché dans des formes comme `rafte ast`. Les deux graphies sont courantes.',
    zwnj: 'Afficher le ZWNJ (نیم‌فاصله)',
    zwnjHint: 'Affiche la demi-espace par · dans le champ persan (Alt+N). Le texte copié reste propre.',
    theme: 'Thème',
    themeSystem: 'Système',
    themeLight: 'Clair',
    themeDark: 'Sombre',
    dataHint: 'Vos corrections apprises restent uniquement dans ce navigateur. Sauvegardez-les dans un fichier ou emportez-les sur un autre appareil.',
  },
  about: {
    title: 'À propos de Negar',
    lead: 'Negar (نگار) transforme le persan tapé en lettres latines – finglish ou pinglish – en écriture persane correcte pendant la frappe. Gratuit, privé et conçu pour fonctionner sans internet.',
    points: [
      { title: 'Entièrement hors ligne', text: 'La conversion se fait sur votre appareil sans compte. Sur le site, attendez « Prêt hors ligne ». Le fichier HTML autonome fonctionne aussi hors ligne.' },
      { title: 'Les mots en contexte', text: 'Negar utilise 27 123 mots et 690 paires de radicaux verbaux. Après le chargement des données de Leipzig, il consulte 113 873 paires de mots distinctes. La version standard associe un modèle de dialogue à V5 Minimal.' },
      { title: 'Apprend votre façon d’écrire', text: 'Corrigez un mot une fois et Negar s’en souvient – même selon le mot voisin. Exportez vos corrections et emportez-les sur un autre appareil.' },
      { title: 'Variantes orthographiques', text: '`mirawam`, `miravam` ou `mi-ravam`, `kh` ou `x`, avec ou sans espaces. Demi-espaces, ezafe et ponctuation persane sont ajoutés automatiquement.' },
      { title: 'Gratuit et open source', text: 'Sans publicité ni inscription. Le code source est ouvert sous licence MIT.' },
    ],
    sources: 'Liste de mots et radicaux verbaux : hazm (MIT). Paires de mots : Mozilla Common Voice (CC0) et Leipzig Corpora Collection (CC BY 4.0). Données de dialogue (MIT). V5 Minimal (CC BY-SA 4.0).',
    version: 'Version',
    more: 'En savoir plus (en anglais)',
    pages: { algorithm: 'Comment fonctionne l’algorithme', extension: 'Extension de navigateur', benchmark: 'Benchmark et performances', improvements: 'Améliorations' },
  },
  guideTitle: 'Utiliser Negar',
  guide: [
    {
      title: 'Démarrage rapide',
      items: [
        'Tapez du pinglish (persan en lettres latines) à gauche : le texte persan apparaît en direct à droite.',
        'Vous préférez écrire directement en persan ? Passez à « Clavier » (Alt+M) : les champs Pinglish sont masqués et vous disposez d’un éditeur persan avec clavier à l’écran ; le clavier de l’ordinateur écrit aussi en persan (disposition persane standard). Ce texte reste tel que vous le tapez – ni conversion, ni correction. Au changement de mode, le texte persan déjà converti est repris pour continuer à écrire ou le modifier. Chaque mode garde son propre texte : le texte Pinglish reste inchangé, et « Depuis le Pinglish » le reprend plus tard.',
        `Espaces, traits d’union ou mots attachés, tout fonctionne : ${examples()}.`,
        'Cliquez sur « Copier » (Ctrl+Entrée) et collez dans WhatsApp, un e-mail ou tout autre programme.',
      ],
    },
    {
      title: 'Conseils d’écriture',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Les verbes en mi-/nemi- reçoivent automatiquement un ZWNJ (می‌روم, نمی‌دانم), tout comme les pluriels en -ha et le parfait avec ast.',
        'Les nombres deviennent des chiffres persans, et , ; ? deviennent ، ؛ ؟.',
      ],
    },
    {
      title: "Corriger et apprendre",
      items: [
        "Cliquez sur un mot dans le champ persan (à droite) et corrigez-le comme dans tout éditeur de texte : supprimer, insérer ou remplacer des lettres.",
        "Ou placez le curseur sur le mot et choisissez une alternative dans la barre sous le champ – d’un clic ou avec Alt+1…9. ABC / Alt+0 garde le mot en lettres latines (p. ex. WhatsApp).",
        'Mot absent de la liste (p. ex. `tarahi` → طراحی) ? Cliquez sur ⌨ dans la barre ou appuyez sur Alt+T : le clavier persan s’ouvre avec le mot actuel. Saisissez l’orthographe correcte et appuyez sur Entrée – Negar remplace le mot et le mémorise.',
        "Esc ferme le clavier de correction sans appliquer la modification. Après Enter ou Esc, continuez en finglish dans le champ initial. Alt+M active le clavier persan pour tout l’éditeur.",
        'Sous « S’applique … » dans la barre, choisissez où une correction s’applique : ici seulement, toujours ou comme partie de mot. Une partie de mot agit aussi au début, au milieu ou à la fin de mots plus longs – `tarah` → طراح donne alors aussi `tarahi` → طراحی et `hamtarah` → همطراح. L’aperçu montre des exemples ; touchez un exemple erroné pour l’exclure. Les mots connus et les corrections exactes restent prioritaires.',
        "Negar enregistre la correction environ une seconde après votre dernière frappe, ou quand vous quittez le champ. Elle est rangée sous l’orthographe pinglish : `mirawam`, `mi rawam` et `mi-rawam` en profitent tous.",
        "Si un mot doit s’écrire différemment selon le mot précédent, Negar retient aussi ce contexte.",
        "L’étiquette à côté du mot indique son origine : appris, lexique, morphologie, règle ou modifié.",
        "Mauvaise correction ? Placez le curseur sur le mot et appuyez sur ↺ Auto (Alt+R). L’entrée apprise est supprimée.",
        "Les modifications portant sur plusieurs mots ou contenant des espaces restent dans le texte actuel mais ne sont pas apprises.",
      ],
    },
    {
      title: "ZWNJ (نیم‌فاصله)",
      items: [
        "Maj+Espace dans le champ persan insère un ZWNJ.",
        "Alt+N affiche les ZWNJ sous forme de « · ». La copie donne toujours un texte Unicode propre.",
      ],
    },
    {
      title: "Enregistrement, export et import",
      items: [
        "Toutes les corrections sont enregistrées dans ce navigateur, sur cet ordinateur. Rien n’est envoyé en ligne.",
        "Ouvrez « Corrections » (Alt+K) pour rechercher, vérifier et supprimer des entrées une à une.",
        "Exporter JSON enregistre toutes les corrections dans un fichier : comme sauvegarde ou pour les transférer vers un autre ordinateur ou navigateur.",
        "Importer JSON ajoute les entrées d’un tel fichier à vos corrections. Si un mot existe des deux côtés, l’entrée la plus récente l’emporte.",
        "« Tout supprimer » efface toutes les corrections après confirmation. Exportez d’abord si vous voulez les garder.",
        "Le stockage dépend du navigateur et du profil. Exportez vos corrections avant de changer d’appareil ou d’effacer les données du site.",
      ],
    },
    {
      title: "Utilisation hors ligne et installation",
      items: [
        "Ouvrez https://negar.1irani.com en ligne et attendez « Prêt hors ligne » avant de vous déconnecter. Répétez cette étape si vous effacez les données du site.",
        "Chrome ou Edge (Windows, macOS, Linux) : cliquez sur « Installer l’app » dans la barre d’outils de Negar ou sur l’icône d’installation dans la barre d’adresse. Negar se lance alors comme un programme normal depuis le menu Démarrer, le bureau ou le Dock, dans sa propre fenêtre et hors ligne.",
        "Android (Chrome) : menu ⋮ → « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
        "iPhone / iPad (Safari) : Partager → « Sur l’écran d’accueil ». Mac (Safari) : Fichier → « Ajouter au Dock ».",
        "Les mises à jour se téléchargent en arrière-plan. Quand une nouvelle version est prête, « Mettre à jour » apparaît dans la barre d’outils ; sinon elle est utilisée à la prochaine ouverture. « Prêt hors ligne » signifie que tous les fichiers sont enregistrés sur cet appareil.",
        "Développeurs : `npm run build` crée un fichier unique, dist/index.html, qui fonctionne hors ligne par double-clic ; `npm run shortcut` ajoute un raccourci sur le bureau Windows. Cette version fichier garde ses propres corrections – utilisez l’export/import pour les transférer.",
      ],
    },
  ],
};

const es: Dict = {
  tagline: 'Pinglish → persa',
  language: 'Idioma',
  showZwnj: 'Mostrar ZWNJ (نیم‌فاصله)',
  persianDigits: 'Cifras persas',
  astLabel: 'است:',
  fontSize: 'Tamaño de letra',
  settings: 'Ajustes',
  corrections: (n) => `Correcciones (${n})`,
  help: 'Guía',
  install: "Instalar app",
  installTitle: "Instala Negar como aplicación: así también funciona sin conexión",
  pwa: {
    ready: "Listo sin conexión",
    readyTitle: "Todos los archivos están guardados en este dispositivo: Negar también funciona sin Internet.",
    offline: "Sin conexión",
    offlineTitle: "No hay conexión a Internet: Negar sigue funcionando, todo se ejecuta en este dispositivo.",
    offlineNotReady: "No hay conexión a Internet. Abre Negar una vez con conexión para guardarlo y usarlo sin conexión.",
    update: "Actualizar",
    updateTitle: "Hay una nueva versión de Negar lista: haz clic para recargar",
  },
  developedBy: 'Desarrollado por',
  inputTitle: 'Pinglish',
  clear: 'Borrar',
  inputPlaceholder: 'p. ej. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} palabras`,
  manual: (n) => `${n} editadas`,
  copy: 'Copiar',
  copied: '✓ Copiado',
  copyError: 'Error',
  candidatesEmpty: 'Coloca el cursor sobre una palabra para ver alternativas.',
  sourceTitle: 'Fuente en pinglish',
  source: { learned: 'aprendido', stem: 'aprendido (raíz)', lexicon: 'léxico', dictionary: 'diccionario', morph: 'morfología', rule: 'regla', manual: 'editado' },
  scope: {
    button: 'Se aplica …', title: '¿Dónde se aplica esta corrección?', here: 'Solo aquí', always: 'Siempre', part: 'Parte de palabra',
    hereHint: (context) => `Solo junto a las mismas palabras: ${context}`, alwaysHint: 'Siempre que se escriba esta palabra.',
    partHint: 'También en palabras más largas. Las palabras conocidas conservan su grafía.', articleHint: 'Esta lectura depende de la palabra siguiente. Corrígela en un texto para aprenderla.',
    start: 'Inicio', middle: 'Medio', end: 'Final', join: 'Unión',
    joins: { auto: 'automática', none: 'junto', zwnj: 'medio espacio', space: 'espacio' },
    preview: 'Vista previa: toca una palabra para excluirla:', save: 'Guardar',
  },
  latinTitle: 'Mantener la palabra en letras latinas y recordarlo (Alt+0)',
  resetTitle: 'Volver a la sugerencia automática. Primero olvida la corrección de este contexto (Alt+R)',
  spacing: { split: 'Separar', join: 'Unir' },
  notice: { learned: (src, value) => `Aprendido: ${src} → ${value}`, forgottenHere: (src) => `Olvidado aquí: ${src}`, forgottenAll: (src) => `Olvidado en todas partes: ${src}`, forgottenGeneral: (src) => `Corrección general olvidada: ${src}`, partRemoved: 'parte de palabra eliminada', undo: 'Deshacer' },
  kb: {
    open: 'Teclado persa: escribe tú mismo la palabra (Alt+T)',
    title: 'Teclado persa',
    placeholder: 'Escribe la palabra persa …',
    apply: 'Aplicar',
    close: 'Cerrar',
    shift: 'Cifras, signos vocálicos y formas de hamza',
    space: 'espacio',
    zwnj: 'Insertar ZWNJ',
    tip: 'Consejo: el teclado del ordenador también funciona (distribución persa estándar: Q→ض, H→ا, Mayús+H→آ). Intro aplica y recuerda la palabra, Esc cierra.',
    backspace: 'Borrar',
  },
  mode: {
    label: 'Método de entrada',
    pinglish: 'Pinglish',
    keyboard: 'Teclado',
    title: 'Cambiar entre Pinglish y el teclado persa (Alt+M)',
    placeholder: 'Escribe directamente en persa …',
    newline: 'Nueva línea (Intro)',
    tip: 'Lo que escribes aquí se queda tal cual: sin conversión ni corrección. El teclado del ordenador también escribe en persa; Mayús+Espacio = ZWNJ.',
    takeover: 'Desde Pinglish',
    takeoverTitle: 'Sustituir este texto por el texto Pinglish convertido',
    confirmTakeover: '¿Sustituir tu texto editado por el texto Pinglish convertido?',
  },

  sc: {
    copy: 'copiar',
    clear: 'borrar',
    pick: 'elegir alternativa',
    latin: 'mantener en latín',
    reset: 'restablecer palabra',
    zwnjInsert: 'insertar ZWNJ',
    zwnjShow: 'mostrar ZWNJ',
    corrections: 'correcciones',
    keyboard: 'teclado',
    mode: 'Pinglish / teclado',
    help: 'guía',
    backticks: 'El `texto entre backticks` no se modifica',
  },
  dlg: {
    title: (n) => `Correcciones guardadas (${n})`,
    search: 'Buscar (pinglish o persa) …',
    exportJson: 'Exportar JSON',
    importJson: 'Importar JSON',
    resetAll: 'Borrar todo',
    confirmReset: (n) => `¿Eliminar las ${n} correcciones guardadas? No se puede deshacer.`,
    imported: (n) => `${n} entradas importadas.`,
    importFailed: (m) => `Error al importar: ${m}`,
    resetDone: 'Todas las correcciones eliminadas.',
    noHits: 'Sin resultados.',
    empty: 'Aún no hay correcciones. Edita una palabra en el campo persa o elige una alternativa.',
    colKey: 'Clave pinglish',
    colContext: 'Contexto (palabra antes … o … después)',
    colPersian: 'Persa',
    colChanged: 'Modificado',
    add: 'Añadir',
    edit: 'Editar',
    exists: 'Esta palabra ya tiene una corrección general. Al guardar, se reemplaza.',
    badKey: 'Escribe una sola palabra en letras latinas, como en pinglish.',
    global: 'global',
    del: 'Eliminar',
    close: 'Cerrar',
  },
  prefs: {
    title: 'Ajustes',
    writing: 'Escritura',
    display: 'Visualización',
    data: 'Mis datos',
    digits: 'Cifras persas',
    digitsHint: 'Los números pasan a ۰–۹. Desactivado: 0–9 quedan como se escribieron.',
    perfect: 'Terminación del perfecto',
    perfectHint: 'Cómo se une است en formas como `rafte ast`. Ambas grafías son habituales.',
    zwnj: 'Mostrar ZWNJ (نیم‌فاصله)',
    zwnjHint: 'Muestra el medio espacio como · en el campo persa (Alt+N). El texto copiado queda limpio.',
    theme: 'Tema',
    themeSystem: 'Sistema',
    themeLight: 'Claro',
    themeDark: 'Oscuro',
    dataHint: 'Tus correcciones aprendidas se guardan solo en este navegador. Haz una copia en un archivo o llévalas a otro dispositivo.',
  },
  about: {
    title: 'Acerca de Negar',
    lead: 'Negar (نگار) convierte el persa escrito con letras latinas – finglish o pinglish – en escritura persa correcta mientras escribes. Gratis, privado y pensado para funcionar sin internet.',
    points: [
      { title: 'Funciona totalmente sin conexión', text: 'La conversión se realiza en tu dispositivo sin cuenta. En la web, espera «Listo sin conexión». El archivo HTML también funciona sin conexión.' },
      { title: 'Palabras en contexto', text: 'Negar usa 27.123 palabras y 690 pares de raíces verbales. Tras cargar los datos de Leipzig, consulta 113.873 pares de palabras distintos. La versión estándar combina un modelo de diálogo con V5 Minimal.' },
      { title: 'Aprende cómo escribes', text: 'Corrige una palabra una vez y Negar la recuerda, incluso según la palabra vecina. Exporta tus correcciones y llévalas a otro dispositivo.' },
      { title: 'Variantes de escritura', text: '`mirawam`, `miravam` o `mi-ravam`, `kh` o `x`, con o sin espacios. Medios espacios, ezafe y puntuación persa se añaden automáticamente.' },
      { title: 'Gratis y de código abierto', text: 'Sin anuncios ni registro. El código fuente es abierto bajo licencia MIT.' },
    ],
    sources: 'Lista de palabras y raíces verbales: hazm (MIT). Pares de palabras: Mozilla Common Voice (CC0) y Leipzig Corpora Collection (CC BY 4.0). Datos de diálogo (MIT). V5 Minimal (CC BY-SA 4.0).',
    version: 'Versión',
    more: 'Más información (en inglés)',
    pages: { algorithm: 'Cómo funciona el algoritmo', extension: 'Extensión del navegador', benchmark: 'Benchmark y rendimiento', improvements: 'Mejoras' },
  },
  guideTitle: 'Cómo usar Negar',
  guide: [
    {
      title: 'Inicio rápido',
      items: [
        'Escribe pinglish (persa con letras latinas) a la izquierda: el texto persa aparece al instante a la derecha.',
        '¿Prefieres escribir directamente en persa? Cambia a «Teclado» (Alt+M): los campos Pinglish se ocultan y tienes un editor persa con teclado en pantalla; el teclado del ordenador también escribe en persa (distribución persa estándar). Ese texto se queda tal cual: sin conversión ni corrección. Al cambiar, se toma el texto persa ya convertido para seguir escribiendo o editarlo. Cada modo conserva su propio texto: el texto Pinglish no cambia y «Desde Pinglish» lo vuelve a tomar más tarde.',
        `Con espacios, guiones o todo junto, todo funciona: ${examples()}.`,
        'Pulsa «Copiar» (Ctrl+Intro) y pega en WhatsApp, un correo o cualquier otro programa.',
      ],
    },
    {
      title: 'Consejos de escritura',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Los verbos con mi-/nemi- reciben automáticamente un ZWNJ (می‌روم, نمی‌دانم), igual que los plurales con -ha y el perfecto con ast.',
        'Los números pasan a cifras persas y , ; ? a ، ؛ ؟.',
      ],
    },
    {
      title: "Corregir y aprender",
      items: [
        "Haz clic en una palabra del campo persa (derecha) y corrígela como en cualquier editor de texto: borra, inserta o sustituye letras.",
        "O coloca el cursor sobre la palabra y elige una alternativa en la barra bajo el campo, con un clic o Alt+1…9. ABC / Alt+0 mantiene la palabra en letras latinas (p. ej. WhatsApp).",
        '¿La palabra no está en la lista (p. ej. `tarahi` → طراحی)? Haz clic en ⌨ en la barra o pulsa Alt+T: se abre el teclado persa con la palabra actual. Escribe la grafía correcta y pulsa Intro: Negar sustituye la palabra y la recuerda.',
        "Esc cierra el teclado de corrección sin aplicar el cambio. Tras Enter o Esc, sigue escribiendo en finglish en el campo original. Alt+M cambia todo el editor al modo de teclado persa.",
        'En «Se aplica …», en la barra, eliges dónde se aplica una corrección: solo aquí, siempre o como parte de palabra. Una parte de palabra también actúa al inicio, en medio o al final de palabras más largas: con `tarah` → طراح, también `tarahi` → طراحی y `hamtarah` → همطراح. La vista previa muestra ejemplos; toca uno incorrecto para excluirlo. Las palabras conocidas y las correcciones exactas siguen teniendo prioridad.',
        "Negar guarda la corrección aproximadamente un segundo después de que dejes de escribir, o al salir del campo. Se guarda bajo la ortografía pinglish, así que vale también para `mirawam`, `mi rawam` y `mi-rawam`.",
        "Si una palabra debe escribirse distinto según la palabra anterior, Negar también recuerda ese contexto.",
        "La etiqueta junto a la palabra indica su origen: aprendido, léxico, morfología, regla o editado.",
        "¿Corrección equivocada? Coloca el cursor sobre la palabra y pulsa ↺ Auto (Alt+R). Se borra la entrada aprendida.",
        "Los cambios que abarcan varias palabras o contienen espacios se quedan en el texto actual, pero no se aprenden.",
      ],
    },
    {
      title: "ZWNJ (نیم‌فاصله)",
      items: [
        "Mayús+Espacio en el campo persa inserta un ZWNJ.",
        "Alt+N muestra los ZWNJ como «·». Al copiar siempre obtienes texto Unicode limpio.",
      ],
    },
    {
      title: "Guardar, exportar e importar",
      items: [
        "Todas las correcciones se guardan en este navegador y en este ordenador. No se sube nada.",
        "Abre «Correcciones» (Alt+K) para buscar, revisar y borrar entradas una a una.",
        "Exportar JSON guarda todas las correcciones en un archivo: como copia de seguridad o para llevarlas a otro ordenador o navegador.",
        "Importar JSON añade las entradas de ese archivo a tus correcciones. Si una palabra está en ambos, gana la entrada más reciente.",
        "«Borrar todo» elimina todas las correcciones tras confirmar. Exporta antes si quieres conservarlas.",
        "El almacenamiento depende del navegador y del perfil. Exporta tus correcciones antes de cambiar de dispositivo o borrar los datos del sitio.",
      ],
    },
    {
      title: "Uso sin conexión e instalación",
      items: [
        "Abre https://negar.1irani.com con conexión y espera a que aparezca «Listo sin conexión». Repite este paso si borras los datos del sitio.",
        "Chrome o Edge (Windows, macOS, Linux): pulsa «Instalar app» en la barra de herramientas de Negar o el icono de instalación en la barra de direcciones. Negar se abrirá como un programa normal desde el menú Inicio, el escritorio o el Dock, en su propia ventana y sin conexión.",
        "Android (Chrome): menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».",
        "iPhone / iPad (Safari): Compartir → «Añadir a pantalla de inicio». Mac (Safari): Archivo → «Añadir al Dock».",
        "Las actualizaciones se descargan en segundo plano. Cuando hay una nueva versión lista, aparece «Actualizar» en la barra de herramientas; si no, se usa la próxima vez que abras Negar. «Listo sin conexión» significa que todos los archivos están guardados en este dispositivo.",
        "Para desarrolladores: `npm run build` crea un único archivo, dist/index.html, que funciona sin conexión con doble clic; `npm run shortcut` crea un acceso directo en el escritorio de Windows. Esta versión de archivo tiene sus propias correcciones: usa exportar/importar para trasladarlas.",
      ],
    },
  ],
};

const it: Dict = {
  tagline: 'Pinglish → persiano',
  language: 'Lingua',
  showZwnj: 'Mostra ZWNJ (نیم‌فاصله)',
  persianDigits: 'Cifre persiane',
  astLabel: 'است:',
  fontSize: 'Dimensione testo',
  settings: 'Impostazioni',
  corrections: (n) => `Correzioni (${n})`,
  help: 'Guida',
  install: "Installa app",
  installTitle: "Installa Negar come app: così funziona anche offline",
  pwa: {
    ready: "Pronto offline",
    readyTitle: "Tutti i file sono salvati su questo dispositivo: Negar funziona anche senza Internet.",
    offline: "Offline",
    offlineTitle: "Nessuna connessione a Internet: Negar continua a funzionare, tutto gira su questo dispositivo.",
    offlineNotReady: "Nessuna connessione a Internet. Apri Negar una volta online per salvarlo per l’uso offline.",
    update: "Aggiorna",
    updateTitle: "Una nuova versione di Negar è pronta: fai clic per ricaricare",
  },
  developedBy: 'Sviluppato da',
  inputTitle: 'Pinglish',
  clear: 'Cancella',
  inputPlaceholder: 'es. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} parole`,
  manual: (n) => `${n} modificate`,
  copy: 'Copia',
  copied: '✓ Copiato',
  copyError: 'Errore',
  candidatesEmpty: 'Metti il cursore su una parola per vedere le alternative.',
  sourceTitle: 'Sorgente pinglish',
  source: { learned: 'appreso', stem: 'appreso (radice)', lexicon: 'lessico', dictionary: 'dizionario', morph: 'morfologia', rule: 'regola', manual: 'modificato' },
  scope: {
    button: 'Vale per …', title: 'Dove vale questa correzione?', here: 'Solo qui', always: 'Sempre', part: 'Parte di parola',
    hereHint: (context) => `Solo accanto alle stesse parole: ${context}`, alwaysHint: 'Ovunque si scriva questa parola.',
    partHint: 'Anche nelle parole più lunghe. Le parole note mantengono la grafia.', articleHint: 'Questa lettura dipende dalla parola successiva. Correggila in un testo per impararla.',
    start: 'Inizio', middle: 'Mezzo', end: 'Fine', join: 'Unione',
    joins: { auto: 'automatica', none: 'unito', zwnj: 'mezzo spazio', space: 'spazio' },
    preview: 'Anteprima: tocca una parola per escluderla:', save: 'Salva',
  },
  latinTitle: 'Lascia la parola in lettere latine e ricordalo (Alt+0)',
  resetTitle: 'Torna al suggerimento automatico. Dimentica prima la correzione di questo contesto (Alt+R)',
  spacing: { split: 'Separa', join: 'Unisci' },
  notice: { learned: (src, value) => `Imparato: ${src} → ${value}`, forgottenHere: (src) => `Dimenticato qui: ${src}`, forgottenAll: (src) => `Dimenticato ovunque: ${src}`, forgottenGeneral: (src) => `Correzione generale dimenticata: ${src}`, partRemoved: 'parte di parola rimossa', undo: 'Annulla' },
  kb: {
    open: 'Tastiera persiana: scrivi tu la parola (Alt+T)',
    title: 'Tastiera persiana',
    placeholder: 'Scrivi la parola persiana …',
    apply: 'Applica',
    close: 'Chiudi',
    shift: 'Cifre, segni vocalici e forme di hamza',
    space: 'spazio',
    zwnj: 'Inserisci ZWNJ',
    tip: 'Suggerimento: funziona anche la tastiera del computer (layout persiano standard: Q→ض, H→ا, Maiusc+H→آ). Invio applica e memorizza la parola, Esc chiude.',
    backspace: 'Cancella',
  },
  mode: {
    label: 'Metodo di input',
    pinglish: 'Pinglish',
    keyboard: 'Tastiera',
    title: 'Passa tra Pinglish e tastiera persiana (Alt+M)',
    placeholder: 'Scrivi direttamente in persiano …',
    newline: 'Nuova riga (Invio)',
    tip: 'Ciò che scrivi qui resta esattamente così – nessuna conversione, nessuna correzione. Anche la tastiera del computer scrive in persiano; Maiusc+Spazio = ZWNJ.',
    takeover: 'Da Pinglish',
    takeoverTitle: 'Sostituisci questo testo con il testo Pinglish convertito',
    confirmTakeover: 'Sostituire il testo modificato con il testo Pinglish convertito?',
  },

  sc: {
    copy: 'copia',
    clear: 'cancella',
    pick: 'scegli alternativa',
    latin: 'lascia in latino',
    reset: 'ripristina parola',
    zwnjInsert: 'inserisci ZWNJ',
    zwnjShow: 'mostra ZWNJ',
    corrections: 'correzioni',
    keyboard: 'tastiera',
    mode: 'Pinglish / tastiera',
    help: 'guida',
    backticks: 'Il `testo tra backtick` resta invariato',
  },
  dlg: {
    title: (n) => `Correzioni salvate (${n})`,
    search: 'Cerca (pinglish o persiano) …',
    exportJson: 'Esporta JSON',
    importJson: 'Importa JSON',
    resetAll: 'Elimina tutto',
    confirmReset: (n) => `Eliminare tutte le ${n} correzioni salvate? L’operazione è irreversibile.`,
    imported: (n) => `${n} voci importate.`,
    importFailed: (m) => `Importazione non riuscita: ${m}`,
    resetDone: 'Tutte le correzioni eliminate.',
    noHits: 'Nessun risultato.',
    empty: 'Ancora nessuna correzione. Modifica una parola nel campo persiano o scegli un’alternativa.',
    colKey: 'Chiave pinglish',
    colContext: 'Contesto (parola prima … o … dopo)',
    colPersian: 'Persiano',
    colChanged: 'Modificato',
    add: 'Aggiungi',
    edit: 'Modifica',
    exists: 'Questa parola ha già una correzione generale. Il salvataggio la sostituisce.',
    badKey: 'Scrivi una sola parola in lettere latine, come in pinglish.',
    global: 'globale',
    del: 'Elimina',
    close: 'Chiudi',
  },
  prefs: {
    title: 'Impostazioni',
    writing: 'Scrittura',
    display: 'Visualizzazione',
    data: 'I miei dati',
    digits: 'Cifre persiane',
    digitsHint: 'I numeri diventano ۰–۹. Disattivato: 0–9 restano come digitati.',
    perfect: 'Desinenza del perfetto',
    perfectHint: 'Come si attacca است in forme come `rafte ast`. Entrambe le grafie sono comuni.',
    zwnj: 'Mostra ZWNJ (نیم‌فاصله)',
    zwnjHint: 'Mostra il mezzo spazio come · nel campo persiano (Alt+N). Il testo copiato resta pulito.',
    theme: 'Tema',
    themeSystem: 'Sistema',
    themeLight: 'Chiaro',
    themeDark: 'Scuro',
    dataHint: 'Le correzioni apprese restano solo in questo browser. Salvale in un file o portale su un altro dispositivo.',
  },
  about: {
    title: 'Informazioni su Negar',
    lead: 'Negar (نگار) trasforma il persiano scritto in lettere latine – finglish o pinglish – in scrittura persiana corretta mentre digiti. Gratuito, privato e pensato per funzionare senza internet.',
    points: [
      { title: 'Funziona completamente offline', text: 'La conversione avviene sul dispositivo senza account. Sul sito attendi «Pronto offline». Anche il file HTML autonomo funziona senza connessione.' },
      { title: 'Le parole nel contesto', text: 'Negar usa 27.123 parole e 690 coppie di radici verbali. Dopo il caricamento dei dati di Lipsia consulta 113.873 coppie di parole distinte. La versione standard combina un modello di dialogo con V5 Minimal.' },
      { title: 'Impara come scrivi', text: 'Correggi una parola una volta e Negar la ricorda, anche in base alla parola vicina. Esporta le tue correzioni e portale su un altro dispositivo.' },
      { title: 'Varianti di scrittura', text: '`mirawam`, `miravam` o `mi-ravam`, `kh` o `x`, con o senza spazi. Mezzi spazi, ezafe e punteggiatura persiana vengono aggiunti automaticamente.' },
      { title: 'Gratuito e open source', text: 'Niente pubblicità né registrazione. Il codice sorgente è aperto con licenza MIT.' },
    ],
    sources: 'Elenco di parole e radici verbali: hazm (MIT). Coppie di parole: Mozilla Common Voice (CC0) e Leipzig Corpora Collection (CC BY 4.0). Dati di dialogo (MIT). V5 Minimal (CC BY-SA 4.0).',
    version: 'Versione',
    more: 'Scopri di più (in inglese)',
    pages: { algorithm: 'Come funziona l’algoritmo', extension: 'Estensione del browser', benchmark: 'Benchmark e prestazioni', improvements: 'Miglioramenti' },
  },
  guideTitle: 'Come usare Negar',
  guide: [
    {
      title: 'Avvio rapido',
      items: [
        'Scrivi in pinglish (persiano in lettere latine) a sinistra: il testo persiano appare subito a destra.',
        'Preferisci scrivere direttamente in persiano? Passa a «Tastiera» (Alt+M): i campi Pinglish vengono nascosti e hai un editor persiano con tastiera sullo schermo; anche la tastiera del computer scrive in persiano (layout persiano standard). Quel testo resta esattamente come lo scrivi – nessuna conversione né correzione. Al cambio di modalità viene ripreso il testo persiano già convertito, così puoi continuare a scrivere o modificarlo. Ogni modalità mantiene il proprio testo: il testo Pinglish resta invariato e «Da Pinglish» lo riprende più tardi.',
        `Con spazi, trattini o tutto attaccato, funziona sempre: ${examples()}.`,
        'Premi «Copia» (Ctrl+Invio) e incolla in WhatsApp, in un’e-mail o in qualsiasi altro programma.',
      ],
    },
    {
      title: 'Consigli di scrittura',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'I verbi con mi-/nemi- ricevono automaticamente uno ZWNJ (می‌روم, نمی‌دانم), così come i plurali in -ha e il passato prossimo con ast.',
        'I numeri diventano cifre persiane e , ; ? diventano ، ؛ ؟.',
      ],
    },
    {
      title: "Correggere e imparare",
      items: [
        "Fai clic su una parola nel campo persiano (a destra) e correggila come in qualsiasi editor di testo: elimina, inserisci o sostituisci lettere.",
        "Oppure metti il cursore sulla parola e scegli un’alternativa nella barra sotto il campo, con un clic o Alt+1…9. ABC / Alt+0 lascia la parola in lettere latine (es. WhatsApp).",
        'La parola non è nell’elenco (ad es. `tarahi` → طراحی)? Fai clic su ⌨ nella barra o premi Alt+T: si apre la tastiera persiana con la parola attuale. Scrivi la grafia corretta e premi Invio: Negar sostituisce la parola e la ricorda.',
        "Esc chiude la tastiera di correzione senza applicare la modifica. Dopo Enter o Esc continua a scrivere in finglish nel campo originale. Alt+M attiva la tastiera persiana per tutto l’editor.",
        'In «Vale per …», nella barra, scegli dove vale una correzione: solo qui, sempre o come parte di parola. Una parte di parola agisce anche all’inizio, in mezzo o alla fine di parole più lunghe: con `tarah` → طراح anche `tarahi` → طراحی e `hamtarah` → همطراح. L’anteprima mostra esempi; tocca quello sbagliato per escluderlo. Le parole note e le correzioni esatte hanno comunque la precedenza.',
        "Negar salva la correzione circa un secondo dopo che hai smesso di scrivere, o quando esci dal campo. Viene salvata con la grafia pinglish, quindi vale anche per `mirawam`, `mi rawam` e `mi-rawam`.",
        "Se una parola va scritta diversamente a seconda della parola precedente, Negar ricorda anche questo contesto.",
        "L’etichetta accanto alla parola ne indica l’origine: appreso, lessico, morfologia, regola o modificato.",
        "Correzione sbagliata? Metti il cursore sulla parola e premi ↺ Auto (Alt+R). La voce appresa viene eliminata.",
        "Le modifiche su più parole o con spazi restano nel testo attuale, ma non vengono apprese.",
      ],
    },
    {
      title: "ZWNJ (نیم‌فاصله)",
      items: [
        "Maiusc+Spazio nel campo persiano inserisce uno ZWNJ.",
        "Alt+N mostra gli ZWNJ come «·». La copia produce sempre testo Unicode pulito.",
      ],
    },
    {
      title: "Salvataggio, esportazione e importazione",
      items: [
        "Tutte le correzioni sono salvate in questo browser, su questo computer. Non viene caricato nulla online.",
        "Apri «Correzioni» (Alt+K) per cercare, controllare ed eliminare singole voci.",
        "Esporta JSON salva tutte le correzioni in un file: come backup o per portarle su un altro computer o browser.",
        "Importa JSON aggiunge le voci di un file del genere alle tue correzioni. Se una parola è presente in entrambi, vince la voce più recente.",
        "«Elimina tutto» cancella tutte le correzioni dopo una conferma. Esporta prima se vuoi conservarle.",
        "Lo spazio locale dipende dal browser e dal profilo. Esporta le correzioni prima di cambiare dispositivo o cancellare i dati del sito.",
      ],
    },
    {
      title: "Uso offline e installazione",
      items: [
        "Apri https://negar.1irani.com con una connessione e attendi «Pronto offline» prima di disconnetterti. Ripeti dopo aver cancellato i dati del sito.",
        "Chrome o Edge (Windows, macOS, Linux): fai clic su «Installa app» nella barra degli strumenti di Negar o sull’icona di installazione nella barra degli indirizzi. Negar si avvia poi come un normale programma dal menu Start, dal desktop o dal Dock, nella propria finestra e offline.",
        "Android (Chrome): menu ⋮ → «Installa app» o «Aggiungi a schermata Home».",
        "iPhone / iPad (Safari): Condividi → «Aggiungi alla schermata Home». Mac (Safari): File → «Aggiungi al Dock».",
        "Gli aggiornamenti si scaricano in background. Quando una nuova versione è pronta, nella barra degli strumenti compare «Aggiorna»; altrimenti viene usata alla prossima apertura. «Pronto offline» significa che tutti i file sono salvati su questo dispositivo.",
        "Per sviluppatori: `npm run build` crea un unico file, dist/index.html, che funziona offline con un doppio clic; `npm run shortcut` aggiunge un collegamento sul desktop di Windows. Questa versione a file ha correzioni proprie: usa esporta/importa per trasferirle.",
      ],
    },
  ],
};

export const DICT: Record<Lang, Dict> = { fa, en, de, fr, es, it };
